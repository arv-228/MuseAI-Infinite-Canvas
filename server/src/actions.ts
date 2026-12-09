// Actions for 无限画布. Muse itself is the AI backend:
// - text-to-image runs inline through ctx.tool.generate_media;
// - video generation and reference-image editing run through a spawned
//   agent task (the media tools live there) that writes its output file
//   into .generated-media and calls completeGeneration back;
// - the canvas assistant runs through ctx.inference.complete.

import { homedir } from "node:os";
import { join } from "node:path";
import {
defineAction,
z,
type ActionsModule,
type Ctx,
} from "@hatch/space-sdk";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  like,
  or,
  sql,
} from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { Privileged } from "@space/privileged";
import * as schema from "./schema";
import { MALE_FACE_CATALOG } from "./male-face-catalog";

const MEDIA_DIR = join(
  homedir(),
  "workspace",
  "ts-spaces",
  "wu-xian-hua-bu",
  ".generated-media",
);

const okResponse = z.object({ ok: z.literal(true) });

// Hoisted so crewConsult's handler can annotate its return type against
// the schema (a computed verdict ternary would otherwise widen to
// string and fail the runtime response check at compile time).
const crewConsultResponse = z.object({
  text: z.string(),
  verdict: z.enum(["pass", "revise", ""]).nullable(),
  roleUsed: z.string(),
});

// Hoisted for splitSegmentBeats (v41): one narrative beat per segment —
// label + one-line summary for the UI, and the beat's OWN keyframe /
// video prompts that the segmented flow feeds to its two generation
// steps instead of the user's whole prompt.
const splitBeatsResponse = z.object({
  beats: z.array(
    z.object({
      label: z.string(),
      beat: z.string(),
      keyframePrompt: z.string(),
      videoPrompt: z.string(),
    }),
  ),
});

const projectSummary = z.object({
  id: z.string(),
  name: z.string(),
  updatedAt: z.string(),
});

const assetShape = z.object({
  id: z.string(),
  projectId: z.string().nullable(),
  kind: z.enum(["image", "video", "upload", "audio"]),
  blobKey: z.string(),
  url: z.string(),
  prompt: z.string(),
  createdAt: z.string(),
});

const jobShape = z.object({
  id: z.string(),
  projectId: z.string(),
  nodeId: z.string(),
  kind: z.enum(["video", "image-edit", "keyframe", "image-direct"]),
  prompt: z.string(),
  status: z.enum(["queued", "running", "done", "error"]),
  resultBlobKey: z.string().nullable(),
  resultUrl: z.string().nullable(),
  error: z.string().nullable(),
  note: z.string().nullable(),
  // Server-side audit record (JSON string): what consistency material was
  // assembled for this job. Empty for jobs created before it existed.
  specJson: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

type JobRow = typeof schema.generationJobs.$inferSelect;

async function jobToShape(
  ctx: { blobs: { getUrl(key: string): Promise<string> } },
  row: JobRow,
): Promise<z.infer<typeof jobShape>> {
  return {
    id: row.id,
    projectId: row.projectId,
    nodeId: row.nodeId,
    kind: row.kind,
    prompt: row.prompt,
    status: row.status,
    resultBlobKey: row.resultBlobKey,
    resultUrl: row.resultBlobKey
      ? await ctx.blobs.getUrl(row.resultBlobKey)
      : null,
    error: row.error,
    note: row.note ?? null,
    specJson: row.specJson ?? "",
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** v67 stuck-job watchdog （分段生成卡死自动化，用户口径：分段里
 *  哪个节点卡住了就自动重跑那个节点、完成才到下一个——客户端要能
 *  重跑，先得有人判定它真死了）：生成任务是派给执行代理异步跑的，
 *  代理任务一旦中断（会话结束、任务崩掉）就永远不会调
 *  completeGeneration / failGeneration，job 行会永远停在
 *  queued/running。此前唯一的兜底是客户端轮询自己的 20 分钟期
 *  限——它分不清「还在慢慢跑」和「已经死了」，死 job 还会在重开
 *  画布时被 listActiveJobs 重新挂回节点永远转圈。规则：job 处于
 *  queued/running 且 updatedAt 超过 15 分钟没有任何更新，就判定
 *  执行任务已死——活着的尝试必然在远小于 15 分钟内回写结果，或
 *  被服务端自动重试（每次重试 spawn 都刷新 updatedAt，见
 *  spawnLadderRetry / spawnVideoDegradedRetry /
 *  spawnVideoRejectionRetry），所以「15 分钟无任何更新」只可能
 *  是没人再管这个 job。判死是带状态守卫的原子更新：与真正的完
 *  成回写并发时只有一个能赢；迟到的 completeGeneration 对 error
 *  状态的 job 本来就丢弃结果，不会把判死的任务复活。getJob 与
 *  listActiveJobs 每次返回前都先过一遍看门狗——分段流程的轮询
 *  器拿到这个 error，就按卡死处理：自动重跑这一段的这一步。 */
const GEN_JOB_STUCK_MS = 15 * 60 * 1000;
const GEN_JOB_STUCK_ERROR =
  "任务卡住：后端执行任务超过 15 分钟没有任何回音（执行任务可能已经中断），服务端已自动终止这个任务、不再等它；重新生成即可";

async function reapStuckGenerationJob(
  ctx: Ctx,
  row: JobRow,
): Promise<JobRow> {
  if (row.status !== "queued" && row.status !== "running") return row;
  if (Date.now() - row.updatedAt.getTime() <= GEN_JOB_STUCK_MS) return row;
  const db = ctx.db<typeof schema>();
  const updated = await db
    .update(schema.generationJobs)
    .set({
      status: "error",
      error: GEN_JOB_STUCK_ERROR,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.generationJobs.id, row.id),
        inArray(schema.generationJobs.status, ["queued", "running"]),
      ),
    )
    .returning();
  const next = updated[0];
  if (next) {
    ctx.invalidateQueries();
    return next;
  }
  // Lost the race with a real completion/failure write — re-read.
  const rows = await db
    .select()
    .from(schema.generationJobs)
    .where(eq(schema.generationJobs.id, row.id))
    .limit(1);
  return rows[0] ?? row;
}


// v49: async face-swap job shapes. The verdict mirrors FaceGateCore
// (the checkSegmentFace verdict core) so the canvas can treat the
// post-swap gate result exactly like a checkSegmentFace video verdict.
const faceSwapVerdictShape = z.object({
  kind: z.enum(["keyframe", "video"]),
  pass: z.boolean(),
  unverifiable: z.boolean(),
  faceScore: z.number().int().min(0).max(100),
  makeupScore: z.number().int().min(0).max(100).nullable(),
  items: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      match: z.boolean(),
      note: z.string(),
    }),
  ),
  frames: z.array(
    z.object({
      label: z.string(),
      faceVisible: z.boolean(),
      samePerson: z.boolean(),
      faceScore: z.number().int().min(0).max(100),
      makeupMatch: z.boolean(),
      costumeMatch: z.boolean(),
      lightingMatch: z.boolean(),
      deformed: z.boolean(),
      note: z.string(),
    }),
  ),
  summary: z.string(),
});

const faceSwapJobResponse = z.object({
  jobId: z.string(),
  status: z.enum(["running", "done", "error"]),
  error: z.string(),
  // The swapped clip as a stored asset (null until done).
  newBlobKey: z.string().nullable(),
  url: z.string().nullable(),
  frames: z.number().int().min(0).nullable(),
  swapped: z.number().int().min(0).nullable(),
  skipped: z.number().int().min(0).nullable(),
  simMean: z.number().nullable(),
  simMin: z.number().nullable(),
  simMax: z.number().nullable(),
  sourcePadded: z.boolean().nullable(),
  // False only for a pre-v49 finished output adopted after the fact:
  // its per-frame stats died with the timed-out call that made it.
  statsKnown: z.boolean(),
  sourceBlobKey: z.string(),
  sourceHow: z.string(),
  // Post-swap face-gate verdict (null until done, or when the gate
  // itself could not run — verdictError then says why).
  verdict: faceSwapVerdictShape.nullable(),
  verdictError: z.string(),
  // True only when the gate passed and the node was pointed at the
  // swapped clip; false = the node keeps the original video.
  adopted: z.boolean(),
  writeBack: z.enum(["ok", "failed", "skipped"]),
  writeBackError: z.string(),
});

/* ---------- 参考图库：Deeyu/ai-costume-gallery-zh ----------
   Six open reference libraries (服装写实/动画、脸型、姿势线稿、深度图、
   二次元) published as static JSON indexes. refreshGallery downloads the
   Chinese indexes from the GitHub repo and normalizes them into
   gallery_items. The full upstream data is imported as-is — no category
   or system filtering (the original import filtered out adult-oriented
   categories; removed 2026-11-28 at the user's direction). */

type GalleryKey =
  | "costume"
  | "costume-anime"
  | "portrait"
  | "pose"
  | "depth"
  | "anime"
  // Locally derived library (v73): male face shapes derived from the
  // portrait library, split by category into 亚洲男性 / 欧美男性.
  // No upstream source — rows are created by deriveMalePortrait and
  // preserved across refreshGallery re-syncs.
  | "portrait-male"
  // 男性脸型 (2026-12-08): the user's own AI hairstyle library's 784
  // front-facing male portraits (catalog bundled in
  // ./male-face-catalog.ts), copied into blob storage by
  // importMaleFaceLibrary. Local-only like portrait-male — preserved
  // across refreshGallery re-syncs — but a new key, not the deleted
  // portrait-male group.
  | "male-face";

interface GallerySource {
  key: GalleryKey;
  label: string;
  dataUrl: string;
  pageUrl: string;
  /** Prefix for entries whose image paths are relative (写实服装库). */
  baseUrl?: string;
  /** Prefix for 原图 paths only: the 写实服装库 PNG originals are not part of
   *  the GitHub Pages deployment (they 404 there) and live on the upstream
   *  site instead — verified 200 for SPR-0001 / WIN-0001 / WIN-0002. */
  imageBaseUrl?: string;
}

const GALLERY_SOURCES: GallerySource[] = [
  {
    key: "costume",
    label: "服装·写实",
    dataUrl:
      "https://raw.githubusercontent.com/Deeyu/ai-costume-gallery-zh/main/data/costume-zh.json",
    pageUrl: "https://deeyu.github.io/ai-costume-gallery-zh/",
    baseUrl: "https://deeyu.github.io/ai-costume-gallery-zh/",
    imageBaseUrl: "https://ai-costume-gallery.pages.dev/",
  },
  {
    key: "costume-anime",
    label: "服装·动画",
    dataUrl:
      "https://raw.githubusercontent.com/Deeyu/ai-costume-gallery-zh/main/costume-anime/data/costume-zh.json",
    pageUrl: "https://deeyu.github.io/ai-costume-gallery-zh/costume-anime/",
  },
  {
    key: "portrait",
    label: "脸型",
    dataUrl:
      "https://raw.githubusercontent.com/Deeyu/ai-costume-gallery-zh/main/portrait/data/portrait-zh.json",
    pageUrl: "https://deeyu.github.io/ai-costume-gallery-zh/portrait/",
  },
  {
    key: "pose",
    label: "姿势线稿",
    dataUrl:
      "https://raw.githubusercontent.com/Deeyu/ai-costume-gallery-zh/main/pose/data/pose-zh.json",
    pageUrl: "https://deeyu.github.io/ai-costume-gallery-zh/pose/",
  },
  {
    key: "depth",
    label: "深度图",
    dataUrl:
      "https://raw.githubusercontent.com/Deeyu/ai-costume-gallery-zh/main/depth/data/depth-zh.json",
    pageUrl: "https://deeyu.github.io/ai-costume-gallery-zh/depth/",
  },
  {
    key: "anime",
    label: "二次元",
    dataUrl:
      "https://raw.githubusercontent.com/Deeyu/ai-costume-gallery-zh/main/anime/data/anime-zh.json",
    pageUrl: "https://deeyu.github.io/ai-costume-gallery-zh/anime/",
  },
];

const galleryItemShape = z.object({
  id: z.string(),
  gallery: z.enum([
    "costume",
    "costume-anime",
    "portrait",
    "pose",
    "depth",
    "anime",
    "portrait-male",
    "male-face",
  ]),
  sourceId: z.string(),
  title: z.string(),
  category: z.string(),
  tags: z.string(),
  promptText: z.string(),
  thumbUrl: z.string(),
  imageUrl: z.string(),
  sourceUrl: z.string(),
  // Local copy of the original in this artifact's own blob
  // storage (null until the background localize job has downloaded
  // it). When present, the panel's 原图 link points here and
  // importGalleryImage reads the bytes locally — no upstream fetch.
  localUrl: z.string().nullable(),
});

/* ---------- 图库原图本地化（v68 起，用户口径：全部原图存进画布空间，
   从源库导入太慢；v69 起含二次元库 JPG） ----------
   Five of the six libraries' originals are PNG (7,104 items, ~7GB);
   the anime library's 1,027 originals are JPG. Since v69 the
   localize job covers both: 8,131 originals in total. The local
   blob key convention matches importGalleryImage's existing one
   ("gallery/<sanitized item id>.<ext>", ext from the item's own
   imageUrl) so a pre-downloaded original and an on-demand import
   share one stored copy. */

type GalleryOriginalExt = "png" | "jpg";

/** The localizable original format of one gallery item, from its
 *  imageUrl extension; null for anything that is not a PNG/JPG
 *  original (not expected in the current indexes). */
function galleryOriginalExt(imageUrl: string): GalleryOriginalExt | null {
  const clean = imageUrl.split(/[?#]/)[0]!.toLowerCase();
  if (clean.endsWith(".png")) return "png";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "jpg";
  return null;
}

function galleryLocalBlobKey(
  itemId: string,
  ext: GalleryOriginalExt,
): string {
  return `gallery/${itemId.replace(/[^a-zA-Z0-9._-]+/g, "-")}.${ext}`;
}

const galleryDownloadJobShape = z.object({
  jobId: z.string(),
  status: z.enum(["running", "done", "error"]),
  total: z.number(),
  downloaded: z.number(),
  failed: z.number(),
  error: z.string().nullable(),
  updatedAt: z.string(),
});

type GalleryDownloadJobRow =
  typeof schema.galleryDownloadJobs.$inferSelect;

function galleryDownloadJobToShape(
  row: GalleryDownloadJobRow,
): z.infer<typeof galleryDownloadJobShape> {
  return {
    jobId: row.id,
    status: row.status,
    total: row.total,
    downloaded: row.downloaded,
    failed: row.failed,
    error: row.error ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function galleryLocalCounts(
  ctx: Ctx,
): Promise<{ localCount: number; originalTotal: number }> {
  const db = ctx.db<typeof schema>();
  // Every localizable original: PNG in five libraries, JPG in the
  // anime library (8,131 items in the current indexes).
  const isOriginal = or(
    like(schema.galleryItems.imageUrl, "%.png%"),
    like(schema.galleryItems.imageUrl, "%.jpg%"),
    like(schema.galleryItems.imageUrl, "%.jpeg%"),
  );
  const totalRows = await db
    .select({ c: sql<number>`count(*)` })
    .from(schema.galleryItems)
    .where(isOriginal);
  const localRows = await db
    .select({ c: sql<number>`count(*)` })
    .from(schema.galleryItems)
    .where(
      and(
        isOriginal,
        sql`${schema.galleryItems.localBlobKey} is not null`,
      ),
    );
  return {
    localCount: localRows[0]?.c ?? 0,
    originalTotal: totalRows[0]?.c ?? 0,
  };
}

/** Staging file name for one gallery item inside a download job's
 *  files/ folder — the blob key's file part, so the mapping between
 *  staged file, blob key and item id is purely mechanical. */
function galleryStagingFileName(
  itemId: string,
  ext: GalleryOriginalExt,
): string {
  return `${itemId.replace(/[^a-zA-Z0-9._-]+/g, "-")}.${ext}`;
}

/** Ingests one staged gallery original (PNG, or JPG for the anime
 *  library) into blob storage through ctx.blobs.put (the only
 *  registration the runtime recognizes) and marks the item's
 *  local_blob_key. Tri-state (v72): "ok" = stored by this call;
 *  "already" = the item already has a local copy (a previous sync
 *  stored it but its counter write was lost, or another driver
 *  stored it first) — the caller advances past the id WITHOUT
 *  counting it as a failure, because its staged file is already
 *  gone precisely because the ingest succeeded; "fail" = the
 *  staged file cannot be ingested (missing / oversized / wrong
 *  image signature) — the caller counts it as failed and moves on;
 *  a later run re-queues the item because its local_blob_key
 *  stays null. */
async function ingestStagedGalleryImage(
  ctx: Ctx,
  jobId: string,
  itemId: string,
): Promise<"ok" | "already" | "fail"> {
  const db = ctx.db<typeof schema>();
  const itemRows = await db
    .select({
      imageUrl: schema.galleryItems.imageUrl,
      localBlobKey: schema.galleryItems.localBlobKey,
    })
    .from(schema.galleryItems)
    .where(eq(schema.galleryItems.id, itemId))
    .limit(1);
  if (itemRows[0]?.localBlobKey) return "already";
  const ext = itemRows[0] ? galleryOriginalExt(itemRows[0].imageUrl) : null;
  if (!ext) return "fail";
  const path = `${MEDIA_DIR}/gallery-dl-${jobId}/files/${galleryStagingFileName(itemId, ext)}`;
  const chunks: Buffer[] = [];
  let received = 0;
  for (let i = 0; i < 10; i++) {
    const part = await ctx.executePrivileged(
      Privileged.readMediaFileChunk,
      { path, offset: received, length: 6_000_000 },
    ).catch(() => null);
    if (!part) return "fail";
    if (part.totalBytes === 0 || part.totalBytes > 30_000_000) return "fail";
    if (part.dataBase64) {
      const buf = Buffer.from(part.dataBase64, "base64");
      chunks.push(buf);
      received += buf.length;
    }
    if (part.eof) break;
    if (!part.dataBase64) return "fail";
  }
  const buf = Buffer.concat(chunks);
  const signatureOk =
    ext === "png"
      ? buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      : buf.length >= 3 &&
        buf[0] === 0xff &&
        buf[1] === 0xd8 &&
        buf[2] === 0xff;
  if (!signatureOk) {
    return "fail";
  }
  const blobKey = galleryLocalBlobKey(itemId, ext);
  await ctx.blobs.put(blobKey, buf, {
    contentType: ext === "png" ? "image/png" : "image/jpeg",
  });
  await db
    .update(schema.galleryItems)
    .set({ localBlobKey: blobKey })
    .where(
      and(
        eq(schema.galleryItems.id, itemId),
        isNull(schema.galleryItems.localBlobKey),
      ),
    );
  await ctx
    .executePrivileged(Privileged.removeMediaFile, { path })
    .catch(() => undefined);
  return "ok";
}

type GalleryDownloadSync = {
  row: GalleryDownloadJobRow;
  /** The detached downloader's state at the last status read. */
  downloaderState: string;
  /** mtime of the downloader's newest progress/results write. */
  lastProgressAt: string | null;
};

/** Folds a running download job's progress into the DB: takes the
 *  item ids the detached downloader has finished since the last
 *  sync and ingests their staged originals into blob storage.
 *
 *  v72 rewrite of the ingest loop, after job 354cef03 sat frozen
 *  for 16 hours: its downloader had actually FINISHED (7,130 of
 *  7,600 staged, exit 0), but this sync ingested at most 50 files
 *  per call and wrote the job row only once at the very end — a
 *  call that hit the daemon time limit lost all counter progress,
 *  so the row stayed at downloaded=800 / status=running forever,
 *  the panel showed a live job that was not live, and
 *  startGalleryLocalize kept refusing to start a new run. Now
 *  ingestion is bounded by a wall-clock budget (plus a hard cap)
 *  instead of a fixed count, and the job row is persisted after
 *  EVERY round, so a slow or killed call never loses more than
 *  one round of counters — and re-consumed ids resolve through
 *  the ingest's "already" state instead of being miscounted as
 *  failures.
 *
 *  Settles the job status: done only when the downloader has
 *  exited AND every finished id has been consumed (no backlog,
 *  no more result lines); error on downloader failure, on a lost
 *  job record, or when the run has shown no progress for 30
 *  minutes while nothing was left to ingest (the detached process
 *  died — the user resumes with a fresh run, which re-queues only
 *  items still lacking a local copy). Returns the fresh job row
 *  plus the downloader state, so startGalleryLocalize can decide
 *  whether a still-"running" row is a live download or a stuck
 *  one it should take over. */
async function syncGalleryDownloadJob(
  ctx: Ctx,
  job: GalleryDownloadJobRow,
): Promise<GalleryDownloadSync> {
  const db = ctx.db<typeof schema>();
  let syncedCount = job.syncedCount;
  let downloaded = job.downloaded;
  let failed = job.failed;
  let status: GalleryDownloadJobRow["status"] = job.status;
  let error: string | null = job.error ?? null;
  let downloaderState = "running";
  let lastProgressAt: string | null = null;
  let lastRoundNewIds = 0;
  let ingestedThisCall = 0;
  let backlog = false;
  // One call must finish well inside the daemon's action limit:
  // stop starting new ingests after ~15s (a single ingest is a few
  // hundred ms), with a hard count cap as a backstop.
  const deadline = Date.now() + 15_000;
  const HARD_CAP = 600;
  const persist = async () => {
    await db
      .update(schema.galleryDownloadJobs)
      .set({
        status,
        downloaded,
        failed,
        syncedCount,
        error,
        updatedAt: new Date(),
      })
      .where(eq(schema.galleryDownloadJobs.id, job.id));
  };
  while (true) {
    const st = await ctx.executePrivileged(
      Privileged.galleryDownloadStatus,
      { jobId: job.id, offset: syncedCount },
    );
    downloaderState = st.state;
    lastProgressAt = st.lastProgressAt;
    lastRoundNewIds = st.newIds.length;
    failed = Math.max(failed, st.failed);
    let roundBacklog = false;
    for (const id of st.newIds) {
      if (ingestedThisCall >= HARD_CAP || Date.now() > deadline) {
        roundBacklog = true;
        break;
      }
      const result = await ingestStagedGalleryImage(ctx, job.id, id);
      if (result === "ok") {
        downloaded++;
        ingestedThisCall++;
      } else if (result === "fail") {
        failed++;
        ingestedThisCall++;
      }
      // "already": the id is consumed (its local copy exists) but
      // is not this job's ingest and not a failure.
      syncedCount++;
    }
    backlog = roundBacklog || st.hasMore;
    await persist();
    if (!backlog) break;
    if (Date.now() > deadline) break;
  }
  if (downloaderState === "failed") {
    status = "error";
    error = "后台下载进程异常结束，点「继续下载」可断点续传（已存入的不会重下）";
  } else if (downloaderState === "unknown") {
    status = "error";
    error = "找不到后台下载进程的记录，点「继续下载」可断点续传（已存入的不会重下）";
  } else if (downloaderState === "done" && !backlog) {
    status = "done";
    error = null;
  } else if (
    downloaderState === "running" &&
    lastProgressAt &&
    Date.now() - new Date(lastProgressAt).getTime() > 30 * 60 * 1000 &&
    lastRoundNewIds === 0 &&
    ingestedThisCall === 0
  ) {
    status = "error";
    error = "后台下载超过 30 分钟没有新进度（进程可能已中断），点「继续下载」可断点续传（已存入的不会重下）";
  }
  if (status !== job.status || error !== (job.error ?? null)) {
    await persist();
  }
  const rows = await db
    .select()
    .from(schema.galleryDownloadJobs)
    .where(eq(schema.galleryDownloadJobs.id, job.id))
    .limit(1);
  return { row: rows[0] ?? job, downloaderState, lastProgressAt };
}

type GalleryRow = typeof schema.galleryItems.$inferInsert;

type RawEntry = Record<string, unknown>;

function rawStr(e: RawEntry, key: string): string {
  const v = e[key];
  return typeof v === "string" ? v : "";
}

function rawStrList(e: RawEntry, key: string): string[] {
  const v = e[key];
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];
}

function absUrl(src: GallerySource, path: string, base?: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return (base ?? src.baseUrl ?? "") + path.replace(/^\//, "");
}

function normalizeGallery(src: GallerySource, raw: unknown): GalleryRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: GalleryRow[] = [];
  const usedIds = new Set<string>();
  raw.forEach((entry, i) => {
    if (!entry || typeof entry !== "object") return;
    const e = entry as RawEntry;
    const sourceId = rawStr(e, "id");
    if (!sourceId) return;
    const thumbUrl = absUrl(src, rawStr(e, "缩略图"));
    const imageUrl = absUrl(
      src,
      rawStr(e, "原图") || rawStr(e, "预览图"),
      src.imageBaseUrl,
    );
    if (!thumbUrl || !imageUrl) return;
    let title = "";
    let category = "";
    let tags = "";
    let promptText = "";
    if (src.key === "costume" || src.key === "costume-anime") {
      category = rawStr(e, "分类");
      const kw = rawStrList(e, "关键词");
      tags = kw.join("、");
      title = kw.slice(0, 3).join(" ") || sourceId;
      const en = rawStr(e, "英文关键词");
      promptText = `${src.key === "costume" ? "服装设计参考" : "动漫服装设计参考"}：${tags}${en ? `（${en}）` : ""}，平铺展示整套服装搭配，无人物，纯色背景，高清细节`;
    } else if (src.key === "portrait") {
      category = rawStr(e, "类型");
      const hair = [rawStr(e, "发长"), rawStr(e, "发型")]
        .filter(Boolean)
        .join("·");
      tags = [category, hair].filter(Boolean).join("、");
      title = `${category || "脸型参考"}${hair ? ` · ${hair}` : ""}`;
      promptText = `角色脸型参考：${tags}，AI 虚构人物，五官与发型清晰，正面视角，影棚光线，高清特写`;
    } else if (src.key === "pose" || src.key === "depth") {
      const system = rawStr(e, "体系");
      category = rawStr(e, "分类");
      const name = rawStr(e, "姿势名称");
      const angle = rawStr(e, "角度");
      tags = [system, category, angle].filter(Boolean).join("、");
      title = `${name} · ${angle}`;
      promptText =
        src.key === "pose"
          ? `人物姿势参考（线稿）：${name}，${angle}视角，${category}，人体结构与关节比例准确，干净线条，白色背景`
          : `人物姿势深度参考：${name}，${angle}视角，${category}，灰度深度图，白色近、黑色远，表现肢体遮挡与空间前后关系`;
    } else {
      category = rawStr(e, "分类");
      const name = rawStr(e, "名称");
      const en = rawStr(e, "标签");
      const hairColor = rawStr(e, "发色");
      tags = [rawStr(e, "类型"), name, hairColor ? `${hairColor}发` : ""]
        .filter(Boolean)
        .join("、");
      title = name || sourceId;
      promptText = `二次元角色设计参考：${name}${en ? `（${en}）` : ""}，${rawStr(e, "类型")}，动漫风格，线条干净，色彩明快`;
    }
    let id = `${src.key}:${sourceId}`;
    if (usedIds.has(id)) id = `${id}#${i}`;
    usedIds.add(id);
    rows.push({
      id,
      gallery: src.key,
      sourceId,
      title,
      category,
      tags,
      promptText,
      thumbUrl,
      imageUrl,
      sourceUrl: src.pageUrl,
      sortIndex: i,
    });
  });
  return rows;
}

/* ---------- DramaClaw 接入（v4，用户已确认顺序：剧集故事板 → 工作流+Skills
   → 身份标签，另加 3D 预演与互动剧） ----------
   Feature concepts re-implemented natively from the open-source DramaClaw
   project (https://github.com/dramaclaw/dramaclaw — its README declares the
   standalone version free for commercial use; the user confirmed to proceed
   on that basis). No DramaClaw code, gateway or agent runtime is used: the
   canvas is unchanged and every model call still runs through Muse. */

const workflowPlanShape = z.object({
  title: z.string(),
  summary: z.string(),
  nodes: z.array(
    z.object({
      key: z.string(),
      type: z.enum(["text", "image", "video"]),
      title: z.string(),
      prompt: z.string(),
    }),
  ),
  edges: z.array(z.object({ from: z.string(), to: z.string() })),
});

const storyboardShape = z.object({
  title: z.string(),
  logline: z.string(),
  // Whole-film art direction palette: 4–8 hex colours the 美术 direction
  // locks for the film (structured storyboard, from muse-video-skill).
  palette: z.array(z.string()),
  characters: z.array(
    z.object({ name: z.string(), description: z.string() }),
  ),
  scenes: z.array(z.object({ name: z.string(), description: z.string() })),
  shots: z.array(
    z.object({
      scene: z.string(),
      shotSize: z.string(),
      camera: z.string(),
      visual: z.string(),
      dialogue: z.string(),
      durationSec: z.number(),
      imagePrompt: z.string(),
      videoPrompt: z.string(),
      // Structured storyboard cell fields (muse-video-skill): lighting /
      // art direction / VFX per shot, plus the subtitle layer kept fully
      // separate from the image/video prompts.
      lighting: z.string(),
      artDirection: z.string(),
      vfx: z.string(),
      subtitleZh: z.string(),
      subtitleEn: z.string(),
    }),
  ),
});

const interactiveStoryShape = z.object({
  title: z.string(),
  logline: z.string(),
  startKey: z.string(),
  segments: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      text: z.string(),
      imagePrompt: z.string(),
      videoPrompt: z.string(),
      ending: z.boolean(),
      choices: z.array(z.object({ label: z.string(), to: z.string() })),
    }),
  ),
});

/* ---------- 导演手册 (director's manual, from ai-manju-skills) ----------
   The production-document layer the canvas was missing: 企划案 → 资产库
   → 分集剧本 → 分集导演手册 → 发布包. One manual = one episode (or one
   scene sequence): a structured asset list for THIS episode (code /
   kind / name / source identity id / 不变锚点), a shot table (each shot:
   A段 storyboard-image prompt + B段 video prompt split into timed
   segments, lip-sync flag, first-frame code), and an end-of-episode
   continuity checklist. The manual lives on a canvas node (graph JSON);
   these shapes are the shared contract between generateManual,
   verifyManual and the client model. B段 prompts reference assets in
   the canvas's own format — [CHR-XXXXXX]-style asset codes backed by
   identityId/blobKey, fed into the existing startGenerationJob channel
   (which appends its own 6-image + 5-lock structure server-side) — the
   source repo's {{Mixed N}} reference syntax is never used. */

const manualAssetShape = z.object({
  // 编号: the canvas asset ID (CHR-/SCN-/PRP-/FX-XXXXXX) for a template-
  // library asset, or a local episode code (CHR-L01…) for an asset that
  // only exists in this episode.
  code: z.string().max(40),
  kind: z.enum(["character", "scene", "prop", "effect"]),
  name: z.string().max(60),
  // 来源资产 id: the template-library identity this entry comes from.
  identityId: z.string().max(200).nullable(),
  // 不变锚点: 3–4 never-change features of this asset.
  anchors: z.array(z.string().max(120)).max(6),
});

const manualSegmentShape = z.object({
  startSec: z.number().min(0).max(3600),
  endSec: z.number().min(0).max(3600),
  // B段: this time slice's video prompt (motion/camera only, assets
  // referenced by [CODE]).
  prompt: z.string().max(2400),
  // 台词 spoken inside this slice (lip-sync timing + the 4字/秒 check).
  dialogue: z.string().max(600),
});

/** 段缝衔接 D 锁 (from manju-laoli-skill): how one shot / segment hands
 *  over to the next — chosen per seam, stored on the shot that ENDS at
 *  the seam. lastframe is the pre-existing default behaviour. */
const seamModeShape = z.enum(["lastframe", "hardcut", "emptyshot", "trick"]);
type SeamMode = z.infer<typeof seamModeShape>;
const SEAM_LABEL: Record<SeamMode, string> = {
  lastframe: "末帧定格承接",
  hardcut: "换机位硬切",
  emptyshot: "空镜过渡",
  trick: "技巧型转场",
};

const manualShotShape = z.object({
  no: z.number().int().min(1).max(999),
  title: z.string().max(80),
  durationSec: z.number().min(0).max(3600),
  sceneCode: z.string().max(40),
  characterCodes: z.array(z.string().max(40)).max(12),
  propCodes: z.array(z.string().max(40)).max(12),
  // A段: storyboard / first-frame image prompt.
  imagePrompt: z.string().max(3000),
  segments: z.array(manualSegmentShape).max(12),
  lipSync: z.boolean(),
  dialogue: z.string().max(800),
  // 站位声明 (from manju-laoli-skill's 站位声明 + 轴线锁): who stands
  // left / right, facing which way, the 180° axis (which side the
  // camera stays on), and the 位移链 (who retreats where, who lets go,
  // who changes position and why). Free text in a fixed shape — see
  // the generation prompt for the format. "" = not declared yet.
  position: z.string().max(600).default(""),
  // 段缝接法: how THIS shot hands over to the next one (D 锁).
  seamToNext: seamModeShape.default("lastframe"),
  // 首帧编号, e.g. KF-03 — the keyframe this shot's video starts from.
  firstFrameCode: z.string().max(20),
  keyframeBlobKey: z.string().max(500).nullable(),
  keyframeNodeId: z.string().max(200).nullable(),
  videoNodeId: z.string().max(200).nullable(),
  // 状态码 for assets in this shot (state cards only advance: the same
  // asset's state number never goes backwards within the episode).
  states: z
    .array(
      z.object({
        code: z.string().max(40),
        state: z.number().int().min(0).max(999),
      }),
    )
    .max(12),
});

const manualChecklistItemShape = z.object({
  key: z.string().max(60),
  label: z.string().max(120),
  checked: z.boolean(),
});

const manualShape = z.object({
  episodeTitle: z.string().max(80),
  logline: z.string().max(400),
  aspect: z.enum(["square", "landscape", "portrait"]),
  // 本集目标时长 (seconds) — taken from the manual node's own setting;
  // null = no target set, the shot-sum check then reports n/a.
  targetDurationSec: z.number().min(0).max(86400).nullable(),
  styleText: z.string().max(600),
  // 打戏模式 (from manju-laoli-skill sd-real-engine / sd-combat-engine):
  // off by default — an ordinary episode manual behaves exactly as
  // before. Intensity R1 写实克制 is the default tier.
  combatEnabled: z.boolean().default(false),
  combatIntensity: z.enum(["R1", "R2", "R3"]).default("R1"),
  assets: z.array(manualAssetShape).max(40),
  shots: z.array(manualShotShape).max(40),
  checklist: z.array(manualChecklistItemShape).max(20),
  // Last server-run automatic continuity results (display cache; the
  // authoritative run is verifyManual / generateManual).
  lastChecks: z
    .array(
      z.object({
        key: z.string().max(60),
        label: z.string().max(120),
        status: z.enum(["pass", "fail", "na"]),
        detail: z.string().max(1200),
      }),
    )
    .max(24)
    .nullable(),
});

type EpisodeManualData = z.infer<typeof manualShape>;
type ManualCheckResult = NonNullable<EpisodeManualData["lastChecks"]>[number];

/** One shot as the generation model writes it (before the server's
 *  deterministic assembly assigns numbers / resolves codes). Shared by
 *  generateManual's first pass and its self-check rewrite rounds, so a
 *  rewritten shot comes back in exactly the same shape. */
const manualGenShotShape = z.object({
  title: z.string(),
  durationSec: z.number(),
  sceneCode: z.string(),
  characterCodes: z.array(z.string()),
  propCodes: z.array(z.string()),
  imagePrompt: z.string(),
  segments: z.array(
    z.object({
      startSec: z.number(),
      endSec: z.number(),
      prompt: z.string(),
      dialogue: z.string(),
    }),
  ),
  lipSync: z.boolean(),
  dialogue: z.string(),
  position: z.string(),
  seamToNext: seamModeShape,
  states: z.array(z.object({ code: z.string(), state: z.number() })),
});
type ManualGenShot = z.infer<typeof manualGenShotShape>;

/** Counts spoken characters the way the dialogue-fit rule does:
 *  whitespace does not take time to say; everything else counts. */
function spokenCharCount(text: string): number {
  return text.replace(/\s+/g, "").length;
}

/* ---------- 打戏规则 + 安全转译 (combat, from manju-laoli-skill) ----------
   sd-real-engine (R1 写实克制档) + sd-combat-engine 的规则，只取规则：
   11 环动力链、起-爆-顿-收拆招、摄影机行为锁、防守三态、无静止表演
   硬规则、投喂前机检。Seedance 专属语法、1+10 技能路由、离线看板、
   采风对标都不引。安全转译词典把 B 段里的血腥 / 断肢 / 致命描写改写
   成合规的受力描写与定格——内容本身改成合规的，不是绕过下游安全
   检查；下游服务的安全检查仍是最终裁决，不承诺一定通过。 */

/** 无静止表演硬规则：B 段禁用的静止词（命中瞬间的定格是唯一例外，
 *  所以裸「定格」不在表里，「特写定格」这种表演性定格在表里）。 */
const COMBAT_STATIC_WORDS = [
  "对峙",
  "蓄势",
  "悬停",
  "站立",
  "特写定格",
  "定格特写",
  "静止",
  "伫立",
  "凝视不动",
];

/** 真实格斗招式名（投喂前机检按「不同招式名计数」判单镜动作数：
 *  一记重击按动力链展开会把招式名写多次，按不同名计数才不会误伤
 *  动力链描写本身）。 */
const COMBAT_TECHNIQUES = [
  "直拳",
  "勾拳",
  "摆拳",
  "上勾拳",
  "冲拳",
  "刺拳",
  "肘击",
  "顶膝",
  "膝撞",
  "飞踢",
  "侧踢",
  "正蹬",
  "鞭腿",
  "扫腿",
  "撩腿",
  "过肩摔",
  "抱摔",
  "背摔",
  "劈掌",
  "砍掌",
  "掌击",
  "头槌",
  "肩撞",
  "擒拿",
  "锁喉",
  "扫堂腿",
];

/** 命中类词：时段里出现命中，就必须同段写出定住 / 收束。 */
const COMBAT_HIT_WORDS = ["击中", "命中", "打中", "踢中", "正中", "击腹", "击倒"];
const COMBAT_HIT_STOP_WORDS = [
  "定住",
  "定格",
  "微停顿",
  "停顿",
  "顿住",
  "收束",
  "收势",
  "hit-stop",
];

/** 摄影机 / 景别词（中英双语，与客户端同一张表）：相邻镜机位有无
 *  变化的确定性近似判据。英文按整词匹配（词边界、忽略大小写），
 *  避免 pan 误中 company 这类子串；两段都一个词没命中（空集对
 *  空集）不算机位相同。 */
const COMBAT_CAMERA_WORDS = [
  "推近",
  "拉远",
  "跟拍",
  "跟移",
  "环绕",
  "俯拍",
  "仰拍",
  "平移",
  "横移",
  "甩镜",
  "手持跟随",
  "低机位",
  "高机位",
  "过肩镜头",
  "特写",
  "近景",
  "中景",
  "全景",
  "远景",
  "track",
  "tracks",
  "tracking",
  "hold",
  "holds",
  "holding",
  "pan",
  "pans",
  "panning",
  "dolly",
  "follow",
  "follows",
  "following",
  "stay",
  "stays",
  "staying",
  "reframe",
  "reframing",
  "medium shot",
  "close-up",
  "close up",
  "wide shot",
  "long shot",
  "low angle",
  "high angle",
  "push in",
  "pull back",
  "zoom",
  "zoom in",
  "zoom out",
  "crane",
  "orbit",
  "handheld",
];

/** 一段文本命中的机位 / 景别词集合：中文词按子串，英文词按整词
 *  （词边界 + 忽略大小写）匹配。与客户端 cameraWordsIn 同一套。 */
function cameraWordsIn(text: string): string[] {
  const lower = text.toLowerCase();
  return COMBAT_CAMERA_WORDS.filter((w) => {
    if (/[^\x00-\x7F]/.test(w)) return lower.includes(w);
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${esc}\\b`).test(lower);
  });
}

/** 安全转译词典：血腥 / 断肢 / 致命描写 → 合规的受力描写与定格。
 *  长串在前（应用时按长度降序逐条替换）。 */
const SAFETY_TRANSLATIONS: [string, string][] = [
  ["血肉模糊", "接触点肌肉凹陷、波纹扩散"],
  ["鲜血四溅", "气浪震散、尘土飞扬"],
  ["鲜血淋漓", "汗水与尘土飞扬"],
  ["血流如注", "冲击气浪向外扩散"],
  ["开膛破肚", "腹部受击、弯腰捂腹"],
  ["内脏外露", "弯腰捂腹、踉跄后退"],
  ["刺穿胸膛", "命中瞬间定格、身体后仰"],
  ["贯穿胸膛", "命中瞬间定格、身体后仰"],
  ["喷血", "气浪震散"],
  ["血泊", "倒地扬起的尘土"],
  ["爆头", "头部受击后仰、重创定格"],
  ["割喉", "颈侧受击、踉跄后退"],
  ["断肢", "重创定格"],
  ["断臂", "手臂被震开、重创定格"],
  ["断手", "手被震开、重创定格"],
  ["尸体", "倒地不起的人影"],
  ["鲜血", "冲击火花"],
  ["血腥", "激烈"],
];

function applySafetyTranslation(text: string): string {
  let out = text;
  const pairs = [...SAFETY_TRANSLATIONS].sort(
    (a, b) => b[0].length - a[0].length,
  );
  for (const [from, to] of pairs) {
    out = out.split(from).join(to);
  }
  return out;
}

/** Does this asset actually appear in the text — by [CODE], by full
 *  name, or by a distinctive name fragment? The fragment rule exists
 *  because prompts often describe an asset by its salient feature
 *  instead of its full name （蒙面劫匪 → 「蒙面头套男子」、格洛克手枪
 *  → 「手枪」): a 2-character window of the name counts when no OTHER
 *  asset's name contains that window, so the fragment is unambiguous
 *  within this episode's asset list. */
function assetAppearsIn(
  text: string,
  asset: EpisodeManualData["assets"][number],
  allAssets: EpisodeManualData["assets"],
): boolean {
  if (!asset.code) return false;
  if (text.includes(`[${asset.code}]`)) return true;
  if (asset.name.length >= 2 && text.includes(asset.name)) return true;
  if (asset.name.length >= 2) {
    for (let i = 0; i + 2 <= asset.name.length; i++) {
      const chunk = asset.name.slice(i, i + 2);
      const distinctive = allAssets.every(
        (a) => a.code === asset.code || !a.name.includes(chunk),
      );
      if (distinctive && text.includes(chunk)) return true;
    }
  }
  return false;
}

/** Every asset (any kind) that actually appears in a shot's prompts. */
function shotAppearingAssets(
  manual: EpisodeManualData,
  shot: EpisodeManualData["shots"][number],
): EpisodeManualData["assets"] {
  const texts = [shot.imagePrompt, ...shot.segments.map((s) => s.prompt)];
  return manual.assets.filter((a) =>
    texts.some((t) => assetAppearsIn(t, a, manual.assets)),
  );
}

/** 新资产的编号是服务端在模型返回后才分配的，模型没法预先知道，
 *  所以提示词里对新资产的引用约定为 [资产名字]（如 [蒙面劫匪]）；
 *  这里统一换成正式 [编号]。换完仍残留的空括号 []（模型偶尔会写）
 *  直接清掉——它不指向任何资产，留着只会污染提示词。 */
function resolveNameRefsToCodes(
  text: string,
  assets: EpisodeManualData["assets"],
): string {
  let out = text;
  const sorted = [...assets]
    .filter((a) => a.code && a.name.length >= 2)
    .sort((a, b) => b.name.length - a.name.length);
  for (const a of sorted) {
    out = out.split(`[${a.name}]`).join(`[${a.code}]`);
  }
  return out
    .split("[]")
    .join("")
    .replace(/[ \t]{2,}/g, " ");
}

/** 修缺口 B（确定性改写）：B 段时段提示词里资产一律收成 [编号]——
 *  「[编号] 名字」收成「[编号]」，裸名字换成「[编号]」，不许用俗名。 */
function rewriteSegmentRefsToCodes(
  text: string,
  assets: EpisodeManualData["assets"],
): string {
  let out = text;
  const sorted = [...assets]
    .filter((a) => a.code && a.name.length >= 2)
    .sort((a, b) => b.name.length - a.name.length);
  for (const a of sorted) {
    out = out.split(`[${a.code}]${a.name}`).join(`[${a.code}]`);
    out = out.split(`[${a.code}] ${a.name}`).join(`[${a.code}]`);
    out = out.split(a.name).join(`[${a.code}]`);
  }
  return out;
}

/** A 段：资产以 [编号] 指代（外貌描写仍可展开写）——名字出现而编号
 *  没出现时，在第一次出现处补成「[编号] 名字」。 */
function ensureCodeRefInImagePrompt(
  text: string,
  assets: EpisodeManualData["assets"],
): string {
  let out = text;
  const sorted = [...assets]
    .filter((a) => a.code && a.name.length >= 2)
    .sort((a, b) => b.name.length - a.name.length);
  for (const a of sorted) {
    if (out.includes(`[${a.code}]`)) continue;
    const ix = out.indexOf(a.name);
    if (ix >= 0) {
      out = `${out.slice(0, ix)}[${a.code}] ${out.slice(ix)}`;
    }
  }
  return out;
}

/** 每镜引用规范化（generateManual 的组装与自检修复共用同一套，幂等、
 *  可重复跑）：[资产名字] → [正式编号]；打戏开时 B 段先过安全转译
 *  词典；B 段资产一律收成 [编号]（不用俗名）；A 段在资产名字首次
 *  出现处补 [编号]；最后按修好后的提示词里实际出现的资产补全每镜
 *  编号列表，并剪掉根本没出现的幽灵编号——补全 + 剪枝后编号列表
 *  恰好等于实际出现集，正是 asset-codes-complete / code-refs-b
 *  两项检查所验的。 */
function normalizeManualShotRefs(
  assets: EpisodeManualData["assets"],
  shot: EpisodeManualData["shots"][number],
  combatEnabled: boolean,
): void {
  shot.position = resolveNameRefsToCodes(shot.position, assets).slice(0, 600);
  shot.segments = shot.segments.map((seg) => ({
    ...seg,
    prompt: rewriteSegmentRefsToCodes(
      combatEnabled
        ? applySafetyTranslation(resolveNameRefsToCodes(seg.prompt, assets))
        : resolveNameRefsToCodes(seg.prompt, assets),
      assets,
    ).slice(0, 2400),
  }));
  shot.imagePrompt = ensureCodeRefInImagePrompt(
    resolveNameRefsToCodes(shot.imagePrompt, assets),
    assets,
  ).slice(0, 1200);
  const appearing = shotAppearingAssets({ assets } as EpisodeManualData, shot);
  for (const a of appearing) {
    if (a.kind === "character" && !shot.characterCodes.includes(a.code)) {
      shot.characterCodes.push(a.code);
    } else if (
      (a.kind === "prop" || a.kind === "effect") &&
      !shot.propCodes.includes(a.code)
    ) {
      shot.propCodes.push(a.code);
    } else if (a.kind === "scene" && !shot.sceneCode) {
      shot.sceneCode = a.code;
    }
  }
  // Reverse direction: prune listed codes that never actually appear
  // in this shot's prompts (phantom listings). sceneCode is exempt:
  // it names the shot's location even when the prose never names it.
  const appearingCodes = new Set(appearing.map((a) => a.code));
  shot.characterCodes = shot.characterCodes
    .filter((c) => appearingCodes.has(c))
    .slice(0, 12);
  shot.propCodes = shot.propCodes
    .filter((c) => appearingCodes.has(c))
    .slice(0, 12);
}

/** 站位声明里某个人物在哪一侧：按分句找含该资产编号 / 名字的句子，
 *  句中有「左」记 L、「右」记 R（先出现者为准）。 */
function positionSideOf(
  position: string,
  asset: EpisodeManualData["assets"][number],
): "L" | "R" | null {
  if (!position) return null;
  const clauses = position.split(/[；;。\n]/);
  for (const clause of clauses) {
    const hit =
      (asset.code && clause.includes(asset.code)) ||
      (asset.name.length >= 2 && clause.includes(asset.name));
    if (!hit) continue;
    const li = clause.indexOf("左");
    const ri = clause.indexOf("右");
    if (li < 0 && ri < 0) continue;
    if (ri < 0 || (li >= 0 && li < ri)) return "L";
    return "R";
  }
  return null;
}

/** The deterministic continuity checks for one episode manual — every
 *  item the server can verify on its own, each reported pass/fail/n-a
 *  with the offending shots named. Manual-judgement items live in the
 *  manual's own checklist and are NOT computed here. */
function runManualChecks(
  manual: EpisodeManualData,
): ManualCheckResult[] {
  const results: ManualCheckResult[] = [];
  const round1 = (n: number) => Math.round(n * 10) / 10;

  // 1) Each shot: its B段 segment lengths sum to the shot's duration.
  {
    const bad: string[] = [];
    for (const s of manual.shots) {
      if (s.segments.length === 0) {
        bad.push(`第 ${s.no} 镜没有 B 段时间段`);
        continue;
      }
      const sum = s.segments.reduce(
        (acc, seg) => acc + Math.max(0, seg.endSec - seg.startSec),
        0,
      );
      if (Math.abs(sum - s.durationSec) > 0.5) {
        bad.push(
          `第 ${s.no} 镜时段合计 ${round1(sum)} 秒 ≠ 本镜时长 ${round1(s.durationSec)} 秒`,
        );
      }
    }
    results.push({
      key: "segment-sums",
      label: "各镜 B 段时间段之和 = 本镜时长",
      status: bad.length === 0 ? "pass" : "fail",
      detail:
        bad.length === 0
          ? `全部 ${manual.shots.length} 镜的时段划分都正好覆盖本镜时长`
          : bad.slice(0, 6).join("；"),
    });
  }

  // 2) All shots together: sum of shot durations = episode target.
  {
    const sum = manual.shots.reduce((acc, s) => acc + s.durationSec, 0);
    if (manual.targetDurationSec == null) {
      results.push({
        key: "shot-sum",
        label: "各镜时长之和 = 本集时长",
        status: "na",
        detail: `未设本集目标时长（各镜合计 ${round1(sum)} 秒）——在手册里填上目标时长后这一项会自动验`,
      });
    } else {
      const ok = Math.abs(sum - manual.targetDurationSec) <= 1;
      results.push({
        key: "shot-sum",
        label: "各镜时长之和 = 本集时长",
        status: ok ? "pass" : "fail",
        detail: ok
          ? `各镜合计 ${round1(sum)} 秒，与本集目标 ${round1(manual.targetDurationSec)} 秒一致`
          : `各镜合计 ${round1(sum)} 秒，本集目标 ${round1(manual.targetDurationSec)} 秒，差 ${round1(Math.abs(sum - manual.targetDurationSec))} 秒`,
      });
    }
  }

  // 3) Every asset code a shot references exists in the asset list.
  {
    const known = new Set(manual.assets.map((a) => a.code));
    const missing = new Set<string>();
    for (const s of manual.shots) {
      const refs = [
        s.sceneCode,
        ...s.characterCodes,
        ...s.propCodes,
        ...s.states.map((st) => st.code),
      ];
      for (const code of refs) {
        if (code && !known.has(code)) missing.add(code);
      }
    }
    results.push({
      key: "asset-refs",
      label: "镜头引用的资产编号都在本集资产清单里",
      status: missing.size === 0 ? "pass" : "fail",
      detail:
        missing.size === 0
          ? "所有引用编号都能在资产清单里找到"
          : `找不到这些编号对应的资产：${[...missing].slice(0, 8).join("、")}`,
    });
  }

  // 4) Dialogue fits its time slice at ≈4 spoken characters per second.
  {
    const bad: string[] = [];
    for (const s of manual.shots) {
      for (const seg of s.segments) {
        const chars = spokenCharCount(seg.dialogue);
        if (chars === 0) continue;
        const limit = 4 * Math.max(0, seg.endSec - seg.startSec);
        if (chars > limit) {
          bad.push(
            `第 ${s.no} 镜 ${round1(seg.startSec)}–${round1(seg.endSec)} 秒时段台词 ${chars} 字，按每秒约 4 字最多放 ${Math.floor(limit)} 字`,
          );
        }
      }
      const shotChars = spokenCharCount(s.dialogue);
      if (shotChars > 0 && shotChars > 4 * s.durationSec) {
        bad.push(
          `第 ${s.no} 镜整镜台词 ${shotChars} 字，本镜 ${round1(s.durationSec)} 秒按每秒约 4 字最多放 ${Math.floor(4 * s.durationSec)} 字`,
        );
      }
    }
    results.push({
      key: "dialogue-fit",
      label: "台词字数按每秒约 4 字放得进对应时段",
      status: bad.length === 0 ? "pass" : "fail",
      detail:
        bad.length === 0
          ? "所有台词都放得进各自的时段"
          : bad.slice(0, 6).join("；"),
    });
  }

  // 5) State cards only advance: an asset's state code never decreases
  //    from one shot to a later shot within this episode.
  {
    const seen = new Map<string, { state: number; shotNo: number }>();
    const bad: string[] = [];
    const ordered = [...manual.shots].sort((a, b) => a.no - b.no);
    for (const s of ordered) {
      for (const st of s.states) {
        const prev = seen.get(st.code);
        if (prev && st.state < prev.state) {
          bad.push(
            `资产 ${st.code} 的状态码在第 ${s.no} 镜回退（第 ${prev.shotNo} 镜是 ${prev.state}，这里变成 ${st.state}）`,
          );
        }
        if (!prev || st.state > prev.state) {
          seen.set(st.code, { state: st.state, shotNo: s.no });
        }
      }
    }
    results.push({
      key: "state-monotonic",
      label: "状态卡只进不退（同一资产的状态码在本集内不回退）",
      status: bad.length === 0 ? "pass" : "fail",
      detail:
        bad.length === 0
          ? "各资产的状态码在本集内只前进不回退"
          : bad.slice(0, 6).join("；"),
    });
  }

  // 6) 修缺口 A 的验：每镜的 characterCodes / propCodes / sceneCode
  //    必须列全该镜提示词里实际出现的资产（按 [编号] 或名字判定）。
  {
    const bad: string[] = [];
    for (const s of manual.shots) {
      const appearing = shotAppearingAssets(manual, s);
      for (const a of appearing) {
        if (a.kind === "character" && !s.characterCodes.includes(a.code)) {
          bad.push(`第 ${s.no} 镜提示词里出现了 [${a.code}]「${a.name}」，但 characterCodes 没列它`);
        } else if (
          (a.kind === "prop" || a.kind === "effect") &&
          !s.propCodes.includes(a.code)
        ) {
          bad.push(`第 ${s.no} 镜提示词里出现了 [${a.code}]「${a.name}」，但 propCodes 没列它`);
        } else if (a.kind === "scene" && s.sceneCode !== a.code) {
          bad.push(`第 ${s.no} 镜提示词里出现了场景 [${a.code}]「${a.name}」，但 sceneCode 是 ${s.sceneCode || "空"}`);
        }
      }
    }
    results.push({
      key: "asset-codes-complete",
      label: "每镜编号列表列全提示词里实际出现的资产",
      status: bad.length === 0 ? "pass" : "fail",
      detail:
        bad.length === 0
          ? "每镜的角色 / 道具 / 场景编号列表与提示词里实际出现的资产对得上"
          : bad.slice(0, 6).join("；"),
    });
  }

  // 7) 修缺口 B 的验：B 段一律用 [编号] 引用资产，不许用俗名；
  //    编号列表里的资产必须真在提示词里以 [编号] 出现（引用一致）。
  {
    const bad: string[] = [];
    for (const s of manual.shots) {
      for (const seg of s.segments) {
        // Strip legitimate "[CODE]" and "[CODE] 名字" forms first;
        // a name still standing after that is a bare common name.
        let stripped = seg.prompt;
        for (const a of manual.assets) {
          if (!a.code) continue;
          stripped = stripped.split(`[${a.code}]${a.name}`).join("");
          stripped = stripped.split(`[${a.code}] ${a.name}`).join("");
          stripped = stripped.split(`[${a.code}]`).join("");
        }
        for (const a of manual.assets) {
          if (a.name.length >= 2 && stripped.includes(a.name)) {
            bad.push(`第 ${s.no} 镜 B 段写了俗名「${a.name}」，没用 [${a.code}] 引用`);
          }
        }
      }
      // A listed code is consistent when the asset really appears in
      // this shot in SOME form ([CODE], full name, or a distinctive
      // name fragment — the same appearing rule the completeness
      // check uses; a lamp post whose light is written into the A段
      // IS in the shot). What fails here is a phantom listing: a code
      // whose asset never shows up in the shot at all.
      const appearingCodes = new Set(
        shotAppearingAssets(manual, s).map((a) => a.code),
      );
      for (const code of [...s.characterCodes, ...s.propCodes]) {
        if (code && !appearingCodes.has(code)) {
          bad.push(`第 ${s.no} 镜编号列表里有 ${code}，但这个资产在该镜 A/B 段提示词里根本没出现（幽灵编号）`);
        }
      }
    }
    results.push({
      key: "code-refs-b",
      label: "B 段资产一律用 [编号] 引用（不用俗名），编号与引用一致",
      status: bad.length === 0 ? "pass" : "fail",
      detail:
        bad.length === 0
          ? "B 段没有俗名引用，编号列表与提示词里的 [编号] 引用一致"
          : bad.slice(0, 6).join("；"),
    });
  }

  // 8) 站位声明 + 轴线锁：每镜要有站位声明；相邻两镜同一人物不越轴
  //    （换边必须在位移链里写明换位原因）。老手册（全镜都没写站位
  //    且没开打戏）报 n/a，不影响旧流程。
  {
    const anyPosition = manual.shots.some((s) => s.position.trim());
    if (!manual.combatEnabled && !anyPosition) {
      results.push({
        key: "positions-axis",
        label: "站位声明齐全且不越轴（180 度轴线）",
        status: "na",
        detail: "这一本手册还没有站位声明（新生成的手册会每镜写明站位与位移链）",
      });
    } else {
      const bad: string[] = [];
      const ordered = [...manual.shots].sort((a, b) => a.no - b.no);
      for (const s of ordered) {
        if (!s.position.trim()) {
          bad.push(`第 ${s.no} 镜缺站位声明（谁在左谁在右、朝哪边、轴线、位移链）`);
        }
      }
      const chars = manual.assets.filter((a) => a.kind === "character");
      for (let i = 1; i < ordered.length; i++) {
        const prev = ordered[i - 1]!;
        const cur = ordered[i]!;
        if (!prev.position.trim() || !cur.position.trim()) continue;
        for (const a of chars) {
          const ps = positionSideOf(prev.position, a);
          const cs = positionSideOf(cur.position, a);
          if (ps && cs && ps !== cs) {
            const explained =
              cur.position.includes("位移链") &&
              /(换位|绕到|越过|退到|进到|移动到|交换位置|松手)/.test(cur.position);
            if (!explained) {
              bad.push(
                `第 ${prev.no}→${cur.no} 镜 [${a.code}]「${a.name}」从画面${ps === "L" ? "左" : "右"}侧换到了${cs === "L" ? "左" : "右"}侧（越轴），第 ${cur.no} 镜的位移链没写明换位原因`,
              );
            }
          }
        }
      }
      results.push({
        key: "positions-axis",
        label: "站位声明齐全且不越轴（180 度轴线）",
        status: bad.length === 0 ? "pass" : "fail",
        detail:
          bad.length === 0
            ? "每镜都有站位声明，相邻镜同一人物的左右位置没有无交代的越轴"
            : bad.slice(0, 6).join("；"),
      });
    }
  }

  // 9–12) 投喂前机检（打戏）：生成前先验、不过就拦住不生成（省额度）。
  //    只在打戏模式开启时判定；没开打戏报 n/a，旧流程不受影响。
  if (!manual.combatEnabled) {
    for (const [key, label] of [
      ["preflight-actions", "投喂前机检 · 单镜独立动作不超过 2 个"],
      ["preflight-hitstop", "投喂前机检 · 命中瞬间有定住或收束"],
      ["preflight-camera", "投喂前机检 · 相邻区间机位或相对位置有变化"],
      ["preflight-static", "投喂前机检 · B 段无静止表演词"],
    ] as const) {
      results.push({
        key,
        label,
        status: "na",
        detail: "未开启打戏模式，这组打戏机检不适用",
      });
    }
  } else {
    // 9) 单镜（每个时段）独立动作不超过 2 个：按不同招式名计数。
    {
      const bad: string[] = [];
      for (const s of manual.shots) {
        s.segments.forEach((seg, si) => {
          const used = COMBAT_TECHNIQUES.filter((t) => seg.prompt.includes(t));
          if (used.length > 2) {
            bad.push(`第 ${s.no} 镜第 ${si + 1} 时段一口气写了 ${used.length} 个动作（${used.join("、")}），单镜独立动作不能超过 2 个`);
          }
        });
      }
      results.push({
        key: "preflight-actions",
        label: "投喂前机检 · 单镜独立动作不超过 2 个",
        status: bad.length === 0 ? "pass" : "fail",
        detail:
          bad.length === 0
            ? "每个时段的独立动作都在 2 个以内"
            : bad.slice(0, 6).join("；"),
      });
    }
    // 10) 命中瞬间有定住或收束（hit-stop / 起-爆-顿-收的「顿」「收」）。
    {
      const bad: string[] = [];
      for (const s of manual.shots) {
        s.segments.forEach((seg, si) => {
          const hasHit =
            COMBAT_HIT_WORDS.some((w) => seg.prompt.includes(w)) ||
            COMBAT_TECHNIQUES.some((t) => seg.prompt.includes(t));
          if (!hasHit) return;
          const hasStop = COMBAT_HIT_STOP_WORDS.some((w) =>
            seg.prompt.includes(w),
          );
          if (!hasStop) {
            bad.push(`第 ${s.no} 镜第 ${si + 1} 时段有出招 / 命中，但没写命中定住或收束（hit-stop）`);
          }
        });
      }
      results.push({
        key: "preflight-hitstop",
        label: "投喂前机检 · 命中瞬间有定住或收束",
        status: bad.length === 0 ? "pass" : "fail",
        detail:
          bad.length === 0
            ? "每个有出招 / 命中的时段都写了命中定住或收束"
            : bad.slice(0, 6).join("；"),
      });
    }
    // 11) 相邻区间机位或相对位置有变化（摄影机行为锁的一半：禁站桩）。
    {
      const bad: string[] = [];
      const ordered = [...manual.shots].sort((a, b) => a.no - b.no);
      const camSig = (s: EpisodeManualData["shots"][number]): string =>
        COMBAT_CAMERA_WORDS.filter((w) =>
          [s.imagePrompt, ...s.segments.map((x) => x.prompt)].some(
            (t) => cameraWordsIn(t).includes(w),
          ),
        ).join(",");
      const sideSig = (s: EpisodeManualData["shots"][number]): string =>
        manual.assets
          .filter((a) => a.kind === "character")
          .map((a) => positionSideOf(s.position, a) ?? "-")
          .join(",");
      for (let i = 1; i < ordered.length; i++) {
        const prev = ordered[i - 1]!;
        const cur = ordered[i]!;
        // 机位词集合为空对为空不算机位相同（两镜都没写机位词，
        // 没有证据就不拦）；非空集合相同且相对位置也没变才判。
        if (
          camSig(prev) !== "" &&
          camSig(prev) === camSig(cur) &&
          sideSig(prev) === sideSig(cur)
        ) {
          bad.push(`第 ${prev.no}→${cur.no} 镜机位与人物相对位置都没变（打戏禁站桩式对打，相邻区间至少变一样）`);
        }
      }
      results.push({
        key: "preflight-camera",
        label: "投喂前机检 · 相邻区间机位或相对位置有变化",
        status: bad.length === 0 ? "pass" : "fail",
        detail:
          bad.length === 0
            ? "相邻镜之间机位或人物相对位置都有变化"
            : bad.slice(0, 6).join("；"),
      });
    }
    // 12) B 段无静止表演词（无静止表演硬规则）。
    {
      const bad: string[] = [];
      for (const s of manual.shots) {
        for (const seg of s.segments) {
          const hit = COMBAT_STATIC_WORDS.filter((w) => seg.prompt.includes(w));
          if (hit.length > 0) {
            bad.push(`第 ${s.no} 镜 B 段出现了静止表演词「${hit.join("、")}」（情绪与蓄力必须在运动中完成，唯一允许的定格是命中瞬间 1–2 帧微停顿）`);
            break;
          }
        }
      }
      results.push({
        key: "preflight-static",
        label: "投喂前机检 · B 段无静止表演词",
        status: bad.length === 0 ? "pass" : "fail",
        detail:
          bad.length === 0
            ? "B 段没有对峙 / 蓄势 / 悬停 / 站立 / 特写定格这类静止表演词"
            : bad.slice(0, 6).join("；"),
      });
    }
  }

  return results;
}

/** Re-tile one shot's B段 segments so they chain head-to-tail and
 *  exactly cover the shot's duration, preserving each segment's
 *  relative length (prompts and dialogue untouched). */
function rescaleShotSegments(
  shot: EpisodeManualData["shots"][number],
): void {
  const segs = [...shot.segments].sort((a, b) => a.startSec - b.startSec);
  if (segs.length === 0) return;
  const dur = shot.durationSec;
  const total = segs.reduce(
    (acc, s) => acc + Math.max(0, s.endSec - s.startSec),
    0,
  );
  let t = 0;
  segs.forEach((s, i) => {
    const len =
      total > 0
        ? (Math.max(0, s.endSec - s.startSec) / total) * dur
        : dur / segs.length;
    s.startSec = Math.round(t * 10) / 10;
    s.endSec =
      i === segs.length - 1 ? dur : Math.round((t + len) * 10) / 10;
    t += len;
  });
  shot.segments = segs;
}

/** 确定性修复（generateManual 自检门用）：能不靠模型就修好的未过项
 *  逐项修——时段重标定、本集总时长校准（调末镜时长）、状态码只进
 *  不退钳制、未知编号清除、命中时段补定住收束、静止表演词换成运动
 *  描写、相邻镜机位没变的给后一镜换一个机位词。内容层面的未过
 *  （单时段动作 >2、台词放不下、站位缺失 / 越轴、编号引用）不在
 *  这里硬凑：编号引用走 normalizeManualShotRefs，其余交给
 *  generateManual 的有界重写轮；重写后仍未过就拦截不交付。 */
function repairManualDeterministic(
  manual: EpisodeManualData,
  failingKeys: ReadonlySet<string>,
): void {
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const ordered = [...manual.shots].sort((a, b) => a.no - b.no);

  if (failingKeys.has("segment-sums")) {
    for (const s of manual.shots) rescaleShotSegments(s);
  }
  if (failingKeys.has("shot-sum") && manual.targetDurationSec != null) {
    const sum = manual.shots.reduce((acc, s) => acc + s.durationSec, 0);
    const diff = round1(manual.targetDurationSec - sum);
    if (Math.abs(diff) > 1) {
      const last = ordered[ordered.length - 1];
      if (last) {
        const nd = round1(last.durationSec + diff);
        if (nd >= 2 && nd <= 60) {
          last.durationSec = nd;
          rescaleShotSegments(last);
        }
      }
    }
  }
  if (failingKeys.has("state-monotonic")) {
    const seen = new Map<string, number>();
    for (const s of ordered) {
      for (const st of s.states) {
        const prev = seen.get(st.code);
        if (prev !== undefined && st.state < prev) st.state = prev;
        if (prev === undefined || st.state > prev) {
          seen.set(st.code, st.state);
        }
      }
    }
  }
  if (failingKeys.has("asset-refs")) {
    const known = new Set(manual.assets.map((a) => a.code));
    const stripUnknown = (text: string): string =>
      text
        .replace(/\[([A-Z]{2,4}-[A-Z0-9]+)\]/g, (m: string, code: string) =>
          known.has(code) ? m : "",
        )
        .replace(/[ \t]{2,}/g, " ");
    for (const s of manual.shots) {
      if (s.sceneCode && !known.has(s.sceneCode)) s.sceneCode = "";
      s.characterCodes = s.characterCodes.filter((c) => known.has(c));
      s.propCodes = s.propCodes.filter((c) => known.has(c));
      s.states = s.states.filter((st) => known.has(st.code));
      s.imagePrompt = stripUnknown(s.imagePrompt);
      s.position = stripUnknown(s.position);
      for (const seg of s.segments) seg.prompt = stripUnknown(seg.prompt);
    }
  }
  if (failingKeys.has("preflight-hitstop")) {
    for (const s of manual.shots) {
      for (const seg of s.segments) {
        const hasHit =
          COMBAT_HIT_WORDS.some((w) => seg.prompt.includes(w)) ||
          COMBAT_TECHNIQUES.some((t) => seg.prompt.includes(t));
        if (!hasHit) continue;
        if (COMBAT_HIT_STOP_WORDS.some((w) => seg.prompt.includes(w))) {
          continue;
        }
        seg.prompt =
          `${seg.prompt}，命中瞬间定格微停顿、随即收束`.slice(0, 2400);
      }
    }
  }
  if (failingKeys.has("preflight-static")) {
    // 静止表演词 → 运动中的等价描写（长串在前；替换结果不引入新的
    // 静止词 / 招式名 / 命中词，不会把别的机检项碰坏）。
    const swaps: [string, string][] = [
      ["特写定格", "快速特写"],
      ["定格特写", "快速特写"],
      ["凝视不动", "移动中注视"],
      ["对峙", "交锋"],
      ["蓄势", "移动中蓄力"],
      ["悬停", "掠过"],
      ["站立", "迈步"],
      ["伫立", "迈步前行"],
      ["静止", "运动"],
    ];
    for (const s of manual.shots) {
      for (const seg of s.segments) {
        let out = seg.prompt;
        for (const [from, to] of swaps) out = out.split(from).join(to);
        seg.prompt = out;
      }
    }
  }
  if (failingKeys.has("preflight-camera")) {
    // 与 preflight-camera 检查同一套签名：机位词集合与人物左右签名
    // 都没变的接缝，给后一镜的最后一个时段补一个前一镜没有的机位
    // 词——只改机位这一样，剧情与动作不动。
    const camSig = (
      s: EpisodeManualData["shots"][number],
    ): Set<string> =>
      new Set(
        COMBAT_CAMERA_WORDS.filter((w) =>
          [s.imagePrompt, ...s.segments.map((x) => x.prompt)].some((t) =>
            cameraWordsIn(t).includes(w),
          ),
        ),
      );
    const sideSig = (s: EpisodeManualData["shots"][number]): string =>
      manual.assets
        .filter((a) => a.kind === "character")
        .map((a) => positionSideOf(s.position, a) ?? "-")
        .join(",");
    for (let i = 1; i < ordered.length; i++) {
      const prev = ordered[i - 1]!;
      const cur = ordered[i]!;
      const prevCam = camSig(prev);
      const curCam = camSig(cur);
      const sameCam =
        prevCam.size > 0 &&
        prevCam.size === curCam.size &&
        [...prevCam].every((w) => curCam.has(w));
      if (!sameCam || sideSig(prev) !== sideSig(cur)) continue;
      const word = COMBAT_CAMERA_WORDS.find((w) => !prevCam.has(w));
      if (!word) continue;
      const note = `（本镜改用${word}）`;
      const lastSeg = cur.segments[cur.segments.length - 1];
      if (lastSeg) {
        lastSeg.prompt = `${lastSeg.prompt}${note}`.slice(0, 2400);
      } else {
        cur.imagePrompt = `${cur.imagePrompt}${note}`.slice(0, 1200);
      }
    }
  }
}

/** The source repo's reference syntax must never reach a prompt: strip
 *  any {{Mixed N}}-style placeholder the model might have copied from
 *  generic templates. Canvas references are [CODE] asset codes only. */
function scrubMixedRefs(text: string): string {
  return text
    .replace(/\{\{\s*Mixed\s*\d+\s*\}\}/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const identityShape = z.object({
  id: z.string(),
  projectId: z.string(),
  kind: z.enum(["character", "scene", "prop", "effect"]),
  name: z.string(),
  // The template image: for a character, its generated character card;
  // for a scene/prop/effect, its reference image. There is no text
  // description anymore — the card/image itself is the template (v26).
  refBlobKey: z.string().nullable(),
  refUrl: z.string().nullable(),
  // 不变锚点: 3–4 invariant features of this asset card (never-change
  // traits), carried into each episode's director-manual asset list.
  anchors: z.array(z.string()),
  updatedAt: z.string().nullable(),
  createdAt: z.string(),
});

/* ---------- 模板库接入生成：规划类 action 先读模板库 ----------
   planWorkflow / structureScript / planInteractiveStory 在调用模型前先读
   本画布的模板库（原「身份库」）：同名角色/场景/道具的模板图（角色＝
   角色卡）随节点/镜头带上（identityRef），客户端铺画布时据此挂模板图
   节点，生成时模板图作为图片输入直传——形象由图片锁定，不再有标准
   描述文字（角色圣经已按用户要求删除，v26）。 */

const identityRefShape = z.object({
  identityId: z.string(),
  name: z.string(),
  refBlobKey: z.string().nullable(),
  refUrl: z.string().nullable(),
});

type IdentityRef = z.infer<typeof identityRefShape>;

const workflowPlanOutShape = z.object({
  title: z.string(),
  summary: z.string(),
  nodes: z.array(
    z.object({
      key: z.string(),
      type: z.enum(["text", "image", "video"]),
      title: z.string(),
      prompt: z.string(),
      identityRef: identityRefShape.nullable(),
    }),
  ),
  edges: z.array(z.object({ from: z.string(), to: z.string() })),
});

const storyboardOutShape = z.object({
  title: z.string(),
  logline: z.string(),
  palette: z.array(z.string()),
  characters: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      identityRef: identityRefShape.nullable(),
    }),
  ),
  scenes: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      identityRef: identityRefShape.nullable(),
    }),
  ),
  shots: z.array(
    z.object({
      scene: z.string(),
      shotSize: z.string(),
      camera: z.string(),
      visual: z.string(),
      dialogue: z.string(),
      durationSec: z.number(),
      imagePrompt: z.string(),
      videoPrompt: z.string(),
      lighting: z.string(),
      artDirection: z.string(),
      vfx: z.string(),
      subtitleZh: z.string(),
      subtitleEn: z.string(),
      // True when the server had to strip appearance/clothing text out of
      // the model's videoPrompt (motion-only rule) after the fact.
      videoPromptCleaned: z.boolean(),
      identityRefs: z.array(identityRefShape),
    }),
  ),
});

const interactiveStoryOutShape = z.object({
  title: z.string(),
  logline: z.string(),
  startKey: z.string(),
  segments: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      text: z.string(),
      imagePrompt: z.string(),
      videoPrompt: z.string(),
      ending: z.boolean(),
      choices: z.array(z.object({ label: z.string(), to: z.string() })),
      identityRefs: z.array(identityRefShape),
    }),
  ),
});

interface IdentityLite {
  id: string;
  kind: "character" | "scene" | "prop" | "effect";
  name: string;
  refBlobKey: string | null;
  anchors: string[];
}

const IDENTITY_KIND_LABEL: Record<IdentityLite["kind"], string> = {
  character: "角色",
  scene: "场景",
  prop: "道具",
  effect: "特效",
};

/** The identities.anchors column stores a JSON array of short strings;
 *  anything malformed degrades to no anchors rather than breaking reads. */
function parseAnchors(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a): a is string => typeof a === "string")
      .map((a) => a.trim())
      .filter(Boolean)
      .slice(0, 6);
  } catch {
    return [];
  }
}

/** Reads a project's identity library (empty when no projectId is given). */
async function loadIdentities(
  ctx: Ctx,
  projectId: string | undefined,
): Promise<IdentityLite[]> {
  if (!projectId) return [];
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.identities)
    .where(eq(schema.identities.projectId, projectId))
    .orderBy(asc(schema.identities.createdAt));
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    name: r.name,
    refBlobKey: r.refBlobKey,
    anchors: parseAnchors(r.anchors),
  }));
}

/** Prompt block listing the template library: names only — a template's
 *  look lives in its card/reference image, which travels as an image
 *  input at generation time, never as description text. */
function identityLibraryBlock(identities: IdentityLite[]): string {
  if (identities.length === 0) return "";
  const lines = identities.map(
    (i) =>
      `- ${IDENTITY_KIND_LABEL[i.kind]}「${i.name}」${i.refBlobKey ? "（有模板图：角色卡/参考图，生成时直传锁形象）" : "（暂无模板图）"}`,
  );
  return [
    "本画布模板库（已登记的角色/场景/道具，优先级最高；形象一律以各自的模板图为准，不要在提示词里另编它们的外貌/环境文字）：",
    ...lines,
  ].join("\n");
}

async function toIdentityRef(
  ctx: Ctx,
  identity: IdentityLite,
): Promise<IdentityRef> {
  // A stale refBlobKey (blob gone) must not break planning: the identity
  // then simply travels without a reference image.
  let refUrl: string | null = null;
  if (identity.refBlobKey) {
    try {
      refUrl = await ctx.blobs.getUrl(identity.refBlobKey);
    } catch {
      refUrl = null;
    }
  }
  return {
    identityId: identity.id,
    name: identity.name,
    refBlobKey: refUrl ? identity.refBlobKey : null,
    refUrl,
  };
}

/** Stable display asset ID for a template-library entry (reference-image
 *  assetization, from muse-video-skill): CHR-XXXXXX for characters,
 *  SCN-XXXXXX for scenes, PRP-XXXXXX for props. Prompts and plans refer to
 *  a subject by this ID across the whole chain instead of re-describing
 *  it; the ID is derived from the identity row's own id, so it never
 *  changes for a given entry. The client mirrors this exact derivation. */
function assetIdForIdentity(identity: IdentityLite): string {
  const prefix =
    identity.kind === "character"
      ? "CHR"
      : identity.kind === "scene"
        ? "SCN"
        : identity.kind === "effect"
          ? "FX"
          : "PRP";
  return `${prefix}-${identity.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

/** Motion-only enforcement for video prompts: any run of ≥8 consecutive
 *  characters copied out of a character/scene description (the storyboard
 *  model's own setting text) is cut out of the prompt. The model sometimes
 *  pastes the whole description into the videoPrompt; left in, the video
 *  tool re-draws the character from words instead of animating the first
 *  frame. Anchored on shared 8-char runs, expanded to the maximal common
 *  span, repeated until clean. */
function stripDescriptionLeak(
  prompt: string,
  descriptions: string[],
): { text: string; cleaned: boolean } {
  let text = prompt;
  let cleaned = false;
  for (const raw of descriptions) {
    const d = raw.trim();
    if (d.length < 8) continue;
    let guard = 0;
    while (text.length >= 8 && guard++ < 8) {
      let anchor = -1;
      let anchorAt = -1;
      for (let i = 0; i + 8 <= d.length; i++) {
        const idx = text.indexOf(d.slice(i, i + 8));
        if (idx >= 0) {
          anchor = i;
          anchorAt = idx;
          break;
        }
      }
      if (anchor < 0) break;
      let ds = anchor;
      let de = anchor + 8;
      let ts = anchorAt;
      let te = anchorAt + 8;
      while (ds > 0 && ts > 0 && d[ds - 1] === text[ts - 1]) {
        ds--;
        ts--;
      }
      while (de < d.length && te < text.length && d[de] === text[te]) {
        de++;
        te++;
      }
      text = text.slice(0, ts) + text.slice(te);
      cleaned = true;
    }
  }
  if (cleaned) {
    text = text
      .replace(/（[^（）]*[：:]\s*）/g, "")
      .replace(/\([^()]*[:：]\s*\)/g, "")
      .replace(/（\s*）/g, "")
      .replace(/\(\s*\)/g, "")
      .replace(/[，、；：·\s]{2,}/g, "，")
      .replace(/^[，、；：·\s]+/, "")
      .replace(/[，、；：·\s]+$/, "")
      .trim();
  }
  return { text, cleaned };
}

const EXT_CONTENT_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/* ---------- blobKey 传图 ----------
   Callers (the canvas UI, the user's agent) pass a blobKey instead of
   base64: the image already lives in this artifact's blob store, so only
   the key travels. ctx.blobs.getUrl() returns a relative ./blobs/<token>
   URL that the action worker cannot fetch (no origin), so the bytes are
   read host-side through the privileged readBlobImage contract, which
   passes PNG/JPEG through untouched (verified: ctx.inference.complete
   accepts a full-size 1448×1086 / 2.6MB PNG directly) and downscales
   oversized images to a max-edge JPEG before they reach inference. */

interface InferenceImage {
  dataBase64: string;
  mimeType: "image/png" | "image/jpeg";
}

async function imageFromBlobKey(
  ctx: Ctx,
  blobKey: string,
): Promise<InferenceImage> {
  const head = await ctx.blobs.head(blobKey).catch(() => null);
  if (!head) throw new Error("引用的图片素材不存在或已被删除");
  if (head.contentType.startsWith("video/")) {
    throw new Error("引用的素材不是图片");
  }
  // If a runtime ever hands out an absolute blob URL, fetch it directly;
  // the local runtime's relative URL falls through to the privileged
  // reader below.
  const url = await ctx.blobs.getUrl(blobKey).catch(() => null);
  if (url && /^https?:\/\//i.test(url)) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const ct = res.headers.get("content-type") ?? head.contentType;
        if (
          (ct === "image/png" || ct === "image/jpeg") &&
          buf.length <= 6_000_000
        ) {
          return { dataBase64: buf.toString("base64"), mimeType: ct };
        }
      }
    } catch {
      // fall through to the privileged reader
    }
  }
  const img = await ctx.executePrivileged(Privileged.readBlobImage, {
    blobKey,
    maxEdge: 1024,
    rawMaxBytes: 6_000_000,
    rawMaxEdge: 4096,
  });
  return { dataBase64: img.dataBase64, mimeType: img.mimeType };
}

/* ---------- 角色卡模板（v26）：角色卡就是人物模板 ----------
   The character-bible system (canonical text descriptions, lock
   versions, keyframe-vs-bible verification with a 99-point gate,
   automatic face/makeup refinement rounds) is DELETED at the user's
   direction: the bible demonstrably did not hold the face or the outfit
   (frames kept coming back with the wrong face and the wrong clothes),
   so consistency is now carried by one artifact only — the generated
   character card. A character's card (the identity row's refBlobKey) is
   its template: every generation channel hands the card itself, plus
   its positional crops (enlarged portrait cell as the dedicated face
   reference — located tight since v31: face and hair only, the cell's
   handwritten text and white border excluded; orientation-locked
   PORTRAIT since v32: the tight box alone came out landscape
   (1129×1024) and a portrait video's model discarded it as a first
   frame, so the host crop now forces height > width and the video
   path validates the cropped aspect against the video's direction,
   re-cropping on mismatch — full-body front cell,
   and the single enlarged fabric-swatch cell as the costume colour
   reference, never the whole costume-details strip — real pixels,
   never re-drawn), to the media tool as image inputs. No description
   text is locked, no frame is verified against a bible, and no frame
   is blocked from becoming a video by a check. */

/** The card's featured-portrait crop travels enlarged to at least this
 *  many pixels on its shortest edge — as the generation channels'
 *  dedicated face reference. At the cell's native few hundred pixels
 *  the face and makeup are encoded too coarsely for the model to lock
 *  onto. */
const PORTRAIT_CROP_MIN_EDGE = 1024;

/** The costume FABRIC crop travels enlarged the same way (v31): the
 *  fabric swatch cell on a card is tiny (~200×120 px inside the old
 *  whole COSTUME DETAILS strip), so at native size the generation
 *  model cannot read the exact hues off it and falls back to the
 *  bright classic palette it knows best. Only the single fabric cell
 *  is cropped now — never the whole four-cell details strip, whose
 *  text labels and mixed cells made the colours unreadable. */
const FABRIC_CROP_MIN_EDGE = 1024;

/** Segmented-generation face gate pass lines (checkSegmentFace).
 *  v42 set them at 50 / 50 / 55 — a deliberate "gross-failure gate"
 *  calibrated to pass the drift measured on the user's real run
 *  (segment keyframes at face 58–60 / makeup 62–68). v43 diagnosis
 *  (2026-11-23, user's real canvas, segment 2 · 劫匪冲来 vs the 示例角色
 *  card, frames compared item by item): the segment-2 KEYFRAME is
 *  acceptably close to the card, but the finished CLIP re-rendered
 *  the face — longer/leaner face shape, narrower slanted eyes with
 *  smoky shadow, straighter heavier brows, higher sculpted nose,
 *  thinner darker lips, longer pointier chin, plainly heavier
 *  makeup — a different person by the rubric's own bands (multiple
 *  proportion drifts = the <65 zone), consistent from first to last
 *  frame. Three stacked reasons the user saw "62/100, 4 drifts,
 *  nothing about the face":
 *    (1) The report the user reads (verifyVideoFrames 抽帧核对） never
 *        received the card at all — it compares frames against the
 *        prompt text only, and video prompts carry no appearance
 *        text by design, so the face was never an input to that
 *        check and could never appear in its report. Fixed in v43:
 *        verifyVideoFrames takes the card reference and face drift
 *        becomes a mandatory, score-capping report section.
 *    (2) The v42 pass lines sat BELOW the judge rubric's own
 *        "already a different person" boundary (65): scores that the
 *        rubric itself describes as multiple proportion drifts
 *        passed both gates. The user's standard is their own eyes —
 *        visible proportion drift IS drift — so the lines now sit
 *        at the floor of the rubric's "same person" band: face 78
 *        (78–89 = same person, at most slight proportion deviation;
 *        65–77 already means one-to-two proportion drifts), makeup
 *        75. "Scene-scale faces can't reach close-up scores" is no
 *        longer accepted as a reason to pass a drifted face: the
 *        rubric scores scale-free proportions, not detail, and a
 *        segment that cannot clear the line is regenerated or
 *        honestly failed on its node, never waved through.
 *    (3) Score-only gating let an inflated score override the
 *        itemized verdict, so the keyframe rule now also fails on
 *        the items themselves: a drifted face shape （脸型）, or two
 *        or more drifted traits among 脸型/眼睛/眉形/鼻子/嘴唇/下巴/
 *        妆容， fails the keyframe no matter what the score says.
 *  The video gate keeps its boolean spine (every judgeable frame
 *  samePerson + makeupMatch + costumeMatch) with the per-frame face
 *  line raised to the same 78. These are regeneration gates, not a
 *  similarity guarantee.
 *
 *  v44 (user, on the regenerated segment 2: "还是飘，脸部的光线，
 *  脸部的变形"): the current segment-2 clip on the canvas
 *  (gen/示例任务A, created 2026-11-23T06:07Z) is a POST-v43
 *  regeneration — the pre-fix clip was gen/示例任务B — and its frames
 *  still drift, in exactly the two dimensions no gate itemized:
 *    (1) LIGHT. The card's featured portrait is lit by bright,
 *        even, soft, neutral studio light; the clip re-lights the
 *        face with warm directional sunlight — one side of the face
 *        falls into hard shadow, the skin tone shifts warm. Checked
 *        against the gate code: the eight keyframe items were
 *        脸型/眼睛/眉形/鼻子/嘴唇/下巴/妆容/服装颜色 — lighting was
 *        NOT among them; video mode had no lighting field either;
 *        verifyVideoFrames' face section didn't compare light; and
 *        the generation side had no lighting lock (the sheet
 *        analysis didn't even read the card's face light). Light
 *        was nobody's item, so a re-lit face passed everything.
 *    (2) DEFORMATION. The clip's face progressively elongates and
 *        narrows from first to last frame. 脸型 nominally covers
 *        proportions and its drift hard-fails the KEYFRAME gate —
 *        but video mode had no deformation verdict of its own: the
 *        warp was folded into the holistic samePerson boolean and
 *        the faceScore, so a face that warped while staying "the
 *        same person" at 78+ passed.
 *  Fix: lighting and deformation become first-class judged items.
 *  The sheet analysis now reads the card's face lighting （光源方向/
 *  明暗/色温） and the video prompt gains a fifth verbatim lock
 *  stating it (after the makeup lock). checkSegmentFace keyframe
 *  mode judges 10 items — the previous 8 plus 脸部光线 and 脸部变形 —
 *  with deformation drift hard-failing under the face-shape rule
 *  (a warped face fails regardless of score, like 脸型）, and
 *  lighting counted in the trait-drift pool. Video mode gains
 *  per-frame lightingMatch and deformed booleans, both required to
 *  pass. verifyVideoFrames' face section itemizes 光线 and 变形
 *  alongside the other face items. */
const SEGMENT_KEYFRAME_FACE_PASS_SCORE = 78;
const SEGMENT_KEYFRAME_MAKEUP_PASS_SCORE = 75;
const SEGMENT_VIDEO_FACE_PASS_SCORE = 78;
/** A keyframe also fails when this many of its face traits
 *  （脸型/眼睛/眉形/鼻子/嘴唇/下巴/妆容/脸部光线） are judged drifted
 *  — or when 脸型 or 脸部变形 alone drifted — regardless of the
 *  numeric scores. */
const SEGMENT_KEYFRAME_MAX_TRAIT_DRIFTS = 1;

/** v45 — verdict write-back: a finished check must LAND on its node
 *  before the action returns. Incident (user's real canvas, segment
 *  2 · 劫匪冲来， gen/示例任务A): a checkSegmentFace re-check of the
 *  clip ran to completion and returned 未过 (face 58,
 *  lightingMatch: false, pass: false) — but nothing wrote that
 *  verdict anywhere. The node kept its pre-fix status "视频已生成 ·
 *  自动抽帧核对没跑成" and the folded report stayed the OLD
 *  pre-face-check report, so on the canvas the re-check effectively
 *  never happened. Root cause: both check actions were pure
 *  functions — they returned the verdict to whoever called them and
 *  relied on that caller to patch the node; any caller that is not
 *  the live canvas client (an agent re-check, a transport retry
 *  whose response never reached the client) silently dropped it.
 *  Fix: checkSegmentFace and verifyVideoFrames accept an optional
 *  projectId + nodeId; when present, the handler formats the
 *  itemized verdict （脸分 / 光线 / 变形 / 妆容 / 服装 / 是否通过）
 *  and writes it into that node's verifyReport + statusNote in the
 *  stored project graph BEFORE returning, and the response carries
 *  writeBack: "ok" | "failed" | "skipped" (+ writeBackError) so a
 *  failure is never silent either. The write itself retries once;
 *  if the full write still fails, a trace write puts the verdict
 *  summary + the failure itself into the node's statusNote alone —
 *  a conclusion is never dropped without a mark on the node. */
interface FaceGateCore {
  kind: "keyframe" | "video";
  pass: boolean;
  unverifiable: boolean;
  faceScore: number;
  makeupScore: number | null;
  items: { key: string; label: string; match: boolean; note: string }[];
  frames: {
    label: string;
    faceVisible: boolean;
    samePerson: boolean;
    faceScore: number;
    makeupMatch: boolean;
    costumeMatch: boolean;
    lightingMatch: boolean;
    deformed: boolean;
    note: string;
  }[];
  summary: string;
}

interface VerdictWriteOutcome {
  attempted: boolean;
  ok: boolean;
  error: string;
}

async function writeVerdictToNode(
  ctx: Ctx,
  projectId: string | undefined,
  nodeId: string | undefined,
  report: string,
  note: string,
): Promise<VerdictWriteOutcome> {
  if (!projectId || !nodeId) return { attempted: false, ok: false, error: "" };
  const loadGraph = async (): Promise<{
    graph: { nodes?: Record<string, unknown>[] };
    node: Record<string, unknown>;
  }> => {
    const db = ctx.db<typeof schema>();
    const rows = await db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, projectId))
      .limit(1);
    const row = rows[0];
    if (!row) throw new Error("项目不存在");
    const graph = JSON.parse(row.graphJson) as {
      nodes?: Record<string, unknown>[];
    };
    const nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) throw new Error("节点不存在");
    return { graph, node };
  };
  const saveGraph = async (graph: unknown): Promise<void> => {
    const db = ctx.db<typeof schema>();
    await db
      .update(schema.projects)
      .set({ graphJson: JSON.stringify(graph), updatedAt: new Date() })
      .where(eq(schema.projects.id, projectId));
  };
  let lastError = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { graph, node } = await loadGraph();
      node.verifyReport = report;
      node.statusNote = note;
      await saveGraph(graph);
      return { attempted: true, ok: true, error: "" };
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  // Trace fallback: the full report write failed twice — at minimum
  // the verdict summary and the failure itself go onto the node's
  // note, so the conclusion leaves a mark instead of vanishing.
  try {
    const { graph, node } = await loadGraph();
    node.statusNote =
      `⚠ 核对结论写回失败（${lastError.slice(0, 80)}），结论摘要：${note}`.slice(
        0,
        800,
      );
    await saveGraph(graph);
  } catch (e) {
    const traceError = e instanceof Error ? e.message : String(e);
    return {
      attempted: true,
      ok: false,
      error: `${lastError}；留痕写入也失败：${traceError}`,
    };
  }
  return { attempted: true, ok: false, error: lastError };
}

/** The itemized face-gate verdict as the node's report + note —
 *  the same wording the segmented client flow writes, so a verdict
 *  reads identically whoever ran the check. A failed face always
 *  carries the ⚠ 脸部漂移 marker in the note. */
function faceGateReportAndNote(
  v: FaceGateCore,
  faceRefKind: "crop" | "card",
): { report: string; note: string } {
  const refText = faceRefKind === "crop" ? "特写肖像格" : "整卡";
  if (v.kind === "keyframe") {
    const verdict = v.pass
      ? "✓ 通过"
      : v.unverifiable
        ? "？ 看不到脸，没法严判"
        : "✗ 未过";
    const report = [
      `关键帧验脸（分段验脸闸门 · 对角色卡${refText}）：${verdict}（脸 ${v.faceScore} 分、妆 ${v.makeupScore ?? "—"} 分，过线标准：脸 ≥78、妆 ≥75、脸型与脸部变形不得漂移、逐项至多漂一项）`,
      ...v.items.map(
        (it) => `· ${it.label}：${it.match ? "✓ 对得上" : "✗ 漂移"}——${it.note}`,
      ),
      v.summary,
    ].join("\n");
    const drifts = v.items.filter((i) => !i.match);
    const note = v.pass
      ? `关键帧验脸通过（脸 ${v.faceScore} 分、妆 ${v.makeupScore ?? "—"} 分）${drifts.length ? `，但逐项仍有一处偏差：${drifts.map((d) => d.label).join("、")}` : ""}——逐项结论在节点下方「抽帧核对报告」`
      : v.unverifiable
        ? `关键帧验脸没法严判：画面里看不到主角的脸（${v.summary}）`
        : `⚠ 脸部漂移：关键帧验脸未过（脸 ${v.faceScore} 分、妆 ${v.makeupScore ?? "—"} 分${drifts.length ? `；漂移项：${drifts.map((d) => `${d.label}：${d.note}`).join("；")}` : ""}）——逐项结论在节点下方「抽帧核对报告」`;
    return { report, note };
  }
  const verdict = v.pass
    ? "✓ 通过"
    : v.unverifiable
      ? "？ 抽帧里脸太小或看不清，没法严判"
      : "✗ 未过——脸部漂移";
  const report = [
    `脸部核对（分段验脸闸门 · 对角色卡${refText}）：${verdict}（可判读帧最低脸贴合 ${v.faceScore} 分，过线标准：每帧同一个人且脸 ≥78、妆容路数与服装颜色对得上、脸部光线（方向/明暗/色温）与卡一致、脸不变形）`,
    ...v.frames.map((f) =>
      f.faceVisible
        ? `· ${f.label}：脸贴合 ${f.faceScore} 分${f.samePerson ? "" : "、已不是卡上同一个人"}${f.makeupMatch ? "" : "、妆容路数不对"}${f.costumeMatch ? "" : "、服装颜色不对"}${f.lightingMatch ? "" : "、脸部光线不对（方向/明暗/色温与卡不一致）"}${f.deformed ? "、脸部变形（五官比例被拉扯）" : ""}——${f.note}`
        : `· ${f.label}：看不到脸——${f.note}`,
    ),
    v.summary,
  ].join("\n");
  const bad = v.frames.filter(
    (f) =>
      f.faceVisible &&
      (!f.samePerson ||
        f.faceScore < SEGMENT_VIDEO_FACE_PASS_SCORE ||
        !f.makeupMatch ||
        !f.costumeMatch ||
        !f.lightingMatch ||
        f.deformed),
  );
  const bits: string[] = [];
  if (bad.some((f) => !f.samePerson || f.faceScore < SEGMENT_VIDEO_FACE_PASS_SCORE))
    bits.push("脸不贴卡");
  if (bad.some((f) => !f.lightingMatch)) bits.push("脸部光线未对上");
  if (bad.some((f) => f.deformed)) bits.push("脸部变形");
  if (bad.some((f) => !f.makeupMatch)) bits.push("妆容路数不对");
  if (bad.some((f) => !f.costumeMatch)) bits.push("服装颜色不对");
  const note = v.pass
    ? `抽帧验脸通过（首/中/末帧最低脸贴合 ${v.faceScore} 分）：${v.summary}——逐帧结论在节点下方「抽帧核对报告」`
    : v.unverifiable
      ? `抽帧验脸没法严判：${v.summary}`
      : `⚠ 脸部漂移：抽帧验脸未过（可判读帧最低脸贴合 ${v.faceScore} 分${bits.length ? `；${bits.join("、")}` : ""}）——逐帧结论在节点下方「抽帧核对报告」`;
  return { report, note };
}

async function attachFaceWriteBack(
  ctx: Ctx,
  projectId: string | undefined,
  nodeId: string | undefined,
  faceRefKind: "crop" | "card",
  result: FaceGateCore,
): Promise<
  FaceGateCore & { writeBack: "ok" | "failed" | "skipped"; writeBackError: string }
> {
  const { report, note } = faceGateReportAndNote(result, faceRefKind);
  const wb = await writeVerdictToNode(ctx, projectId, nodeId, report, note);
  return {
    ...result,
    writeBack: !wb.attempted ? "skipped" : wb.ok ? "ok" : "failed",
    writeBackError: wb.error.slice(0, 200),
  };
}


/** Swap stats as stored in face_swap_jobs.stats_json (v49). Null
* fields only occur for a pre-v49 finished output adopted after the
* fact (statsKnown=false): that call's stats died with its timeout,
* so the record says what is actually known — the frame count probed
* from the file — and leans on the post-swap face gate instead. */
interface FaceSwapStats {
frames: number | null;
swapped: number | null;
skipped: number | null;
simMean: number | null;
simMin: number | null;
simMax: number | null;
sourcePadded: boolean | null;
statsKnown: boolean;
adoptExisting: boolean;
}

function parseSwapStats(json: string): {
stats: FaceSwapStats | null;
adoptExisting: boolean;
} {
if (!json) return { stats: null, adoptExisting: false};
try {
const o = JSON.parse(json) as Record<string, unknown>;
const num = (v: unknown): number | null =>
typeof v === "number" && Number.isFinite(v)? v: null;
if (o.adoptExisting === true && o.statsKnown === undefined) {
// Pre-completion marker written by the start action.
return { stats: null, adoptExisting: true};
}
return {
stats: {
frames: num(o.frames),
swapped: num(o.swapped),
skipped: num(o.skipped),
simMean: num(o.simMean),
simMin: num(o.simMin),
simMax: num(o.simMax),
sourcePadded:
typeof o.sourcePadded === "boolean"? o.sourcePadded: null,
statsKnown: o.statsKnown === true,
adoptExisting: o.adoptExisting === true,
},
adoptExisting: o.adoptExisting === true,
};
} catch {
return { stats: null, adoptExisting: false};
}
}

/** The face-swap completion's node write (v49): writeVerdictToNode's
* retry + trace discipline, plus the playback pointer — when the
* post-swap gate passed, the node is pointed at the swapped clip
* (blobKey / url / mediaKind) so the canvas plays the repaired
* video; when it did not pass, only the record lands and the node
* keeps the original video. Either way the node is settled (status
* idle, jobId cleared): the swap attempt is over, and a page that
* was closed mid-swap still reopens to the finished record. */
async function writeFaceSwapToNode(
ctx: Ctx,
projectId: string | undefined,
nodeId: string | undefined,
patch: {
report: string;
note: string;
adoptBlobKey?: string;
adoptUrl?: string;
},
): Promise<VerdictWriteOutcome> {
if (!projectId ||!nodeId) return { attempted: false, ok: false, error: ""};
const loadGraph = async (): Promise<{
graph: { nodes?: Record<string, unknown>[]};
node: Record<string, unknown>;
}> => {
const db = ctx.db<typeof schema>();
const rows = await db
.select()
.from(schema.projects)
.where(eq(schema.projects.id, projectId))
.limit(1);
const row = rows[0];
if (!row) throw new Error("项目不存在");
const graph = JSON.parse(row.graphJson) as {
nodes?: Record<string, unknown>[];
};
const nodes = Array.isArray(graph.nodes)? graph.nodes: [];
const node = nodes.find((n) => n.id === nodeId);
if (!node) throw new Error("节点不存在");
return { graph, node};
};
const saveGraph = async (graph: unknown): Promise<void> => {
const db = ctx.db<typeof schema>();
await db
.update(schema.projects)
.set({ graphJson: JSON.stringify(graph), updatedAt: new Date()})
.where(eq(schema.projects.id, projectId));
};
const applyPatch = (node: Record<string, unknown>): void => {
node.verifyReport = patch.report;
node.statusNote = patch.note;
if (patch.adoptBlobKey && patch.adoptUrl) {
node.blobKey = patch.adoptBlobKey;
node.url = patch.adoptUrl;
node.mediaKind = "video";
}
node.status = "idle";
node.jobId = null;
};
let lastError = "";
for (let attempt = 1; attempt <= 2; attempt++) {
try {
const { graph, node} = await loadGraph();
applyPatch(node);
await saveGraph(graph);
return { attempted: true, ok: true, error: ""};
} catch (e) {
lastError = e instanceof Error? e.message: String(e);
}
}
// Trace fallback: the full write failed twice — at minimum the
// conclusion summary and the failure itself go onto the node's
// note, so the swap result leaves a mark instead of vanishing.
try {
const { graph, node} = await loadGraph();
node.statusNote =
`⚠ 换脸记录写回失败（${lastError.slice(0, 80)}），结论摘要：${patch.note}`.slice(
0,
800,
);
node.status = "idle";
node.jobId = null;
await saveGraph(graph);
} catch (e) {
const traceError = e instanceof Error? e.message: String(e);
return {
attempted: true,
ok: false,
error: `${lastError}；留痕写入也失败：${traceError}`,
};
}
return { attempted: true, ok: false, error: lastError};
}

/** The combined node record for a finished swap (v49): the swap
* record (frames, similarities) followed by the post-swap face-gate
* verdict in the gate's own wording — one report, so the node never
* shows a swap without its verdict or a verdict without its swap. */
function faceSwapReportAndNote(
stats: FaceSwapStats,
sourceHow: string,
verdict: FaceGateCore | null,
verdictError: string,
): { report: string; note: string} {
const lines: string[] = [];
if (stats.statsKnown) {
lines.push(
`视频换脸记录（Deep Live Cam · inswapper 逐帧换脸，本机 CPU）：源脸＝${sourceHow}；共 ${stats.frames} 帧，换了 ${stats.swapped} 帧，${stats.skipped} 帧没检出主角的脸、原样保留；每帧换的都是最右侧那张脸（主角；绝不按最大脸选——最大那张可能是配角）。原视频的音轨已拷回。`,
`换脸后每帧脸与源脸的身份相似度（ArcFace 余弦，越接近 1 越是同一个人）：平均 ${stats.simMean}、最低 ${stats.simMin}、最高 ${stats.simMax}。单帧极低多半是极端侧脸或遮挡，不按单帧判整段失败。`,
stats.sourcePadded
? "源肖像的脸占满画面，已自动加边距后才检出脸（不加边距检测器会报 0 张脸）。"
: "源肖像未加边距即检出脸。",
);
} else {
lines.push(
`视频换脸记录（Deep Live Cam · inswapper 逐帧换脸，本机 CPU）：源脸＝${sourceHow}；这份换脸视频是修复前同步调用超时那一次在后台跑完的成品文件，本次直接入库（共 ${stats.frames?? "未知"} 帧，帧数由文件探测）——那次调用的逐帧统计（换了几帧、每帧相似度）随超时丢失、无法找回，所以采用与否只以下面的换脸后验脸结论为准。每帧换的都是最右侧那张脸（主角），原视频的音轨已拷回。`,
);
}
if (verdict) {
const gate = faceGateReportAndNote(verdict, "crop");
lines.push("", "【换脸后验脸】", gate.report);
} else {
lines.push(
"",
`换脸后验脸没跑成（${verdictError || "原因不明"}）：换脸视频已入库为新素材，但没有验脸结论就不采用，节点保留原视频；可稍后在素材库里找到换脸版、放到画布上手动跑「重新核对」。`,
);
}
const report = lines.join("\n");
const simText = stats.statsKnown
? `身份相似度平均 ${stats.simMean}；`
: "";
const note = verdict
? verdict.pass
? `已逐帧换脸并通过换脸后验脸（可判读帧最低脸贴合 ${verdict.faceScore} 分；${simText}源脸＝${sourceHow}）：本节点已换成换脸后的视频——换脸记录与逐帧验脸结论在节点下方`
: verdict.unverifiable
? `已逐帧换脸（${simText}源脸＝${sourceHow}），但换脸后抽帧里脸太小或看不清、没法严判——节点保留原视频，换脸版已存入素材库，记录与结论在节点下方`
: `已逐帧换脸（${simText}源脸＝${sourceHow}），但换脸后验脸未过（可判读帧最低脸贴合 ${verdict.faceScore} 分）——节点保留原视频，换脸版已存入素材库，逐帧结论在节点下方`
: `已逐帧换脸（${simText}源脸＝${sourceHow}），但换脸后验脸没跑成（${verdictError || "原因不明"}）——节点保留原视频，换脸版已存入素材库，记录在节点下方`;
return { report, note};
}

/** Reads a host media file (in .generated-media) back as an inference
 *  image, in chunks — the read-back path the face gate uses for its
 *  host-cropped face crops. */
async function mediaFileToImage(
  ctx: Ctx,
  path: string,
): Promise<InferenceImage> {
  const chunks: Buffer[] = [];
  let received = 0;
  for (let i = 0; i < 12; i++) {
    const part = await ctx.executePrivileged(Privileged.readMediaFileChunk, {
      path,
      offset: received,
      length: 4_000_000,
    });
    if (part.dataBase64) {
      const buf = Buffer.from(part.dataBase64, "base64");
      chunks.push(buf);
      received += buf.length;
    }
    if (part.eof) break;
    if (!part.dataBase64 && !part.eof) {
      throw new Error("读取裁片文件失败");
    }
  }
  const bytes = Buffer.concat(chunks);
  if (bytes.length === 0) throw new Error("裁片文件是空的");
  return {
    dataBase64: bytes.toString("base64"),
    mimeType: path.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg",
  };
}

/** Reads a host media file (in .generated-media) back as raw bytes, in
 *  chunks — the read-back path for host-produced VIDEO files (the
 *  face-swapped clip), whose bytes the calling action then stores
 *  through ctx.blobs. */
async function mediaFileToBuffer(ctx: Ctx, path: string): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let received = 0;
  for (let i = 0; i < 20; i++) {
    const part = await ctx.executePrivileged(Privileged.readMediaFileChunk, {
      path,
      offset: received,
      length: 4_000_000,
    });
    if (part.dataBase64) {
      const buf = Buffer.from(part.dataBase64, "base64");
      chunks.push(buf);
      received += buf.length;
    }
    if (part.eof) break;
    if (!part.dataBase64 && !part.eof) {
      throw new Error("读取宿主媒体文件失败");
    }
  }
  const bytes = Buffer.concat(chunks);
  if (bytes.length === 0) throw new Error("宿主媒体文件是空的");
  return bytes;
}

/** The keyframe face judgement itself (v46 extraction): compares ONE
 *  still (by blobKey) against a face reference (the card's featured-
 *  portrait crop, or the whole card) item by item — the same 10-item
 *  rubric checkSegmentFace keyframe mode has always run （脸型/眼睛/
 *  眉形/鼻子/嘴唇/下巴/妆容/脸部光线/脸部变形/服装颜色）, judged
 *  crop-vs-crop: the frame's own face is located, cropped from the
 *  original pixels and enlarged before judging, because a full-body
 *  scene still judged whole-frame returns only "cannot see it".
 *  `knownFaceBox` (the box a caller already located — the pixel-
 *  composite path knows exactly where it pasted the face) skips the
 *  locator call and crops that box directly. Extracted from
 *  checkSegmentFace so the judgement has exactly ONE implementation,
 *  shared by: the checkSegmentFace action, the server-side video gate
 *  in startGenerationJob (v46), and preserveKeyframeFace's post-
 *  composite verdict. Returns the verdict core; write-back to a node
 *  is the caller's job (attachFaceWriteBack). */
async function judgeKeyframeFace(
  ctx: Ctx,
  faceRef: InferenceImage,
  faceRefKind: "crop" | "card",
  frameBlobKey: string,
  knownFaceBox?: SheetCellBox | null,
): Promise<FaceGateCore> {
  const refDesc =
    faceRefKind === "crop"
      ? "第 1 张图是角色卡上特写肖像格的裁片（原图真实像素）——这就是验脸基准：人物的脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容都以它为准"
      : "第 1 张图是整张角色卡——以卡上特写肖像格里的人物为准：脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容都对着那张脸比";
  const frameFull = await imageFromBlobKey(ctx, frameBlobKey);
  let faceCrop: InferenceImage | null = null;
  let faceLocated: boolean | null = null;
  try {
    let faceBox: SheetCellBox | null = knownFaceBox ?? null;
    if (faceBox) {
      faceLocated = true;
    } else {
      const loc = await ctx.inference.complete(
        "只回答一个问题：这张图里主要人物（穿着英雄服装的女主角）的脸在哪里？faceVisible：画面里能不能看到她的脸（正脸、侧脸、3/4 侧脸都可以；脸被遮挡、背对镜头、或画面里根本没有这个人物时给 false）。faceBox：只有 faceVisible 为真时才给——框住她的脸和头发（上贴头顶发梢、下到下巴或颈部、左右贴头发外缘，最多带极少量肩颈），用 0 到 1 的相对坐标（x、y 是框左上角，w、h 是框宽高，按整图宽高归一化）；画面里有其他人物时，只框女主角的脸。",
        {
          schema: z.object({
            faceVisible: z.boolean(),
            faceBox: sheetCellBoxSchema.nullable(),
          }),
          images: [frameFull],
        },
      );
      faceLocated = loc.faceVisible;
      faceBox = loc.faceVisible ? loc.faceBox : null;
    }
    if (faceLocated && faceBox) {
      const token = crypto.randomUUID();
      const cropped = await ctx.executePrivileged(Privileged.cropBlobImage, {
        blobKey: frameBlobKey,
        box: faceBox,
        outName: `job-${token}-facecheck`,
        minEdge: PORTRAIT_CROP_MIN_EDGE,
      });
      try {
        faceCrop = await mediaFileToImage(ctx, cropped.path);
      } finally {
        await ctx
          .executePrivileged(Privileged.removeMediaFile, {
            path: cropped.path,
          })
          .catch(() => undefined);
      }
    }
  } catch {
    // Locator / crop failed: fall back to whole-frame comparison.
    faceCrop = null;
  }
  if (faceLocated === false) {
    const note = "关键帧里看不到主角的脸，无法当这一段的脸部锚点";
    return {
      kind: "keyframe",
      pass: false,
      unverifiable: true,
      faceScore: 0,
      makeupScore: 0,
      items: [
        "脸型",
        "眼睛",
        "眉形",
        "鼻子",
        "嘴唇",
        "下巴",
        "妆容",
        "脸部光线",
        "脸部变形",
        "服装颜色",
      ].map((label, i) => ({
        key: `unseen${i}`,
        label,
        match: false,
        note,
      })),
      frames: [],
      summary: note,
    };
  }
  const itemShape = z.object({
    match: z.boolean(),
    note: z.string().max(200),
  });
  const r = await ctx.inference.complete(
    [
      refDesc + "。",
      faceCrop
        ? "第 2 张图是分段生成刚出的关键帧里主角脸部的裁片（按位置从原图裁出并放大）——脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容都对着这张裁片与基准严比。第 3 张图是这张关键帧的全图——服装颜色对着全图比。"
        : "第 2 张图是分段生成刚出的一张关键帧，它将作为这一段视频的首帧锚点——把帧里的人物与基准逐项严比。",
      "【尺度校准，必须执行】基准是棚拍级特写，细节（睫毛密度、眼线锐度、唇部光泽、腮红强度）纤毫毕现；关键帧是全身场景剧照，脸在原图里只占很小面积，放大后这些细节天然糊、天然淡——这是尺度带来的细节损失，不是换了人。判定只比尺度无关的身份特征：脸型的长宽比例与轮廓、眼睛的形状与相对脸的大小、眉毛的形状走向、鼻子的形状（鼻梁宽窄、鼻头圆尖）、嘴唇的形状与厚薄、下巴的形状；妆容只比浓淡大方向（淡妆自然 vs 浓妆艳丽）与唇色色系，不比光泽与锐度。细节看不清、显得淡，只扣细节分，不许据此判成另一个人；只有五官的形状/比例本身变了（脸变长变窄、眼睛变小变细、鼻头变尖、唇变薄、下巴变尖变长这类比例漂移）才判不一致。",
      "逐项给 match（是否一致）与 note（不一致时说清偏成什么样）：faceShape 脸型（长宽比例与轮廓）、eyes 眼睛（形状、相对大小、眼距）、brows 眉形（形状走向）、nose 鼻子（鼻梁宽窄、鼻头圆尖、鼻翼）、lips 嘴唇（唇形、厚薄）、chin 下巴（形状、长短）、makeup 妆容（只比浓淡大方向与唇色色系：基准是淡妆、粉润唇色；画成浓妆艳抹或几乎素颜到唇色发白都算偏）、lighting 脸部光线（只比落在脸上的光：光源方向——光从哪个方向打来、哪一侧脸更亮；明暗分布——均匀柔和还是对比强烈、脸上有没有基准没有的硬阴影；色温——偏暖、偏冷还是中性：基准是明亮均匀的柔和中性光，帧里变成暖黄的侧向阳光、半边脸压进硬阴影、或明显偏冷偏黄都算偏；场景整体比基准暗或亮不算脸部光线偏，只看脸上的受光方式变没变）、deformation 脸部变形（单独判这一项，与『是不是同一个人』无关：把帧里的脸与基准的五官相对位置和比例关系逐一对照——脸被拉长或压扁、脸变窄或变宽、眼睛被拉开或挤近、鼻子被拉长、嘴被拉宽或移位、左右不对称地扭曲，任何一处五官的相对位置/比例关系被拉扯变形都算不一致；只是转头、侧脸、表情变化带来的正常透视与肌肉变化不算变形）、costume 服装颜色（对着全图比颜色与明暗饱和倾向：例如卡上是深绯红＋深藏青、整体偏暗，就不能是鲜亮的大红宝蓝）。",
      "faceVisible：关键帧里能不能清楚看到人物的脸（看不到脸这张帧就没法当脸的锚点，给 false）。faceScore 按这个刻度给：90 以上＝同一个人，只有尺度细节损失；78–89＝同一个人，五官比例有轻微可见偏差；65–77＝想画同一个人，但已有一到两处五官比例漂移（脸长了、眼小了、唇薄了之类）；65 以下＝多处比例漂移叠加、已经是另一个人。makeupScore 只评浓淡大方向与唇色色系贴不贴：90 以上＝同方向同色系；75–89＝略淡或略浓但仍是同一路数；60–74＝明显变淡或变浓；60 以下＝妆面路数整个变了（淡妆变浓妆艳抹，或浓妆变素颜）。只依据图里真实看得见的内容下结论，绝不替生成结果圆场。summary 用一两句中文总结这张关键帧贴不贴卡。",
    ].join("\n"),
    {
      system:
        "你是一名严格的人物一致性验脸员，只依据图里真实看得见的内容下结论：与基准不是同一张脸、妆变浓变淡、服装颜色变亮变色，都要如实判为不一致。",
      schema: z.object({
        faceVisible: z.boolean(),
        faceShape: itemShape,
        eyes: itemShape,
        brows: itemShape,
        nose: itemShape,
        lips: itemShape,
        chin: itemShape,
        makeup: itemShape,
        lighting: itemShape,
        deformation: itemShape,
        costume: itemShape,
        faceScore: z.number(),
        makeupScore: z.number(),
        summary: z.string().max(400),
      }),
      images: faceCrop ? [faceRef, faceCrop, frameFull] : [faceRef, frameFull],
    },
  );
  const defs: { key: string; label: string; v: { match: boolean; note: string } }[] = [
    { key: "faceShape", label: "脸型", v: r.faceShape },
    { key: "eyes", label: "眼睛", v: r.eyes },
    { key: "brows", label: "眉形", v: r.brows },
    { key: "nose", label: "鼻子", v: r.nose },
    { key: "lips", label: "嘴唇", v: r.lips },
    { key: "chin", label: "下巴", v: r.chin },
    { key: "makeup", label: "妆容", v: r.makeup },
    { key: "lighting", label: "脸部光线", v: r.lighting },
    { key: "deformation", label: "脸部变形", v: r.deformation },
    { key: "costume", label: "服装颜色", v: r.costume },
  ];
  const items = defs.map((d) => ({
    key: d.key,
    label: d.label,
    match: d.v.match,
    note: d.v.note.slice(0, 200),
  }));
  const faceScore = Math.min(100, Math.max(0, Math.round(r.faceScore) || 0));
  const makeupScore = Math.min(100, Math.max(0, Math.round(r.makeupScore) || 0));
  // Pass rule (v43, recalibrated to the user's eye standard —
  // see the constants note): no judgeable face, a face or
  // makeup score below the "same person" band floor, a drifted
  // face shape, a deformed face (v44, same hard rule as face
  // shape), or two or more drifted face traits each block
  // the keyframe from anchoring a clip, no matter what the
  // other numbers say.
  const faceTraitDrifts = items.filter(
    (it) => it.key !== "costume" && !it.match,
  ).length;
  const faceShapeDrifted = items.some(
    (it) => it.key === "faceShape" && !it.match,
  );
  const deformationDrifted = items.some(
    (it) => it.key === "deformation" && !it.match,
  );
  const pass =
    r.faceVisible &&
    faceScore >= SEGMENT_KEYFRAME_FACE_PASS_SCORE &&
    makeupScore >= SEGMENT_KEYFRAME_MAKEUP_PASS_SCORE &&
    !faceShapeDrifted &&
    !deformationDrifted &&
    faceTraitDrifts <= SEGMENT_KEYFRAME_MAX_TRAIT_DRIFTS;
  return {
    kind: "keyframe",
    pass,
    unverifiable: !r.faceVisible,
    faceScore,
    makeupScore,
    items,
    frames: [],
    summary: r.summary.slice(0, 400),
  };
}


/** The VIDEO-mode face judgement (v49 extraction): compares the
* first / middle / last frames sampled from a finished clip against
* the character card's face reference, frame by frame — same
* person, face score, makeup tendency, costume colours, face
* lighting, deformation. Extracted from checkSegmentFace so the
* judgement has exactly ONE implementation, shared by: the
* checkSegmentFace action (frames sampled in the browser) and the
* async face-swap completion in getFaceSwapJob (frames extracted on
* the host by extractVideoFrames). Returns the verdict core;
* write-back is the caller's job. */
async function judgeVideoFrames(
ctx: Ctx,
faceRef: InferenceImage,
faceRefKind: "crop" | "card",
frameImages: InferenceImage[],
): Promise<FaceGateCore> {
const refDesc =
faceRefKind === "crop"
? "第 1 张图是角色卡上特写肖像格的裁片（原图真实像素）——这就是验脸基准：人物的脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容都以它为准"
: "第 1 张图是整张角色卡——以卡上特写肖像格里的人物为准：脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容都对着那张脸比";
const images: InferenceImage[] = [faceRef,...frameImages];
const labels =
frameImages.length >= 3
? ["首帧", "段中帧", "末帧"]
: frameImages.length === 2
? ["首帧", "末帧"]
: ["抽帧"];
const r = await ctx.inference.complete(
[
refDesc + "。",
`后面 ${frameImages.length} 张图是从一段刚生成的短视频里按顺序抽出的帧（${labels.join("、")}）。基准是棚拍级特写，抽帧是视频里的运动画面：脸更小、有运动模糊、细节（睫毛密度、唇部光泽、腮红强度）天然不如特写清楚——这是尺度与运动带来的细节损失，不算漂移。判定只比尺度无关的东西：五官的形状与比例（脸型长宽、眼型、鼻形、唇形厚薄、下巴形状）、妆容的浓淡大方向与唇色色系、服装的颜色与明暗饱和倾向。只有五官比例本身变了（脸变长、眼变小、唇变薄、下巴变尖）、妆的路数变了（淡妆变浓妆艳抹）、服装颜色变亮变色，才算不一致。`,
`请逐帧把帧里的人物与基准严比，每帧给：faceVisible（这一帧能不能清楚看到人物的脸）、samePerson（是不是基准里的同一个人——按脸型长宽、眼睛形状、眉形、鼻子形状、嘴唇厚薄、下巴形状综合判断比例有没有换人，细节糊不算换人，比例变了才是）、faceScore（这一帧的脸与基准的贴合度：90 以上同一人只有细节损失、78–89 同一人轻微比例偏差、65–77 一到两处比例漂移、65 以下多处比例漂移已是另一个人）、makeupMatch（妆容浓淡大方向与唇色色系是否与基准一致）、costumeMatch（服装颜色与明暗饱和倾向是否与基准一致，例如深绯红＋深藏青不能变成鲜亮的大红宝蓝）、lightingMatch（落在脸上的光是否与基准一致——只比脸的受光方式：光源方向（光从哪个方向来、哪一侧脸更亮）、明暗分布（均匀柔和还是对比强烈、脸上有没有基准没有的硬阴影）、色温（偏暖、偏冷还是中性）；基准是明亮均匀的柔和中性光，帧里变成暖黄的侧向阳光、半边脸压进硬阴影、或明显偏冷偏黄都算不一致；场景整体比基准暗或亮不算，只看脸上的光变没变）、deformed（脸有没有变形——单独判，与 samePerson 无关：把这一帧的脸与基准的五官相对位置和比例关系对照，脸被拉长或压扁、变窄或变宽、眼睛被拉开或挤近、鼻子被拉长、嘴被拉宽或移位、左右不对称地扭曲，任何一处被拉扯变形就给 true；只是转头、侧脸、表情变化带来的正常透视与肌肉变化不算变形，给 false）、note（一句中文说清这一帧的脸偏在哪——比例、妆、光线、变形分别点明，没偏就写与卡一致）。`,
"只依据帧里真实看得见的内容下结论：脸被重绘成另一个人、妆被画重、唇色加深、服装提亮变色，都要如实判为不一致，绝不替生成结果圆场。summary 用一两句中文总结这一段视频的脸贴不贴卡。",
].join("\n"),
{
system:
"你是一名严格的人物一致性验脸员，只依据抽帧里真实看得见的内容下结论：与基准不是同一张脸、妆变浓变淡、服装颜色变亮变色、脸上的光变了方向/明暗/色温、脸被拉长压扁扭曲变形，都要如实判为不一致。",
schema: z.object({
frames: z.array(
z.object({
faceVisible: z.boolean(),
samePerson: z.boolean(),
faceScore: z.number(),
makeupMatch: z.boolean(),
costumeMatch: z.boolean(),
lightingMatch: z.boolean(),
deformed: z.boolean(),
note: z.string().max(300),
}),
),
summary: z.string().max(400),
}),
images,
},
);
const frames = labels.map((label, i) => {
const f = r.frames[i];
if (!f) {
return {
label,
faceVisible: false,
samePerson: false,
faceScore: 0,
makeupMatch: false,
costumeMatch: false,
lightingMatch: false,
deformed: false,
note: "核对没有返回这一帧的结论",
};
}
return {
label,
faceVisible: f.faceVisible,
samePerson: f.samePerson,
faceScore: Math.min(100, Math.max(0, Math.round(f.faceScore) || 0)),
makeupMatch: f.makeupMatch,
costumeMatch: f.costumeMatch,
lightingMatch: f.lightingMatch,
deformed: f.deformed,
note: f.note.slice(0, 300),
};
});
const judgeable = frames.filter((f) => f.faceVisible);
// v44: lighting and deformation are pass conditions of their
// own, not seasoning on the face score — a frame whose face is
// re-lit (direction / brightness / colour temperature off the
// card) or visibly warped fails the segment even when the
// judge still calls it the same person at 78+.
const pass =
judgeable.length > 0 &&
judgeable.every(
(f) =>
f.samePerson &&
f.faceScore >= SEGMENT_VIDEO_FACE_PASS_SCORE &&
f.makeupMatch &&
f.costumeMatch &&
f.lightingMatch &&
!f.deformed,
);
return {
kind: "video",
pass,
unverifiable: judgeable.length === 0,
faceScore: judgeable.length
? Math.min(...judgeable.map((f) => f.faceScore))
: 0,
makeupScore: null,
items: [],
frames,
summary: r.summary.slice(0, 400),
};
}

/** Resolves the SOURCE face for a Deep Live Cam face swap (v47,
 *  now used by the VIDEO swap, v48): the
 *  character card's featured-portrait crop — the very same crop the
 *  face gate judges against. An explicit sourceBlobKey wins. Otherwise
 *  the card is picked from identityId / cardBlobKey / the project's
 *  character identities (a single character is unambiguous; several
 *  characters need a cached portrait crop to prefer, else the caller
 *  must say which), and the crop comes from the pan cache when present
 *  or is located + cropped on the host exactly like cropPanPortrait
 *  does (and cached the same way). A card that turns out to be a
 *  single portrait image is its own source. Every failure throws a
 *  plain-words error: the swap never runs against a guessed face. */
async function resolveFaceSwapSource(
  ctx: Ctx,
  projectId: string,
  opts: {
    sourceBlobKey?: string;
    identityId?: string;
    cardBlobKey?: string;
  },
): Promise<{ blobKey: string; how: string }> {
  if (opts.sourceBlobKey) {
    return { blobKey: opts.sourceBlobKey, how: "传入的特写肖像裁片" };
  }
  let cardBlobKey: string | null = opts.cardBlobKey ?? null;
  let cardName = "";
  const identities = await loadIdentities(ctx, projectId);
  if (!cardBlobKey && opts.identityId) {
    const found = identities.find((i) => i.id === opts.identityId);
    if (!found?.refBlobKey) {
      throw new Error("指定的角色在模板库里没有角色卡，无法取换脸的源脸");
    }
    cardBlobKey = found.refBlobKey;
    cardName = found.name;
  }
  if (!cardBlobKey) {
    const chars = identities.filter(
      (i) => i.kind === "character" && i.refBlobKey,
    );
    const first = chars[0];
    if (!first?.refBlobKey) {
      throw new Error(
        "没有传换脸源脸，项目模板库里也没有带角色卡的角色，无法解析源脸——请先给角色生成角色卡，或直接传入 sourceBlobKey",
      );
    }
    let chosen: IdentityLite = first;
    if (chars.length > 1) {
      let withCrop: IdentityLite | null = null;
      for (const c of chars) {
        if (!c.refBlobKey) continue;
        const cache = await readPanCache(ctx, c.refBlobKey).catch(() => null);
        if (cache?.cropBlobKey) {
          withCrop = c;
          break;
        }
      }
      if (!withCrop) {
        throw new Error(
          `项目里有 ${chars.length} 个带卡角色（${chars.map((c) => c.name).join("、")}），没法确定换脸源脸用哪张卡——请传入 identityId 或 sourceBlobKey`,
        );
      }
      chosen = withCrop;
    }
    cardBlobKey = chosen.refBlobKey;
    cardName = chosen.name;
  }
  if (!cardBlobKey) {
    // Unreachable in practice (every path above either sets a card or
    // throws), but the compiler cannot see that through the branches.
    throw new Error("无法解析换脸源脸：没有可用的角色卡");
  }
  const cardKey: string = cardBlobKey;
  const cardLabel = cardName ? `角色「${cardName}」的卡` : "角色卡";
  const cache = await readPanCache(ctx, cardKey).catch(() => null);
  if (cache?.cropBlobKey) {
    const head = await ctx.blobs.head(cache.cropBlobKey).catch(() => null);
    if (head) {
      return {
        blobKey: cache.cropBlobKey,
        how: `${cardLabel}的特写肖像格裁片`,
      };
    }
    // The stored crop asset was deleted; fall through and re-crop.
  }
  if (cache?.isSheet === false) {
    return { blobKey: cardKey, how: `${cardLabel}本身（单张肖像图）` };
  }
  const img = await imageFromBlobKey(ctx, cardKey);
  const located = await locatePanPortrait(ctx, img);
  if (!located.conclusive) {
    throw new Error(
      "没能定位角色卡的特写肖像格（视觉定位没拿到结论），无法取换脸源脸——请稍后重试，或直接传入 sourceBlobKey",
    );
  }
  if (!located.isSheet) {
    await writePanCache(ctx, cardKey, { isSheet: false });
    return { blobKey: cardKey, how: `${cardLabel}本身（单张肖像图）` };
  }
  await writePanCache(ctx, cardKey, {
    isSheet: true,
    portraitBox: located.portraitBox,
  });
  if (!located.portraitBox) {
    throw new Error(
      "角色卡上没定位到特写肖像格，无法取换脸源脸——请直接传入 sourceBlobKey（肖像裁片）",
    );
  }
  const token = crypto.randomUUID();
  const cropped = await ctx.executePrivileged(Privileged.cropBlobImage, {
    blobKey: cardKey,
    box: located.portraitBox,
    outName: `job-${token}-portrait`,
    minEdge: PORTRAIT_CROP_MIN_EDGE,
    forceAspect: "portrait",
  });
  let bytes: Buffer;
  try {
    const cropImg = await mediaFileToImage(ctx, cropped.path);
    bytes = Buffer.from(cropImg.dataBase64, "base64");
  } finally {
    await ctx
      .executePrivileged(Privileged.removeMediaFile, { path: cropped.path })
      .catch(() => undefined);
  }
  if (bytes.length === 0) throw new Error("肖像格裁片为空，无法取换脸源脸");
  const ext = cropped.path.toLowerCase().endsWith(".png") ? "png" : "jpg";
  const cropBlobKey = `pan-source/${token}.${ext}`;
  await ctx.blobs.put(cropBlobKey, bytes, {
    contentType: ext === "png" ? "image/png" : "image/jpeg",
  });
  const db = ctx.db<typeof schema>();
  await db.insert(schema.assets).values({
    id: crypto.randomUUID(),
    projectId,
    kind: "image",
    blobKey: cropBlobKey,
    prompt: "换脸源脸 · 角色卡特写肖像格裁片（原图裁切，非整卡）",
  });
  await writePanCache(ctx, cardKey, { cropBlobKey });
  return { blobKey: cropBlobKey, how: `${cardLabel}的特写肖像格裁片` };
}

/** The frame-check verdict as the node's report + note — the same
 *  wording the canvas client writes after a successful verify, so
 *  the server-side write-back and the client patch agree. */
function verifyReportAndNote(v: {
  score: number;
  matched: string[];
  drifted: { item: string; detail: string }[];
  summary: string;
  faceChecked: boolean;
  faceDrifted: boolean;
  faceScore: number | null;
  faceSummary: string;
}): { report: string; note: string } {
  const faceLine = v.faceChecked
    ? v.faceDrifted
      ? `脸部核对（对角色卡）：✗ 脸部漂移（可判读帧最低脸贴合 ${v.faceScore ?? "—"} 分）——${v.faceSummary}`
      : `脸部核对（对角色卡）：✓ 脸与卡一致（可判读帧最低脸贴合 ${v.faceScore ?? "—"} 分）——${v.faceSummary}`
    : `脸部核对：${v.faceSummary}`;
  const report = [
    `核对结论（贴合度 ${v.score}/100）：${v.summary}`,
    "",
    faceLine,
    "",
    "✓ 吃进画面的：",
    ...(v.matched.length
      ? v.matched.map((m) => `· ${m}`)
      : ["· （无明确命中项）"]),
    "",
    "✗ 漂移项：",
    ...(v.drifted.length
      ? v.drifted.map((d) => `· ${d.item}：${d.detail}`)
      : ["· 无明显漂移"]),
  ].join("\n");
  const note = `视频已生成 · 抽帧核对 ${v.score}/100${
    v.drifted.length ? `，${v.drifted.length} 项漂移` : "，无明显漂移"
  }${
    v.faceDrifted
      ? " · ⚠ 脸部漂移：对卡验脸未过（见报告「脸部核对」）"
      : v.faceChecked
        ? " · 脸部核对通过"
        : ""
  }（报告在节点下方「抽帧核对报告」）`;
  return { report, note };
}

interface DirectJobSpec {
  pipeline?: string;
  /** Name of the character whose card template produced this job. */
  templateName?: string;
  /** Server-side rejection ladder for the direct-image channels: the
   *  exact image inputs the job was spawned with, tagged by role, so
   *  failGeneration can re-spawn the SAME job with a reduced set when
   *  the downstream safety check refuses the frame — instead of
   *  relying on the spawned agent to retry inside its own task, which
   *  in practice it does not do after a safety refusal. */
  ladder?: {
    level: number;
    images: { path: string; role: string; tag: string }[];
  };
  orientation?: string;
}

function parseDirectSpec(specJson: string): DirectJobSpec {
  try {
    const parsed = JSON.parse(specJson || "{}") as DirectJobSpec;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

type LadderImage = { path: string; role: string; tag: string };

/** The reduced image set for one rejection-ladder level. Level 1 drops
 *  the EXTRA wired references (tag "extra" — every reference after the
 *  first on a multi-reference image node, v70); a set with no extras is
 *  unchanged at level 1, so single-reference jobs behave exactly as
 *  before. Level 2 drops the whole reference image(s) too — the largest
 *  inputs, and the ones whose full-card content most often trips the
 *  downstream check — keeping only the positional crops. Level 3 keeps
 *  only the dedicated face reference. Returns null when the level would
 *  not actually shrink the set. */
function ladderImagesForLevel(
  images: LadderImage[],
  level: number,
): LadderImage[] | null {
  const reduced =
    level === 1
      ? images.filter((i) => i.tag !== "extra")
      : level === 2
        ? images.filter((i) => i.tag !== "extra" && i.tag !== "whole")
        : level === 3
          ? images.filter((i) => i.tag === "face")
          : null;
  if (!reduced || reduced.length === 0 || reduced.length >= images.length) {
    return null;
  }
  return reduced;
}

const LADDER_REJECTION_PATTERN =
  /拒绝|安全检查|内容安全|未能完成|未产出|未生成|没有生成|integrity|safety|content policy|moderation|failed to generate|generation failed/i;

/** Pre-flight cancellation check carried by every spawned generation
 *  task message (the original task in startGenerationJob and every
 *  server-side retry message): the executing agent reads the job's
 *  status BEFORE touching the media tool and stops at once when the
 *  user has cancelled. This closes the one window the job-row guards
 *  cannot: a task spawned just before the cancel landed (or still
 *  queued in the agent channel when it landed) would otherwise burn a
 *  full media generation whose result is only discarded afterwards.
 *  A job that is merely mid-retry still reads "running" at this
 *  point, so the check never false-aborts a live retry. */
function jobCancelCheckLine(jobId: string): string {
  return `0. 开始生成前，先确认本任务没有被用户取消：调用 artifact 动作 artifact.invoke_action，slug 为 "wu-xian-hua-bu"，action_name 为 "getJob"，args 为 { "jobId": "${jobId}" }。若返回的 job.status 不是 "queued" 或 "running"（例如已是 "error" 且 error 为「已取消」），说明用户已经取消这次生成——立即结束本任务，不要生成、不要调用 completeGeneration 或 failGeneration。`;
}

/** Server-side rejection ladder: when a direct-image job (image-direct
 *  / keyframe) is failed by its agent with a downstream safety refusal,
 *  re-spawn the SAME job (same jobId, same prompt — the client keeps
 *  polling it) with the next reduced image set, and report success so
 *  failGeneration does not mark the job errored. The ladder used to
 *  exist only as an instruction inside the agent's task text; agents
 *  refused by the safety check reported the refusal verbatim and never
 *  climbed it, so a single refusal killed the frame even though a
 *  reduced input set passes. Returns false when the ladder does not
 *  apply or is exhausted. */
async function spawnLadderRetry(
  ctx: Ctx,
  job: { id: string; prompt: string },
  spec: DirectJobSpec,
  errorText: string,
): Promise<boolean> {
  const ladder = spec.ladder;
  if (!ladder || !Array.isArray(ladder.images) || ladder.images.length === 0) {
    return false;
  }
  if (!LADDER_REJECTION_PATTERN.test(errorText)) return false;
  const currentPaths = ladder.images.map((i) => i.path).join("|");
  let nextLevel = 0;
  let nextImages: LadderImage[] | null = null;
  for (let level = (ladder.level ?? 0) + 1; level <= 3; level++) {
    const reduced = ladderImagesForLevel(ladder.images, level);
    if (reduced && reduced.map((i) => i.path).join("|") !== currentPaths) {
      nextLevel = level;
      nextImages = reduced;
      break;
    }
  }
  if (!nextImages) return false;
  const orientationLabel =
    spec.orientation === "portrait"
      ? "竖版 9:16"
      : spec.orientation === "landscape"
        ? "横版 16:9"
        : "方形 1:1";
  const message = [
    `你是无限画布的媒体生成执行者，只完成下面这一件生成任务，不要做任何其他事，不要向用户提问。`,
    ``,
    `背景：同一任务的上一次生成被下游图片工具的内容安全检查拒绝（${errorText}）。这是服务端自动发起的第 ${nextLevel} 级降级重试：图片输入已按拒收阶梯减少到 ${nextImages.length} 张，提示词与上次完全相同。不要再自行增减图片，也不要改提示词。`,
    ``,
    jobCancelCheckLine(job.id),
    `1. 用图片生成工具生成一张新图。人物形象以图片输入为准：脸型、五官与妆容（眉形、眼线眼影、睫毛、腮红位置与颜色、唇色与唇妆质感、底妆浓淡）必须与传入图片逐项一致，不许换脸、不许改妆、不许美化成另一副妆容；发型发色、配饰、服装（款式、颜色、材质、细节）与身材同样以图片为准。调用图片生成工具时，必须把下面列出的图片作为图片输入（kind=image 的条目）按顺序全部传入，画面里的人物直接以这些图片为准；不要先把图片翻译或改写成文字提示词再生成。`,
    `   提示词（原文，逐字使用）：「${job.prompt}」`,
    `   - 必须作为图片输入传入下面每一张图，共 ${nextImages.length} 张，按顺序一张不能少：`,
    ...nextImages.map((t, i) => `     ${i + 1}. ${t.path} —— ${t.role}`),
    `   - 画幅：${orientationLabel}。`,
    `   - 生成工具的 output_dir 必须设为：${MEDIA_DIR}`,
    `   - name 必须设为：job-${job.id}`,
    `   - 只生成 1 个文件。成图必须是单幅完整画面，不是设定卡、不是多格拼版、不要文字水印。`,
    `2. 生成成功后，调用 artifact 动作 "completeGeneration"，args 为 { "jobId": "${job.id}", "filePath": "<生成文件确切的本地路径，即工具结果里的 local_path>", "note": "<必填：写明这是拒收阶梯第 ${nextLevel} 级重试成功，并逐张点名实际传入的图片>" }。`,
    `3. 如果这次仍被拒绝或生成失败，调用 artifact 动作 "failGeneration"，args 为 { "jobId": "${job.id}", "error": "<一句话说明失败原因>" }——服务端会视情况再降一级或最终报错，不要自己反复重试。`,
  ].join("\n");
  let spawned: { ok: boolean; taskId?: string };
  try {
    spawned = await ctx.agent.spawnTask(message, {
      expectsAction: "completeGeneration",
      dedupeKey: `genjob-${job.id}-ladder${nextLevel}`,
    });
  } catch {
    return false;
  }
  if (!spawned.ok) return false;
  const db = ctx.db<typeof schema>();
  const nextSpec: DirectJobSpec & Record<string, unknown> = {
    ...spec,
    ladder: { level: nextLevel, images: nextImages },
  };
  await db
    .update(schema.generationJobs)
    .set({
      status: "running",
      taskId: spawned.taskId ?? null,
      error: null,
      specJson: JSON.stringify(nextSpec),
      updatedAt: new Date(),
    })
    // Cancellation guard: if the user cancelled the job while this
    // retry was being spawned, cancelJob has already moved it to
    // error/已取消 and this update must NOT resurrect it to running —
    // the orphaned task aborts on its pre-flight getJob check.
    .where(
      and(
        eq(schema.generationJobs.id, job.id),
        inArray(schema.generationJobs.status, ["queued", "running"]),
      ),
    );
  return true;
}

/** How many times a video job is automatically re-spawned after a
 *  downstream failure (v39, re-scoped v50). The video channel never had
 *  the image channels' rejection ladder — a single borderline refusal
 *  errored the job outright. The cap is shared by BOTH retry shapes:
 *  the identical-input retry for safety refusals
 *  (spawnVideoRejectionRetry) and the degraded retry for 502 / upstream
 *  failures (spawnVideoDegradedRetry) — a job never gets more than this
 *  many automatic re-spawns in total. */
const VIDEO_REJECTION_MAX_RETRIES = 2;

/** v50 — failure classification for video jobs: is this error an
 *  UPSTREAM failure (the video service itself unavailable: 502 / 503 /
 *  504, an explicit 上游/不可用 report, or no output file produced)
 *  rather than a downstream safety refusal? The two failure kinds get
 *  opposite retry shapes, so they must never be confused:
 *
 *  - Safety refusal → identical-input retry (v39): the check is a
 *    borderline probabilistic judgement and the same input has
 *    repeatedly passed.
 *  - 502 / upstream / no output → DEGRADED retry: the identical heavy
 *    input (6 images + five long lock paragraphs) just failed against
 *    an unavailable service; re-sending it byte-identical only hits
 *    the same wall — job 示例任务C on the user's real canvas did
 *    exactly that (its first retry re-sent all 6 images unchanged).
 *    Evidence (2026-11-23, verified by the main agent on the real
 *    canvas): the same robbery prompt + the same 示例角色 card generated
 *    fine three times through a light direct call (text-only, and
 *    prompt + the single card image, 10s, robber/fight/face all
 *    right), while the canvas channel's heavy assembly kept 502ing.
 *
 *  The classifier is deliberately conservative in the upstream
 *  direction: an explicit "not a safety refusal" statement wins
 *  outright (job 示例任务C's own error text said 「非安全检查拒绝」 yet
 *  still matched the broad LADDER_REJECTION_PATTERN via 未产出 and was
 *  retried identically — the exact bug v50 fixes), and no-output
 *  wording only counts as upstream when the text does NOT attribute
 *  the failure to a safety check. */
function isVideoUpstreamError(errorText: string): boolean {
  if (
    /非安全检查|不是安全检查|并非安全检查|not a safety|not safety/i.test(
      errorText,
    )
  ) {
    return true;
  }
  if (
    /502|503|504|bad gateway|upstream|上游|不可用|unavailable/i.test(errorText)
  ) {
    return true;
  }
  if (
    /未产出|无成品|没有产出|未出片|no output/i.test(errorText) &&
    !/安全检查|内容安全|safety|refus|reject/i.test(errorText)
  ) {
    return true;
  }
  return false;
}

/** v50 — best-effort statusNote-only write onto a canvas node (the
 *  degraded-retry record must be visible on the node WHILE the
 *  degraded run is still generating, not only when it lands: the
 *  node's start note otherwise keeps claiming the full 6-image input
 *  for a run that is actually passing 2). Same discipline as
 *  writeVerdictToNode — load, patch, save, one retry — but it touches
 *  statusNote only and never throws: the job note (completeGeneration)
 *  and the final error (failGeneration) carry the same record, so a
 *  dropped mid-flight write is still never the only copy. */
async function writeNodeStatusNote(
  ctx: Ctx,
  projectId: string | undefined,
  nodeId: string | undefined,
  note: string,
): Promise<void> {
  if (!projectId || !nodeId) return;
  const db = ctx.db<typeof schema>();
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const rows = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, projectId))
        .limit(1);
      const row = rows[0];
      if (!row) return;
      const graph = JSON.parse(row.graphJson) as {
        nodes?: Record<string, unknown>[];
      };
      const nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) return;
      node.statusNote = note.slice(0, 800);
      await db
        .update(schema.projects)
        .set({ graphJson: JSON.stringify(graph), updatedAt: new Date() })
        .where(eq(schema.projects.id, projectId));
      return;
    } catch {
      // One retry, then give up silently — see the doc comment.
    }
  }
}

/** Video DEGRADED retry (v50): when a video job is failed by its agent
 *  with a 502 / upstream-unavailable / no-output error (classified by
 *  isVideoUpstreamError — explicitly NOT a safety refusal), re-spawn
 *  the SAME job with the reduced input assembled at spawn time and
 *  stored in specJson.videoRetry.degradedMessage: only the two most
 *  critical images (image #1 — the dedicated face reference that also
 *  anchors the first frame — plus the whole character card), and the
 *  five lock paragraphs collapsed into the single shortest face-lock
 *  sentence. Re-sending the identical 6-image + long-lock input after
 *  a 502 is the failure mode being fixed: the service is down or
 *  choking on the heavy payload, and the byte-identical retry hits the
 *  same wall (job 示例任务C, real canvas). The degraded message is
 *  built in startGenerationJob next to the full message — it cannot be
 *  reconstructed later, for the same reason the full message is stored
 *  verbatim. The retry shares the VIDEO_REJECTION_MAX_RETRIES cap with
 *  the rejection retry (attempts is one counter), and once a job has
 *  degraded, later retries stay on the degraded input (the rejection
 *  retry re-sends the degraded message — going back to the heavy input
 *  would re-create the 502). The degradation record is written onto
 *  the node immediately (statusNote) and is re-stated server-side in
 *  the job note / final error, so the canvas never presents a degraded
 *  run as if it were still the full input. Returns false when the
 *  retry does not apply (not an upstream error, no degraded message
 *  stored — e.g. jobs spawned before v50 or with ≤2 images — retries
 *  exhausted, spawn failed). */
async function spawnVideoDegradedRetry(
  ctx: Ctx,
  job: { id: string; projectId: string; nodeId: string; specJson: string },
  errorText: string,
): Promise<boolean> {
  if (!isVideoUpstreamError(errorText)) return false;
  let spec: Record<string, unknown>;
  try {
    const parsed = JSON.parse(job.specJson || "{}") as unknown;
    if (!parsed || typeof parsed !== "object") return false;
    spec = parsed as Record<string, unknown>;
  } catch {
    return false;
  }
  const vr = spec.videoRetry as
    | {
        attempts?: unknown;
        message?: unknown;
        degradedMessage?: unknown;
        degradedSummary?: unknown;
        degradedCount?: unknown;
        degradedRunNumber?: unknown;
      }
    | undefined;
  if (
    !vr ||
    typeof vr.degradedMessage !== "string" ||
    vr.degradedMessage.length === 0
  ) {
    return false;
  }
  const attempts = typeof vr.attempts === "number" ? vr.attempts : 0;
  if (attempts >= VIDEO_REJECTION_MAX_RETRIES) return false;
  const nextAttempt = attempts + 1;
  // Overall run number of the degraded spawn (the original spawn is
  // run 1, the first automatic retry is run 2, …) — the number the
  // node / job record names.
  const overallRun = nextAttempt + 1;
  const summary =
    typeof vr.degradedSummary === "string" && vr.degradedSummary
      ? vr.degradedSummary
      : "脸部参考+整卡";
  const degradedCount =
    (typeof vr.degradedCount === "number" ? vr.degradedCount : 0) + 1;
  const degradedRunNumber =
    typeof vr.degradedRunNumber === "number"
      ? vr.degradedRunNumber
      : overallRun;
  const record = `第 ${degradedRunNumber} 次尝试为 502 降级重试，仅传${summary}`;
  const message = [
    `背景：同一视频任务的上一次生成遇到的是下游视频工具上游服务不可用（502）／未产出视频文件（${errorText}）——不是安全检查拒绝。同输入重试只会重复撞墙：同一提示词、同一张角色卡用轻量输入直出已验证能出片，而画布通道的全量输入（多图＋五段长锁指令）连着 502。所以服务端这次不按原输入重试，改为降级重试：这是第 ${overallRun} 次尝试，只传最关键的图片（${summary}），五段锁指令已缩成一段最短锁脸指令。不要自行增减图片、不要改提示词、不要把被缩掉的锁指令加回来。生成成功后，在回写 completeGeneration 的 note 开头原样写明「${record}」。`,
    ``,
    vr.degradedMessage,
  ].join("\n");
  let spawned: { ok: boolean; taskId?: string };
  try {
    spawned = await ctx.agent.spawnTask(message, {
      expectsAction: "completeGeneration",
      dedupeKey: `genjob-${job.id}-vdeg${nextAttempt}`,
    });
  } catch {
    return false;
  }
  if (!spawned.ok) return false;
  spec.videoRetry = {
    ...vr,
    attempts: nextAttempt,
    degraded: true,
    degradedCount,
    degradedRunNumber,
  };
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.generationJobs)
    .set({
      status: "running",
      taskId: spawned.taskId ?? null,
      error: null,
      specJson: JSON.stringify(spec),
      updatedAt: new Date(),
    })
    // Cancellation guard: never resurrect a job the user cancelled
    // while this retry was being spawned (see spawnLadderRetry).
    .where(
      and(
        eq(schema.generationJobs.id, job.id),
        inArray(schema.generationJobs.status, ["queued", "running"]),
      ),
    );
  const afterRows = await db
    .select()
    .from(schema.generationJobs)
    .where(eq(schema.generationJobs.id, job.id))
    .limit(1);
  if (!afterRows[0] || afterRows[0].status !== "running") {
    // The cancel won the race: the job stays error/已取消， the
    // just-spawned task aborts on its pre-flight getJob check, and
    // the node's 「已取消生成」 note must not be overwritten by the
    // degraded-retry record. Returning true keeps failGeneration
    // from touching the already-final job row.
    return true;
  }
  // The record lands on the node NOW (best-effort): while the degraded
  // run generates, the node must not keep claiming the full input.
  await writeNodeStatusNote(
    ctx,
    job.projectId,
    job.nodeId,
    `${record}（上一次全量输入遇上游 502、未产出视频文件，服务端已自动降级重试）`,
  ).catch(() => undefined);
  return true;
}

/** Video rejection retry (v39, v50 guard): when a video job is failed by
 *  its agent with a downstream safety refusal, re-spawn the SAME job
 *  (same jobId, same task message — the client keeps polling it)
 *  instead of erroring it, up to VIDEO_REJECTION_MAX_RETRIES times.
 *  v50: an upstream / 502 / no-output error NEVER takes this path (see
 *  isVideoUpstreamError — those go to spawnVideoDegradedRetry), and
 *  once a job has degraded, the "same input" this retry re-sends is
 *  the degraded input, not the original heavy one.
 *
 *  Why identical-input retries are the right shape for video (the image
 *  ladder instead REDUCES the image set): the downstream check on this
 *  channel is a borderline, probabilistic judgement. Job-record audit
 *  (2026-11-22, the user's own canvas): the exact prompt + card assembly
 *  that was refused at 10:53 had succeeded repeatedly the same morning,
 *  and re-running the byte-identical input twice in the sandbox — with
 *  and without the one new line the failed run carried — succeeded both
 *  times. Nothing in the input is deterministically over the line, so
 *  shrinking the image set would only sacrifice the face/costume locks;
 *  what was missing is that one refusal ended the job. The task message
 *  is stored verbatim in specJson.videoRetry at spawn time (it cannot
 *  be rebuilt later — the crops and locks exist only during the
 *  original assembly), and each retry re-sends it unchanged under a
 *  fresh dedupeKey. Returns false when the retry does not apply (not a
 *  refusal, no stored message, retries exhausted, spawn failed). */
async function spawnVideoRejectionRetry(
  ctx: Ctx,
  job: { id: string; specJson: string },
  errorText: string,
): Promise<boolean> {
  // v50: upstream failures (502 / service unavailable / no output)
  // are NOT refusals, even when their text also matches the broad
  // rejection pattern (未产出 / 未生成) — they take the degraded path
  // (spawnVideoDegradedRetry) or no retry, never this identical one.
  if (isVideoUpstreamError(errorText)) return false;
  if (!LADDER_REJECTION_PATTERN.test(errorText)) return false;
  let spec: Record<string, unknown>;
  try {
    const parsed = JSON.parse(job.specJson || "{}") as unknown;
    if (!parsed || typeof parsed !== "object") return false;
    spec = parsed as Record<string, unknown>;
  } catch {
    return false;
  }
  const vr = spec.videoRetry as
    | {
        attempts?: unknown;
        message?: unknown;
        degradedMessage?: unknown;
        degradedSummary?: unknown;
        degraded?: unknown;
      }
    | undefined;
  if (!vr || typeof vr.message !== "string" || vr.message.length === 0) {
    return false;
  }
  const attempts = typeof vr.attempts === "number" ? vr.attempts : 0;
  if (attempts >= VIDEO_REJECTION_MAX_RETRIES) return false;
  const nextAttempt = attempts + 1;
  // Once a job has degraded (v50), the input a refusal retry re-sends
  // is the DEGRADED one — returning to the full 6-image + long-lock
  // input would re-create the 502 this job already escaped.
  const degradedInput =
    vr.degraded === true &&
    typeof vr.degradedMessage === "string" &&
    vr.degradedMessage.length > 0;
  const currentMessage = degradedInput
    ? (vr.degradedMessage as string)
    : vr.message;
  const summary =
    typeof vr.degradedSummary === "string" && vr.degradedSummary
      ? vr.degradedSummary
      : "脸部参考+整卡";
  const message = [
    degradedInput
      ? `背景：同一视频任务的上一次生成被下游视频工具的安全检查拒绝（${errorText}）。被拒的是上一次的降级输入（502 降级重试：仅传${summary}、五段锁指令已缩为最短锁脸指令）。下游对这类临界内容是概率性判定，所以这是服务端自动发起的第 ${nextAttempt} 次同输入重试：仍按降级输入原样重发，提示词、图片清单与全部指令和上次完全相同，不要自行增减图片、不要改提示词、不要恢复全量输入。生成成功后，在回写 completeGeneration 的 note 开头注明「安全检查拒收后服务端自动重试第 ${nextAttempt} 次成功（降级输入）」。`
      : `背景：同一视频任务的上一次生成被下游视频工具的安全检查拒绝（${errorText}）。下游对这类临界内容是概率性判定——同一条提示词、同一组图片此前已多次生成成功——所以这是服务端自动发起的第 ${nextAttempt} 次同输入重试：提示词、图片清单与全部指令和上次完全相同，不要自行增减图片、不要改提示词、不要改任何指令。生成成功后，在回写 completeGeneration 的 note 开头注明「安全检查拒收后服务端自动重试第 ${nextAttempt} 次成功」。`,
    ``,
    currentMessage,
  ].join("\n");
  let spawned: { ok: boolean; taskId?: string };
  try {
    spawned = await ctx.agent.spawnTask(message, {
      expectsAction: "completeGeneration",
      dedupeKey: `genjob-${job.id}-vretry${nextAttempt}`,
    });
  } catch {
    return false;
  }
  if (!spawned.ok) return false;
  // Spread the stored record so the v50 degraded fields (degraded
  // message / summary / counters) survive a rejection retry.
  spec.videoRetry = { ...vr, attempts: nextAttempt };
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.generationJobs)
    .set({
      status: "running",
      taskId: spawned.taskId ?? null,
      error: null,
      specJson: JSON.stringify(spec),
      updatedAt: new Date(),
    })
    // Cancellation guard: never resurrect a job the user cancelled
    // while this retry was being spawned (see spawnLadderRetry).
    .where(
      and(
        eq(schema.generationJobs.id, job.id),
        inArray(schema.generationJobs.status, ["queued", "running"]),
      ),
    );
  return true;
}

const sheetCellBoxSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0.03).max(1),
  h: z.number().min(0.03).max(1),
});
type SheetCellBox = z.infer<typeof sheetCellBoxSchema>;

interface RefSheetAnalysis {
  /** False when the vision call itself failed and every field is just
   *  the empty fallback. Callers that GATE on the verdict (the pan
   *  source check) must treat an inconclusive analysis as "unknown",
   *  never as "not a sheet" — the fallback's isSheet=false is exactly
   *  how a whole character card once slipped through the pan gate. */
  conclusive: boolean;
  isSheet: boolean;
  portraitBox: SheetCellBox | null;
  bodyBox: SheetCellBox | null;
  costumeBox: SheetCellBox | null;
  /** The SINGLE fabric-swatch cell inside the costume-details area
   *  (v31): the close-up of the costume's fabric/material itself
   *  (e.g. the red-with-black-webbing cloth block). This — enlarged —
   *  is the costume colour reference; the whole details strip is
   *  never cropped anymore. */
  costumeFabricBox: SheetCellBox | null;
  /** The costume's actual colours as seen on the card, in words
   *  (hues per garment + overall light/dark and saturation tendency).
   *  Colours only — no style/appearance wording. Video jobs write
   *  this into the video prompt itself (v31): a prompt that only
   *  names the character lets the video model fall back to the
   *  bright classic palette it knows best. */
  costumeColors: string;
  /** The character's actual makeup as seen on the card, in words
   *  (overall lightness/heaviness, brows, eyeliner, blush, lip colour
   *  and finish, base). Makeup only — no facial-feature wording.
   *  Video jobs write this into the video prompt itself as the makeup
   *  lock (v33), exactly like costumeColors: the face lock used to say
   *  only "do not change the makeup" without ever stating WHAT the
   *  makeup is, so the video model had no text anchor and fell back
   *  to its own heavier prior (thicker eyeliner, deeper lips) against
   *  the card's light makeup and natural pink lips. */
  makeup: string;
  /** The character's actual facial features as seen on the card, in
   *  words (face shape, eye shape and size, brow shape, nose, lip
   *  shape and thickness, chin, skin) — FEATURES only, no makeup
   *  wording. Video jobs write this into the video prompt itself as
   *  the face-features lock (v40), exactly like makeup: the face lock
   *  only ever said "do not change the face" without stating what the
   *  face actually looks like, so the video model had no text anchor
   *  for the features themselves and drifted them even when the
   *  makeup lock (which does state its items) held. Read item by
   *  item off the featured-portrait cell; an item that cannot be
   *  seen is simply not written — never invented. */
  faceFeatures: string;
  /** The light ON THE FACE as seen on the card, in words (v44):
   *  source direction, brightness distribution (even/soft vs hard
   *  contrast, which side is lit), and colour temperature (warm /
   *  cool / neutral). Video jobs write this into the video prompt as
   *  the face-lighting lock, exactly like makeup: the previous locks
   *  never mentioned light at all, so the video model re-lit the
   *  face by its own prior (warm directional sunlight with hard
   *  shadows against the card's bright, even, neutral studio light)
   *  and no check anywhere compared the face's light against the
   *  card. Read off the featured-portrait cell; unreadable → "". */
  faceLighting: string;
  /** Head-only boxes inside the card's 3/4-view and side-view cells —
   *  the face's multi-angle references for video generation. */
  head34Box: SheetCellBox | null;
  headSideBox: SheetCellBox | null;
}

/** Best-effort cell location for a reference image: is it a multi-panel
 *  character sheet, and where are the featured-portrait / full-body-front
 *  / costume-details cells? Used by the keyframe direct channel so the
 *  cells can be cropped by position (real pixels) and passed to the image
 *  tool alongside the whole reference. Any failure degrades to "not a
 *  sheet, no cells" — the whole reference still goes along on its own. */
async function analyzeRefSheet(
  ctx: Ctx,
  refImage: InferenceImage,
): Promise<RefSheetAnalysis> {
  const none: RefSheetAnalysis = {
    conclusive: false,
    isSheet: false,
    portraitBox: null,
    bodyBox: null,
    costumeBox: null,
    costumeFabricBox: null,
    costumeColors: "",
    makeup: "",
    faceFeatures: "",
    faceLighting: "",
    head34Box: null,
    headSideBox: null,
  };
  try {
    const a = await ctx.inference.complete(
      "仔细看这张图，逐项回答。isSheet：这张图是不是多格角色设定卡 / 设定图拼版（同一人物以三视图、表情格、特写、细节格等多个分格同时出现在一张图里）？单人照片、单幅插画、海报都不是。portraitBox：只有当 isSheet 为真、且卡上确实有一格单独的大尺寸面部/半身特写肖像（FEATURED PORTRAIT）时才给：不要返回那一整格——要在该格内部收紧，只框住人物的脸和头发，用 0 到 1 的相对坐标（x、y 是框左上角，w、h 是框宽高，都按整图宽高归一化）：框的上边贴着头顶发梢、下边到下巴或颈部、左右贴着头发外缘，只含脸和头发（最多带极少量肩颈），该格顶部通常印着一行英文格名标题（如 CLOSE-UP PORTRAIT / FEATURED PORTRAIT）：框的上边必须落在这行标题文字的下边缘以下、与标题之间留出间隔，任何字母的任何一笔都不得进入框内——宁可切掉最上面一小截头发，也不能让框顶沾上标题字（标题残字留在裁片顶边会干扰脸部参考），框整体必须保持竖版（高度大于宽度——宁可上下多留一点，也绝不能把框裁成横版或方版），必须把该格里的手写字、标语、标题文字、白色边框、边框线和背景留白全部排除在框外，框内不得出现任何文字或边框；没有这样一格时返回 null。bodyBox：只有当 isSheet 为真、且卡上有全身视图区（FULL BODY TURNAROUND）时才给：返回其中正面全身那一格（FRONT）的位置（同样的 0..1 相对坐标），框贴着该格边缘、只含这一格里的整个人（从头到脚），不要包含相邻视图、身高标尺或格下标语；没有时返回 null。costumeBox：只有当 isSheet 为真、且卡上有服装细节区（COSTUME DETAILS）时才给：返回整个服装细节区的位置（同样的 0..1 相对坐标，框住该区全部细节小格，可以包含该区的小标题行）；没有时返回 null。costumeFabricBox：只有当 isSheet 为真、且服装细节区里有一格是单独展示服装面料/材质本身的特写（平铺的布料块、面料纹理特写，例如红底带黑色网纹的那块面料）时才给：返回那一格里面料区域本身的位置（同样的 0..1 相对坐标），框紧贴面料区域、只含面料纹理本身，不要包含该格的文字标签、标题、白边框，也不要框进服装细节区的其他小格（领口、袖口、配饰、穿着局部等）。面料格通常是上方一块面料图、下方一行小字标签：框的下边必须停在面料图的下边缘、标签文字之上，左右停在面料图边缘内侧，不要带到相邻格的内容；没有单独的面料格时返回 null。costumeColors：只写图中人物服装的真实颜色：逐项写清上装、下装、鞋（如看得清）的主色与配色，并注明整体明暗与饱和倾向（偏暗还是鲜亮、低饱和还是高饱和），只依据图里真实看得到的颜色，不要猜、不要套用该角色在其他作品里的经典配色；看不清时给空字符串。makeup：只写图中人物脸上的真实妆容（以特写肖像格里的脸为准）：整体妆感浓淡（淡妆、浓妆还是接近素颜）、眉形、眼线（有没有、粗细与深浅）、眼影与睫毛、腮红（位置、颜色、浓淡）、唇色与唇妆质感（哑光还是水润）、肤色与底妆浓淡，逐项写清；只依据图里真实看得到的妆，不要猜、不要套用该角色在其他作品里的经典妆容；看不清时给空字符串。faceFeatures：只写图中人物脸上的真实面部特征（以特写肖像格里的脸为准，逐项写清，不要写妆容）：脸型（形状以及长短宽窄）、眼睛形状与大小（眼型、大小、眼距）、眉形（眉毛本身的形状与粗细走向）、鼻子（鼻梁高低、鼻头与鼻翼形状）、嘴唇形状与厚度（唇形、上下唇厚薄）、下巴（形状与长短）、皮肤（肤色深浅与肤质，只写皮肤本身、不写底妆）；只依据图里真实看得到的特征，不要猜、不要套用该角色在其他作品里的长相；哪一项看不清就不要写哪一项，整体看不清时给空字符串。head34Box：只有当 isSheet 为真、且卡上有 3/4 侧面视角的人物（全身视图区的 3/4 格，或头部结构区的 3/4 头部视图）时才给：返回那个视角里人物头部那一小块的位置（同样的 0..1 相对坐标，框紧贴头部、只含头部和少量肩颈，不要框进整个身子）；没有时返回 null。headSideBox：同理，返回纯侧面视角里人物头部那一小块的位置；没有时返回 null。faceLighting：只写图中人物脸上的光线（以特写肖像格里的脸为准）：光源方向（正面平光、左上、右上、侧光等）、明暗分布（明暗均匀柔和还是对比强烈、脸的哪一侧更亮哪一侧更暗、阴影硬不硬）、色温（偏暖、偏冷还是中性）与整体亮度（明亮还是昏暗），逐项写清；只依据图里真实看得到的脸部受光，不要猜、不要套用经典打光；看不清时给空字符串。",
      {
        schema: z.object({
          isSheet: z.boolean(),
          portraitBox: sheetCellBoxSchema.nullable(),
          bodyBox: sheetCellBoxSchema.nullable(),
          costumeBox: sheetCellBoxSchema.nullable(),
          costumeFabricBox: sheetCellBoxSchema.nullable(),
          costumeColors: z.string().max(200),
          makeup: z.string().max(200),
          faceFeatures: z.string().max(300),
          faceLighting: z.string().max(200),
          head34Box: sheetCellBoxSchema.nullable(),
          headSideBox: sheetCellBoxSchema.nullable(),
        }),
        images: [refImage],
      },
    );
    return {
      conclusive: true,
      isSheet: a.isSheet,
      portraitBox: a.portraitBox ? insetPortraitBoxTop(a.portraitBox) : null,
      bodyBox: a.bodyBox,
      costumeBox: a.costumeBox,
      costumeFabricBox: a.costumeFabricBox
        ? insetFabricBox(a.costumeFabricBox)
        : null,
      costumeColors: a.costumeColors.trim(),
      makeup: a.makeup.trim(),
      faceFeatures: a.faceFeatures.trim(),
      faceLighting: a.faceLighting.trim(),
      head34Box: a.head34Box,
      headSideBox: a.headSideBox,
    };
  } catch {
    return none;
  }
}

/** Dedicated yes/no sheet check for the pan gate (v36). The full
 *  analyzeRefSheet verdict was the pan gate's ONLY line of defence,
 *  and it failed open twice over: its catch-all degrades any vision
 *  failure to "not a sheet", and a single borderline misread does the
 *  same — the user clicked 推镜 on the 示例角色 card and still got a pan
 *  across the whole card (no crop asset was ever stored; the finished
 *  clip's title carried no 特写肖像 marker). This check asks ONE
 *  question, retries once, and reports "unknown" instead of guessing
 *  when the vision call fails, so the gate can fail CLOSED: an
 *  unconfirmed image is never panned whole. */
async function checkIsSheetForPan(
  ctx: Ctx,
  img: InferenceImage,
): Promise<{ ok: boolean; isSheet: boolean }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await ctx.inference.complete(
        "只回答一个问题：这张图是不是一张多格拼版图——同一人物或主体以多个分格同时出现在一张图里，例如角色设定卡 / 角色卡 / 设定图拼版（三视图、表情格、特写肖像格、全身格、服装细节格、色板等多个格子拼在一张图上，格子之间有分隔线或白边，常带格名标题文字）？判断要点：只要画面被分隔成两个或更多格子、每个格子是同一主体的不同视图 / 局部 / 表情，就是拼版图。单幅插画、单人照片、海报、单格漫画、只有一个场景的图都不是拼版图。",
        {
          schema: z.object({ isMultiPanelSheet: z.boolean() }),
          images: [img],
        },
      );
      return { ok: true, isSheet: r.isMultiPanelSheet };
    } catch {
      // fall through to the one retry, then report unknown
    }
  }
  return { ok: false, isSheet: false };
}

/** Second cheap sheet check for the pan gate (v37): counts the image's
 *  panels instead of asking the yes/no question, so the gate keeps TWO
 *  independent vision verdicts without paying for the full 9-field
 *  sheet analysis (measured ~70s for that one call — see
 *  locatePanPortrait). A count ≥ 2 means the image is divided into
 *  multiple cells, i.e. a sheet. Cheap (one small schema, no
 *  coordinates): ~3–15s. Like the yes/no check it retries once and
 *  reports "unknown" instead of guessing when the vision call fails. */
async function countPanelsForPan(
  ctx: Ctx,
  img: InferenceImage,
): Promise<{ ok: boolean; panels: number }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await ctx.inference.complete(
        "数一数这张图被分隔成了几个分格（面板）：如果整张图就是一幅完整的画面、没有被分隔线或白边切成多个格子，panelCount 返回 1；如果画面被切成多个格子（例如三视图、表情格、特写格、细节格、色板格等，每个格子是一幅小图），返回格子的总数（数不清确切个数时，给一个最接近的整数，只要大于 1 即可）。只数分格，不要数人物个数。",
        {
          schema: z.object({
            panelCount: z.number().int().min(1).max(200),
          }),
          images: [img],
        },
      );
      return { ok: true, panels: r.panelCount };
    } catch {
      // fall through to the one retry, then report unknown
    }
  }
  return { ok: false, panels: 0 };
}

/** Pan-only portrait locator (v37). The pan flow needs exactly two
 *  facts about a sheet — that it is one, and where its featured
 *  portrait cell is — but v35/v36 got them from analyzeRefSheet, whose
 *  single vision call (9 fields: three cell boxes, fabric cell,
 *  costume colours, makeup, two head boxes, under a ~1,600-character
 *  instruction) measures ~70s on the user's card. Chained after the
 *  gate call inside ONE synchronous action, the whole prepare exceeded
 *  what the client transport will wait for, and the user only ever saw
 *  the generic "could not confirm the result" error — the sandbox
 *  action channel waits minutes, which is why the v36 fix "verified"
 *  there and still failed on the real canvas. This locator asks only
 *  for isSheet + the portrait box (with the same tight-box rules:
 *  face and hair only, cell title fully excluded, portrait
 *  orientation), so it is ONE call of ~35–55s — the same shape as the
 *  reverse-prompt call that confirms fine on the real client — and it
 *  runs as its own action (cropPanPortrait) so no action invocation
 *  ever carries more than one heavy vision call. A failed call reports
 *  conclusive=false; the caller retries the ACTION (a fresh transport
 *  window) instead of stacking retries inside one invocation. */
async function locatePanPortrait(
  ctx: Ctx,
  img: InferenceImage,
): Promise<{
  conclusive: boolean;
  isSheet: boolean;
  portraitBox: SheetCellBox | null;
}> {
  try {
    const r = await ctx.inference.complete(
      "仔细看这张图，只回答两件事。isSheet：这张图是不是多格角色设定卡 / 设定图拼版（同一人物以三视图、表情格、特写、细节格等多个分格同时出现在一张图里，格子之间有分隔线或白边、常带格名标题文字）？单人照片、单幅插画、海报都不是，返回 false 且 portraitBox 返回 null。portraitBox：只有当 isSheet 为真、且卡上确实有一格单独的大尺寸面部/半身特写肖像（FEATURED PORTRAIT）时才给：不要返回那一整格——要在该格内部收紧，只框住人物的脸和头发，用 0 到 1 的相对坐标（x、y 是框左上角，w、h 是框宽高，都按整图宽高归一化）：框的上边贴着头顶发梢、下边到下巴或颈部、左右贴着头发外缘，只含脸和头发（最多带极少量肩颈）；该格顶部通常印着一行英文格名标题（如 CLOSE-UP PORTRAIT / FEATURED PORTRAIT）：框的上边必须落在这行标题文字的下边缘以下、与标题之间留出间隔，任何字母的任何一笔都不得进入框内——宁可切掉最上面一小截头发，也不能让框顶沾上标题字；框整体必须保持竖版（高度大于宽度）；必须把该格里的手写字、标语、标题文字、白色边框、边框线和背景留白全部排除在框外，框内不得出现任何文字或边框；没有这样一格时返回 null。",
      {
        schema: z.object({
          isSheet: z.boolean(),
          portraitBox: sheetCellBoxSchema.nullable(),
        }),
        images: [img],
      },
    );
    return {
      conclusive: true,
      isSheet: r.isSheet,
      portraitBox: r.portraitBox ? insetPortraitBoxTop(r.portraitBox) : null,
    };
  } catch {
    return { conclusive: false, isSheet: false, portraitBox: null };
  }
}

/** Reads the pan gate's cache row for one source blobKey (v37). */
async function readPanCache(
  ctx: Ctx,
  blobKey: string,
): Promise<{
  isSheet: boolean | null;
  portraitBox: SheetCellBox | null;
  cropBlobKey: string | null;
} | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.panSourceCache)
    .where(eq(schema.panSourceCache.blobKey, blobKey))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  let portraitBox: SheetCellBox | null = null;
  if (row.portraitBox) {
    try {
      const parsed = JSON.parse(row.portraitBox) as SheetCellBox;
      if (
        parsed &&
        typeof parsed.x === "number" &&
        typeof parsed.y === "number" &&
        typeof parsed.w === "number" &&
        typeof parsed.h === "number"
      ) {
        portraitBox = parsed;
      }
    } catch {
      portraitBox = null;
    }
  }
  return {
    isSheet: row.isSheet === null ? null : row.isSheet === 1,
    portraitBox,
    cropBlobKey: row.cropBlobKey,
  };
}

/** Upserts one field set into the pan gate's cache (v37). */
async function writePanCache(
  ctx: Ctx,
  blobKey: string,
  patch: {
    isSheet?: boolean;
    portraitBox?: SheetCellBox | null;
    cropBlobKey?: string;
  },
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const set: {
    isSheet?: number;
    portraitBox?: string | null;
    cropBlobKey?: string;
  } = {};
  if (patch.isSheet !== undefined) set.isSheet = patch.isSheet ? 1 : 0;
  if (patch.portraitBox !== undefined) {
    set.portraitBox = patch.portraitBox
      ? JSON.stringify(patch.portraitBox)
      : null;
  }
  if (patch.cropBlobKey !== undefined) set.cropBlobKey = patch.cropBlobKey;
  const existing = await db
    .select({ blobKey: schema.panSourceCache.blobKey })
    .from(schema.panSourceCache)
    .where(eq(schema.panSourceCache.blobKey, blobKey))
    .limit(1);
  if (existing[0]) {
    if (Object.keys(set).length > 0) {
      await db
        .update(schema.panSourceCache)
        .set(set)
        .where(eq(schema.panSourceCache.blobKey, blobKey));
    }
  } else {
    await db.insert(schema.panSourceCache).values({
      blobKey,
      isSheet: set.isSheet ?? null,
      portraitBox: set.portraitBox ?? null,
      cropBlobKey: set.cropBlobKey ?? null,
    });
  }
}

/** Deterministic inner inset for a located fabric-swatch box (v31):
 *  the vision locator returns the swatch cell approximately — in
 *  testing it still caught the cell's caption line ("Suit Texture")
 *  along the bottom edge and a sliver of the neighbouring cell at the
 *  side. A fabric texture is uniform, so trimming the located box
 *  inward (5% each side, 5% top, 14% bottom where captions sit)
 *  loses nothing the colour lock needs and keeps text and neighbour
 *  cells out of the crop for good. */
function insetFabricBox(box: SheetCellBox): SheetCellBox {
  const dx = box.w * 0.05;
  const dyTop = box.h * 0.05;
  const dyBottom = box.h * 0.14;
  return {
    x: Math.min(0.97, box.x + dx),
    y: Math.min(0.97, box.y + dyTop),
    w: Math.max(0.03, box.w - dx * 2),
    h: Math.max(0.03, box.h - dyTop - dyBottom),
  };
}

/** Deterministic top trim for an AUTO-located featured-portrait box
 *  (v33): even with the tightened locator wording, the crop's top edge
 *  still came back with the bottom strokes of the cell's printed title
 *  ("…UP PORTRAIT") clinging to it — the title sits directly above the
 *  hair and the located top edge grazes it. Shaving the top 6% of the
 *  box height removes the title remnant for good; the cost is the very
 *  tips of the hair, which the face lock does not need. The host-side
 *  orientation lock (cropBlobImage forceAspect) runs after this, so
 *  the trim can never flip the crop's direction (v32 untouched). A box
 *  the user picked by hand on the node is NOT trimmed — it is used
 *  exactly as picked. */
function insetPortraitBoxTop(box: SheetCellBox): SheetCellBox {
  const dy = box.h * 0.06;
  return {
    x: box.x,
    y: Math.min(0.97, box.y + dy),
    w: box.w,
    h: Math.max(0.03, box.h - dy),
  };
}

/** Deterministic box correction for the aspect-validation re-crop
 *  (v32): shrink the located box's long side (centred, so the face
 *  stays in the middle) until the box itself leans the wanted way —
 *  portrait: width ≤ 0.8 × height; landscape: height ≤ 0.8 × width.
 *  Used when a cropped first frame still comes back facing the wrong
 *  direction despite the host-side orientation lock: the job then
 *  re-crops from this corrected box instead of shipping a first frame
 *  the video model would discard. Fractions in, fractions out. */
function correctedBoxForAspect(
  box: SheetCellBox,
  aspect: "portrait" | "landscape",
): SheetCellBox {
  if (aspect === "portrait") {
    const w = Math.min(box.w, box.h * 0.8);
    if (w >= box.w) return box;
    const cx = box.x + box.w / 2;
    return {
      x: Math.max(0, Math.min(1 - w, cx - w / 2)),
      y: box.y,
      w,
      h: box.h,
    };
  }
  const h = Math.min(box.h, box.w * 0.8);
  if (h >= box.h) return box;
  const cy = box.y + box.h / 2;
  return {
    x: box.x,
    y: Math.max(0, Math.min(1 - h, cy - h / 2)),
    w: box.w,
    h,
  };
}

/** Mime allowlist + stored-extension mapping shared by the single-shot
 *  uploadAsset and the chunked-upload finisher, so both paths accept
 *  exactly the same files. */
function uploadMimeAllowed(
  kind: "image" | "video" | "audio",
  mimeType: string,
): boolean {
  const allowed =
    kind === "image"
      ? ["image/png", "image/jpeg", "image/webp", "image/gif"]
      : kind === "audio"
        ? [
            "audio/wav",
            "audio/x-wav",
            "audio/mpeg",
            "audio/mp3",
            "audio/ogg",
            "audio/mp4",
            "audio/aac",
            "audio/webm",
          ]
        : ["video/mp4", "video/webm", "video/quicktime"];
  return allowed.includes(mimeType);
}

function uploadExtFor(
  kind: "image" | "video" | "audio",
  mimeType: string,
): string {
  return (
    mimeType
      .split("/")[1]
      ?.replace("jpeg", "jpg")
      .replace("x-wav", "wav")
      .replace("mpeg", "mp3")
      .replace("mp4", kind === "audio" ? "m4a" : "mp4") ?? "bin"
  );
}

export const Actions = {
  listProjects: defineAction({
    description: "Lists all canvas projects, most recently updated first.",
    request: z.object({}),
    response: z.object({ projects: z.array(projectSummary) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.projects)
        .orderBy(desc(schema.projects.updatedAt));
      return {
        projects: rows.map((r) => ({
          id: r.id,
          name: r.name,
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    },
  }),

  createProject: defineAction({
    description: "Creates a new empty canvas project and returns its id.",
    request: z.object({ name: z.string().trim().max(60).default("") }),
    response: z.object({ id: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const id = crypto.randomUUID();
      await db.insert(schema.projects).values({
        id,
        name: args.name || "未命名画布",
        graphJson: JSON.stringify({ nodes: [], edges: [], viewport: { x: 0, y: 0, k: 1 } }),
      });
      ctx.invalidateQueries();
      return { id };
    },
  }),

  getProject: defineAction({
    description: "Loads one canvas project with its full node/edge graph JSON.",
    request: z.object({ id: z.string().min(1) }),
    response: z.object({
      id: z.string(),
      name: z.string(),
      graphJson: z.string(),
      updatedAt: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("画布不存在或已被删除");
      return {
        id: row.id,
        name: row.name,
        graphJson: row.graphJson,
        updatedAt: row.updatedAt.toISOString(),
      };
    },
  }),

  saveProject: defineAction({
    description: "Saves a canvas project's name and/or full graph JSON.",
    request: z.object({
      id: z.string().min(1),
      name: z.string().trim().min(1).max(60).optional(),
      graphJson: z.string().max(4_000_000).optional(),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const patch: { name?: string; graphJson?: string; updatedAt: Date } = {
        updatedAt: new Date(),
      };
      if (args.name !== undefined) patch.name = args.name;
      if (args.graphJson !== undefined) {
        try {
          JSON.parse(args.graphJson);
        } catch {
          throw new Error("画布数据格式不正确，已取消保存");
        }
        patch.graphJson = args.graphJson;
      }
      await db
        .update(schema.projects)
        .set(patch)
        .where(eq(schema.projects.id, args.id));
      return { ok: true as const };
    },
  }),

  deleteProject: defineAction({
    description: "Deletes a canvas project with its chat, jobs and assets.",
    request: z.object({ id: z.string().min(1) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const assetRows = await db
        .select()
        .from(schema.assets)
        .where(eq(schema.assets.projectId, args.id));
      for (const a of assetRows) {
        await ctx.blobs.delete(a.blobKey).catch(() => undefined);
      }
      await db.batch([
        db.delete(schema.assets).where(eq(schema.assets.projectId, args.id)),
        db.delete(schema.chatMessages).where(eq(schema.chatMessages.projectId, args.id)),
        db.delete(schema.generationJobs).where(eq(schema.generationJobs.projectId, args.id)),
        db.delete(schema.identities).where(eq(schema.identities.projectId, args.id)),
        db.delete(schema.interactiveStories).where(eq(schema.interactiveStories.projectId, args.id)),
        db.delete(schema.caseCards).where(eq(schema.caseCards.projectId, args.id)),
        db.delete(schema.projects).where(eq(schema.projects.id, args.id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  generateImage: defineAction({
    description:
      "Generates an image with Muse from a text prompt (optionally guided by a reference image) and stores it as an asset.",
    request: z.object({
      projectId: z.string().min(1),
      prompt: z.string().trim().min(1).max(2000),
      orientation: z.enum(["square", "landscape", "portrait"]).default("square"),
      referenceJpegBase64: z.string().max(6_000_000).optional(),
      referenceBlobKey: z.string().min(1).max(500).optional(),
    }),
    response: z.object({
      assetId: z.string(),
      blobKey: z.string(),
      url: z.string(),
      note: z.string().nullable(),
    }),
    privileged: [Privileged.readBlobImage],
    async handler(ctx, args) {
      let finalPrompt = args.prompt;
      let note: string | null = null;
      let refImage: InferenceImage | null = null;
      if (args.referenceBlobKey) {
        try {
          refImage = await imageFromBlobKey(ctx, args.referenceBlobKey);
        } catch {
          note = "参考图解析失败，已按文字提示词生成";
        }
      } else if (args.referenceJpegBase64) {
        refImage = {
          dataBase64: args.referenceJpegBase64,
          mimeType: "image/jpeg",
        };
      }
      if (refImage) {
        try {
          const vision = await ctx.inference.complete(
            `用户想参考所附图片生成一张新图，用户的要求是：「${args.prompt}」。请仔细看参考图，写出一条完整、具体的新图生成提示词：保留参考图的主体、构图与风格特征，并落实用户要求的变化。只写提示词本身。`,
            {
              schema: z.object({ prompt: z.string() }),
              images: [refImage],
            },
          );
          if (vision.prompt.trim()) {
            finalPrompt = vision.prompt.trim();
            note = "已结合参考图内容生成";
          }
        } catch {
          note = "参考图解析失败，已按文字提示词生成";
        }
      }
      let media: Awaited<ReturnType<typeof ctx.tool.generate_media>>;
      try {
        media = await ctx.tool.generate_media(finalPrompt, {
          orientation: args.orientation,
        });
      } catch (e) {
        throw new Error(
          `图片生成失败：${e instanceof Error ? e.message : "未知错误"}`,
        );
      }
      const db = ctx.db<typeof schema>();
      const assetId = crypto.randomUUID();
      await db.insert(schema.assets).values({
        id: assetId,
        projectId: args.projectId,
        kind: "image",
        blobKey: media.blobKey,
        prompt: args.prompt,
      });
      ctx.invalidateQueries();
      return { assetId, blobKey: media.blobKey, url: media.url, note };
    },
  }),

  generateImageDirect: defineAction({
    description:
      "Canvas image generation, DIRECT-IMAGE channel: for an image node with wired reference images (blobKeys). Same direct channel as the drama pipeline's keyframe generation, generalized to every canvas image node — EVERY wired reference image is materialized to disk and handed to the image generation tool as a real image input by a spawned agent task; they are NEVER re-described into words first. The synchronous generateImage path rewrites the reference through a vision model into a text prompt before generating, and that re-description is exactly where a character card loses its person: skirt colours drift, costume details under the top disappear, and trigger words in the rewritten prompt can get the frame refused — while the same card passes when handed over as an image. A node can wire SEVERAL references at once (a face, a costume, a pose, a depth map): all of them travel, each labelled with what it depicts (referenceLabels, the source nodes' own prompt texts) so the generation agent knows which image governs the face, which the outfit, which the pose. Passing only the first wired reference was the v69 bug: the generated person got an invented face and outfit while the note claimed the references were used. When the FIRST reference is a multi-panel character card, its featured-portrait / full-body-front / costume-details cells are additionally cropped by position on the host (real pixels) and passed as further image inputs, the portrait crop enlarged and passed FIRST as the dedicated face reference. When any wired reference is a character's card template, the job's specJson names that template. Fails loudly when ANY wired reference cannot be read — silently dropping one, or falling back to a text-only generation, is the failure this channel exists to remove. Asynchronous: returns a jobId, poll getJob. A refused generation retries server-side with a reduced image set (extra references dropped, then whole references dropped for crops only, then portrait crop only) before the job is allowed to fail.",
    request: z.object({
      projectId: z.string().min(1),
      nodeId: z.string().min(1).max(200),
      prompt: z.string().trim().min(1).max(2000),
      // Legacy single-reference callers (segmented keyframe fallback).
      referenceBlobKey: z.string().min(1).max(500).optional(),
      // EVERY image wired into the node, in wiring order (v70). Takes
      // precedence over referenceBlobKey when both are given.
      referenceBlobKeys: z
        .array(z.string().min(1).max(500))
        .min(1)
        .max(6)
        .optional(),
      // What each wired reference depicts (the source node's own
      // prompt text), parallel to referenceBlobKeys — used to write
      // each image's role in the generation task.
      referenceLabels: z.array(z.string().max(300)).max(6).optional(),
      orientation: z
        .enum(["square", "landscape", "portrait"])
        .default("square"),
    }),
    response: z.object({
      jobId: z.string(),
      status: z.string(),
      sheetDetected: z.boolean(),
      // How many wired reference originals were materialized and
      // passed as image inputs (before any card crops).
      referenceCount: z.number(),
      // Labels of the card cells cropped by position and passed along
      // with the whole reference (特写肖像格 / 全身正面格 / 服装面料格).
      cropsUsed: z.array(z.string()),
      // Name of the character whose card template this reference is,
      // when the wired reference is a character's template card.
      identityName: z.string().nullable(),
      note: z.string().nullable(),
    }),
    privileged: [
      Privileged.writeMediaFile,
      Privileged.readBlobImage,
      Privileged.cropBlobImage,
    ],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // EVERY reference wired into the node, in wiring order, deduped.
      // The pre-v70 shape carried exactly one blobKey, so a node wired
      // with a face + a costume + a pose + a depth map generated from
      // whichever single image the client happened to pick first and
      // invented everything else (user's real canvas, 2026-11-28:
      // 4 references wired, 1 passed, face and costume both missing
      // from the result).
      const refKeys = [
        ...new Set(
          args.referenceBlobKeys && args.referenceBlobKeys.length > 0
            ? args.referenceBlobKeys
            : args.referenceBlobKey
              ? [args.referenceBlobKey]
              : [],
        ),
      ];
      if (refKeys.length === 0) {
        throw new Error("没有传入参考图，无法直传出图");
      }
      const refLabels = args.referenceLabels ?? [];
      // The reference images themselves — read server-side by blobKey.
      // If ANY of them cannot be read, fail loudly and name it:
      // silently dropping a wired reference, or falling back to a
      // text-only frame, is exactly the failure this channel removes.
      const refImages: InferenceImage[] = [];
      for (const [i, key] of refKeys.entries()) {
        refImages.push(
          await imageFromBlobKey(ctx, key).catch((e: unknown) => {
            throw new Error(
              `参考图读取失败，无法直传出图：第 ${i + 1} 张连入参考图${refLabels[i] ? `「${refLabels[i]}」` : ""}读不到：${e instanceof Error ? e.message : "未知错误"}`,
            );
          }),
        );
      }
      const refPaths: string[] = [];
      for (const img of refImages) {
        const w = await ctx.executePrivileged(Privileged.writeMediaFile, {
          dataBase64: img.dataBase64,
          ext: img.mimeType === "image/png" ? "png" : "jpg",
        });
        refPaths.push(w.path);
      }
      const refImage = refImages[0] as InferenceImage;
      const refPath = refPaths[0] as string;

      const jobId = crypto.randomUUID();

      // Character-card cells, cropped BY POSITION on the host (real
      // pixels, never re-drawn), same as the keyframe direct channel:
      // the portrait cell pins the face, the full-body front cell pins
      // build / skirt / footwear, the costume cell pins fabric and
      // detail. Best-effort: any cell that cannot be located or cropped
      // is simply not passed; the whole reference always is. The
      // portrait crop is kept apart from the other crops: it is
      // enlarged to PORTRAIT_CROP_MIN_EDGE and passed FIRST, as the
      // dedicated face reference — at its native few hundred pixels
      // the generation model encoded the face and makeup too coarsely
      // and drifted both (v20).
      const analysis = await analyzeRefSheet(ctx, refImage);
      let portraitCrop: { path: string; label: string; role: string } | null =
        null;
      const crops: { path: string; label: string; role: string }[] = [];
      if (analysis.isSheet) {
        const cropCell = async (
          box: SheetCellBox | null,
          suffix: "portrait" | "body" | "costume",
          label: string,
          role: string,
          minEdge = 0,
        ): Promise<{ path: string; label: string; role: string } | null> => {
          if (!box) return null;
          try {
            const cropped = await ctx.executePrivileged(
              Privileged.cropBlobImage,
              {
                blobKey: refKeys[0] as string,
                box,
                outName: `job-${jobId}-${suffix}`,
                minEdge,
                // v32: the featured-portrait crop is the dedicated
                // face reference — orientation-locked PORTRAIT on the
                // host (see cropBlobImage's forceAspect).
                ...(suffix === "portrait"
                  ? { forceAspect: "portrait" as const }
                  : {}),
              },
            );
            return { path: cropped.path, label, role };
          } catch {
            // cell stays unpassed; the whole reference still goes along
            return null;
          }
        };
        portraitCrop = await cropCell(
          analysis.portraitBox,
          "portrait",
          "特写肖像格",
          "专用脸部参考：同一张卡按位置裁出的特写肖像格高清放大裁片（真实像素放大呈现）——脸型、五官比例、眉形、眼线眼影、睫毛、腮红位置与颜色、唇色与唇妆质感、底妆浓淡全部以它为最高优先级逐项照搬，不得改成淡妆、浓妆或素颜，发型也以它为准",
          PORTRAIT_CROP_MIN_EDGE,
        );
        const bodyCrop = await cropCell(
          analysis.bodyBox,
          "body",
          "全身正面格",
          "同一张卡按位置裁出的全身正面格原图（真实像素）：画面里出现全身或下半身时，身材、下装、鞋以它为准",
        );
        if (bodyCrop) crops.push(bodyCrop);
        // v31: ONLY the single fabric-swatch cell, enlarged — never
        // the whole COSTUME DETAILS strip (four small cells + text
        // labels at ~413×245 total, from which the model could not
        // read the exact hues and fell back to bright classic red/blue).
        const costumeCrop = await cropCell(
          analysis.costumeFabricBox,
          "costume",
          "服装面料格",
          "服装颜色参考图：同一张卡的服装细节区里只裁「服装面料」那一格（面料纹理本身）并高清放大，没有拼版、没有文字（真实像素）：服装的主色、配色、纹理与明暗/饱和倾向以它为准，不要改成更鲜亮、更高饱和的配色",
          FABRIC_CROP_MIN_EDGE,
        );
        if (costumeCrop) crops.push(costumeCrop);
      }
      const cropsUsed = [
        ...(portraitCrop ? [portraitCrop.label] : []),
        ...crops.map((c) => c.label),
      ];

      // If the wired reference is a character's card template, name the
      // template: the wired reference IS that character's template, and
      // the frame is generated from the card image itself.
      const identityRows = await db
        .select()
        .from(schema.identities)
        .where(eq(schema.identities.projectId, args.projectId));
      const templateRow = identityRows.find(
        (i) =>
          i.kind === "character" &&
          i.refBlobKey != null &&
          refKeys.includes(i.refBlobKey),
      );
      const templateName = templateRow?.name ?? null;
      const effectivePrompt = args.prompt;

      const wholeRefRole = templateName
        ? `角色「${templateName}」的角色卡模板原图（可能是单图，也可能是多格角色卡）——这个角色的人物模板：整体形象、发型发色、配饰、服装（款式、颜色、材质、细节）与身材的依据；脸与妆容与专用脸部参考冲突时，以专用脸部参考为准`
        : refKeys.length > 1
          ? `连入的参考图原图（第 1 张${refLabels[0] ? `：${refLabels[0]}` : ""}）——画面里与这张图对应的部分以这张图为准：它画的是脸就定脸型五官发型，画的是服装就定服装款式颜色搭配，画的是姿势/深度就定姿势与空间关系；其余连入的参考图各管各画着的那一部分`
          : "参考图原图（可能是单图，也可能是多格角色卡）——整体形象、发型发色、配饰、服装（款式、颜色、材质、细节）与身材的依据；脸与妆容与专用脸部参考冲突时，以专用脸部参考为准";
      // Every FURTHER wired reference travels whole, labelled with
      // what it depicts (the source node's own prompt text), so the
      // generation agent assigns each image its part — face image →
      // face, costume image → outfit, pose/depth image → pose —
      // instead of one image having to stand for everything.
      const extraRefs: { path: string; role: string; tag: string }[] =
        refPaths.slice(1).map((path, i) => ({
          path,
          role: `连入的参考图原图（第 ${i + 2} 张${refLabels[i + 1] ? `：${refLabels[i + 1]}` : ""}）——画面里与这张图对应的部分以这张图为准：它画的是脸就定脸型五官发型，画的是服装就定服装款式颜色搭配，画的是姿势/深度就定姿势与空间关系。不要漏掉这张图，也不要把这张图的内容安到别的参考图负责的部分上`,
          tag: "extra",
        }));
      // The exact inputs this job is spawned with, tagged for the
      // server-side rejection ladder (see spawnLadderRetry): if the
      // downstream safety check refuses this frame, failGeneration
      // re-spawns the same job with a reduced set.
      const ladderImages: LadderImage[] = [
        ...(portraitCrop
          ? [{ path: portraitCrop.path, role: portraitCrop.role, tag: "face" }]
          : []),
        { path: refPath, role: wholeRefRole, tag: "whole" },
        ...extraRefs,
        ...crops.map((c) => ({
          path: c.path,
          role: c.role,
          tag: c.label === "全身正面格" ? "body" : "costume",
        })),
      ];

      const specJson = JSON.stringify({
        pipeline: "image-direct",
        refSource: "direct-image",
        templateName,
        referenceCount: refKeys.length,
        sheetDetected: analysis.isSheet,
        cropsUsed,
        orientation: args.orientation,
        ladder: { level: 0, images: ladderImages },
      });

      await db.insert(schema.generationJobs).values({
        id: jobId,
        projectId: args.projectId,
        nodeId: args.nodeId,
        kind: "image-direct",
        prompt: effectivePrompt,
        status: "queued",
        specJson,
      });

      const orientationLabel =
        args.orientation === "portrait"
          ? "竖版 9:16"
          : args.orientation === "square"
            ? "方形 1:1"
            : "横版 16:9";
      const taskImages: { path: string; role: string }[] = [
        ...(portraitCrop
          ? [{ path: portraitCrop.path, role: portraitCrop.role }]
          : []),
        {
          path: refPath,
          role: wholeRefRole,
        },
        ...extraRefs.map((c) => ({ path: c.path, role: c.role })),
        ...crops.map((c) => ({ path: c.path, role: c.role })),
      ];
      // In-task rejection ladder, mirroring the server-side ladder
      // (ladderImagesForLevel): drop the extra wired references first,
      // then the whole reference(s) for the crops, then face only.
      const retrySteps: string[] = [];
      if (extraRefs.length > 0) {
        retrySteps.push(
          `去掉其余连入的参考图，只传第一张参考图原图${portraitCrop || crops.length > 0 ? "和它的裁切格" : ""}`,
        );
      }
      if (portraitCrop || crops.length > 0) {
        retrySteps.push("去掉整张参考图、只传裁切格");
      }
      if (portraitCrop) {
        retrySteps.push("只传专用脸部参考（特写肖像格高清裁片）那一张");
      }
      const message = [
        `你是无限画布的媒体生成执行者，只完成下面这一件生成任务，不要做任何其他事，不要向用户提问。`,
        ``,
        `1. 用图片生成工具生成一张新图。第一优先级是脸和妆容（目标：与参考图 99% 相似）：${portraitCrop ? "图片清单的第 1 张是专用脸部参考——角色卡特写肖像格的高清放大裁片，脸型、五官比例与形状、眉形、眼线眼影、睫毛、腮红位置与颜色、唇色与唇妆质感、底妆浓淡必须与它逐项一致，不许换脸、不许改妆、不许美化成另一副妆容；" : "脸型、五官与妆容（眉形、眼线眼影、腮红、唇色、底妆浓淡）必须与参考图逐项一致，不许换脸、不许改妆；"}其次是同一发型发色、同一配饰、同一套服装（款式、颜色、材质、细节都要对上）、同一身材。参考图是原图直传——调用图片生成工具时，必须把下面列出的图片作为图片输入（kind=image 的条目）按顺序传入，画面里的人物直接以这些图片为准。不要先把参考图看一遍、翻译或改写成文字提示词再生成——文字转述会丢掉脸、颜色和服装细节，这条链路就是为了绕开它；提示词只补充画面内容、场景与风格，人物形象以图片输入为准。`,
        ...(extraRefs.length > 0
          ? [
              `   本次一共连入 ${refKeys.length} 张参考图，每张管它画着的那一部分：脸型、五官与发型以脸型参考图为准，服装以服装参考图为准，姿势与空间前后关系以姿势/深度参考图为准——${refKeys.length} 张必须全部传入，漏掉任何一张，它负责的那一部分就会被凭空编造（这正是本次修复前出图没有脸、没有服装的原因）。`,
            ]
          : []),
        `   提示词（原文，逐字使用）：「${effectivePrompt}」`,
        `   - 必须作为图片输入传入下面每一张图，共 ${taskImages.length} 张，按顺序一张不能少、不能只传第一张：`,
        ...taskImages.map((t, i) => `     ${i + 1}. ${t.path} —— ${t.role}`),
        ...(retrySteps.length > 0
          ? [
              `   - 如果图片生成被拒绝（内容安全检查等原因），不要马上回写失败：提示词保持不变，按顺序逐级减少图片重试——${retrySteps.map((s, i) => `第${i + 1}级重试：${s}`).join("；")}。哪一级成功就用哪一级的图，并在第 2 步回写 completeGeneration 的 note 里如实写明被拒过、用的是哪一级、实际传入了哪几张；全部重试都被拒才回写 failGeneration。`,
            ]
          : [
              `   - 如果图片生成被拒绝（内容安全检查等原因），先用完全相同的输入重试一次；仍被拒才回写 failGeneration，并在 error 里写明两次都被拒。`,
            ]),
        `   - 如果工具报错说图片太多或某张传不进去：优先保证专用脸部参考与第一张参考图，其余依次取舍；凡是没能传进去的，必须在第 2 步回写 completeGeneration 时写进 note，如实说明哪几张没传、为什么。`,
        `   - 画幅：${orientationLabel}。`,
        `   - 生成工具的 output_dir 必须设为：${MEDIA_DIR}`,
        `   - name 必须设为：job-${jobId}`,
        `   - 只生成 1 个文件。成图必须是单幅完整画面，不是设定卡、不是多格拼版、不要文字水印。`,
        `2. 生成成功后，调用 artifact 动作回写结果：artifact.invoke_action，slug 为 "wu-xian-hua-bu"，action_name 为 "completeGeneration"，args 为 { "jobId": "${jobId}", "filePath": "<生成文件确切的本地路径，即工具结果里的 local_path>", "note": "<必填：如实写明本次实际作为图片输入传入了哪几张（按上面的清单逐张点名，如『传入参考图原图+特写肖像格+全身正面格共3张』），有没能传进去的写明是哪张及原因>" }。`,
        `3. 如果生成失败、被拒绝或超时，调用 artifact 动作 "failGeneration"，args 为 { "jobId": "${jobId}", "error": "<一句话说明失败原因>" }。`,
      ].join("\n");


      const spawned = await ctx.agent.spawnTask(message, {
        expectsAction: "completeGeneration",
        dedupeKey: `genjob-${jobId}`,
      });
      if (!spawned.ok) {
        await db
          .update(schema.generationJobs)
          .set({
            status: "error",
            error: "生成任务未能启动，请重试",
            updatedAt: new Date(),
          })
          .where(eq(schema.generationJobs.id, jobId));
        throw new Error("生成任务未能启动，请重试");
      }
      await db
        .update(schema.generationJobs)
        .set({ status: "running", taskId: spawned.taskId, updatedAt: new Date() })
        .where(eq(schema.generationJobs.id, jobId));
      ctx.invalidateQueries();
      return {
        jobId,
        status: "running",
        sheetDetected: analysis.isSheet,
        referenceCount: refKeys.length,
        cropsUsed,
        identityName: templateName,
        note: `已启动参考图直传出图：${
          portraitCrop
            ? "特写肖像格高清放大裁片作专用脸部参考排第一位＋"
            : ""
        }${
          refKeys.length > 1
            ? `连入的 ${refKeys.length} 张参考图原图全部`
            : "参考图原图"
        }${
          crops.length > 0
            ? `＋按位置裁出的${crops.map((c) => c.label).join("、")}`
            : ""
        }直接作图片输入（不经文字转述）${
          templateName
            ? `；参考图是「${templateName}」的角色卡模板，人物形象以这张卡为准`
            : ""
        }`,
      };
    },
  }),

  uploadAsset: defineAction({
    description:
      "Stores a user-uploaded image, video or audio file as an asset. Audio uploads (music for 视频配乐， or a video's extracted track) are stored with kind \"audio\" so the library can render a player and filter them; image/video uploads keep the historical \"upload\" kind.",
    request: z.object({
      projectId: z.string().min(1).nullable(),
      kind: z.enum(["image", "video", "audio"]),
      dataBase64: z.string().min(1).max(70_000_000),
      mimeType: z.string().min(1).max(80),
      prompt: z.string().max(500).default(""),
    }),
    response: z.object({
      assetId: z.string(),
      blobKey: z.string(),
      url: z.string(),
    }),
    async handler(ctx, args) {
      if (!uploadMimeAllowed(args.kind, args.mimeType)) {
        throw new Error(`不支持的文件类型：${args.mimeType}`);
      }
      const ext = uploadExtFor(args.kind, args.mimeType);
      const blobKey = `uploads/${crypto.randomUUID()}.${ext}`;
      const bytes = Buffer.from(args.dataBase64, "base64");
      await ctx.blobs.put(blobKey, bytes, { contentType: args.mimeType });
      const db = ctx.db<typeof schema>();
      const assetId = crypto.randomUUID();
      await db.insert(schema.assets).values({
        id: assetId,
        projectId: args.projectId,
        kind: args.kind === "audio" ? "audio" : "upload",
        blobKey,
        prompt: args.prompt,
      });
      const url = await ctx.blobs.getUrl(blobKey);
      ctx.invalidateQueries();
      return { assetId, blobKey, url };
    },
  }),

  storeUploadChunk: defineAction({
    description:
      "Stores one chunk (≤ ~880 KB of bytes) of a large browser upload as a scratch file in the generated-media directory. Large uploads (a scored video, a long extracted track, a big photo) cannot ride in a single action request — the transport drops multi-megabyte bodies — so the client sends the file in slices and finishChunkedUpload assembles them into a normal asset.",
    request: z.object({
      dataBase64: z.string().min(1).max(1_200_000),
      ext: z.string().min(1).max(8),
    }),
    response: z.object({ path: z.string() }),
    privileged: [Privileged.writeMediaFile],
    async handler(ctx, args) {
      const written = await ctx.executePrivileged(Privileged.writeMediaFile, {
        dataBase64: args.dataBase64,
        ext: args.ext,
      });
      return { path: written.path };
    },
  }),

  finishChunkedUpload: defineAction({
    description:
      "Assembles the scratch chunk files written by storeUploadChunk (in order) into one stored asset, exactly as uploadAsset would have stored the whole file, then removes the scratch files.",
    request: z.object({
      projectId: z.string().min(1).nullable(),
      kind: z.enum(["image", "video", "audio"]),
      mimeType: z.string().min(1).max(80),
      prompt: z.string().max(500).default(""),
      chunkPaths: z.array(z.string().min(1).max(600)).min(1).max(240),
    }),
    response: z.object({
      assetId: z.string(),
      blobKey: z.string(),
      url: z.string(),
    }),
    privileged: [Privileged.readMediaFileChunk, Privileged.removeMediaFile],
    async handler(ctx, args) {
      if (!uploadMimeAllowed(args.kind, args.mimeType)) {
        throw new Error(`不支持的文件类型：${args.mimeType}`);
      }
      const parts: Buffer[] = [];
      let total = 0;
      for (const path of args.chunkPaths) {
        let received = 0;
        for (let i = 0; i < 8; i++) {
          const part = await ctx.executePrivileged(
            Privileged.readMediaFileChunk,
            { path, offset: received, length: 4_000_000 },
          );
          if (part.dataBase64) {
            const buf = Buffer.from(part.dataBase64, "base64");
            parts.push(buf);
            received += buf.length;
            total += buf.length;
            if (total > 70_000_000) {
              throw new Error("文件过大，无法存入素材库");
            }
          }
          if (part.eof) break;
          if (!part.dataBase64 && !part.eof) {
            throw new Error("读取上传分片失败，请重试");
          }
        }
      }
      const bytes = Buffer.concat(parts);
      if (bytes.length === 0 || bytes.length !== total) {
        throw new Error("上传不完整，请重试");
      }
      const ext = uploadExtFor(args.kind, args.mimeType);
      const blobKey = `uploads/${crypto.randomUUID()}.${ext}`;
      await ctx.blobs.put(blobKey, bytes, { contentType: args.mimeType });
      const db = ctx.db<typeof schema>();
      const assetId = crypto.randomUUID();
      await db.insert(schema.assets).values({
        id: assetId,
        projectId: args.projectId,
        kind: args.kind === "audio" ? "audio" : "upload",
        blobKey,
        prompt: args.prompt,
      });
      // Scratch chunks are single-use; remove them whatever happens next.
      for (const path of args.chunkPaths) {
        await ctx
          .executePrivileged(Privileged.removeMediaFile, { path })
          .catch(() => undefined);
      }
      const url = await ctx.blobs.getUrl(blobKey);
      ctx.invalidateQueries();
      return { assetId, blobKey, url };
    },
  }),

  assemblePanVideo: defineAction({
    description:
      "Assembles the Ken Burns pan frames the browser rendered synchronously and uploaded as a length-prefixed frame container through the chunked-upload scratch files (storeUploadChunk) into a real MP4 (host ffmpeg via the privileged assemblePanVideoFromChunks contract), storing it as a video asset. The browser renders frames with plain draw + toDataURL — no timers, compositor or in-browser encoder — because embedded/throttled renderers starve all three and the MediaRecorder path kept producing empty blobs there; the frames are the keyframe's own pixels, so the finished clip cannot drift from the source image.",
    request: z.object({
      projectId: z.string().min(1),
      chunkPaths: z.array(z.string().min(1).max(600)).min(1).max(40),
      fps: z.number().int().min(4).max(15).default(12),
    }),
    response: z.object({
      assetId: z.string(),
      blobKey: z.string(),
      url: z.string(),
      bytes: z.number().int().min(0),
    }),
    privileged: [Privileged.assemblePanVideoFromChunks, Privileged.removeMediaFile],
    async handler(ctx, args) {
      const assembled = await ctx.executePrivileged(
        Privileged.assemblePanVideoFromChunks,
        {
          chunkPaths: args.chunkPaths,
          fps: args.fps,
          nameSuffix: `pan-${crypto.randomUUID()}`,
        },
      );
      // Scratch chunks are single-use; remove them whatever happens next.
      for (const path of args.chunkPaths) {
        await ctx
          .executePrivileged(Privileged.removeMediaFile, { path })
          .catch(() => undefined);
      }
      const bytes = Buffer.from(assembled.dataBase64, "base64");
      if (bytes.length === 0) {
        throw new Error("逐帧组装视频失败：产出为空");
      }
      const blobKey = `gen/${crypto.randomUUID()}.mp4`;
      await ctx.blobs.put(blobKey, bytes, { contentType: "video/mp4" });
      const db = ctx.db<typeof schema>();
      const assetId = crypto.randomUUID();
      await db.insert(schema.assets).values({
        id: assetId,
        projectId: args.projectId,
        kind: "upload",
        blobKey,
        prompt: "推镜出片（逐帧组装）",
      });
      const url = await ctx.blobs.getUrl(blobKey);
      ctx.invalidateQueries();
      return { assetId, blobKey, url, bytes: bytes.length };
    },
  }),

  checkPanSheet: defineAction({
    description:
      "Step 1 of preparing a Ken Burns pan source (v37 — replaces the single preparePanSource call): decides whether the image a pan was requested on is a multi-panel character card / sheet. Panning may only ever move over a single scene keyframe, NEVER over a whole card. The gate stays fail-closed with TWO independent cheap vision checks (a yes/no question and a panel count, run in parallel): either one calling it a sheet makes it a sheet, a 'single image' verdict requires at least one conclusive 'not a sheet' and no 'sheet' from either, and if neither check can reach a verdict the action REFUSES rather than passing the image through on a guess. Verdicts are cached per blobKey (pan_source_cache), so repeat clicks skip the vision calls entirely. This step is deliberately its own action: v36 chained the gate AND the full ~70s sheet analysis into one synchronous preparePanSource invocation, which outlasted the client transport's confirmation window on the user's real canvas — the click died with the generic 'could not confirm the result' error and no crop overlay ever appeared, while the sandbox action channel (which waits minutes) made the same code look fixed. Now no pan action invocation carries more than one heavy vision call.",
    request: z.object({
      blobKey: z.string().min(1).max(500),
    }),
    response: z.object({
      isSheet: z.boolean(),
    }),
    privileged: [Privileged.readBlobImage],
    async handler(ctx, args) {
      const cached = await readPanCache(ctx, args.blobKey);
      if (cached && cached.isSheet !== null) {
        return { isSheet: cached.isSheet };
      }
      const img = await imageFromBlobKey(ctx, args.blobKey);
      const [gate, count] = await Promise.all([
        checkIsSheetForPan(ctx, img),
        countPanelsForPan(ctx, img),
      ]);
      const sheetVerdict =
        (gate.ok && gate.isSheet) || (count.ok && count.panels >= 2);
      const singleVerdict =
        (gate.ok && !gate.isSheet) || (count.ok && count.panels === 1);
      if (!sheetVerdict && !singleVerdict) {
        throw new Error(
          "没能确认这张图是不是多格角色卡，推镜已拦下：确认不了的图绝不整张推镜——整卡推镜扫过的全是格子、标题和文字。请稍后重试。",
        );
      }
      const isSheet = sheetVerdict;
      await writePanCache(ctx, args.blobKey, { isSheet });
      return { isSheet };
    },
  }),

  cropPanPortrait: defineAction({
    description:
      "Step 2 of preparing a Ken Burns pan source (v37): for an image checkPanSheet has confirmed is a multi-panel character card, locates the card's featured-portrait cell with ONE dedicated vision call (locatePanPortrait — isSheet + portrait box only, not the full 9-field sheet analysis) and crops that cell BY POSITION on the host (real pixels, HD-enlarged, portrait-locked), storing the crop as its own asset; that crop is what gets panned, never the whole card. Returns outcome=cropped with the crop, outcome=inconclusive when the locator call itself failed (the client retries this action once — a fresh transport window — rather than stacking retries inside one invocation), outcome=not-sheet when the locator contradicts the gate (fail-closed: the pan is refused, never resolved by passing the whole image through), and outcome=no-portrait when the card has no locatable portrait cell (the client shows the generate-a-keyframe-first guidance). The located box and the crop are cached per blobKey, so a repeat click on the same card returns the stored crop instantly instead of re-locating and re-cropping.",
    request: z.object({
      projectId: z.string().min(1),
      blobKey: z.string().min(1).max(500),
    }),
    response: z.object({
      outcome: z.enum(["cropped", "inconclusive", "not-sheet", "no-portrait"]),
      blobKey: z.string().nullable(),
      url: z.string().nullable(),
      sourceNote: z.string(),
    }),
    privileged: [
      Privileged.readBlobImage,
      Privileged.cropBlobImage,
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
    ],
    async handler(ctx, args) {
      const cached = await readPanCache(ctx, args.blobKey);
      if (cached?.cropBlobKey) {
        const head = await ctx.blobs.head(cached.cropBlobKey).catch(() => null);
        if (head) {
          return {
            outcome: "cropped" as const,
            blobKey: cached.cropBlobKey,
            url: await ctx.blobs.getUrl(cached.cropBlobKey),
            sourceNote:
              "已拦截整卡推镜：画面是这张角色卡的特写肖像格裁片（原图裁切），推镜只在这张肖像上移动，不会扫到卡上的格子、标题和文字",
          };
        }
        // The stored crop asset was deleted; fall through and re-crop.
      }
      const img = await imageFromBlobKey(ctx, args.blobKey);
      const located = await locatePanPortrait(ctx, img);
      if (!located.conclusive) {
        return {
          outcome: "inconclusive" as const,
          blobKey: null,
          url: null,
          sourceNote:
            "没能定位这张卡的特写肖像格（视觉定位没拿到结论），推镜已拦下：确认不了绝不整张推镜。请稍后重试。",
        };
      }
      if (!located.isSheet) {
        return {
          outcome: "not-sheet" as const,
          blobKey: null,
          url: null,
          sourceNote:
            "两道检查结论不一致（一道说是多格角色卡、一道说是单张图），推镜已拦下：结论对不上时绝不整张推镜。请稍后重试；若仍不一致，先用这张图生成一张场景关键帧，再对关键帧推镜。",
        };
      }
      await writePanCache(ctx, args.blobKey, {
        isSheet: true,
        portraitBox: located.portraitBox,
      });
      if (!located.portraitBox) {
        return {
          outcome: "no-portrait" as const,
          blobKey: null,
          url: null,
          sourceNote:
            "这张是多格角色卡，不能直接推整张卡——镜头扫过的是格子、标题和文字，不是一段戏。这张卡上没定位到特写肖像格，没法自动裁肖像格推镜；请先用这张卡生成一张场景关键帧（漫剧管线出关键帧，或把卡连到图片节点生成一张图），再对那张关键帧点推镜出片。",
        };
      }
      const token = crypto.randomUUID();
      const cropped = await ctx.executePrivileged(Privileged.cropBlobImage, {
        blobKey: args.blobKey,
        box: located.portraitBox,
        outName: `job-${token}-portrait`,
        minEdge: PORTRAIT_CROP_MIN_EDGE,
        forceAspect: "portrait",
      });
      // Ingest the crop file into blob storage as its own asset so the
      // browser can load it like any other canvas image.
      const chunks: Buffer[] = [];
      let received = 0;
      for (let i = 0; i < 12; i++) {
        const part = await ctx.executePrivileged(
          Privileged.readMediaFileChunk,
          { path: cropped.path, offset: received, length: 4_000_000 },
        );
        if (part.dataBase64) {
          const buf = Buffer.from(part.dataBase64, "base64");
          chunks.push(buf);
          received += buf.length;
        }
        if (part.eof) break;
        if (!part.dataBase64 && !part.eof) throw new Error("读取肖像格裁片失败");
      }
      const bytes = Buffer.concat(chunks);
      if (bytes.length === 0) throw new Error("肖像格裁片为空，请重试");
      const ext = cropped.path.toLowerCase().endsWith(".png") ? "png" : "jpg";
      const blobKey = `pan-source/${token}.${ext}`;
      await ctx.blobs.put(blobKey, bytes, {
        contentType: ext === "png" ? "image/png" : "image/jpeg",
      });
      const db = ctx.db<typeof schema>();
      await db.insert(schema.assets).values({
        id: crypto.randomUUID(),
        projectId: args.projectId,
        kind: "image",
        blobKey,
        prompt: "推镜源图 · 角色卡特写肖像格裁片（原图裁切，非整卡）",
      });
      await ctx
        .executePrivileged(Privileged.removeMediaFile, { path: cropped.path })
        .catch(() => undefined);
      await writePanCache(ctx, args.blobKey, { cropBlobKey: blobKey });
      ctx.invalidateQueries();
      return {
        outcome: "cropped" as const,
        blobKey,
        url: await ctx.blobs.getUrl(blobKey),
        sourceNote:
          "已拦截整卡推镜：画面是这张角色卡的特写肖像格裁片（原图裁切），推镜只在这张肖像上移动，不会扫到卡上的格子、标题和文字",
      };
    },
  }),

  listAssets: defineAction({
    description: "Lists generated and uploaded assets, newest first.",
    request: z.object({
      projectId: z.string().min(1).nullable().default(null),
      limit: z.number().int().positive().max(200).default(100),
    }),
    response: z.object({ assets: z.array(assetShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = args.projectId
        ? await db
            .select()
            .from(schema.assets)
            .where(eq(schema.assets.projectId, args.projectId))
            .orderBy(desc(schema.assets.createdAt))
            .limit(args.limit)
        : await db
            .select()
            .from(schema.assets)
            .orderBy(desc(schema.assets.createdAt))
            .limit(args.limit);
      const assets: z.infer<typeof assetShape>[] = [];
      for (const r of rows) {
        assets.push({
          id: r.id,
          projectId: r.projectId,
          kind: r.kind,
          blobKey: r.blobKey,
          url: await ctx.blobs.getUrl(r.blobKey),
          prompt: r.prompt,
          createdAt: r.createdAt.toISOString(),
        });
      }
      return { assets };
    },
  }),

  deleteAsset: defineAction({
    description: "Deletes one asset and its stored media bytes.",
    request: z.object({ id: z.string().min(1) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.assets)
        .where(eq(schema.assets.id, args.id))
        .limit(1);
      const row = rows[0];
      if (row) {
        await ctx.blobs.delete(row.blobKey).catch(() => undefined);
        await db.delete(schema.assets).where(eq(schema.assets.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  startGenerationJob: defineAction({
    description:
      "Starts an async Muse generation job (video generation or reference-image editing) executed by a spawned agent task. Video jobs resolve the reference image server-side (blobKey preferred), match the project's character templates, and carry explicit dialogue / language / voice-mode instructions. Character consistency is carried by the generated character card as the character template (v26 — the text character bible was deleted at the user's direction after it failed to hold faces and outfits), and video face-locking is structural (v29): the task's image list LEADS with dedicated face references — the card's featured-portrait cell cropped by position on the host and enlarged to HD (real pixels, never re-drawn), plus the head 3/4-angle and side-angle crops when the card has them, plus matched templates' face crops — so the video model gets the face as its own dedicated input instead of having to find it inside a first frame. That same portrait crop doubles as the first frame / explicit image-to-video anchor — the task must start the video FROM that frame, not treat it as a loose character reference — and it is listed exactly ONCE with both roles stated in its single entry: the downstream media tool rejects any task whose image list contains the same file path twice (duplicate input file path), which is how an earlier two-entry version of this list got video jobs refused outright. A final path-dedupe pass over the assembled list guarantees no file is ever listed twice. The full-body front cell and the costume FABRIC cell travel as further image inputs so build, outfit and footwear are locked by pixels too (v31: the costume crop is ONLY the single fabric-swatch cell inside the costume-details area, enlarged to HD — never the whole four-cell details strip with its text labels, from which the model could not read the exact hues; and the featured-portrait crop is located TIGHT — face and hair only, the cell's handwritten slogan text and white border/frame excluded, so neither interferes with the face reference). The task text orders the executing agent to append a verbatim face-lock instruction to the video prompt itself (keep exactly the reference face, do not change the features or makeup, no drift on head turns), and — v31 — a verbatim costume-colour lock carrying the card's actual costume colours as read off the card by the sheet analysis (e.g. deep crimson + deep navy, dark and muted, do not brighten into the classic palette): the video prompt previously named only the character, so the video model defaulted to the bright classic red/blue it knows best. Characters matched by name in the prompt (or whose card is the wired reference) likewise contribute their card — whole card plus the same positional crops — as template image inputs. No description text is locked into the task, and no frame is blocked by any verification: there is no bible and no gate anymore. The reference image's itemized appearance (face / hair / build / top / bottom / footwear) is recorded in the job's specJson audit record only — it is deliberately NOT written into the task prompt text (the downstream video tool rejected jobs whose task text spelled out the appearance, e.g. sheerness/skin wording, while the same image passed when sent without that text; consistency is carried by the image inputs themselves). Everything assembled is recorded in the job's specJson audit record, and the task must report back in its completion note which images it actually passed to the video tool. The whole card is never used as a first frame; when no portrait cell can be cropped the job runs without the card and reports needsPortraitPick so the user can pick the cell on the node. First-frame orientation lock (v32): the v31 tightening located the portrait box around face and hair only, and on the user's card that box came out LANDSCAPE (1129×1024, against the original whole-cell crop's portrait 1024×1389) — a portrait video's model discarded the mismatched first frame outright, opened on an invented wide shot, and improvised the face from frame one. The tightened crop is therefore orientation-locked on the host (cropBlobImage forceAspect): the portrait crop is deterministically adjusted to stay PORTRAIT (height > width, target ≈1.25×) — it may only shed the cell's handwritten text and white border, never its direction — and after cropping, the first frame's aspect is validated against the video's orientation (portrait video ↔ portrait first frame, landscape video ↔ landscape first frame); on mismatch the job re-crops from a deterministically corrected box in the video's direction before anything is spawned. The validated first-frame size and orientation land in specJson and in the node's cropsUsed note. Makeup lock (v33): the face lock only ever said 'do not change the makeup' without stating what the makeup IS, so the video model followed its own heavier prior (thicker eyeliner, deeper lips) against the card's light makeup — the sheet analysis now also reads the card's actual makeup (overall lightness, brows, eyeliner, blush, lip colour and finish, base) and the task appends a verbatim makeup lock carrying it to the very end of the video prompt (after the costume-colour lock), banning thickened eyeliner, deepened lip colour and heavier makeup by name, with a face-reference fallback when no makeup could be read; the read makeup (wired + per-template) is recorded in specJson. The tightened portrait crop also sheds the cell's printed title for good (v33): the locator wording now requires the box's top edge to sit below the title line with a gap (no letter stroke inside the box, even at the cost of the hair tips), and auto-located portrait boxes get a deterministic 6% top trim on the server (insetPortraitBoxTop) — user-picked boxes are used exactly as picked, and the v32 orientation lock and the v31 costume-colour lock are untouched. Segmented generation (v34): the client may pass durationSec (the per-segment target length, 2–3s); when present it is recorded in specJson and stated in the task text as its own must-execute duration line next to the orientation line, so the executing agent passes that length to the video tool instead of the number only appearing inside the prompt wording. Safety-refusal retry (v39): the downstream video check is a borderline probabilistic judgement — job-record audit showed the exact prompt + card assembly refused once had succeeded repeatedly the same morning, and the byte-identical input passed twice on re-run — but the video channel errored the job on a single refusal (the image channels have retried server-side since v22; video never got the equivalent). Video jobs therefore store their exact task message in specJson.videoRetry at spawn time, and failGeneration re-spawns the identical input up to 2 times before surfacing the error (which then states how many retries were used). Face-features lock (v40): the face lock only ever banned changing the face in general terms — it never stated what the face looks like — while the makeup lock works precisely because it states the makeup item by item; the sheet analysis now also reads the card's actual facial features off the featured-portrait cell (face shape, eye shape and size, brow shape, nose, lip shape and thickness, chin, skin — features only, no makeup wording; an item that cannot be seen is omitted, never invented, and an unreadable face yields an empty read) and the task appends a verbatim face-features lock carrying them to the video prompt in the order face lock → face-features lock → costume-colour lock → makeup lock, with a face-reference fallback (no invented features) when nothing could be read; the read features (wired + per-template) are recorded in specJson. The face reference images are unchanged and re-verified: the featured-portrait crop stays HD and tight on the face (portrait 1024×1285-class crop, 6% top trim shedding the cell title) and the portrait + head 3/4 + head side crops all lead the task's image list, counted in specJson.faceRefCount. Face-lighting lock (v44): the sheet analysis also reads the light on the card's face (source direction, brightness distribution, colour temperature) and the task appends a verbatim face-lighting lock carrying it at the very end of the video prompt, after the makeup lock (lock order: face → face features → costume colours → makeup → face lighting) — previously no lock mentioned light at all, so the video model re-lit the face by its own prior (warm directional sunlight, hard half-shadow, warm skin cast) against the card's bright, even, neutral studio light, and no gate compared the face's light either; the read lighting (wired + per-template) is recorded in specJson. Server-side keyframe face gate (v46): a video job carrying a character template whose wired reference is not the card itself — a segment keyframe claiming that character — is face-checked against the card (the checkSegmentFace 10-item rubric via judgeKeyframeFace) BEFORE any job is created; a failing or faceless keyframe throws and writes its itemized verdict onto the video node, so an unverified keyframe can no longer be fed to video by any caller (the client-side segmented gate alone had let measured 60/62-point keyframes through to video on the user's real canvas). v48 re-scope (user correction: the face swap happens in the VIDEO, not in the keyframe still): the keyframe's face is no longer a release condition — the finished clip is face-swapped frame by frame (faceSwapVideo) and the release gate is the post-swap check of the swapped clip — so this check now only RECORDS its itemized verdict on the video node, EXCEPT the failures a video swap cannot fix, which still throw before any job is created: a deformed face （脸部变形 — the swap pastes onto the frame's own landmarks, a warped head stays warped) and a faceless keyframe (nothing to anchor, nothing to swap). Costume colour and the remaining items keep their scores in the recorded verdict. 502 degraded retry (v50): the v39 identical-input retry conflated two different failures — job 示例任务C (the user's non-segmented robbery/示例角色 job) failed with an upstream 502 / no output, its error text even said so （非安全检查拒绝）, yet it matched the broad refusal pattern and was re-sent byte-identical (all 6 images + five long lock paragraphs), the exact heavy payload that is the prime suspect for the 502s (the same prompt + the same single card image generated fine three times through a light direct call the same evening). Video jobs now store a DEGRADED twin of the task message in specJson.videoRetry.degradedMessage, assembled alongside the full message: only image #1 (the dedicated face reference / first-frame anchor) plus the whole-card image, and the five lock paragraphs collapsed into the single shortest face-lock sentence (face, features and makeup follow the face reference; no face change, no makeup change), everything else unchanged. failGeneration classifies the failure first (isVideoUpstreamError): 502 / upstream-unavailable / no-output failures spawn the degraded retry (spawnVideoDegradedRetry) and never the identical one; genuine safety refusals keep the v39 identical-input retry, which after a degradation re-sends the degraded input rather than restoring the heavy one. Both shapes share the 2-retry cap. The degradation is recorded three ways so it cannot be mistaken for a full-input run: immediately onto the node's statusNote when the degraded retry spawns, at the head of the job note in completeGeneration (which the client copies into the node), and in failGeneration's final error wording. Segmented jobs use this same channel and are unaffected unless they themselves hit a 502 — their full assembly is unchanged. Duration at the source (v64, user correction: the problem was never the 2/2.5/3 options — it was that the downstream generation produced ~10s): the video tool has no duration parameter, and the old task line ordering the agent to 'set the duration parameter' was unexecutable, so the requested length never reached the video model at all and the host trimmer silently shipped the head of a 10s performance as a '2s segment'. The task now appends a verbatim duration clause to the END of the downstream video prompt itself (after all five locks, in both the full and the degraded message): the clip is X seconds total, this beat's action must start and complete inside X seconds at X-second pacing, no slow motion, no stretching, do not generate a longer video expecting a trim. The executing agent must also report the finished file's actual duration in its completion note (or state it could not confirm it). completeGeneration's probe + trim remains only as a disclosed safety net whose note now says the downstream did not deliver at the target length whenever it fires.",
    request: z.object({
      projectId: z.string().min(1),
      nodeId: z.string().min(1),
      kind: z.enum(["video", "image-edit"]),
      prompt: z.string().trim().min(1).max(2000),
      referenceJpegBase64: z.string().max(6_000_000).optional(),
      referenceBlobKey: z.string().min(1).max(500).optional(),
      // Video voice controls (ignored for image-edit).
      dialogue: z.string().trim().max(500).optional(),
      voiceLang: z.enum(["mandarin", "cantonese", "english"]).optional(),
      voiceMode: z.enum(["voice", "mute", "subtitle"]).optional(),
      // The portrait cell the user picked on the reference card, as
      // fractions (0..1) of the reference image. Wins over auto-location.
      portraitBox: z
        .object({
          x: z.number().min(0).max(1),
          y: z.number().min(0).max(1),
          w: z.number().min(0.03).max(1),
          h: z.number().min(0.03).max(1),
        })
        .optional(),
      // The video's target orientation, from the video node's 画幅
      // setting (v32). The featured-portrait crop doubles as the
      // video's first frame, and its direction is locked to this:
      // portrait video → portrait first frame, landscape video →
      // landscape first frame (re-cropped that way on mismatch). When
      // unset or "square", the first frame is locked portrait — the
      // tightened portrait crop must never come out landscape.
      orientation: z.enum(["square", "landscape", "portrait"]).optional(),
      // Target clip length in seconds (video only). Segmented
      // generation passes its per-segment length here (one of
      // 2 / 2.5 / 3). v64: the downstream video tool has no duration
      // parameter, so this value reaches the model as a verbatim
      // pacing clause appended to the very end of the video prompt
      // itself (see DURATION_CLAUSE_TEXT below) — the beat must
      // start and complete inside this many seconds. It is ALSO
      // probed server-side at completion: completeGeneration trims
      // residual overrun on the host and discloses it in the note,
      // but that trim is only a safety net now, not the mechanism.
      durationSec: z.number().min(1).max(30).optional(),
      // Segmented generation (v35): the segment's video is generated
      // from its KEYFRAME, so neither template-matching signal survives
      // on its own — the wired reference is the keyframe (not the
      // card), and the prompt may not contain the character's name
      // (the identity was found via the card wired into the SOURCE
      // node). The client therefore names the segment's character
      // explicitly here, and the server force-matches that template:
      // the segment then carries the FULL set — keyframe as first
      // frame PLUS the card's portrait / head-3/4 / head-side face
      // crops, the fabric-swatch crop, and the verbatim face /
      // costume-colour / makeup locks — exactly like a normal video
      // whose reference IS the card. Without this, segment 1 shipped
      // with only the keyframe and the face lock, the costume colours
      // fell back to bright classic red/blue, and the face drifted.
      templateIdentityId: z.string().min(1).max(200).optional(),
      // Same forcing for a card that is not registered in the template
      // library at all: the card's blobKey, materialized as template
      // material (crops + colour/makeup locks) alongside the keyframe.
      templateBlobKey: z.string().min(1).max(500).optional(),
    }),
    response: z.object({
      jobId: z.string(),
      status: z.string(),
      usedReference: z.boolean(),
      // Names of the characters whose card template this job carries.
      templateNames: z.array(z.string()),
      sheetDetected: z.boolean(),
      cropApplied: z.boolean(),
      needsPortraitPick: z.boolean(),
      // Labels of the card cells actually cropped and passed to the video
      // task (特写肖像格 / 全身正面格 / 服装面料格).
      cropsUsed: z.array(z.string()),
      // How many template images (whole cards + positional crops) were
      // attached as real image inputs for matched characters.
      templateImages: z.number().int().min(0),
      // How many dedicated face references (HD portrait crops + head
      // multi-angle crops) lead the task's image list, face-locked.
      faceRefs: z.number().int().min(0),
      // The project's template library has no entries at all, so
      // character consistency can only come from the wired reference.
      templateLibraryEmpty: z.boolean(),
    }),
    privileged: [
      Privileged.writeMediaFile,
      Privileged.readBlobImage,
      Privileged.cropBlobImage,
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
    ],
    async handler(ctx, args) {
      if (args.kind === "image-edit" && !args.referenceJpegBase64 && !args.referenceBlobKey) {
        throw new Error("改图需要先有一张原图");
      }
      const db = ctx.db<typeof schema>();
      const jobId = crypto.randomUUID();

      // Resolve the reference image: blobKey first (server reads the bytes
      // itself), base64 as the legacy fallback.
      let refImage: InferenceImage | null = null;
      if (args.referenceBlobKey) {
        refImage = await imageFromBlobKey(ctx, args.referenceBlobKey).catch(
          () => null,
        );
        if (!refImage && args.kind === "image-edit") {
          throw new Error("读取原图失败，请重试");
        }
      } else if (args.referenceJpegBase64) {
        refImage = {
          dataBase64: args.referenceJpegBase64,
          mimeType: "image/jpeg",
        };
      }

      let refPath: string | null = null;
      if (refImage) {
        const written = await ctx.executePrivileged(
          Privileged.writeMediaFile,
          {
            dataBase64: refImage.dataBase64,
            ext: refImage.mimeType === "image/png" ? "png" : "jpg",
          },
        );
        refPath = written.path;
      }
      let usedReference = refPath !== null;

      // Character templates (v26): the template library replaced the
      // bible. A video job matches character templates by card blobKey
      // (the wired reference IS the character's card) or by the
      // character's name appearing in the prompt. A matched character
      // contributes its CARD as the character template — images only,
      // no description text exists to lock anymore.
      const templateNames: string[] = [];
      let matchedTemplates: IdentityLite[] = [];
      let templateLibraryEmpty = false;
      if (args.kind === "video") {
        const identities = await loadIdentities(ctx, args.projectId);
        templateLibraryEmpty = identities.length === 0;
        matchedTemplates = identities.filter(
          (i) =>
            i.kind === "character" &&
            ((args.referenceBlobKey !== undefined &&
              i.refBlobKey !== null &&
              i.refBlobKey === args.referenceBlobKey) ||
              args.prompt.includes(i.name)),
        );
        // v35 forced match: the client explicitly named this segment's
        // character (see templateIdentityId on the request). It joins
        // the matched set even when neither the reference blobKey nor
        // the prompt text would have matched it.
        if (args.templateIdentityId) {
          const forced = identities.find(
            (i) => i.id === args.templateIdentityId && i.kind === "character",
          );
          if (forced && !matchedTemplates.some((i) => i.id === forced.id)) {
            matchedTemplates = [...matchedTemplates, forced];
          }
        }
        // v35 unregistered card: a card blobKey handed in explicitly
        // (segmented flow whose keyframes were drawn from a wired card
        // that was never registered) is materialized as template
        // material under a generic name.
        if (
          args.templateBlobKey &&
          args.templateBlobKey !== args.referenceBlobKey &&
          !matchedTemplates.some((i) => i.refBlobKey === args.templateBlobKey)
        ) {
          matchedTemplates = [
            ...matchedTemplates,
            {
              id: "segment-card",
              kind: "character" as const,
              name: "角色卡",
              refBlobKey: args.templateBlobKey,
              anchors: [],
            },
          ];
        }
        for (const i of matchedTemplates) templateNames.push(i.name);
      }

      // ---- Server-side keyframe check (v46 gate, v48 re-scoped) ----
      // The segmented flow's client-side gate existed since v42, yet
      // on the user's real canvas the segment-1 / segment-2 keyframes
      // measured face 60 / 62 (user's own checkSegmentFace re-check,
      // against the ≥78 line) and BOTH had still been fed to video —
      // a client-side gate is only a promise, so in v46 the check
      // moved HERE, into the one choke point every video job passes
      // through, and a failing keyframe refused the job outright.
      // v48 (user correction: 换脸是在视频换，帧图不换 — the face is
      // swapped in the VIDEO, not in the keyframe still): the finished
      // clip's face is replaced frame by frame by the Deep Live Cam
      // video swap and the SWAPPED clip is what the release gate
      // judges (checkSegmentFace video mode on the swapped frames), so
      // the keyframe's FACE is no longer a release condition — it is
      // still judged with the same 10-item rubric (judgeKeyframeFace)
      // and the verdict is RECORDED on the video node, but a low face
      // score / drifted face traits / drifted makeup no longer refuse
      // the job: the video face gets replaced anyway. What still
      // refuses the job is the keyframe's NON-face failure the swap
      // cannot fix: a DEFORMED face （脸部变形 — the swap pastes the
      // card's face onto the frame's own landmarks, so a warped head
      // shape stays warped). A deformation-drifted (or unverifiable —
      // no face to anchor or swap) keyframe throws before any job row
      // or task exists, with the itemized verdict written onto the
      // video node first. Costume colour and the other items keep
      // their scores in the recorded verdict. Exempt: image-edit
      // jobs, jobs with no template, and jobs whose reference IS the
      // card itself (the card path anchors on the card's own portrait
      // crop, there is no separate keyframe to verify).
      if (args.kind === "video" && args.referenceBlobKey) {
        const gateTpl = matchedTemplates.find(
          (i) => i.refBlobKey && i.refBlobKey !== args.referenceBlobKey,
        );
        if (gateTpl?.refBlobKey) {
          let gateFaceRef: InferenceImage | null = null;
          let gateRefKind: "crop" | "card" = "card";
          const cache = await readPanCache(ctx, gateTpl.refBlobKey).catch(
            () => null,
          );
          if (cache?.cropBlobKey) {
            gateFaceRef = await imageFromBlobKey(ctx, cache.cropBlobKey).catch(
              () => null,
            );
            if (gateFaceRef) gateRefKind = "crop";
          }
          if (!gateFaceRef) {
            gateFaceRef = await imageFromBlobKey(ctx, gateTpl.refBlobKey).catch(
              () => null,
            );
          }
          if (gateFaceRef) {
            const verdict = await judgeKeyframeFace(
              ctx,
              gateFaceRef,
              gateRefKind,
              args.referenceBlobKey,
            );
            const deformationDrifted = verdict.items.some(
              (it) => it.key === "deformation" && !it.match,
            );
            const { report, note } = faceGateReportAndNote(
              verdict,
              gateRefKind,
            );
            if (verdict.unverifiable || deformationDrifted) {
              const detail = verdict.unverifiable
                ? "画面里看不到主角的脸（没有脸可锚定、视频里也没有脸可换）"
                : `脸部变形：${verdict.items.find((it) => it.key === "deformation")?.note ?? verdict.summary}（换脸是把卡上的脸贴到这一帧的地标位置上，头本身被拉长/压扁的变形换脸修不了）`;
              await writeVerdictToNode(
                ctx,
                args.projectId,
                args.nodeId,
                report,
                `⚠ 本段视频未生成：首帧关键帧${verdict.unverifiable ? "看不到主角的脸" : "脸部变形"}（脸 ${verdict.faceScore} 分、妆 ${verdict.makeupScore ?? "—"} 分；${detail}），已停住，未喂视频。脸分本身已不再是放行条件（视频出片后逐帧换脸、换脸后验脸才是），但变形/无脸换脸也修不了——先重生这一段的关键帧再生成视频`,
              );
              throw new Error(
                `首帧关键帧${verdict.unverifiable ? "看不到主角的脸" : "脸部变形"}（脸 ${verdict.faceScore} 分、妆 ${verdict.makeupScore ?? "—"} 分；${detail}），已停住，未喂视频：脸分本身不再拦（视频会逐帧换脸），但变形与无脸是换脸修不了的，请先重生这一段的关键帧再生成视频`,
              );
            }
            // Face (and everything else) is record-only now: the
            // itemized verdict lands on the video node and the job
            // proceeds — the release gate is the post-swap check of
            // the finished clip.
            await writeVerdictToNode(
              ctx,
              args.projectId,
              args.nodeId,
              `${report}\n（v48：关键帧的脸只记录、不拦——视频出片后逐帧换脸，换脸后的抽帧验脸才是放行条件；本段仍被拦的只有脸部变形与看不到脸。）`,
              verdict.pass
                ? note
                : `首帧关键帧验脸已记录（脸 ${verdict.faceScore} 分、妆 ${verdict.makeupScore ?? "—"} 分，未过旧线但不再拦）：视频生成后会逐帧换脸，换脸后的抽帧验脸过线才采用——逐项结论在节点下方「抽帧核对报告」`,
            );
          }
        }
      }

      // Template images as REAL image inputs: each matched character's
      // card is materialized to disk; when the card is a multi-panel
      // sheet, its featured-portrait / full-body-front / costume cells
      // are cropped BY POSITION (real pixels) and travel as the
      // template set alongside the whole card. A card identical to the
      // wired reference is skipped — the wired-reference crop path
      // below already covers it.
      const templateImages: { name: string; path: string; role: string }[] =
        [];
      // Face references of matched templates, kept apart so the task's
      // image list can put them FIRST (dedicated face references),
      // ahead of the first frame and the body/costume material.
      const templateFaceImages: { name: string; path: string; role: string }[] =
        [];
      // Costume colours read off each matched template's card (v31),
      // written into the video prompt as the colour lock.
      const templateCostumeColors: { name: string; colors: string }[] = [];
      // Makeup read off each matched template's card (v33), written
      // into the video prompt as the makeup lock — same pattern.
      const templateMakeups: { name: string; makeup: string }[] = [];
      // Facial features read off each matched template's card (v40),
      // written into the video prompt as the face-features lock —
      // same pattern again.
      const templateFaceFeatures: { name: string; features: string }[] =
        [];
      // Face lighting read off each matched template's card (v44),
      // written into the video prompt as the face-lighting lock —
      // same pattern again.
      const templateFaceLightings: { name: string; lighting: string }[] =
        [];
      if (args.kind === "video") {
        const seenRefKeys = new Set<string>();
        for (const i of matchedTemplates) {
          const key = i.refBlobKey;
          if (!key || key === args.referenceBlobKey || seenRefKeys.has(key)) {
            continue;
          }
          seenRefKeys.add(key);
          const img = await imageFromBlobKey(ctx, key).catch(() => null);
          if (!img) continue;
          const written = await ctx
            .executePrivileged(Privileged.writeMediaFile, {
              dataBase64: img.dataBase64,
              ext: img.mimeType === "image/png" ? "png" : "jpg",
            })
            .catch(() => null);
          if (!written) continue;
          const tplAnalysis = await analyzeRefSheet(ctx, img);
          if (tplAnalysis.costumeColors) {
            templateCostumeColors.push({
              name: i.name,
              colors: tplAnalysis.costumeColors,
            });
          }
          if (tplAnalysis.makeup) {
            templateMakeups.push({
              name: i.name,
              makeup: tplAnalysis.makeup,
            });
          }
          if (tplAnalysis.faceFeatures) {
            templateFaceFeatures.push({
              name: i.name,
              features: tplAnalysis.faceFeatures,
            });
          }
          if (tplAnalysis.faceLighting) {
            templateFaceLightings.push({
              name: i.name,
              lighting: tplAnalysis.faceLighting,
            });
          }
          if (!tplAnalysis.isSheet) {
            templateImages.push({
              name: i.name,
              path: written.path,
              role: `人物模板——角色「${i.name}」的模板图：视频里这个角色的长相、妆容、发型、服装与身材以它为准`,
            });
            continue;
          }
          const cropTpl = async (
            box: SheetCellBox | null,
            suffix: "portrait" | "body" | "costume" | "head34" | "headside",
            role: string,
            face: boolean,
            minEdgeOverride?: number,
          ): Promise<boolean> => {
            if (!box) return false;
            try {
              const cropped = await ctx.executePrivileged(
                Privileged.cropBlobImage,
                {
                  blobKey: key,
                  box,
                  outName: `job-${jobId}-tpl-${suffix}`,
                  minEdge:
                    minEdgeOverride ??
                    (face ? PORTRAIT_CROP_MIN_EDGE : 0),
                  // v32: a template's featured-portrait crop is a
                  // dedicated face reference — it stays PORTRAIT
                  // (see the orientation lock on cropBlobImage).
                  ...(suffix === "portrait"
                    ? { forceAspect: "portrait" as const }
                    : {}),
                },
              );
              (face ? templateFaceImages : templateImages).push({
                name: i.name,
                path: cropped.path,
                role,
              });
              return true;
            } catch {
              return false;
            }
          };
          await cropTpl(
            tplAnalysis.portraitBox,
            "portrait",
            `专用脸部参考——角色「${i.name}」角色卡的特写肖像格高清放大裁片（真实像素）：视频里这个角色的脸型、五官与妆容（眉形、眼线眼影、腮红、唇色、底妆浓淡）全程以它为准，不许换脸、不许改五官、不许改妆`,
            true,
          );
          await cropTpl(
            tplAnalysis.head34Box,
            "head34",
            `脸部多角度参考（3/4 侧面）——角色「${i.name}」角色卡上 3/4 视角的头部裁片（真实像素）：人物转头到 3/4 角度时，脸以它为准，必须还是同一个人`,
            true,
          );
          await cropTpl(
            tplAnalysis.headSideBox,
            "headside",
            `脸部多角度参考（纯侧面）——角色「${i.name}」角色卡上纯侧面视角的头部裁片（真实像素）：人物转到侧脸时，脸以它为准，必须还是同一个人`,
            true,
          );
          await cropTpl(
            tplAnalysis.bodyBox,
            "body",
            `人物模板·全身——角色「${i.name}」角色卡的全身正面格原图（真实像素）：画面里出现全身或下半身时，身材、服装、下装、鞋以它为准`,
            false,
          );
          // v31: only the single fabric-swatch cell, enlarged, as
          // the costume COLOUR reference — never the whole details
          // strip.
          await cropTpl(
            tplAnalysis.costumeFabricBox,
            "costume",
            `人物模板·服装面料（服装颜色参考）——角色「${i.name}」角色卡的服装细节区里只裁「服装面料」那一格（面料纹理本身）并高清放大，没有拼版、没有文字（真实像素）：服装的主色、配色与明暗/饱和倾向以它为准，不要改成更鲜亮、更高饱和的配色`,
            false,
            FABRIC_CROP_MIN_EDGE,
          );
          templateImages.push({
            name: i.name,
            path: written.path,
            role: `人物模板·整卡——角色「${i.name}」的角色卡原图：核对这个角色的整体形象用（不要把整张卡当作视频画面或首帧）`,
          });
        }
      }

      // Reference analysis (video only): is the reference a multi-panel
      // character sheet, what exactly does the character look like (item
      // by item), and where exactly are the cells worth cropping? The
      // appearance items are derived from the actual image — never
      // invented — but since v12 they go ONLY into the specJson audit
      // record, never into the task prompt text: spelling the appearance
      // out in words (sheerness, visible skin, …) is the leading suspect
      // for the downstream video tool rejecting these jobs, while the
      // same images pass when the task carries no appearance text.
      // Consistency is carried by the image inputs themselves. The cell boxes
      // drive deterministic positional crops on the host (below): crops
      // are real pixels cut out of the card, never generative re-draws,
      // so the face, build and outfit in the video inputs are the card's
      // own. Five cells matter: the featured portrait (dedicated HD
      // face reference AND first frame), the head-only crops inside the
      // 3/4 and side views (face multi-angle references, so a head turn
      // cannot drift the face), the full-body front view (build / skirt
      // / footwear — the things a head-and-shoulders crop physically
      // cannot carry), and the costume-details strip (fabric, texture).
      type CellBox = { x: number; y: number; w: number; h: number };
      const cellBoxSchema = z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        w: z.number().min(0.03).max(1),
        h: z.number().min(0.03).max(1),
      });
      let sheetDetected = false;
      // v12: no appearance-description text is assembled for the task
      // prompt at all (user-confirmed removal after repeated downstream
      // rejections). appearanceParts below is audit-only (specJson).
      const appearanceParts: string[] = [];
      let autoPortraitBox: CellBox | null = null;
      let autoBodyBox: CellBox | null = null;
      let autoCostumeBox: CellBox | null = null;
      let autoCostumeFabricBox: CellBox | null = null;
      let wiredCostumeColors = "";
      let wiredMakeup = "";
      let wiredFaceFeatures = "";
      let wiredFaceLighting = "";
      let autoHead34Box: CellBox | null = null;
      let autoHeadSideBox: CellBox | null = null;
      if (args.kind === "video" && refImage) {
        try {
          const analysis = await ctx.inference.complete(
            "仔细看这张图，逐项回答。isSheet：这张图是不是多格角色设定卡 / 设定图拼版（同一人物以三视图、表情格、特写、细节格等多个分格同时出现在一张图里）？单人照片、单幅插画、海报都不是。appearance：逐项描述图中主要人物的外貌，只写图里真实看得到的内容，不要猜测、不要补充、不要评价；如果是设定卡，描述的是卡上各格里一致的同一个人。face 面容五官（脸型、眉眼、鼻、唇、肤色）；hair 发型发色（长度、卷直、颜色、干湿等状态）；build 身材体型（高矮、胖瘦、身形特征）；top 上装（颜色、款式、领口与袖型、材质——尤其注明是否透视/半透明）；bottom 下装（颜色、款式、长度）；footwear 鞋（颜色、款式、跟高）。portraitBox：只有当 isSheet 为真、且卡上确实有一格单独的大尺寸面部/半身特写肖像（FEATURED PORTRAIT）时才给：不要返回那一整格——要在该格内部收紧，只框住人物的脸和头发，用 0 到 1 的相对坐标（x、y 是框左上角，w、h 是框宽高，都按整图宽高归一化）：框的上边贴着头顶发梢、下边到下巴或颈部、左右贴着头发外缘，只含脸和头发（最多带极少量肩颈），该格顶部通常印着一行英文格名标题（如 CLOSE-UP PORTRAIT / FEATURED PORTRAIT）：框的上边必须落在这行标题文字的下边缘以下、与标题之间留出间隔，任何字母的任何一笔都不得进入框内——宁可切掉最上面一小截头发，也不能让框顶沾上标题字（标题残字留在裁片顶边会干扰脸部参考），框整体必须保持竖版（高度大于宽度——宁可上下多留一点，也绝不能把框裁成横版或方版），必须把该格里的手写字、标语、标题文字、白色边框、边框线和背景留白全部排除在框外，框内不得出现任何文字或边框；没有这样一格时返回 null。bodyBox：只有当 isSheet 为真、且卡上有全身视图区（FULL BODY TURNAROUND）时才给：返回其中正面全身那一格（FRONT）的位置（同样的 0..1 相对坐标），框贴着该格边缘、只含这一格里的整个人（从头到脚），不要包含相邻视图、身高标尺或格下标语；没有时返回 null。costumeBox：只有当 isSheet 为真、且卡上有服装细节区（COSTUME DETAILS）时才给：返回整个服装细节区的位置（同样的 0..1 相对坐标，框住该区全部细节小格，可以包含该区的小标题行）；没有时返回 null。costumeFabricBox：只有当 isSheet 为真、且服装细节区里有一格是单独展示服装面料/材质本身的特写（平铺的布料块、面料纹理特写，例如红底带黑色网纹的那块面料）时才给：返回那一格里面料区域本身的位置（同样的 0..1 相对坐标），框紧贴面料区域、只含面料纹理本身，不要包含该格的文字标签、标题、白边框，也不要框进服装细节区的其他小格（领口、袖口、配饰、穿着局部等）。面料格通常是上方一块面料图、下方一行小字标签：框的下边必须停在面料图的下边缘、标签文字之上，左右停在面料图边缘内侧，不要带到相邻格的内容；没有单独的面料格时返回 null。costumeColors：只写图中人物服装的真实颜色：逐项写清上装、下装、鞋（如看得清）的主色与配色，并注明整体明暗与饱和倾向（偏暗还是鲜亮、低饱和还是高饱和），只依据图里真实看得到的颜色，不要猜、不要套用该角色在其他作品里的经典配色；看不清时给空字符串。makeup：只写图中人物脸上的真实妆容（以特写肖像格里的脸为准）：整体妆感浓淡（淡妆、浓妆还是接近素颜）、眉形、眼线（有没有、粗细与深浅）、眼影与睫毛、腮红（位置、颜色、浓淡）、唇色与唇妆质感（哑光还是水润）、肤色与底妆浓淡，逐项写清；只依据图里真实看得到的妆，不要猜、不要套用该角色在其他作品里的经典妆容；看不清时给空字符串。faceFeatures：只写图中人物脸上的真实面部特征（以特写肖像格里的脸为准，逐项写清，不要写妆容）：脸型（形状以及长短宽窄）、眼睛形状与大小（眼型、大小、眼距）、眉形（眉毛本身的形状与粗细走向）、鼻子（鼻梁高低、鼻头与鼻翼形状）、嘴唇形状与厚度（唇形、上下唇厚薄）、下巴（形状与长短）、皮肤（肤色深浅与肤质，只写皮肤本身、不写底妆）；只依据图里真实看得到的特征，不要猜、不要套用该角色在其他作品里的长相；哪一项看不清就不要写哪一项，整体看不清时给空字符串。head34Box：只有当 isSheet 为真、且卡上有 3/4 侧面视角的人物（全身视图区的 3/4 格，或头部结构区的 3/4 头部视图）时才给：返回那个视角里人物头部那一小块的位置（同样的 0..1 相对坐标，框紧贴头部、只含头部和少量肩颈，不要框进整个身子）；没有时返回 null。headSideBox：同理，返回纯侧面视角里人物头部那一小块的位置；没有时返回 null。faceLighting：只写图中人物脸上的光线（以特写肖像格里的脸为准）：光源方向（正面平光、左上、右上、侧光等）、明暗分布（明暗均匀柔和还是对比强烈、脸的哪一侧更亮哪一侧更暗、阴影硬不硬）、色温（偏暖、偏冷还是中性）与整体亮度（明亮还是昏暗），逐项写清；只依据图里真实看得到的脸部受光，不要猜、不要套用经典打光；看不清时给空字符串。",
            {
              schema: z.object({
                isSheet: z.boolean(),
                appearance: z.object({
                  face: z.string().max(160),
                  hair: z.string().max(160),
                  build: z.string().max(120),
                  top: z.string().max(160),
                  bottom: z.string().max(160),
                  footwear: z.string().max(120),
                }),
                portraitBox: cellBoxSchema.nullable(),
                bodyBox: cellBoxSchema.nullable(),
                costumeBox: cellBoxSchema.nullable(),
                costumeFabricBox: cellBoxSchema.nullable(),
                costumeColors: z.string().max(200),
                makeup: z.string().max(200),
                faceFeatures: z.string().max(300),
                faceLighting: z.string().max(200),
                head34Box: cellBoxSchema.nullable(),
                headSideBox: cellBoxSchema.nullable(),
              }),
              images: [refImage],
            },
          );
          sheetDetected = analysis.isSheet;
          if (analysis.portraitBox)
            autoPortraitBox = insetPortraitBoxTop(analysis.portraitBox);
          if (analysis.bodyBox) autoBodyBox = analysis.bodyBox;
          if (analysis.costumeBox) autoCostumeBox = analysis.costumeBox;
          if (analysis.costumeFabricBox)
            autoCostumeFabricBox = insetFabricBox(analysis.costumeFabricBox);
          wiredCostumeColors = analysis.costumeColors.trim();
          wiredMakeup = analysis.makeup.trim();
          wiredFaceFeatures = analysis.faceFeatures.trim();
          wiredFaceLighting = analysis.faceLighting.trim();
          if (analysis.head34Box) autoHead34Box = analysis.head34Box;
          if (analysis.headSideBox) autoHeadSideBox = analysis.headSideBox;
          const itemized: [string, string][] = [
            ["面容", analysis.appearance.face],
            ["发型发色", analysis.appearance.hair],
            ["身材", analysis.appearance.build],
            ["上装", analysis.appearance.top],
            ["下装", analysis.appearance.bottom],
            ["鞋", analysis.appearance.footwear],
          ];
          for (const [label, value] of itemized) {
            const v = value.trim();
            if (v) appearanceParts.push(`${label}：${v}`);
          }
          // Deliberately NOT turned into task-prompt text (v12): the
          // itemized appearance stays in the specJson audit record only.
        } catch {
          // Classification is best-effort: on failure the task still gets
          // the reference file as an image input; nothing about the
          // appearance is written into the task text either way (v12).
        }
      }

      // Character-card cells: crop BY POSITION on the host. The portrait
      // cell (the user's own picked cell wins over the auto-located one)
      // is cropped enlarged (HD) and serves two roles in the task's
      // image list — dedicated face reference AND first frame /
      // image-to-video anchor — but it is listed exactly ONCE: the
      // downstream media tool rejects a task whose image list contains
      // the same file path twice ("duplicate input file path"), and an
      // earlier version of this code listed the portrait crop twice
      // (face reference first, first frame later) and got every such
      // video job refused before generation even started. The head-only crops inside
      // the 3/4 and side views travel as face multi-angle references.
      // The full-body front cell and the costume-details cell become
      // additional image inputs — a portrait crop alone physically
      // cannot carry the build, the skirt or the shoes, which is
      // exactly what used to go missing from the videos.
      // All crops are real pixels from the card itself; the whole card
      // travels along solely as a cross-check reference. If the portrait
      // cell cannot be cropped (no box, the reference arrived as base64
      // so there is no blob to crop, or the crop itself fails), the job
      // does NOT fall back to the whole card: the card contributes
      // nothing this run and the job reports needsPortraitPick so the
      // user can pick the cell on the video node and retry (identity
      // reference images, when any, still go along).
      let firstFramePath: string | null = null;
      let firstFrameSize: { width: number; height: number } | null = null;
      let bodyCropPath: string | null = null;
      let costumeCropPath: string | null = null;
      let head34CropPath: string | null = null;
      let headSideCropPath: string | null = null;
      const cropsUsed: string[] = [];
      let cropApplied = false;
      let needsPortraitPick = false;
      // First-frame orientation lock (v32): the portrait crop IS the
      // video's first frame, so its direction must match the video's.
      // A landscape video gets a landscape first frame; anything else
      // (portrait, square, unset) gets a portrait one — the tightened
      // portrait crop must never come out landscape (v31's 1129×1024
      // crop against a portrait video was discarded by the video
      // model, which then invented the face from an improvised wide
      // opening shot).
      const firstFrameAspect: "portrait" | "landscape" =
        args.orientation === "landscape" ? "landscape" : "portrait";
      if (args.kind === "video" && sheetDetected && refPath) {
        const cropCell = async (
          box: CellBox | null,
          suffix: "portrait" | "body" | "costume" | "head34" | "headside",
          face = false,
          minEdgeOverride?: number,
          forceAspect?: "portrait" | "landscape",
        ): Promise<{ path: string; width: number; height: number } | null> => {
          if (!box || !args.referenceBlobKey) return null;
          try {
            const cropped = await ctx.executePrivileged(
              Privileged.cropBlobImage,
              {
                blobKey: args.referenceBlobKey,
                box,
                outName: `job-${jobId}-${suffix}`,
                // Face crops travel enlarged (HD face reference): at the
                // cell's native few hundred pixels the face is encoded
                // too coarsely for the video model to hold onto.
                minEdge:
                  minEdgeOverride ?? (face ? PORTRAIT_CROP_MIN_EDGE : 0),
                ...(forceAspect ? { forceAspect } : {}),
              },
            );
            return cropped;
          } catch {
            return null;
          }
        };
        const portraitBoxWanted = args.portraitBox ?? autoPortraitBox;
        let firstFrame = await cropCell(
          portraitBoxWanted,
          "portrait",
          true,
          undefined,
          firstFrameAspect,
        );
        // Aspect validation (v32): the cropped first frame's real
        // pixel size must face the same way as the video. The host
        // orientation lock should already guarantee this; if a crop
        // still comes back mismatched, re-crop ONCE from a
        // deterministically corrected box in the video's direction
        // rather than shipping a first frame the model will discard.
        if (firstFrame && portraitBoxWanted) {
          const aspectOk =
            firstFrameAspect === "portrait"
              ? firstFrame.height > firstFrame.width
              : firstFrame.width > firstFrame.height;
          if (!aspectOk) {
            const recrop = await cropCell(
              correctedBoxForAspect(portraitBoxWanted, firstFrameAspect),
              "portrait",
              true,
              undefined,
              firstFrameAspect,
            );
            if (recrop) firstFrame = recrop;
          }
        }
        firstFramePath = firstFrame?.path ?? null;
        firstFrameSize = firstFrame
          ? { width: firstFrame.width, height: firstFrame.height }
          : null;
        if (firstFramePath) {
          cropApplied = true;
          cropsUsed.push(
            firstFrameSize
              ? `特写肖像格（专用脸部参考·首帧·${firstFrameAspect === "portrait" ? "竖版" : "横版"} ${firstFrameSize.width}×${firstFrameSize.height}，方向已与视频对齐）`
              : "特写肖像格（专用脸部参考·首帧）",
          );
          head34CropPath =
            (await cropCell(autoHead34Box, "head34", true))?.path ?? null;
          if (head34CropPath) cropsUsed.push("头部3/4格（脸部多角度参考）");
          headSideCropPath =
            (await cropCell(autoHeadSideBox, "headside", true))?.path ?? null;
          if (headSideCropPath) cropsUsed.push("头部侧面格（脸部多角度参考）");
          bodyCropPath = (await cropCell(autoBodyBox, "body"))?.path ?? null;
          if (bodyCropPath) cropsUsed.push("全身正面格");
          // v31: ONLY the single fabric-swatch cell, enlarged, as
          // the costume colour reference — the old crop was the
          // whole COSTUME DETAILS four-cell strip (~413×245 with
          // text labels; the fabric cell inside it ~200×120), from
          // which the model could not read the card's deep crimson /
          // deep navy and fell back to bright classic red/blue.
          costumeCropPath =
            (
              await cropCell(
                autoCostumeFabricBox,
                "costume",
                false,
                FABRIC_CROP_MIN_EDGE,
              )
            )?.path ?? null;
          if (costumeCropPath) cropsUsed.push("服装面料格（服装颜色参考）");
        }
        if (!cropApplied) {
          needsPortraitPick = true;
          usedReference =
            templateImages.length + templateFaceImages.length > 0;
        }
      }

      // How many dedicated face references (HD portrait crops + head
      // multi-angle crops, wired card + matched templates) lead the
      // task's image list.
      const faceRefCount =
        (cropApplied
          ? 1 + (head34CropPath ? 1 : 0) + (headSideCropPath ? 1 : 0)
          : 0) + templateFaceImages.length;

      // Audit record: exactly what consistency material this job carries,
      // stored on the job row so a later "the video ignored the
      // character" report can be checked against what was really sent.
      const specJson = JSON.stringify({
        kind: args.kind,
        referenceSource: args.referenceBlobKey
          ? "blobKey"
          : args.referenceJpegBase64
            ? "base64"
            : "none",
        referenceBlobKey: args.referenceBlobKey ?? null,
        sheetDetected,
        // v32 first-frame orientation audit: what direction the video
        // was asked for, which direction the first frame was locked
        // to, its real pixel size, and whether the post-crop aspect
        // validation passed.
        videoOrientation: args.orientation ?? null,
        durationSec: args.durationSec ?? null,
        firstFrameAspect,
        firstFrameSize,
        firstFrameAspectOk: firstFrameSize
          ? firstFrameAspect === "portrait"
            ? firstFrameSize.height > firstFrameSize.width
            : firstFrameSize.width > firstFrameSize.height
          : null,
        portraitBoxUsed: args.portraitBox ?? autoPortraitBox,
        bodyBoxUsed: cropApplied ? autoBodyBox : null,
        costumeBoxUsed: cropApplied ? autoCostumeBox : null,
        costumeFabricBoxUsed: cropApplied ? autoCostumeFabricBox : null,
        costumeColors: wiredCostumeColors,
        templateCostumeColors,
        makeup: wiredMakeup,
        templateMakeups,
        faceFeatures: wiredFaceFeatures,
        templateFaceFeatures,
        faceLighting: wiredFaceLighting,
        templateFaceLightings,
        head34BoxUsed: cropApplied ? autoHead34Box : null,
        headSideBoxUsed: cropApplied ? autoHeadSideBox : null,
        faceRefCount,
        cropsUsed,
        templateNames,
        templateIdentityId: args.templateIdentityId ?? null,
        templateBlobKey: args.templateBlobKey ?? null,
        templateFaceImages: templateFaceImages.map(
          (r) => `${r.name}:${r.role}`,
        ),
        templateImages: templateImages.map((r) => `${r.name}:${r.role}`),
        appearanceParts,
        dialogue: (args.dialogue ?? "").trim() !== "",
        voiceLang: args.voiceLang ?? "mandarin",
        voiceMode: args.voiceMode ?? "voice",
      });

      await db.insert(schema.generationJobs).values({
        id: jobId,
        projectId: args.projectId,
        nodeId: args.nodeId,
        kind: args.kind,
        prompt: args.prompt,
        status: "queued",
        specJson,
      });

      const voiceLangLabel =
        args.voiceLang === "cantonese"
          ? "粤语"
          : args.voiceLang === "english"
            ? "英语"
            : "普通话";
      const dialogue = (args.dialogue ?? "").trim();
      let voiceBlock = "";
      if (args.kind === "video") {
        if (args.voiceMode === "mute") {
          voiceBlock =
            "\n【声音】本视频全程静音：不要生成任何人声、旁白或音乐。";
        } else if (args.voiceMode === "subtitle") {
          voiceBlock = dialogue
            ? `\n【声音】不要生成人声配音；把这句台词逐字做成简体中文字幕，烧录在画面底部，全程可读：「${dialogue}」`
            : "\n【声音】不要生成人声配音或旁白，只保留画面与必要的环境感（无对白）。";
        } else if (dialogue) {
          voiceBlock =
            `\n【配音】主角用${voiceLangLabel}说出这句台词，逐字照读、一个字都不要改，发音清晰标准、口型与台词同步：「${dialogue}」` +
            `\n⚠️ 如果视频工具无法可靠地生成${voiceLangLabel}配音（例如发音含糊、串成别的语言），不要硬凑：照常生成无对白版本，并在第 2 步回写 completeGeneration 时带上 note 参数，如实写明「${voiceLangLabel}配音不可靠，已改为无对白」。`;
        } else {
          voiceBlock =
            "\n【声音】不要添加任何旁白、台词或人声配音（无对白），只保留环境音效；人物可以有表情和口型幅度，但不要生成可辨识的说话声。";
        }
      }

      // The image inputs the task must hand to the media tool, in order,
      // each with its role. This numbered list — not a prose mention of a
      // file path — is the consistency contract, and its ORDER is the
      // face-lock contract: dedicated face references FIRST (the card's
      // featured-portrait crop, enlarged to HD, plus the head 3/4 and
      // side-angle crops when the card has them, then matched templates'
      // face crops), then the full-body and costume crops, then the
      // remaining template material. HARD RULE: every file path appears
      // at most once in this list — the media tool refuses the whole
      // task on a duplicate input file path. The portrait crop therefore
      // carries BOTH of its roles in its single first entry (dedicated
      // face reference + first-frame anchor); the anchor behaviour is
      // additionally ordered by the lock lines below. The task must
      // report back which of them it actually passed, so a mismatch is
      // traceable instead of silent.
      const taskImagesRaw: { path: string; role: string }[] = [];
      if (args.kind === "image-edit" && refPath) {
        taskImagesRaw.push({
          path: refPath,
          role: "原图——调用图片生成工具时作为图片输入传入，按编辑要求改图",
        });
      } else if (args.kind === "video") {
        // 1) Dedicated face references, first in the list. The portrait
        // crop's single entry doubles as the first frame / anchor.
        if (sheetDetected && cropApplied && firstFramePath) {
          taskImagesRaw.push({
            path: firstFramePath,
            role: "专用脸部参考图兼首帧图（图生视频锚点，排第一位，只传这一次）——从角色卡上按位置裁出的特写肖像格原图并高清放大（真实像素，不是重绘）：它同时承担两个角色——(1) 专用脸部参考：主角的脸型、五官与妆容（眉形、眼线眼影、睫毛、腮红位置与颜色、唇色与质感、底妆浓淡）全程以它为准，不许换脸、不许改动五官、不许改妆；(2) 首帧图：视频必须以这一帧为起始帧做图生视频，从这一帧的画面、人物、构图与光线开始动起来，不要把首帧只当宽松的人物参考、另起一幅不同的画面。不要把这个文件在图片输入里重复添加第二次——工具会因路径重复直接拒绝整个生成",
          });
          if (head34CropPath) {
            taskImagesRaw.push({
              path: head34CropPath,
              role: "脸部多角度参考图（3/4 侧面）——同一张卡裁出的 3/4 视角头部原图并高清放大：人物转头到 3/4 角度时脸以它为准，必须还是同一个人",
            });
          }
          if (headSideCropPath) {
            taskImagesRaw.push({
              path: headSideCropPath,
              role: "脸部多角度参考图（纯侧面）——同一张卡裁出的纯侧面视角头部原图并高清放大：人物转到侧脸时脸以它为准，必须还是同一个人",
            });
          }
        }
        for (const f of templateFaceImages) {
          taskImagesRaw.push({ path: f.path, role: f.role });
        }
        // 2) Full-body and costume crops of the wired card.
        if (sheetDetected && cropApplied && firstFramePath) {
          if (bodyCropPath) {
            taskImagesRaw.push({
              path: bodyCropPath,
              role: "全身参考图——同一张卡裁出的全身正面格原图；画面里出现全身或下半身时，身材、下装、鞋必须与它逐项一致",
            });
          }
          if (costumeCropPath) {
            taskImagesRaw.push({
              path: costumeCropPath,
              role: "服装颜色参考图——同一张卡的服装细节区里只裁「服装面料」那一格（面料纹理本身）并高清放大，没有拼版、没有文字；服装的主色、配色、纹理与明暗/饱和倾向以它为准，不要改成更鲜亮、更高饱和的配色",
            });
          }
        } else if (!sheetDetected && refPath) {
          taskImagesRaw.push({
            path: refPath,
            role: "首帧图（图生视频锚点）兼脸部参考——视频必须以这一帧为起始帧做图生视频，从这一帧的画面开始动起来，不要另起一幅画面；主角的脸、发型以它为准，全程不许漂移",
          });
        }
        // 3) Remaining template material (full-body / costume / whole card).
        for (const r of templateImages) {
          taskImagesRaw.push({ path: r.path, role: r.role });
        }
      }
      // Dedupe by path, first occurrence wins: no matter how the list
      // above evolves, the media tool never sees the same file twice.
      const seenTaskPaths = new Set<string>();
      const taskImages = taskImagesRaw.filter((t) => {
        if (seenTaskPaths.has(t.path)) return false;
        seenTaskPaths.add(t.path);
        return true;
      });
      const imageLines =
        taskImages.length > 0
          ? [
              `   - 必须作为图片输入（kind=image 的条目）传入下面每一张图，共 ${taskImages.length} 张，按顺序一张都不能少、不能只传第一张：`,
              ...taskImages.map((t, i) => `     ${i + 1}. ${t.path} —— ${t.role}`),
              `   - 如果工具报错说图片太多或某张传不进去：优先保证清单第 1 张（专用脸部参考兼首帧图），其余依次取舍；凡是没能传进去的，必须在第 2 步回写 completeGeneration 时写进 note，如实说明哪几张没传、为什么。清单里每个文件只列了一次，不要自己把任何文件重复添加——工具会因路径重复直接拒绝。`,
            ]
          : [];
      // Face-lock + anchoring instructions for video jobs that carry a
      // face/first-frame reference. The lock text is not decoration: the
      // task must append it VERBATIM to the prompt it hands the video
      // tool, so the lock reaches the video model itself, not just the
      // executing agent.
      const FACE_LOCK_TEXT =
        "【锁脸】全程保持与脸部参考图完全相同的脸：脸型与五官（眉、眼、鼻、唇）逐项不变，妆容（眉形、眼线眼影、睫毛、腮红位置与颜色、唇色与唇妆质感、底妆浓淡）照搬参考图；不要换脸、不要改动五官、不要美化或丑化成另一张脸。转头、侧脸、俯仰、说话、做表情时也必须是同一个人，脸不漂移、不变形、五官比例不忽大忽小。";
      // Costume COLOUR lock (v31): the video prompt previously carried
      // no costume colours at all — it only named the character — so
      // the video model fell back to the bright classic palette it
      // knows best (bright scarlet + bright royal blue) instead of
      // the card's actual hues (e.g. deep crimson + deep navy, dark
      // and muted). The colours below are read off the card itself by
      // the sheet analysis (wired reference first, then matched
      // templates) — colours only, no other appearance wording, so
      // the v12 lesson (appearance text trips the downstream check)
      // is untouched. When no colours could be read, the lock still
      // goes in, pointing at the fabric reference image.
      const costumeColorParts: string[] = [];
      if (wiredCostumeColors) costumeColorParts.push(wiredCostumeColors);
      for (const t of templateCostumeColors) {
        costumeColorParts.push(`角色「${t.name}」：${t.colors}`);
      }
      const hasCardMaterial =
        cropApplied ||
        templateFaceImages.length > 0 ||
        templateImages.length > 0 ||
        wiredCostumeColors !== "" ||
        wiredMakeup !== "" ||
        wiredFaceFeatures !== "" ||
        wiredFaceLighting !== "" ||
        (sheetDetected && wiredCostumeColors !== "");
      // Face-FEATURES lock (v40): the face lock above only ever said
      // "do not change the face" — a blanket ban with no statement of
      // what the face actually looks like — while the makeup lock
      // (v33) works precisely because it reads the makeup off the
      // card item by item and states it. The features below get the
      // same treatment: read off the card's featured-portrait cell by
      // the sheet analysis (wired reference first, then matched
      // templates) — face shape, eye shape and size, brow shape,
      // nose, lip shape and thickness, chin, skin — and appended
      // verbatim to the video prompt right after the face lock, so
      // the lock order is face → face features → costume colours →
      // makeup. Only features actually seen on the card are written
      // (the analysis omits items it cannot see and returns "" when
      // it can read nothing); when nothing could be read, the lock
      // still goes in, pointing at the face reference image without
      // inventing a single feature.
      const faceFeatureParts: string[] = [];
      if (wiredFaceFeatures) faceFeatureParts.push(wiredFaceFeatures);
      for (const t of templateFaceFeatures) {
        faceFeatureParts.push(`角色「${t.name}」：${t.features}`);
      }
      const FACE_FEATURES_LOCK_TEXT =
        args.kind === "video" && hasCardMaterial
          ? faceFeatureParts.length > 0
            ? `【面部特征】主角的脸严格以角色卡为准，逐项就是长这样：${faceFeatureParts.join("；")}。全程逐项保持这副面部特征，一项都不许改：不要改脸型、不要改眼睛的形状与大小、不要改眉形、不要改鼻子、不要改嘴唇的形状与厚度、不要改下巴；转头、侧脸、俯仰、做表情时五官的形状与比例也必须与卡上逐项一致，脸不漂移、不变成另一张脸。`
            : "【面部特征】主角的面部特征严格以脸部参考图为准：脸型、眼睛形状与大小、眉形、鼻子、嘴唇形状与厚度、下巴逐项照搬参考图，不要改脸型、不要改五官的形状与比例；转头、侧脸、做表情时也必须是同一个人，脸不漂移、不变成另一张脸。"
          : "";
      // v35: the wired reference may be a single scene KEYFRAME (the
      // segmented flow) rather than the card itself. Colours / makeup
      // read off that keyframe still anchor the locks — the keyframe
      // depicts the character in the card's actual costume and makeup
      // (e.g. deep crimson + deep navy), and a lock pointing at it is
      // what stops the video model falling back to bright classics.
      // Previously the locks were suppressed entirely for a non-sheet
      // reference with no (unforced) template match, which is exactly
      // how segment 1 lost its costume-colour and makeup locks.
      const COSTUME_LOCK_TEXT =
        args.kind === "video" && hasCardMaterial
          ? costumeColorParts.length > 0
            ? `【服装颜色】服装颜色严格以角色卡为准：${costumeColorParts.join("；")}。全程保持这组配色与明暗/饱和倾向：色调偏暗、不鲜亮时不要提亮、不要提高饱和度、不要改成鲜亮的经典配色；不要换色，服装颜色全程不漂移。`
            : "【服装颜色】服装颜色严格以角色卡与服装面料参考图为准：保持卡上的实际配色与明暗/饱和倾向，不要提亮、不要提高饱和度、不要改成鲜亮的经典配色；不要换色，服装颜色全程不漂移。"
          : "";
      // Makeup lock (v33): the face lock above only ever said "do not
      // change the features or makeup" — it never stated WHAT the
      // makeup is, so the video model had no text anchor and followed
      // its own prior, painting the makeup heavier than the card
      // (thicker eyeliner, deeper lip colour) against the card's light
      // makeup and natural pink lips. Same fix as the costume-colour
      // lock: the makeup below is read off the card itself by the
      // sheet analysis (wired reference first, then matched templates)
      // and appended verbatim to the video prompt, with the specific
      // failure modes banned by name. When no makeup could be read,
      // the lock still goes in, pointing at the face reference image.
      const makeupParts: string[] = [];
      if (wiredMakeup) makeupParts.push(wiredMakeup);
      for (const t of templateMakeups) {
        makeupParts.push(`角色「${t.name}」：${t.makeup}`);
      }
      const MAKEUP_LOCK_TEXT =
        args.kind === "video" && hasCardMaterial
          ? makeupParts.length > 0
            ? `【妆容】妆容严格以角色卡为准：${makeupParts.join("；")}。全程保持这副妆容的浓淡与每一项细节，一项都不许加重：不要加粗、加长或加黑眼线，不要加深唇色、不要改唇色，不要加重腮红，不要把淡妆画成浓妆、不要把自然妆感画成精致浓妆；妆容全程不漂移、不变浓也不变淡。`
            : "【妆容】妆容严格以角色卡的脸部参考图为准：保持卡上妆容的实际浓淡与每一项细节（眉形、眼线、眼影、腮红、唇色、底妆），不要加粗眼线、不要加深唇色、不要加重妆感，不要把淡妆画成浓妆；妆容全程不漂移。"
          : "";
      // Face-LIGHTING lock (v44): none of the four locks above ever
      // mentioned light — not the source direction, not the
      // brightness distribution, not the colour temperature — and no
      // check compared them either, so the video model re-lit the
      // face by its own prior: on the user's regenerated segment 2
      // the card's bright, even, neutral studio light became warm
      // directional sunlight with one side of the face in hard
      // shadow, and every gate passed it because light was nobody's
      // item. Same fix as makeup: the lighting below is read off the
      // card itself by the sheet analysis (wired reference first,
      // then matched templates) and appended verbatim at the very
      // end of the video prompt, after the makeup lock. When no
      // lighting could be read, the lock still goes in, pointing at
      // the face reference image without inventing a lighting setup.
      const lightingParts: string[] = [];
      if (wiredFaceLighting) lightingParts.push(wiredFaceLighting);
      for (const t of templateFaceLightings) {
        lightingParts.push(`角色「${t.name}」：${t.lighting}`);
      }
      const FACE_LIGHTING_LOCK_TEXT =
        args.kind === "video" && hasCardMaterial
          ? lightingParts.length > 0
            ? `【脸部光线】主角脸上的光线严格以角色卡为准：${lightingParts.join("；")}。全程保持脸上的光源方向、明暗分布与色温不变：光从哪个方向来、哪一侧亮哪一侧暗、明暗是柔和均匀还是对比强烈、光是偏暖还是偏冷还是中性，都照卡上的来；不要给脸换光源方向，不要把均匀柔光打成半边脸压暗的硬侧光，不要在脸上新增卡上没有的强阴影或强高光，不要把中性光改成暖黄光、也不要把暖光改成冷光；转头、侧脸时光也必须落在同一侧、保持同样的明暗分布与色温，脸部光线全程不漂移。`
            : "【脸部光线】主角脸上的光线严格以脸部参考图为准：保持参考图里脸上的光源方向、明暗分布与色温，不要换光源方向，不要把柔光打成硬侧光，不要在脸上新增参考图没有的强阴影或强高光，不要改变光的冷暖；转头、侧脸时光也必须落在同一侧，脸部光线全程不漂移。"
          : "";
      const videoLockLines =
        args.kind === "video" && taskImages.length > 0
          ? [
              `   - 【锁脸指令，必须执行】调用视频生成工具时，在视频提示词的末尾原样加上这段锁脸指令（逐字，不要改、不要省略）：「${FACE_LOCK_TEXT}」`,
              ...(FACE_FEATURES_LOCK_TEXT
                ? [
                    `   - 【面部特征指令，必须执行】调用视频生成工具时，在视频提示词的末尾（锁脸指令之后）原样加上这段面部特征指令（逐字，不要改、不要省略）：「${FACE_FEATURES_LOCK_TEXT}」`,
                  ]
                : []),
              ...(COSTUME_LOCK_TEXT
                ? [
                    `   - 【服装颜色指令，必须执行】调用视频生成工具时，在视频提示词的末尾（面部特征指令之后）原样加上这段服装颜色指令（逐字，不要改、不要省略）：「${COSTUME_LOCK_TEXT}」`,
                  ]
                : []),
              ...(MAKEUP_LOCK_TEXT
                ? [
                    `   - 【妆容指令，必须执行】调用视频生成工具时，在视频提示词的末尾（服装颜色指令之后）原样加上这段妆容指令（逐字，不要改、不要省略）：「${MAKEUP_LOCK_TEXT}」`,
                  ]
                : []),
              ...(FACE_LIGHTING_LOCK_TEXT
                ? [
                    `   - 【脸部光线指令，必须执行】调用视频生成工具时，在视频提示词的最末尾（妆容指令之后）原样加上这段脸部光线指令（逐字，不要改、不要省略）：「${FACE_LIGHTING_LOCK_TEXT}」`,
                  ]
                : []),
              `   - 【图生视频锚点，必须执行】必须以图片清单里的首帧图为起始帧做图生视频：把首帧图作为视频的起始帧传入，视频从首帧那一帧的画面、人物姿态、构图与光线开始动起来；不要把首帧只当作宽松的人物参考、从零另生成一幅不同的画面。`,
            ]
          : [];
      // Video orientation line (v32): when the node carries an
      // explicit 画幅, the task states it and confirms the first
      // frame was cropped to the SAME direction (validated size in
      // specJson) — a first frame facing the other way gets discarded
      // by the video model, which then invents the opening and the
      // face along with it.
      const videoAspectLines =
        args.kind === "video" &&
        (args.orientation === "portrait" || args.orientation === "landscape")
          ? [
              `   - 【画幅，必须执行】视频画幅：${args.orientation === "portrait" ? "竖版 9:16" : "横版 16:9"}。图片清单第 1 张首帧图的尺寸方向已与视频一致${firstFrameSize ? `（${firstFrameSize.width}×${firstFrameSize.height}）` : ""}，就按这个方向生成，不要改成相反方向、不要把竖版视频做成横版（反之亦然）。`,
            ]
          : [];
      // Duration clause (v64, user correction — the fix belongs at
      // the DOWNSTREAM generation, not in the seconds options): the
      // video generation tool has NO duration parameter at all; its
      // only inputs are the prompt text and the reference images.
      // The v34 line told the executing agent to "set the duration
      // parameter to X seconds" — an instruction that cannot be
      // executed — so the requested length never reached the video
      // model in any form: the model performed at its default ~10s
      // pacing and completeGeneration trimmed the head off, leaving
      // every "2s segment" as merely the first 2s of a 10s
      // performance whose beat never completed inside the segment.
      // The length now travels exactly the way the five locks do: a
      // verbatim clause the task appends to the END of the prompt it
      // hands the video tool, written as PACING — this beat starts
      // AND completes inside X seconds, performed at X-second speed,
      // no slow motion, no stretching a longer performance over it —
      // so the downstream generation itself is asked for an X-second
      // clip. The host-side probe + trim in completeGeneration stays
      // only as a disclosed safety net for residual overrun; it is
      // no longer the mechanism that "achieves" the length, and its
      // note says so whenever it fires.
      const DURATION_CLAUSE_TEXT =
        args.kind === "video" && args.durationSec != null
          ? `【时长】这段视频总时长只有 ${args.durationSec} 秒：本段动作必须在 ${args.durationSec} 秒内完整做完——从起始状态开始、在 ${args.durationSec} 秒内演完本段的全部动作并到达结尾状态，动作节奏按 ${args.durationSec} 秒的短镜头来；不要按 5 秒、10 秒或更长的时长铺陈，不要慢动作，不要把动作拖长，也不要只演一个开头就停住。生成的视频本身就是 ${args.durationSec} 秒，不要生成更长的视频再指望裁短。`
          : "";
      const videoDurationLines =
        args.kind === "video" && args.durationSec != null
          ? [
              `   - 【时长指令，必须执行】视频生成工具没有时长参数——它只有提示词与参考图两个输入，时长只能靠提示词本身传达。此前任务文案写的是「把时长参数设为 ${args.durationSec} 秒」，那条指令根本执行不了：下游从没收到过时长要求，于是按默认出了约 10 秒的表演，再由服务端裁掉头部——那不是 ${args.durationSec} 秒的镜头，只是 10 秒表演的前 ${args.durationSec} 秒，本段动作根本没在段内演完。这次照锁指令的办法办：调用视频生成工具时，在视频提示词的最末尾（全部锁指令之后）原样加上这段时长指令（逐字，不要改、不要省略、不要缩写）：「${DURATION_CLAUSE_TEXT}」生成成功后，在第 2 步回写 completeGeneration 的 note 里如实写明成品文件的实际时长（工具结果或文件信息里能看到就写实际秒数，看不到就写「实际时长未确认」），不要把没确认过的时长写成 ${args.durationSec} 秒。服务端回写时仍会实测时长，超出目标的残余部分会被裁切并在 note 里如实注明——但裁切只是兜底，本次目标是下游直接按 ${args.durationSec} 秒出片。`,
            ]
          : [];
      const mediaLine =
        args.kind === "image-edit"
          ? `用图片生成/编辑工具按要求改图，编辑要求（原文，逐字使用）：「${args.prompt}」`
          : `用视频生成工具生成一段视频，提示词（原文，逐字使用）：「${args.prompt}」${voiceBlock}`;
      const sheetSteps =
        args.kind === "video" && sheetDetected && cropApplied
          ? [
              ``,
              `⚠️ 用户给的参考图是一张多格角色设定卡（同一人物的三视图、表情格、特写肖像、服装细节拼在一张图里）。服务端已经按位置把卡上的关键格子裁出来，就是上面列给你的那几张图——全是卡上的真实像素：清单第 1 张是专用脸部参考（特写肖像格高清放大），同时就是图生视频的首帧图（起始帧），只列这一次、不要重复添加；主角的脸、五官与妆容全程以它为准贴住不漂移；卡上有头部多角度格时也已裁出跟在后面，转头、侧脸时按多角度参考保持同一个人；身材与下装和鞋按全身参考图、服装颜色与面料纹理按服装面料参考图（只裁面料那一格的高清大图），全程严格一致。不要永远只拍头肩特写：按提示词要求的景别拍，画面里出现身体时就必须落实全身参考图里的身材与服装。`,
              `⚠️ 严禁把整张卡当作视频首帧或画面构图，视频里只能出现一个真人场景。整张卡文件在本地：${refPath}——它只能作为核对角色长相与服装的参考，绝不能作为图片输入传给视频生成工具。`,
            ]
          : args.kind === "video" && sheetDetected && needsPortraitPick
            ? [
                ``,
                templateImages.length > 0
                  ? `⚠️ 用户给的参考图是一张多格角色设定卡，但这次没能定位并裁出它的特写肖像格，所以这张卡本次一张格子都没用上（严禁用整张卡作首帧，本次你也拿不到卡文件）。上面列出的人物模板图照常全部传入。生成后在第 2 步回写 completeGeneration 时带上 note，如实写明：「参考图是多格角色卡，未取到肖像格，本次未用这张卡；可在视频节点上点『选肖像格』框选后重试」。`
                  : `⚠️ 用户给的参考图是一张多格角色设定卡，但这次没能定位并裁出它的特写肖像格，所以本次没有给你任何参考图文件。严禁用整张卡作首帧（本次你也拿不到卡文件）。就按上面的文字提示词生成视频，并在第 2 步回写 completeGeneration 时带上 note，如实写明：「参考图是多格角色卡，未取到肖像格，本次未用参考图生成；可在视频节点上点『选肖像格』框选后重试」。`,
              ]
            : [];
      const noteArg =
        args.kind === "video" &&
        (taskImages.length > 0 ||
          sheetDetected ||
          (dialogue && args.voiceMode !== "mute" && args.voiceMode !== "subtitle"))
          ? `, "note": "<必填：如实写明本次实际作为图片输入传入了哪几张（按上面的清单逐张点名，如『传入脸部参考兼首帧+全身参考+服装面料共3张』），有没能传进去的写明是哪张及原因；另外，配音不可靠改无对白、或角色卡未取到肖像格时也按上文要求写明>"`
          : "";
      const message = [
        `你是无限画布的媒体生成执行者，只完成下面这一件生成任务，不要做任何其他事，不要向用户提问。`,
        ``,
        jobCancelCheckLine(jobId),
        `1. ${mediaLine}`,
        ...imageLines,
        ...videoLockLines,
        ...videoAspectLines,
        ...videoDurationLines,
        `   - 生成工具的 output_dir 必须设为：${MEDIA_DIR}`,
        `   - name 必须设为：job-${jobId}`,
        `   - 只生成 1 个文件。`,
        ...sheetSteps,
        ...(args.kind === "video"
          ? [
              `   - 如果视频生成被工具的安全检查拒绝：不要自己改提示词、不要减图或换图重试，直接按第 3 步回写 failGeneration 并在 error 里写明是安全检查拒绝——服务端会自动以完全相同的输入重试（这类临界内容同输入此前多次生成成功，重试通常就能通过）。`,
              `   - 如果视频生成返回 502、上游服务不可用、或没有产出视频文件（这不是安全检查拒绝）：同样不要自己改提示词、不要减图或换图重试，直接按第 3 步回写 failGeneration，error 里写明「上游服务不可用（502），未产出视频文件，非安全检查拒绝」——服务端会自动降级重试（只传脸部参考+整卡、五段锁指令缩为一段最短锁脸指令）。千万不要把这种上游失败写成安全检查拒绝，两种失败服务端的重试方式完全不同。`,
            ]
          : []),
        `2. 生成成功后，调用 artifact 动作回写结果：artifact.invoke_action，slug 为 "wu-xian-hua-bu"，action_name 为 "completeGeneration"，args 为 { "jobId": "${jobId}", "filePath": "<生成文件确切的本地路径，即工具结果里的 local_path>"${noteArg} }。`,
        `3. 如果生成失败、被拒绝或超时，调用 artifact 动作 "failGeneration"，args 为 { "jobId": "${jobId}", "error": "<一句话说明失败原因>" }。`,
      ].join("\n");

      // Degraded-retry message (v50): the reduced-input twin of the
      // task above, assembled NOW (the crops and locks exist only
      // during this assembly) and stored in specJson.videoRetry next
      // to the full message. failGeneration spawns it — instead of
      // re-sending the full input — when the failure is a 502 /
      // upstream outage / no output (see spawnVideoDegradedRetry).
      // The reduced set is exactly the two most critical images of
      // the full list: #1 (the dedicated face reference that also
      // anchors the first frame) and the whole-card entry （整卡）,
      // and the five lock paragraphs collapse into the single
      // shortest face-lock sentence. Everything else (prompt, voice
      // block, aspect, duration, output dir/name) is unchanged; the
      // sheet warning block is NOT carried over — it forbids passing
      // the whole card as an image input at all, which the degraded
      // set deliberately does (as a check-only reference, never the
      // first frame — the anchor line below says so). Only built
      // when the full list actually has something to shed (>2
      // images); with ≤2 images the input is already minimal and a
      // 502 simply errors the job.
      const degradedImages: { path: string; role: string }[] = [];
      if (args.kind === "video" && taskImages.length > 2) {
        const first = taskImages[0];
        const wholeCard = taskImages
          .slice(1)
          .find((t) => t.role.includes("整卡"));
        if (first) {
          degradedImages.push(first);
          if (wholeCard) degradedImages.push(wholeCard);
        }
      }
      const degradedSummary =
        degradedImages.length === 2
          ? "脸部参考+整卡"
          : degradedImages.length === 1
            ? "脸部参考（首帧图）"
            : "";
      const degradedMessage =
        args.kind === "video" && degradedImages.length > 0
          ? [
              `你是无限画布的媒体生成执行者，只完成下面这一件生成任务，不要做任何其他事，不要向用户提问。`,
              ``,
              jobCancelCheckLine(jobId),
              `1. ${mediaLine}`,
              `   - 必须作为图片输入（kind=image 的条目）传入下面每一张图，共 ${degradedImages.length} 张，按顺序一张都不能少：`,
              ...degradedImages.map(
                (t, i) => `     ${i + 1}. ${t.path} —— ${t.role}`,
              ),
              `   - 【锁脸指令，必须执行】调用视频生成工具时，在视频提示词的末尾只原样加上这一句最短锁脸指令（逐字，不要改、不要省略；不要再附加面部特征、服装颜色、妆容、脸部光线等其他任何锁指令——但下面那条时长指令不是锁指令，仍必须照它执行）：「脸型、五官与妆容以脸部参考图为准，不换脸、不改妆。」`,
              `   - 【图生视频锚点，必须执行】必须以图片清单第 1 张为起始帧做图生视频：把第 1 张作为视频的起始帧传入，视频从那一帧的画面、人物姿态、构图与光线开始动起来，不要把首帧只当作宽松的人物参考、从零另生成一幅不同的画面${degradedImages.length === 2 ? "；第 2 张整卡只作整体形象核对参考，绝不能当作视频首帧或画面构图" : ""}。`,
              ...videoAspectLines,
              ...videoDurationLines,
              `   - 生成工具的 output_dir 必须设为：${MEDIA_DIR}`,
              `   - name 必须设为：job-${jobId}`,
              `   - 只生成 1 个文件。`,
              `   - 如果这次生成被工具的安全检查拒绝：不要自己改提示词、不要减图或换图重试，直接按第 3 步回写 failGeneration 并在 error 里写明是安全检查拒绝。`,
              `   - 如果这次仍返回 502、上游服务不可用或未产出视频文件：同样直接按第 3 步回写 failGeneration，error 里写明「上游服务不可用（502），未产出视频文件，非安全检查拒绝」，不要写成安全检查拒绝，也不要自己重试。`,
              `2. 生成成功后，调用 artifact 动作回写结果：artifact.invoke_action，slug 为 "wu-xian-hua-bu"，action_name 为 "completeGeneration"，args 为 { "jobId": "${jobId}", "filePath": "<生成文件确切的本地路径，即工具结果里的 local_path>", "note": "<必填：在开头原样写明上方背景段给出的降级记录句（第 N 次尝试为 502 降级重试，仅传……），再逐张点名本次实际传入的图片>" }。`,
              `3. 如果生成失败、被拒绝或超时，调用 artifact 动作 "failGeneration"，args 为 { "jobId": "${jobId}", "error": "<一句话说明失败原因>" }。`,
            ].join("\n")
          : null;

      const spawned = await ctx.agent.spawnTask(message, {
        expectsAction: "completeGeneration",
        dedupeKey: `genjob-${jobId}`,
      });
      if (!spawned.ok) {
        await db
          .update(schema.generationJobs)
          .set({ status: "error", error: "生成任务未能启动，请重试", updatedAt: new Date() })
          .where(eq(schema.generationJobs.id, jobId));
        throw new Error("生成任务未能启动，请重试");
      }
      await db
        .update(schema.generationJobs)
        .set({
          status: "running",
          taskId: spawned.taskId,
          // Cancellation guard (same rule as the retry spawns): this
          // job was inserted as "queued" above; if it somehow already
          // left queued/running — the user cancelled it — never move
          // it back to running. The spawned task's pre-flight getJob
          // check then stops it before any generation happens.
          // v39: video jobs store their exact task message in the audit
          // record so failGeneration can re-spawn the identical input
          // after a borderline downstream safety refusal (the message
          // cannot be rebuilt later — crops and locks exist only
          // during this assembly). See spawnVideoRejectionRetry.
          ...(args.kind === "video"
            ? {
                specJson: JSON.stringify({
                  ...(JSON.parse(specJson) as Record<string, unknown>),
                  videoRetry: {
                    attempts: 0,
                    message,
                    // v50: the degraded twin (2 images + shortest
                    // face lock), spawned by failGeneration only on a
                    // 502 / upstream / no-output failure.
                    ...(degradedMessage
                      ? { degradedMessage, degradedSummary }
                      : {}),
                  },
                }),
              }
            : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.generationJobs.id, jobId),
            inArray(schema.generationJobs.status, ["queued", "running"]),
          ),
        );
      ctx.invalidateQueries();
      return {
        jobId,
        status: "running",
        usedReference,
        templateNames,
        sheetDetected,
        cropApplied,
        needsPortraitPick,
        cropsUsed,
        templateImages: templateImages.length + templateFaceImages.length,
        faceRefs: faceRefCount,
        templateLibraryEmpty,
      };
    },
  }),

  getJob: defineAction({
    description:
      "Reads one async generation job's current status and result. v67: before answering, the stuck-job watchdog (reapStuckGenerationJob) reaps a queued/running job whose row has had no update for over 15 minutes — its spawned agent task is gone and will never call back — marking it error with a plain-words 任务卡住 reason, so pollers (above all the segmented flow, which auto-restarts the stalled step on this verdict) stop waiting on a dead job.",
    request: z.object({ jobId: z.string().min(1) }),
    response: z.object({ job: jobShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.generationJobs)
        .where(eq(schema.generationJobs.id, args.jobId))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("生成任务不存在");
      return { job: await jobToShape(ctx, await reapStuckGenerationJob(ctx, row)) };
    },
  }),

  listActiveJobs: defineAction({
    description:
      "Lists a project's still-running generation jobs. v67: each row passes the stuck-job watchdog first — a job dead for over 15 minutes is reaped to error and no longer listed, so reopening the canvas never re-attaches a corpse job to its node.",
    request: z.object({ projectId: z.string().min(1) }),
    response: z.object({ jobs: z.array(jobShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.generationJobs)
        .where(
          and(
            eq(schema.generationJobs.projectId, args.projectId),
            inArray(schema.generationJobs.status, ["queued", "running"]),
          ),
        )
        .orderBy(asc(schema.generationJobs.createdAt));
      const jobs: z.infer<typeof jobShape>[] = [];
      for (const r of rows) {
        const reaped = await reapStuckGenerationJob(ctx, r);
        if (reaped.status === "queued" || reaped.status === "running") {
          jobs.push(await jobToShape(ctx, reaped));
        }
      }
      return { jobs };
    },
  }),

  cancelJob: defineAction({
    description:
      "Cancels a queued/running generation job from the canvas UI. Moving the job to error/「已取消」 breaks the whole chain: failGeneration's automatic retries (video degraded / rejection respawns and the image ladder) only fire for queued/running jobs and their post-spawn writes are status-guarded so they can never resurrect a cancelled job, completeGeneration discards a cancelled job's result, and every spawned task message carries a pre-flight getJob check that makes a not-yet-started task stop before generating.",
    request: z.object({ jobId: z.string().min(1) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.generationJobs)
        .set({ status: "error", error: "已取消", updatedAt: new Date() })
        .where(
          and(
            eq(schema.generationJobs.id, args.jobId),
            inArray(schema.generationJobs.status, ["queued", "running"]),
          ),
        );
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  completeGeneration: defineAction({
    description:
      "Callback for the spawned generation agent: ingests the generated media file into blob storage, stores it as an asset and marks the job done. Keyframe jobs name their asset after the character whose card template produced the frame (specJson.templateName).",
    request: z.object({
      jobId: z.string().min(1),
      filePath: z.string().min(1),
      // Optional honest note about the result (e.g. the requested Chinese
      // dubbing proved unreliable, so a no-dialogue version was produced).
      note: z.string().trim().max(300).optional(),
    }),
    response: okResponse,
    privileged: [
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
      Privileged.enforceVideoDuration,
    ],
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.generationJobs)
        .where(eq(schema.generationJobs.id, args.jobId))
        .limit(1);
      const job = rows[0];
      if (!job) throw new Error("生成任务不存在");
      if (job.status === "done") return { ok: true as const };
      if (job.status === "error") return { ok: true as const };

      // Duration safety net (v35; re-scoped v64): video jobs with a
      // target length (the segmented flow) get their finished file
      // probed here and any residual overrun trimmed to the target
      // ON THE HOST before ingestion. Since v64 the length itself is
      // requested at the source — a verbatim pacing clause inside
      // the downstream video prompt (the tool has no duration
      // parameter) — so this trim is only the disclosed fallback for
      // a downstream that still overran, and the note says exactly
      // that whenever it fires; it must never read as if the clip
      // had been performed at the target length.
      let ingestPath = args.filePath;
      let durationNote: string | null = null;
      if (job.kind === "video") {
        let targetSec: number | null = null;
        try {
          const spec = JSON.parse(job.specJson || "{}") as {
            durationSec?: unknown;
          };
          if (
            typeof spec.durationSec === "number" &&
            spec.durationSec > 0 &&
            spec.durationSec <= 30
          ) {
            targetSec = spec.durationSec;
          }
        } catch {
          targetSec = null;
        }
        if (targetSec !== null) {
          const enforced = await ctx
            .executePrivileged(Privileged.enforceVideoDuration, {
              path: args.filePath,
              targetSec,
            })
            .catch(() => null);
          if (enforced) {
            ingestPath = enforced.path;
            const orig =
              enforced.originalSec != null
                ? Math.round(enforced.originalSec * 10) / 10
                : null;
            const fin =
              enforced.finalSec != null
                ? Math.round(enforced.finalSec * 10) / 10
                : null;
            if (enforced.trimmed) {
              durationNote = `时长：目标 ${targetSec} 秒，下游实际出了 ${orig ?? "?"} 秒（未按提示词里的时长要求出片），已在服务端裁切到 ${fin ?? targetSec} 秒——裁切只是兜底，这段是长片的头部、不是按 ${targetSec} 秒节奏演的`;
            } else if (orig !== null && orig > targetSec + 0.75) {
              durationNote = `时长：目标 ${targetSec} 秒，下游实际 ${orig} 秒，自动裁切未成功，保留原片`;
            } else if (orig !== null) {
              durationNote = `时长实测 ${orig} 秒（目标 ${targetSec} 秒）`;
            }
          }
        }
      }

      const chunks: Buffer[] = [];
      let received = 0;
      for (let i = 0; i < 48; i++) {
        const part = await ctx.executePrivileged(
          Privileged.readMediaFileChunk,
          { path: ingestPath, offset: received, length: 4_000_000 },
        );
        if (part.totalBytes > 90_000_000) {
          throw new Error("生成的文件过大，无法存入画布");
        }
        if (part.dataBase64) {
          const buf = Buffer.from(part.dataBase64, "base64");
          chunks.push(buf);
          received += buf.length;
        }
        if (part.eof) break;
        if (!part.dataBase64 && !part.eof) {
          throw new Error("读取生成文件失败");
        }
      }
      const bytes = Buffer.concat(chunks);
      if (bytes.length === 0) throw new Error("生成文件为空");

      const ext =
        ingestPath.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ||
        (job.kind === "video" ? "mp4" : "png");
      const contentType =
        EXT_CONTENT_TYPES[ext] ??
        (job.kind === "video" ? "video/mp4" : "image/png");
      const blobKey = `gen/${job.id}.${ext}`;
      await ctx.blobs.put(blobKey, bytes, { contentType });

      // Keyframe jobs name their asset after the character whose card
      // template produced the frame; everything else keeps the job
      // prompt. There is no completion-time verification anymore (the
      // bible check was deleted with the bible itself, v26).
      let templateName: string | null = null;
      if (job.kind === "keyframe" || job.kind === "image-direct") {
        const spec = parseDirectSpec(job.specJson);
        templateName =
          typeof spec.templateName === "string" ? spec.templateName : null;
      }
      await db.insert(schema.assets).values({
        id: crypto.randomUUID(),
        projectId: job.projectId,
        kind: job.kind === "video" ? "video" : "image",
        blobKey,
        prompt:
          job.kind === "keyframe" && templateName
            ? `关键帧 · ${templateName}`
            : job.prompt,
      });
      // v50: a video job that only landed on a 502 degraded retry
      // carries that record at the head of its note — server-side, so
      // it is present whether or not the executing agent remembered
      // to write it (the canvas client copies the job note into the
      // node's statusNote, so the node record comes from here too).
      // Without it the finished clip would read as if the full
      // 6-image + five-lock input had produced it.
      let degradedRecord: string | null = null;
      if (job.kind === "video") {
        try {
          const spec = JSON.parse(job.specJson || "{}") as {
            videoRetry?: {
              degraded?: unknown;
              degradedRunNumber?: unknown;
              degradedSummary?: unknown;
            };
          };
          const vr = spec.videoRetry;
          if (vr?.degraded === true) {
            const run =
              typeof vr.degradedRunNumber === "number"
                ? vr.degradedRunNumber
                : null;
            const summary =
              typeof vr.degradedSummary === "string" && vr.degradedSummary
                ? vr.degradedSummary
                : "脸部参考+整卡";
            degradedRecord = `第 ${run ?? "?"} 次尝试为 502 降级重试，仅传${summary}`;
          }
        } catch {
          degradedRecord = null;
        }
      }
      await db
        .update(schema.generationJobs)
        .set({
          status: "done",
          resultBlobKey: blobKey,
          error: null,
          note:
            [
              degradedRecord && !(args.note ?? "").includes("降级重试")
                ? degradedRecord
                : null,
              args.note,
              durationNote,
            ]
              .filter(Boolean)
              .join("；") || null,
          updatedAt: new Date(),
        })
        .where(eq(schema.generationJobs.id, job.id));
      await ctx
        .executePrivileged(Privileged.removeMediaFile, { path: args.filePath })
        .catch(() => undefined);
      if (ingestPath !== args.filePath) {
        await ctx
          .executePrivileged(Privileged.removeMediaFile, { path: ingestPath })
          .catch(() => undefined);
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  failGeneration: defineAction({
    description:
      "Callback for the spawned generation agent: marks a generation job as failed with a reason. Direct-image jobs (image-direct / keyframe) first go through the server-side rejection ladder: a downstream safety refusal re-spawns the same job with a reduced image set instead of erroring it. Video jobs split by failure kind (v39 + v50): a downstream SAFETY REFUSAL re-spawns the same job with the IDENTICAL task message (stored in specJson at spawn time) — the borderline check is probabilistic and the identical input has repeatedly passed — while a 502 / upstream-unavailable / no-output failure re-spawns it with the DEGRADED input (only the face reference + whole card, the five lock paragraphs collapsed to the shortest face-lock sentence), because re-sending the identical heavy input at a down service only hits the same wall (job 示例任务C did exactly that). Both shapes share a cap of 2 automatic retries; the degradation is recorded on the node and in the job note / final error.",
    request: z.object({
      jobId: z.string().min(1),
      error: z.string().min(1).max(500),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.generationJobs)
        .where(eq(schema.generationJobs.id, args.jobId))
        .limit(1);
      const job = rows[0];
      // Server-side rejection ladder (direct-image channels only): a
      // downstream safety refusal re-spawns the same job with a reduced
      // image set rather than erroring it. The client keeps polling the
      // same jobId.
      if (
        job &&
        (job.status === "queued" || job.status === "running") &&
        (job.kind === "image-direct" || job.kind === "keyframe")
      ) {
        const spec = parseDirectSpec(job.specJson);
        const retried = await spawnLadderRetry(
          ctx,
          job,
          spec,
          args.error,
        ).catch(() => false);
        if (retried) {
          ctx.invalidateQueries();
          return { ok: true as const };
        }
      }
      // Video retries (v39 + v50), split by failure kind: a 502 /
      // upstream-unavailable / no-output failure takes the DEGRADED
      // retry first (reduced input — the identical heavy input just
      // hit a down service and would hit the same wall again); only a
      // genuine downstream safety refusal takes the identical-input
      // rejection retry (the check is a borderline probabilistic
      // judgement — the same prompt + images have repeatedly passed).
      if (
        job &&
        (job.status === "queued" || job.status === "running") &&
        job.kind === "video"
      ) {
        const degradedRetried = await spawnVideoDegradedRetry(
          ctx,
          job,
          args.error,
        ).catch(() => false);
        if (degradedRetried) {
          ctx.invalidateQueries();
          return { ok: true as const };
        }
        const retried = await spawnVideoRejectionRetry(
          ctx,
          job,
          args.error,
        ).catch(() => false);
        if (retried) {
          ctx.invalidateQueries();
          return { ok: true as const };
        }
      }
      // When a video job's automatic retries were used and it still
      // failed, say so in the surfaced error — and say WHICH retry
      // shape was used (v50): a job that degraded after a 502 must not
      // be reported as "retried with identical input, still refused
      // by the safety check" (that was job 示例任务C's misleading
      // error text — the failure was an upstream outage, and the
      // retry that ran was not the retry the text described).
      let finalError = args.error;
      if (job && job.kind === "video") {
        try {
          const spec = JSON.parse(job.specJson || "{}") as {
            videoRetry?: {
              attempts?: unknown;
              degradedCount?: unknown;
              degradedRunNumber?: unknown;
              degradedSummary?: unknown;
            };
          };
          const vr = spec.videoRetry;
          const attempts =
            typeof vr?.attempts === "number" ? vr.attempts : 0;
          if (attempts > 0) {
            const degradedCount =
              typeof vr?.degradedCount === "number" ? vr.degradedCount : 0;
            const degradedRunNumber =
              typeof vr?.degradedRunNumber === "number"
                ? vr.degradedRunNumber
                : 0;
            const summary =
              typeof vr?.degradedSummary === "string" && vr.degradedSummary
                ? vr.degradedSummary
                : "脸部参考+整卡";
            if (isVideoUpstreamError(args.error)) {
              if (degradedCount > 0) {
                finalError = `${args.error}（服务端已降级重试 ${degradedCount} 次：第 ${degradedRunNumber} 次尝试起仅传${summary}、五段锁指令缩为最短锁脸指令，仍遇上游服务不可用、未产出视频文件）`;
              }
            } else if (degradedCount > 0) {
              finalError = `${args.error}（服务端已自动重试 ${attempts} 次，其中第 ${degradedRunNumber} 次尝试为 502 降级重试、仅传${summary}，仍未通过下游安全检查）`;
            } else {
              finalError = `${args.error}（服务端已按完全相同的提示词与图片自动重试 ${attempts} 次，仍未通过下游安全检查）`;
            }
          }
        } catch {
          // Audit record unreadable — surface the agent's error as-is.
        }
      }
      await db
        .update(schema.generationJobs)
        .set({ status: "error", error: finalError, updatedAt: new Date() })
        .where(
          and(
            eq(schema.generationJobs.id, args.jobId),
            inArray(schema.generationJobs.status, ["queued", "running"]),
          ),
        );
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listChatMessages: defineAction({
    description: "Lists a project's assistant chat history, oldest first.",
    request: z.object({
      projectId: z.string().min(1),
      limit: z.number().int().positive().max(200).default(100),
    }),
    response: z.object({
      messages: z.array(
        z.object({
          id: z.number(),
          role: z.enum(["user", "assistant"]),
          content: z.string(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.chatMessages)
        .where(eq(schema.chatMessages.projectId, args.projectId))
        .orderBy(asc(schema.chatMessages.id))
        .limit(args.limit);
      return {
        messages: rows.map((r) => ({
          id: r.id,
          role: r.role,
          content: r.content,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  assistantChat: defineAction({
    description:
      "Sends a message to the Muse canvas assistant (it can see the selected node context and optionally the selected image) and returns its reply plus an optional ready-to-generate prompt suggestion.",
    request: z.object({
      projectId: z.string().min(1),
      message: z.string().trim().min(1).max(4000),
      contextSummary: z.string().max(3000).default(""),
      selectedImageJpegBase64: z.string().max(6_000_000).optional(),
      selectedImageBlobKey: z.string().min(1).max(500).optional(),
    }),
    response: z.object({
      reply: z.string(),
      suggestedPrompt: z.string().nullable(),
      suggestedKind: z.enum(["image", "video"]).nullable(),
    }),
    privileged: [Privileged.readBlobImage],
    async handler(ctx, args) {
      // Resolve the attached image before anything is written, so a bad
      // blobKey fails the call without leaving an orphan user message.
      let selectedImage: InferenceImage | undefined;
      if (args.selectedImageBlobKey) {
        selectedImage = await imageFromBlobKey(
          ctx,
          args.selectedImageBlobKey,
        ).catch((e: unknown) => {
          throw new Error(
            `读取所选图片失败：${e instanceof Error ? e.message : "未知错误"}`,
          );
        });
      } else if (args.selectedImageJpegBase64) {
        selectedImage = {
          dataBase64: args.selectedImageJpegBase64,
          mimeType: "image/jpeg",
        };
      }
      const db = ctx.db<typeof schema>();
      const history = await db
        .select()
        .from(schema.chatMessages)
        .where(eq(schema.chatMessages.projectId, args.projectId))
        .orderBy(desc(schema.chatMessages.id))
        .limit(12);
      const historyText = history
        .reverse()
        .map((m) => `${m.role === "user" ? "用户" : "助手"}：${m.content}`)
        .join("\n");
      await db.insert(schema.chatMessages).values({
        projectId: args.projectId,
        role: "user",
        content: args.message,
      });

      const prompt = [
        args.contextSummary
          ? `当前画布上下文：\n${args.contextSummary}`
          : "当前画布上下文：（用户还没有选中节点）",
        historyText ? `\n最近对话：\n${historyText}` : "",
        `\n用户最新消息：${args.message}`,
        selectedImage
          ? "（附图是用户当前选中的图片节点内容，请结合图片回答。）"
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const result = await ctx.inference.complete(prompt, {
        system:
          "你是「无限画布」的内置创作助手，底层就是 Muse 本人。用简体中文回答，语气自然、具体、可执行，擅长视觉创作：帮用户打磨生图/生视频提示词、分析画面、规划画布上的创作流程。规则：如果用户想生成图片或视频、或明确要一条提示词，就在 suggestedPrompt 给出一条完整、可直接用于生成的提示词（把画面主体、风格、光线、构图写具体），并在 suggestedKind 标明 image 或 video；其他情况 suggestedPrompt 和 suggestedKind 都给 null。reply 里正常对话，不要把提示词再重复一遍。",
        schema: z.object({
          reply: z.string(),
          suggestedPrompt: z.string().nullable(),
          suggestedKind: z.enum(["image", "video"]).nullable(),
        }),
        images: selectedImage ? [selectedImage] : undefined,
      });

      await db.insert(schema.chatMessages).values({
        projectId: args.projectId,
        role: "assistant",
        content: result.reply,
      });
      ctx.invalidateQueries();
      return {
        reply: result.reply,
        suggestedPrompt: result.suggestedPrompt,
        suggestedKind: result.suggestedKind,
      };
    },
  }),

  clearChat: defineAction({
    description: "Clears a project's assistant chat history.",
    request: z.object({ projectId: z.string().min(1) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.chatMessages)
        .where(eq(schema.chatMessages.projectId, args.projectId));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  refreshGallery: defineAction({
    description:
      "Syncs the built-in reference gallery: downloads the six Chinese library indexes from the open-source ai-costume-gallery-zh repository (full data, no category filtering) and replaces the local gallery tables, preserving local original copies, the locally derived male-face library, and the 男性脸型 library imported from the user's AI hairstyle library.",
    request: z.object({}),
    response: z.object({
      ok: z.literal(true),
      total: z.number(),
      perGallery: z.array(
        z.object({
          gallery: z.string(),
          label: z.string(),
          count: z.number(),
        }),
      ),
      syncedAt: z.string(),
    }),
    async handler(ctx) {
      const all: GalleryRow[] = [];
      const perGallery: { gallery: string; label: string; count: number }[] =
        [];
      for (const src of GALLERY_SOURCES) {
        const res = await fetch(src.dataUrl);
        if (!res.ok) {
          throw new Error(
            `图库同步失败：「${src.label}」索引下载失败（HTTP ${res.status}），请稍后重试`,
          );
        }
        const raw: unknown = await res.json().catch(() => null);
        const rows = normalizeGallery(src, raw);
        if (rows.length === 0) {
          throw new Error(
            `图库同步失败：「${src.label}」索引内容异常，请稍后重试`,
          );
        }
        all.push(...rows);
        perGallery.push({ gallery: src.key, label: src.label, count: rows.length });
      }
      const db = ctx.db<typeof schema>();
      // Preserve the local-original mapping across an index re-sync:
      // the downloaded original bytes stay in blob storage under the same
      // deterministic key, so a row that comes back with the same id
      // keeps its local copy instead of falling back to the slow
      // upstream fetch.
      const prevLocal = await db
        .select({
          id: schema.galleryItems.id,
          localBlobKey: schema.galleryItems.localBlobKey,
        })
        .from(schema.galleryItems)
        .where(sql`${schema.galleryItems.localBlobKey} is not null`);
      const localById = new Map(
        prevLocal
          .filter((r) => r.localBlobKey)
          .map((r) => [r.id, r.localBlobKey as string]),
      );
      for (const r of all) {
        const kept = localById.get(r.id);
        if (kept) r.localBlobKey = kept;
      }
      // The derived male-face library (portrait-male) and the
      // 男性脸型 library (male-face, imported from the user's AI
      // hairstyle library) are local-only — neither has an upstream
      // index, so an index re-sync must not wipe them. Snapshot
      // their rows and re-insert them after the upstream rows land.
      const derivedRows = await db
        .select()
        .from(schema.galleryItems)
        .where(
          inArray(schema.galleryItems.gallery, ["portrait-male", "male-face"]),
        );
      await db.delete(schema.galleryItems);
      const statements: BatchItem<"sqlite">[] = all.map((r) =>
        db.insert(schema.galleryItems).values(r),
      );
      for (let i = 0; i < statements.length; i += 200) {
        const chunk = statements.slice(i, i + 200);
        const [first, ...rest] = chunk;
        if (first) await db.batch([first, ...rest]);
      }
      if (derivedRows.length > 0) {
        const derivedStatements: BatchItem<"sqlite">[] = derivedRows.map(
          (r) => db.insert(schema.galleryItems).values(r),
        );
        for (let i = 0; i < derivedStatements.length; i += 200) {
          const chunk = derivedStatements.slice(i, i + 200);
          const [first, ...rest] = chunk;
          if (first) await db.batch([first, ...rest]);
        }
      }
      const now = new Date();
      await db
        .insert(schema.galleryMeta)
        .values({ id: 1, syncedAt: now, itemCount: all.length })
        .onConflictDoUpdate({
          target: schema.galleryMeta.id,
          set: { syncedAt: now, itemCount: all.length },
        });
      ctx.invalidateQueries();
      return {
        ok: true as const,
        total: all.length,
        perGallery,
        syncedAt: now.toISOString(),
      };
    },
  }),

  listGallery: defineAction({
    description:
      "Searches the built-in reference gallery by library, category and keywords with pagination, returning items plus category/gallery facets and the last sync time.",
    request: z.object({
      gallery: z
        .enum([
          "costume",
          "costume-anime",
          "portrait",
          "pose",
          "depth",
          "anime",
          "portrait-male",
          "male-face",
        ])
        .nullable()
        .default(null),
      category: z.string().trim().max(40).default(""),
      query: z.string().trim().max(60).default(""),
      offset: z.number().int().min(0).default(0),
      limit: z.number().int().min(1).max(60).default(30),
    }),
    response: z.object({
      items: z.array(galleryItemShape),
      total: z.number(),
      categories: z.array(
        z.object({ name: z.string(), count: z.number() }),
      ),
      galleries: z.array(
        z.object({ key: z.string(), label: z.string(), count: z.number() }),
      ),
      syncedAt: z.string().nullable(),
      // Local-original coverage across the whole library (all
      // galleries, not just this page): how many of the originals
      // (PNG, plus the anime library's JPGs) already live in this
      // artifact's own blob storage.
      localCount: z.number(),
      originalTotal: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const conds = [];
      if (args.gallery)
        conds.push(eq(schema.galleryItems.gallery, args.gallery));
      if (args.category)
        conds.push(eq(schema.galleryItems.category, args.category));
      const tokens = args.query.split(/\s+/).filter(Boolean).slice(0, 5);
      for (const t of tokens) {
        const pat = `%${t}%`;
        conds.push(
          or(
            like(schema.galleryItems.title, pat),
            like(schema.galleryItems.tags, pat),
            like(schema.galleryItems.sourceId, pat),
            like(schema.galleryItems.category, pat),
            like(schema.galleryItems.promptText, pat),
          ),
        );
      }
      const where = conds.length > 0 ? and(...conds) : undefined;
      const totalRows = await db
        .select({ c: sql<number>`count(*)` })
        .from(schema.galleryItems)
        .where(where);
      const total = totalRows[0]?.c ?? 0;
      const rows = await db
        .select()
        .from(schema.galleryItems)
        .where(where)
        .orderBy(
          asc(schema.galleryItems.sortIndex),
          asc(schema.galleryItems.id),
        )
        .limit(args.limit)
        .offset(args.offset);
      const catRows = args.gallery
        ? await db
            .select({
              category: schema.galleryItems.category,
              c: sql<number>`count(*)`,
            })
            .from(schema.galleryItems)
            .where(eq(schema.galleryItems.gallery, args.gallery))
            .groupBy(schema.galleryItems.category)
        : [];
      const galRows = await db
        .select({
          gallery: schema.galleryItems.gallery,
          c: sql<number>`count(*)`,
        })
        .from(schema.galleryItems)
        .groupBy(schema.galleryItems.gallery);
      const counts = new Map(galRows.map((r) => [r.gallery, r.c]));
      const metaRows = await db.select().from(schema.galleryMeta).limit(1);
      const meta = metaRows[0];
      const items = await Promise.all(
        rows.map(async (r) => {
          // getUrl throws when the blob is absent from this store
          // (e.g. the file was removed out of band) — one missing
          // local copy must degrade to the remote URL, never take
          // down the whole gallery list.
          const localUrl = r.localBlobKey
            ? await ctx.blobs.getUrl(r.localBlobKey).catch(() => null)
            : null;
          return {
            id: r.id,
            gallery: r.gallery,
            sourceId: r.sourceId,
            title: r.title,
            category: r.category,
            tags: r.tags,
            promptText: r.promptText,
            // Derived male-face rows have no upstream URLs at all —
            // their image IS the local blob, so it doubles as the
            // thumbnail and the "original".
            thumbUrl: r.thumbUrl || localUrl || "",
            imageUrl: r.imageUrl || localUrl || "",
            sourceUrl: r.sourceUrl,
            localUrl,
          };
        }),
      );
      const localCounts = await galleryLocalCounts(ctx);
      return {
        items,
        total,
        categories: catRows
          .map((r) => ({ name: r.category, count: r.c }))
          .sort((a, b) => b.count - a.count),
        galleries: [
          ...GALLERY_SOURCES.map((s) => ({
            key: s.key as string,
            label: s.label,
            count: counts.get(s.key) ?? 0,
          })),
          // Locally derived male-face library (no upstream source).
          // Omitted entirely when empty (user deleted the group
          // 2026-12-08) so the group no longer appears; it returns
          // if new male faces are derived again.
          ...((counts.get("portrait-male") ?? 0) > 0
            ? [
                {
                  key: "portrait-male",
                  label: "男性脸型（衍生）",
                  count: counts.get("portrait-male") ?? 0,
                },
              ]
            : []),
          // 男性脸型： the user's AI hairstyle library portraits,
          // imported into blob storage by importMaleFaceLibrary.
          {
            key: "male-face",
            label: "男性脸型",
            count: counts.get("male-face") ?? 0,
          },
        ],
        syncedAt: meta?.syncedAt ? meta.syncedAt.toISOString() : null,
        localCount: localCounts.localCount,
        originalTotal: localCounts.originalTotal,
      };
    },
  }),

  importGalleryImage: defineAction({
    description:
      "Downloads one reference-gallery image into this artifact's own blob storage and registers it as an asset of the given project, so it can be placed on the canvas and used as a generation reference.",
    request: z.object({
      projectId: z.string().min(1),
      itemId: z.string().min(1).max(160),
    }),
    response: z.object({
      assetId: z.string(),
      blobKey: z.string(),
      url: z.string(),
      prompt: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.galleryItems)
        .where(eq(schema.galleryItems.id, args.itemId))
        .limit(1);
      const item = rows[0];
      if (!item) {
        throw new Error("这条图库素材不存在，可能图库刚同步过，刷新列表再试");
      }
      const safeId = item.id.replace(/[^a-zA-Z0-9._-]+/g, "-");
      const candidateKeys = ["png", "webp", "jpg", "gif"].map(
        (ext) => `gallery/${safeId}.${ext}`,
      );
      const existing = await db
        .select()
        .from(schema.assets)
        .where(
          and(
            eq(schema.assets.projectId, args.projectId),
            inArray(schema.assets.blobKey, candidateKeys),
          ),
        )
        .limit(1);
      const found = existing[0];
      if (found) {
        return {
          assetId: found.id,
          blobKey: found.blobKey,
          url: await ctx.blobs.getUrl(found.blobKey),
          prompt: found.prompt,
        };
      }
      // Local fast path (v68): the background localize job already
      // downloaded this original into the artifact's own blob
      // storage — register the asset against that blob directly, no
      // upstream fetch (the slow path the user complained about).
      // The head check guards a local copy whose file is missing
      // from this store: fall through to the remote fetch instead of
      // registering an asset that points at nothing.
      const localHead = item.localBlobKey
        ? await ctx.blobs.head(item.localBlobKey).catch(() => null)
        : null;
      if (item.localBlobKey && localHead) {
        const prompt = item.promptText || item.title;
        const assetId = crypto.randomUUID();
        await db.insert(schema.assets).values({
          id: assetId,
          projectId: args.projectId,
          kind: "image",
          blobKey: item.localBlobKey,
          prompt,
        });
        const url = await ctx.blobs.getUrl(item.localBlobKey);
        ctx.invalidateQueries();
        return { assetId, blobKey: item.localBlobKey, url, prompt };
      }
      if (!item.imageUrl) {
        // Local-only rows （男性脸型 / 衍生） have no remote original to
        // fall back to when their blob is missing from this store.
        throw new Error(
          "这条素材的本地图片缺失，请在图库面板里重新导入这一组再试",
        );
      }
      const res = await fetch(item.imageUrl);
      if (!res.ok) {
        throw new Error(
          `原图下载失败（HTTP ${res.status}），可以先点卡片上的「原图」确认源站状态`,
        );
      }
      const contentType = (res.headers.get("content-type") ?? "").split(";")[0]!.trim();
      if (!contentType.startsWith("image/")) {
        throw new Error("源站返回的不是图片，已取消导入");
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) throw new Error("原图为空，已取消导入");
      if (buf.length > 30_000_000) {
        throw new Error("原图过大（超过 30MB），已取消导入");
      }
      const ext = contentType.includes("png")
        ? "png"
        : contentType.includes("webp")
          ? "webp"
          : contentType.includes("gif")
            ? "gif"
            : "jpg";
      const blobKey = `gallery/${safeId}.${ext}`;
      await ctx.blobs.put(blobKey, buf, { contentType });
      if ((ext === "png" || ext === "jpg") && !item.localBlobKey) {
        // This on-demand import just paid the upstream download cost
        // for a PNG/JPG original — record it as the item's local copy
        // so every later import (any project) reads it locally. The
        // blob key built above is the same deterministic key the
        // localize job uses (gallery/<sanitized id>.<ext>).
        await db
          .update(schema.galleryItems)
          .set({ localBlobKey: blobKey })
          .where(eq(schema.galleryItems.id, item.id));
      }
      const prompt = item.promptText || item.title;
      const assetId = crypto.randomUUID();
      await db.insert(schema.assets).values({
        id: assetId,
        projectId: args.projectId,
        kind: "image",
        blobKey,
        prompt,
      });
      const url = await ctx.blobs.getUrl(blobKey);
      ctx.invalidateQueries();
      return { assetId, blobKey, url, prompt };
    },
  }),

  startGalleryLocalize: defineAction({
    description:
      "Starts (or resumes) the background job that downloads every ai-costume-gallery-zh original (PNG in five libraries, JPG in the anime library — 8,131 in total) into this artifact's own blob storage, so gallery imports stop waiting on the upstream CDN. Items already stored locally are skipped; a genuinely running job is returned as-is. A job that is only running on paper — its sequential downloader finished or died but the row never settled — is taken over: the old process is stopped, the old row is settled as superseded, its already-downloaded staged files are adopted (hardlinked) instead of re-downloaded, and a fresh sequential run queues everything still missing. A watcher task then keeps folding staged originals into blob storage until all 8,131 are stored, so progress no longer depends on the gallery panel being open.",
    request: z.object({
      // Test/partial runs only; omit to queue every original not
      // yet stored locally.
      limit: z.number().int().min(1).max(10000).optional(),
    }),
    response: z.object({
      job: galleryDownloadJobShape,
      alreadyLocal: z.number(),
      originalTotal: z.number(),
    }),
    privileged: [
      Privileged.writeGalleryManifestChunk,
      Privileged.startGalleryDownload,
      Privileged.stopGalleryDownload,
      Privileged.galleryDownloadStatus,
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
    ],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const counts = await galleryLocalCounts(ctx);
      // A job already running owns the queue — fold in its progress
      // and hand it back instead of starting a competing download.
      // UNLESS it is only running on paper (v72 takeover): its
      // downloader has finished or died but the row never settled
      // because ingestion was still draining a huge staged backlog
      // a few files per poll — job 354cef03 sat exactly like that
      // for 16 hours (downloader done at 7,130/7,600, row frozen at
      // 800), which blocked the sequential downloader from ever
      // taking over. A paper-running job is stopped, settled as
      // superseded, and replaced by a fresh sequential run below;
      // the new run adopts the old run's staged files (hardlinked
      // by the start handler) instead of re-downloading them.
      const latestRows = await db
        .select()
        .from(schema.galleryDownloadJobs)
        .orderBy(desc(schema.galleryDownloadJobs.createdAt))
        .limit(1);
      const latest = latestRows[0];
      let adoptFromJobId: string | undefined;
      if (latest && latest.status === "running") {
        const synced = await syncGalleryDownloadJob(ctx, latest);
        if (synced.row.status === "running") {
          const stalled =
            synced.lastProgressAt !== null &&
            Date.now() - new Date(synced.lastProgressAt).getTime() >
              30 * 60 * 1000;
          const downloaderGone =
            synced.downloaderState === "done" ||
            synced.downloaderState === "failed" ||
            synced.downloaderState === "unknown" ||
            stalled;
          if (!downloaderGone) {
            return {
              job: galleryDownloadJobToShape(synced.row),
              alreadyLocal: counts.localCount,
              originalTotal: counts.originalTotal,
            };
          }
          await ctx
            .executePrivileged(Privileged.stopGalleryDownload, {
              jobId: latest.id,
            })
            .catch(() => null);
          await db
            .update(schema.galleryDownloadJobs)
            .set({
              status: "error",
              error:
                "上一轮下载进程早已结束，但存入进度一直没跟上，这轮已被新的顺序下载接管（已下载到本地暂存的原图直接沿用，不重下）",
              updatedAt: new Date(),
            })
            .where(eq(schema.galleryDownloadJobs.id, latest.id));
          adoptFromJobId = latest.id;
        }
      }
      const pending = await db
        .select({
          id: schema.galleryItems.id,
          imageUrl: schema.galleryItems.imageUrl,
        })
        .from(schema.galleryItems)
        .where(isNull(schema.galleryItems.localBlobKey))
        .orderBy(
          asc(schema.galleryItems.gallery),
          asc(schema.galleryItems.sortIndex),
          asc(schema.galleryItems.id),
        );
      const originalPending = pending
        .map((r) => ({ ...r, ext: galleryOriginalExt(r.imageUrl) }))
        .filter(
          (r): r is typeof r & { ext: GalleryOriginalExt } => r.ext !== null,
        );
      const targets = args.limit
        ? originalPending.slice(0, args.limit)
        : originalPending;
      // Whatever the previous run managed to stage is adopted, not
      // re-downloaded (a settled error run can still hold staged
      // files the new queue needs).
      if (!adoptFromJobId && latest) adoptFromJobId = latest.id;
      const jobId = crypto.randomUUID();
      const now = new Date();
      await db.insert(schema.galleryDownloadJobs).values({
        id: jobId,
        status: "running",
        total: targets.length,
        downloaded: 0,
        failed: 0,
        syncedCount: 0,
        error: null,
        createdAt: now,
        updatedAt: now,
      });
      if (targets.length === 0) {
        await db
          .update(schema.galleryDownloadJobs)
          .set({ status: "done", updatedAt: new Date() })
          .where(eq(schema.galleryDownloadJobs.id, jobId));
        const rows = await db
          .select()
          .from(schema.galleryDownloadJobs)
          .where(eq(schema.galleryDownloadJobs.id, jobId))
          .limit(1);
        return {
          job: galleryDownloadJobToShape(rows[0]!),
          alreadyLocal: counts.localCount,
          originalTotal: counts.originalTotal,
        };
      }
      try {
        const CHUNK = 500;
        let totalChunks = 0;
        for (let i = 0; i < targets.length; i += CHUNK) {
          const chunk = targets.slice(i, i + CHUNK).map((r) => ({
            id: r.id,
            url: r.imageUrl,
            file: galleryStagingFileName(r.id, r.ext),
          }));
          await ctx.executePrivileged(
            Privileged.writeGalleryManifestChunk,
            { jobId, chunkIndex: totalChunks, entries: chunk },
          );
          totalChunks++;
        }
        await ctx.executePrivileged(Privileged.startGalleryDownload, {
          jobId,
          totalChunks,
          ...(adoptFromJobId ? { adoptFromJobId } : {}),
        });
      } catch (e) {
        const message =
          e instanceof Error ? e.message : "后台下载启动失败，请稍后重试";
        await db
          .update(schema.galleryDownloadJobs)
          .set({ status: "error", error: message, updatedAt: new Date() })
          .where(eq(schema.galleryDownloadJobs.id, jobId));
        throw new Error(message);
      }
      // Drain watcher (v72, same pattern as the face-swap watcher):
      // folding staged originals into blob storage only happens
      // inside an action call, so without a driver the backlog only
      // drains while the gallery panel happens to be open — that is
      // how the previous run's 7,130 staged files sat un-ingested
      // for 16 hours. The watcher keeps calling
      // getGalleryDownloadJob (each call folds another budget of
      // staged files) until everything is stored, starting the
      // follow-up run for whatever is still missing when a run
      // settles. If the spawn fails, panel polling still drives the
      // same sync — the watcher is a second driver, never the only
      // one.
      const watcherMessage = [
        `你是无限画布的图库本地化看守者，只完成下面这一件事，不要做任何其他事，不要向用户提问，不要生成任何文件。`,
        ``,
        `背景：图库原图本地化任务 ${jobId} 已在服务端后台启动（顺序下载，一张一张下；已下载的原图分批存入画布空间的 blob 存储）。把原图存入 blob 存储这一步只在动作 getGalleryDownloadJob 被调用时发生——你的工作是反复调用它，让存入持续推进，直到全部 ${counts.originalTotal} 张原图都存好为止。`,
        ``,
        `1. 调用 artifact 动作 "getGalleryDownloadJob"：artifact.invoke_action，slug 为 "wu-xian-hua-bu"，action_name 为 "getGalleryDownloadJob"，args 为 {}。记下返回的 localCount 和 originalTotal。`,
        `2. 若 localCount 大于等于 originalTotal：全部存完，你的工作完成，不要再调用任何动作。`,
        `3. 若返回的 job 还在 running：用 exec 跑 sleep 30 等约 30 秒，回到第 1 步。`,
        `4. 若 job 已结束（done 或 error）但 localCount 小于 originalTotal：调用 artifact 动作 "startGalleryLocalize"（args 为 {}）启动下一轮——它只会排还没存好的原图（含之前失败的），已存的不会重下；然后回到第 1 步继续看守。最多这样重启 6 次；若某一轮结束时 localCount 与上一轮结束时相比没有增加，就不要再重启，结束工作（剩下的失败项用户可在图库面板手动续传）。`,
        `5. 总共最多执行 200 次第 1 步的轮询；达到上限后最后再调用一次 getGalleryDownloadJob，然后结束，不要报错（用户打开图库面板时也会继续同步存入）。`,
      ].join("\n");
      if (!args.limit) {
        await ctx.agent
          .spawnTask(watcherMessage, {
            expectsAction: "getGalleryDownloadJob",
            dedupeKey: `gallery-drain-${jobId}`,
          })
          .catch(() => null);
      }
      const rows = await db
        .select()
        .from(schema.galleryDownloadJobs)
        .where(eq(schema.galleryDownloadJobs.id, jobId))
        .limit(1);
      ctx.invalidateQueries();
      return {
        job: galleryDownloadJobToShape(rows[0]!),
        alreadyLocal: counts.localCount,
        originalTotal: counts.originalTotal,
      };
    },
  }),

  getGalleryDownloadJob: defineAction({
    description:
      "Returns the latest gallery localize job with its progress folded in from the background downloader, plus the library-wide local-original coverage counts (PNG and anime JPG).",
    request: z.object({}),
    response: z.object({
      job: galleryDownloadJobShape.nullable(),
      localCount: z.number(),
      originalTotal: z.number(),
    }),
    privileged: [
      Privileged.galleryDownloadStatus,
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
    ],
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.galleryDownloadJobs)
        .orderBy(desc(schema.galleryDownloadJobs.createdAt))
        .limit(1);
      let job: GalleryDownloadJobRow | null = rows[0] ?? null;
      if (job && job.status === "running") {
        job = (await syncGalleryDownloadJob(ctx, job)).row;
      }
      const counts = await galleryLocalCounts(ctx);
      return {
        job: job ? galleryDownloadJobToShape(job) : null,
        localCount: counts.localCount,
        originalTotal: counts.originalTotal,
      };
    },
  }),

  importMaleFaceLibrary: defineAction({
    description:
      "Imports the user's AI hairstyle library into the canvas reference gallery as the 男性脸型 group: copies each of its 784 front-facing male portraits into this artifact's own blob storage and upserts one gallery row per portrait (m-number id, Chinese title, category and tags from the library catalog), in time-budgeted batches that resume where they left off and spawn a watcher to finish the rest.",
    request: z.object({
      // Test/partial runs only; omit to import everything still
      // missing (a watcher then drives the remaining batches).
      limit: z.number().int().min(1).max(784).optional(),
    }),
    response: z.object({
      ok: z.literal(true),
      imported: z.number(),
      failed: z.number(),
      stored: z.number(),
      total: z.number(),
      remaining: z.number(),
      done: z.boolean(),
    }),
    privileged: [Privileged.readMaleFacePortrait],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const total = MALE_FACE_CATALOG.length;
      const existing = await db
        .select({
          id: schema.galleryItems.id,
          localBlobKey: schema.galleryItems.localBlobKey,
        })
        .from(schema.galleryItems)
        .where(eq(schema.galleryItems.gallery, "male-face"));
      const localById = new Map(
        existing
          .filter((r) => r.localBlobKey)
          .map((r) => [r.id, r.localBlobKey as string]),
      );
      // A row only counts as stored when its blob is really in this
      // store — a copied database without its blobs must re-import,
      // never show 784 broken thumbnails.
      const verified = new Set<string>();
      const existingIds = [...localById.keys()];
      for (let i = 0; i < existingIds.length; i += 64) {
        const chunk = existingIds.slice(i, i + 64);
        const heads = await Promise.all(
          chunk.map((id) =>
            ctx.blobs.head(localById.get(id)!).catch(() => null),
          ),
        );
        chunk.forEach((id, j) => {
          if (heads[j]) verified.add(id);
        });
      }
      const deadline = Date.now() + 18_000;
      let imported = 0;
      let failed = 0;
      let firstError = "";
      let attempted = 0;
      for (let index = 0; index < total; index++) {
        const entry = MALE_FACE_CATALOG[index]!;
        const id = `male-face:${entry.m}`;
        if (verified.has(id)) continue;
        if (args.limit !== undefined && attempted >= args.limit) break;
        if (attempted > 0 && Date.now() > deadline) break;
        attempted++;
        try {
          const read = await ctx.executePrivileged(
            Privileged.readMaleFacePortrait,
            { index },
          );
          const buf = Buffer.from(read.dataBase64, "base64");
          if (
            buf.length === 0 ||
            buf[0] !== 0xff ||
            buf[1] !== 0xd8 ||
            buf[2] !== 0xff
          ) {
            throw new Error(`${entry.m} 不是有效的 JPG 图片`);
          }
          const blobKey = galleryLocalBlobKey(id, "jpg");
          await ctx.blobs.put(blobKey, buf, { contentType: "image/jpeg" });
          const row: GalleryRow = {
            id,
            gallery: "male-face",
            sourceId: entry.m,
            title: entry.title,
            category: entry.category,
            tags: entry.tags.join("、"),
            promptText: entry.prompt,
            // No remote URLs: the portrait lives in this artifact's
            // own blob storage (localBlobKey) and listGallery serves
            // the thumbnail/original from there.
            thumbUrl: "",
            imageUrl: "",
            sourceUrl: "",
            sortIndex: index,
            localBlobKey: blobKey,
          };
          await db
            .insert(schema.galleryItems)
            .values(row)
            .onConflictDoUpdate({
              target: schema.galleryItems.id,
              set: row,
            });
          verified.add(id);
          imported++;
        } catch (e) {
          failed++;
          if (!firstError) {
            firstError =
              e instanceof Error ? e.message : "发型库肖像读取失败";
          }
        }
      }
      const stored = verified.size;
      const remaining = total - stored;
      if (imported === 0 && failed > 0 && remaining > 0) {
        throw new Error(
          `男性脸型图库导入失败：${firstError}（已存 ${stored} / ${total} 张）`,
        );
      }
      if (remaining > 0 && args.limit === undefined) {
        // Watcher (same pattern as the gallery-localize drain): each
        // import call stores one time-budgeted batch, so a driver
        // keeps calling until all 784 portraits are in blob storage,
        // independent of the gallery panel being open.
        const watcherMessage = [
          `你是无限画布「男性脸型」图库导入的看守者，只完成下面这一件事，不要做任何其他事，不要向用户提问，不要生成任何文件。`,
          ``,
          `背景：发型库的 784 张男士正面肖像正在分批存入画布空间的 blob 存储，每次调用动作只存一批。你的工作是反复调用它，直到全部存完。`,
          ``,
          `1. 调用 artifact 动作 "importMaleFaceLibrary"：artifact.invoke_action，slug 为 "wu-xian-hua-bu"，action_name 为 "importMaleFaceLibrary"，args 为 {}。记下返回的 stored 和 done。`,
          `2. 若 done 为 true：全部存完，你的工作完成，不要再调用任何动作。`,
          `3. 若这次的 stored 和上一次调用返回的 stored 相同（没有进展）：停止，不要再调用。`,
          `4. 否则用 exec 跑 sleep 5 等约 5 秒，回到第 1 步。总共最多调用 60 次，达到上限就结束，不要报错。`,
        ].join("\n");
        await ctx.agent
          .spawnTask(watcherMessage, {
            expectsAction: "importMaleFaceLibrary",
            dedupeKey: "male-face-import",
          })
          .catch(() => null);
      }
      ctx.invalidateQueries();
      return {
        ok: true as const,
        imported,
        failed,
        stored,
        total,
        remaining,
        done: remaining === 0,
      };
    },
  }),

  deriveMalePortrait: defineAction({
    description:
      "Trial derivation of male face shapes from the portrait （脸型） library: takes one portrait-library item (the first one when sourceItemId is omitted), reads its face structure, and generates a male version in BOTH directions the user specified — 亚洲男性 and 欧美男性 — storing each as a row in the separate locally-derived portrait-male gallery under its direction category. The hairstyle is NOT inherited from the (female) source: each direction gets a concrete current men's hairstyle (reference: manforhimself.com/mens-hairstyles — textured crop / two-block / taper fade family for 亚洲男性， classic side part / textured quiff / taper fade family for 欧美男性）, and the 亚洲男性 version's eyes must be large and open, never narrow or squinting (user correction 2026-11-28). Idempotent per source item unless force is set: a source that already has both derived versions returns them instead of regenerating; force: true deletes and regenerates both versions (used to replace derivations made with superseded prompts).",
    request: z.object({
      // A gallery_items id from the portrait library (e.g.
      // "portrait:xxx"). Omit to trial-derive the first portrait item.
      sourceItemId: z.string().min(1).max(160).optional(),
      // Regenerate even when both derived versions already exist
      // (the old rows are replaced with freshly generated ones).
      force: z.boolean().default(false),
    }),
    response: z.object({
      ok: z.literal(true),
      sourceItemId: z.string(),
      sourceTitle: z.string(),
      // False when both versions already existed and nothing was
      // generated this call.
      created: z.boolean(),
      derived: z.array(
        z.object({
          id: z.string(),
          // 亚洲男性 / 欧美男性
          category: z.string(),
          title: z.string(),
          url: z.string(),
        }),
      ),
      note: z.string(),
    }),
    privileged: [Privileged.readBlobImage],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const sourceRows = args.sourceItemId
        ? await db
            .select()
            .from(schema.galleryItems)
            .where(eq(schema.galleryItems.id, args.sourceItemId))
            .limit(1)
        : await db
            .select()
            .from(schema.galleryItems)
            .where(eq(schema.galleryItems.gallery, "portrait"))
            .orderBy(
              asc(schema.galleryItems.sortIndex),
              asc(schema.galleryItems.id),
            )
            .limit(1);
      const source = sourceRows[0];
      if (!source) {
        throw new Error(
          args.sourceItemId
            ? "这条脸型素材不存在，可能图库刚同步过，刷新列表再试"
            : "脸型库是空的，先同步图库索引再衍生",
        );
      }
      if (source.gallery !== "portrait") {
        throw new Error("只能从脸型库的素材衍生男性脸型");
      }
      // Hairstyle + eye rules (user correction 2026-11-28: 「衍生的
      // 图片不行，发型你需要做出修改……男性发型参考
      // manforhimself.com/mens-hairstyles。注意：亚洲男性的眼睛要
      // 更大一点，不要眯眯眼」). The v73 prompts failed twice over:
      // the hairstyle was one vague clause ("简洁利落的短发") while
      // the vision description carried the source's (female)
      // hairstyle into the "keep this structure" block, so the
      // generated men kept long / feminine hair; and the Asian
      // direction literally asked for 眼型偏长 (long, narrow eyes),
      // which renders as squinting. Both directions below therefore
      // name ONE concrete, current men's hairstyle from the
      // reference site's directory (fades / crops / quiff / side
      // part families), forbid inheriting the source hairstyle, and
      // the Asian direction specifies large, fully open eyes with
      // an explicit no-squint ban.
      const directions = [
        {
          suffix: "M-AS",
          category: "亚洲男性",
          prompt:
            "东亚男性面部特征：鼻梁挺直但不过分高耸，颧骨与下颌线条利落，肤色自然均匀，黑色直发。眼睛【必须】大而明亮、完全睁开：眼裂宽大、双眼有神、虹膜完整可见，眼型圆润饱满——【严禁】眯眯眼、细长眼、半闭眼、单眼皮细缝眼，眼睛大小宁大勿小，这是硬性要求。发型【必须】是这一款当下流行的男士发型（参考 manforhimself.com/mens-hairstyles 的 textured crop / two-block 方向）：韩式两段式（two-block）纹理短碎盖——头顶保留约 5–7cm 的黑色直发，剪出清晰的碎发纹理层次、向前自然落下形成短碎刘海，发尾参差轻盈、不齐整不厚重；两侧与后脑做低位渐变（low taper fade）推短收干净，鬓角利落，发际线干净。整体是清爽利落的年轻东亚男士短发",
        },
        {
          suffix: "M-EU",
          category: "欧美男性",
          prompt:
            "欧美男性面部特征：眼窝较深邃、双眼皮明显，眼睛大而深邃、完全睁开、有神，鼻梁高挺立体，眉骨突出，下颌线分明硬朗，肤色自然，发色深棕。发型【必须】是这一款当下流行的男士发型（参考 manforhimself.com/mens-hairstyles 的 side part / textured quiff 方向）：经典侧分纹理 quiff——头顶保留约 7–10cm 长度，前额头发向上、向后梳起带自然蓬松的纹理弧度，一侧分出清晰的侧分线；两侧与后脑做中位渐变（mid taper fade）由短渐长衔接头顶，鬓角干净。整体是利落有型的欧美男士短发",
        },
      ] as const;
      const derivedIds = directions.map(
        (d) => `portrait-male:${source.sourceId}-${d.suffix}`,
      );
      const existingRows = await db
        .select()
        .from(schema.galleryItems)
        .where(inArray(schema.galleryItems.id, derivedIds));
      const existingById = new Map(existingRows.map((r) => [r.id, r]));
      const missing = args.force
        ? [...directions]
        : directions.filter(
            (d) =>
              !existingById.has(`portrait-male:${source.sourceId}-${d.suffix}`),
          );
      if (missing.length === 0) {
        const derived = await Promise.all(
          directions.map(async (d) => {
            const row = existingById.get(
              `portrait-male:${source.sourceId}-${d.suffix}`,
            )!;
            return {
              id: row.id,
              category: row.category,
              title: row.title,
              url: row.localBlobKey
                ? await ctx.blobs.getUrl(row.localBlobKey)
                : "",
            };
          }),
        );
        return {
          ok: true as const,
          sourceItemId: source.id,
          sourceTitle: source.title,
          created: false,
          derived,
          note: `「${source.title}」（${source.sourceId}）的男性版已经衍生过，亚洲男性、欧美男性两版都在「男性脸型」图库里，没有重复生成`,
        };
      }
      // The source face itself: prefer its local copy (all portrait
      // originals were localized); if it has none yet, fetch the
      // original once and record it as the local copy, same as
      // importGalleryImage does.
      let sourceBlobKey = source.localBlobKey;
      if (!sourceBlobKey) {
        const res = await fetch(source.imageUrl);
        if (!res.ok) {
          throw new Error(
            `原脸型图下载失败（HTTP ${res.status}），可以先点卡片上的「原图」确认源站状态`,
          );
        }
        const contentType = (res.headers.get("content-type") ?? "")
          .split(";")[0]!
          .trim();
        if (!contentType.startsWith("image/")) {
          throw new Error("源站返回的不是图片，已取消衍生");
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length === 0 || buf.length > 30_000_000) {
          throw new Error("原脸型图为空或过大，已取消衍生");
        }
        const ext = galleryOriginalExt(source.imageUrl);
        if (!ext) {
          throw new Error("原脸型图不是 PNG/JPG 原图，已取消衍生");
        }
        sourceBlobKey = galleryLocalBlobKey(source.id, ext);
        await ctx.blobs.put(sourceBlobKey, buf, { contentType });
        await db
          .update(schema.galleryItems)
          .set({ localBlobKey: sourceBlobKey })
          .where(eq(schema.galleryItems.id, source.id));
      }
      let refImage: InferenceImage;
      try {
        refImage = await imageFromBlobKey(ctx, sourceBlobKey);
      } catch (e) {
        throw new Error(
          `原脸型图读取失败，无法衍生：${e instanceof Error ? e.message : "未知错误"}`,
        );
      }
      // Read the face structure off the source image once; both
      // directions keep that structure and only masculinize +
      // apply their own regional features.
      let faceDescription = "";
      try {
        const vision = await ctx.inference.complete(
          "所附图片是一张脸型参考图。请用中文具体描述这张脸的骨骼结构特征：脸型轮廓（如鹅蛋脸/方脸/长脸及宽窄比例）、额头宽窄高低、眉骨、眼距（只写两眼之间的距离比例，不要描述眼睛的大小和形状）、鼻梁与鼻翼、唇厚薄、下巴与下颌线、颧骨、肤色。【不要】描述发型、发长、发色，也【不要】描述眼睛的大小、眼型或眼皮形态——发型和眼睛会在衍生时按男性标准重新设计，不沿用原图。只写可观察的结构特征，不要评价美丑，不要编造图里看不到的内容。",
          {
            schema: z.object({ description: z.string() }),
            images: [refImage],
          },
        );
        faceDescription = vision.description.trim();
      } catch {
        faceDescription = "";
      }
      const baseCountRows = await db
        .select({ c: sql<number>`count(*)` })
        .from(schema.galleryItems)
        .where(eq(schema.galleryItems.gallery, "portrait-male"));
      let sortIndex = baseCountRows[0]?.c ?? 0;
      const derived: {
        id: string;
        category: string;
        title: string;
        url: string;
      }[] = [];
      for (const d of directions) {
        const id = `portrait-male:${source.sourceId}-${d.suffix}`;
        const already = existingById.get(id);
        if (already && !args.force) {
          derived.push({
            id: already.id,
            category: already.category,
            title: already.title,
            url: already.localBlobKey
              ? await ctx.blobs.getUrl(already.localBlobKey)
              : "",
          });
          continue;
        }
        const prompt = [
          `男性面部特写肖像，AI 虚构人物，正面视角，影棚柔光，浅灰色纯色背景，五官与发型清晰，高清细节。`,
          `这张脸由一张脸型参考图衍生而来，必须保留原脸型的骨骼结构：脸型轮廓与宽窄比例、五官的相对位置与眼距、整体气质${faceDescription ? `——原脸结构：${faceDescription}` : ""}。注意：只保留骨骼结构，【不】保留原图的发型和眼睛形态——这两项按下文的男性标准重新设计，覆盖原图。`,
          `发型【最高优先级】：完全不要沿用参考图的发型（原图是女性发型：长发、女性刘海、披肩发等一律禁止出现），也不要光头、寸头或模糊的「普通短发」；必须严格按下文方向段落里写明的那一款男士发型来画，长度、刘海走向、两侧渐变方式都要对得上。画面里不出现任何发饰、发夹、耳环。`,
          `在此基础上把五官男性化：眉骨更突出、眉毛更浓密平直，下颌线更分明，鼻梁更挺直，唇形更薄、唇色更淡，去掉一切女性化妆容与饰品。`,
          d.prompt,
        ].join("\n");
        let media: Awaited<ReturnType<typeof ctx.tool.generate_media>>;
        try {
          media = await ctx.tool.generate_media(prompt, {
            orientation: "portrait",
          });
        } catch (e) {
          throw new Error(
            `${d.category}版生成失败：${e instanceof Error ? e.message : "未知错误"}`,
          );
        }
        const title = `${d.category}脸型 · 衍生自 ${source.sourceId}`;
        if (already) {
          // force regeneration: drop the superseded row so the new
          // image replaces it under the same id.
          await db
            .delete(schema.galleryItems)
            .where(eq(schema.galleryItems.id, id));
        }
        await db.insert(schema.galleryItems).values({
          id,
          gallery: "portrait-male",
          sourceId: `${source.sourceId}-${d.suffix}`,
          title,
          category: d.category,
          tags: [d.category, "男性脸型", source.tags, `衍生自 ${source.sourceId}`]
            .filter(Boolean)
            .join("、"),
          promptText: prompt,
          thumbUrl: "",
          imageUrl: "",
          sourceUrl: source.sourceUrl,
          sortIndex: sortIndex++,
          localBlobKey: media.blobKey,
        });
        derived.push({
          id,
          category: d.category,
          title,
          url: await ctx.blobs.getUrl(media.blobKey),
        });
      }
      ctx.invalidateQueries();
      return {
        ok: true as const,
        sourceItemId: source.id,
        sourceTitle: source.title,
        created: true,
        derived,
        note: args.force
          ? `已按新标准重新衍生「${source.title}」（${source.sourceId}）：发型换成明确的男士发型（亚洲版韩式两段式纹理短碎盖＋低渐变，欧美版侧分纹理 quiff＋中渐变），亚洲版眼睛加大、完全睁开不眯眼；旧图已被新图替换，在图库面板的「男性脸型」标签页里查看`
          : `已用脸型库「${source.title}」（${source.sourceId}）试验衍生：亚洲男性、欧美男性两版都已存入图库新分类「男性脸型（衍生）」，在图库面板的「男性脸型」标签页里按分类查看`,
      };
    },
  }),

  deleteDerivedMalePortraitGallery: defineAction({
    description:
      "Deletes the locally derived male-face gallery （男性脸型（衍生）, gallery key portrait-male) entirely: removes its gallery rows and their stored images, leaving every other gallery and all canvas content untouched; a stored image still referenced by a canvas asset is kept so canvas nodes never break.",
    request: z.object({}),
    response: z.object({
      ok: z.literal(true),
      deletedRows: z.number(),
      deletedBlobs: z.number(),
      keptBlobs: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.galleryItems)
        .where(eq(schema.galleryItems.gallery, "portrait-male"));
      // The two images the user asked to delete on 2026-12-08 are
      // named explicitly as well, so their files are removed even
      // when the row-deleting migration has already run before this
      // action (post-submit) gets to read the rows.
      const blobKeys = new Set<string>([
        "generated/9705acbd-947e-471a-a898-8864f3f45012.webp",
        "generated/6adf188e-35af-4b6d-8a53-3745b74a21b2.webp",
      ]);
      for (const r of rows) {
        if (r.localBlobKey) blobKeys.add(r.localBlobKey);
      }
      await db
        .delete(schema.galleryItems)
        .where(eq(schema.galleryItems.gallery, "portrait-male"));
      let deletedBlobs = 0;
      let keptBlobs = 0;
      for (const blobKey of blobKeys) {
        // importGalleryImage registers canvas assets against the
        // gallery blob directly — never pull a file out from under
        // a canvas node.
        const refs = await db
          .select({ id: schema.assets.id })
          .from(schema.assets)
          .where(eq(schema.assets.blobKey, blobKey))
          .limit(1);
        if (refs.length > 0) {
          keptBlobs++;
          continue;
        }
        const head = await ctx.blobs.head(blobKey).catch(() => null);
        if (!head) continue;
        await ctx.blobs.delete(blobKey).catch(() => undefined);
        deletedBlobs++;
      }
      ctx.invalidateQueries();
      return {
        ok: true as const,
        deletedRows: rows.length,
        deletedBlobs,
        keptBlobs,
      };
    },
  }),

  deleteHairstyleGallery: defineAction({
    description:
      "Deletes the 男性发型 reference gallery (gallery key hairstyle) entirely: removes its gallery rows and their stored local image copies, leaving every other gallery and all canvas content untouched; a stored image still referenced by a canvas asset is kept so canvas nodes never break. Idempotent — a second run deletes nothing.",
    request: z.object({}),
    response: z.object({
      ok: z.literal(true),
      deletedRows: z.number(),
      deletedBlobs: z.number(),
      keptBlobs: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      // "hairstyle" is no longer a schema enum value (the group was
      // removed 2026-12-08 at the user's direction), so match the
      // stored rows with raw SQL.
      const rows = await db
        .select({
          id: schema.galleryItems.id,
          localBlobKey: schema.galleryItems.localBlobKey,
        })
        .from(schema.galleryItems)
        .where(sql`${schema.galleryItems.gallery} = 'hairstyle'`);
      const blobKeys = new Set<string>();
      for (const r of rows) {
        if (r.localBlobKey) blobKeys.add(r.localBlobKey);
        // The deterministic local-copy key importGalleryImage and
        // the localize job share, in case a copy exists whose row
        // never recorded it.
        blobKeys.add(
          `gallery/${r.id.replace(/[^a-zA-Z0-9._-]+/g, "-")}.jpg`,
        );
      }
      await db
        .delete(schema.galleryItems)
        .where(sql`${schema.galleryItems.gallery} = 'hairstyle'`);
      // Never pull a file out from under a canvas node:
      // importGalleryImage registers canvas assets against the
      // gallery blob directly.
      const referenced = new Set<string>();
      const keys = [...blobKeys];
      for (let i = 0; i < keys.length; i += 200) {
        const refs = await db
          .select({ blobKey: schema.assets.blobKey })
          .from(schema.assets)
          .where(inArray(schema.assets.blobKey, keys.slice(i, i + 200)));
        for (const r of refs) referenced.add(r.blobKey);
      }
      let deletedBlobs = 0;
      let keptBlobs = 0;
      const toDelete = keys.filter((k) => {
        if (referenced.has(k)) {
          keptBlobs++;
          return false;
        }
        return true;
      });
      for (let i = 0; i < toDelete.length; i += 50) {
        const results = await Promise.all(
          toDelete.slice(i, i + 50).map(async (blobKey) => {
            const head = await ctx.blobs.head(blobKey).catch(() => null);
            if (!head) return false;
            await ctx.blobs.delete(blobKey).catch(() => undefined);
            return true;
          }),
        );
        deletedBlobs += results.filter(Boolean).length;
      }
      ctx.invalidateQueries();
      return {
        ok: true as const,
        deletedRows: rows.length,
        deletedBlobs,
        keptBlobs,
      };
    },
  }),

  planWorkflow: defineAction({
    description:
      "Director mode (from DramaClaw's Xia Director): turns a one-paragraph creative brief into a planned canvas workflow — typed nodes with prompts and the edges between them — for the user to review and lay onto the canvas. Reads the project's template library first: nodes depicting a registered character/scene/prop carry its template image (for a character, its character card) for canvas layout, and prompts refer to it by name — the look itself is locked by the template image at generation time, never by description text.",
    request: z.object({
      projectId: z.string().min(1),
      brief: z.string().trim().min(1).max(2000),
      contextSummary: z.string().max(3000).default(""),
    }),
    response: z.object({ plan: workflowPlanOutShape }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.chatMessages).values({
        projectId: args.projectId,
        role: "user",
        content: `【导演模式】${args.brief}`,
      });
      // Template library first: names in the brief that match a
      // registered template carry its template image into the layout.
      const identities = await loadIdentities(ctx, args.projectId);
      const libraryBlock = identityLibraryBlock(identities);
      const matched = identities.filter((i) => args.brief.includes(i.name));
      const result = await ctx.inference.complete(
        [
          args.contextSummary
            ? `当前画布上下文：\n${args.contextSummary}`
            : "当前画布是空的。",
          libraryBlock ? `\n${libraryBlock}` : "",
          `\n创作简报：${args.brief}`,
          `\n请把这个简报规划成一套可以在节点画布上执行的工作流。`,
        ]
          .filter(Boolean)
          .join("\n"),
        {
          system:
            "你是一位短剧/短视频导演兼工作流规划师，工作方式类似 DramaClaw 的「夏导演」：把一句话简报拆成一条可执行的节点流水线。规则：nodes 给 4–10 个节点，key 用简短英文或拼音（如 brief、char1、shot1、video1）；type 只能是 text（剧本/设定/提示词文本）、image（生成图片）、video（生成视频）；每个节点的 prompt 写完整、具体、可直接用于生成（图片/视频节点）或作为内容文本（text 节点）；edges 表达依赖与数据流向：设定/剧本 text 节点连到用它的 image 节点，首帧 image 节点连到对应的 video 节点；title 用简短中文；summary 用一两句中文说明这套工作流的思路。只规划真正服务于简报的节点，不要凑数。" +
            (identities.length > 0
              ? "\n模板库规则（最高优先级）：简报里出现的人名/场景名/道具名若与模板库同名，必须为它建一个设定 text 节点，prompt 只写它的名字与「形象以其角色卡/模板图为准」；每一个出现该模板的图片节点和视频节点，prompt 里只写它的名字、动作与画面内容，不得另编它的外貌/发型/服装/环境文字——形象由生成时直传的模板图锁定。若简报明确给该角色写了与模板图不同的装扮，以简报为准，并在 summary 里逐字写明「「X」与模板库不一致，已按 brief 覆盖」（X 换成该模板名）。简报里出现、但模板库里没有的新角色，按常规新编，并在 summary 里注明「「X」是新角色（不在模板库），建议确认后生成角色卡入库」。"
              : ""),
          schema: workflowPlanShape,
        },
      );
      const seen = new Set<string>();
      const baseNodes = result.nodes
        .filter((n) => n.key.trim() && n.prompt.trim())
        .filter((n) => {
          if (seen.has(n.key)) return false;
          seen.add(n.key);
          return true;
        })
        .slice(0, 10)
        .map((n) => ({
          key: n.key.slice(0, 24),
          type: n.type,
          title: (n.title || n.key).slice(0, 40),
          prompt: n.prompt.slice(0, 2000),
        }));
      if (baseNodes.length === 0) {
        throw new Error("导演没能规划出可用工作流，换个更具体的简报再试");
      }
      // Deterministic template alignment on top of the model's plan:
      // nodes depicting a matched template carry its template image for
      // the canvas layout (the client wires it in as the reference);
      // prompts themselves stay the model's — no description text is
      // injected, because there is none (v26).
      const summaryRaw = result.summary;
      const overriddenIds = new Set(
        matched
          .filter(
            (i) => summaryRaw.includes(i.name) && summaryRaw.includes("覆盖"),
          )
          .map((i) => i.id),
      );
      const active = matched.filter((i) => !overriddenIds.has(i.id));
      const refByIdentity = new Map<string, IdentityRef>();
      for (const identity of active) {
        refByIdentity.set(identity.id, await toIdentityRef(ctx, identity));
      }
      const nodes: z.infer<typeof workflowPlanOutShape>["nodes"] = [];
      for (const n of baseNodes) {
        let identityRef: IdentityRef | null = null;
        for (const identity of active) {
          const mentioned =
            n.title.includes(identity.name) || n.prompt.includes(identity.name);
          if (!mentioned) continue;
          if (!identityRef) identityRef = refByIdentity.get(identity.id) ?? null;
        }
        nodes.push({ ...n, identityRef });
      }
      // A matched template the model forgot to give a setting node gets
      // one injected, wired to every node that depicts it; the node
      // carries the template image and a one-line note.
      const injectedEdges: { from: string; to: string }[] = [];
      active.forEach((identity, idx) => {
        const hasSetting = nodes.some(
          (n) => n.type === "text" && n.prompt.includes(identity.name),
        );
        if (hasSetting) return;
        if (nodes.length >= 12) return;
        const key = `identity${idx + 1}`.slice(0, 24);
        if (nodes.some((n) => n.key === key)) return;
        nodes.push({
          key,
          type: "text",
          title:
            `${IDENTITY_KIND_LABEL[identity.kind]}模板 · ${identity.name}`.slice(0, 40),
          prompt:
            `${identity.name}：形象以其${identity.kind === "character" ? "角色卡" : "模板图"}为准（生成时模板图会作为图片输入直传，提示词不要另编外貌）`.slice(0, 2000),
          identityRef: refByIdentity.get(identity.id) ?? null,
        });
        for (const n of nodes) {
          if (n.key === key || n.type === "text") continue;
          if (
            n.title.includes(identity.name) ||
            n.prompt.includes(identity.name)
          ) {
            injectedEdges.push({ from: key, to: n.key });
          }
        }
      });
      const keys = new Set(nodes.map((n) => n.key));
      const edges = [
        ...result.edges.filter(
          (e) => keys.has(e.from) && keys.has(e.to) && e.from !== e.to,
        ),
        ...injectedEdges,
      ].slice(0, 24);
      // Summary notes: matched templates the model didn't mention get an
      // explicit note that their template image was attached.
      let summary = summaryRaw;
      for (const identity of active) {
        if (!summary.includes(identity.name)) {
          summary += ` 已挂上模板库「${identity.name}」的模板图。`;
        }
      }
      const plan = {
        title: (result.title || "导演工作流").slice(0, 60),
        summary: summary.slice(0, 500),
        nodes,
        edges,
      };
      await db.insert(schema.chatMessages).values({
        projectId: args.projectId,
        role: "assistant",
        content: `已按简报规划工作流「${plan.title}」：${plan.summary}（共 ${nodes.length} 个节点，已在助手面板中待你确认铺到画布）`,
      });
      ctx.invalidateQueries();
      return { plan };
    },
  }),

  structureScript: defineAction({
    description:
      "Series pipeline (from DramaClaw's XiaJi): structures a pasted script or story into characters, scenes and a shot-by-shot storyboard, each shot carrying a first-frame image prompt and a video prompt ready to lay onto the canvas. When projectId is given, the project's template library is read first: shots depicting a registered character/scene carry its template image (character card) as identityRefs so the canvas layout wires the card in as the generation reference.",
    request: z.object({
      script: z.string().trim().min(10).max(12000),
      styleText: z.string().trim().max(500).default(""),
      title: z.string().trim().max(60).default(""),
      projectId: z.string().min(1).optional(),
    }),
    response: z.object({ storyboard: storyboardOutShape }),
    async handler(ctx, args) {
      const identities = await loadIdentities(ctx, args.projectId);
      const libraryBlock = identityLibraryBlock(identities);
      const result = await ctx.inference.complete(
        [
          args.title ? `作品名：《${args.title}》` : "",
          args.styleText
            ? `全片统一视觉风格（必须落实到每个镜头的 imagePrompt 和 videoPrompt 里）：${args.styleText}`
            : "未指定统一风格，请按题材选择合适的电影感视觉风格，并全片保持一致。",
          libraryBlock ? `\n${libraryBlock}` : "",
          `\n剧本 / 故事原文：\n${args.script}`,
        ]
          .filter(Boolean)
          .join("\n"),
        {
          system:
            "你是一位短剧分镜师，工作方式类似 DramaClaw 的 Series 流水线：把剧本结构化成可生产的资产与分镜。规则：characters 提取主要角色（name + 一段可直接用于生图的外貌/服装/气质描述，全片保持同一描述以便角色一致）；scenes 提取主要场景（name + 环境描述）；shots 把剧本拆成镜头，每个镜头只包含一个机位能拍完的内容，一般 8–16 个、最多 20 个；每个镜头给 scene（所属场景名）、shotSize（景别，如远景/全景/中景/近景/特写）、camera（运镜，如固定/缓慢推近/环绕/手持跟拍）、visual（一句话画面内容）、dialogue（该镜头的台词或旁白，没有就给空字符串）、durationSec（建议时长秒数，3–10）、imagePrompt（首帧生图提示词：写全角色外貌、场景、景别、光线、风格，具体可直接生成）、videoPrompt（图生视频提示词）。logline 用一句话概括全片。全部用简体中文。漫剧一致性规则（必须遵守）：人物的长相与服装由角色卡模板图锁定——出场角色若在模板库里有角色卡，imagePrompt 只写角色名、场景、景别、动作、光线与风格，不要写它的外貌/服装文字（生成时角色卡会作为图片输入直传，文字另编只会和卡打架）；不在模板库的新角色，imagePrompt 才写全外貌/服装描述。videoPrompt 只写主体动作、镜头运动与节奏氛围，严禁出现任何外貌、发型、发色、眼镜、服装款式/颜色/材质、身材体型的描述——长相与服装由首帧图和角色卡锁定，写进 videoPrompt 只会让视频模型照着文字把人重画一遍。结构化分镜（每镜必填）：lighting（本镜灯光设计：光源、方向、色温、氛围）、artDirection（本镜美术：场景陈设、道具、主色调）、vfx（本镜特效，没有就写「无」）、subtitleZh / subtitleEn（字幕层，与画面提示词完全解耦：本镜要烧录的字幕中文一行、英文一行，取自台词或旁白，没有台词就给空字符串；字幕文字绝不写进 imagePrompt / videoPrompt）。palette：给全片美术方向定 4–8 个 hex 色值（如 #1a2b3c），全片镜头配色都从这组色里取。" +
            (identities.length > 0
              ? "\n模板库规则（最高优先级）：剧本中的角色/场景若与模板库同名，characters/scenes 的 name 必须与库里完全一致（服务端会据此挂上它的角色卡/模板图）；这些角色的 description 写一句「形象以角色卡为准」即可，不要另编外貌或环境。"
              : ""),
          schema: storyboardShape,
        },
      );
      const matchIdentity = (
        kind: IdentityLite["kind"],
        name: string,
      ): IdentityLite | undefined =>
        identities.find(
          (i) =>
            i.kind === kind &&
            (i.name === name || name.includes(i.name) || i.name.includes(name)),
        );
      const characters: z.infer<typeof storyboardOutShape>["characters"] =
        await Promise.all(
          result.characters.slice(0, 8).map(async (c) => {
            const name = c.name.slice(0, 40);
            const identity = matchIdentity("character", name);
            return {
              name,
              description: (identity
                ? "形象以角色卡为准"
                : c.description
              ).slice(0, 600),
              identityRef: identity ? await toIdentityRef(ctx, identity) : null,
            };
          }),
        );
      const scenes: z.infer<typeof storyboardOutShape>["scenes"] =
        await Promise.all(
          result.scenes.slice(0, 8).map(async (s) => {
            const name = s.name.slice(0, 40);
            const identity = matchIdentity("scene", name);
            return {
              name,
              description: (identity
                ? "环境以模板图为准"
                : s.description
              ).slice(0, 600),
              identityRef: identity ? await toIdentityRef(ctx, identity) : null,
            };
          }),
        );
      const charIdentities = identities.filter((i) => i.kind === "character");
      const sceneIdentities = identities.filter((i) => i.kind === "scene");
      const shots: z.infer<typeof storyboardOutShape>["shots"] =
        await Promise.all(
          result.shots.slice(0, 20).map(async (s) => {
            let imagePrompt = s.imagePrompt.slice(0, 2000);
            const refs: IdentityRef[] = [];
            const seenRef = new Set<string>();
            const addRef = async (identity: IdentityLite) => {
              if (seenRef.has(identity.id)) return;
              seenRef.add(identity.id);
              refs.push(await toIdentityRef(ctx, identity));
            };
            for (const identity of charIdentities) {
              const mentioned =
                s.visual.includes(identity.name) ||
                s.imagePrompt.includes(identity.name);
              if (!mentioned) continue;
              await addRef(identity);
            }
            for (const identity of sceneIdentities) {
              if (s.scene !== identity.name && !s.scene.includes(identity.name)) {
                continue;
              }
              if (identity.refBlobKey) await addRef(identity);
            }
            // Motion-only rule, enforced deterministically: strip any
            // setting-description text the model pasted into the video
            // prompt. If stripping empties it, fall back to a template
            // built from the shot's camera + visual action only.
            const settingTexts = [
              ...characters.map((c) => c.description),
              ...scenes.map((sc) => sc.description),
            ];
            const leak = stripDescriptionLeak(
              s.videoPrompt.slice(0, 2000),
              settingTexts,
            );
            const videoPrompt = leak.text
              ? leak.text.slice(0, 2000)
              : `${s.camera.slice(0, 30)}，主体按画面内容自然动作，节奏平稳`.slice(
                  0,
                  2000,
                );
            return {
              scene: s.scene.slice(0, 40),
              shotSize: s.shotSize.slice(0, 20),
              camera: s.camera.slice(0, 30),
              visual: s.visual.slice(0, 400),
              dialogue: s.dialogue.slice(0, 400),
              durationSec: Math.min(
                15,
                Math.max(2, Math.round(s.durationSec) || 5),
              ),
              imagePrompt,
              videoPrompt,
              lighting: s.lighting.slice(0, 300),
              artDirection: s.artDirection.slice(0, 300),
              vfx: s.vfx.slice(0, 200),
              subtitleZh: s.subtitleZh.slice(0, 200),
              subtitleEn: s.subtitleEn.slice(0, 300),
              videoPromptCleaned: leak.cleaned,
              identityRefs: refs.filter((r) => r.refBlobKey),
            };
          }),
        );
      const storyboard = {
        title: (args.title || result.title || "未命名短剧")
          .replace(/^《+|》+$/g, "")
          .slice(0, 60),
        logline: result.logline.slice(0, 300),
        palette: (result.palette ?? [])
          .map((c) => c.trim())
          .filter((c) => /^#[0-9a-fA-F]{6}$/.test(c))
          .slice(0, 8),
        characters,
        scenes,
        shots,
      };
      if (storyboard.shots.length === 0) {
        throw new Error("没能从这段文字里拆出分镜，换一段更完整的剧本再试");
      }
      return { storyboard };
    },
  }),

  generateManual: defineAction({
    description:
      "Generates one episode's 导演手册 (director's manual) from the episode's story/script text plus the project's template library — the production-document layer adapted from ai-manju-skills' 分集导演手册 format to this canvas: an episode asset list (code / kind / name / source identity id / 不变锚点 — registered library assets keep their canvas asset IDs CHR-/SCN-/PRP-/FX-XXXXXX and their card anchors), a shot table (each shot: A段 storyboard-image prompt following the canvas's existing storyboard rules, B段 video prompt split into timed segments in the canvas's own [CODE] reference format — never the source repo's {{Mixed N}} syntax — lip-sync flag, first-frame code KF-NN, 站位声明 with the 180° axis + 位移链， and the 段缝接法 D-lock seam to the next shot), and the default continuity checklist. With 打戏模式 on (combatEnabled, intensity R1/R2/R3, R1 写实克制 default), fight shots are written and checked by the manju-laoli-skill combat rules (11-ring power chain, 起-爆-顿-收， hit-stop, camera-behaviour lock, defence states, no-static-performance rule) and B段 gore wording is rewritten through the safety-translation dictionary into compliant force descriptions — the content itself becomes compliant; the downstream service's own safety check stays the final judge. Server-side post-processing guarantees two measured fixes: every shot's characterCodes/propCodes/sceneCode list ALL assets that actually appear in that shot's prompts, and A/B段 prompts reference every asset by [CODE] only, never by common name. Aspect, target duration and shot count come from the caller's actual node/project values, never from hardcoded defaults. The returned manual also carries the server's automatic continuity-check results. Self-check gate: the manual is returned ONLY once every deterministic check passes (the five base items + asset-codes-complete + code-refs-b + positions-axis + the four pre-feed machine checks when combat is on) — failing shots are first repaired deterministically (segment re-tiling, duration calibration, state clamping, unknown-code cleanup, hit-stop completion, static-word replacement, adjacent-shot camera change, code-reference normalization), then rewritten by the model in at most 2 bounded rounds with a full re-check after each round; a manual that still fails is NOT delivered — the action throws an error naming each failed item instead of returning a manual that carries fail marks as if it had passed. The manual is only an input layer: per-shot keyframes and videos still run through the existing generateKeyframeDirect / startGenerationJob channels unchanged.",
    request: z.object({
      projectId: z.string().min(1),
      scriptText: z.string().trim().min(10).max(12000),
      episodeTitle: z.string().trim().max(60).default(""),
      styleText: z.string().trim().max(500).default(""),
      aspect: z.enum(["square", "landscape", "portrait"]).default("landscape"),
      // The episode's target length and desired shot count, taken from
      // the manual node's own settings — optional: when absent the
      // model derives them from the script itself.
      targetDurationSec: z.number().int().min(10).max(3600).optional(),
      shotCount: z.number().int().min(1).max(30).optional(),
      // 打戏模式 + 动作强度档，取自手册节点自己的设置；默认关、R1。
      combatEnabled: z.boolean().default(false),
      combatIntensity: z.enum(["R1", "R2", "R3"]).default("R1"),
    }),
    response: z.object({
      manual: manualShape,
      checks: z.array(
        z.object({
          key: z.string(),
          label: z.string(),
          status: z.enum(["pass", "fail", "na"]),
          detail: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const identities = await loadIdentities(ctx, args.projectId);
      const aspectText =
        args.aspect === "portrait"
          ? "竖版"
          : args.aspect === "landscape"
            ? "横版"
            : "方形";
      const libraryLines = identities.map(
        (i) =>
          `- 编号 ${assetIdForIdentity(i)}｜${IDENTITY_KIND_LABEL[i.kind]}「${i.name}」｜identityId=${i.id}${i.refBlobKey ? "｜有模板图（生成时直传锁形象）" : "｜暂无模板图"}${i.anchors.length > 0 ? `｜不变锚点：${i.anchors.join("、")}` : "｜不变锚点：未登记"}`,
      );
      const result = await ctx.inference.complete(
        [
          args.episodeTitle ? `本集标题：《${args.episodeTitle}》` : "",
          `画幅：${aspectText}（取自本集手册节点的实际设置，全集统一，A 段提示词里写明）`,
          args.targetDurationSec
            ? `本集目标时长：约 ${args.targetDurationSec} 秒（各镜时长之和要对上）`
            : "本集目标时长：未设定，按剧本内容定各镜时长",
          args.shotCount
            ? `期望镜数：${args.shotCount} 镜`
            : "镜数：按剧本内容拆，一镜只包含一个机位能拍完的内容",
          args.styleText
            ? `全片统一视觉风格（画布现有风格定调，必须落实到每镜 A 段提示词）：${args.styleText}`
            : "未指定统一风格：按题材选合适的电影感视觉风格，全集保持一致，并写进 styleText 字段",
          args.combatEnabled
            ? `打戏模式：已开启，动作强度档 ${args.combatIntensity}（${args.combatIntensity === "R1" ? "R1 写实克制：真实格斗招式、真实发力与受力，人体极限内" : args.combatIntensity === "R2" ? "R2 强化动作：幅度与速度强化，仍守现实物理与受力反馈" : "R3 夸张表现：表现力夸张，但受力描写仍走安全转译、不写血腥"}）。本集打戏镜必须按系统提示里的打戏规则写 B 段。`
            : "打戏模式：未开启，按普通剧情镜写。",
          libraryLines.length > 0
            ? `\n本项目模板库已登记的资产（资产清单里必须沿用这些编号与名字；剧本用到它们时不要新编编号）：\n${libraryLines.join("\n")}`
            : "\n本项目模板库暂无已登记资产：资产清单按剧本内容新建，编号留空，服务端会分配本集编号。",
          `\n本集故事 / 剧本原文：\n${args.scriptText}`,
        ]
          .filter(Boolean)
          .join("\n"),
        {
          system:
            "你是一位 AI 漫剧分集导演，负责把一集剧本写成可直接生产的「导演手册」，结构沿用企划案→资产库→分集剧本→分集导演手册的制作流程。输出三部分：\n" +
            "1) assets 本集资产清单：本集用到的全部人物 / 场景 / 道具 / 特效（kind 分别为 character / scene / prop / effect）。已在模板库登记的资产，code 必须逐字沿用给定的编号、name 与库里一致；剧本里新出现的资产 code 给空字符串。每项给 anchors 不变锚点：3–4 个这个资产全集绝不能变的特征（已登记资产沿用库里给的锚点，没有就按剧本与常识提炼）。\n" +
            "2) shots 分镜表：每镜给 title 镜头名、durationSec 时长（秒）、sceneCode 场景资产编号、characterCodes 出场角色编号数组、propCodes 本镜用到的道具/特效编号数组、imagePrompt（A 段分镜图提示词）、segments（B 段视频提示词按时间段切分）、lipSync 是否口型镜、dialogue 本镜台词（没有给空字符串）、position 站位声明、seamToNext 段缝接法、states 本镜资产状态码数组。\n" +
            "编号引用硬规则（最重要）：characterCodes 必须列出本镜 A 段与各时段 prompt 里实际出现的全部角色，propCodes 同理列全道具/特效，一个都不许漏（填编号或资产名字都可以，服务端会解析成编号）；A 段与 B 段里指代资产一律用方括号引用——已在模板库登记的资产用它的 [编号]（如 [CHR-XXXXXX]）；本集新资产的编号由服务端生成后分配、你现在不知道，所以新资产一律用 [资产名字] 引用（名字与资产清单里的 name 逐字一致，如 [蒙面劫匪]、[格洛克手枪]），服务端会统一换成正式编号；绝对不许写空的 []，B 段也绝对不许裸写资产名字或俗名（不许写「蒙面劫匪冲出来」「手枪落地」，必须写「[蒙面劫匪] 冲出来」「[格洛克手枪] 落地」）；A 段未登记新角色的外貌描写仍可展开写在 [名字] 引用之后。\n" +
            "站位声明 position（每镜必填）：一句话写清四件事——谁在画面左侧、谁在画面右侧（用 [编号] 或 [资产名字] 指代，与提示词同一套引用规则）、各自朝向哪边、180 度轴线（两人的连线为轴、机位保持在轴线哪一侧不越轴）、位移链（本镜内谁退到哪、谁进到哪、谁松了手、谁换位及原因，没有位移就写「位移链：无」）。相邻镜同一人物左右换边时，必须在本镜位移链里写明换位原因。\n" +
            "段缝接法 seamToNext（本镜与下一镜之间的接法，四选一）：lastframe＝末帧定格承接（本镜结尾动作收住定格，下一镜从定格状态开始，默认）；hardcut＝换机位硬切（本镜结尾不写末帧定格，末尾留 0.5 秒未收死的运动给剪辑，下一镜换机位切入）；emptyshot＝空镜过渡（本镜结尾转到无人空镜，下一镜由空镜切入）；trick＝技巧型转场（遮挡 / 甩镜 / 动作匹配等技巧转场）。B 段最后一段的写法要与所选接法对上。\n" +
            "A 段规则（沿用本画布分镜定调）：写全场景、景别、动作瞬间、光线与全片统一风格，并写明画幅；出场角色若已在模板库登记，只写它的编号与名字（如 [CHR-XXXXXX] 阿灵），不要另编它的外貌/服装——形象由它的卡在生成时直传锁定；未登记的新角色才写全外貌服装。\n" +
            "B 段规则：把本镜时长切成 2–4 个时间段，startSec/endSec 首尾相接、正好覆盖本镜时长；每段 prompt 只写主体动作、镜头运动与节奏氛围，严禁写外貌、发型、服装款式/颜色/材质、身材（长相与服装由首帧与角色卡锁定，写进视频提示词只会让视频模型照文字重画人）；引用资产一律用画布引用格式 [编号]（如 [CHR-XXXXXX]、[SCN-XXXXXX]），严禁用 {{Mixed N}} 这类外部模板写法；落实写实律（动作符合现实物理，不漂浮不穿模）。\n" +
            (args.combatEnabled
              ? "打戏规则（本集已开启打戏模式，强度档 " +
                args.combatIntensity +
                "，打戏镜的 B 段必须全部照此写）：\n" +
                "· 11 环动力链：每记重击按发力链写全——脚掌蹬地→脚踝绷紧→小腿发力→膝部驱动→胯部转动→腰部传力→背部绷紧→肩部送出→大臂摆动→肘部加速→拳/腿命中，不许只写「挥拳打去」这类抽象描述；招式用真实格斗招式名（直拳击腹、勾拳、飞踢、侧踢、过肩摔…），不用抽象动词。\n" +
                "· 拆招结构：每拍按 起（起势发力）-爆（招式爆发）-顿（命中瞬间定住，hit-stop 1–2 帧微停顿）-收（收势或衔接下一动）四拍写；命中与它的定住必须写在同一个时段里（顿紧跟爆，不许把顿拆到下一个时段）；单个时段独立动作不超过 2 个；受力反馈写实（身体后仰、弯腰捂腹、踉跄后退、枪脱手落地这类具体反应）。\n" +
                "· 摄影机行为锁：镜头跟动作走（跟拍 / 跟移 / 推近）；禁站桩式对打——招式必须挂在步法位移上（垫步、滑步、绕步、退步），不许两人站定轮流出招；相邻时段与相邻镜的机位或人物相对位置必须变化。\n" +
                "· 防守三态与闪避：受击方每拍写明防守姿态（格挡 / 闪避 / 受击三态之一）与具体闪避动作（侧闪、下潜、后仰、翻滚）；多人同场时主角为唯一锚点、其余人物走主轴从轴关系、按三拍轮转出招，不许一拥而上。\n" +
                "· 无静止表演硬规则：B 段禁止出现对峙、蓄势、悬停、站立、特写定格、静止这类静止表演词；情绪与蓄力必须在运动中完成（移动中握拳、绕步中压低重心），唯一允许的定格是命中瞬间的 1–2 帧微停顿。\n" +
                "· 安全转译：不写血腥、断肢、致命描写；重击效果用合规的受力描写与定格表达（气浪震散、火花消散、重创定格、接触点肌肉凹陷波纹、弯腰捂腹、武器脱手落地）。\n"
              : "") +
            "口型与台词：有台词的镜标 lipSync=true，并把台词放进它实际被说出的那个时间段的 dialogue 字段；台词按每秒约 4 个字安排，字数绝不能超过该时段能放下的量（时段秒数 × 4）。\n" +
            "状态码 states：资产在本集内发生不可逆变化时才给（如道具从完好到破损、服装从干净到沾血），{code, state} 里 state 是整数、从 0 起，同一资产在本集内只能递增不许回退；没有状态变化的镜给空数组。\n" +
            "3) manualChecks 连续性人工确认项：在给定的默认项之外，按本集内容再补 0–3 条本集特有的人工核对项（一句话一条）。\n" +
            "全部用简体中文（提示词也用中文，与画布现有分镜提示词一致）。",
          schema: z.object({
            episodeTitle: z.string(),
            logline: z.string(),
            styleText: z.string(),
            assets: z.array(
              z.object({
                code: z.string(),
                kind: z.enum(["character", "scene", "prop", "effect"]),
                name: z.string(),
                anchors: z.array(z.string()),
              }),
            ),
            shots: z.array(manualGenShotShape),
            manualChecks: z.array(z.string()),
          }),
        },
      );

      // ---- Deterministic assembly: codes, identity links, anchors ----
      const byCode = new Map(
        identities.map((i) => [assetIdForIdentity(i), i] as const),
      );
      const byKindName = new Map(
        identities.map((i) => [`${i.kind}:${i.name}`, i] as const),
      );
      const localCounters: Record<string, number> = {};
      const localPrefix: Record<EpisodeManualData["assets"][number]["kind"], string> = {
        character: "CHR",
        scene: "SCN",
        prop: "PRP",
        effect: "FX",
      };
      const localCode = (kind: keyof typeof localPrefix): string => {
        localCounters[kind] = (localCounters[kind] ?? 0) + 1;
        return `${localPrefix[kind]}-L${String(localCounters[kind]).padStart(2, "0")}`;
      };
      const usedCodes = new Set<string>();
      const assets: EpisodeManualData["assets"] = [];
      const pushAsset = (
        kind: EpisodeManualData["assets"][number]["kind"],
        name: string,
        identity: IdentityLite | undefined,
        modelAnchors: string[],
      ): string => {
        if (identity) {
          const code = assetIdForIdentity(identity);
          if (!usedCodes.has(code)) {
            usedCodes.add(code);
            assets.push({
              code,
              kind: identity.kind,
              name: identity.name.slice(0, 60),
              identityId: identity.id,
              anchors: (identity.anchors.length > 0
                ? identity.anchors
                : modelAnchors
              )
                .map((a) => a.slice(0, 120))
                .slice(0, 6),
            });
          }
          return code;
        }
        const code = localCode(kind);
        usedCodes.add(code);
        assets.push({
          code,
          kind,
          name: name.slice(0, 60),
          identityId: null,
          anchors: modelAnchors.map((a) => a.slice(0, 120)).slice(0, 6),
        });
        return code;
      };
      // Model assets first (they carry the model's anchor drafts), then
      // any library asset a shot references but the model forgot to list.
      const codeRemap = new Map<string, string>();
      for (const a of result.assets.slice(0, 40)) {
        const name = a.name.trim().slice(0, 60);
        if (!name) continue;
        const identity =
          (a.code ? byCode.get(a.code.trim()) : undefined) ??
          byKindName.get(`${a.kind}:${name}`);
        const finalCode = pushAsset(
          identity?.kind ?? a.kind,
          name,
          identity,
          a.anchors.map((x) => x.trim()).filter(Boolean),
        );
        if (a.code.trim()) codeRemap.set(a.code.trim(), finalCode);
        codeRemap.set(name, finalCode);
      }
      const resolveCode = (raw: string): string => {
        const code = raw.trim();
        if (!code) return "";
        if (usedCodes.has(code)) return code;
        const remapped = codeRemap.get(code);
        if (remapped) return remapped;
        const identity = byCode.get(code) ?? byKindName.get(`character:${code}`) ??
          identities.find((i) => i.name === code);
        if (identity) {
          return pushAsset(identity.kind, identity.name, identity, []);
        }
        return code; // unresolved: kept as-is, the ref check will flag it
      };

      // One model-written shot → one assembled manual shot (codes
      // resolved, lengths clamped). Shared by the first pass and the
      // self-check gate's rewrite rounds below.
      const buildShot = (
        s: ManualGenShot,
        no: number,
      ): EpisodeManualData["shots"][number] => {
        const durationSec = Math.min(
          60,
          Math.max(1, Math.round(s.durationSec) || 5),
        );
        const segments = s.segments
          .slice(0, 12)
          .map((seg) => {
            const startSec = Math.min(
              durationSec,
              Math.max(0, Math.round(seg.startSec * 10) / 10),
            );
            const endSec = Math.min(
              durationSec,
              Math.max(startSec, Math.round(seg.endSec * 10) / 10),
            );
            return {
              startSec,
              endSec,
              prompt: scrubMixedRefs(seg.prompt).slice(0, 2400),
              dialogue: seg.dialogue.slice(0, 600),
            };
          })
          .filter((seg) => seg.endSec > seg.startSec)
          .sort((a, b) => a.startSec - b.startSec);
        return {
          no,
          title: (s.title.trim() || `第 ${no} 镜`).slice(0, 80),
          durationSec,
          sceneCode: resolveCode(s.sceneCode),
          characterCodes: [...new Set(s.characterCodes.map(resolveCode).filter(Boolean))].slice(0, 12),
          propCodes: [...new Set(s.propCodes.map(resolveCode).filter(Boolean))].slice(0, 12),
          // Capped at the keyframe channel's own prompt limit
          // (generateKeyframeDirect.shotPrompt max 1200) so a generated
          // A段 can always be fired as-is.
          imagePrompt: scrubMixedRefs(s.imagePrompt).slice(0, 1200),
          segments,
          lipSync: s.lipSync,
          dialogue: s.dialogue.slice(0, 800),
          position: (s.position ?? "").trim().slice(0, 600),
          seamToNext: s.seamToNext ?? "lastframe",
          firstFrameCode: `KF-${String(no).padStart(2, "0")}`,
          keyframeBlobKey: null,
          keyframeNodeId: null,
          videoNodeId: null,
          states: s.states
            .slice(0, 12)
            .map((st) => ({
              code: resolveCode(st.code),
              state: Math.min(999, Math.max(0, Math.round(st.state) || 0)),
            }))
            .filter((st) => st.code),
        };
      };
      const shots: EpisodeManualData["shots"] = result.shots
        .slice(0, 40)
        .map((s, idx) => buildShot(s, idx + 1));
      // Deterministic scene fill: the model sometimes describes the
      // scene in the A段 prose but leaves sceneCode empty. When exactly
      // one scene asset's name appears in the shot's image prompt, that
      // is unambiguously the shot's scene — link it so the reference
      // check and the panel's scene picker see the real link.
      const sceneAssets = assets.filter((a) => a.kind === "scene");
      if (sceneAssets.length > 0) {
        for (const shot of shots) {
          if (shot.sceneCode) continue;
          const hits = sceneAssets.filter(
            (a) => a.name && shot.imagePrompt.includes(a.name),
          );
          if (hits.length === 1 && hits[0]) shot.sceneCode = hits[0].code;
        }
      }
      // ---- 修两个实测缺口（确定性后处理，不靠模型自觉） ----
      // 缺口 B：B 段各时段 prompt 必须用 [编号] 引用全部资产，不许用
      // 俗名（实测：劫匪写成「蒙面劫匪」、枪写成「格洛克手枪」）；
      // A 段同样用 [编号] 指代资产。打戏模式下 B 段先过安全转译词典。
      // 缺口 A：每镜的 characterCodes / propCodes / sceneCode 按修好
      // 的提示词里实际出现的资产逐一补全（实测：CHR-L01 与 PRP-L01
      // 在第 2/3/4 镜提示词里都出现，编号列表却只有主角、道具全空）。
      for (const shot of shots) {
        normalizeManualShotRefs(assets, shot, args.combatEnabled);
      }
      if (shots.length === 0) {
        throw new Error("没能从这段文字里拆出分镜，换一段更完整的剧本再试");
      }

      const defaultChecklist = [
        { key: "positions", label: "人物站位与轴线连续（不跳轴、不穿帮）", checked: false },
        { key: "lighting-dir", label: "光线方向与色温全集一致", checked: false },
        { key: "wardrobe", label: "服装、妆容与角色卡一致，无中途变装", checked: false },
        { key: "props-state", label: "道具状态衔接（出现/消失/损坏都有交代）", checked: false },
        { key: "transitions", label: "镜与镜之间的转场衔接自然（动作/视线/空镜）", checked: false },
        { key: "subtitles", label: "字幕与台词、口型对得上", checked: false },
      ];
      const extraChecklist = result.manualChecks
        .map((label) =>
          resolveNameRefsToCodes(label.trim(), assets).slice(0, 120),
        )
        .filter(Boolean)
        .slice(0, 3)
        .map((label, i) => ({
          key: `extra-${i + 1}`,
          label,
          checked: false,
        }));

      const manual: EpisodeManualData = {
        episodeTitle: (
          args.episodeTitle ||
          result.episodeTitle ||
          "未命名一集"
        )
          .replace(/^《+|》+$/g, "")
          .slice(0, 80),
        logline: result.logline.slice(0, 400),
        aspect: args.aspect,
        targetDurationSec: args.targetDurationSec ?? null,
        styleText: (args.styleText || result.styleText || "").slice(0, 600),
        combatEnabled: args.combatEnabled,
        combatIntensity: args.combatIntensity,
        assets,
        shots,
        checklist: [...defaultChecklist, ...extraChecklist],
        lastChecks: null,
      };
      // ---- 自检门：全部确定性检查项通过才交付 ----
      // 实测教训（2026-11-26，林雨希99测）：preflight-camera fail
      // （第 2→3 镜机位与相对位置都没变）的手册曾被照样返回、挂着
      // fail 当通过的手册交出去；code-refs-b 也间歇 fail 过。从这里
      // 起：未过先确定性修复（repairManualDeterministic + 编号引用
      // 规范化），修不好再让模型只重写被点名的镜、重写后重新组装
      // 并全量复验，最多 2 轮；仍有 fail 就拦截报错点名未过项，
      // 绝不把挂着 fail 的手册当成通过的手册返回。
      const hasFail = (cs: ManualCheckResult[]): boolean =>
        cs.some((c) => c.status === "fail");
      const MAX_MANUAL_REWRITE_ROUNDS = 2;
      let checks = runManualChecks(manual);
      let rewriteRounds = 0;
      while (hasFail(checks) && rewriteRounds < MAX_MANUAL_REWRITE_ROUNDS) {
        const failingKeys = new Set(
          checks.filter((c) => c.status === "fail").map((c) => c.key),
        );
        repairManualDeterministic(manual, failingKeys);
        if (
          failingKeys.has("code-refs-b") ||
          failingKeys.has("asset-codes-complete")
        ) {
          for (const s of manual.shots) {
            normalizeManualShotRefs(manual.assets, s, args.combatEnabled);
          }
        }
        checks = runManualChecks(manual);
        if (!hasFail(checks)) break;
        // 内容层面的未过：让模型只重写被点名的镜（检查详情里点到的
        // 镜号；一条都点不到时整本重写），剧情与镜号不变。
        const failing = checks.filter((c) => c.status === "fail");
        const nos = new Set<number>();
        for (const c of failing) {
          for (const m of c.detail.matchAll(/第 (\d+) 镜/g)) {
            nos.add(Number(m[1]));
          }
          for (const m of c.detail.matchAll(/(\d+)→(\d+) 镜/g)) {
            nos.add(Number(m[1]));
            nos.add(Number(m[2]));
          }
        }
        const targets = manual.shots.filter(
          (s) => nos.size === 0 || nos.has(s.no),
        );
        if (targets.length === 0) break;
        rewriteRounds += 1;
        let rewritten: (ManualGenShot & { no: number })[] = [];
        try {
          const rw = await ctx.inference.complete(
            [
              `本集资产清单（引用资产只能用这些编号，名字逐字一致）：\n${manual.assets.map((a) => `- [${a.code}]｜${a.kind}｜${a.name}`).join("\n")}`,
              manual.targetDurationSec != null
                ? `本集目标总时长：${manual.targetDurationSec} 秒（全集各镜时长之和要对上）`
                : "本集未设目标总时长",
              args.combatEnabled
                ? `打戏模式：已开启，强度档 ${args.combatIntensity}，打戏规则与首轮生成时相同（11 环动力链、起-爆-顿-收、命中定住、摄影机行为锁、无静止表演、安全转译）。`
                : "打戏模式：未开启。",
              `\n自检未过的项（必须逐项修掉）：\n${failing.map((c) => `- ${c.label}：${c.detail}`).join("\n")}`,
              `\n要重写的镜（保持镜号与剧情不变，只修上面点名的问题）：\n${JSON.stringify(
                targets.map((s) => ({
                  no: s.no,
                  title: s.title,
                  durationSec: s.durationSec,
                  sceneCode: s.sceneCode,
                  characterCodes: s.characterCodes,
                  propCodes: s.propCodes,
                  imagePrompt: s.imagePrompt,
                  segments: s.segments.map((seg) => ({
                    startSec: seg.startSec,
                    endSec: seg.endSec,
                    prompt: seg.prompt,
                    dialogue: seg.dialogue,
                  })),
                  lipSync: s.lipSync,
                  dialogue: s.dialogue,
                  position: s.position,
                  seamToNext: s.seamToNext,
                  states: s.states,
                })),
                null,
                1,
              )}`,
            ].join("\n"),
            {
              system:
                "你是一位 AI 漫剧分集导演，正在修订一本自检未过的导演手册。只重写给定的镜，镜号（no）与剧情内容不变，逐项修掉列出的未过项：机位或人物相对位置没变的接缝——改后一镜的机位（运镜 / 景别）或在站位声明里换相对位置；提示词里实际出现的资产逐一改用 [编号] 引用（不用俗名、不用 [名字]、不用空 []），characterCodes / propCodes / sceneCode 把本镜实际出现的资产列全；单时段独立动作不超过 2 个；有出招 / 命中的时段在同段写明命中定住或收束；B 段不用对峙、蓄势、悬停、站立、特写定格、静止这类静止表演词；各时段首尾相接、正好覆盖本镜时长；台词按每秒约 4 字放得进所在时段；状态码同一资产只进不退；站位声明每镜写全（谁左谁右、朝向、180 度轴线、位移链），相邻镜换边必须在位移链里写明换位原因。没被点名的问题不要乱改，原样保留其余内容。全部用简体中文。",
              schema: z.object({
                shots: z.array(
                  manualGenShotShape.extend({
                    no: z.number().int().min(1).max(999),
                  }),
                ),
              }),
            },
          );
          rewritten = rw.shots;
        } catch {
          break; // 重写本身没跑成：带着当前未过项去拦截报错
        }
        for (const rs of rewritten) {
          const ix = manual.shots.findIndex((s) => s.no === rs.no);
          if (ix < 0) continue;
          const built = buildShot(rs, rs.no);
          manual.shots[ix] = built;
          normalizeManualShotRefs(manual.assets, built, args.combatEnabled);
        }
        checks = runManualChecks(manual);
      }
      if (hasFail(checks)) {
        const failed = checks.filter((c) => c.status === "fail");
        throw new Error(
          `导演手册自检未过，已拦截不交付（自动修复并重写 ${rewriteRounds} 轮后仍有 ${failed.length} 项未过）：${failed.map((c) => `${c.label}——${c.detail}`).join("；")}。请调整剧本内容或手册设置后重新生成`,
        );
      }
      manual.lastChecks = checks;
      return { manual, checks };
    },
  }),

  verifyManual: defineAction({
    description:
      "Runs the deterministic continuity checks over one episode's director manual and returns each automatic item as pass/fail/n-a with the offending shots named: B段 segment lengths sum to each shot's duration; shot durations sum to the episode target; every asset code a shot references exists in the episode asset list; dialogue fits its time slice at ≈4 spoken characters per second; asset state codes never decrease within the episode; every shot's character/prop/scene code lists cover ALL assets that actually appear in that shot's prompts; B段 prompts reference assets by [CODE] only (no common names) and listed codes really appear as [CODE]; 站位声明 presence + the 180° axis rule (an adjacent-shot side flip needs a 位移链 explanation). With 打戏模式 on it also runs the pre-feed machine checks （投喂前机检）: ≤2 independent actions per segment, a hit-stop /收束 wherever a technique lands, adjacent shots change camera or relative position, and no static-performance words in B段 — the segmented/manual generation entries run these before generating and stop a failing shot instead of spending quota. Manual-judgement items live in the manual's own checklist and are not computed here.",
    request: z.object({ manual: manualShape }),
    response: z.object({
      checks: z.array(
        z.object({
          key: z.string(),
          label: z.string(),
          status: z.enum(["pass", "fail", "na"]),
          detail: z.string(),
        }),
      ),
    }),
    handler: async (_ctx, args): Promise<{
      checks: ManualCheckResult[];
    }> => {
      return { checks: runManualChecks(args.manual) };
    },
  }),

  reversePrompt: defineAction({
    description:
      "Reverse-engineers a ready-to-use generation prompt from an image (DramaClaw's reverse-prompt image tool), so the user can recreate or vary the image. Three tiers: concise （简洁中文， core elements only), full （完整中文， the default detailed prompt), english (a detailed English prompt).",
    request: z.object({
      imageJpegBase64: z.string().min(1).max(6_000_000).optional(),
      imageBlobKey: z.string().min(1).max(500).optional(),
      tier: z.enum(["concise", "full", "english"]).default("full"),
    }),
    response: z.object({ prompt: z.string() }),
    privileged: [Privileged.readBlobImage],
    async handler(ctx, args) {
      const image: InferenceImage | null = args.imageBlobKey
        ? await imageFromBlobKey(ctx, args.imageBlobKey).catch(
            (e: unknown) => {
              throw new Error(
                `读取图片失败：${e instanceof Error ? e.message : "未知错误"}`,
              );
            },
          )
        : args.imageJpegBase64
          ? {
              dataBase64: args.imageJpegBase64,
              mimeType: "image/jpeg" as const,
            }
          : null;
      if (!image) throw new Error("需要一张图片才能反推提示词");
      const instruction =
        args.tier === "concise"
          ? "请反推这张图片的生成提示词，简洁档：只写最核心的元素——主体是谁、在做什么、什么场景、什么风格，用逗号分隔的中文短语写成一条可直接用于文生图的提示词，控制在 60 字以内，不要铺陈细节。只输出提示词本身。"
          : args.tier === "english"
            ? "Reverse-engineer the image-generation prompt for this image, in English. Write one detailed, ready-to-use text-to-image prompt covering the subject (appearance, clothing, action, expression), the setting and background, composition and shot size, lighting and color palette, style and texture. Output only the prompt itself, in English."
            : "请反推这张图片的生成提示词：仔细观察画面，写出一条完整、具体、可直接用于文生图的提示词，覆盖主体（外貌、服装、动作、表情）、场景环境、构图与景别、光线与色调、风格与质感。只写提示词本身，用简体中文。";
      const result = await ctx.inference.complete(instruction, {
        schema: z.object({ prompt: z.string() }),
        images: [image],
      });
      const prompt = result.prompt.trim();
      if (!prompt) throw new Error("没能反推出提示词，再试一次");
      return { prompt };
    },
  }),

  reverseVideoTimeline: defineAction({
    description:
      "Reverse-engineers a video as a per-second timeline （抽帧表逆推）: the client samples one frame per second in the browser and sends the frames; this action reads them in order and returns one line per interval — what happens, how the camera moves, how the light changes — never one vague summary of the whole clip.",
    request: z.object({
      frames: z
        .array(
          z.object({
            dataBase64: z.string().min(1).max(4_000_000),
            mimeType: z.string().min(1).max(40),
          }),
        )
        .min(1)
        .max(30),
      intervalSec: z.number().positive().max(120),
      durationSec: z.number().positive().max(3600),
      // The client samples strictly one frame per second and sends long
      // videos in chunks; startSec is where this chunk begins in the
      // video, so the returned lines carry true timeline positions.
      startSec: z.number().min(0).max(3600).default(0),
    }),
    response: z.object({ timeline: z.string() }),
    async handler(ctx, args) {
      const images: InferenceImage[] = [];
      for (const f of args.frames) {
        if (f.mimeType !== "image/jpeg" && f.mimeType !== "image/png") {
          throw new Error("抽帧只支持 JPEG / PNG 图片");
        }
        images.push({
          dataBase64: f.dataBase64,
          mimeType: f.mimeType as "image/jpeg" | "image/png",
        });
      }
      const n = images.length;
      const fmt = (sec: number) => {
        const r = Math.round(sec * 10) / 10;
        return Number.isInteger(r) ? String(r) : r.toFixed(1);
      };
      const ranges = images.map(
        (_, i) =>
          `${fmt(args.startSec + i * args.intervalSec)}–${fmt(args.startSec + (i + 1) * args.intervalSec)} 秒`,
      );
      const result = await ctx.inference.complete(
        [
          `这是一段约 ${fmt(args.durationSec)} 秒视频的抽帧序列：本批共 ${n} 张图，按时间顺序排列，第 i 张（从 1 数）对应视频 ${ranges.map((r, i) => `第 ${i + 1} 张=${r}`).join("、")} 的画面（每张取自该区间中点）。`,
          "请按时间轴逐条逆推这段视频，不要给一段笼统的总述。每个时间区间输出恰好一行，格式严格为「起–止 秒：内容」，内容依次写清：这一秒画面里发生了什么（主体动作与状态变化）、镜头怎么动（推 / 拉 / 摇 / 移 / 跟 / 固定，并指出景别变化）、光线与色调怎么变（没有明显变化就写「光线延续上一秒」）。只依据相邻帧之间真实可见的差异写，推断不出的细节宁可写「看不清」，不要编造画面里没有的人或物。",
          `必须输出 ${n} 行，与 ${n} 张抽帧一一对应，区间依次是：${ranges.join("；")}。`,
        ].join("\n"),
        {
          schema: z.object({ lines: z.array(z.string()) }),
          images,
        },
      );
      const lines = result.lines
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, n + 4);
      if (lines.length === 0) throw new Error("没能逆推出时间轴，再试一次");
      return { timeline: lines.join("\n").slice(0, 6000) };
    },
  }),

  listSkills: defineAction({
    description:
      "Lists the user's saved workflow Skills (canvas graph snapshots that can be re-applied to any canvas).",
    request: z.object({}),
    response: z.object({
      skills: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          graphJson: z.string(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.workflowSkills)
        .orderBy(desc(schema.workflowSkills.createdAt));
      return {
        skills: rows.map((r) => ({
          id: r.id,
          name: r.name,
          graphJson: r.graphJson,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  saveSkill: defineAction({
    description:
      "Saves the current canvas graph as a reusable workflow Skill under a user-given name.",
    request: z.object({
      name: z.string().trim().min(1).max(60),
      graphJson: z.string().min(2).max(2_000_000),
    }),
    response: z.object({ id: z.string() }),
    async handler(ctx, args) {
      try {
        const parsed = JSON.parse(args.graphJson) as { nodes?: unknown };
        if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
          throw new Error("empty");
        }
      } catch {
        throw new Error("画布是空的，先摆出节点再存为 Skill");
      }
      const db = ctx.db<typeof schema>();
      const id = crypto.randomUUID();
      await db.insert(schema.workflowSkills).values({
        id,
        name: args.name,
        graphJson: args.graphJson,
      });
      ctx.invalidateQueries();
      return { id };
    },
  }),

  deleteSkill: defineAction({
    description: "Deletes one saved workflow Skill.",
    request: z.object({ id: z.string().min(1) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.workflowSkills)
        .where(eq(schema.workflowSkills.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listIdentities: defineAction({
    description:
      "Lists a project's template library (characters, scenes, props, each defined by its template image — for a character, its generated character card) — DramaClaw's XiaTang library, minus the deleted text bible.",
    request: z.object({ projectId: z.string().min(1) }),
    response: z.object({ identities: z.array(identityShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.identities)
        .where(eq(schema.identities.projectId, args.projectId))
        .orderBy(asc(schema.identities.createdAt));
      const identities: z.infer<typeof identityShape>[] = [];
      for (const r of rows) {
        identities.push({
          id: r.id,
          projectId: r.projectId,
          kind: r.kind,
          name: r.name,
          refBlobKey: r.refBlobKey,
          refUrl: r.refBlobKey ? await ctx.blobs.getUrl(r.refBlobKey) : null,
          anchors: parseAnchors(r.anchors),
          updatedAt: r.updatedAt ? r.updatedAt.toISOString() : null,
          createdAt: r.createdAt.toISOString(),
        });
      }
      return { identities };
    },
  }),

  saveIdentity: defineAction({
    description:
      "Creates or updates one template-library entry (character/scene/prop/effect): a name plus its template image blob key (for a character, its character card) and its 不变锚点 (3–4 invariant features, stored as a JSON array). There is no description field — the bible was deleted; the image is the template. Deduplicates by project + kind + name when no id is given.",
    request: z.object({
      id: z.string().min(1).optional(),
      projectId: z.string().min(1),
      kind: z.enum(["character", "scene", "prop", "effect"]),
      name: z.string().trim().min(1).max(40),
      refBlobKey: z.string().max(300).nullable().optional(),
      // 不变锚点: up to 6 short never-change features for this asset card.
      anchors: z
        .array(z.string().trim().min(1).max(80))
        .max(6)
        .optional(),
    }),
    response: z.object({ id: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const anchorsJson =
        args.anchors !== undefined ? JSON.stringify(args.anchors) : undefined;
      if (args.id) {
        await db
          .update(schema.identities)
          .set({
            kind: args.kind,
            name: args.name,
            ...(args.refBlobKey !== undefined
              ? { refBlobKey: args.refBlobKey }
              : {}),
            ...(anchorsJson !== undefined ? { anchors: anchorsJson } : {}),
            updatedAt: new Date(),
          })
          .where(eq(schema.identities.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const existing = await db
        .select()
        .from(schema.identities)
        .where(
          and(
            eq(schema.identities.projectId, args.projectId),
            eq(schema.identities.kind, args.kind),
            eq(schema.identities.name, args.name),
          ),
        )
        .limit(1);
      const found = existing[0];
      if (found) {
        if (args.refBlobKey !== undefined || anchorsJson !== undefined) {
          await db
            .update(schema.identities)
            .set({
              ...(args.refBlobKey !== undefined
                ? { refBlobKey: args.refBlobKey }
                : {}),
              ...(anchorsJson !== undefined ? { anchors: anchorsJson } : {}),
              updatedAt: new Date(),
            })
            .where(eq(schema.identities.id, found.id));
          ctx.invalidateQueries();
        }
        return { id: found.id };
      }
      const id = crypto.randomUUID();
      await db.insert(schema.identities).values({
        id,
        projectId: args.projectId,
        kind: args.kind,
        name: args.name,
        refBlobKey: args.refBlobKey ?? null,
        anchors: anchorsJson ?? "[]",
      });
      ctx.invalidateQueries();
      return { id };
    },
  }),

  deleteIdentity: defineAction({
    description: "Deletes one template-library entry.",
    request: z.object({ id: z.string().min(1) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.identities)
        .where(eq(schema.identities.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  generateCharacterCard: defineAction({
    description:
      "One-click character card — THE character template (v26): generates a single multi-panel character reference sheet (five full-body views including a top view with a height ruler, head structure, silhouettes, many facial expressions and micro-expressions, a close-up portrait, multiple action poses, costume details, hand gestures and a color palette) from a one-off creation brief and/or the character's current template image, stores it as an asset, and writes it back as the character's template image — from then on, every image/video generation for this character hands THIS card (plus its positional crops) to the media tool as the character template. The brief is used once to create the card and is not stored: there is no text bible anymore.",
    request: z.object({
      projectId: z.string().min(1),
      identityId: z.string().min(1),
      // One-off creation brief for this card (what the character looks
      // like). Used only for this generation; never stored as a bible.
      brief: z.string().trim().max(1000).default(""),
    }),
    response: z.object({
      assetId: z.string(),
      blobKey: z.string(),
      url: z.string(),
      note: z.string().nullable(),
      identityName: z.string(),
      // Always true now: the generated card becomes the character's
      // template image by definition.
      linkedAsRef: z.boolean(),
    }),
    privileged: [Privileged.readBlobImage],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.identities)
        .where(eq(schema.identities.id, args.identityId))
        .limit(1);
      const identity = rows[0];
      if (!identity || identity.projectId !== args.projectId) {
        throw new Error("找不到这个角色，请刷新模板库后重试");
      }
      if (identity.kind !== "character") {
        throw new Error("角色卡只适用于角色");
      }
      const brief = args.brief.trim();
      const cardPrompt = [
        `一张专业角色设定图（角色卡 / character reference sheet），单张多格排版，浅色干净背景，影视动画角色设计稿风格。角色：${identity.name}。`,
        brief
          ? `角色外貌（按这段创作说明画，全卡每一格严格一致，不得改动、不得新编）：${brief}`
          : "角色外貌在全卡每一格保持严格一致。",
        "版式分区：",
        "1) 全身五视图并排：正面、3/4 侧面、纯侧面、背面、俯视（自上而下看头顶与肩部），旁边带身高刻度标尺；",
        "2) 头部结构：头部正面与侧面的结构线稿、比例标注；",
        "3) 剪影：一排纯黑剪影轮廓；",
        "4) 多表情格（至少 8 格）：冷静、好奇、紧张、惊讶、害怕、悲伤、坚定、放松；",
        "5) 微表情小格若干（挑眉、抿嘴、眨眼、轻笑等细微变化）；",
        "6) 特写肖像：一张大尺寸面部特写；",
        "7) 多姿势动作格：站立、行走、坐姿、伸手、回头等多个日常动作；",
        "8) 服装细节特写：衣领、袖口、面料纹理等局部放大；",
        "9) 手部动作格：握拳、张开、指点、托腮等手部姿势；",
        "10) 配色板：底部一排色块，取自发色、肤色与服装颜色。",
        "所有格子里必须是同一个人：同一张脸、同一发型发色、同一配饰（如眼镜）、同一套服装。画面不要出现大段文字，只保留极少量分区小标题。",
      ].join("\n");
      let finalPrompt = cardPrompt;
      let note: string | null = null;
      if (identity.refBlobKey) {
        let refImage: InferenceImage | null = null;
        try {
          refImage = await imageFromBlobKey(ctx, identity.refBlobKey);
        } catch {
          note = "原模板图解析失败，已按创作说明生成";
        }
        if (refImage) {
          try {
            const vision = await ctx.inference.complete(
              `所附图片是角色「${identity.name}」现在的模板图。用户要为这个角色生成一张多格角色设定图（角色卡），版式要求如下：\n${cardPrompt}\n请仔细看所附图里这个人的脸、发型、配饰与服装，写出一条完整、具体的角色卡生成提示词：卡上的人必须就是图里这个人（同一张脸、同一发型、同一配饰、同一服装），并完整落实上面的版式要求。只写提示词本身。`,
              {
                schema: z.object({ prompt: z.string() }),
                images: [refImage],
              },
            );
            if (vision.prompt.trim()) {
              finalPrompt = vision.prompt.trim();
              note = "已按现有模板图里的人生成，卡上是同一个人";
            }
          } catch {
            note = "原模板图解析失败，已按创作说明生成";
          }
        }
      }
      let media: Awaited<ReturnType<typeof ctx.tool.generate_media>>;
      try {
        media = await ctx.tool.generate_media(finalPrompt, {
          orientation: "landscape",
        });
      } catch (e) {
        throw new Error(
          `角色卡生成失败：${e instanceof Error ? e.message : "未知错误"}`,
        );
      }
      const assetId = crypto.randomUUID();
      await db.insert(schema.assets).values({
        id: assetId,
        projectId: args.projectId,
        kind: "image",
        blobKey: media.blobKey,
        prompt: `角色卡 · ${identity.name}`,
      });
      // The card IS the character template: write it back as the
      // character's template image, replacing whatever was there (an
      // older card, or the photo the card was generated from). Without
      // this link, template matching by card blob key could never hit a
      // card the user generated from the panel — the card would exist
      // only as a loose canvas asset.
      await db
        .update(schema.identities)
        .set({ refBlobKey: media.blobKey, updatedAt: new Date() })
        .where(eq(schema.identities.id, identity.id));
      note = note
        ? `${note}；这张卡已设为「${identity.name}」的人物模板，之后生成视频和图片都会把这张卡（及按位置裁出的肖像/全身/服装格）作为图片输入直传`
        : `这张卡已设为「${identity.name}」的人物模板，之后生成视频和图片都会把这张卡（及按位置裁出的肖像/全身/服装格）作为图片输入直传`;
      ctx.invalidateQueries();
      return {
        assetId,
        blobKey: media.blobKey,
        url: media.url,
        note,
        identityName: identity.name,
        linkedAsRef: true,
      };
    },
  }),

  generateKeyframeDirect: defineAction({
    description:
      "Drama-pipeline keyframe generation from a character's CARD TEMPLATE (v26, replaces both bible keyframe channels): the character's card — its template image — is materialized to disk and handed to the image generation tool as a real image input by a spawned agent task; it is never re-described into words first (the old vision-rewrite path lost the card's colours and costume details, and could write trigger words into the prompt that got frames refused, while the same card passed when sent as an image). When the card is a multi-panel sheet, its featured-portrait cell (enlarged to ≥1024px, passed FIRST as the dedicated face reference) / full-body-front / costume-details cells are additionally cropped by position on the host (real pixels) and passed as further image inputs. A scene template with an image is passed as an image the same way. The job's specJson names the template; completeGeneration stores the finished frame as an asset — no bible verification, no refinement loop (both were deleted with the bible). A refused generation retries server-side with a reduced image set (crops only, then portrait crop only) before the job is allowed to fail. Asynchronous: returns a jobId, poll getJob.",
    request: z.object({
      projectId: z.string().min(1),
      identityId: z.string().min(1),
      sceneIdentityId: z.string().min(1).optional(),
      shotPrompt: z.string().trim().min(1).max(1200),
      styleText: z.string().trim().max(500).default(""),
      orientation: z
        .enum(["square", "landscape", "portrait"])
        .default("landscape"),
    }),
    response: z.object({
      jobId: z.string(),
      status: z.string(),
      sheetDetected: z.boolean(),
      // Labels of the card cells cropped by position and passed along
      // with the whole card (特写肖像格 / 全身正面格 / 服装面料格).
      cropsUsed: z.array(z.string()),
      note: z.string().nullable(),
    }),
    privileged: [
      Privileged.writeMediaFile,
      Privileged.readBlobImage,
      Privileged.cropBlobImage,
    ],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.identities)
        .where(eq(schema.identities.id, args.identityId))
        .limit(1);
      const identity = rows[0];
      if (!identity || identity.projectId !== args.projectId) {
        throw new Error("找不到这个角色，请刷新模板库后重试");
      }
      if (identity.kind !== "character") {
        throw new Error("关键帧按角色卡模板生成，请选择一个角色");
      }
      const refBlobKey = identity.refBlobKey;
      if (!refBlobKey) {
        throw new Error(
          `角色「${identity.name}」还没有角色卡模板：先在模板库或漫剧管线里点「生成角色卡」，卡生成后会自动成为这个角色的人物模板，再来出关键帧`,
        );
      }
      let scene: typeof identity | undefined;
      if (args.sceneIdentityId) {
        const sceneRows = await db
          .select()
          .from(schema.identities)
          .where(eq(schema.identities.id, args.sceneIdentityId))
          .limit(1);
        if (sceneRows[0] && sceneRows[0].projectId === args.projectId) {
          scene = sceneRows[0];
        }
      }
      // The card itself — read server-side by blobKey. If it cannot be
      // read, fail loudly: silently falling back to a text-only frame
      // is exactly the failure this channel exists to remove.
      const refImage = await imageFromBlobKey(ctx, refBlobKey).catch(
        (e: unknown) => {
          throw new Error(
            `角色卡模板读取失败，无法直传出帧：${e instanceof Error ? e.message : "未知错误"}`,
          );
        },
      );
      const written = await ctx.executePrivileged(Privileged.writeMediaFile, {
        dataBase64: refImage.dataBase64,
        ext: refImage.mimeType === "image/png" ? "png" : "jpg",
      });
      const refPath = written.path;

      const jobId = crypto.randomUUID();

      // Character-card cells, cropped BY POSITION on the host (real
      // pixels, never re-drawn): the portrait cell pins the face, the
      // full-body front cell pins build / skirt / footwear, the costume
      // cell pins fabric and detail — the things a text re-description
      // kept losing. The portrait crop is enlarged to
      // PORTRAIT_CROP_MIN_EDGE and passed FIRST as the dedicated face
      // reference. Best-effort: any cell that cannot be located or
      // cropped is simply not passed; the whole card always is.
      const analysis = await analyzeRefSheet(ctx, refImage);
      let portraitCrop: { path: string; label: string; role: string } | null =
        null;
      const crops: { path: string; label: string; role: string }[] = [];
      if (analysis.isSheet) {
        const cropCell = async (
          box: SheetCellBox | null,
          suffix: "portrait" | "body" | "costume",
          label: string,
          role: string,
          minEdge = 0,
        ): Promise<{ path: string; label: string; role: string } | null> => {
          if (!box) return null;
          try {
            const cropped = await ctx.executePrivileged(
              Privileged.cropBlobImage,
              {
                blobKey: refBlobKey,
                box,
                outName: `job-${jobId}-${suffix}`,
                minEdge,
                // v32: the featured-portrait crop is the dedicated
                // face reference — orientation-locked PORTRAIT on the
                // host (see cropBlobImage's forceAspect).
                ...(suffix === "portrait"
                  ? { forceAspect: "portrait" as const }
                  : {}),
              },
            );
            return { path: cropped.path, label, role };
          } catch {
            // cell stays unpassed; the whole card still goes along
            return null;
          }
        };
        portraitCrop = await cropCell(
          analysis.portraitBox,
          "portrait",
          "特写肖像格",
          `专用脸部参考：同一张卡按位置裁出的特写肖像格高清放大裁片（真实像素放大呈现）——角色「${identity.name}」的脸型、五官比例、眉形、眼线眼影、睫毛、腮红位置与颜色、唇色与唇妆质感、底妆浓淡全部以它为最高优先级逐项照搬，不得改成淡妆、浓妆或素颜，发型也以它为准`,
          PORTRAIT_CROP_MIN_EDGE,
        );
        const bodyCrop = await cropCell(
          analysis.bodyBox,
          "body",
          "全身正面格",
          "同一张卡按位置裁出的全身正面格原图（真实像素）：画面里出现全身或下半身时，身材、下装、鞋以它为准",
        );
        if (bodyCrop) crops.push(bodyCrop);
        // v31: ONLY the single fabric-swatch cell, enlarged — never
        // the whole COSTUME DETAILS strip (see generateImageDirect).
        const costumeCrop = await cropCell(
          analysis.costumeFabricBox,
          "costume",
          "服装面料格",
          "服装颜色参考图：同一张卡的服装细节区里只裁「服装面料」那一格（面料纹理本身）并高清放大，没有拼版、没有文字（真实像素）：服装的主色、配色、纹理与明暗/饱和倾向以它为准，不要改成更鲜亮、更高饱和的配色",
          FABRIC_CROP_MIN_EDGE,
        );
        if (costumeCrop) crops.push(costumeCrop);
      }
      const cropsUsed = [
        ...(portraitCrop ? [portraitCrop.label] : []),
        ...crops.map((c) => c.label),
      ];

      // Scene template: when it has a template image, the environment
      // travels as an image too.
      let sceneImagePath: string | null = null;
      if (scene?.refBlobKey) {
        try {
          const sceneImage = await imageFromBlobKey(ctx, scene.refBlobKey);
          const sceneWritten = await ctx.executePrivileged(
            Privileged.writeMediaFile,
            {
              dataBase64: sceneImage.dataBase64,
              ext: sceneImage.mimeType === "image/png" ? "png" : "jpg",
            },
          );
          sceneImagePath = sceneWritten.path;
        } catch {
          sceneImagePath = null;
        }
      }

      // The task prompt carries NO appearance text for the character:
      // the card is the template and travels as images. The shot prompt
      // is the user's own text and goes in as-is.
      const framePrompt = [
        "电影感关键帧画面：单幅完整画面，一镜定格，不是设定卡、不是多格拼版、不要文字水印。",
        portraitCrop
          ? `角色「${identity.name}」：脸与妆容以下方图片清单第 1 位的专用脸部参考（角色卡特写肖像格高清放大裁片）为准逐项照搬，发型发色、服装与身材以角色卡原图与全身/服装格为准，不要按任何文字描述另编形象。`
          : `角色「${identity.name}」：长相、妆容、发型发色、服装与身材全部以下方图片清单里的角色卡原图为准，不要按任何文字描述另编形象。`,
        scene && sceneImagePath
          ? `场景「${scene.name}」：环境、陈设与光线以下方图片清单里的场景模板图为准。`
          : "",
        `本镜画面：${args.shotPrompt}`,
        args.styleText ? `全片统一风格：${args.styleText}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const wholeCardRole = `角色「${identity.name}」的角色卡模板原图（可能是单图，也可能是多格角色卡）——整体形象、发型发色、配饰、服装（款式、颜色、材质、细节）与身材的依据；脸与妆容与专用脸部参考冲突时，以专用脸部参考为准`;
      const specJson = JSON.stringify({
        pipeline: "keyframe-direct",
        refSource: "direct-image",
        templateName: identity.name,
        sceneName: scene?.name ?? null,
        sceneImagePassed: sceneImagePath != null,
        shotPrompt: args.shotPrompt,
        styleText: args.styleText,
        orientation: args.orientation,
        sheetDetected: analysis.isSheet,
        cropsUsed,
        // Server-side rejection ladder inputs (see spawnLadderRetry),
        // in the same order the task lists them: face, whole card,
        // body, costume, scene.
        ladder: {
          level: 0,
          images: [
            ...(portraitCrop
              ? [
                  {
                    path: portraitCrop.path,
                    role: portraitCrop.role,
                    tag: "face",
                  },
                ]
              : []),
            {
              path: refPath,
              role: wholeCardRole,
              tag: "whole",
            },
            ...crops.map((c) => ({
              path: c.path,
              role: c.role,
              tag: c.label === "全身正面格" ? "body" : "costume",
            })),
            ...(sceneImagePath && scene
              ? [
                  {
                    path: sceneImagePath,
                    role: `场景「${scene.name}」的模板图原图：本镜的环境、陈设、光线以它为准`,
                    tag: "scene",
                  },
                ]
              : []),
          ],
        },
      });

      await db.insert(schema.generationJobs).values({
        id: jobId,
        projectId: args.projectId,
        nodeId: "drama-keyframe",
        kind: "keyframe",
        prompt: framePrompt,
        status: "queued",
        specJson,
      });

      const orientationLabel =
        args.orientation === "portrait"
          ? "竖版 9:16"
          : args.orientation === "square"
            ? "方形 1:1"
            : "横版 16:9";
      const taskImages: { path: string; role: string }[] = [
        ...(portraitCrop
          ? [{ path: portraitCrop.path, role: portraitCrop.role }]
          : []),
        {
          path: refPath,
          role: wholeCardRole,
        },
        ...crops.map((c) => ({ path: c.path, role: c.role })),
      ];
      if (sceneImagePath && scene) {
        taskImages.push({
          path: sceneImagePath,
          role: `场景「${scene.name}」的模板图原图：本镜的环境、陈设、光线以它为准`,
        });
      }
      const message = [
        `你是无限画布的媒体生成执行者，只完成下面这一件生成任务，不要做任何其他事，不要向用户提问。`,
        ``,
        `1. 用图片生成工具生成一张漫剧关键帧。第一优先级是脸和妆容：${portraitCrop ? "图片清单的第 1 张是专用脸部参考——角色卡特写肖像格的高清放大裁片，脸型、五官比例与形状、眉形、眼线眼影、睫毛、腮红位置与颜色、唇色与唇妆质感、底妆浓淡必须与它逐项一致，不许换脸、不许改妆、不许美化成另一副妆容；" : "脸型、五官与妆容（眉形、眼线眼影、腮红、唇色、底妆浓淡）必须与角色卡逐项一致，不许换脸、不许改妆；"}其次是同一发型发色、同一配饰、同一套服装（款式、颜色、材质、细节都要对上）、同一身材。角色卡是原图直传——调用图片生成工具时，必须把下面列出的图片作为图片输入（kind=image 的条目）按顺序传入，画面里的人物直接以这些图片为准。不要先把角色卡看一遍、翻译或改写成文字提示词再生成——文字转述会丢掉脸、颜色和服装细节，这条链路就是为了绕开它；提示词只补充画面内容、场景与风格，人物形象以图片输入为准。`,
        `   提示词（原文，逐字使用）：「${framePrompt}」`,
        `   - 必须作为图片输入传入下面每一张图，共 ${taskImages.length} 张，按顺序一张不能少、不能只传第一张：`,
        ...taskImages.map((t, i) => `     ${i + 1}. ${t.path} —— ${t.role}`),
        ...(portraitCrop || crops.length > 0
          ? [
              `   - 如果图片生成被拒绝（内容安全检查等原因），不要马上回写失败：提示词保持不变，按顺序逐级减少图片重试——第一级重试去掉整张角色卡那一张、只传裁切格（有场景模板图时它也保留）；仍被拒，第二级重试只传专用脸部参考（特写肖像格高清裁片）那一张。哪一级成功就用哪一级的图，并在第 2 步回写 completeGeneration 的 note 里如实写明被拒过、用的是哪一级、实际传入了哪几张；全部重试都被拒才回写 failGeneration。`,
            ]
          : [
              `   - 如果图片生成被拒绝（内容安全检查等原因），先用完全相同的输入重试一次；仍被拒才回写 failGeneration，并在 error 里写明两次都被拒。`,
            ]),
        `   - 如果工具报错说图片太多或某张传不进去：优先保证专用脸部参考与整张角色卡，其余依次取舍；凡是没能传进去的，必须在第 2 步回写 completeGeneration 时写进 note，如实说明哪几张没传、为什么。`,
        `   - 画幅：${orientationLabel}。`,
        `   - 生成工具的 output_dir 必须设为：${MEDIA_DIR}`,
        `   - name 必须设为：job-${jobId}`,
        `   - 只生成 1 个文件。成图必须是单幅完整场景画面，不是设定卡、不是多格拼版、不要文字水印。`,
        `2. 生成成功后，调用 artifact 动作回写结果：artifact.invoke_action，slug 为 "wu-xian-hua-bu"，action_name 为 "completeGeneration"，args 为 { "jobId": "${jobId}", "filePath": "<生成文件确切的本地路径，即工具结果里的 local_path>", "note": "<必填：如实写明本次实际作为图片输入传入了哪几张（按上面的清单逐张点名，如『传入角色卡原图+特写肖像格+全身正面格共3张』），有没能传进去的写明是哪张及原因>" }。`,
        `3. 如果生成失败、被拒绝或超时，调用 artifact 动作 "failGeneration"，args 为 { "jobId": "${jobId}", "error": "<一句话说明失败原因>" }。`,
      ].join("\n");

      const spawned = await ctx.agent.spawnTask(message, {
        expectsAction: "completeGeneration",
        dedupeKey: `genjob-${jobId}`,
      });
      if (!spawned.ok) {
        await db
          .update(schema.generationJobs)
          .set({
            status: "error",
            error: "生成任务未能启动，请重试",
            updatedAt: new Date(),
          })
          .where(eq(schema.generationJobs.id, jobId));
        throw new Error("生成任务未能启动，请重试");
      }
      await db
        .update(schema.generationJobs)
        .set({ status: "running", taskId: spawned.taskId, updatedAt: new Date() })
        .where(eq(schema.generationJobs.id, jobId));
      ctx.invalidateQueries();
      return {
        jobId,
        status: "running",
        sheetDetected: analysis.isSheet,
        cropsUsed,
        note: `已启动按角色卡模板直传出帧：${
          portraitCrop
            ? "特写肖像格高清放大裁片作专用脸部参考排第一位＋"
            : ""
        }角色卡原图${
          crops.length > 0
            ? `＋按位置裁出的${crops.map((c) => c.label).join("、")}`
            : ""
        }直接作图片输入（不经文字转述）${
          sceneImagePath ? "，场景模板图也已直传" : ""
        }；人物形象以「${identity.name}」的角色卡为模板`,
      };
    },
  }),

  planInteractiveStory: defineAction({
    description:
      "Plans a branching interactive story (DramaClaw's Interactive Stories): a brief becomes segments with narrative text, image/video prompts, choice points and multiple endings, ready to playtest in the built-in player or lay onto the canvas. When projectId is given, the project's identity library is read first and same-named characters reuse their canonical descriptions in every segment's prompts.",
    request: z.object({
      brief: z.string().trim().min(4).max(2000),
      styleText: z.string().trim().max(500).default(""),
      projectId: z.string().min(1).optional(),
    }),
    response: z.object({ story: interactiveStoryOutShape }),
    async handler(ctx, args) {
      const identities = await loadIdentities(ctx, args.projectId);
      const libraryBlock = identityLibraryBlock(identities);
      const result = await ctx.inference.complete(
        [
          args.styleText
            ? `全篇统一视觉风格（落实到每个片段的 imagePrompt / videoPrompt）：${args.styleText}`
            : "未指定统一风格，请按题材选择合适的电影感视觉风格并全篇一致。",
          libraryBlock ? `\n${libraryBlock}` : "",
          `\n互动故事简报：${args.brief}`,
        ]
          .filter(Boolean)
          .join("\n"),
        {
          system:
            "你是一位互动剧编剧，工作方式类似 DramaClaw 的互动故事：把简报写成一张可玩的分支叙事图。规则：segments 给 6–9 个片段，key 用简短英文（如 s1、s2、end_good）；startKey 指向第一个片段；每个片段给 title（小标题）、text（80–180 字的叙事正文，写场景、动作与对白，第二人称或第三人称保持一致）、imagePrompt（一句话主画面生图提示词，具体可直接生成）、videoPrompt（一句话图生视频提示词）、ending（是否为结局）、choices（非结局片段给 2 个选项，label 是玩家视角的行动短句，to 指向目标片段 key；结局片段 choices 给空数组）；至少 2 个不同结局；保证从 startKey 出发每个片段都可达、没有死胡同（非结局片段必须有出边）、选择要真正改变走向。全部用简体中文，输出紧凑，不要解释。" +
            (identities.length > 0
              ? "\n模板库规则（最高优先级）：简报中出现的人名/场景名/道具名若与模板库同名，该模板每次出现在某片段时，imagePrompt 只写出它的名字、场景与动作（形象由生成时直传的角色卡/模板图锁定，不要写它的外貌文字）；videoPrompt 只写名字、动作与镜头运动，禁止出现外貌/发型/服装/身材描述；禁止用「年轻女子」「老人」等泛称代替已命名的模板，也不得另编外貌。"
              : ""),
          schema: interactiveStoryShape,
          timeout_secs: 240,
        },
      );
      const keys = new Set(result.segments.map((s) => s.key));
      const segments: z.infer<typeof interactiveStoryOutShape>["segments"] =
        await Promise.all(
          result.segments.slice(0, 14).map(async (s) => {
            const imagePrompt = s.imagePrompt.slice(0, 2000);
            const videoPrompt = s.videoPrompt.slice(0, 2000);
            const refs: IdentityRef[] = [];
            for (const identity of identities) {
              const mentioned =
                s.text.includes(identity.name) ||
                imagePrompt.includes(identity.name) ||
                videoPrompt.includes(identity.name);
              if (!mentioned) continue;
              // The template image travels with the segment (identityRefs)
              // and locks the look at generation time; no description
              // text is appended to either prompt (v26).
              refs.push(await toIdentityRef(ctx, identity));
            }
            return {
              key: s.key.slice(0, 24),
              title: s.title.slice(0, 40),
              text: s.text.slice(0, 1200),
              imagePrompt,
              videoPrompt,
              ending: s.ending,
              choices: s.ending
                ? []
                : s.choices
                    .filter((c) => keys.has(c.to) && c.to !== s.key)
                    .slice(0, 3)
                    .map((c) => ({ label: c.label.slice(0, 60), to: c.to })),
              identityRefs: refs.filter((r) => r.refBlobKey),
            };
          }),
        );
      const playable = segments.filter((s) => s.ending || s.choices.length > 0);
      if (playable.length < 3) {
        throw new Error("没能规划出可玩的分支故事，换个更具体的简报再试");
      }
      const startKey = playable.some((s) => s.key === result.startKey)
        ? result.startKey
        : playable[0]!.key;
      return {
        story: {
          title: (result.title || "互动故事").replace(/^《+|》+$/g, "").slice(0, 60),
          logline: result.logline.slice(0, 300),
          startKey,
          segments: playable,
        },
      };
    },
  }),

  saveInteractiveStory: defineAction({
    description:
      "Creates or updates one interactive story (whole branching graph as JSON) under a project.",
    request: z.object({
      id: z.string().min(1).optional(),
      projectId: z.string().min(1),
      title: z.string().trim().min(1).max(60),
      dataJson: z.string().min(2).max(500_000),
    }),
    response: z.object({ id: z.string() }),
    async handler(ctx, args) {
      try {
        JSON.parse(args.dataJson);
      } catch {
        throw new Error("故事数据格式不正确，已取消保存");
      }
      const db = ctx.db<typeof schema>();
      if (args.id) {
        await db
          .update(schema.interactiveStories)
          .set({ title: args.title, dataJson: args.dataJson, updatedAt: new Date() })
          .where(eq(schema.interactiveStories.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const id = crypto.randomUUID();
      await db.insert(schema.interactiveStories).values({
        id,
        projectId: args.projectId,
        title: args.title,
        dataJson: args.dataJson,
      });
      ctx.invalidateQueries();
      return { id };
    },
  }),

  listInteractiveStories: defineAction({
    description: "Lists a project's saved interactive stories with their full data.",
    request: z.object({ projectId: z.string().min(1) }),
    response: z.object({
      stories: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          dataJson: z.string(),
          updatedAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.interactiveStories)
        .where(eq(schema.interactiveStories.projectId, args.projectId))
        .orderBy(desc(schema.interactiveStories.updatedAt));
      return {
        stories: rows.map((r) => ({
          id: r.id,
          title: r.title,
          dataJson: r.dataJson,
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    },
  }),

  deleteInteractiveStory: defineAction({
    description: "Deletes one interactive story.",
    request: z.object({ id: z.string().min(1) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.interactiveStories)
        .where(eq(schema.interactiveStories.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  /* ---------- 制片厂接入（muse-video-prompt-skill / Muse-animated-short-film
     / muse-video-skill 三个开源工作流的有效部分，融进现有结构，不另起一套）：
     抽帧自动核对、短片制片流水线、六角色虚拟剧组、成片组装、实验案例库。
     重叠部分全部合并到既有能力：多段拼接走分段生成 + FFmpeg、抽帧复用抽帧
     插件、人物一致性走角色卡模板三锁、配乐走视频配乐插件。 ---------- */

  verifyVideoFrames: defineAction({
    description:
      "Frame-check verification for a finished video (from muse-video-prompt-skill's auto frame-check): the client samples frames from the generated video in the browser (reusing the frame-extraction pipeline) and sends them with the prompt the video was generated from; this action reads the frames against the prompt and returns a written report — which prompt elements actually made it into the picture, and which drifted (missing action, wrong scene or camera) — that the client attaches to the video node and settles into the case library. v43: when the client also passes the video's character reference (faceRefBlobKey — the card's featured-portrait crop when resolvable, else the whole card), the face becomes a MANDATORY check section: every sampled frame's protagonist face is compared against the reference item by item （脸型/眼睛/眉形/鼻子/嘴唇/下巴/妆容） on the same scale-free proportion rubric as checkSegmentFace, face drift is merged into the drifted list as 脸部漂移 items, and the overall score is capped at 60 whenever the face drifted (faceScore below the 78 'same person' floor, or the judge flags drift). Before v43 this action never received the card — video prompts carry no appearance text by design, so the face was not an input to the check at all and a report could read '62/100, 4 drifts' about action and camera while the face had plainly been re-rendered into a different person (the user's real segment-2 clip). The response's faceChecked / faceDrifted / faceScore / faceSummary fields let the client print the face verdict as its own report section and headline it in the node note; faceChecked=false means no reference was available (or it failed to load — faceSummary says so), never that the face passed. v44: the face section also itemizes 光线 (the light on the face — direction, brightness distribution, colour temperature — against the reference's light) and 变形 (the face warped: elongated, narrowed, features displaced), the two drift dimensions the user reported on the regenerated segment 2 that the v43 item set （脸型/眼睛/眉形/鼻子/嘴唇/下巴/妆容） still did not cover.",
    request: z.object({
      prompt: z.string().trim().min(1).max(2000),
      dialogue: z.string().trim().max(500).default(""),
      frames: z
        .array(
          z.object({
            dataBase64: z.string().min(1).max(4_000_000),
            mimeType: z.string().min(1).max(40),
          }),
        )
        .min(1)
        .max(6),
      // The character reference the face is checked against: the
      // card's featured-portrait crop when the client resolved one,
      // else the whole card. Absent = no face check is possible (the
      // report then covers prompt elements only, and says so).
      faceRefBlobKey: z.string().min(1).max(500).optional(),
      faceRefKind: z.enum(["crop", "card"]).optional(),
      // v45 write-back target: when the caller names the project +
      // node this video lives on, the finished report is written
      // into that node's verifyReport + statusNote server-side
      // before returning (see the v45 note at writeVerdictToNode).
      projectId: z.string().min(1).max(100).optional(),
      nodeId: z.string().min(1).max(100).optional(),
    }),
    response: z.object({
      score: z.number().int().min(0).max(100),
      matched: z.array(z.string()),
      drifted: z.array(z.object({ item: z.string(), detail: z.string() })),
      summary: z.string(),
      faceChecked: z.boolean(),
      faceDrifted: z.boolean(),
      faceScore: z.number().int().min(0).max(100).nullable(),
      faceSummary: z.string(),
      writeBack: z.enum(["ok", "failed", "skipped"]),
      writeBackError: z.string(),
    }),
    privileged: [Privileged.readBlobImage],
    async handler(ctx, args) {
      const images: InferenceImage[] = [];
      let faceRefImage: InferenceImage | null = null;
      let faceRefError = "";
      if (args.faceRefBlobKey) {
        try {
          faceRefImage = await imageFromBlobKey(ctx, args.faceRefBlobKey);
          images.push(faceRefImage);
        } catch (e) {
          faceRefError = e instanceof Error ? e.message : String(e);
        }
      }
      for (const f of args.frames) {
        if (f.mimeType !== "image/jpeg" && f.mimeType !== "image/png") {
          throw new Error("核对抽帧只支持 JPEG / PNG 图片");
        }
        images.push({
          dataBase64: f.dataBase64,
          mimeType: f.mimeType as "image/jpeg" | "image/png",
        });
      }
      const hasFaceRef = faceRefImage !== null;
      const faceSection = hasFaceRef
        ? [
            args.faceRefKind === "crop"
              ? "第 1 张图是这个角色的角色卡特写肖像格裁片（原图真实像素）——脸部核对的唯一基准：脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容、脸上的光线都以它为准。后面的图才是视频抽帧（按时间顺序）。"
              : "第 1 张图是这个角色的整张角色卡——脸部核对以卡上特写肖像格里的人物为准：脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容、脸上的光线都对着那张脸比。后面的图才是视频抽帧（按时间顺序）。",
            "【脸部核对是本次核对的必查项，不许跳过、不许含糊】逐帧把抽帧里主角的脸与基准严比，只比尺度无关的五官比例、妆容路数、脸部光线与脸形完整度（脸型长宽比例与轮廓、眼睛形状与相对大小、眉形走向、鼻子形状、嘴唇形状与厚薄、下巴形状；妆容只比浓淡大方向与唇色色系；脸部光线只比落在脸上的光——光源方向（光从哪个方向来、哪一侧脸更亮）、明暗分布（均匀柔和还是对比强烈、脸上有没有基准没有的硬阴影）、色温（偏暖、偏冷还是中性），基准是明亮均匀的柔和中性光时，帧里变成暖黄的侧向阳光、半边脸压进硬阴影、或明显偏冷偏黄就是光线漂移；脸部变形单独判——脸被拉长或压扁、变窄或变宽、五官相对位置被拉开或挤近、左右不对称地扭曲，就是变形，转头侧脸的正常透视不算）——细节糊、显得淡是尺度与运动造成的，不算漂移；五官比例本身变了（脸变长变窄、眼变小变细、鼻头变尖、唇变薄、下巴变尖变长）、妆的路数变了（淡妆变浓妆艳抹）、脸上的光变了（方向/明暗/色温对不上基准）、或脸被拉扯变形，就是脸部漂移。face.faceScore 取所有能看清脸的帧里最低的一帧，按这个刻度：90 以上＝同一个人只有细节损失；78–89＝同一个人，五官比例有轻微可见偏差；65–77＝已有一到两处五官比例漂移；65 以下＝多处比例漂移、已经是另一个人。face.drifted：任一可判读帧的五官比例、妆容路数、脸部光线或脸形完整度与基准对不上就给 true。face.items：把漂移的脸部项逐条列出（item 用「脸型」「眼睛」「眉形」「鼻子」「嘴唇」「下巴」「妆容」「光线」「变形」这样的名字，detail 说清偏成什么样、出现在哪一帧）；没有漂移给空数组。face.summary：一两句中文说清脸贴不贴卡。某一帧看不到脸就在 face.summary 里注明那一帧看不到脸、不计入；所有帧都看不到脸时 face.faceScore 给 0、face.drifted 给 false、face.summary 写明看不到脸无法对卡验脸。",
          ]
        : [];
      const result = await ctx.inference.complete(
        [
          ...faceSection,
          "下面是几张按时间顺序从一条刚生成的视频里抽出的帧。生成这条视频时用的提示词是：",
          `「${args.prompt}」`,
          args.dialogue ? `视频台词要求：「${args.dialogue}」` : "",
          "请逐条核对：提示词里的每个要素（主体是谁、场景、动作、镜头运动、光线氛围）在抽帧里是否真的出现并保持一致。matched 列出确实吃进画面的要素（一句一条）；drifted 列出偏掉的要素——动作没做出来、场景不对、镜头运动不符、服装颜色变亮变色、画面里多了提示词没有的东西，item 是偏掉的要素名、detail 说清偏成什么样（脸部漂移不用写进这里，写进 face.items）。看不清的要素不要猜，写进 drifted 并注明看不清。score 给 0–100 的整体贴合度：要素基本都对且无明显漂移给 85 以上，有一项关键漂移不超过 70，多项漂移更低。summary 用一两句中文总结这条视频的核对结论。全部用简体中文。",
        ]
          .filter(Boolean)
          .join("\n"),
        {
          system:
            "你是一名严格的视频成片核对员，只依据抽帧里真实看得见的内容下结论，绝不替生成结果圆场：提示词写了但画面里没有的、画面里变了样的，都要如实列为漂移；给了角色卡基准时，脸不是同一个人、脸上的光（方向/明暗/色温）与基准对不上、或脸被拉长压扁扭曲变形，就必须如实判脸部漂移，不许因为『大致是同一类长相』就放行。",
          schema: z.object({
            score: z.number(),
            matched: z.array(z.string()),
            drifted: z.array(
              z.object({ item: z.string(), detail: z.string() }),
            ),
            summary: z.string(),
            face: z
              .object({
                faceScore: z.number(),
                drifted: z.boolean(),
                items: z.array(
                  z.object({ item: z.string(), detail: z.string() }),
                ),
                summary: z.string(),
              })
              .nullable(),
          }),
          images,
        },
      );
      let score = Math.min(100, Math.max(0, Math.round(result.score) || 0));
      const drifted = result.drifted.map((d) => ({
        item: d.item.slice(0, 60),
        detail: d.detail.slice(0, 300),
      }));
      let faceChecked = false;
      let faceDrifted = false;
      let faceScore: number | null = null;
      let faceSummary = args.faceRefBlobKey
        ? `脸部核对没跑成：角色卡参考图读取失败${faceRefError ? `（${faceRefError.slice(0, 120)}）` : ""}，这次只按提示词核对了动作/场景/镜头`
        : "这次没有可用的角色卡参考图，只按提示词核对了动作/场景/镜头，没法对卡验脸";
      if (hasFaceRef && result.face) {
        faceChecked = true;
        faceScore = Math.min(
          100,
          Math.max(0, Math.round(result.face.faceScore) || 0),
        );
        // The server, not the judge's self-report, decides drift:
        // a worst-frame score under the "same person" floor (78) is
        // drift even if the judge forgot to flag it.
        faceDrifted =
          result.face.drifted ||
          faceScore < SEGMENT_VIDEO_FACE_PASS_SCORE;
        faceSummary = result.face.summary.slice(0, 400);
        if (faceDrifted) {
          const faceItems = result.face.items
            .map((d) => ({
              item: (d.item.startsWith("脸部漂移")
                ? d.item
                : `脸部漂移 · ${d.item}`
              ).slice(0, 60),
              detail: d.detail.slice(0, 300),
            }))
            .slice(0, 8);
          if (faceItems.length === 0) {
            faceItems.push({
              item: "脸部漂移",
              detail: faceSummary || "脸与角色卡对不上",
            });
          }
          drifted.unshift(...faceItems);
          // A drifted face caps the headline score: a clip whose
          // protagonist is no longer the card's person must not read
          // as a passing 62/100 on action points alone.
          score = Math.min(score, 60);
        }
      } else if (hasFaceRef) {
        faceSummary =
          "脸部核对没跑成：核对模型没有返回脸部结论，这次只按提示词核对了动作/场景/镜头";
      }
      const core = {
        score,
        matched: result.matched.map((s) => s.slice(0, 200)).slice(0, 12),
        drifted: drifted.slice(0, 16),
        summary: result.summary.slice(0, 500),
        faceChecked,
        faceDrifted,
        faceScore,
        faceSummary,
      };
      // v45: land the report on the node before returning — a
      // verdict that only exists in this response is one transport
      // hiccup away from never reaching the canvas (gen/示例任务A).
      const { report, note } = verifyReportAndNote(core);
      const wb = await writeVerdictToNode(
        ctx,
        args.projectId,
        args.nodeId,
        report,
        note,
      );
      return {
        ...core,
        writeBack: !wb.attempted
          ? ("skipped" as const)
          : wb.ok
            ? ("ok" as const)
            : ("failed" as const),
        writeBackError: wb.error.slice(0, 200),
      };
    },
  }),

  recordNodeVerifyReport: defineAction({
    description:
      "Writes a finished verification verdict onto a canvas node server-side: sets the node's verifyReport (the folded 「抽帧核对报告」 panel) and statusNote in the stored project graph. This is the write-back channel for checks that completed outside the live canvas client — e.g. an agent-run checkSegmentFace re-check whose verdict previously never reached the node (v45, segment 2 gen/示例任务A: re-check returned 未过 — face 58, lightingMatch false, pass false — while the node kept its stale '自动抽帧核对没跑成' note and the old report). Throws when the project/node does not exist or the write fails after retries, so a dropped verdict is loud, never silent.",
    request: z.object({
      projectId: z.string().min(1).max(100),
      nodeId: z.string().min(1).max(100),
      report: z.string().trim().min(1).max(6000),
      statusNote: z.string().trim().min(1).max(800),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const wb = await writeVerdictToNode(
        ctx,
        args.projectId,
        args.nodeId,
        args.report,
        args.statusNote,
      );
      if (!wb.ok) {
        throw new Error(`核对结论写回节点失败：${wb.error || "未知原因"}`);
      }
      return { ok: true as const };
    },
  }),

  checkSegmentFace: defineAction({
    description:
      "Face gate for segmented generation (v42): compares a segment's keyframe — or the first/middle/last frames sampled from a finished segment clip — DIRECTLY against the character card's featured-portrait crop (real pixels, passed by the client as faceRefBlobKey after the cached cropPanPortrait flow; the whole card when no crop exists), item by item: face shape, eyes, brows, nose, lips, chin, makeup, and the costume's actual colours (deep crimson + dark navy for the 示例角色 card). Diagnosis of the user's real 6-segment run (frames extracted and compared one by one): the two segments' prompts, reference images and four locks were structurally identical in the job audit records, so the drift was NOT a parameter-passing difference. Both keyframes deviate from the card's studio close-up in facial proportions to some degree (this image channel's rendering level at scene scale — segment 1's keyframe measures face 60 / makeup 68 under the scale-aware rubric, segment 2's face 58 / makeup 62 with a visibly brightened costume); segment 1's clip then held its keyframe's face consistently from first to last frame, while segment 2's clip compounded the deviation until its middle/last frames were a plainly different, heavy-makeup person — the severe drift the user reported. Nothing ever checked a keyframe before it anchored a segment, and the prompt-based verifyVideoFrames could not catch any of this (it even scored segment 2's clip 60/100 with 4 drifts and nothing acted on it), because video prompts deliberately carry no appearance text. The verdict is computed server-side with a scale-aware rubric (identity proportions and makeup tendency, never close-up detail). v43 recalibration (user's eye is the standard — visible proportion drift is drift): the keyframe gate passes only at the rubric's 'same person' band floor (face visible, faceScore ≥ 78, makeupScore ≥ 75) AND on the itemized verdict itself (a drifted face shape, or ≥2 drifted traits among face shape/eyes/brows/nose/lips/chin/makeup, fails regardless of score); the v42 lines (50/50/55) sat below the rubric's own <65 'already a different person' band and waved measured drift through. The video gate: every judgeable frame must be the same person with faceScore ≥ 78, makeup tendency and costume colours matching. The client regenerates a failing keyframe (never letting it anchor a video) and regenerates a failing segment clip on its own. The card-side portrait crop is resolved by the client beforehand through the cached two-step pan flow, so no sheet analysis is stacked under the comparison here; keyframe mode additionally locates and crops the frame's own face first (crop-vs-crop), because a full-body scene still judged whole-frame returns only 'cannot see it' verdicts. v44: the item set grows to ten — the previous eight plus 脸部光线 (the light ON the face: source direction, brightness distribution, colour temperature, compared against the reference's own light) and 脸部变形 (warping judged on its own: face elongated / narrowed / stretched, features displaced — independent of the same-person call). Deformation drift hard-fails the keyframe under the face-shape rule; video mode gains per-frame lightingMatch and deformed booleans, both required to pass. Diagnosis on the user's post-v43 regenerated segment 2 (gen/示例任务A, created 2026-11-23T06:07Z; the pre-fix clip was gen/示例任务B): the card's portrait is bright, even, neutral studio light, the clip re-lights the face with warm directional sunlight and a hard half-shadow while the face progressively elongates and narrows toward the last frame — neither dimension existed as a judged item in any gate before v44, which is why the drift still was not reported or blocked. v45: a later re-check of that same clip DID run and return 未过 (face 58, lightingMatch: false, pass: false), yet the verdict never reached the node — the node kept the stale '自动抽帧核对没跑成' note and the old folded report — because this action was a pure return value and its caller never patched the node. Now, when the caller passes projectId + nodeId, the handler writes the itemized verdict into that node's verifyReport + statusNote before returning (retried, with a trace write on failure) and reports writeBack/writeBackError; verifyVideoFrames does the same, and recordNodeVerifyReport exists for verdicts produced outside the live client. v46: the keyframe judgement is extracted into judgeKeyframeFace — one implementation shared by this action, the server-side gate in startGenerationJob (which refuses to create a video job from an unverified keyframe), and preserveKeyframeFace (which composites the card's portrait-crop pixels into the keyframe and judges the composited frame). v48: the startGenerationJob gate is re-scoped — the keyframe's face verdict is record-only there (the finished clip is face-swapped per-frame and the post-swap video-mode check of the swapped clip is the release gate); only deformation and faceless keyframes still refuse the job. This action's own keyframe/video verdicts and pass rules are unchanged.",
    request: z.object({
      kind: z.enum(["keyframe", "video"]),
      // The face reference: the card's featured-portrait crop when the
      // client could obtain one, else the whole card.
      faceRefBlobKey: z.string().min(1).max(500),
      faceRefKind: z.enum(["crop", "card"]),
      // Keyframe mode: the still to judge, by blobKey.
      frameBlobKey: z.string().min(1).max(500).optional(),
      // Video mode: first / middle / last frames sampled client-side.
      frames: z
        .array(
          z.object({
            dataBase64: z.string().min(1).max(4_000_000),
            mimeType: z.string().min(1).max(40),
          }),
        )
        .max(4)
        .optional(),
      // v45 write-back target: the keyframe node (keyframe mode) or
      // the segment video node (video mode) this verdict belongs to.
      // When named, the itemized verdict is written into that node's
      // verifyReport + statusNote before returning.
      projectId: z.string().min(1).max(100).optional(),
      nodeId: z.string().min(1).max(100).optional(),
    }),
    response: z.object({
      kind: z.enum(["keyframe", "video"]),
      pass: z.boolean(),
      unverifiable: z.boolean(),
      faceScore: z.number().int().min(0).max(100),
      makeupScore: z.number().int().min(0).max(100).nullable(),
      items: z.array(
        z.object({
          key: z.string(),
          label: z.string(),
          match: z.boolean(),
          note: z.string(),
        }),
      ),
      frames: z.array(
        z.object({
          label: z.string(),
          faceVisible: z.boolean(),
          samePerson: z.boolean(),
          faceScore: z.number().int().min(0).max(100),
          makeupMatch: z.boolean(),
          costumeMatch: z.boolean(),
          lightingMatch: z.boolean(),
          deformed: z.boolean(),
          note: z.string(),
        }),
      ),
      summary: z.string(),
      writeBack: z.enum(["ok", "failed", "skipped"]),
      writeBackError: z.string(),
    }),
    privileged: [
      Privileged.readBlobImage,
      Privileged.cropBlobImage,
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
    ],
    async handler(ctx, args) {
      const faceRef = await imageFromBlobKey(ctx, args.faceRefBlobKey);
      if (args.kind === "keyframe") {
        if (!args.frameBlobKey) throw new Error("验关键帧需要 frameBlobKey");
        // v46: the judgement itself lives in judgeKeyframeFace (one
        // implementation, shared with the server-side video gate in
        // startGenerationJob and the pixel-composite verdict in
        // preserveKeyframeFace) — crop-vs-crop, 10 items, same pass
        // rule. This action only adds the node write-back.
        const core = await judgeKeyframeFace(
          ctx,
          faceRef,
          args.faceRefKind,
          args.frameBlobKey,
        );
        return attachFaceWriteBack(
          ctx,
          args.projectId,
          args.nodeId,
          args.faceRefKind,
          core,
        );
      }
      // ---- video mode: first / middle / last sampled frames.
      // v49: the judgement itself lives in judgeVideoFrames (one
      // implementation, shared with the async face-swap completion
      // in getFaceSwapJob, whose frames are extracted on the host).
      // This action only validates the client-sampled frames and
      // adds the node write-back.
      const framesIn = args.frames ?? [];
      if (framesIn.length === 0) throw new Error("验段视频需要抽帧");
      const frameImages: InferenceImage[] = [];
      for (const f of framesIn) {
        if (f.mimeType !== "image/jpeg" && f.mimeType !== "image/png") {
          throw new Error("验脸抽帧只支持 JPEG / PNG 图片");
        }
        frameImages.push({
          dataBase64: f.dataBase64,
          mimeType: f.mimeType as "image/jpeg" | "image/png",
        });
      }
      const core = await judgeVideoFrames(
        ctx,
        faceRef,
        args.faceRefKind,
        frameImages,
      );
      return attachFaceWriteBack(
        ctx,
        args.projectId,
        args.nodeId,
        args.faceRefKind,
        core,
      );
    },
  }),

  preserveKeyframeFace: defineAction({
    description:
      "Face-PIXEL preservation for a segment keyframe (v46): the downstream image model re-renders the face even from a clean, first-position portrait-crop reference (user's real canvas, measured: segment keyframes at face 60 / 62 against the ≥78 gate, with the crop verified clean, undistorted and passed first — the pixels and the passing were fine, the model redraws anyway), and the generate_media contract exposes no denoise/strength control, so a low-denoise img2img route does not exist on this channel. This action instead preserves the pixels deterministically: it locates three facial landmarks (both eye centres + chin tip) in both the generated keyframe and the card's featured-portrait crop (faceRefBlobKey — real pixels), derives the similarity transform from the eye pairs exactly, verifies it against the chin (a mispredicted chin refuses the paste), and composites the crop's pixels into the frame through a feathered elliptical mask multiplied by a source content mask (gm; only that ellipse is replaced, the rest of the frame is untouched), stored as a NEW image asset, and judged with the exact checkSegmentFace keyframe rubric (judgeKeyframeFace, face box derived from the landmarks) — the returned verdict is for the COMPOSITED frame, and with projectId + nodeId it is written onto the keyframe node before returning. Alignment is on landmarks, not boxes: live attempts taught why — box-to-box pasting produced a giant tilted head (the frame's hair box is inflated by wind-blown hair; the card crop is a tight close-up whose head is itself tilted ~30°), and a box+angle locator's variance once put the patch half off the face (gate caught it at face 55; the chin verification now refuses that geometry before pasting). When compositing must not run — face not visible, profile/back view, tilt beyond correction, chin verification failed, face too small in frame, coverage insufficient, or the host composite fails — it returns applied=false with the reason in plain words; the caller then face-checks the raw frame and must state on the node that its face is model-redrawn pixels. It never silently falls back: applied is explicit, and a failed composite is a stated reason, not a quiet redraw.",
    request: z.object({
      projectId: z.string().min(1),
      // The generated keyframe to preserve the face in.
      frameBlobKey: z.string().min(1).max(500),
      // The card's featured-portrait crop (real pixels) — the same
      // face reference the segmented gate checks against.
      faceRefBlobKey: z.string().min(1).max(500),
      faceRefKind: z.enum(["crop", "card"]),
      // Write-back target: the keyframe node the verdict belongs to.
      nodeId: z.string().min(1).max(100).optional(),
    }),
    response: z.object({
      applied: z.boolean(),
      // Why compositing did not run (empty when applied).
      reason: z.string(),
      // The composited frame (null when not applied).
      blobKey: z.string().nullable(),
      url: z.string().nullable(),
      // The face-gate verdict for the COMPOSITED frame (null when
      // not applied — no verdict was computed).
      verdict: z
        .object({
          kind: z.enum(["keyframe", "video"]),
          pass: z.boolean(),
          unverifiable: z.boolean(),
          faceScore: z.number().int().min(0).max(100),
          makeupScore: z.number().int().min(0).max(100).nullable(),
          items: z.array(
            z.object({
              key: z.string(),
              label: z.string(),
              match: z.boolean(),
              note: z.string(),
            }),
          ),
          frames: z.array(
            z.object({
              label: z.string(),
              faceVisible: z.boolean(),
              samePerson: z.boolean(),
              faceScore: z.number().int().min(0).max(100),
              makeupMatch: z.boolean(),
              costumeMatch: z.boolean(),
              lightingMatch: z.boolean(),
              deformed: z.boolean(),
              note: z.string(),
            }),
          ),
          summary: z.string(),
          writeBack: z.enum(["ok", "failed", "skipped"]),
          writeBackError: z.string(),
        })
        .nullable(),
    }),
    privileged: [
      Privileged.readBlobImage,
      Privileged.cropBlobImage,
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
      Privileged.compositeFacePixels,
    ],
    async handler(ctx, args) {
      const notApplied = (reason: string) => ({
        applied: false,
        reason,
        blobKey: null,
        url: null,
        verdict: null,
      });
      const frameImage = await imageFromBlobKey(ctx, args.frameBlobKey);
      // Locate three facial LANDMARKS (both eye centres + chin tip)
      // in BOTH images: the composite derives its similarity
      // transform from the eye pairs exactly and verifies it against
      // the chin before pasting. The earlier box+angle locator was
      // too variable — one live run's estimates were far enough off
      // to paste the patch half off the face (the gate caught it at
      // face 55 and refused the frame, but the composite itself must
      // refuse bad geometry instead of producing a torn face).
      const pointShape = z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
      });
      const locateShape = z.object({
        faceVisible: z.boolean(),
        leftEye: pointShape.nullable(),
        rightEye: pointShape.nullable(),
        chin: pointShape.nullable(),
        pose: z.enum([
          "frontal",
          "three-quarter",
          "profile",
          "back",
          "unknown",
        ]),
      });
      type FaceLoc = z.infer<typeof locateShape>;
      const locate = async (
        img: InferenceImage,
        who: string,
      ): Promise<FaceLoc> =>
        ctx.inference.complete(
          `只回答四件事，都只针对这张图里的${who}。faceVisible：画面里能不能看到她的脸（正脸、侧脸、3/4 侧脸都可以；脸被遮挡、背对镜头、或画面里根本没有这个人物时给 false）。leftEye / rightEye：只有 faceVisible 为真时才给——她两眼的中心点（瞳孔位置），用 0 到 1 的相对坐标（按整图宽高归一化）：leftEye 是画面左边的那只眼，rightEye 是画面右边的那只眼，定位尽量准到眼中心。chin：只有 faceVisible 为真时才给——她下巴尖的最低点，同样用 0 到 1 的相对坐标。pose：她头部的朝向——frontal（正脸或接近正脸，两眼都看得清）、three-quarter（3/4 侧脸，能看到大半张脸）、profile（接近纯侧面，只看到半张脸）、back（后脑勺/背对镜头）、unknown（看不出）。`,
          { schema: locateShape, images: [img] },
        );
      let loc: FaceLoc;
      try {
        loc = await locate(frameImage, "主要人物（穿着英雄服装的女主角）");
      } catch {
        return notApplied("没能定位这张关键帧里的脸（定位调用失败）");
      }
      if (!loc.faceVisible || !loc.leftEye || !loc.rightEye || !loc.chin) {
        return notApplied("关键帧里看不到主角的脸，没有可合成的位置");
      }
      if (loc.pose === "profile" || loc.pose === "back") {
        return notApplied(
          loc.pose === "profile"
            ? "本帧是接近纯侧面的脸，卡上肖像裁片是正脸，像素贴上去只会更假，本帧未做像素合成"
            : "本帧人物背对镜头，看不到脸，本帧未做像素合成",
        );
      }
      if (loc.pose === "unknown") {
        return notApplied("本帧头部朝向看不清，不冒险贴脸像素，本帧未做像素合成");
      }
      const dstIPD = Math.hypot(
        loc.rightEye.x - loc.leftEye.x,
        loc.rightEye.y - loc.leftEye.y,
      );
      if (dstIPD < 0.015) {
        return notApplied("脸在画面里太小（远景），贴入的像素到那个尺度也留不住细节，本帧未做像素合成");
      }
      // The face reference must be the tight portrait CROP: pasting a
      // whole multi-panel card would be nonsense. The segmented flow
      // always passes the crop; a whole-card reference is refused
      // loudly here rather than silently misused.
      if (args.faceRefKind !== "crop") {
        return notApplied("脸部参考是整张卡而不是特写肖像格裁片，无法按五官贴入，本帧未做像素合成");
      }
      const faceRefImage = await imageFromBlobKey(ctx, args.faceRefBlobKey);
      let refLoc: FaceLoc;
      try {
        refLoc = await locate(faceRefImage, "人物");
      } catch {
        return notApplied("没能定位肖像裁片里的五官（定位调用失败），本帧未做像素合成");
      }
      if (!refLoc.faceVisible || !refLoc.leftEye || !refLoc.rightEye || !refLoc.chin) {
        return notApplied("肖像裁片里定位不到五官，无法对齐贴入，本帧未做像素合成");
      }
      if (refLoc.pose === "profile" || refLoc.pose === "back") {
        return notApplied("肖像裁片里是侧脸/背面，与本帧正脸对不齐，本帧未做像素合成");
      }
      // Composite with ONE geometry retry: the chin verification
      // inside the host composite can refuse a locate whose
      // landmarks were a bad draw (vision locators vary run to run,
      // and this frame's face is small and 3/4-turned). A refused
      // geometry earns exactly one fresh locate of both images —
      // pose verdicts are NOT re-rolled (they come from the first
      // locate); only the landmark points are redrawn. A second
      // refusal is final and stated.
      let composited: { path: string; width: number; height: number } | null =
        null;
      let compositeReason = "";
      let curLoc = loc;
      let curRefLoc = refLoc;
      for (let tryN = 0; tryN < 2 && !composited; tryN++) {
        if (tryN > 0) {
          try {
            const freshFrame = await locate(
              frameImage,
              "主要人物（穿着英雄服装的女主角）",
            );
            if (
              freshFrame.faceVisible &&
              freshFrame.leftEye &&
              freshFrame.rightEye &&
              freshFrame.chin
            ) {
              curLoc = { ...curLoc, ...freshFrame, pose: curLoc.pose };
            }
            const freshRef = await locate(faceRefImage, "人物");
            if (
              freshRef.faceVisible &&
              freshRef.leftEye &&
              freshRef.rightEye &&
              freshRef.chin
            ) {
              curRefLoc = { ...curRefLoc, ...freshRef, pose: curRefLoc.pose };
            }
          } catch {
            break;
          }
        }
        if (
          !curLoc.leftEye ||
          !curLoc.rightEye ||
          !curLoc.chin ||
          !curRefLoc.leftEye ||
          !curRefLoc.rightEye ||
          !curRefLoc.chin
        ) {
          compositeReason = "定位不到完整的双眼与下巴地标";
          break;
        }
        try {
          composited = await ctx.executePrivileged(
            Privileged.compositeFacePixels,
            {
              frameBlobKey: args.frameBlobKey,
              faceBlobKey: args.faceRefBlobKey,
              srcLeftEye: curRefLoc.leftEye,
              srcRightEye: curRefLoc.rightEye,
              srcChin: curRefLoc.chin,
              dstLeftEye: curLoc.leftEye,
              dstRightEye: curLoc.rightEye,
              dstChin: curLoc.chin,
              outName: `job-${crypto.randomUUID()}-facecomposite`,
            },
          );
        } catch (e) {
          compositeReason = e instanceof Error ? e.message : "未知错误";
          composited = null;
        }
      }
      if (!composited) {
        return notApplied(
          `宿主像素合成失败（${compositeReason}），本帧未做像素合成`,
        );
      }
      // The landmarks that actually produced the accepted composite
      // are the ones the judge's face box is derived from.
      loc = curLoc;
      let bytes: Buffer;
      try {
        const img = await mediaFileToImage(ctx, composited.path);
        bytes = Buffer.from(img.dataBase64, "base64");
      } finally {
        await ctx
          .executePrivileged(Privileged.removeMediaFile, {
            path: composited.path,
          })
          .catch(() => undefined);
      }
      if (bytes.length === 0) {
        return notApplied("宿主像素合成产出的文件是空的，本帧未做像素合成");
      }
      const blobKey = `gen/${crypto.randomUUID()}.png`;
      await ctx.blobs.put(blobKey, bytes, { contentType: "image/png" });
      const db = ctx.db<typeof schema>();
      await db.insert(schema.assets).values({
        id: crypto.randomUUID(),
        projectId: args.projectId,
        kind: "image",
        blobKey,
        prompt: "分段关键帧 · 脸部像素合成（角色卡特写肖像格原像素羽化贴入）",
      });
      const url = await ctx.blobs.getUrl(blobKey);
      // Judge the COMPOSITED frame with the gate's own rubric. The
      // judge crops the frame's face+hair box; that box is derived
      // from the landmarks that produced the accepted composite
      // (eye-mid, eye distance, eye→chin distance) — no second
      // locator lottery.
      const finL = curLoc.leftEye;
      const finR = curLoc.rightEye;
      const finC = curLoc.chin;
      if (!finL || !finR || !finC) {
        return notApplied("定位不到完整的双眼与下巴地标，本帧未做像素合成");
      }
      const finIPD = Math.hypot(finR.x - finL.x, finR.y - finL.y);
      const midX = (finL.x + finR.x) / 2;
      const midY = (finL.y + finR.y) / 2;
      const eyeChin = Math.max(0.01, finC.y - midY);
      const hairX = Math.max(0, midX - 1.3 * finIPD);
      const hairY = Math.max(0, midY - 1.05 * eyeChin);
      const hairBox: SheetCellBox = {
        x: hairX,
        y: hairY,
        w: Math.min(1 - hairX, Math.max(0.03, finIPD * 2.6)),
        h: Math.min(1 - hairY, Math.max(0.03, eyeChin * 2.6)),
      };
      const core = await judgeKeyframeFace(
        ctx,
        faceRefImage,
        args.faceRefKind,
        blobKey,
        hairBox,
      );
      const verdict = await attachFaceWriteBack(
        ctx,
        args.projectId,
        args.nodeId,
        args.faceRefKind,
        core,
      );
      ctx.invalidateQueries();
      return { applied: true, reason: "", blobKey, url, verdict };
    },
  }),

  faceSwapVideo: defineAction({
    description:
      "STARTS an async Deep Live Cam face swap for a GENERATED VIDEO (v49 — replaces the v48 synchronous action, which ran the ~6-minute host-CPU swap inside the action call and therefore hit the daemon's ~30s action cap on every real run: the swap process finished and wrote its output, but the timed-out action never ingested the file or wrote the node record, so the swapped clip never reached the canvas — verified on the user's real canvas 2026-11-23, two completed outputs orphaned in .generated-media, segment-2 node unchanged). This action only starts: it resolves the source face (the character card's featured-portrait crop — the same crop the face gate judges against; explicit sourceBlobKey wins, else identityId / cardBlobKey / the project's character cards via the pan-cache crop or a fresh locate+crop), records a face_swap_jobs row, launches swap_video.py as a DETACHED host process (inswapper_128_fp16 + insightface buffalo_l; per frame it swaps the RIGHTMOST face — the protagonist, never the largest, which in the verified test was the masked robber — auto-pads a frame-filling source portrait, and muxes the original audio back), spawns a watcher task that polls getFaceSwapJob so the completion lands even with the canvas page closed, and returns { jobId, status: 'running' } immediately. A swap already running for the same node + target is returned instead of starting a duplicate (the v48 incident raced two). existingOutName adopts a finished pre-v49 output file (job-<uuid>-faceswapvideo in .generated-media) without re-running the swap; its per-frame stats are unrecoverable (they died with the timed-out call), so its completion is judged by the post-swap face gate alone. If the Deep Live Cam environment is unreachable, the start throws a plain-words error and writes that failure onto the node — the swap is never silently skipped. Poll getFaceSwapJob for the result.",
    request: z.object({
      projectId: z.string().min(1),
      // The generated video whose frames get the card's face.
      targetVideoBlobKey: z.string().min(1).max(500),
      // The source face: the card's featured-portrait crop (the same
      // crop the face gate uses). Omit to resolve from the project
      // identity instead.
      sourceBlobKey: z.string().min(1).max(500).optional(),
      identityId: z.string().min(1).max(100).optional(),
      cardBlobKey: z.string().min(1).max(500).optional(),
      // Write-back target: the video node the swap record belongs to.
      nodeId: z.string().min(1).max(100).optional(),
      // Adopt a finished pre-v49 output instead of running a new
      // swap: the output stem ("job-<uuid>-faceswapvideo") of a file
      // already sitting in .generated-media.
      existingOutName: z
        .string()
        .regex(
          /^job-[A-Za-z0-9-]+-faceswapvideo$/,
          "existingOutName must be a job video face-swap name",
        )
        .optional(),
    }),
    response: z.object({
      jobId: z.string(),
      status: z.literal("running"),
      sourceBlobKey: z.string(),
      sourceHow: z.string(),
      adoptedExisting: z.boolean(),
      alreadyRunning: z.boolean(),
    }),
    privileged: [
      Privileged.startFaceSwapVideo,
      Privileged.faceSwapVideoResult,
      Privileged.readBlobImage,
      Privileged.cropBlobImage,
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
    ],
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // Dedupe: a swap already running for this node + target IS this
      // job — the v48 incident raced two swaps of the same clip
      // against each other for the same CPU.
      if (args.nodeId) {
        const existing = await db
          .select()
          .from(schema.faceSwapJobs)
          .where(
            and(
              eq(schema.faceSwapJobs.projectId, args.projectId),
              eq(schema.faceSwapJobs.nodeId, args.nodeId),
              eq(
                schema.faceSwapJobs.targetVideoBlobKey,
                args.targetVideoBlobKey,
              ),
              inArray(schema.faceSwapJobs.status, ["running", "completing"]),
            ),
          )
          .limit(1);
        const ex = existing[0];
        if (ex) {
          // v57: before honouring the dedupe lock, re-check whether
          // the existing job is actually dead. A swap whose wrapper
          // died without writing its .exit record stays "running"
          // forever (see the v57 dead-job check in
          // faceSwapVideoResult), so returning alreadyRunning here
          // unconditionally would lock out every retry. Only a
          // "failed" recheck verdict releases the lock; "running",
          // "done", or a failed recheck call all keep the current
          // behaviour — return the old job as alreadyRunning and let
          // the caller keep polling it.
          let releaseLock = false;
          try {
            const recheck = await ctx.executePrivileged(
              Privileged.faceSwapVideoResult,
              {
                outName: ex.outName,
                adoptExisting: parseSwapStats(ex.statsJson)
                  .adoptExisting,
              },
            );
            if (recheck.state === "failed") {
              await db
                .update(schema.faceSwapJobs)
                .set({
                  status: "error",
                  error: recheck.error.slice(0, 500),
                  updatedAt: new Date(),
                })
                .where(
                  and(
                    eq(schema.faceSwapJobs.id, ex.id),
                    inArray(schema.faceSwapJobs.status, [
                      "running",
                      "completing",
                    ]),
                  ),
                );
              releaseLock = true;
            }
          } catch {
            // Recheck itself failed — fail closed, keep the lock.
          }
          if (!releaseLock) {
            return {
              jobId: ex.id,
              status: "running" as const,
              sourceBlobKey: ex.sourceBlobKey,
              sourceHow: ex.sourceHow,
              adoptedExisting: false,
              alreadyRunning: true,
            };
          }
          // Lock released: re-run the dedupe query in case another
          // caller started a replacement job in the meantime; only
          // fall through to creating a new job when none exists.
          const stillThere = await db
            .select()
            .from(schema.faceSwapJobs)
            .where(
              and(
                eq(schema.faceSwapJobs.projectId, args.projectId),
                eq(schema.faceSwapJobs.nodeId, args.nodeId),
                eq(
                  schema.faceSwapJobs.targetVideoBlobKey,
                  args.targetVideoBlobKey,
                ),
                inArray(schema.faceSwapJobs.status, [
                  "running",
                  "completing",
                ]),
              ),
            )
            .limit(1);
          const ex2 = stillThere[0];
          if (ex2) {
            return {
              jobId: ex2.id,
              status: "running" as const,
              sourceBlobKey: ex2.sourceBlobKey,
              sourceHow: ex2.sourceHow,
              adoptedExisting: false,
              alreadyRunning: true,
            };
          }
        }
      }
      const source = await resolveFaceSwapSource(ctx, args.projectId, {
        sourceBlobKey: args.sourceBlobKey,
        identityId: args.identityId,
        cardBlobKey: args.cardBlobKey,
      });
      const jobId = crypto.randomUUID();
      const outName = args.existingOutName ?? `job-${jobId}-faceswapvideo`;
      await db.insert(schema.faceSwapJobs).values({
        id: jobId,
        projectId: args.projectId,
        nodeId: args.nodeId ?? null,
        targetVideoBlobKey: args.targetVideoBlobKey,
        sourceBlobKey: source.blobKey,
        sourceHow: source.how,
        outName,
        status: "running",
        statsJson: args.existingOutName
          ? JSON.stringify({ adoptExisting: true })
          : "",
      });
      if (!args.existingOutName) {
        try {
          await ctx.executePrivileged(Privileged.startFaceSwapVideo, {
            sourceBlobKey: source.blobKey,
            targetVideoBlobKey: args.targetVideoBlobKey,
            outName,
          });
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          await db
            .update(schema.faceSwapJobs)
            .set({
              status: "error",
              error: msg.slice(0, 500),
              updatedAt: new Date(),
            })
            .where(eq(schema.faceSwapJobs.id, jobId));
          if (args.nodeId) {
            await writeVerdictToNode(
              ctx,
              args.projectId,
              args.nodeId,
              `视频换脸没能启动：${msg}`,
              `视频换脸修复没跑成：${msg.slice(0, 300)}`,
            ).catch(() => undefined);
          }
          throw e;
        }
      }
      // Watcher task: polls getFaceSwapJob server-side so the
      // completion (ingest + post-swap gate + node write-back) lands
      // even if the canvas page is closed before the swap finishes.
      // If the spawn itself fails, the canvas client's own polling
      // still drives the same completion — the watcher is a second
      // driver, never the only one.
      const message = [
        `你是无限画布的换脸任务看守者，只完成下面这一件事，不要做任何其他事，不要向用户提问，不要生成任何文件。`,
        ``,
        `背景：一段视频的 Deep Live Cam 逐帧换脸已经在服务端后台启动（本机 CPU，48 帧约 6 分钟），换脸任务 id 是 ${jobId}。收尾（把换脸后的视频入库、对换脸后视频抽帧验脸、把记录写回画布节点、验脸通过才把节点换成换脸版）由服务端动作 getFaceSwapJob 在被调用时执行——你的工作只是反复调用它，直到任务结束，让收尾真正发生。`,
        ``,
        `1. 调用 artifact 动作 "getFaceSwapJob"：artifact.invoke_action，slug 为 "wu-xian-hua-bu"，action_name 为 "getFaceSwapJob"，args 为 { "jobId": "${jobId}" }。`,
        `2. 返回 status 是 "running" 时：等约 60 秒（用 exec 跑 sleep 60）再重复第 1 步，最多重复 40 次。`,
        `3. 返回 status 是 "done" 或 "error" 时：任务已结束，你的工作完成，不要再调用任何动作。`,
        `4. 40 次后仍是 "running"：最后再调用一次 getFaceSwapJob，然后结束，不要报错（画布端打开时也会继续轮询收尾）。`,
      ].join("\n");
      await ctx.agent
        .spawnTask(message, {
          expectsAction: "getFaceSwapJob",
          dedupeKey: `faceswap-${jobId}`,
        })
        .catch(() => null);
      ctx.invalidateQueries();
      return {
        jobId,
        status: "running" as const,
        sourceBlobKey: source.blobKey,
        sourceHow: source.how,
        adoptedExisting: Boolean(args.existingOutName),
        alreadyRunning: false,
      };
    },
  }),

  getFaceSwapJob: defineAction({
    description:
      "Polls one async Deep Live Cam video face swap (started by faceSwapVideo) and, on the first poll that finds the detached swap process finished, performs the completion EXACTLY ONCE (claimed via a status transition, so the canvas client and the watcher task can poll concurrently without double-ingesting): the swapped clip is ingested as a NEW video asset (the original video is untouched), its first/middle/last frames are extracted on the host and judged against the swap's source face with the same video-mode face gate checkSegmentFace runs (judgeVideoFrames — every judgeable frame the same person at ≥78, makeup tendency, costume colours, face lighting, no deformation), and the combined record (swap stats: frames / swapped / skipped / ArcFace simMean·simMin·simMax — or, for an adopted pre-v49 output, the honest note that its stats died with the timed-out call — plus the itemized post-swap verdict) is written onto the target video node. ONLY a passing verdict points the node at the swapped clip; a failing, unverifiable or un-runnable gate keeps the original video on the node and says so in the record. A failed swap marks the job error and writes the failure onto the node. While the swap is still running the action just returns status 'running'.",
    request: z.object({
      jobId: z.string().min(1).max(100),
    }),
    response: faceSwapJobResponse,
    privileged: [
      Privileged.faceSwapVideoResult,
      Privileged.extractVideoFrames,
      Privileged.readBlobImage,
      Privileged.cropBlobImage,
      Privileged.readMediaFileChunk,
      Privileged.removeMediaFile,
    ],
    async handler(
      ctx,
      args,
    ): Promise<z.infer<typeof faceSwapJobResponse>> {
      const db = ctx.db<typeof schema>();
      type JobRow = typeof schema.faceSwapJobs.$inferSelect;
      const load = async (): Promise<JobRow> => {
        const rows = await db
          .select()
          .from(schema.faceSwapJobs)
          .where(eq(schema.faceSwapJobs.id, args.jobId))
          .limit(1);
        const row = rows[0];
        if (!row) throw new Error("换脸任务不存在");
        return row;
      };
      const toResponse = async (
        row: JobRow,
        writeBack: "ok" | "failed" | "skipped",
        writeBackError: string,
      ): Promise<z.infer<typeof faceSwapJobResponse>> => {
        const { stats } = parseSwapStats(row.statsJson);
        let verdict: FaceGateCore | null = null;
        let verdictError = "";
        if (row.verdictJson) {
          try {
            const v = JSON.parse(row.verdictJson) as {
              verdict?: FaceGateCore | null;
              verdictError?: unknown;
            };
            verdict = v.verdict ?? null;
            verdictError =
              typeof v.verdictError === "string" ? v.verdictError : "";
          } catch {
            // A claim token sits in verdictJson while a completion is
            // in flight — not a verdict; the job reads as running.
          }
        }
        return {
          jobId: row.id,
          status:
            row.status === "done"
              ? "done"
              : row.status === "error"
                ? "error"
                : "running",
          error: row.error ?? "",
          newBlobKey: row.resultBlobKey,
          url: row.resultBlobKey
            ? await ctx.blobs.getUrl(row.resultBlobKey)
            : null,
          frames: stats?.frames ?? null,
          swapped: stats?.swapped ?? null,
          skipped: stats?.skipped ?? null,
          simMean: stats?.simMean ?? null,
          simMin: stats?.simMin ?? null,
          simMax: stats?.simMax ?? null,
          sourcePadded: stats?.sourcePadded ?? null,
          statsKnown: stats?.statsKnown ?? false,
          sourceBlobKey: row.sourceBlobKey,
          sourceHow: row.sourceHow,
          verdict,
          verdictError,
          adopted: row.adopted === 1,
          writeBack,
          writeBackError,
        };
      };
      let job = await load();
      if (job.status === "done" || job.status === "error") {
        return toResponse(job, "skipped", "");
      }
      if (job.status === "completing") {
        // Another poller claimed the completion and is running it.
        // v67: the claim EXPIRES after 10 minutes — if the claiming
        // call died mid-completion (its action call was cut off),
        // the job would otherwise sit in "completing" forever and
        // every later poll would report "running" while nothing
        // runs, stalling the segmented segment that waits on this
        // swap. The completion itself (ingest + frame extraction +
        // face gate) takes minutes at most, so a claim older than
        // 10 minutes is a dead claim: release it back to "running"
        // (clearing the claim token parked in verdictJson) and let
        // THIS poll run the completion below.
        if (Date.now() - job.updatedAt.getTime() <= 10 * 60 * 1000) {
          return toResponse(job, "skipped", "");
        }
        const released = await db
          .update(schema.faceSwapJobs)
          .set({ status: "running", verdictJson: "", updatedAt: new Date() })
          .where(
            and(
              eq(schema.faceSwapJobs.id, job.id),
              eq(schema.faceSwapJobs.status, "completing"),
            ),
          )
          .returning({ id: schema.faceSwapJobs.id });
        if (released.length === 0) {
          // Someone else re-claimed or finished it meanwhile.
          job = await load();
          return toResponse(job, "skipped", "");
        }
        job = await load();
      }
      const { adoptExisting } = parseSwapStats(job.statsJson);
      const res = await ctx.executePrivileged(Privileged.faceSwapVideoResult, {
        outName: job.outName,
        adoptExisting,
      });
      if (res.state === "running") {
        return toResponse(job, "skipped", "");
      }
      if (res.state === "failed") {
        const msg = res.error || "Deep Live Cam 视频换脸失败";
        await db
          .update(schema.faceSwapJobs)
          .set({
            status: "error",
            error: msg.slice(0, 500),
            updatedAt: new Date(),
          })
          .where(eq(schema.faceSwapJobs.id, job.id));
        let wb: VerdictWriteOutcome = {
          attempted: false,
          ok: false,
          error: "",
        };
        if (job.nodeId) {
          wb = await writeFaceSwapToNode(ctx, job.projectId, job.nodeId, {
            report: `视频换脸失败：${msg}`,
            note: `视频换脸修复没跑成：${msg.slice(0, 300)}`,
          });
        }
        job = await load();
        return toResponse(
          job,
          !wb.attempted ? "skipped" : wb.ok ? "ok" : "failed",
          wb.error.slice(0, 200),
        );
      }
      // The swap finished: claim the completion so exactly one
      // poller runs it (the claim token parks in verdictJson until
      // the real verdict replaces it).
      const claimed = await db
        .update(schema.faceSwapJobs)
        .set({
          status: "completing",
          verdictJson: crypto.randomUUID(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.faceSwapJobs.id, job.id),
            eq(schema.faceSwapJobs.status, "running"),
          ),
        )
        .returning({ id: schema.faceSwapJobs.id });
      if (claimed.length === 0) {
        job = await load();
        return toResponse(job, "skipped", "");
      }
      const stats: FaceSwapStats = {
        frames: res.frames,
        swapped: res.swapped,
        skipped: res.skipped,
        simMean: res.simMean,
        simMin: res.simMin,
        simMax: res.simMax,
        sourcePadded: res.sourcePadded,
        statsKnown: res.statsKnown,
        adoptExisting,
      };
      try {
        if (!res.path) {
          throw new Error("换脸进程报告完成，但没有给出产出文件");
        }
        const bytes = await mediaFileToBuffer(ctx, res.path);
        const newBlobKey = `gen/${crypto.randomUUID()}.mp4`;
        await ctx.blobs.put(newBlobKey, bytes, {
          contentType: "video/mp4",
        });
        await db.insert(schema.assets).values({
          id: crypto.randomUUID(),
          projectId: job.projectId,
          kind: "video",
          blobKey: newBlobKey,
          prompt:
            "视频换脸 · Deep Live Cam 逐帧换脸（inswapper，源脸为角色卡特写肖像格，每帧换最右侧的脸，原音轨已拷回）",
        });
        // Host run files: a fresh run's are removed now that the
        // bytes live in blob storage; an adopted pre-v49 output is
        // KEPT on disk (it is the user's only other copy and may be
        // adopted again for another node).
        if (!adoptExisting) {
          for (const p of [
            res.path,
            `${MEDIA_DIR}/${job.outName}-target.mp4`,
            `${MEDIA_DIR}/${job.outName}.stdout`,
            `${MEDIA_DIR}/${job.outName}.log`,
            `${MEDIA_DIR}/${job.outName}.exit`,
          ]) {
            await ctx
              .executePrivileged(Privileged.removeMediaFile, { path: p })
              .catch(() => undefined);
          }
        }
        // Post-swap face gate: host-extracted first / middle / last
        // frames of the SWAPPED clip against the swap's own source
        // face — the release condition for adopting the clip.
        let verdict: FaceGateCore | null = null;
        let verdictError = "";
        try {
          const extracted = await ctx.executePrivileged(
            Privileged.extractVideoFrames,
            {
              blobKey: newBlobKey,
              outName: `job-${crypto.randomUUID()}-swapframes`,
            },
          );
          try {
            if (extracted.frames.length === 0) {
              throw new Error("没能从换脸后的视频里抽出帧");
            }
            const frameImages: InferenceImage[] = [];
            for (const f of extracted.frames) {
              frameImages.push(await mediaFileToImage(ctx, f.path));
            }
            const faceRef = await imageFromBlobKey(ctx, job.sourceBlobKey);
            verdict = await judgeVideoFrames(ctx, faceRef, "crop", frameImages);
          } finally {
            for (const f of extracted.frames) {
              await ctx
                .executePrivileged(Privileged.removeMediaFile, {
                  path: f.path,
                })
                .catch(() => undefined);
            }
          }
        } catch (e) {
          verdictError = (
            e instanceof Error ? e.message : String(e)
          ).slice(0, 200);
        }
        const adopted = verdict?.pass === true;
        const url = await ctx.blobs.getUrl(newBlobKey);
        const { report, note } = faceSwapReportAndNote(
          stats,
          job.sourceHow,
          verdict,
          verdictError,
        );
        let wb: VerdictWriteOutcome = {
          attempted: false,
          ok: false,
          error: "",
        };
        if (job.nodeId) {
          wb = await writeFaceSwapToNode(ctx, job.projectId, job.nodeId, {
            report,
            note,
            ...(adopted
              ? { adoptBlobKey: newBlobKey, adoptUrl: url }
              : {}),
          });
        }
        await db
          .update(schema.faceSwapJobs)
          .set({
            status: "done",
            resultBlobKey: newBlobKey,
            statsJson: JSON.stringify(stats),
            verdictJson: JSON.stringify({ verdict, verdictError }),
            adopted: adopted ? 1 : 0,
            updatedAt: new Date(),
          })
          .where(eq(schema.faceSwapJobs.id, job.id));
        ctx.invalidateQueries();
        job = await load();
        return toResponse(
          job,
          !wb.attempted ? "skipped" : wb.ok ? "ok" : "failed",
          wb.error.slice(0, 200),
        );
      } catch (e) {
        const msg = (e instanceof Error ? e.message : String(e)).slice(
          0,
          400,
        );
        await db
          .update(schema.faceSwapJobs)
          .set({
            status: "error",
            error: `换脸已跑完，但入库/验脸收尾失败：${msg}`,
            verdictJson: "",
            updatedAt: new Date(),
          })
          .where(eq(schema.faceSwapJobs.id, job.id));
        job = await load();
        return toResponse(job, "skipped", "");
      }
    },
  }),

  splitSegmentBeats: defineAction({
    description:
      "Splits ONE total video prompt into exactly N narrative beats for the canvas's segmented generation (v41) — the beat-splitting step the segmented flow was missing: previously every segment received the user's whole prompt verbatim (plus a generic 'stage i of N' hint), so each 2–3s segment tried to perform the entire story. This is the SAME beat machinery as the studio's six-part beat timeline （节拍时间轴） and the short-film pipeline's per-scene mega prompts, not a second system: the total prompt's timeline is tiled into segmentCount consecutive beats of segmentSec seconds each, and every beat returns a label, a one-line beat summary, a keyframePrompt (the still that opens the beat, drawn from the character card) and a videoPrompt written mega-prompt style (start state → this beat's action → end state) that performs ONLY its own beat — never the beats before or after it — while starting from the previous beat's end state (match-cut continuity, the short-film pipeline's rule). The realism law and the aspect lock from the studio pipeline are baked into every returned prompt, and a character registered in the project's template library is referenced by name / asset ID with NO re-described appearance: face, costume, makeup and face lighting stay with the card and the five verbatim locks the video channel appends. keyframePrompt / videoPrompt are written in the total prompt's own language (an English total prompt yields English beat prompts); labels and beat summaries are Simplified Chinese for the canvas UI. Throws when the model returns fewer beats than requested — the client then falls back to the pre-v41 whole-prompt behaviour and says so on the node, never silently.",
    request: z.object({
      prompt: z.string().trim().min(4).max(4000),
      segmentCount: z.number().int().min(2).max(6),
      // 每段秒数只有三档（2 / 2.5 / 3，与视频节点下拉同一组值）。
      // v41 初版误写 .int()：选 2.5 秒时请求校验直接抛错，客户端
      // 把拆拍失败当普通失败回退整段传法——三档里有一档从没真正
      // 拆过拍（用户 6 段实测里拆拍回退的同类故障）。档外值照样
      // 拒绝，不静默取整。
      segmentSec: z
        .number()
        .refine((v) => v === 2 || v === 2.5 || v === 3, {
          message: "segmentSec must be one of 2, 2.5, 3",
        })
        .default(3),
      aspect: z.enum(["portrait", "landscape", "square"]).default("portrait"),
      projectId: z.string().min(1).optional(),
      // The protagonist the client resolved for this round (a
      // registered character whose card the keyframes are drawn
      // from). Absent = the protagonist is an UNREGISTERED wired
      // card: the beats must keep the total prompt's own wording for
      // the protagonist and must NOT reassign the role to some other
      // registered character that happens to exist in the project
      // (first live test: a heroine prompt in a project that also
      // registers an unrelated character came back with every beat
      // starring that character by name + asset ID).
      protagonistName: z.string().trim().max(60).optional(),
      // 打戏模式（导演手册同款规则）：开时节拍按打戏引擎拆（动力链 /
      // 起-爆-顿-收 / 摄影机行为锁 / 防守三态 / 无静止表演），B 段过
      // 安全转译词典。默认关，关时拆法与之前完全一致。
      combatEnabled: z.boolean().default(false),
      combatIntensity: z.enum(["R1", "R2", "R3"]).default("R1"),
      // 段缝接法 D 锁：段与段之间按所选接法写首尾，不再全都末帧承接。
      seamMode: seamModeShape.default("lastframe"),
    }),
    response: splitBeatsResponse,
    handler: async (
      ctx,
      args,
    ): Promise<z.infer<typeof splitBeatsResponse>> => {
      const identities = await loadIdentities(ctx, args.projectId);
      const assetLines = identities.map(
        (i) =>
          `- ${assetIdForIdentity(i)}｜${IDENTITY_KIND_LABEL[i.kind]}「${i.name}」`,
      );
      const aspectText =
        args.aspect === "portrait"
          ? "竖版 9:16"
          : args.aspect === "landscape"
            ? "横版 16:9"
            : "方形 1:1";
      const totalSec = args.segmentCount * args.segmentSec;
      const result = await ctx.inference.complete(
        [
          `总提示词：${args.prompt}`,
          `拆分要求：恰好 ${args.segmentCount} 段，每段 ${args.segmentSec} 秒，全片共约 ${totalSec} 秒；画幅：${aspectText}（全段统一）。`,
          args.protagonistName
            ? `主角：已登记角色「${args.protagonistName}」——节拍提示词里用这个名字指代主角。`
            : `主角：以总提示词对主角的称呼为准（如总提示词里的 heroine 就写 heroine），不要把主角替换成任何已登记角色，也不要给主角编资产 ID；主角形象由生成时连线的角色卡锁定。`,
          assetLines.length > 0
            ? `\n本画布已登记的资产（只有总提示词里点名出现的已登记主体，才用它的名字或资产 ID 指代，不要转述外貌；总提示词没点名的已登记角色绝不许硬套成主角或配角；只有这里列出的资产 ID 才能引用，不要编造）：\n${assetLines.join("\n")}`
            : "\n本画布暂无已登记资产：不要为任何角色/场景/道具编造资产 ID。",
          args.combatEnabled
            ? `\n打戏模式：已开启，动作强度档 ${args.combatIntensity}。打斗节拍的 videoPrompt 必须按系统提示里的打戏规则写（动力链、起-爆-顿-收、摄影机行为锁、防守三态、无静止表演、安全转译）。`
            : "",
          `段缝接法：${SEAM_LABEL[args.seamMode]}——${
            args.seamMode === "lastframe"
              ? "每段尾帧状态收住定格，下一段从这一定格状态开始（现有默认接法）"
              : args.seamMode === "hardcut"
                ? "每段结尾不写末帧定格，末尾留 0.5 秒未收死的运动给剪辑；下一段换机位、换相对位置硬切进入，不必承接上一段的尾帧姿势"
                : args.seamMode === "emptyshot"
                  ? "每段结尾转到一个无人空镜（环境或关键道具）收尾，下一段从空镜之后切入人物动作"
                  : "每段结尾用技巧型转场收尾（遮挡 / 甩镜 / 动作匹配），下一段顺着转场进入"
          }。`,
        ].join("\n"),
        {
          system:
            `你是一位 AI 短片制片人，正在做制片厂六段式提示词里「节拍时间轴」的那一步：把用户的一段总提示词按叙事节拍拆成恰好 ${args.segmentCount} 个连续节拍，每段 ${args.segmentSec} 秒，节拍首尾相接、合起来正好是总提示词的完整故事，一拍不多一拍不少。每个节拍输出四项：label（节拍名，10 字以内，如「街头独行」「劫匪现身」「出拳踢飞」）；beat（一句话说清这一拍发生什么，简体中文）；keyframePrompt（本段起始帧的静图提示词：本拍开始那一瞬间的画面——主体姿态、场景、景别、光线，并写明画幅 ${aspectText}）；videoPrompt（本段的视频提示词，按短片流水线每场 mega prompt 的写法：首帧状态 → 本拍动作完整展开 → 尾帧状态，写清镜头语言，并明确写出本段总时长只有 ${args.segmentSec} 秒、本拍动作必须按 ${args.segmentSec} 秒的节奏在 ${args.segmentSec} 秒内从首帧状态完整演到尾帧状态——下游视频工具没有时长参数、只读提示词，时长感含糊就会被按约 10 秒的默认节奏表演，所以每条 videoPrompt 都要把「${args.segmentSec} 秒内完整做完、不要按更长时长铺陈、不要慢动作、不要只演开头」写成明确句子，不要只写一个秒数）。三条硬规则：（1）每段只演自己这一拍——videoPrompt 里绝不许出现其他节拍的动作或情节（后面的事不提前演，前面的事不重演），并明确写出「只演本节拍」的意思；（2）衔接律——第 i 段的尾帧状态就是第 i+1 段的首帧状态（match-cut），每段 videoPrompt 的首帧状态要承接上一段的尾帧状态，第 1 段从总提示词的开场起；（3）两条生成铁律落实到每条 keyframePrompt 与 videoPrompt：写实律（物理动作符合现实物理：重力、惯性、接触、遮挡，不漂浮不穿模）与画幅锁（写明画幅 ${aspectText}，参考图画幅不一致时不得直接套用）。人物一致性：主角的称呼以用户消息里给定的主角信息为准（给了主角名就用那个名字；没给就沿用总提示词对主角的称呼，绝不许把主角替换成已登记名单里的其他角色）；有角色卡的主角绝不另编或转述其外貌、服装与妆容——形象由角色卡与锁定指令负责，节拍提示词只管动作、场景与镜头。语言：label 与 beat 用简体中文；keyframePrompt 与 videoPrompt 用与总提示词相同的语言书写（总提示词是英文就写英文，是中文就写中文）。` +
            (args.combatEnabled
              ? `\n打戏规则（本轮已开启打戏模式，强度档 ${args.combatIntensity}，打斗节拍的 videoPrompt 必须全部照此写）：（1）11 环动力链——每记重击按发力链写全：脚掌蹬地→脚踝→小腿→膝→胯→腰→背→肩→大臂→肘→拳/腿命中，不许只写「挥拳打去」这类抽象描述；招式用真实格斗招式名（直拳击腹、勾拳、飞踢、侧踢、过肩摔…）。（2）拆招结构——每拍按 起-爆-顿-收 四拍写：起势发力、招式爆发、命中瞬间定住（hit-stop 1–2 帧微停顿）、收势衔接；命中与它的定住必须写在同一段里，不许把顿拆到下一段；每段独立动作不超过 2 个；受力反馈写实（身体后仰、弯腰捂腹、踉跄后退、枪脱手落地）。（3）摄影机行为锁——镜头跟动作走；禁站桩式对打，招式必须挂在步法位移上（垫步、滑步、绕步、退步）；相邻段的机位或人物相对位置必须变化。（4）防守三态与闪避——受击方写明格挡 / 闪避 / 受击的姿态与具体闪避动作；多人同场主角为唯一锚点、其余人走从轴、三拍轮转。（5）无静止表演硬规则——videoPrompt 禁止出现对峙、蓄势、悬停、站立、特写定格、静止这类静止词，情绪与蓄力在运动中完成，唯一允许的定格是命中瞬间微停顿。（6）安全转译——不写血腥、断肢、致命描写，重击效果用气浪震散、火花消散、重创定格、接触点肌肉凹陷波纹这类合规受力描写。段缝按用户消息里给定的接法写首尾：接法不是末帧定格承接时，衔接律第（2）条让位于所选接法。`
              : ""),
          schema: z.object({
            beats: z.array(
              z.object({
                label: z.string(),
                beat: z.string(),
                keyframePrompt: z.string(),
                videoPrompt: z.string(),
              }),
            ),
          }),
        },
      );
      const beats = result.beats.slice(0, args.segmentCount).map((b) => ({
        label: (b.label || "节拍").slice(0, 24),
        beat: b.beat.slice(0, 300),
        keyframePrompt: (args.combatEnabled
          ? applySafetyTranslation(b.keyframePrompt)
          : b.keyframePrompt
        ).slice(0, 1600),
        // 1800, not 2000: the client appends its segment-framing
        // suffix before the prompt goes to startGenerationJob, whose
        // request cap is 2000 — the beat prompt must survive whole.
        // 打戏模式下先过安全转译词典再截断。
        videoPrompt: (args.combatEnabled
          ? applySafetyTranslation(b.videoPrompt)
          : b.videoPrompt
        ).slice(0, 1800),
      }));
      if (beats.length < args.segmentCount) {
        throw new Error(
          `节拍拆分只返回了 ${beats.length} 段，需要 ${args.segmentCount} 段`,
        );
      }
      return { beats };
    },
  }),

  planShortFilm: defineAction({
    description:
      "Short-film production pipeline plan (from Muse-animated-short-film): one pass from an idea to a producible plan — story bible (logline, character locks, per-scene beats), shared keyframes K1..K(N+1) under the match-cut rule (each scene's end frame IS the next scene's start frame), one copy-ready mega prompt per scene, and a timestamped narration (VO) script. Two generation rules are baked into every prompt it returns: the realism law (physical actions must be physically plausible) and the strict aspect lock (keyframe and video prompts state the target aspect; a reference image whose aspect differs must not be used as-is). Registered template-library characters are locked by asset ID and their card travels as identityRef, never re-described. The client lays the plan onto the canvas; scene videos, VO and final assembly reuse the canvas's existing generation, segmented-generation and ffmpeg channels.",
    request: z.object({
      idea: z.string().trim().min(4).max(4000),
      sceneCount: z.number().int().min(2).max(6).default(3),
      aspect: z.enum(["portrait", "landscape", "square"]).default("portrait"),
      styleText: z.string().trim().max(500).default(""),
      projectId: z.string().min(1).optional(),
    }),
    response: z.object({
      film: z.object({
        title: z.string(),
        logline: z.string(),
        theme: z.string(),
        aspect: z.string(),
        characterLocks: z.array(
          z.object({
            name: z.string(),
            lockNote: z.string(),
            assetId: z.string().nullable(),
            identityRef: identityRefShape.nullable(),
          }),
        ),
        sceneBeats: z.array(
          z.object({ scene: z.string(), beat: z.string() }),
        ),
        keyframes: z.array(
          z.object({ label: z.string(), prompt: z.string() }),
        ),
        scenes: z.array(
          z.object({
            beat: z.string(),
            megaPrompt: z.string(),
            durationSec: z.number(),
            dialogue: z.string(),
            startKeyframe: z.number().int().min(0),
            endKeyframe: z.number().int().min(0),
          }),
        ),
        voScript: z.array(
          z.object({ atSec: z.number(), text: z.string() }),
        ),
      }),
    }),
    async handler(ctx, args) {
      const identities = await loadIdentities(ctx, args.projectId);
      const assetLines = identities.map(
        (i) => `- ${assetIdForIdentity(i)}｜${IDENTITY_KIND_LABEL[i.kind]}「${i.name}」`,
      );
      const aspectText =
        args.aspect === "portrait"
          ? "竖版 9:16"
          : args.aspect === "landscape"
            ? "横版 16:9"
            : "方形 1:1";
      const result = await ctx.inference.complete(
        [
          `短片创意：${args.idea}`,
          `场数：${args.sceneCount} 场；画幅：${aspectText}（全片统一，不许中途变）`,
          args.styleText ? `全片统一视觉风格：${args.styleText}` : "",
          assetLines.length > 0
            ? `\n本画布已登记的资产（提示词里引用主体时必须用资产 ID 指代，不要转述外貌/环境；只有这里列出的资产 ID 才能引用，不要为任何未登记的角色/场景/道具编造资产 ID）：\n${assetLines.join("\n")}`
            : "\n本画布暂无已登记资产：不要为任何角色/场景/道具编造资产 ID，lockNote 里也不要出现资产 ID 字样。",
        ]
          .filter(Boolean)
          .join("\n"),
        {
          system:
            `你是一位 AI 短片制片人，按「故事圣经 → 角色表 → 关键帧 → 每场 mega prompt → 旁白 VO」的制片流水线工作。输出要求：title 片名；logline 一句话故事；theme 一句主题。characterLocks：每个主要角色一条，name + lockNote（这个角色全片必须保持不变的要点：以其角色卡/模板图为准时写明「形象以资产卡为准」，并写清性格与状态连续性要求）。sceneBeats：每场一条（scene 场景名 + beat 这一场发生的节拍）。keyframes：恰好 ${args.sceneCount + 1} 张，K1..K${args.sceneCount + 1}——match-cut 衔接律：第 i 场的尾帧就是第 i+1 场的首帧，同一张关键帧既是上一场的落点又是下一场的起点；每张给 label（如「K1 · 开场」）和 prompt（可直接生图的完整提示词：主体、场景、景别、光线、风格，并写明画幅 ${aspectText}）。scenes：每场一条，beat 本场节拍，megaPrompt 一条可整段复制去生成本场视频的完整提示词（写清首帧→尾帧的变化、主体动作、镜头语言、光线、时长感），durationSec 建议时长（4–10 秒），dialogue 本场台词（没有给空字符串）。voScript：带时间戳的讲述式旁白脚本，按全片时间线给 atSec（秒）和 text（旁白一句），覆盖开场、转折与结尾，没有旁白的片子给空数组。两条生成铁律必须落实到每张关键帧和每条 megaPrompt 里：（1）写实律——所有物理动作必须符合现实物理（重力、惯性、接触、遮挡），不许漂浮、穿模、不可能的姿势或速度；（2）画幅锁——提示词里明确写目标画幅 ${aspectText}，并注明参考图画幅与输出不一致时不得直接套用。人物一致性：角色形象由角色卡模板锁定，megaPrompt 里引用已登记角色时用资产 ID 指代、不另编外貌；未登记的新角色才在关键帧 prompt 里写全外貌。全部用简体中文。`,
          schema: z.object({
            title: z.string(),
            logline: z.string(),
            theme: z.string(),
            characterLocks: z.array(
              z.object({ name: z.string(), lockNote: z.string() }),
            ),
            sceneBeats: z.array(
              z.object({ scene: z.string(), beat: z.string() }),
            ),
            keyframes: z.array(
              z.object({ label: z.string(), prompt: z.string() }),
            ),
            scenes: z.array(
              z.object({
                beat: z.string(),
                megaPrompt: z.string(),
                durationSec: z.number(),
                dialogue: z.string(),
              }),
            ),
            voScript: z.array(
              z.object({ atSec: z.number(), text: z.string() }),
            ),
          }),
        },
      );
      const scenes = result.scenes.slice(0, args.sceneCount);
      const wantKeyframes = scenes.length + 1;
      const keyframes = result.keyframes
        .slice(0, wantKeyframes)
        .map((k, i) => ({
          label: (k.label || `K${i + 1}`).slice(0, 40),
          prompt: k.prompt.slice(0, 2000),
        }));
      while (keyframes.length < wantKeyframes) {
        const prev = keyframes[keyframes.length - 1];
        keyframes.push({
          label: `K${keyframes.length + 1}`,
          prompt: prev ? prev.prompt : "",
        });
      }
      const characterLocks = await Promise.all(
        result.characterLocks.slice(0, 8).map(async (c) => {
          const name = c.name.slice(0, 40);
          const identity = identities.find(
            (i) =>
              i.kind === "character" &&
              (i.name === name || name.includes(i.name) || i.name.includes(name)),
          );
          return {
            name,
            lockNote: c.lockNote.slice(0, 600),
            assetId: identity ? assetIdForIdentity(identity) : null,
            identityRef: identity ? await toIdentityRef(ctx, identity) : null,
          };
        }),
      );
      return {
        film: {
          title: (result.title || "未命名短片").replace(/^《+|》+$/g, "").slice(0, 60),
          logline: result.logline.slice(0, 300),
          theme: result.theme.slice(0, 200),
          aspect: args.aspect,
          characterLocks,
          sceneBeats: result.sceneBeats
            .slice(0, args.sceneCount)
            .map((s) => ({
              scene: s.scene.slice(0, 40),
              beat: s.beat.slice(0, 400),
            })),
          keyframes,
          scenes: scenes.map((s, i) => ({
            beat: s.beat.slice(0, 400),
            megaPrompt: s.megaPrompt.slice(0, 2400),
            durationSec: Math.min(12, Math.max(3, Math.round(s.durationSec) || 5)),
            dialogue: s.dialogue.slice(0, 400),
            startKeyframe: i,
            endKeyframe: i + 1,
          })),
          voScript: result.voScript
            .slice(0, 30)
            .map((v) => ({
              atSec: Math.max(0, Math.round(v.atSec) || 0),
              text: v.text.slice(0, 300),
            }))
            .sort((a, b) => a.atSec - b.atSec),
        },
      };
    },
  }),

  crewConsult: defineAction({
    description:
      "The six-role virtual film crew (from muse-video-skill) that expands the canvas's director mode: director / screenwriter / cinematographer / art director / VFX / sound, each with its own persona, callable on demand for a production task. In review mode the DIRECTOR reviews a stage's output against its brief and returns a pass/revise verdict with concrete notes — the pipeline rule is at most 2 review rounds per stage, tracked by the client. Deliberately NOT included from the source workflow: its Phase 7.5 model compilation for external video models (Seedance/Kling) — this canvas IS the generation engine, so there is nothing to compile for.",
    request: z.object({
      role: z.enum(["director", "writer", "camera", "art", "vfx", "sound"]),
      mode: z.enum(["create", "review"]).default("create"),
      task: z.string().trim().min(2).max(4000),
      context: z.string().trim().max(4000).default(""),
    }),
    response: crewConsultResponse,
    handler: async (
      ctx,
      args,
    ): Promise<z.infer<typeof crewConsultResponse>> => {
      const PERSONAS: Record<string, { name: string; system: string }> = {
        director: {
          name: "导演",
          system:
            "你是一位资深电影导演，虚拟剧组的总负责人。你把控全片的叙事、节奏、表演与视听统一性，判断果断、标准严格：先说结论，再说理由，最后给可直接执行的修改指令。你熟悉经典广告与电影技法（叙事结构、镜头调度、色彩与声音的配合），引用案例时只取其可迁移的技法，不空谈。",
        },
        writer: {
          name: "编剧",
          system:
            "你是一位资深编剧，虚拟剧组的编剧。你负责故事结构、人物弧光、每场节拍与对白：结构先行（钩子、推进、转折、落点），对白口语化、有潜台词、不说教。产出要能直接进入分镜：每场写清目标、冲突与节拍点。",
        },
        camera: {
          name: "摄影",
          system:
            "你是一位资深摄影指导，虚拟剧组的摄影。你负责镜头语言：景别、机位、焦段感、运镜、构图与镜头衔接（match-cut、视线匹配、动作接点）。产出要具体到每个镜头怎么拍、为什么这样拍，并能直接写进生图/生视频提示词。",
        },
        art: {
          name: "美术",
          system:
            "你是一位资深美术指导，虚拟剧组的美术。你负责视觉体系：色彩（给 hex 色板）、场景陈设、服装道具、材质与光影基调，全片统一且有辨识度。产出要落到可执行：色板给 hex、陈设列清单、服装道具写清款式与颜色。",
        },
        vfx: {
          name: "特效",
          system:
            "你是一位资深特效总监，虚拟剧组的特效。你负责特效设计与可行性：哪些用实拍质感、哪些靠生成、哪些必须避开（当前 AI 生成对复杂物理与多体交互的短板要直说）。产出要写清每处特效的做法、风险与降级方案，并遵守写实律——物理必须可信。",
        },
        sound: {
          name: "声音",
          system:
            "你是一位资深声音设计师，虚拟剧组的声音。你负责配乐路线、音效、对白与旁白：给情绪曲线、音乐风格与乐器、关键音效点、旁白的语气与节奏。产出要能直接指导配乐插件与旁白录制，时间点写到秒。",
        },
      };
      const review = args.mode === "review";
      const persona = PERSONAS[review ? "director" : args.role]!;
      const result = await ctx.inference.complete(
        [
          args.context ? `背景 / 本阶段简报：\n${args.context}` : "",
          review
            ? `待审核的阶段产出：\n${args.task}\n\n请以导演身份审核：先给 verdict（pass=可进入下一阶段，revise=必须修改），text 里先写审核结论，再逐条列出必须改的问题与具体改法（不要泛泛而谈）；若通过，也写明通过理由与下一阶段的注意事项。`
            : `任务：\n${args.task}\n\n请以你的专业身份直接产出可用的成果，写成可直接进入生产环节的文本，不要只给原则和框架。`,
        ]
          .filter(Boolean)
          .join("\n\n"),
        {
          system: persona.system,
          schema: z.object({
            text: z.string(),
            verdict: z.enum(["pass", "revise", ""]),
          }),
        },
      );
      return {
        text: result.text.slice(0, 6000),
        verdict: review ? (result.verdict === "pass" ? "pass" : "revise") : null,
        roleUsed: persona.name,
      };
    },
  }),

  assembleFilm: defineAction({
    description:
      "Final-film assembly for the short-film pipeline: normalizes the given scene clips (blob keys, in play order) to one frame size / frame rate on the host (ffmpeg via the privileged assembleFilmFromBlobs contract), concatenates them into a single MP4, and mixes the optional narration (VO) audio blob over the clips' own sound. Stores the film as a video asset and returns it for placement on the canvas.",
    request: z.object({
      projectId: z.string().min(1),
      title: z.string().trim().min(1).max(60),
      videoBlobKeys: z.array(z.string().min(1).max(500)).min(2).max(8),
      voBlobKey: z.string().min(1).max(500).nullable().default(null),
    }),
    response: z.object({
      assetId: z.string(),
      blobKey: z.string(),
      url: z.string(),
      bytes: z.number().int().min(0),
      clips: z.number().int().min(0),
      durationSec: z.number().nullable(),
    }),
    privileged: [Privileged.assembleFilmFromBlobs],
    async handler(ctx, args) {
      const assembled = await ctx.executePrivileged(
        Privileged.assembleFilmFromBlobs,
        {
          videoBlobKeys: args.videoBlobKeys,
          voBlobKey: args.voBlobKey,
          nameSuffix: `film-${crypto.randomUUID()}`,
        },
      );
      const bytes = Buffer.from(assembled.dataBase64, "base64");
      if (bytes.length === 0) {
        throw new Error("成片组装失败：产出为空");
      }
      const blobKey = `gen/${crypto.randomUUID()}.mp4`;
      await ctx.blobs.put(blobKey, bytes, { contentType: "video/mp4" });
      const db = ctx.db<typeof schema>();
      const assetId = crypto.randomUUID();
      await db.insert(schema.assets).values({
        id: assetId,
        projectId: args.projectId,
        kind: "upload",
        blobKey,
        prompt: `成片 · ${args.title}`.slice(0, 200),
      });
      const url = await ctx.blobs.getUrl(blobKey);
      ctx.invalidateQueries();
      return {
        assetId,
        blobKey,
        url,
        bytes: bytes.length,
        clips: assembled.clips,
        durationSec: assembled.durationSec,
      };
    },
  }),

  listCaseCards: defineAction({
    description:
      "Lists a project's experiment case cards （案例库） — each generation experiment settled into prompt points / result / drift / lesson — newest first, optionally filtered by a search string matched against all fields.",
    request: z.object({
      projectId: z.string().min(1),
      query: z.string().trim().max(100).default(""),
    }),
    response: z.object({
      cards: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          promptPoints: z.string(),
          resultSummary: z.string(),
          drift: z.string(),
          lesson: z.string(),
          source: z.enum(["auto", "manual"]),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.caseCards)
        .where(eq(schema.caseCards.projectId, args.projectId))
        .orderBy(desc(schema.caseCards.createdAt));
      const q = args.query.trim();
      const filtered = q
        ? rows.filter((r) =>
            [r.title, r.promptPoints, r.resultSummary, r.drift, r.lesson]
              .join("\n")
              .includes(q),
          )
        : rows;
      return {
        cards: filtered.slice(0, 200).map((r) => ({
          id: r.id,
          title: r.title,
          promptPoints: r.promptPoints,
          resultSummary: r.resultSummary,
          drift: r.drift,
          lesson: r.lesson,
          source: r.source,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  saveCaseCard: defineAction({
    description:
      "Creates or updates one experiment case card in the case library. Without an id it creates (used both by the user writing a card by hand and by the automatic settlement of a video verification report); with an id it updates that card's fields (source is preserved).",
    request: z.object({
      id: z.string().min(1).optional(),
      projectId: z.string().min(1),
      title: z.string().trim().min(1).max(80),
      promptPoints: z.string().trim().max(2000).default(""),
      resultSummary: z.string().trim().max(2000).default(""),
      drift: z.string().trim().max(2000).default(""),
      lesson: z.string().trim().max(2000).default(""),
      source: z.enum(["auto", "manual"]).default("manual"),
    }),
    response: z.object({ id: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.id) {
        await db
          .update(schema.caseCards)
          .set({
            title: args.title,
            promptPoints: args.promptPoints,
            resultSummary: args.resultSummary,
            drift: args.drift,
            lesson: args.lesson,
          })
          .where(eq(schema.caseCards.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const id = crypto.randomUUID();
      await db.insert(schema.caseCards).values({
        id,
        projectId: args.projectId,
        title: args.title,
        promptPoints: args.promptPoints,
        resultSummary: args.resultSummary,
        drift: args.drift,
        lesson: args.lesson,
        source: args.source,
      });
      ctx.invalidateQueries();
      return { id };
    },
  }),

  deleteCaseCard: defineAction({
    description: "Deletes one experiment case card.",
    request: z.object({ id: z.string().min(1) }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.caseCards)
        .where(eq(schema.caseCards.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

} satisfies ActionsModule;
