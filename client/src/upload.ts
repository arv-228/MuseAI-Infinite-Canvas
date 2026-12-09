// Asset upload with a chunked path for large files.
//
// A single action request cannot carry multi-megabyte payloads
// reliably (the transport drops them, and the failure surfaces only as
// an unconfirmable result) — that is what silently killed scored-video
// and extracted-audio uploads. Files up to ~900 KB keep the single-shot
// uploadAsset path; anything larger is sliced into ~512 KB chunks that
// are parked server-side one call at a time and assembled by
// finishChunkedUpload into exactly the asset uploadAsset would have
// stored.

import { bytesToBase64 } from "@hatch/space-sdk/client";
import { api } from "./api";

const SINGLE_SHOT_LIMIT = 900 * 1024;
const CHUNK_BYTES = 512 * 1024;

export type UploadKind = "image" | "video" | "audio";

export async function uploadBlobAsAsset(
  blob: Blob,
  projectId: string | null,
  kind: UploadKind,
  prompt: string,
): Promise<{ assetId: string; blobKey: string; url: string }> {
  const mimeType = blob.type || "application/octet-stream";
  if (blob.size <= SINGLE_SHOT_LIMIT) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return api.uploadAsset({
      projectId,
      kind,
      dataBase64: bytesToBase64(bytes),
      mimeType,
      prompt,
    });
  }
  const ext =
    mimeType
      .split("/")[1]
      ?.replace(/[^a-z0-9]/gi, "")
      .toLowerCase() || "bin";
  const chunkPaths: string[] = [];
  for (let off = 0; off < blob.size; off += CHUNK_BYTES) {
    const part = blob.slice(off, Math.min(blob.size, off + CHUNK_BYTES));
    const bytes = new Uint8Array(await part.arrayBuffer());
    const { path } = await api.storeUploadChunk({
      dataBase64: bytesToBase64(bytes),
      ext,
    });
    chunkPaths.push(path);
  }
  return api.finishChunkedUpload({
    projectId,
    kind,
    mimeType,
    prompt,
    chunkPaths,
  });
}
