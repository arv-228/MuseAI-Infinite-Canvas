CREATE TABLE face_swap_jobs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  node_id TEXT,
  target_video_blob_key TEXT NOT NULL,
  source_blob_key TEXT NOT NULL,
  source_how TEXT NOT NULL DEFAULT '',
  out_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  result_blob_key TEXT,
  stats_json TEXT NOT NULL DEFAULT '',
  verdict_json TEXT NOT NULL DEFAULT '',
  adopted INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
