# Infinite Canvas · 无限画布

An infinite-canvas AI creation workbench: multi-project canvases with draggable nodes,
connections, minimap and undo/redo, plus AI image generation, reference-image editing,
text Q&A and video generation — with Muse itself as the backend AI (no API key / Base URL
configuration anywhere).

Modeled on the open-source [basketikun/infinite-canvas](https://github.com/basketikun/infinite-canvas)
feature set, re-implemented natively for the Muse space runtime (server actions +
per-space database + blob storage) instead of porting that repo's code.

## What is in this repo

- `client/` — canvas UI (React + TypeScript): node graph, gallery panel, director tools,
  segmented generation, Ken Burns pans, face checks.
- `server/` — server actions: generation jobs, gallery sync, template library, skills,
  interactive stories, face swap, video assembly.
- `drizzle/` — database migrations (schema only, no data).
- `data/gallery-indexes/` — the six reference-gallery index snapshots (8,131 entries:
  costume 1,407, costume-anime 1,320, portrait 1,499, pose 1,439, depth 1,439,
  anime 1,027) plus the AI Male Hairstyle Library catalog in
  `server/src/male-face-catalog.ts` (784 entries). The gallery panel syncs these
  indexes from upstream at runtime.
- `DATA-PLAN.md` — data sources, contracts and test evidence for the build.
- `space.json`, `package.json`, `bunfig.toml` — space runtime configuration.

## What is NOT in this repo

No canvas project data and no usage history is included. The database (`app.db`),
blob storage (`blobs/`, `.generated-media/`) and build output are excluded — no user
canvases, no generated media, no generation jobs, no chats, no imported images, no
credentials. The code's inline examples and comments use a generic demo character;
no real character, job or upload from actual use is referenced.

Reference-gallery IMAGES (about 7.3 GB) are not stored in this repo: GitHub cannot
host that volume in a repository. Every image is a public file at its upstream source
and the canvas downloads it on first use through its built-in sync
(`refreshGallery` / `startGalleryLocalize`): the ai-costume-gallery-zh originals from
their CDN, and the 784 hairstyle-library portraits from
https://arv-228.github.io/AI-Male-Hairstyle-library/ (already on GitHub Pages).

## Running it

This is a Muse space (`space.json`). It runs on the Muse space runtime (Bun + TypeScript),
not as a standalone server. Import the directory as a space; the runtime installs
dependencies, applies the `drizzle/` migrations and serves `client/` + `server/`.

## License

Code is provided as-is for reference and reuse. Upstream gallery indexes and images keep
their own terms — see the attribution and links in the gallery panel footer.
