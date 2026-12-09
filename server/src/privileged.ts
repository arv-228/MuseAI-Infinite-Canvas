// Privileged host handlers: the ONLY code in this artifact that touches the
// local filesystem. The spawned generation agent writes its image/video
// output into this artifact's .generated-media directory; actions ingest
// those bytes into ctx.blobs through these contracts, and materialize
// reference images to disk so the agent's media tools can read them.
//
// Every caller-supplied path is confined to the artifact's .generated-media
// directory. readBlobImage is the one exception in shape, not in spirit: it
// takes a blob KEY (never a path), derives the blob store's object path
// from the key itself (sha256 layout, see below), and only ever reads
// inside this artifact's own blobs/objects directory.

import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import {
copyFile,
link,
mkdir,
readFile,
rm,
stat,
unlink,
writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { extname, join, resolve } from "node:path";
import { promisify } from "node:util";
import {
definePrivilegedContracts,
definePrivilegedHandlers,
z,
} from "@hatch/space-sdk";

const SPACE_DIR = join(homedir(), "workspace", "ts-spaces", "wu-xian-hua-bu");

const MEDIA_DIR = join(SPACE_DIR, ".generated-media");

// Deep Live Cam face-swap environment (v48): a local checkout with its
// own venv, the inswapper model and a CLI wrapper (swap_video.py) that
// the user verified by hand on the real segment-2 clip (48 frames, all
// swapped, ArcFace cosine mean 0.719). The paths are absolute on
// purpose: the swap only exists on this host, and when it is not
// there the startFaceSwapVideo handler must fail loudly, never skip
// the swap quietly.
// The user's own AI hairstyle library (ai-fa-xing-ku) front-facing
// male portraits on this host, integrated into the canvas gallery as
// 男性脸型 (2026-12-08). Absolute on purpose, like the Deep Live Cam
// paths below: the source library lives only on this host, and when
// it is not there the import must fail loudly, never skip quietly.
const HAIRSTYLE_FRONT_DIR = join(
  homedir(),
  "workspace",
  "github-repos",
  "ai-hairstyle-library",
  "assets",
  "front",
);

const DEEP_LIVE_CAM_DIR = join(homedir(), "workspace", "deep-live-cam");
const FACE_SWAP_PYTHON = join(DEEP_LIVE_CAM_DIR, "venv", "bin", "python");
const FACE_SWAP_VIDEO_SCRIPT = join(DEEP_LIVE_CAM_DIR, "swap_video.py");
const FACE_SWAP_MODEL = join(
  DEEP_LIVE_CAM_DIR,
  "models",
  "inswapper_128_fp16.onnx",
);

// The runtime's blob store for this artifact: objects live at
// <blobDir>/objects/<sha256(key)[0:2]>/<sha256(key)> (older objects sit
// directly at <blobDir>/objects/<key>). ctx.blobs.getUrl() only returns a
// relative ./blobs/<token> URL, which the action worker cannot fetch (it
// has no origin), so blob bytes reach inference through this reader.
// Which blobDir an invocation uses depends on the caller: production runs
// use <spaceDir>/blobs, while audit/agent sandbox invocations keep a
// per-session copy under .space-build/data-workspaces/<id>/blobs — so the
// reader checks every candidate root; the object path is derived from the
// key's sha256, so a hit is unambiguous.
function blobRootCandidates(): string[] {
  const roots: string[] = [];
  const envDir = process.env.HATCH_SPACE_BLOB_DIR?.trim();
  if (envDir) roots.push(envDir);
  const envSpace = process.env.HATCH_SPACE_DIR?.trim();
  if (envSpace) roots.push(join(envSpace, "blobs"));
  roots.push(join(SPACE_DIR, "blobs"));
  try {
    const wsRoot = join(SPACE_DIR, ".space-build", "data-workspaces");
    for (const entry of readdirSync(wsRoot)) {
      roots.push(join(wsRoot, entry, "blobs"));
    }
  } catch {
    // no sandbox workspaces present
  }
  return roots;
}

const execFileAsync = promisify(execFile);

type ImageFormat = "png" | "jpeg" | "webp" | "gif";

function sniffImageFormat(bytes: Buffer): ImageFormat | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  )
    return "png";
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  )
    return "jpeg";
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
  if (bytes.length >= 6 && bytes.toString("ascii", 0, 3) === "GIF")
    return "gif";
  return null;
}

function pngDimensions(
  bytes: Buffer,
): { width: number; height: number } | null {
  if (bytes.length < 24) return null;
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  return width > 0 && height > 0 ? { width, height } : null;
}

async function gmIdentify(
  path: string,
): Promise<{ width: number; height: number } | null> {
  try {
    const { stdout } = await execFileAsync(
      "gm",
      ["identify", "-format", "%w %h", path],
      { timeout: 15000 },
    );
    const [w = 0, h = 0] = stdout.trim().split(/\s+/).map(Number);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { width: w, height: h };
    }
  } catch {
    // gm unavailable — dimensions stay unknown.
  }
  return null;
}

async function blobObjectPath(blobKey: string): Promise<string | null> {
  const objectId = createHash("sha256").update(blobKey, "utf8").digest("hex");
  for (const root of blobRootCandidates()) {
    const objectsDir = resolve(join(root, "objects"));
    const candidates = [
      join(objectsDir, objectId.slice(0, 2), objectId),
      join(objectsDir, blobKey),
    ];
    for (const candidate of candidates) {
      const resolved = resolve(candidate);
      if (resolved !== objectsDir && !resolved.startsWith(objectsDir + "/")) {
        continue;
      }
      const info = await stat(resolved).catch(() => null);
      if (info?.isFile()) return resolved;
    }
  }
  return null;
}

function safePath(raw: string): string {
  const resolved = resolve(raw);
  const base = resolve(MEDIA_DIR);
  if (resolved !== base && !resolved.startsWith(base + "/")) {
    throw new Error("path is outside the generated-media directory");
  }
  return resolved;
}

const CONTENT_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

// Gallery bulk-download worker (v68; v69 adds the anime library's
// JPGs; v71 switches to strictly sequential one-at-a-time downloads
// at the user's direction — the 10-way concurrency pool hammered
// the source CDN and failed ~40% of a round (470 of ~1,220), so
// entries now download one by one with a short pause between them;
// v72: the pause applies only after a real fetch (files already
// staged — resumed or adopted from a superseded run — are reported
// instantly), and the script records its pid in download.pid):
// a plain Node script written to .generated-media per
// download job and launched DETACHED (same pattern as the face
// swap): 8,131 originals ≈ 7 GB cannot move inside a ~30s action
// call. The script reads manifest.json
// ({ entries: [{ id, url, file }] }), downloads entries one at a
// time into the job's staging folder (files/<file>),
// validates the image signature (PNG or JPEG, by file extension)
// before keeping a file, appends each
// finished item id to results.jsonl, and keeps progress.json
// current. Staging is deliberate: bytes only become real artifact
// blobs when an action ingests them through ctx.blobs.put (the
// runtime does not recognize blob files written behind its back —
// verified in the sandbox: a file copied into the blob objects
// layout by hand still made ctx.blobs.getUrl throw "key not
// found", while the same bytes stored via put resolved fine).
// Files already staged are reported as done without re-downloading
// (resume). Written without template literals / backticks so it can
// live inside this TS template string unescaped.
const GALLERY_DOWNLOAD_SCRIPT = `"use strict";
const fs = require("fs");
const path = require("path");
const dir = __dirname;
const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
const entries = manifest.entries || [];
const filesDir = path.join(dir, "files");
const resultsPath = path.join(dir, "results.jsonl");
const failuresPath = path.join(dir, "failures.jsonl");
const progressPath = path.join(dir, "progress.json");
let downloaded = 0;
let failed = 0;
let sinceProgress = 0;
function writeProgress() {
  const tmp = progressPath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify({ downloaded: downloaded, failed: failed, total: entries.length }));
  fs.renameSync(tmp, progressPath);
}
function isPng(buf) {
  return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
}
function isJpeg(buf) {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}
function signatureOk(buf, file) {
  const lower = String(file).toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return isJpeg(buf);
  return isPng(buf);
}
async function fetchOnce(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return Buffer.from(await res.arrayBuffer());
}
async function fetchImage(url, file) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const buf = await fetchOnce(url);
      if (buf.length === 0) throw new Error("empty body");
      if (!signatureOk(buf, file)) throw new Error("bad image signature");
      return buf;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  throw lastErr || new Error("download failed");
}
async function handle(entry) {
  const target = path.join(filesDir, entry.file);
  let staged = false;
  try {
    const st = fs.statSync(target);
    if (st.isFile() && st.size > 0) staged = true;
  } catch (e) { /* not there yet */ }
  if (staged) {
    // Already on disk (resumed run, or adopted from the previous
    // run's staging folder by the start handler): report done
    // without fetching — and without the inter-download pause, so
    // thousands of adopted files don't take 300ms each (v72).
    downloaded++;
    fs.appendFileSync(resultsPath, entry.id + "\\n");
    sinceProgress++;
    if (sinceProgress >= 5) { sinceProgress = 0; writeProgress(); }
    return false;
  }
  try {
    const buf = await fetchImage(entry.url, entry.file);
    const tmp = target + ".part-" + process.pid;
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, target);
    downloaded++;
    fs.appendFileSync(resultsPath, entry.id + "\\n");
  } catch (e) {
    failed++;
    try { fs.appendFileSync(failuresPath, entry.id + " " + String(e && e.message ? e.message : e) + "\\n"); } catch (e2) {}
  }
  sinceProgress++;
  if (sinceProgress >= 5) { sinceProgress = 0; writeProgress(); }
  return true;
}
async function main() {
  fs.mkdirSync(filesDir, { recursive: true });
  try { fs.writeFileSync(path.join(dir, "download.pid"), String(process.pid)); } catch (e) {}
  writeProgress();
  // Strictly sequential (v71): one image at a time, never in
  // parallel, with a short pause between downloads so the source
  // CDN is not hammered — concurrency was the failure driver.
  for (let i = 0; i < entries.length; i++) {
    const fetched = await handle(entries[i]);
    if (fetched && i + 1 < entries.length) {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  writeProgress();
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
`;

