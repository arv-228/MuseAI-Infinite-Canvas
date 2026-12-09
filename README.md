# Infinite Canvas · 无限画布

[中文](#中文) | [English](#english)

一个无限画布 AI 创作工作台：多项目画布、自由拖放的节点、AI 出图、AI 视频与漫剧制作——后端 AI 就是 Muse 本身，不用配 API Key，也不用配 Base URL。

An infinite-canvas AI creation workbench: multi-project canvases, draggable nodes, AI image and video generation, and comic-drama production — with Muse itself as the backend AI (no API key / Base URL configuration anywhere).

---

## 中文

### 这是什么

无限画布是一个放在 Muse 空间里运行的创作工作台。你可以在一张无限大的画布上放图片、视频、文本、音频节点，把它们连起来，用 AI 生成图片和视频，做一整集 AI 漫剧。所有生成都走 Muse，不接第三方模型网关。

它参考了开源项目 [basketikun/infinite-canvas](https://github.com/basketikun/infinite-canvas) 的功能形态，但在 Muse 空间运行时上原生重写（服务端动作 + 每空间数据库 + blob 存储），没有直接搬运那个仓库的代码。

### 功能

#### 画布与节点

- **无限画布**：多项目并存，画布可平移缩放，带小地图、撤销/重做。
- **节点自由拖放**：图片、视频、文本、音频等节点都能拖进画布、连线组合。
- **节点任务并行**：每个节点的生成任务可以同时跑，不用一个个等。

#### AI 出图

- **文生图**：写提示词直接出图。
- **参考图直传生图**：参考图直接传给模型，不经过文字转述，避免转述丢细节、漂颜色；支持多参考图直传。
- **重新生成**：任意图片节点一点就按原设定重出。
- **角色卡**：身份库里的每个角色可以一键生成角色卡（多格视觉卡），生成后能设为参考图。
- **脸/妆容严验 + 自动精修**：出图后自动验脸验妆，不像就精修重出，放行线按 99 相似目标收紧。

#### AI 视频与漫剧

- **文生视频、图生视频**：提示词或首帧图直接生成视频。
- **分段生成**：长视频按节拍自动拆段，每段先出关键帧并验脸，脸不过（低于 78 分）重生关键帧，最多 3 次，3 次不过停住该段、绝不把坏关键帧喂给视频；每段视频生成后抽帧核对，脸漂移的段单独重生成。
- **对话用推镜，动作戏用分段**：对话镜头用 Ken Burns 推镜做，动作戏走分段生成，两条路各有锁。
- **五重锁**：脸锁、妆容锁、服装颜色锁、面部特征锁、光线锁，写进每段视频的提示词里，防脸漂、防变色、防变妆。
- **首帧锚点**：关键帧作图生视频的锚点，锁定第一帧的脸和妆。
- **502 降级重试**：上游报错时自动降级（只传脸部参考 + 整卡、最短锁脸指令）再试一次，而不是拿同一份重载荷反复撞墙。

#### 导演工具

- **导演手册**：从故事到分集制作文档的完整链路——企划案 → 资产库 → 分集剧本 → 分集导演手册 → 发布包。
- **资产卡**：人物、道具、场景、特效四种资产卡，每张卡带不变锚点，生成时照着锚点走。
- **分集导演手册格式**：每镜分 A 段（分镜图提示词）和 B 段（分时段视频提示词）。
- **连续性检查**：每集结尾自动跑一遍连续性检查清单，防穿帮。
- **打戏引擎**：写实克制档 + 打斗规则，段缝 D 锁、站位轴线锁、投喂前机检，镜头和人物相对位置跑偏会被拦住。
- **安全转译词典**：血腥、断肢类描写改写成合规提示词，改写本身合规，以下游安全检查为最终裁决，不承诺通过。
- **21 个题材模板库**：漫剧全流程提示词模板，按题材取用。

#### 角色与参考图库

- **身份库**：角色以角色卡为人物模板，生成时自动读身份库补一致性。
- **参考图库（7 组，8,131 项）**：服装·写实 1,407、服装·动画 1,320、脸型 1,499、姿势线稿 1,439、深度图 1,439、二次元 1,027、男性脸型 784。图库图片可直接拖进生成当参考图。
- **男性脸型 784 张**：来自 AI 男士发型库（[arv-228.github.io/AI-Male-Hairstyle-library](https://arv-228.github.io/AI-Male-Hairstyle-library/)），正面肖像，可作发型与脸型参考。
- **图库本地同步**：图库第一次使用时自动从上游下载存入画布，之后离线可用。

#### 四个媒体插件

- **视频配乐**：给视频加配乐。
- **音频提取**：纯浏览器解码，把视频的音轨抽出来成为一个独立的音频节点。
- **逆推提示词（四档）**：简洁中文、完整中文、英文详细、视频逐秒帧表时间轴。
- **视频抽帧**：自选首尾区间 + 自动抽帧表，每格不超过 1 秒。

#### 互动剧

- **互动剧 + 3D 预演**：剧集故事板、工作流与 Skills、身份标签，带 3D 预演与互动剧播放。

#### Muse 底座

- **推理、文生图、图生视频、参考图编辑全走 Muse**：不用配任何模型 Key 或网关地址。
- **文本问答**：画布里直接问 Muse。

### 仓库里有什么

- `client/` — 画布界面（React + TypeScript）：节点图、图库面板、导演工具、分段生成、推镜、验脸。
- `server/` — 服务端动作：生成任务、图库同步、模板库、技能、互动剧、换脸、视频组装。
- `drizzle/` — 数据库迁移（只有结构，没有数据）。
- `data/gallery-indexes/` — 六个参考图库的索引快照（8,131 条：服装 1,407、服装·动画 1,320、脸型 1,499、姿势 1,439、深度 1,439、二次元 1,027），男性脸型目录在 `server/src/male-face-catalog.ts`（784 条）。图库面板运行时从上游同步这些索引。
- `DATA-PLAN.md` — 数据来源、接口约定与历次构建的测试证据。
- `space.json`、`package.json`、`bunfig.toml` — 空间运行配置。

### 仓库里没有什么

不含任何画布项目数据与使用历史。数据库（`app.db`）、blob 存储（`blobs/`、`.generated-media/`）与构建产物都已排除——没有用户画布、没有生成媒体、没有生成任务、没有聊天、没有导入图片、没有凭据。代码里的示例与注释用的是通用演示角色，没有引用真实使用中的角色、任务或上传文件。

参考图库的图片本身（约 7.3 GB）不在仓库里：GitHub 放不下这个体量。每张图片都是上游的公开文件，画布第一次使用时通过内置同步（`refreshGallery` / `startGalleryLocalize`）下载：ai-costume-gallery-zh 的原图来自其 CDN，784 张发型库肖像来自 https://arv-228.github.io/AI-Male-Hairstyle-library/（已在 GitHub Pages 上）。

### 运行方式

这是一个 Muse 空间（`space.json`）。它运行在 Muse 空间运行时上（Bun + TypeScript），不是独立服务器。把目录作为空间导入即可，运行时会自动装依赖、应用 `drizzle/` 迁移、提供 `client/` + `server/`。

### 许可

代码按原样提供，供参考与复用。上游图库索引与图片保留各自的条款，见图库面板页脚的署名与链接。

---

## English

### What it is

Infinite Canvas is a creation workbench that runs as a Muse space. On one infinite canvas you can place image, video, text and audio nodes, connect them, generate images and videos with AI, and produce a whole episode of AI comic drama. All generation runs through Muse — no third-party model gateway.

It is modeled on the open-source [basketikun/infinite-canvas](https://github.com/basketikun/infinite-canvas) feature set, re-implemented natively for the Muse space runtime (server actions + per-space database + blob storage) instead of porting that repo's code.

### Features

#### Canvas and nodes

- **Infinite canvas**: multiple projects, pan and zoom, minimap, undo/redo.
- **Free-form nodes**: image, video, text, audio and other nodes can be dragged onto the canvas and wired together.
- **Parallel node jobs**: each node's generation job runs concurrently instead of queuing one by one.

#### AI image generation

- **Text-to-image**: generate from a prompt.
- **Direct reference-image generation**: reference images are passed to the model as-is, not paraphrased into text first, so no detail is lost and colors do not drift; multi-reference upload is supported.
- **Regenerate**: re-run any image node with one click.
- **Character cards**: every identity in the identity library can generate a character card (multi-cell visual card) with one click, and the card can be set as a reference image.
- **Face / makeup verification + auto-refinement**: generated images are checked for face and makeup likeness and refined automatically, with the pass bar tightened toward a 99-similarity target.

#### AI video and comic drama

- **Text-to-video and image-to-video**: generate video from a prompt or a first-frame image.
- **Segmented generation**: long videos are split automatically by story beats; each segment first generates a keyframe and verifies the face (below 78 it regenerates, up to 3 times, then stops the segment rather than feeding a bad keyframe to video); after each segment renders, frames are sampled and checked, and segments with face drift are regenerated alone.
- **Ken Burns for dialogue, segments for action**: dialogue shots use Ken Burns pans, action scenes use segmented generation, each with its own locks.
- **Five locks**: face lock, makeup lock, costume-color lock, facial-feature lock and lighting lock, written into every segment's prompt to stop face drift, color shifts and makeup changes.
- **First-frame anchor**: the keyframe anchors image-to-video, locking the first frame's face and makeup.
- **502 degraded retry**: on an upstream error the job automatically retries degraded (face reference + full card only, shortest face-lock instruction) instead of hammering with the same heavy payload.

#### Director tools

- **Director manual**: the full chain from story to per-episode production docs — pitch → asset library → episode script → episode director manual → release package.
- **Asset cards**: character, prop, scene and effect cards, each with invariant anchors that generation follows.
- **Director-manual format**: each shot has part A (storyboard-image prompt) and part B (time-sliced video prompts).
- **Continuity checks**: an automatic continuity checklist runs at the end of each episode to catch breaks.
- **Fight engine**: a restrained realistic grade plus combat rules, segment-joint D lock, position/axis lock and a pre-feed machine check; shots where camera and character positions do not move are blocked.
- **Safety-translation dictionary**: bloody / dismembered wording is rewritten into compliant prompts; the rewrite itself is compliant and the downstream safety check is the final judge — no promise it passes.
- **21-genre template library**: full-process prompt templates for AI comic drama, by genre.

#### Identities and reference galleries

- **Identity library**: characters use their character card as the person template, and generation reads the library automatically to keep consistency.
- **Reference galleries (7 groups, 8,131 items)**: costume-realistic 1,407, costume-anime 1,320, portrait 1,499, pose lineart 1,439, depth maps 1,439, anime 1,027, male face 784. Gallery images can be dragged straight into generation as references.
- **Male face, 784 portraits**: from the AI Male Hairstyle Library ([arv-228.github.io/AI-Male-Hairstyle-library](https://arv-228.github.io/AI-Male-Hairstyle-library/)), front-facing portraits usable as hairstyle and face references.
- **Gallery local sync**: galleries download from upstream and are stored in the canvas on first use, then work offline.

#### Four media plugins

- **Video music**: add a music track to a video.
- **Audio extraction**: pure browser decoding — pulls a video's audio track out as a standalone audio node.
- **Reverse prompt (4 tiers)**: concise Chinese, complete Chinese, detailed English, and a per-second frame-table timeline for video.
- **Frame extraction**: user-selectable head/tail segment plus an auto-computed frame table, each cell no more than 1 second.

#### Interactive drama

- **Interactive drama + 3D preview**: episode storyboards, workflows with Skills, identity tags, with 3D preview and interactive-drama playback.

#### Muse as the backend

- **Inference, text-to-image, text-to-video and reference-image editing all run through Muse**: no model keys or gateway addresses to configure.
- **Text Q&A**: ask Muse directly from the canvas.

### What is in this repo

- `client/` — canvas UI (React + TypeScript): node graph, gallery panel, director tools, segmented generation, Ken Burns pans, face checks.
- `server/` — server actions: generation jobs, gallery sync, template library, skills, interactive stories, face swap, video assembly.
- `drizzle/` — database migrations (schema only, no data).
- `data/gallery-indexes/` — the six reference-gallery index snapshots (8,131 entries: costume 1,407, costume-anime 1,320, portrait 1,499, pose 1,439, depth 1,439, anime 1,027) plus the AI Male Hairstyle Library catalog in `server/src/male-face-catalog.ts` (784 entries). The gallery panel syncs these indexes from upstream at runtime.
- `DATA-PLAN.md` — data sources, contracts and test evidence for the build.
- `space.json`, `package.json`, `bunfig.toml` — space runtime configuration.

### What is NOT in this repo

No canvas project data and no usage history is included. The database (`app.db`), blob storage (`blobs/`, `.generated-media/`) and build output are excluded — no user canvases, no generated media, no generation jobs, no chats, no imported images, no credentials. The code's inline examples and comments use a generic demo character; no real character, job or upload from actual use is referenced.

Reference-gallery IMAGES (about 7.3 GB) are not stored in this repo: GitHub cannot host that volume in a repository. Every image is a public file at its upstream source and the canvas downloads it on first use through its built-in sync (`refreshGallery` / `startGalleryLocalize`): the ai-costume-gallery-zh originals from their CDN, and the 784 hairstyle-library portraits from https://arv-228.github.io/AI-Male-Hairstyle-library/ (already on GitHub Pages).

### Running it

This is a Muse space (`space.json`). It runs on the Muse space runtime (Bun + TypeScript), not as a standalone server. Import the directory as a space; the runtime installs dependencies, applies the `drizzle/` migrations and serves `client/` + `server/`.

### License

Code is provided as-is for reference and reuse. Upstream gallery indexes and images keep their own terms — see the attribution and links in the gallery panel footer.
