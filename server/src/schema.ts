// Drizzle schema for 无限画布 (infinite canvas).
//
// projects: one row per canvas; the whole node/edge graph lives in
// graphJson (client-owned shape, versioned by the client).
// assets: every generated or uploaded media item, bytes in ctx.blobs.
// generationJobs: async agent-channel jobs (video, reference-image edit).
// chatMessages: per-project assistant conversation.

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  graphJson: text("graph_json").notNull().default("{}"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const assets = sqliteTable("assets", {
  id: text("id").primaryKey(),
  projectId: text("project_id"),
  kind: text("kind", { enum: ["image", "video", "upload", "audio"] }).notNull(),
  blobKey: text("blob_key").notNull(),
  prompt: text("prompt").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const generationJobs = sqliteTable("generation_jobs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  nodeId: text("node_id").notNull(),
  kind: text("kind", {
    enum: ["video", "image-edit", "keyframe", "image-direct"],
  }).notNull(),
  prompt: text("prompt").notNull(),
  status: text("status", {
    enum: ["queued", "running", "done", "error"],
  })
    .notNull()
    .default("queued"),
  resultBlobKey: text("result_blob_key"),
  error: text("error"),
  // Completion note from the generation agent (e.g. "中文配音不可靠，已改为无对白").
  note: text("note"),
  // Server-side audit record (JSON): exactly what consistency material the
  // server assembled for this job — reference source, which card cells were
  // cropped and passed, which identity reference images were attached, and
  // the itemized appearance lock — so a "the video ignored the character"
  // report can be checked against what was actually sent.
  specJson: text("spec_json").notNull().default(""),
  taskId: text("task_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Async Deep Live Cam video face-swap jobs (v49): a swap runs ~6 min of
// host CPU, far beyond the ~30s action-call cap that killed the old
// synchronous faceSwapVideo (the swap process finished, but the timed-out
// action never ingested the file or wrote the node record). A job row is
// created by the start action, the swap itself runs as a detached host
// process, and getFaceSwapJob polls drive the completion (ingest →
// post-swap face gate → node write-back) exactly once, whoever polls
// first (canvas client or the server-spawned watcher task).
export const faceSwapJobs = sqliteTable("face_swap_jobs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  // The video node the swap record belongs to (null = library-only swap).
  nodeId: text("node_id"),
  targetVideoBlobKey: text("target_video_blob_key").notNull(),
  // The source face actually used (the card's featured-portrait crop).
  sourceBlobKey: text("source_blob_key").notNull(),
  sourceHow: text("source_how").notNull().default(""),
  // Host output stem in .generated-media ("job-<uuid>-faceswapvideo").
  outName: text("out_name").notNull(),
  status: text("status", {
    enum: ["running", "completing", "done", "error"],
  })
    .notNull()
    .default("running"),
  resultBlobKey: text("result_blob_key"),
  // Swap stats JSON: { frames, swapped, skipped, simMean, simMin,
  // simMax, sourcePadded, statsKnown } — nulls inside when a pre-v49
  // finished output file was adopted (its stats died with the timed-out
  // call that produced it).
  statsJson: text("stats_json").notNull().default(""),
  // Post-swap face-gate verdict JSON (FaceGateCore shape), "" until the
  // completion ran the gate; "null" when the gate itself could not run.
  verdictJson: text("verdict_json").notNull().default(""),
  // 1 = the post-swap gate passed and the node was pointed at the
  // swapped clip; 0 = the node keeps the original video.
  adopted: integer("adopted").notNull().default(0),
  error: text("error"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const galleryItems = sqliteTable("gallery_items", {
  // "<gallery>:<sourceId>", e.g. "costume:SPR-0001"
  id: text("id").primaryKey(),
  gallery: text("gallery", {
    enum: [
      "costume",
      "costume-anime",
      "portrait",
      "pose",
      "depth",
      "anime",
      // Locally derived male face shapes (v73, user request: 从脸型库
      // 衍生男性版脸型，单独建一个图库分类，按亚洲男性 / 欧美男性
      // 两个方向分 category 存放). Not part of the upstream sync —
      // refreshGallery preserves these rows across index re-syncs.
      "portrait-male",
      // 男性脸型 (2026-12-08, user request: 把空间里的发型库接入
      // 无限画布，然后改个名字：男性脸型） — the user's own AI
      // hairstyle library's 784 front-facing male portraits, copied
      // into this artifact's blob storage by importMaleFaceLibrary
      // (catalog bundled in server/src/male-face-catalog.ts). A NEW
      // key, deliberately not the deleted portrait-male.
      "male-face",
    ],
  }).notNull(),
  sourceId: text("source_id").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull().default(""),
  // Chinese keywords joined by "、", shown on the card.
  tags: text("tags").notNull().default(""),
  // Ready-to-use generation prompt derived from the entry's keywords.
  promptText: text("prompt_text").notNull().default(""),
  thumbUrl: text("thumb_url").notNull(),
  imageUrl: text("image_url").notNull(),
  // Online gallery page this library lives on (attribution / deep link).
  sourceUrl: text("source_url").notNull().default(""),
  sortIndex: integer("sort_index").notNull().default(0),
  // Local copy of the original inside this artifact's own blob
  // storage ("gallery/<sanitized item id>.png", or ".jpg" for the
  // anime library's JPG originals), downloaded by the background
  // gallery localize job because fetching originals from the
  // upstream CDN at import time was slow. Null = not downloaded
  // yet; imports fall back to the remote imageUrl.
  localBlobKey: text("local_blob_key"),
});

// Background bulk download of every gallery original into this
// artifact's blob storage (user requests 2026-11-28: 「把
// ai-costume-gallery-zh 的全部 png 图片全部存到画布空间里面，它从源库
// 那边导入太慢」, then 「把那1027张JPG也一起存到本地」 — the anime
// library's 1,027 JPG originals joined the five PNG libraries for
// 8,131 originals in total). One row per run; the actual downloading runs as a
// detached host process (see privileged startGalleryDownload) that
// stages PNGs under .generated-media and appends finished item ids
// to a results file — getGalleryDownloadJob ingests the staged files
// through ctx.blobs.put in batches and marks
// gallery_items.local_blob_key (syncedCount = how many result lines
// have been folded in). A run is resumable: items that already have
// a local copy are never re-queued, and files already staged are
// skipped by the downloader itself. v72: a run whose downloader has
// finished or died but whose row never settled (ingestion backlog
// outlived the download) is taken over by the next start — the old
// row is settled as superseded (status "error" with the takeover
// note) and the new run hardlink-adopts its staged files.
export const galleryDownloadJobs = sqliteTable("gallery_download_jobs", {
  id: text("id").primaryKey(),
  status: text("status", { enum: ["running", "done", "error"] })
    .notNull()
    .default("running"),
  // Original-image items (PNG + anime JPG) queued for this run.
  total: integer("total").notNull().default(0),
  // Items folded into gallery_items.local_blob_key so far.
  downloaded: integer("downloaded").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  syncedCount: integer("synced_count").notNull().default(0),
  error: text("error"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const galleryMeta = sqliteTable("gallery_meta", {
  id: integer("id").primaryKey(),
  syncedAt: integer("synced_at", { mode: "timestamp_ms" }),
  itemCount: integer("item_count").notNull().default(0),
});

export const workflowSkills = sqliteTable("workflow_skills", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  // A saved canvas graph (nodes + edges) that can be re-applied as a Skill.
  graphJson: text("graph_json").notNull().default("{}"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const identities = sqliteTable("identities", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  kind: text("kind", { enum: ["character", "scene", "prop", "effect"] }).notNull(),
  name: text("name").notNull(),
  // 不变锚点 (invariant anchors, from the ai-manju-skills asset-card
  // pattern): 3–4 features of this asset that must never change across
  // episodes, stored as a JSON array of short strings. The director's
  // manual's asset list carries them per episode; generation prompts
  // reference the asset by its canvas asset ID, and the anchors are the
  // textual continuity contract for anything the card image cannot say.
  anchors: text("anchors").notNull().default("[]"),
  // The template image IS the identity now (v26): for a character this is
  // its generated character card; for a scene/prop its reference image.
  // Generation passes this image (and, for a card, its positional crops)
  // to the media tools as real image inputs — there is no canonical text
  // description / "character bible" anymore (the bible system was deleted
  // at the user's direction after it failed to hold faces and outfits).
  refBlobKey: text("ref_blob_key"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const interactiveStories = sqliteTable("interactive_stories", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  // Whole branching story graph as JSON (segments + choices + media urls).
  dataJson: text("data_json").notNull().default("{}"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const panSourceCache = sqliteTable("pan_source_cache", {
  // Source image blobKey the pan gate has already judged / cropped.
  // BlobKeys are immutable content keys (UUID-named uploads and
  // generated files are never reused for different bytes), so a verdict
  // cached under a key stays true for that image forever — repeat
  // 推镜 clicks on the same card or keyframe skip the vision calls
  // entirely and reuse the stored portrait crop instead of cropping
  // (and storing) a fresh one every time.
  blobKey: text("blob_key").primaryKey(),
  // 1 = multi-panel sheet, 0 = single image, null = not judged yet.
  isSheet: integer("is_sheet"),
  // JSON SheetCellBox of the located featured-portrait cell, if any.
  portraitBox: text("portrait_box"),
  // The stored portrait-crop asset's blobKey (pan-source/…), if cropped.
  cropBlobKey: text("crop_blob_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Experiment case cards （案例库， from muse-video-prompt-skill's case-study
// practice): every generation experiment settles into one searchable card —
// prompt points / result / drift / lesson. Auto-created from the frame-check
// verification reports, editable by the user afterwards.
export const caseCards = sqliteTable("case_cards", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  promptPoints: text("prompt_points").notNull().default(""),
  resultSummary: text("result_summary").notNull().default(""),
  drift: text("drift").notNull().default(""),
  lesson: text("lesson").notNull().default(""),
  // "auto" = settled automatically from a video verification report;
  // "manual" = written by the user.
  source: text("source", { enum: ["auto", "manual"] })
    .notNull()
    .default("manual"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: text("project_id").notNull(),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