function galleryJobDir(jobId: string): string {
  return join(MEDIA_DIR, `gallery-dl-${jobId}`);
}

export const Privileged = definePrivilegedContracts({
  readMediaFileChunk: {
    request: z.object({
      path: z.string().min(1),
      offset: z.number().int().min(0),
      length: z.number().int().positive().max(8_000_000),
    }),
    response: z.object({
      dataBase64: z.string(),
      totalBytes: z.number().int().min(0),
      eof: z.boolean(),
    }),
    capabilities: ["fs:read"],
    timeoutMs: 30000,
  },
  writeMediaFile: {
    request: z.object({
      dataBase64: z.string().min(1),
      ext: z.string().min(1).max(8),
    }),
    response: z.object({ path: z.string() }),
    capabilities: ["fs:write"],
    timeoutMs: 30000,
  },
  assemblePanVideoFromChunks: {
    // Assemble the Ken Burns pan frames the browser packed into one
    // length-prefixed container ("PAN1" magic + per-frame uint32le
    // length + JPEG bytes) and uploaded through the chunked-upload
    // scratch files, into a real MP4 with the host's ffmpeg; the
    // bytes come back base64 and the calling action stores them
    // through ctx.blobs like any other asset. The browser renders the
    // frames synchronously (draw + toDataURL per step) — no timers,
    // no compositor, no in-browser encoder — because embedded /
    // throttled renderers starve all three (live-reproduced in the
    // audit sandbox: MediaRecorder ran the full take with a live
    // unmuted track and produced exactly one empty data event, and
    // timer-driven toBlob snapshots landed 2 of ~41 frames).
    request: z.object({
      chunkPaths: z.array(z.string().min(1).max(600)).min(1).max(40),
      fps: z.number().int().min(4).max(15),
      nameSuffix: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,60}$/, "nameSuffix must be a job-scoped token"),
    }),
    response: z.object({
      dataBase64: z.string(),
      bytes: z.number().int().min(0),
      frames: z.number().int().min(0),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 120000,
  },
  enforceVideoDuration: {
    // Duration SAFETY NET for segmented video jobs (re-scoped v64:
    // the requested length is now carried into the downstream video
    // prompt itself as a verbatim pacing clause — the tool has no
    // duration parameter — so generation is asked for the target
    // length at the source; this host-side probe + ffmpeg trim only
    // catches residual overrun after generation). The finished file
    // is probed and, when it runs long, trimmed to exactly the
    // target length with ffmpeg (re-encoded MP4). Returns the path
    // to use for ingestion (the trimmed file when trimming happened,
    // else the original) plus the measured durations so the caller
    // can report honestly — including that a trimmed clip is the
    // head of a longer performance, not a target-length take.
    request: z.object({
      path: z.string().min(1),
      targetSec: z.number().min(0.5).max(60),
    }),
    response: z.object({
      path: z.string(),
      originalSec: z.number().nullable(),
      finalSec: z.number().nullable(),
      trimmed: z.boolean(),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 120000,
  },
  assembleFilmFromBlobs: {
    // Final-film assembly for the short-film pipeline (from
    // Muse-animated-short-film's 成片组装 step): take the scene clips
    // (blob keys, in play order), normalize every clip on the host with
    // ffmpeg (scale + pad to the first clip's frame size, 30fps,
    // yuv420p, AAC stereo — silent clips get a silent track so the
    // concat never breaks), concatenate them into one MP4, and when a
    // narration (VO) audio blob is given, mix it over the clips' own
    // audio (original sound lowered under the narration). The bytes
    // come back base64 and the calling action stores them through
    // ctx.blobs like any other asset.
    request: z.object({
      videoBlobKeys: z.array(z.string().min(1).max(500)).min(2).max(8),
      voBlobKey: z.string().min(1).max(500).nullable(),
      nameSuffix: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,60}$/, "nameSuffix must be a job-scoped token"),
    }),
    response: z.object({
      dataBase64: z.string(),
      bytes: z.number().int().min(0),
      clips: z.number().int().min(0),
      durationSec: z.number().nullable(),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 240000,
  },
  removeMediaFile: {
    request: z.object({ path: z.string().min(1) }),
    response: z.object({ ok: z.literal(true) }),
    capabilities: ["fs:write"],
    timeoutMs: 10000,
  },
  cropBlobImage: {
    request: z.object({
      blobKey: z.string().min(1).max(500),
      // Crop rectangle as fractions (0..1) of the source image's own
      // width/height — a positional crop of real pixels, never a re-render.
      box: z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        w: z.number().min(0.03).max(1),
        h: z.number().min(0.03).max(1),
      }),
      // Output file name inside .generated-media; pinned to the job cell
      // pattern (portrait / body / costume / head34 / headside crops of a
      // character card, plus the segment face gate's facecheck crop of a
      // keyframe's own face) so callers cannot steer the write elsewhere.
      outName: z
        .string()
        .regex(
          /^job-[A-Za-z0-9-]+-(portrait|body|costume|head34|headside|facecheck)$/,
          "outName must be a job cell-crop name",
        ),
      // When > 0, the crop is upscaled (smooth interpolation, real pixels
      // only — nothing is re-drawn) so its shortest edge reaches at least
      // this many pixels. A character card's featured-portrait cell is
      // only a few hundred pixels across on the card; handed to a vision
      // or generation model at that size, the face and makeup details
      // are encoded too coarsely to lock onto. The dedicated face
      // reference therefore travels enlarged (default off = native crop).
      minEdge: z.number().int().min(0).max(2048).optional(),
      // Orientation lock (v32): when set, the crop rectangle is
      // deterministically adjusted (real pixels only — portrait
      // shrinks the width centred first so the tightened crop's
      // text/border exclusion is never undone by growing into the
      // cell's title strip or handwritten slogan; landscape expands
      // the width first; each falls back to the other move when the
      // image has no room) so the output's orientation
      // matches: "portrait" guarantees height > width (target ≈1.25×),
      // "landscape" guarantees width > height. The featured-portrait
      // crop doubles as a video's first frame, and a first frame whose
      // direction disagrees with the video is discarded by the video
      // model outright — the v31 tightened portrait crop came out
      // landscape (1129×1024) against a portrait video and the model
      // threw it away and invented the face from scratch.
      forceAspect: z.enum(["portrait", "landscape"]).optional(),
    }),
    response: z.object({
      path: z.string(),
      width: z.number().int().min(0),
      height: z.number().int().min(0),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 30000,
  },
  compositeFacePixels: {
    // Face-pixel preservation for segment keyframes (v46): the
    // downstream image model re-renders the face even from a clean
    // portrait-crop reference (measured on the user's real canvas:
    // keyframes at face 60 / 62 against a ≥78 gate, clean crop in,
    // drifted face out), and the generate_media contract exposes no
    // denoise / strength parameter, so a low-denoise img2img route
    // does not exist on this channel. What DOES exist is deterministic
    // host compositing of the card's portrait-crop pixels into the
    // frame. Box-level pasting does NOT work (first live attempt,
    // 2026-11-23, verified by eye): the frame's face+hair box is
    // inflated by wind-blown hair while the card crop is a tight
    // studio close-up whose head is itself tilted ~30°, so resizing
    // the crop into the frame's hair box pasted a giant tilted head
    // over the scene. The composite therefore aligns on facial
    // LANDMARKS (both eye centres + chin tip) of both images: the
    // similarity transform is derived exactly from the eye pairs,
    // the pasted result is verified against the frame's chin point
    // before anything is composited (a mispredicted chin = a bad
    // locate = refuse, never a torn face), and the paste goes
    // through a feathered elliptical mask around the frame's face,
    // multiplied by a content mask from the source itself so card
    // background can never land. Only that ellipse is replaced —
    // the card's actual face pixels; hair, body, costume and scene
    // stay as generated.
    request: z.object({
      frameBlobKey: z.string().min(1).max(500),
      faceBlobKey: z.string().min(1).max(500),
      // Facial LANDMARKS in the FACE image (fractions of its own
      // size): the two eye centres (image-left eye, image-right eye)
      // and the chin tip. The handler derives the similarity
      // transform (rotation + uniform scale + translation) from the
      // eye pairs exactly — no separately estimated angle or box,
      // whose locator variance tore one live composite in half.
      srcLeftEye: z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
      }),
      srcRightEye: z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
      }),
      srcChin: z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
      }),
      // The same three landmarks in the FRAME.
      dstLeftEye: z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
      }),
      dstRightEye: z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
      }),
      dstChin: z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
      }),
      outName: z
        .string()
        .regex(
          /^job-[A-Za-z0-9-]+-facecomposite$/,
          "outName must be a job face-composite name",
        ),
    }),
    response: z.object({
      path: z.string(),
      width: z.number().int().min(0),
      height: z.number().int().min(0),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 60000,
  },
  startFaceSwapVideo: {
    // Deep Live Cam face swap for VIDEO, ASYNC start (v49 — replaces
    // the v48 synchronous faceSwapVideo contract). Why: the swap is
    // ~6 minutes of host CPU for a 48-frame clip, but an action call
    // dies at the daemon's ~30s cap — the v48 action timed out on
    // every real run; the swap process itself finished and wrote its
    // output file, yet the ingest + node write-back code after it
    // never ran, so the swapped clip never reached the canvas (user's
    // real canvas, 2026-11-23: two completed outputs sat in
    // .generated-media while the segment-2 node kept its old report).
    // This contract only STARTS the swap: it validates the Deep Live
    // Cam environment (missing pieces throw in plain words — the swap
    // is never silently skipped), materializes the target blob as
    // `${outName}-target.mp4`, and launches swap_video.py DETACHED
    // (bash wrapper, own session, unref'd) with stdout → `${outName}
    // .stdout`, stderr → `${outName}.log`, and the exit code →
    // `${outName}.exit` when it finishes. faceSwapVideoResult reads
    // those files back. The script's own rules are load-bearing and
    // NOT re-implemented here: the source portrait is auto-padded
    // when the face fills the frame (insightface detects 0 faces on
    // a tight close-up otherwise), and the target face picked in
    // each frame is the RIGHTMOST one (the protagonist) — never the
    // largest (in the verified test the largest face was the masked
    // robber). The script prints exactly one JSON line: frames /
    // swapped / skipped counts and ArcFace cosine similarities of
    // each swapped face to the source face (mean / min / max — a
    // single very low frame, e.g. an extreme profile or an
    // occlusion, does NOT fail the clip).
    request: z.object({
      sourceBlobKey: z.string().min(1).max(500),
      targetVideoBlobKey: z.string().min(1).max(500),
      outName: z
        .string()
        .regex(
          /^job-[A-Za-z0-9-]+-faceswapvideo$/,
          "outName must be a job video face-swap name",
        ),
    }),
    response: z.object({
      started: z.literal(true),
      outPath: z.string(),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 60000,
  },
  faceSwapVideoResult: {
    // Polls one async face swap started by startFaceSwapVideo:
    // "running" while no exit file exists; "done" with the script's
    // stats once it exited 0 and the output file is really there;
    // "failed" with the script's own error (or the log tail) when it
    // exited non-zero. adoptExisting covers the two pre-v49 outputs
    // whose producing calls timed out before any exit/stdout files
    // were arranged: when the output file exists non-empty, the swap
    // is reported done with statsKnown=false (the script's sim stats
    // died with the timed-out call) and the frame count probed from
    // the file itself — the completion then judges the clip with the
    // face gate instead of trusting lost numbers.
    request: z.object({
      outName: z
        .string()
        .regex(
          /^job-[A-Za-z0-9-]+-faceswapvideo$/,
          "outName must be a job video face-swap name",
        ),
      adoptExisting: z.boolean().default(false),
    }),
    response: z.object({
      state: z.enum(["running", "done", "failed"]),
      path: z.string().nullable(),
      statsKnown: z.boolean(),
      frames: z.number().int().min(0).nullable(),
      swapped: z.number().int().min(0).nullable(),
      skipped: z.number().int().min(0).nullable(),
      simMean: z.number().nullable(),
      simMin: z.number().nullable(),
      simMax: z.number().nullable(),
      sourcePadded: z.boolean().nullable(),
      error: z.string(),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 60000,
  },
  extractVideoFrames: {
    // Samples first / middle / last frames from a stored video blob
    // on the host (ffprobe duration + ffmpeg single-frame grabs,
    // JPEG q3) — the server-side frame source for the post-swap face
    // gate (v49): until now frame sampling lived only in the browser,
    // so a server-side completion had no frames to judge. Frame
    // times: 0, duration/2, duration−0.15 (clamped ≥0); a grab that
    // fails is skipped, never faked — the caller judges whatever
    // frames came back and says so when there are none.
    request: z.object({
      blobKey: z.string().min(1).max(500),
      outName: z
        .string()
        .regex(
          /^job-[A-Za-z0-9-]+-swapframes$/,
          "outName must be a job swap-frames name",
        ),
    }),
    response: z.object({
      durationSec: z.number().nullable(),
      frames: z.array(
        z.object({
          label: z.string(),
          path: z.string(),
        }),
      ),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 90000,
  },
  readBlobImage: {
    request: z.object({
      blobKey: z.string().min(1).max(500),
      // Oversized or non-PNG/JPEG images are downscaled to this max edge
      // (JPEG) on the host; PNG/JPEG at or below rawMaxBytes/rawMaxEdge
      // pass through untouched (inference accepts them directly).
      maxEdge: z.number().int().min(256).max(2048).default(1024),
      rawMaxBytes: z
        .number()
        .int()
        .min(100_000)
        .max(20_000_000)
        .default(6_000_000),
      rawMaxEdge: z.number().int().min(512).max(8192).default(4096),
    }),
    response: z.object({
      dataBase64: z.string(),
      mimeType: z.enum(["image/png", "image/jpeg"]),
      width: z.number().int().min(0),
      height: z.number().int().min(0),
      originalBytes: z.number().int().min(0),
      downscaled: z.boolean(),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 60000,
  },
  writeGalleryManifestChunk: {
    // One chunk (≤500 entries) of a gallery bulk-download manifest.
    // The full manifest for 8,131 originals is ~1.7MB of JSON —
    // too big for one privileged call — so the start action writes it
    // in chunks and startGalleryDownload assembles them.
    request: z.object({
      jobId: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,80}$/, "jobId must be a job-scoped token"),
      chunkIndex: z.number().int().min(0).max(200),
      entries: z
        .array(
          z.object({
            id: z.string().min(1).max(200),
            url: z.string().min(1).max(1000),
            // Staging file name inside the job's files/ folder
            // ("<sanitized item id>.png" / ".jpg" — no path separators).
            file: z
              .string()
              .regex(
                /^[A-Za-z0-9._-]{1,200}\.(png|jpe?g)$/,
                "file must be a png/jpg file name",
              ),
          }),
        )
        .min(1)
        .max(500),
    }),
    response: z.object({ ok: z.literal(true), count: z.number().int().min(0) }),
    capabilities: ["fs:write"],
    timeoutMs: 30000,
  },
  startGalleryDownload: {
    // Assembles the manifest chunks into manifest.json, writes the
    // downloader script, clears stale run files, and launches it
    // DETACHED via a bash wrapper that records the exit code. The
    // download (8,131 originals, ~7GB) outlives the action call by design
    // and lands in the job's staging folder; galleryDownloadStatus
    // polls its files and the calling action ingests staged files
    // into blob storage through ctx.blobs.put.
    request: z.object({
      jobId: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,80}$/, "jobId must be a job-scoped token"),
      totalChunks: z.number().int().min(1).max(200),
      // Takeover (v72): when this run supersedes a stuck one, the
      // previous run's already-downloaded staged files are hardlinked
      // into this run's staging folder first — the downloader script
      // reports files already staged as done without re-downloading.
      adoptFromJobId: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,80}$/, "jobId must be a job-scoped token")
        .optional(),
    }),
    response: z.object({
      started: z.literal(true),
      total: z.number().int().min(0),
    }),
    capabilities: ["fs:read", "fs:write"],
    timeoutMs: 60000,
  },
  stopGalleryDownload: {
    // Kills a download job's detached downloader (found by scanning
    // /proc for a cmdline containing this job's script path — the
    // bash wrapper matches too, which is fine). Used when a stuck
    // run is superseded, so the old process cannot keep writing
    // into its staging folder or keep hitting the source CDN after
    // the sequential run has taken over. A run whose process is
    // already gone simply reports stopped=false.
    request: z.object({
      jobId: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,80}$/, "jobId must be a job-scoped token"),
    }),
    response: z.object({
      stopped: z.boolean(),
      pid: z.number().int().min(0),
    }),
    capabilities: ["fs:read"],
    timeoutMs: 30000,
  },
  galleryDownloadStatus: {
    // Reads one download job's files: progress counters, the finished
    // item ids from results.jsonl starting at `offset` (capped per
    // call — the caller advances its stored offset and calls again),
    // and the run state from the wrapper's exit file. lastProgressAt
    // (mtime of the newest progress/results write) lets the caller
    // declare a stalled run dead instead of polling it forever.
    request: z.object({
      jobId: z
        .string()
        .regex(/^[A-Za-z0-9-]{1,80}$/, "jobId must be a job-scoped token"),
      offset: z.number().int().min(0),
    }),
    response: z.object({
      state: z.enum(["running", "done", "failed", "unknown"]),
      downloaded: z.number().int().min(0),
      failed: z.number().int().min(0),
      total: z.number().int().min(0),
      newIds: z.array(z.string()),
      nextOffset: z.number().int().min(0),
      hasMore: z.boolean(),
      lastProgressAt: z.string().nullable(),
    }),
    capabilities: ["fs:read"],
    timeoutMs: 30000,
  },
  readMaleFacePortrait: {
    // Reads one front-facing portrait from the user's AI hairstyle
    // library by catalog index (the bundled male-face catalog's entry
    // order matches the sorted portrait files on disk). Index-only by
    // design: no caller-supplied path or file name ever crosses this
    // contract, and the handler refuses unless the directory holds
    // exactly the 784 portraits the catalog was snapshotted from, so
    // a changed source library can never silently shift the mapping.
    request: z.object({
      index: z.number().int().min(0).max(783),
    }),
    response: z.object({
      dataBase64: z.string(),
      bytes: z.number().int().min(0),
      totalFiles: z.number().int().min(0),
    }),
    capabilities: ["fs:read"],
    timeoutMs: 30000,
  },
});

export const PrivilegedHandlers = definePrivilegedHandlers(Privileged, {
  async readMediaFileChunk(args) {
    const path = safePath(args.path);
    const info = await stat(path);
    const totalBytes = info.size;
    if (args.offset >= totalBytes) {
      return { dataBase64: "", totalBytes, eof: true };
    }
    const handle = await readFile(path);
    const slice = handle.subarray(
      args.offset,
      Math.min(totalBytes, args.offset + args.length),
    );
    return {
      dataBase64: Buffer.from(slice).toString("base64"),
      totalBytes,
      eof: args.offset + slice.length >= totalBytes,
    };
  },

  async writeMediaFile(args) {
    await mkdir(MEDIA_DIR, { recursive: true });
    const ext = args.ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
    const name = `ref-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    const path = join(MEDIA_DIR, name);
    await writeFile(path, Buffer.from(args.dataBase64, "base64"));
    return { path };
  },

  async assemblePanVideoFromChunks(args) {
    const dir = join(MEDIA_DIR, `pan-${args.nameSuffix}`);
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    await mkdir(dir, { recursive: true });
    try {
      const parts: Buffer[] = [];
      let total = 0;
      for (const chunkPath of args.chunkPaths) {
        const buf = await readFile(safePath(chunkPath));
        parts.push(buf);
        total += buf.length;
        if (total > 24_000_000) {
          throw new Error("推镜帧数据过大，已停止组装");
        }
      }
      const container = Buffer.concat(parts);
      if (
        container.length < 8 ||
        container.toString("ascii", 0, 4) !== "PAN1"
      ) {
        throw new Error("推镜帧数据格式不对（缺少 PAN1 头），已停止组装");
      }
      let offset = 4;
      let frameCount = 0;
      while (offset < container.length) {
        if (offset + 4 > container.length) {
          throw new Error("推镜帧数据不完整（长度头被截断），已停止组装");
        }
        const len = container.readUInt32LE(offset);
        offset += 4;
        if (len <= 0 || offset + len > container.length) {
          throw new Error("推镜帧数据不完整（帧被截断），已停止组装");
        }
        const buf = container.subarray(offset, offset + len);
        offset += len;
        if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8) {
          throw new Error(`第 ${frameCount + 1} 帧不是有效的 JPEG，已停止组装`);
        }
        const name = `frame-${String(frameCount).padStart(3, "0")}.jpg`;
        await writeFile(join(dir, name), buf);
        frameCount += 1;
        if (frameCount > 90) {
          throw new Error("推镜帧数过多，已停止组装");
        }
      }
      if (frameCount < 4) {
        throw new Error(`推镜帧太少（只有 ${frameCount} 帧），已停止组装`);
      }
      const outPath = join(dir, "out.mp4");
      try {
        await execFileAsync(
          "ffmpeg",
          [
            "-y",
            "-framerate",
            String(args.fps),
            "-i",
            join(dir, "frame-%03d.jpg"),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-r",
            "30",
            "-movflags",
            "+faststart",
            outPath,
          ],
          { timeout: 90000, maxBuffer: 16_000_000 },
        );
      } catch (e) {
        const tail =
          e instanceof Error
            ? e.message.split("\n").filter(Boolean).slice(-2).join(" ")
            : "";
        throw new Error(`逐帧组装视频失败：${tail || "本机 ffmpeg 不可用"}`);
      }
      const info = await stat(outPath).catch(() => null);
      if (!info?.isFile() || info.size === 0) {
        throw new Error("逐帧组装视频失败：ffmpeg 没有产出文件");
      }
      const bytes = await readFile(outPath);
      return {
        dataBase64: bytes.toString("base64"),
        bytes: bytes.length,
        frames: frameCount,
      };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  },

  async enforceVideoDuration(args) {
    const path = safePath(args.path);
    const probe = async (p: string): Promise<number | null> => {
      try {
        const { stdout } = await execFileAsync(
          "ffprobe",
          [
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            p,
          ],
          { timeout: 20000 },
        );
        const v = Number(stdout.trim());
        if (Number.isFinite(v) && v > 0) return v;
      } catch {
        // ffprobe unavailable — fall through to ffmpeg's banner.
      }
      try {
        const { stderr } = await execFileAsync("ffmpeg", ["-i", p], {
          timeout: 20000,
        }).catch((e: unknown) => {
          const err = e as { stderr?: string };
          return { stderr: err.stderr ?? "" };
        });
        const m = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(stderr);
        if (m) {
          const v =
            Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
          if (Number.isFinite(v) && v > 0) return v;
        }
      } catch {
        // duration stays unknown
      }
      return null;
    };
    const originalSec = await probe(path);
    // Within tolerance (or unmeasurable): ship as-is. The tolerance
    // covers container/rounding slop so a 3.2s clip for a 3s target
    // is not needlessly re-encoded.
    if (originalSec === null || originalSec <= args.targetSec + 0.75) {
      return { path, originalSec, finalSec: originalSec, trimmed: false };
    }
    const outPath = join(
      MEDIA_DIR,
      `trimmed-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.mp4`,
    );
    try {
      await execFileAsync(
        "ffmpeg",
        [
          "-y",
          "-i",
          path,
          "-t",
          String(args.targetSec),
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-movflags",
          "+faststart",
          outPath,
        ],
        { timeout: 110000, maxBuffer: 16_000_000 },
      );
    } catch {
      // Trim failed: ship the original rather than lose the clip; the
      // caller reports the real (over-target) duration honestly.
      return { path, originalSec, finalSec: originalSec, trimmed: false };
    }
    const info = await stat(outPath).catch(() => null);
    if (!info?.isFile() || info.size === 0) {
      return { path, originalSec, finalSec: originalSec, trimmed: false };
    }
    const finalSec = await probe(outPath);
    return { path: outPath, originalSec, finalSec, trimmed: true };
  },

  async assembleFilmFromBlobs(args) {
    const probeDuration = async (p: string): Promise<number | null> => {
      try {
        const { stdout } = await execFileAsync(
          "ffprobe",
          ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p],
          { timeout: 20000 },
        );
        const v = Number(stdout.trim());
        if (Number.isFinite(v) && v > 0) return v;
      } catch {
        // duration stays unknown
      }
      return null;
    };
    const probeVideo = async (
      p: string,
    ): Promise<{ w: number; h: number; hasAudio: boolean } | null> => {
      try {
        const { stdout } = await execFileAsync(
          "ffprobe",
          [
            "-v", "error",
            "-show_entries", "stream=codec_type,width,height",
            "-of", "json",
            p,
          ],
          { timeout: 20000 },
        );
        const parsed = JSON.parse(stdout) as {
          streams?: { codec_type?: string; width?: number; height?: number }[];
        };
        const streams = parsed.streams ?? [];
        const v = streams.find((s) => s.codec_type === "video");
        if (!v || !v.width || !v.height) return null;
        return {
          w: v.width,
          h: v.height,
          hasAudio: streams.some((s) => s.codec_type === "audio"),
        };
      } catch {
        return null;
      }
    };
    const runFfmpeg = async (argv: string[], what: string) => {
      try {
        await execFileAsync("ffmpeg", argv, {
          timeout: 200000,
          maxBuffer: 16_000_000,
        });
      } catch (e) {
        const tail =
          e instanceof Error
            ? e.message.split("\n").filter(Boolean).slice(-2).join(" ")
            : "";
        throw new Error(`${what}失败：${tail || "本机 ffmpeg 不可用"}`);
      }
    };
    const srcPaths: string[] = [];
    for (const key of args.videoBlobKeys) {
      const p = await blobObjectPath(key);
      if (!p) throw new Error("有一段视频素材找不到文件，已停止组装");
      srcPaths.push(p);
    }
    let voPath: string | null = null;
    if (args.voBlobKey) {
      voPath = await blobObjectPath(args.voBlobKey);
      if (!voPath) throw new Error("旁白音频素材找不到文件，已停止组装");
    }
    const first = await probeVideo(srcPaths[0]!);
    const targetW = Math.min(1920, Math.max(320, first?.w ?? 1280));
    const targetH = Math.min(1920, Math.max(320, first?.h ?? 720));
    // Even dimensions for libx264/yuv420p.
    const W = targetW - (targetW % 2);
    const H = targetH - (targetH % 2);
    const dir = join(MEDIA_DIR, `film-${args.nameSuffix}`);
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    await mkdir(dir, { recursive: true });
    try {
      const normalized: string[] = [];
      for (let i = 0; i < srcPaths.length; i++) {
        const src = srcPaths[i]!;
        const meta = await probeVideo(src);
        const out = join(dir, `clip-${String(i).padStart(2, "0")}.mp4`);
        const vf =
          `scale=${W}:${H}:force_original_aspect_ratio=decrease,` +
          `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30`;
        if (meta?.hasAudio) {
          await runFfmpeg(
            [
              "-y", "-i", src,
              "-vf", vf,
              "-c:v", "libx264", "-pix_fmt", "yuv420p",
              "-c:a", "aac", "-ar", "44100", "-ac", "2",
              "-movflags", "+faststart",
              out,
            ],
            `第 ${i + 1} 段视频归一化`,
          );
        } else {
          await runFfmpeg(
            [
              "-y", "-i", src,
              "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
              "-vf", vf,
              "-map", "0:v:0", "-map", "1:a:0",
              "-c:v", "libx264", "-pix_fmt", "yuv420p",
              "-c:a", "aac", "-ar", "44100", "-ac", "2",
              "-shortest",
              "-movflags", "+faststart",
              out,
            ],
            `第 ${i + 1} 段视频归一化`,
          );
        }
        const info = await stat(out).catch(() => null);
        if (!info?.isFile() || info.size === 0) {
          throw new Error(`第 ${i + 1} 段视频归一化失败：ffmpeg 没有产出文件`);
        }
        normalized.push(out);
      }
      const listPath = join(dir, "list.txt");
      await writeFile(
        listPath,
        normalized.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n"),
      );
      const joined = join(dir, "joined.mp4");
      await runFfmpeg(
        [
          "-y", "-f", "concat", "-safe", "0", "-i", listPath,
          "-c", "copy",
          "-movflags", "+faststart",
          joined,
        ],
        "视频拼接",
      );
      let finalPath = joined;
      if (voPath) {
        const mixed = join(dir, "final.mp4");
        await runFfmpeg(
          [
            "-y", "-i", joined, "-i", voPath,
            "-filter_complex",
            "[0:a]volume=0.25[bg];[1:a]apad,volume=1.0[vo];[bg][vo]amix=inputs=2:duration=first:dropout_transition=0[a]",
            "-map", "0:v:0", "-map", "[a]",
            "-c:v", "copy", "-c:a", "aac", "-ar", "44100", "-ac", "2",
            "-movflags", "+faststart",
            mixed,
          ],
          "旁白混音",
        );
        finalPath = mixed;
      }
      const info = await stat(finalPath).catch(() => null);
      if (!info?.isFile() || info.size === 0) {
        throw new Error("成片组装失败：ffmpeg 没有产出文件");
      }
      if (info.size > 30_000_000) {
        throw new Error("成片超过 30MB，已停止回传；请减少拼接段数后重试");
      }
      const bytes = await readFile(finalPath);
      return {
        dataBase64: bytes.toString("base64"),
        bytes: bytes.length,
        clips: srcPaths.length,
        durationSec: await probeDuration(finalPath),
      };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  },

  async removeMediaFile(args) {
    const path = safePath(args.path);
    await unlink(path).catch(() => undefined);
    return { ok: true as const };
  },

  async cropBlobImage(args) {
    const srcPath = await blobObjectPath(args.blobKey);
    if (!srcPath) throw new Error("素材图片不存在（按 blobKey 找不到文件）");
    const bytes = await readFile(srcPath);
    const format = sniffImageFormat(bytes);
    if (!format) throw new Error("素材不是可识别的图片（PNG/JPEG/WebP/GIF）");
    let dims = format === "png" ? pngDimensions(bytes) : null;
    if (!dims) dims = await gmIdentify(srcPath);
    if (!dims) throw new Error("读不出图片尺寸，无法按位置裁切");
    const { width: W, height: H } = dims;
    // Fractions -> pixels, clamped so the rectangle stays inside the image.
    let px = Math.max(0, Math.min(W - 1, Math.floor(args.box.x * W)));
    let py = Math.max(0, Math.min(H - 1, Math.floor(args.box.y * H)));
    let pw = Math.max(8, Math.min(W - px, Math.round(args.box.w * W)));
    let ph = Math.max(8, Math.min(H - py, Math.round(args.box.h * H)));
    // Orientation lock (v32, see forceAspect on the contract): adjust
    // the pixel rectangle so the crop's direction matches the target.
    // PORTRAIT shrinks the width FIRST (centred — the face sits in the
    // middle of the tight box, only outer hair is trimmed): growing
    // the height instead would pull the portrait cell's title strip
    // above and its handwritten slogan below back into the crop,
    // undoing the tightening whose whole point is keeping text and
    // borders out. Only when the box is so wide that shrinking alone
    // would keep less than 60% of its width does it also grow the
    // height (centred, clamped) and shrink the rest of the way.
    // LANDSCAPE expands the width first (the cell's sides are hair
    // and background, no text lives there) and shrinks the height
    // only when the image has no room left to expand into.
    if (args.forceAspect === "portrait" && ph < pw * 1.25) {
      const shrinkOnlyW = Math.floor(ph / 1.25);
      if (shrinkOnlyW >= pw * 0.6) {
        const cx = px + pw / 2;
        px = Math.max(0, Math.min(W - shrinkOnlyW, Math.round(cx - shrinkOnlyW / 2)));
        pw = shrinkOnlyW;
      } else {
        const wantH = Math.min(H, Math.ceil(pw * 1.25));
        if (wantH > ph) {
          const cy = py + ph / 2;
          py = Math.max(0, Math.min(H - wantH, Math.round(cy - wantH / 2)));
          ph = wantH;
        }
        if (ph < pw * 1.25) {
          const wantW = Math.max(8, Math.floor(ph / 1.25));
          const cx = px + pw / 2;
          px = Math.max(0, Math.min(W - wantW, Math.round(cx - wantW / 2)));
          pw = wantW;
        }
      }
    } else if (args.forceAspect === "landscape" && pw < ph * 1.25) {
      const wantW = Math.min(W, Math.ceil(ph * 1.25));
      if (wantW > pw) {
        const cx = px + pw / 2;
        px = Math.max(0, Math.min(W - wantW, Math.round(cx - wantW / 2)));
        pw = wantW;
      }
      if (pw <= ph) {
        const wantH = Math.max(8, Math.floor(pw / 1.05));
        const cy = py + ph / 2;
        py = Math.max(0, Math.min(H - wantH, Math.round(cy - wantH / 2)));
        ph = wantH;
      }
    }
    await mkdir(MEDIA_DIR, { recursive: true });
    const outPath = join(
      MEDIA_DIR,
      `${args.outName}.${format === "png" ? "png" : "jpg"}`,
    );
    // Optional enlargement of small crops (see minEdge on the contract):
    // scale so the shortest edge reaches minEdge, never shrink.
    let resizeArgs: string[] = [];
    let outW = pw;
    let outH = ph;
    const minEdge = args.minEdge ?? 0;
    if (minEdge > 0) {
      const shortest = Math.min(pw, ph);
      if (shortest < minEdge) {
        const scale = minEdge / shortest;
        outW = Math.round(pw * scale);
        outH = Math.round(ph * scale);
        resizeArgs = ["-resize", `${outW}x${outH}!`];
      }
    }
    try {
      await execFileAsync(
        "gm",
        [
          "convert",
          srcPath,
          "-crop",
          `${pw}x${ph}+${px}+${py}`,
          "+repage",
          ...resizeArgs,
          outPath,
        ],
        { timeout: 30000 },
      );
    } catch {
      throw new Error("按位置裁切失败（本机图像工具不可用）");
    }
    const outInfo = await stat(outPath).catch(() => null);
    if (!outInfo?.isFile() || outInfo.size === 0) {
      throw new Error("按位置裁切没有产出文件");
    }
    const outDims = await gmIdentify(outPath);
    return {
      path: outPath,
      width: outDims?.width ?? outW,
      height: outDims?.height ?? outH,
    };
  },

  async compositeFacePixels(args) {
    const framePath = await blobObjectPath(args.frameBlobKey);
    if (!framePath) throw new Error("关键帧图片不存在（按 blobKey 找不到文件）");
    const facePath = await blobObjectPath(args.faceBlobKey);
    if (!facePath) throw new Error("肖像裁片不存在（按 blobKey 找不到文件）");
    const frameDims = await gmIdentify(framePath);
    if (!frameDims) throw new Error("读不出关键帧尺寸，无法合成脸部像素");
    const faceDims = await gmIdentify(facePath);
    if (!faceDims) throw new Error("读不出肖像裁片尺寸，无法合成脸部像素");
    const W = frameDims.width;
    const H = frameDims.height;
    // Landmarks in pixels. The similarity transform comes from the
    // EYE PAIRS exactly: rotation = dst eye-line angle − src eye-line
    // angle, scale = dst eye distance / src eye distance, translation
    // maps src eye-mid onto dst eye-mid. The chin is NOT used to build
    // the transform — it verifies it (Step 2).
    const sL: [number, number] = [
      args.srcLeftEye.x * faceDims.width,
      args.srcLeftEye.y * faceDims.height,
    ];
    const sR: [number, number] = [
      args.srcRightEye.x * faceDims.width,
      args.srcRightEye.y * faceDims.height,
    ];
    const sChin: [number, number] = [
      args.srcChin.x * faceDims.width,
      args.srcChin.y * faceDims.height,
    ];
    const dL: [number, number] = [args.dstLeftEye.x * W, args.dstLeftEye.y * H];
    const dR: [number, number] = [
      args.dstRightEye.x * W,
      args.dstRightEye.y * H,
    ];
    const dChin: [number, number] = [args.dstChin.x * W, args.dstChin.y * H];
    const srcVec: [number, number] = [sR[0] - sL[0], sR[1] - sL[1]];
    const dstVec: [number, number] = [dR[0] - dL[0], dR[1] - dL[1]];
    const srcIPD = Math.hypot(srcVec[0], srcVec[1]);
    const dstIPD = Math.hypot(dstVec[0], dstVec[1]);
    if (srcIPD < 8 || dstIPD < 8) {
      throw new Error("定位到的两眼距离太小，无法对齐合成脸部像素");
    }
    const srcMid: [number, number] = [
      (sL[0] + sR[0]) / 2,
      (sL[1] + sR[1]) / 2,
    ];
    const dstMid: [number, number] = [
      (dL[0] + dR[0]) / 2,
      (dL[1] + dR[1]) / 2,
    ];
    // Proportion compatibility: a similarity transform preserves the
    // eye→chin / eye-distance ratio. The card's featured portrait is
    // a tilted, chin-down extreme close-up — perspective compresses
    // that ratio — while a scene face is near-upright; when the two
    // ratios differ by more than ~15%, NO rotation/scale/translation
    // can align eyes, nose, lips and chin at once (one live run:
    // eyes aligned by construction, nose and mouth doubled). Refuse
    // here, before any pixel is pasted, with the measured ratios.
    const srcRatio =
      Math.hypot(sChin[0] - srcMid[0], sChin[1] - srcMid[1]) / srcIPD;
    const dstRatio =
      Math.hypot(dChin[0] - dstMid[0], dChin[1] - dstMid[1]) / dstIPD;
    if (Math.abs(srcRatio - dstRatio) / dstRatio > 0.15) {
      throw new Error(
        `五官比例对不上：肖像裁片的眼→下巴与眼距之比是 ${srcRatio.toFixed(2)}，本帧是 ${dstRatio.toFixed(2)}，差了 ${Math.round((Math.abs(srcRatio - dstRatio) / dstRatio) * 100)}%——裁片是倾斜低头的特写、五官被透视压缩，相似变换贴不准，已拒绝贴入`,
      );
    }
    // Step 1: rotate the source so its eye line matches the frame's.
    // gm -rotate turns clockwise for positive degrees (image coords,
    // y down), which ADDS to the atan2 eye-line angle. Landmarks are
    // tracked through the rotation analytically (rotation about the
    // image centre, canvas expanded to fit).
    const theta =
      ((Math.atan2(dstVec[1], dstVec[0]) - Math.atan2(srcVec[1], srcVec[0])) *
        180) /
      Math.PI;
    if (Math.abs(theta) > 40) {
      throw new Error(
        `两张图的头部倾斜差了 ${Math.round(Math.abs(theta))}°，旋转对齐也救不回来`,
      );
    }
    const rad = (theta * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    await mkdir(MEDIA_DIR, { recursive: true });
    const stamp = args.outName;
    const rotatedPath = join(MEDIA_DIR, `${stamp}-rot.png`);
    const scaledPath = join(MEDIA_DIR, `${stamp}-scaled.png`);
    const patchPath = join(MEDIA_DIR, `${stamp}-patch.png`);
    const maskPath = join(MEDIA_DIR, `${stamp}-mask.png`);
    const outPath = join(MEDIA_DIR, `${stamp}.png`);
    const cleanup = async () => {
      for (const p of [rotatedPath, scaledPath, patchPath, maskPath]) {
        await unlink(p).catch(() => undefined);
      }
    };
    try {
      let srcW = faceDims.width;
      let srcH = faceDims.height;
      let mid = srcMid;
      let chin = sChin;
      if (Math.abs(theta) > 0.5) {
        await execFileAsync(
          "gm",
          [
            "convert",
            facePath,
            "-background",
            "#ffffff",
            "-rotate",
            String(Math.round(theta * 10) / 10),
            rotatedPath,
          ],
          { timeout: 30000 },
        );
        const rotDims = await gmIdentify(rotatedPath);
        if (!rotDims) throw new Error("肖像裁片旋转失败，无法合成脸部像素");
        const cx = srcW / 2;
        const cy = srcH / 2;
        const ncx = rotDims.width / 2;
        const ncy = rotDims.height / 2;
        const track = (p: [number, number]): [number, number] => {
          const dx = p[0] - cx;
          const dy = p[1] - cy;
          return [ncx + dx * cos - dy * sin, ncy + dx * sin + dy * cos];
        };
        mid = track(srcMid);
        chin = track(sChin);
        srcW = rotDims.width;
        srcH = rotDims.height;
      } else {
        await execFileAsync(
          "gm",
          ["convert", facePath, "-depth", "8", rotatedPath],
          { timeout: 30000 },
        );
      }
      // Step 2: uniform scale by eye distance, translate so the eye
      // midpoints coincide — then VERIFY against the chin: where the
      // transform predicts the source's chin must land within 0.3 eye
      // distances of the frame's actual chin. A torn composite (one
      // live run: locator variance put the patch half off the face)
      // is exactly a failed prediction here, so a bad locate refuses
      // BEFORE any pixel is pasted.
      const s = dstIPD / srcIPD;
      const SW = Math.max(8, Math.round(srcW * s));
      const SH = Math.max(8, Math.round(srcH * s));
      const offX = Math.round(dstMid[0] - mid[0] * s);
      const offY = Math.round(dstMid[1] - mid[1] * s);
      const predChin: [number, number] = [
        offX + chin[0] * s,
        offY + chin[1] * s,
      ];
      const chinErr = Math.hypot(
        predChin[0] - dChin[0],
        predChin[1] - dChin[1],
      );
      if (chinErr > 0.3 * dstIPD) {
        throw new Error(
          "五官对齐校验不过：按双眼对齐预测的下巴位置与本帧实际下巴差太多，定位可能不准，已拒绝贴入（贴了会把脸撕成两半）",
        );
      }
      await execFileAsync(
        "gm",
        ["convert", rotatedPath, "-resize", `${SW}x${SH}!`, "-depth", "8", scaledPath],
        { timeout: 30000 },
      );
      // Step 3: the paste region — a feathered ellipse around the
      // frame's feature box, reaching up over the forehead/hairline
      // and down just past the chin, clamped to where the placed
      // source actually covers the frame. The ellipse alone is NOT
      // the final mask (first aligned live composite, 2026-11-23:
      // the face itself landed aligned and the gate scored it 91,
      // but the ellipse also sampled the rotated source's white
      // background-fill corners and the collar band below the chin,
      // pasting white wedges into the scene) — the final mask is the
      // ellipse MULTIPLIED by a content mask derived from the scaled
      // source itself (near-white card background excluded), so only
      // actual head pixels (hair / skin / features) can land.
      // Ellipse geometry from the frame's landmarks: centred a
      // third of the way from the eyes toward the chin, wide as the
      // face (≈2 eye distances across), tall enough to span forehead
      // to just past the chin.
      const eyeChin: [number, number] = [
        dChin[0] - dstMid[0],
        dChin[1] - dstMid[1],
      ];
      const eyeChinLen = Math.hypot(eyeChin[0], eyeChin[1]);
      const ecx = dstMid[0] + eyeChin[0] * 0.3;
      const ecy = dstMid[1] + eyeChin[1] * 0.3;
      const rx = 1.02 * dstIPD;
      const ry = 0.98 * eyeChinLen;
      const bx = Math.max(0, Math.floor(ecx - rx) - 4);
      const by = Math.max(0, Math.floor(ecy - ry) - 4);
      const bx2 = Math.min(W, Math.ceil(ecx + rx) + 4);
      const by2 = Math.min(H, Math.ceil(ecy + ry) + 4);
      const rx0 = Math.max(bx, offX);
      const ry0 = Math.max(by, offY);
      const rx1 = Math.min(bx2, offX + SW);
      const ry1 = Math.min(by2, offY + SH);
      if (
        rx1 - rx0 < (bx2 - bx) * 0.55 ||
        ry1 - ry0 < (by2 - by) * 0.55
      ) {
        throw new Error("对齐后肖像像素覆盖不住本帧的脸部区域，合成会露馅");
      }
      const pw = rx1 - rx0;
      const ph = ry1 - ry0;
      await execFileAsync(
        "gm",
        [
          "convert",
          scaledPath,
          "-crop",
          `${pw}x${ph}+${rx0 - offX}+${ry0 - offY}`,
          "+repage",
          patchPath,
        ],
        { timeout: 30000 },
      );
      const feather = Math.max(2, Math.round(Math.min(pw, ph) * 0.14));
      await execFileAsync(
        "gm",
        [
          "convert",
          "-size",
          `${pw}x${ph}`,
          "xc:black",
          "-fill",
          "white",
          "-draw",
          `ellipse ${Math.round(ecx - rx0)},${Math.round(ecy - ry0)} ${Math.round(rx)},${Math.round(ry)} 0,360`,
          "-blur",
          `0x${feather}`,
          "-depth",
          "8",
          maskPath,
        ],
        { timeout: 30000 },
      );
      // Content mask: the scaled source's own near-white background
      // (the card's white backdrop + the rotation fill) can never be
      // pasted; everything else (hair, skin, features) can. The raw
      // threshold boundary is NOT usable as a mask edge (second
      // aligned live composite: the source's dark hair/backdrop mass
      // is "content" too, and its barely-blurred boundary pasted as
      // a hard tilted shard around the face) — so the binary content
      // is blurred, re-thresholded (which SHRINKS the content region
      // by roughly the blur radius, pulling the veto boundary inside
      // the head), then blurred again into a soft falloff.
      const contentPath = join(MEDIA_DIR, `${stamp}-content.png`);
      const finalMaskPath = join(MEDIA_DIR, `${stamp}-finalmask.png`);
      const contentBlur = Math.max(1, Math.round(Math.min(pw, ph) * 0.05));
      try {
        await execFileAsync(
          "gm",
          [
            "convert",
            scaledPath,
            "-colorspace",
            "Gray",
            "-threshold",
            "93%",
            "-negate",
            "-crop",
            `${pw}x${ph}+${rx0 - offX}+${ry0 - offY}`,
            "+repage",
            "-blur",
            `0x${contentBlur}`,
            "-threshold",
            "40%",
            "-blur",
            `0x${contentBlur}`,
            "-depth",
            "8",
            contentPath,
          ],
          { timeout: 30000 },
        );
        await execFileAsync(
          "gm",
          ["composite", contentPath, maskPath, "-compose", "Multiply", finalMaskPath],
          { timeout: 30000 },
        );
        await execFileAsync(
          "gm",
          [
            "composite",
            "-geometry",
            `+${rx0}+${ry0}`,
            patchPath,
            framePath,
            finalMaskPath,
            outPath,
          ],
          { timeout: 30000 },
        );
      } finally {
        await unlink(contentPath).catch(() => undefined);
        await unlink(finalMaskPath).catch(() => undefined);
      }
    } catch (e) {
      await cleanup();
      if (
        e instanceof Error &&
        /覆盖不住|太小|旋转失败|对齐校验|倾斜差|比例对不上/.test(e.message)
      ) {
        throw e;
      }
      const tail =
        e instanceof Error
          ? e.message.split("\n").filter(Boolean).slice(-1).join(" ")
          : "";
      throw new Error(`脸部像素合成失败：${tail || "本机图像工具不可用"}`);
    }
    await cleanup();
    const outInfo = await stat(outPath).catch(() => null);
    if (!outInfo?.isFile() || outInfo.size === 0) {
      throw new Error("脸部像素合成没有产出文件");
    }
    return { path: outPath, width: W, height: H };
  },


  async startFaceSwapVideo(args) {
    // The swap environment is host-local by design (the user's own
    // Deep Live Cam checkout). If any piece of it is missing, say so
    // in plain words and stop — a quietly skipped swap would ship the
    // drifted face downstream while the node claims a repair ran.
    for (const p of [
      FACE_SWAP_PYTHON,
      FACE_SWAP_VIDEO_SCRIPT,
      FACE_SWAP_MODEL,
    ]) {
      const info = await stat(p).catch(() => null);
      if (!info?.isFile()) {
        throw new Error(
          `换脸环境不完整：服务端找不到 ${p}（Deep Live Cam 未就位），已停止，未做换脸`,
        );
      }
    }
    const srcPath = await blobObjectPath(args.sourceBlobKey);
    if (!srcPath) {
      throw new Error("换脸源图（角色卡特写肖像裁片）不存在（按 blobKey 找不到文件）");
    }
    const tgtBlobPath = await blobObjectPath(args.targetVideoBlobKey);
    if (!tgtBlobPath) {
      throw new Error("要换脸的视频不存在（按 blobKey 找不到文件）");
    }
    await mkdir(MEDIA_DIR, { recursive: true });
    // Blob objects carry no file extension, and the script's video
    // reader / ffmpeg mux probe by extension — hand it a .mp4 copy
    // inside the media dir instead of the raw object path.
    const tgtPath = join(MEDIA_DIR, `${args.outName}-target.mp4`);
    const outPath = join(MEDIA_DIR, `${args.outName}.mp4`);
    const stdoutPath = join(MEDIA_DIR, `${args.outName}.stdout`);
    const logPath = join(MEDIA_DIR, `${args.outName}.log`);
    const exitPath = join(MEDIA_DIR, `${args.outName}.exit`);
    await writeFile(tgtPath, await readFile(tgtBlobPath));
    // Clear any stale run files under this outName (a retry must not
    // read the previous attempt's exit code as its own result).
    for (const p of [outPath, stdoutPath, logPath, exitPath]) {
      await unlink(p).catch(() => undefined);
    }
    // Detached launch: the swap outlives this handler (and the action
    // call that invoked it) by design — that separation is the whole
    // v49 fix. The bash wrapper records stdout (the script's one JSON
    // line), stderr, and finally the exit code, which is the
    // completion signal faceSwapVideoResult polls for. All paths are
    // server-constructed (outName is regex-validated; blob paths come
    // from the store layout); shq single-quotes them regardless.
    const shq = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;
    const cmd = [
      `${shq(FACE_SWAP_PYTHON)} ${shq(FACE_SWAP_VIDEO_SCRIPT)}`,
      `--source ${shq(srcPath)} --target ${shq(tgtPath)} --output ${shq(outPath)}`,
      `> ${shq(stdoutPath)} 2> ${shq(logPath)}`,
      `; echo $? > ${shq(exitPath)}`,
    ].join(" ");
    const child = spawn("bash", ["-c", cmd], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    return { started: true as const, outPath };
  },

  async faceSwapVideoResult(args) {
    const outPath = join(MEDIA_DIR, `${args.outName}.mp4`);
    const stdoutPath = join(MEDIA_DIR, `${args.outName}.stdout`);
    const logPath = join(MEDIA_DIR, `${args.outName}.log`);
    const exitPath = join(MEDIA_DIR, `${args.outName}.exit`);
    const empty = {
      path: null,
      statsKnown: false,
      frames: null,
      swapped: null,
      skipped: null,
      simMean: null,
      simMin: null,
      simMax: null,
      sourcePadded: null,
    };
    const exitInfo = await stat(exitPath).catch(() => null);
    if (!exitInfo?.isFile()) {
      // No exit record yet. adoptExisting: a pre-v49 output whose
      // producing call timed out before the wrapper existed — the
      // finished file itself is the completion evidence; its script
      // stats are unrecoverable, so report the frame count probed
      // from the file and statsKnown=false.
      if (args.adoptExisting) {
        const outInfo = await stat(outPath).catch(() => null);
        if (outInfo?.isFile() && outInfo.size > 0) {
          let frames: number | null = null;
          try {
            const { stdout } = await execFileAsync(
              "ffprobe",
              [
                "-v",
                "error",
                "-show_entries",
                "stream=nb_frames,r_frame_rate",
                "-show_entries",
                "format=duration",
                "-of",
                "json",
                outPath,
              ],
              { timeout: 20000 },
            );
            const parsed = JSON.parse(stdout) as {
              streams?: { nb_frames?: string; r_frame_rate?: string }[];
              format?: { duration?: string };
            };
            const stream = parsed.streams?.[0];
            const nb = Number(stream?.nb_frames);
            if (Number.isFinite(nb) && nb > 0) {
              frames = Math.round(nb);
            } else {
              const dur = Number(parsed.format?.duration);
              const rateParts = (stream?.r_frame_rate ?? "")
                .split("/")
                .map(Number);
              const fps =
                rateParts.length === 2 && rateParts[1]
                  ? rateParts[0]! / rateParts[1]
                  : rateParts[0];
              if (
                Number.isFinite(dur) &&
                dur > 0 &&
                typeof fps === "number" &&
                Number.isFinite(fps) &&
                fps > 0
              ) {
                frames = Math.round(dur * fps);
              }
            }
          } catch {
            // frame count stays unknown — the face gate still judges
            // the clip itself, so the adoption does not depend on it.
          }
          return {
            state: "done" as const,
            ...empty,
            path: outPath,
            frames,
            error: "",
          };
        }
      }
      // v57 dead-job detection: if the detached wrapper was killed
      // before writing its .exit record (OOM, host restart, …), no
      // .exit file will EVER appear, so this poll would report
      // "running" forever and the faceSwapVideo dedupe gate would
      // lock out every retry (verified on the real canvas
      // 2026-11-23: job 14813ed2's swap died mid-write — a truncated
      // .mp4.noaudio.mp4, no final .mp4, no .exit — while its row
      // stayed "running" with no process alive). A run is declared
      // dead ONLY when BOTH hold: (a) no host process command line
      // still carries this outName — checked with pgrep -f via
      // execFileAsync (direct spawn, no shell, so pgrep cannot match
      // itself; exit 0 = alive, 1 = none, anything else = unknown);
      // and (b) the newest mtime across this run's files is over 15
      // minutes old (a 48-frame swap takes ~6 min, so 15 min is a
      // 2.5× margin). pgrep is the decisive condition: a live
      // process is never declared dead for stale files alone, and an
      // unknown pgrep result fails closed — keep reporting "running"
      // rather than risk killing a live job's record.
      let processGone = false;
      try {
        await execFileAsync("pgrep", ["-f", args.outName], {
          timeout: 10000,
        });
        // Exit 0: a process still carries this outName — alive.
      } catch (e) {
        const code = (e as { code?: unknown }).code;
        // pgrep exit 1 = no process matched. Any other failure
        // (pgrep missing, timeout, …) leaves the state unknown.
        processGone = code === 1;
      }
      if (processGone) {
        const runFilePaths = [
          join(MEDIA_DIR, `${args.outName}-target.mp4`),
          stdoutPath,
          logPath,
          join(MEDIA_DIR, `${args.outName}.mp4.noaudio.mp4`),
          outPath,
        ];
        let latestMtimeMs = 0;
        for (const p of runFilePaths) {
          const info = await stat(p).catch(() => null);
          if (info?.isFile()) {
            latestMtimeMs = Math.max(latestMtimeMs, info.mtimeMs);
          }
        }
        const stale =
          latestMtimeMs > 0 &&
          Date.now() - latestMtimeMs > 15 * 60 * 1000;
        if (stale) {
          const outInfo = await stat(outPath).catch(() => null);
          if (outInfo?.isFile() && outInfo.size > 0) {
            // The wrapper died after the finished clip landed but
            // before writing .exit: the file itself is the
            // completion evidence. Its per-frame stats died with
            // the run (statsKnown=false via `empty`, all stats
            // null) — the post-swap face gate still judges this
            // clip, so the completion does not depend on the lost
            // numbers.
            return {
              state: "done" as const,
              ...empty,
              path: outPath,
              error: "",
            };
          }
          return {
            state: "failed" as const,
            ...empty,
            error:
              "Deep Live Cam 视频换脸进程已中断：超过15分钟没有进展，也没有正在运行的换脸进程（没有退出记录）。可以重试。",
          };
        }
      }
      return { state: "running" as const, ...empty, error: "" };
    }
    const exitCode = Number(
      (await readFile(exitPath, "utf8").catch(() => "")).trim(),
    );
    const stdoutText = await readFile(stdoutPath, "utf8").catch(() => "");
    const line =
      stdoutText.trim().split("\n").filter(Boolean).pop() ?? "";
    type SwapScriptResult = {
      ok?: unknown;
      error?: unknown;
      frames?: unknown;
      swapped?: unknown;
      skipped?: unknown;
      sim_mean?: unknown;
      sim_min?: unknown;
      sim_max?: unknown;
      source_padded?: unknown;
    };
    let parsed: SwapScriptResult | null = null;
    try {
      parsed = JSON.parse(line) as SwapScriptResult;
    } catch {
      parsed = null;
    }
    if (exitCode !== 0 || !parsed || parsed.ok !== true) {
      let detail =
        parsed && typeof parsed.error === "string" ? parsed.error : "";
      if (!detail) {
        const logText = await readFile(logPath, "utf8").catch(() => "");
        detail =
          logText.trim().split("\n").filter(Boolean).slice(-1).join(" ") ??
          "";
      }
      return {
        state: "failed" as const,
        ...empty,
        error: `Deep Live Cam 视频换脸失败：${(detail || `脚本退出码 ${Number.isFinite(exitCode) ? exitCode : "未知"}`).slice(0, 200)}`,
      };
    }
    const outInfo = await stat(outPath).catch(() => null);
    if (!outInfo?.isFile() || outInfo.size === 0) {
      return {
        state: "failed" as const,
        ...empty,
        error: "Deep Live Cam 视频换脸没有产出文件",
      };
    }
    return {
      state: "done" as const,
      path: outPath,
      statsKnown: true,
      frames: Number(parsed.frames ?? 0),
      swapped: Number(parsed.swapped ?? 0),
      skipped: Number(parsed.skipped ?? 0),
      simMean: Number(parsed.sim_mean ?? 0),
      simMin: Number(parsed.sim_min ?? 0),
      simMax: Number(parsed.sim_max ?? 0),
      sourcePadded: Boolean(parsed.source_padded),
      error: "",
    };
  },

  async extractVideoFrames(args) {
    const blobPath = await blobObjectPath(args.blobKey);
    if (!blobPath) {
      throw new Error("要抽帧的视频不存在（按 blobKey 找不到文件）");
    }
    await mkdir(MEDIA_DIR, { recursive: true });
    // Blob objects carry no extension; hand ffmpeg a .mp4 copy.
    const srcPath = join(MEDIA_DIR, `${args.outName}-src.mp4`);
    await writeFile(srcPath, await readFile(blobPath));
    try {
      let durationSec: number | null = null;
      try {
        const { stdout } = await execFileAsync(
          "ffprobe",
          [
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            srcPath,
          ],
          { timeout: 20000 },
        );
        const v = Number(stdout.trim());
        if (Number.isFinite(v) && v > 0) durationSec = v;
      } catch {
        // duration unknown — only the first frame can be sampled.
      }
      const dur = durationSec ?? 0;
      const grabs: { label: string; at: number; suffix: string }[] = [
        { label: "首帧", at: 0, suffix: "f0" },
        ...(durationSec !== null && dur > 0.6
          ? [
              { label: "段中帧", at: dur / 2, suffix: "f1" },
              {
                label: "末帧",
                at: Math.max(0, dur - 0.15),
                suffix: "f2",
              },
            ]
          : []),
      ];
      const frames: { label: string; path: string }[] = [];
      for (const g of grabs) {
        const framePath = join(MEDIA_DIR, `${args.outName}-${g.suffix}.jpg`);
        try {
          await execFileAsync(
            "ffmpeg",
            [
              "-y",
              "-v",
              "error",
              "-ss",
              String(g.at),
              "-i",
              srcPath,
              "-frames:v",
              "1",
              "-q:v",
              "3",
              framePath,
            ],
            { timeout: 30000 },
          );
          const info = await stat(framePath).catch(() => null);
          if (info?.isFile() && info.size > 0) {
            frames.push({ label: g.label, path: framePath });
          }
        } catch {
          // This grab failed — the caller judges the frames that did
          // come back and says so when there are none.
        }
      }
      return { durationSec, frames };
    } finally {
      await unlink(srcPath).catch(() => undefined);
    }
  },

  async readBlobImage(args) {
    const path = await blobObjectPath(args.blobKey);
    if (!path) throw new Error("素材图片不存在（按 blobKey 找不到文件）");
    const info = await stat(path);
    if (info.size > 64_000_000) throw new Error("素材图片文件过大");
    const bytes = await readFile(path);
    const format = sniffImageFormat(bytes);
    if (!format) throw new Error("素材不是可识别的图片（PNG/JPEG/WebP/GIF）");
    let dims = format === "png" ? pngDimensions(bytes) : null;
    if (!dims) dims = await gmIdentify(path);
    const width = dims?.width ?? 0;
    const height = dims?.height ?? 0;
    const maxDim = Math.max(width, height);
    const rawOk =
      (format === "png" || format === "jpeg") &&
      bytes.length <= args.rawMaxBytes &&
      (maxDim === 0 || maxDim <= args.rawMaxEdge);
    if (rawOk) {
      return {
        dataBase64: bytes.toString("base64"),
        mimeType: (format === "png" ? "image/png" : "image/jpeg") as
          | "image/png"
          | "image/jpeg",
        width,
        height,
        originalBytes: bytes.length,
        downscaled: false,
      };
    }
    // Oversized or not PNG/JPEG: downscale to a max-edge JPEG via gm.
    await mkdir(MEDIA_DIR, { recursive: true });
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const srcPath = join(
      MEDIA_DIR,
      `blobimg-${stamp}.${format === "jpeg" ? "jpg" : format}`,
    );
    const dstPath = join(MEDIA_DIR, `blobimg-${stamp}-small.jpg`);
    try {
      await writeFile(srcPath, bytes);
      await execFileAsync(
        "gm",
        [
          "convert",
          srcPath,
          "-resize",
          `${args.maxEdge}x${args.maxEdge}`,
          "-quality",
          "85",
          dstPath,
        ],
        { timeout: 30000 },
      );
      const small = await readFile(dstPath);
      const smallDims = await gmIdentify(dstPath);
      return {
        dataBase64: small.toString("base64"),
        mimeType: "image/jpeg" as const,
        width: smallDims?.width ?? 0,
        height: smallDims?.height ?? 0,
        originalBytes: bytes.length,
        downscaled: true,
      };
    } catch {
      if (format === "png" || format === "jpeg") {
        // gm unavailable: pass the original bytes through rather than fail.
        return {
          dataBase64: bytes.toString("base64"),
          mimeType: (format === "png" ? "image/png" : "image/jpeg") as
            | "image/png"
            | "image/jpeg",
          width,
          height,
          originalBytes: bytes.length,
          downscaled: false,
        };
      }
      throw new Error("图片过大或格式不受支持，且本机降采样不可用");
    } finally {
      await unlink(srcPath).catch(() => undefined);
      await unlink(dstPath).catch(() => undefined);
    }
  },

  async writeGalleryManifestChunk(args) {
    const dir = galleryJobDir(args.jobId);
    await mkdir(dir, { recursive: true });
    await writeFile(
      join(dir, `manifest-${args.chunkIndex}.json`),
      JSON.stringify(args.entries),
    );
    return { ok: true as const, count: args.entries.length };
  },

  async startGalleryDownload(args) {
    const dir = galleryJobDir(args.jobId);
    const entries: { id: string; url: string; file: string }[] = [];
    for (let i = 0; i < args.totalChunks; i++) {
      const chunkPath = join(dir, `manifest-${i}.json`);
      const raw = await readFile(chunkPath, "utf8").catch(() => "");
      if (!raw) {
        throw new Error(`图库下载清单不完整（缺第 ${i + 1} 块），已停止启动`);
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error("图库下载清单格式不对，已停止启动");
      }
      for (const e of parsed) {
        const item = e as { id?: unknown; url?: unknown; file?: unknown };
        if (
          typeof item.id === "string" &&
          typeof item.url === "string" &&
          typeof item.file === "string" &&
          /^[A-Za-z0-9._-]{1,200}\.(png|jpe?g)$/.test(item.file)
        ) {
          entries.push({ id: item.id, url: item.url, file: item.file });
        }
      }
      await unlink(chunkPath).catch(() => undefined);
    }
    if (entries.length === 0) {
      throw new Error("图库下载清单是空的，已停止启动");
    }
    await writeFile(join(dir, "manifest.json"), JSON.stringify({ entries }));
    const scriptPath = join(dir, "download.cjs");
    await writeFile(scriptPath, GALLERY_DOWNLOAD_SCRIPT);
    const logPath = join(dir, "download.log");
    const exitPath = join(dir, "download.exit");
    for (const p of [
      join(dir, "results.jsonl"),
      join(dir, "failures.jsonl"),
      join(dir, "progress.json"),
      join(dir, "download.pid"),
      logPath,
      exitPath,
    ]) {
      await unlink(p).catch(() => undefined);
    }
    // Takeover adoption (v72): hardlink the superseded run's staged
    // originals into this run's staging folder (same filesystem, so
    // a link costs nothing; copy as fallback). The script's
    // already-staged path then reports them done instantly, and the
    // action-side ingest validates each file's signature again
    // before it becomes a blob, so a corrupt adoptee still fails
    // honestly and is re-queued next round.
    if (args.adoptFromJobId && args.adoptFromJobId !== args.jobId) {
      const adoptFilesDir = join(
        galleryJobDir(args.adoptFromJobId),
        "files",
      );
      const filesDir = join(dir, "files");
      await mkdir(filesDir, { recursive: true });
      for (const entry of entries) {
        const src = join(adoptFilesDir, entry.file);
        const dst = join(filesDir, entry.file);
        try {
          const info = await stat(src);
          if (!info.isFile() || info.size === 0) continue;
          await link(src, dst).catch(async () => {
            await copyFile(src, dst);
          });
        } catch {
          // Not staged by the previous run — the downloader fetches it.
        }
      }
    }
    // Detached launch (same pattern as startFaceSwapVideo): the bash
    // wrapper records stderr and the exit code; the download runs for
    // many minutes, far beyond this handler's lifetime.
    const shq = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;
    const cmd = [
      `node ${shq(scriptPath)}`,
      `> ${shq(logPath)} 2>&1`,
      `; echo $? > ${shq(exitPath)}`,
    ].join(" ");
    const child = spawn("bash", ["-c", cmd], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    return { started: true as const, total: entries.length };
  },

  async stopGalleryDownload(args) {
    const needle = `gallery-dl-${args.jobId}/download.cjs`;
    let stoppedPid = 0;
    try {
      for (const name of readdirSync("/proc")) {
        if (!/^\d+$/.test(name)) continue;
        const pid = Number(name);
        if (pid === process.pid) continue;
        const cmdline = await readFile(
          join("/proc", name, "cmdline"),
          "utf8",
        ).catch(() => "");
        if (!cmdline.includes(needle)) continue;
        try {
          process.kill(pid, "SIGTERM");
          stoppedPid = pid;
        } catch {
          // Already gone.
        }
      }
    } catch {
      // /proc unavailable — nothing to stop.
    }
    return { stopped: stoppedPid > 0, pid: stoppedPid };
  },

  async galleryDownloadStatus(args) {
    const dir = galleryJobDir(args.jobId);
    const empty = {
      downloaded: 0,
      failed: 0,
      total: 0,
      newIds: [] as string[],
      nextOffset: args.offset,
      hasMore: false,
      lastProgressAt: null as string | null,
    };
    const manifestInfo = await stat(join(dir, "manifest.json")).catch(
      () => null,
    );
    if (!manifestInfo?.isFile()) {
      return { state: "unknown" as const, ...empty };
    }
    let lastMs = 0;
    let downloaded = 0;
    let failed = 0;
    let total = 0;
    const progressRaw = await readFile(join(dir, "progress.json"), "utf8").catch(
      () => "",
    );
    if (progressRaw) {
      try {
        const p = JSON.parse(progressRaw) as {
          downloaded?: unknown;
          failed?: unknown;
          total?: unknown;
        };
        if (typeof p.downloaded === "number") downloaded = p.downloaded;
        if (typeof p.failed === "number") failed = p.failed;
        if (typeof p.total === "number") total = p.total;
      } catch {
        // partial write — counters stay at the last good values
      }
      const info = await stat(join(dir, "progress.json")).catch(() => null);
      if (info) lastMs = Math.max(lastMs, info.mtimeMs);
    }
    const resultsRaw = await readFile(join(dir, "results.jsonl"), "utf8").catch(
      () => "",
    );
    const lines = resultsRaw
      ? resultsRaw.split("\n").filter((l) => l.trim().length > 0)
      : [];
    if (lines.length > 0) {
      const info = await stat(join(dir, "results.jsonl")).catch(() => null);
      if (info) lastMs = Math.max(lastMs, info.mtimeMs);
    }
    const CAP = 2000;
    const slice = lines.slice(args.offset, args.offset + CAP);
    const nextOffset = args.offset + slice.length;
    const exitRaw = await readFile(join(dir, "download.exit"), "utf8").catch(
      () => "",
    );
    let state: "running" | "done" | "failed" | "unknown" = "running";
    if (exitRaw.trim() !== "") {
      state = exitRaw.trim() === "0" ? "done" : "failed";
    }
    return {
      state,
      downloaded,
      failed,
      total,
      newIds: slice,
      nextOffset,
      hasMore: nextOffset < lines.length,
      lastProgressAt: lastMs > 0 ? new Date(lastMs).toISOString() : null,
    };
  },

  async readMaleFacePortrait(args) {
    const names = readdirSync(HAIRSTYLE_FRONT_DIR)
      .filter((n) => n.toLowerCase().endsWith(".jpg"))
      .sort();
    if (names.length !== 784) {
      throw new Error(
        `发型库正面肖像数量异常（${names.length} 张，应为 784 张），已停止导入以免错位`,
      );
    }
    const name = names[args.index];
    if (!name) throw new Error("发型库肖像序号超出范围");
    const bytes = await readFile(join(HAIRSTYLE_FRONT_DIR, name));
    if (sniffImageFormat(bytes) !== "jpeg") {
      throw new Error("发型库肖像不是有效的 JPG 图片，已停止导入");
    }
    return {
      dataBase64: bytes.toString("base64"),
      bytes: bytes.length,
      totalFiles: names.length,
    };
  },
});

export function contentTypeForPath(path: string): string {
  return CONTENT_TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
}
