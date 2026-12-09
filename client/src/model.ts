// Shared client model for the infinite canvas: graph types, the built-in
// prompt-template library, and media helpers.

export type NodeType =
  | "text"
  | "image"
  | "video"
  | "audio"
  | "plugin"
  | "manual";

/** 四个媒体插件的种类：每个插件都是一个可以放上画布、拖动、连线的
 *  插件节点（type="plugin"），和提示词 / 图片 / 视频节点平级。 */
export type PluginKind = "frame" | "audio" | "reverse" | "music";

export interface PluginMeta {
  label: string;
  shortLabel: string;
  color: string;
  description: string;
  /** 这个插件处理哪种媒体节点。 */
  needs: "video" | "image" | "any";
}

export const PLUGIN_META: Record<PluginKind, PluginMeta> = {
  frame: {
    label: "插件 · 视频抽帧",
    shortLabel: "视频抽帧",
    color: "#7fb069",
    description:
      "取视频任意区间的首帧、尾帧各成一张图片，或生成抽帧表（按时长自动分格、每格不超过 1 秒）。浏览器本地抽帧，不走模型。",
    needs: "video",
  },
  audio: {
    label: "插件 · 音频提取",
    shortLabel: "音频提取",
    color: "#c08552",
    description:
      "把视频的音轨单独抽出来，变成一个可以播放、下载、拿去配乐的音频节点。纯浏览器解码，不走模型。",
    needs: "video",
  },
  reverse: {
    label: "插件 · 逆推提示词",
    shortLabel: "逆推提示词",
    color: "#e8a33d",
    description:
      "图片三档：简洁中文 / 完整中文 / 英文详细；视频第四档：抽帧表逆推——按秒切分的时间轴，每秒发生了什么、镜头怎么动、光线怎么变，一条一条列出来。",
    needs: "any",
  },
  music: {
    label: "插件 · 视频配乐",
    shortLabel: "视频配乐",
    color: "#6fa08e",
    description:
      "给视频配上音乐：选一段音频合成一条带配乐的新视频，可调音乐与原声音量，浏览器本地合成，原视频不动。",
    needs: "video",
  },
};

export const PLUGIN_KINDS = Object.keys(PLUGIN_META) as PluginKind[];
/** 逆推提示词的三个图片档位（第四档「抽帧表逆推」是视频时间轴，走
 *  reverseVideoTimeline）。 */
export type ReverseTier = "concise" | "full" | "english";

export const REVERSE_TIER_LABELS: Record<ReverseTier, string> = {
  concise: "简洁",
  full: "完整",
  english: "英文",
};
export type Aspect = "square" | "landscape" | "portrait";
export type NodeStatus = "idle" | "busy" | "queued" | "error";
/** 配音语言（视频节点）。 */
export type VoiceLang = "mandarin" | "cantonese" | "english";
/** 声音模式：配音 / 静音 / 仅字幕（不配音，台词烧成字幕）。 */
export type VoiceMode = "voice" | "mute" | "subtitle";

/** A rectangle picked on a reference image, as fractions (0..1) of the
 *  image's own width/height. For multi-panel character cards this is the
 *  featured-portrait cell: the server crops exactly these pixels out of
 *  the card and uses the crop as the video's first frame. */
export interface PortraitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const VOICE_LANG_LABELS: Record<VoiceLang, string> = {
  mandarin: "普通话",
  cantonese: "粤语",
  english: "英语",
};

export interface CanvasNode {
  id: string;
  type: NodeType;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  /** Text-node content; for image/video nodes this is the node's own prompt. */
  text: string;
  aspect: Aspect;
  blobKey: string | null;
  url: string | null;
  mediaKind: "image" | "video" | "audio" | null;
  status: NodeStatus;
  jobId: string | null;
  statusNote: string | null;
  /** Video nodes only: the exact line the character should speak. */
  dialogue: string;
  voiceLang: VoiceLang;
  voiceMode: VoiceMode;
  /** Video nodes only: the portrait cell the user picked on the wired
   *  reference card (fractions of the reference image). Null = let the
   *  server locate the featured portrait automatically. */
  portraitBox: PortraitBox | null;
  /** Video nodes only: the character template this node must carry,
   *  named explicitly (identity id in the template library, and/or a
   *  card blobKey that was never registered). Segment video nodes get
   *  these from the segmented flow: their wired reference is the
   *  segment KEYFRAME, not the card, and their prompt may not contain
   *  the character's name — without the explicit name the server
   *  cannot match the card template and the segment ships with only
   *  the keyframe + face lock (colours drift to bright classics, the
   *  face drifts). Carrying the fields on the node is also what makes
   *  a single failed segment re-runnable on its own with the full
   *  lock set. Null on ordinary nodes (matching stays automatic). */
  templateIdentityId: string | null;
  templateBlobKey: string | null;
  /** Video nodes only: hard target length (seconds) for THIS clip,
   *  passed to the server as durationSec and enforced there by
   *  trimming at completion. Segment video nodes carry their segment
   *  length here so a solo re-run keeps the same 2–3s length. Null =
   *  no target (ordinary single videos). */
  clipDurationSec: number | null;
  /** Video nodes only: 分段生成开关。打开后点「生成视频」不再一次生成
   *  一条长视频（单条长视频从第 2 帧起逐帧重画、脸和妆一路漂），而是
   *  按 segmentSec 一段一段拆开：每段先用角色卡直传出一张关键帧静图，
   *  再从这张关键帧生成该段短片，各段按顺序连成一串铺在画布上。
   *  提示词同样分段（v41）：用户只写一段总提示词，开跑前服务端
   *  splitSegmentBeats 按叙事节拍拆成每段自己的提示词（制片厂节拍
   *  时间轴 / 短片流水线 mega prompt 同一套逻辑），每段只演自己
   *  那一拍，不再把总提示词原样传给每一段。 */
  segmented: boolean;
  /** Video nodes only: 每段时长（秒），只有 2 / 2.5 / 3 三档
   *  可选（SEGMENT_SEC_OPTIONS），默认 3。 */
  segmentSec: number;
  /** Video nodes only: 分段段数（2–6），默认 4（4 段 × 3 秒 ≈ 一条
   *  10 秒出头的片子）。 */
  segmentCount: number;
  /** Video nodes only: 打戏开关（manju-laoli-skill 打戏引擎）。开后
   *  分段拆拍按打戏规则写（11 环动力链 / 起-爆-顿-收 / 摄影机行为锁 /
   *  防守三态 / 无静止表演），每段生成前先跑投喂前机检，不过的段
   *  停住并在节点写明原因。默认关，关时分段流程与之前完全一致。 */
  combatEnabled: boolean;
  /** Video nodes only: 动作强度档 R1 写实克制（默认）/ R2 / R3。 */
  combatIntensity: CombatIntensity;
  /** Video nodes only: 段缝接法 D 锁（段与段之间怎么接），默认
   *  lastframe 末帧定格承接（现有行为）。 */
  seamMode: SeamMode;
  /** Video nodes only: the written frame-check verification report
   *  (from muse-video-prompt-skill's auto frame-check) — after a video
   *  lands, frames are sampled in the browser and checked against the
   *  prompt server-side; the report (what the prompt got into the
   *  picture, what drifted) is stored here ON the node and rendered
   *  under it. Null = not checked yet. */
  verifyReport: string | null;
  /** Plugin nodes only (type="plugin"): which of the four media plugins
   *  this node is. Null on every other node type. */
  pluginKind: PluginKind | null;
  /** Plugin nodes only: the media node the user picked inside the node
   *  as its target. Null = use the wired-in node, else the first
   *  suitable media node on the canvas. */
  pluginTargetId: string | null;
  /** Audio nodes only: the video node picked inside this node as the
   *  source for its own 「提取音频」 button (the extracted track fills
   *  this node). Null = use the wired-in video node, else the first
   *  video node on the canvas. */
  audioSourceId: string | null;
  /** Manual nodes only (type="manual"): the episode's 导演手册 as JSON
   *  (an EpisodeManual — see parseManual). Empty string = no manual
   *  generated or written yet. The full editor is the 导演手册 panel;
   *  the node itself renders a summary. */
  manualJson: string;
}

export interface CanvasEdge {
  id: string;
  from: string;
  to: string;
}

export interface Viewport {
  x: number;
  y: number;
  k: number;
}

export interface Graph {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  viewport: Viewport;
}

export const EMPTY_GRAPH: Graph = {
  nodes: [],
  edges: [],
  viewport: { x: 0, y: 0, k: 1 },
};

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** 分段生成每段秒数的三档选项（2 / 2.5 / 3 秒）：视频节点下拉、
 *  parseGraph 归一化、分段编排开跑与服务端 splitSegmentBeats 的
 *  请求校验共用同一组值——任何一处放行档外秒数（或把 2.5 当整数
 *  拒掉），整条链路就会对不上。 */
export const SEGMENT_SEC_OPTIONS: readonly number[] = [2, 2.5, 3];

/** 把任意数值归到最近的一档每段秒数：旧图 / 手改图 / 导入图里的
 *  档外值就近落档（不原样放行、也不丢弃），非数值回默认 3。 */
export function snapSegmentSec(v: unknown): number {
  if (typeof v !== "number" || Number.isNaN(v)) return 3;
  let best = 3;
  for (const opt of SEGMENT_SEC_OPTIONS) {
    if (Math.abs(opt - v) < Math.abs(best - v)) best = opt;
  }
  return best;
}

export function makeNode(
  type: NodeType,
  x: number,
  y: number,
  text = "",
  pluginKind: PluginKind | null = null,
): CanvasNode {
  const kind: PluginKind | null =
    type === "plugin" ? (pluginKind ?? "frame") : null;
  const base: CanvasNode = {
    id: uid(),
    type,
    x,
    y,
    w: type === "manual" ? 340 : 300,
    h:
      type === "text"
        ? 240
        : type === "video"
          ? 560
          : type === "audio"
            ? 360
            : type === "manual"
              ? 460
              : type === "plugin"
                ? kind === "frame" || kind === "reverse"
                  ? 360
                  : 300
                : 380,
    title:
      type === "text"
        ? "提示词"
        : type === "image"
          ? "图片"
          : type === "audio"
            ? "音频"
            : type === "manual"
              ? "导演手册"
              : type === "plugin" && kind
                ? PLUGIN_META[kind].label
                : "视频",
    text,
    aspect: "square",
    blobKey: null,
    url: null,
    mediaKind: null,
    status: "idle",
    jobId: null,
    statusNote: null,
    dialogue: "",
    voiceLang: "mandarin",
    voiceMode: "voice",
    portraitBox: null,
    templateIdentityId: null,
    templateBlobKey: null,
    clipDurationSec: null,
    segmented: false,
    segmentSec: 3,
    segmentCount: 4,
    combatEnabled: false,
    combatIntensity: "R1",
    seamMode: "lastframe",
    pluginKind: kind,
    pluginTargetId: null,
    audioSourceId: null,
    verifyReport: null,
    manualJson: "",
  };
  return base;
}

export function parseGraph(json: string): Graph {
  try {
    const raw = JSON.parse(json) as Partial<Graph>;
    const nodes = Array.isArray(raw.nodes)
      ? raw.nodes.map((n) => {
          const merged: CanvasNode = {
            ...makeNode(
              (n as CanvasNode).type ?? "text",
              (n as CanvasNode).x ?? 0,
              (n as CanvasNode).y ?? 0,
            ),
            ...(n as CanvasNode),
          };
          // Audio nodes gained an in-node 「提取音频」 section whose
          // button is always rendered (plus a hint line when the canvas
          // has no video yet); graphs saved before that carry the old
          // shorter height, which would clip the new controls — floor
          // it once on load.
          if (merged.type === "audio" && merged.h < 360) merged.h = 360;
          // Segmented-generation knobs stay inside their promised
          // ranges even if a graph was hand-edited or imported:
          // segmentSec snaps to the nearest of the three real
          // options (2 / 2.5 / 3) — a value between options would
          // leave the node's duration select blank and fail the
          // server's beat-split validation.
          merged.segmentSec = snapSegmentSec(merged.segmentSec);
          if (typeof merged.segmentCount !== "number" || Number.isNaN(merged.segmentCount))
            merged.segmentCount = 4;
          merged.segmentCount = Math.min(
            6,
            Math.max(2, Math.round(merged.segmentCount)),
          );
          if (
            merged.clipDurationSec !== null &&
            (typeof merged.clipDurationSec !== "number" ||
              Number.isNaN(merged.clipDurationSec))
          ) {
            merged.clipDurationSec = null;
          }
          // Combat / seam knobs (v61): old graphs lack them entirely.
          if (typeof merged.combatEnabled !== "boolean")
            merged.combatEnabled = false;
          if (
            merged.combatIntensity !== "R1" &&
            merged.combatIntensity !== "R2" &&
            merged.combatIntensity !== "R3"
          )
            merged.combatIntensity = "R1";
          if (
            merged.seamMode !== "lastframe" &&
            merged.seamMode !== "hardcut" &&
            merged.seamMode !== "emptyshot" &&
            merged.seamMode !== "trick"
          )
            merged.seamMode = "lastframe";
          return merged;
        })
      : [];
    const edges = Array.isArray(raw.edges) ? raw.edges : [];
    const viewport =
      raw.viewport && typeof raw.viewport.k === "number"
        ? raw.viewport
        : { x: 0, y: 0, k: 1 };
    return { nodes, edges, viewport };
  } catch {
    return EMPTY_GRAPH;
  }
}

/** The prompt a generation should use: the node's own text first, then
 *  the text of connected upstream text nodes appended after it. Upstream
 *  text used to be dropped entirely whenever the node had any text of its
 *  own — which silently threw away the character-setting node wired into
 *  a video node (图片 → 角色设定 → 视频) and with it the whole character
 *  description. Exact duplicates (own text repeating an upstream part)
 *  are skipped. */
export function effectivePrompt(graph: Graph, node: CanvasNode): string {
  const own = node.text.trim();
  const upstreamIds = graph.edges
    .filter((e) => e.to === node.id)
    .map((e) => e.from);
  const upstream = graph.nodes
    .filter((n) => upstreamIds.includes(n.id) && n.type === "text")
    .map((n) => n.text.trim())
    .filter(Boolean);
  const parts: string[] = [];
  if (own) parts.push(own);
  for (const text of upstream) {
    if (!parts.some((p) => p.includes(text))) parts.push(text);
  }
  return parts.join("\n");
}

export interface ResolvedReference {
  /** Nearest upstream image (through any number of relay nodes), or null. */
  ref: CanvasNode | null;
  /** Relay nodes between the reference image and this node (empty = direct). */
  via: CanvasNode[];
  /** An image node exists in the upstream chain but holds no image yet —
   *  the user clearly wired a reference that isn't there. */
  pendingImage: CanvasNode | null;
}

/** Walks the upstream chain breadth-first, following edges backwards
 *  through ANY node type (a prompt node relaying an image is the common
 *  case: 图片 → 提示词 → 视频). The old direct-only lookup silently dropped
 *  the reference in exactly that layout. */
export function resolveUpstreamImage(
  graph: Graph,
  node: CanvasNode,
): ResolvedReference {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const visited = new Set<string>([node.id]);
  // BFS frontier: node id -> path of relay nodes from that node to `node`.
  let frontier = new Map<string, CanvasNode[]>([[node.id, []]]);
  let pendingImage: CanvasNode | null = null;
  while (frontier.size > 0) {
    const next = new Map<string, CanvasNode[]>();
    for (const [currentId, path] of frontier) {
      for (const e of graph.edges) {
        if (e.to !== currentId || visited.has(e.from)) continue;
        visited.add(e.from);
        const src = byId.get(e.from);
        if (!src) continue;
        if (src.mediaKind === "image" && src.url !== null) {
          return { ref: src, via: path, pendingImage };
        }
        if (!pendingImage && src.type === "image") pendingImage = src;
        next.set(src.id, [...path, src]);
      }
    }
    frontier = next;
  }
  return { ref: null, via: [], pendingImage };
}

/** Nearest upstream node (connected into this one, possibly through relay
 *  nodes like a prompt node) that already holds an image. */
export function upstreamImageNode(
  graph: Graph,
  node: CanvasNode,
): CanvasNode | null {
  return resolveUpstreamImage(graph, node).ref;
}

export interface ResolvedReferences {
  /** EVERY upstream image wired into this node (directly or through
   *  relay nodes), breadth-first — direct connections first, in edge
   *  order within one depth. */
  refs: CanvasNode[];
  /** Image nodes in the upstream chain that hold no image yet. */
  pendingImages: CanvasNode[];
}

/** All upstream images wired into a node. Image generation must pass
 *  EVERY one of them: the single-reference lookup above silently
 *  dropped each reference after the first, so a node wired with a face,
 *  a costume, a pose and a depth map generated from the pose alone and
 *  invented the face and the outfit (user's real canvas, 2026-11-28 —
 *  4 references wired, the generation note admitted only 1 was passed).
 *  The traversal mirrors resolveUpstreamImage's BFS but collects
 *  instead of returning at the first hit, and keeps walking through
 *  image nodes too (an image node can relay further references). */
export function resolveUpstreamImages(
  graph: Graph,
  node: CanvasNode,
): ResolvedReferences {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const visited = new Set<string>([node.id]);
  const refs: CanvasNode[] = [];
  const pendingImages: CanvasNode[] = [];
  let frontier: string[] = [node.id];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const currentId of frontier) {
      for (const e of graph.edges) {
        if (e.to !== currentId || visited.has(e.from)) continue;
        visited.add(e.from);
        const src = byId.get(e.from);
        if (!src) continue;
        if (src.mediaKind === "image" && src.url !== null) {
          refs.push(src);
        } else if (src.type === "image") {
          pendingImages.push(src);
        }
        next.push(src.id);
      }
    }
    frontier = next;
  }
  return { refs, pendingImages };
}

/** A node holding a generated character card (身份库「生成角色卡」铺到画布
 *  时标题写成「角色卡 · 名字」). Cards are multi-panel sheets: they lock a
 *  character's look but must never be used as a video first frame whole. */
export function isCharacterCardNode(node: CanvasNode): boolean {
  return node.title.startsWith("角色卡");
}

/** Fetch an image URL (own-origin blob) and re-encode as JPEG base64 so it
 *  can be passed to vision / used as a generation reference. */
export async function urlToJpegBase64(
  url: string,
  maxSize = 1024,
): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("读取图片失败");
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(
    1,
    maxSize / Math.max(bitmap.width, bitmap.height, 1),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("浏览器不支持图片处理");
  ctx2d.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return dataUrl.split(",")[1] ?? "";
}

export function fileToBase64(
  file: File,
): Promise<{ dataBase64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve({
        dataBase64: result.split(",")[1] ?? "",
        mimeType: file.type,
      });
    };
    reader.onerror = () => reject(new Error("读取文件失败"));
    reader.readAsDataURL(file);
  });
}

/** 参考图库的标签页：Deeyu/ai-costume-gallery-zh 六个分库，加上
 *  「男性脸型」库（用户自己的 AI 发型库 784 张男士正面肖像，存本地），
 *  以及本地衍生的「男性脸型（衍生）」库（从脸型库衍生，按亚洲男性 /
 *  欧美男性分类，删空时隐藏）。 */
export const GALLERY_TABS = [
  { key: "costume", label: "服装·写实" },
  { key: "costume-anime", label: "服装·动画" },
  { key: "portrait", label: "脸型" },
  { key: "male-face", label: "男性脸型" },
  { key: "portrait-male", label: "男性脸型（衍生）" },
  { key: "pose", label: "姿势线稿" },
  { key: "depth", label: "深度图" },
  { key: "anime", label: "二次元" },
] as const;

export type GalleryKey = (typeof GALLERY_TABS)[number]["key"];

export interface PromptTemplate {
  title: string;
  category: string;
  target: "image" | "video";
  prompt: string;
}

export const PROMPT_CATEGORIES = [
  "全部",
  "人像",
  "风景",
  "产品",
  "插画",
  "建筑",
  "美食",
  "动物",
  "短剧风格",
  "运镜",
  "视频",
] as const;

/* ---- DramaClaw 接入（v4）：短剧风格墙 + 运镜模板（素材层，可叠加） ---- */

export interface DramaStyle {
  title: string;
  prompt: string;
}

export const SHORT_DRAMA_STYLES: DramaStyle[] = [
  { title: "都市甜宠", prompt: "都市甜宠短剧风格，现代都市夜景与咖啡馆，暖粉色调，柔光滤镜，男女主颜值精致，画面甜美明亮，浅景深，浪漫氛围" },
  { title: "霸道总裁", prompt: "霸总短剧风格，豪华办公室与落地窗，都市精英气场，冷峻高级灰色调，西装革履，强势构图，电影级打光，奢华质感" },
  { title: "古装仙侠", prompt: "古装仙侠风格，云雾缭绕的仙山与竹林，飘逸汉服与长发，青白色调，唯美空灵，丁达尔光效，东方美学构图" },
  { title: "宫廷权谋", prompt: "宫廷权谋风格，金碧辉煌的宫殿内景，华服与珠翠，深沉的红金色调，烛光摇曳，人物神情凝重，权力压迫感构图" },
  { title: "武侠江湖", prompt: "武侠江湖风格，竹林、客栈与山间小道，侠客劲装与长剑，写意留白构图，风吹衣袂，江湖气息，胶片颗粒感" },
  { title: "悬疑探案", prompt: "悬疑探案风格，昏暗的街道与老宅，冷青色调，强烈的明暗对比，雾气弥漫，细节线索特写，紧张压抑的氛围" },
  { title: "民俗惊悚", prompt: "民俗惊悚风格，偏远山村与老祠堂，褪色的红白民俗元素，阴冷的蓝绿色调，不对称构图，安静得反常的诡异氛围" },
  { title: "年代乡土", prompt: "年代乡土剧风格，八九十年代北方农村，土坯房与田野，暖黄怀旧色调，自然光，朴素真实的生活质感，胶片感" },
  { title: "青春校园", prompt: "青春校园风格，阳光明媚的教室与操场，校服与单车，清透的蓝白色调，高曝光柔光，少年感，清新治愈" },
  { title: "职场精英", prompt: "职场精英风格，现代写字楼与会议室，干练职业装，中性冷色调，利落构图，快节奏都市感，商业摄影质感" },
  { title: "赛博朋克", prompt: "赛博朋克风格，霓虹雨夜与未来都市，义体与全息广告，紫青撞色，高对比暗调，潮湿反光地面，科幻压迫感" },
  { title: "末世废土", prompt: "末世废土风格，荒废的城市废墟与黄沙，破损服装与防护面具，土黄灰败色调，粗粝颗粒感，孤寂苍凉的构图" },
  { title: "修仙玄幻", prompt: "修仙玄幻风格，悬浮仙山与星河，法袍与灵光特效，宏大世界观构图，蓝金色调，史诗感光影，粒子飘散" },
  { title: "民国谍战", prompt: "民国谍战风格，老上海街道与舞厅，旗袍与西装，复古暖棕色调，百叶窗光影，暗流涌动的紧张感，老照片质感" },
  { title: "家庭伦理", prompt: "家庭伦理剧风格，老式居民楼与家常饭桌，市井生活气息，自然柔和的暖色调，真实细腻的表演感，生活流构图" },
  { title: "军旅热血", prompt: "军旅热血风格，训练场与边防哨所，迷彩与军装，硬朗的阳光与汗水，阳刚构图，高饱和暖色调，力量感" },
  { title: "田园治愈", prompt: "田园治愈风格，山间小院与梯田，粗布衣裳与炊烟，柔和的晨光，绿意盎然，慢节奏构图，温暖安宁的氛围" },
  { title: "港风复古", prompt: "港风复古风格，九十年代香港街景与茶餐厅，霓虹招牌，暖黄胶片色调，微微过曝，市井烟火气，怀旧电影感" },
];

export const CAMERA_MOVES: DramaStyle[] = [
  { title: "缓慢推近", prompt: "镜头从中景缓慢推近到人物面部特写，推镜平稳匀速，情绪逐渐聚焦，浅景深虚化背景" },
  { title: "环绕镜头", prompt: "镜头围绕主体缓慢环绕 180 度，主体保持画面中心，背景在运动中流转， cinematic 环绕运镜" },
  { title: "航拍俯瞰", prompt: "航拍俯瞰镜头，从高空缓慢下降并微微前推，展现环境全貌与人物的渺小，画面开阔大气" },
  { title: "手持跟拍", prompt: "手持跟拍镜头，跟随人物行走，轻微的真实晃动感，街景在两侧流动，纪实感强" },
  { title: "一镜到底", prompt: "一镜到底长镜头，镜头连续穿过多个空间与人物，不切镜，调度流畅，沉浸感强" },
  { title: "升降摇镜", prompt: "镜头从地面缓缓升起并摇向远方，从细节揭示全景，升降平稳，揭示感与仪式感兼备" },
];

/* ---- DramaClaw 接入（v4）：导演工作流 / 分镜 / 互动故事的数据形状 ---- */

/** A registered identity (身份库） matched during planning: its reference
 *  image travels with the plan so canvas layout can wire it into the
 *  generation chain as a reference image. */
export interface IdentityRef {
  identityId: string;
  name: string;
  refBlobKey: string | null;
  refUrl: string | null;
}

export interface WorkflowPlan {
  title: string;
  summary: string;
  nodes: {
    key: string;
    type: NodeType;
    title: string;
    prompt: string;
    identityRef?: IdentityRef | null;
  }[];
  edges: { from: string; to: string }[];
}

export interface StoryboardShot {
  scene: string;
  shotSize: string;
  camera: string;
  visual: string;
  dialogue: string;
  durationSec: number;
  imagePrompt: string;
  videoPrompt: string;
  /** Structured storyboard fields (muse-video-skill): per-shot lighting /
   *  art direction / VFX, and the subtitle layer (kept fully separate
   *  from the image/video prompts). Optional: storyboards saved before
   *  the structured upgrade don't carry them. */
  lighting?: string;
  artDirection?: string;
  vfx?: string;
  subtitleZh?: string;
  subtitleEn?: string;
  /** Server stripped setting-description text out of the videoPrompt
   *  (motion-only rule) after the model wrote it. */
  videoPromptCleaned?: boolean;
  identityRefs?: IdentityRef[];
}

export interface Storyboard {
  title: string;
  logline: string;
  /** Whole-film art-direction palette (hex colours) from the structured
   *  storyboard. Optional for storyboards saved before the upgrade. */
  palette?: string[];
  characters: {
    name: string;
    description: string;
    identityRef?: IdentityRef | null;
  }[];
  scenes: {
    name: string;
    description: string;
    identityRef?: IdentityRef | null;
  }[];
  shots: StoryboardShot[];
}

export interface InteractiveSegment {
  key: string;
  title: string;
  text: string;
  imagePrompt: string;
  videoPrompt: string;
  ending: boolean;
  choices: { label: string; to: string }[];
  mediaUrl?: string;
  mediaBlobKey?: string;
  identityRefs?: IdentityRef[];
}

export interface InteractiveStory {
  title: string;
  logline: string;
  startKey: string;
  segments: InteractiveSegment[];
}

/* ---- 内置工作流 Skills（配方）：一键铺到画布的节点链，提示词里的
   「主题」占位由用户在节点里改成自己的题材。 ---- */

export const BUILTIN_SKILLS: (WorkflowPlan & { description: string })[] = [
  {
    title: "短剧单集生产链",
    description: "剧本 → 角色设定 → 三镜首帧 → 三镜视频，短剧一集的标准流水线",
    summary: "把剧本拆成三镜：先定角色，再逐镜首帧转视频。",
    nodes: [
      { key: "script", type: "text", title: "本集剧本", prompt: "在这里粘贴本集剧本：场景、人物动作与对白。" },
      { key: "char", type: "text", title: "角色设定", prompt: "主角设定（全片保持一致）：年龄、脸型、发型、服装、气质，写成可直接生图的描述。" },
      { key: "s1", type: "image", title: "镜头1 首帧", prompt: "按剧本第一镜生成首帧：写清场景、景别、光线与角色外观，横版构图" },
      { key: "s2", type: "image", title: "镜头2 首帧", prompt: "按剧本第二镜生成首帧：与上一镜同一角色同一场景体系，景别变化" },
      { key: "s3", type: "image", title: "镜头3 首帧", prompt: "按剧本第三镜生成首帧：情绪落点镜头，特写或近景" },
      { key: "v1", type: "video", title: "镜头1 视频", prompt: "以首帧为起点：主体动作 + 镜头缓慢推近，节奏平稳" },
      { key: "v2", type: "video", title: "镜头2 视频", prompt: "以首帧为起点：主体动作 + 镜头跟随移动" },
      { key: "v3", type: "video", title: "镜头3 视频", prompt: "以首帧为起点：情绪特写，镜头极缓慢推近后定格" },
    ],
    edges: [
      { from: "script", to: "s1" }, { from: "script", to: "s2" }, { from: "script", to: "s3" },
      { from: "char", to: "s1" }, { from: "char", to: "s2" }, { from: "char", to: "s3" },
      { from: "s1", to: "v1" }, { from: "s2", to: "v2" }, { from: "s3", to: "v3" },
    ],
  },
  {
    title: "产品广告三件套",
    description: "产品特写、使用场景、品牌收尾，电商与广告通用",
    summary: "特写建立质感，场景建立向往，收尾留品牌记忆点。",
    nodes: [
      { key: "brief", type: "text", title: "产品简报", prompt: "产品名、卖点、目标人群、想要的广告气质，写在这里。" },
      { key: "hero", type: "image", title: "产品特写图", prompt: "产品特写广告图：主体居中，质感细节拉满，影棚级打光，背景干净高级" },
      { key: "scene", type: "image", title: "使用场景图", prompt: "产品在真实使用场景中：人物自然使用产品，生活气息与高级感兼备" },
      { key: "end", type: "image", title: "品牌收尾图", prompt: "品牌收尾画面：产品与品牌元素同框，上方留白给品牌名，构图简洁有力" },
      { key: "video", type: "video", title: "广告短片", prompt: "以使用场景图为首帧：镜头缓慢环绕产品，光影流动，广告片节奏" },
    ],
    edges: [
      { from: "brief", to: "hero" }, { from: "brief", to: "scene" }, { from: "brief", to: "end" },
      { from: "scene", to: "video" },
    ],
  },
  {
    title: "角色三视图设定",
    description: "角色正面设定 + 三视图 + 表情特写，IP 角色一致性打底",
    summary: "先定正面，再出三视图与表情，后续所有镜头引用这套设定。",
    nodes: [
      { key: "desc", type: "text", title: "角色描述", prompt: "角色设定：年龄、脸型、五官、发型、服装、配饰、气质，越具体越稳定。" },
      { key: "front", type: "image", title: "正面设定图", prompt: "角色正面全身设定图：纯色背景，站姿端正，服装与五官清晰，设定图风格" },
      { key: "views", type: "image", title: "三视图", prompt: "同一角色三视图设定图：正面、侧面、背面并排，造型严格一致，纯色背景" },
      { key: "face", type: "image", title: "表情特写", prompt: "同一角色面部特写：自然微笑，皮肤与发型细节清晰，影棚光线" },
    ],
    edges: [
      { from: "desc", to: "front" }, { from: "desc", to: "views" }, { from: "desc", to: "face" },
      { from: "front", to: "views" }, { from: "front", to: "face" },
    ],
  },
  {
    title: "社交短视频钩子",
    description: "钩子帧 → 过程 → 反转结尾，为短视频平台设计的节奏链",
    summary: "第一帧抓眼球，中段给过程，结尾留反转或金句。",
    nodes: [
      { key: "hook", type: "image", title: "钩子首帧", prompt: "短视频钩子首帧：画面有冲突感或悬念感，主体表情夸张到位，竖版构图，上方留字幕位" },
      { key: "mid", type: "image", title: "过程帧", prompt: "过程画面：动作进行中，信息量大，竖版构图" },
      { key: "v1", type: "video", title: "钩子视频", prompt: "以钩子帧为起点：快速切入，动作干脆，前 2 秒必须抓人" },
      { key: "v2", type: "video", title: "反转结尾视频", prompt: "以过程帧为起点：推进到反转或金句结尾，最后一秒定格留白" },
    ],
    edges: [
      { from: "hook", to: "v1" }, { from: "mid", to: "v2" }, { from: "hook", to: "mid" },
    ],
  },
];

/* ---- 制片厂接入（三个开源工作流的有效部分，融进现有结构） ----
   1) muse-video-prompt-skill：六段式电影级提示词搭建器 + 抽帧核对 + 实验案例库
   2) Muse-animated-short-film：短片制片流水线（故事圣经 → 关键帧 K1..K(N+1)
      match-cut → 每场 mega prompt → VO → 成片组装）+ 写实律 + 画幅锁
   3) muse-video-skill：六角色虚拟剧组 + 38 案例技法库 + 结构化分镜 + 资产 ID
   4) useapi/muse-api 不接入（第三方付费包装 + 账号托管，画布原生生成已有
      批量 + FFmpeg 拼接）。重叠功能全部合并到既有能力，不并存两份。 */

/** Stable display asset ID for a template-library entry — mirrors the
 *  server derivation in actions.ts exactly (CHR/SCN/PRP/FX + first 6 of id). */
export function assetIdFor(
  kind: "character" | "scene" | "prop" | "effect",
  id: string,
): string {
  const prefix =
    kind === "character"
      ? "CHR"
      : kind === "scene"
        ? "SCN"
        : kind === "effect"
          ? "FX"
          : "PRP";
  return `${prefix}-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

/* ---- 导演手册 (director's manual) ----
   One manual node = one episode (or one scene sequence), adapted from
   ai-manju-skills' 分集导演手册 format to this canvas. The manual is
   structured data stored on the node itself (manualJson in the graph):
   an episode asset list, a shot table whose every shot carries an A段
   storyboard-image prompt and a B段 video prompt split into timed
   segments, and the end-of-episode continuity checklist. It is only an
   input layer — keyframes and videos still run through the existing
   generateKeyframeDirect / startGenerationJob channels. These types
   mirror the server's manualShape in actions.ts exactly. */

export type ManualAssetKind = "character" | "scene" | "prop" | "effect";

export const MANUAL_KIND_LABELS: Record<ManualAssetKind, string> = {
  character: "人物",
  scene: "场景",
  prop: "道具",
  effect: "特效",
};

export interface ManualAsset {
  /** 编号: canvas asset ID (CHR-XXXXXX…) or episode-local code (CHR-L01…). */
  code: string;
  kind: ManualAssetKind;
  name: string;
  /** 来源资产 id: the template-library identity this entry comes from. */
  identityId: string | null;
  /** 不变锚点: 3–4 never-change features. */
  anchors: string[];
}

export interface ManualSegment {
  startSec: number;
  endSec: number;
  /** B段: this slice's video prompt (motion only, assets as [CODE]). */
  prompt: string;
  dialogue: string;
}

/* ---- 打戏 + 段缝 (combat & seams, from manju-laoli-skill) ---- */

export type CombatIntensity = "R1" | "R2" | "R3";

export const COMBAT_INTENSITY_LABELS: Record<CombatIntensity, string> = {
  R1: "R1 写实克制",
  R2: "R2 强化动作",
  R3: "R3 夸张表现",
};

/** 段缝接法 D 锁：一段 / 一镜与下一段之间怎么接。 */
export type SeamMode = "lastframe" | "hardcut" | "emptyshot" | "trick";

export const SEAM_LABELS: Record<SeamMode, string> = {
  lastframe: "末帧定格承接",
  hardcut: "换机位硬切",
  emptyshot: "空镜过渡",
  trick: "技巧型转场",
};

/** The instruction appended to a segment / shot prompt so the video
 *  channel writes THIS seam's ending the chosen way. */
export const SEAM_PROMPT_SUFFIX: Record<SeamMode, string> = {
  lastframe: "结尾动作收住定格，下一段从这一定格状态开始",
  hardcut:
    "结尾不要定格收死，留 0.5 秒未收死的运动给剪辑，下一段换机位硬切进入",
  emptyshot: "结尾镜头转到无人空镜（环境或关键道具）收尾，下一段由空镜切入",
  trick: "结尾用遮挡 / 甩镜 / 动作匹配等技巧型转场收尾，下一段顺着转场进入",
};

/** 无静止表演硬规则的禁用词（与服务端同一张表）。 */
export const COMBAT_STATIC_WORDS = [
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

/** 真实格斗招式名（与服务端同一张表，机检按不同名计数）。 */
export const COMBAT_TECHNIQUES = [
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

/** 摄影机 / 景别词（中英双语，与服务端同一张表）：相邻段机位有无
 *  变化的确定性近似判据——两段投喂文本里出现的这组词集合完全
 *  相同，就算机位没变。用户的分段提示词常是英文，所以英文词与
 *  中文词同表；英文按整词匹配（词边界、忽略大小写），避免 pan
 *  误中 company 这类子串。两段都一个词没命中（空集对空集）不算
 *  机位相同——没证据就不拦，见 combatSegmentIssues 第 (3) 项。 */
export const COMBAT_CAMERA_WORDS = [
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
 *  （词边界 + 忽略大小写）匹配。 */
export function cameraWordsIn(text: string): string[] {
  const lower = text.toLowerCase();
  return COMBAT_CAMERA_WORDS.filter((w) => {
    if (/[^\x00-\x7F]/.test(w)) return lower.includes(w);
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${esc}\\b`).test(lower);
  });
}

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

/** 投喂前机检（单段版，与服务端 verifyManual 的打戏机检 + 编号引用
 *  检查同一套规则，五项全跑）：返回不过的原因列表，空 = 过。分段
 *  生成在每段生成前先跑它，不过的段停住并在节点写明原因，不花
 *  生成额度。五项：(1) 单段独立动作 ≤2 个；(2) 命中要有定住或
 *  收束；(3) 相邻段机位或相对位置有变化——分段没有独立的站位
 *  字段，这一项以本段与上一段投喂文本里的运镜 / 景别词集合判定
 *  （非空集合完全相同 = 都没变；两段都命不中任何机位词时不判），
 *  调用方把上一段的投喂文本作为
 *  prevPrompt 传入，第一段没有上一段、这一项不判；(4) 无静止
 *  表演词；(5) 编号引用一致——投喂文本里的资产引用必须是 [编号]，
 *  不许有 {{Mixed N}} 外部模板引用、空 [] 或没换成编号的 [名字]
 *  引用。 */
export function combatSegmentIssues(
  prompt: string,
  prevPrompt?: string,
): string[] {
  const issues: string[] = [];
  const used = COMBAT_TECHNIQUES.filter((t) => prompt.includes(t));
  if (used.length > 2) {
    issues.push(
      `一口气写了 ${used.length} 个独立动作（${used.join("、")}），单镜独立动作不能超过 2 个`,
    );
  }
  const hasHit =
    COMBAT_HIT_WORDS.some((w) => prompt.includes(w)) || used.length > 0;
  if (
    hasHit &&
    !COMBAT_HIT_STOP_WORDS.some((w) => prompt.includes(w))
  ) {
    issues.push("有出招 / 命中，但没写命中定住或收束（hit-stop）");
  }
  const statics = COMBAT_STATIC_WORDS.filter((w) => prompt.includes(w));
  if (statics.length > 0) {
    issues.push(
      `出现了静止表演词「${statics.join("、")}」（情绪与蓄力必须在运动中完成，唯一允许的定格是命中瞬间 1–2 帧微停顿）`,
    );
  }
  // (5) 编号引用一致：方括号里只能是正式编号。
  if (/\{\{\s*Mixed\s*\d+\s*\}\}/i.test(prompt)) {
    issues.push(
      "出现了外部模板的 {{Mixed N}} 引用，编号引用不一致（画布里资产只用 [编号] 指代）",
    );
  }
  const badRefs: string[] = [];
  const refRe = /\[([^\]]*)\]/g;
  let refMatch: RegExpExecArray | null;
  while ((refMatch = refRe.exec(prompt)) !== null) {
    const inner = (refMatch[1] ?? "").trim();
    const shown = inner === "" ? "[]" : `[${inner}]`;
    if (inner === "" || !/^[A-Z]{2,4}-[A-Z0-9]+$/.test(inner)) {
      if (!badRefs.includes(shown)) badRefs.push(shown);
    }
  }
  if (badRefs.length > 0) {
    issues.push(
      `出现了没换成编号的引用 ${badRefs.slice(0, 3).join("、")}（资产要用 [编号] 指代，编号引用不一致）`,
    );
  }
  // (3) 相邻段机位变化：与上一段的运镜 / 景别词集合完全相同，
  // 就是机位与相对位置都没变（分段无站位字段，以机位词集合为据）。
  // 但两段都命不中任何机位词时（空集对空集）不判未变：空集相等
  // 不是机位相同，只是两段都没写机位词，没有证据就不拦。
  if (prevPrompt !== undefined) {
    const prevCam = cameraWordsIn(prevPrompt);
    const curCam = cameraWordsIn(prompt);
    if (
      prevCam.length > 0 &&
      prevCam.length === curCam.length &&
      prevCam.every((w) => curCam.includes(w))
    ) {
      issues.push(
        "与上一段机位与人物相对位置都没变（打戏禁站桩式对打，相邻段至少变一样）",
      );
    }
  }
  return issues;
}

/** 安全转译词典（客户端副本，与服务端同一张表）：把血腥 / 断肢 /
 *  致命描写改写成合规的受力描写与定格。内容本身改成合规的，不是
 *  绕过下游安全检查；下游检查仍是最终裁决，不承诺一定通过。 */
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

export function applySafetyTranslation(text: string): string {
  let out = text;
  const pairs = [...SAFETY_TRANSLATIONS].sort(
    (a, b) => b[0].length - a[0].length,
  );
  for (const [from, to] of pairs) {
    out = out.split(from).join(to);
  }
  return out;
}

export interface ManualShot {
  no: number;
  title: string;
  durationSec: number;
  sceneCode: string;
  characterCodes: string[];
  propCodes: string[];
  /** A段: storyboard / first-frame image prompt. */
  imagePrompt: string;
  segments: ManualSegment[];
  lipSync: boolean;
  dialogue: string;
  /** 站位声明：谁在左谁在右、朝哪边、180 度轴线、位移链。 */
  position: string;
  /** 段缝接法：本镜与下一镜之间怎么接（D 锁）。 */
  seamToNext: SeamMode;
  /** 首帧编号, e.g. KF-03. */
  firstFrameCode: string;
  keyframeBlobKey: string | null;
  keyframeNodeId: string | null;
  videoNodeId: string | null;
  states: { code: string; state: number }[];
}

export interface ManualChecklistItem {
  key: string;
  label: string;
  checked: boolean;
}

export interface ManualCheckResult {
  key: string;
  label: string;
  status: "pass" | "fail" | "na";
  detail: string;
}

export interface EpisodeManual {
  episodeTitle: string;
  logline: string;
  aspect: Aspect;
  targetDurationSec: number | null;
  styleText: string;
  /** 打戏模式开关（默认关）+ 动作强度档（默认 R1 写实克制）。 */
  combatEnabled: boolean;
  combatIntensity: CombatIntensity;
  assets: ManualAsset[];
  shots: ManualShot[];
  checklist: ManualChecklistItem[];
  lastChecks: ManualCheckResult[] | null;
}

export function emptyManual(aspect: Aspect): EpisodeManual {
  return {
    episodeTitle: "",
    logline: "",
    aspect,
    targetDurationSec: null,
    styleText: "",
    combatEnabled: false,
    combatIntensity: "R1",
    assets: [],
    shots: [],
    checklist: [
      { key: "positions", label: "人物站位与轴线连续（不跳轴、不穿帮）", checked: false },
      { key: "lighting-dir", label: "光线方向与色温全集一致", checked: false },
      { key: "wardrobe", label: "服装、妆容与角色卡一致，无中途变装", checked: false },
      { key: "props-state", label: "道具状态衔接（出现/消失/损坏都有交代）", checked: false },
      { key: "transitions", label: "镜与镜之间的转场衔接自然（动作/视线/空镜）", checked: false },
      { key: "subtitles", label: "字幕与台词、口型对得上", checked: false },
    ],
    lastChecks: null,
  };
}

/** Defensive parse of a manual node's stored JSON: anything missing or
 *  malformed degrades to per-field defaults instead of breaking the
 *  canvas (manuals are user-editable data). Null = no manual yet. */
export function parseManual(json: string | null | undefined): EpisodeManual | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Partial<EpisodeManual>;
    const base = emptyManual(
      raw.aspect === "portrait" || raw.aspect === "square"
        ? raw.aspect
        : "landscape",
    );
    const kindOf = (k: unknown): ManualAssetKind =>
      k === "scene" || k === "prop" || k === "effect" ? k : "character";
    return {
      episodeTitle: typeof raw.episodeTitle === "string" ? raw.episodeTitle : "",
      logline: typeof raw.logline === "string" ? raw.logline : "",
      aspect: base.aspect,
      targetDurationSec:
        typeof raw.targetDurationSec === "number" ? raw.targetDurationSec : null,
      styleText: typeof raw.styleText === "string" ? raw.styleText : "",
      combatEnabled: raw.combatEnabled === true,
      combatIntensity:
        raw.combatIntensity === "R2" || raw.combatIntensity === "R3"
          ? raw.combatIntensity
          : "R1",
      assets: Array.isArray(raw.assets)
        ? raw.assets.map((a) => ({
            code: String(a?.code ?? ""),
            kind: kindOf(a?.kind),
            name: String(a?.name ?? ""),
            identityId: a?.identityId ? String(a.identityId) : null,
            anchors: Array.isArray(a?.anchors)
              ? a.anchors.map((x) => String(x)).filter(Boolean)
              : [],
          }))
        : [],
      shots: Array.isArray(raw.shots)
        ? raw.shots.map((s, i) => ({
            no: typeof s?.no === "number" ? s.no : i + 1,
            title: String(s?.title ?? ""),
            durationSec: typeof s?.durationSec === "number" ? s.durationSec : 5,
            sceneCode: String(s?.sceneCode ?? ""),
            characterCodes: Array.isArray(s?.characterCodes)
              ? s.characterCodes.map((c) => String(c))
              : [],
            propCodes: Array.isArray(s?.propCodes)
              ? s.propCodes.map((c) => String(c))
              : [],
            imagePrompt: String(s?.imagePrompt ?? ""),
            segments: Array.isArray(s?.segments)
              ? s.segments.map((seg) => ({
                  startSec: typeof seg?.startSec === "number" ? seg.startSec : 0,
                  endSec: typeof seg?.endSec === "number" ? seg.endSec : 0,
                  prompt: String(seg?.prompt ?? ""),
                  dialogue: String(seg?.dialogue ?? ""),
                }))
              : [],
            lipSync: s?.lipSync === true,
            dialogue: String(s?.dialogue ?? ""),
            position: String(s?.position ?? ""),
            seamToNext:
              s?.seamToNext === "hardcut" ||
              s?.seamToNext === "emptyshot" ||
              s?.seamToNext === "trick"
                ? s.seamToNext
                : "lastframe",
            firstFrameCode:
              typeof s?.firstFrameCode === "string" && s.firstFrameCode
                ? s.firstFrameCode
                : `KF-${String(i + 1).padStart(2, "0")}`,
            keyframeBlobKey: s?.keyframeBlobKey ? String(s.keyframeBlobKey) : null,
            keyframeNodeId: s?.keyframeNodeId ? String(s.keyframeNodeId) : null,
            videoNodeId: s?.videoNodeId ? String(s.videoNodeId) : null,
            states: Array.isArray(s?.states)
              ? s.states
                  .filter((st) => st && typeof st.code === "string")
                  .map((st) => ({
                    code: String(st.code),
                    state: typeof st.state === "number" ? st.state : 0,
                  }))
              : [],
          }))
        : [],
      checklist: Array.isArray(raw.checklist)
        ? raw.checklist.map((c, i) => ({
            key: String(c?.key ?? `item-${i + 1}`),
            label: String(c?.label ?? ""),
            checked: c?.checked === true,
          }))
        : base.checklist,
      lastChecks: Array.isArray(raw.lastChecks)
        ? raw.lastChecks.map((c) => ({
            key: String(c?.key ?? ""),
            label: String(c?.label ?? ""),
            status:
              c?.status === "fail" ? "fail" : c?.status === "na" ? "na" : "pass",
            detail: String(c?.detail ?? ""),
          }))
        : null,
    };
  } catch {
    return null;
  }
}

export function manualTotalDuration(manual: EpisodeManual): number {
  return manual.shots.reduce((acc, s) => acc + (s.durationSec || 0), 0);
}

/* ---- 六角色虚拟剧组（导演模式的扩展，不是另起一套） ---- */

export type CrewRole = "director" | "writer" | "camera" | "art" | "vfx" | "sound";

export const CREW_ROLES: { key: CrewRole; name: string; color: string; blurb: string }[] = [
  { key: "director", name: "导演", color: "#e8a33d", blurb: "总把控：叙事、节奏、表演与全片统一；每个阶段的产出都由导演审核（至多 2 轮）" },
  { key: "writer", name: "编剧", color: "#7fb069", blurb: "故事结构、人物弧光、每场节拍与对白" },
  { key: "camera", name: "摄影", color: "#6fa08e", blurb: "镜头语言：景别、机位、运镜、构图与镜头衔接" },
  { key: "art", name: "美术", color: "#d08ac0", blurb: "色彩体系（hex 色板）、场景陈设、服装道具与光影基调" },
  { key: "vfx", name: "特效", color: "#c08552", blurb: "特效设计与可行性、风险与降级方案，严守写实律" },
  { key: "sound", name: "声音", color: "#8aa5c4", blurb: "配乐路线、音效、对白与旁白的时间点与情绪曲线" },
];

/* ---- 六段式电影级提示词搭建器（muse-video-prompt-skill） ---- */

export interface PromptBuilderSection {
  key: string;
  label: string;
  placeholder: string;
}

export interface PromptBuilderVariant {
  key: string;
  label: string;
  note: string;
  sections: PromptBuilderSection[];
}

const SIX_PART_SECTIONS: PromptBuilderSection[] = [
  { key: "format", label: "时长画幅", placeholder: "如：10 秒，竖版 9:16，24fps 电影感" },
  { key: "subject", label: "人物", placeholder: "主体是谁（有角色卡就写资产 ID，如 CHR-XXXXXX，形象以卡为准）、动作、表情" },
  { key: "scene", label: "场景", placeholder: "地点、时间、环境细节、氛围" },
  { key: "beats", label: "节拍时间轴", placeholder: "0–3 秒：…；3–7 秒：…；7–10 秒：…" },
  { key: "camera", label: "镜头语言", placeholder: "景别、机位、运镜（如缓慢推近、环绕）、转场（match-cut 等）" },
  { key: "sound", label: "声音", placeholder: "配乐风格、环境音、音效点" },
  { key: "dialogue", label: "对白", placeholder: "台词原文（没有就留空）；字幕另走字幕层，不写进画面" },
  { key: "limits", label: "限制清单", placeholder: "不许出现什么、必须保持什么（脸/服装锁定、写实律等）" },
];

export const PROMPT_BUILDER_VARIANTS: PromptBuilderVariant[] = [
  {
    key: "six",
    label: "六段式 · 电影级",
    note: "标准六段式：时长画幅 / 人物 / 场景 / 节拍时间轴 / 镜头语言 / 声音，外加对白与限制清单两段收尾。",
    sections: SIX_PART_SECTIONS,
  },
  {
    key: "pov",
    label: "变体 · POV 生活流",
    note: "第一人称视角生活流：强调手持呼吸感、日常细节与真实时间流逝，不摆拍。",
    sections: [
      { key: "format", label: "时长画幅", placeholder: "如：15 秒，竖版 9:16，手机手持质感" },
      { key: "subject", label: "视角主体", placeholder: "POV 双手/身体局部会出现什么，视角主人正在做什么" },
      { key: "scene", label: "生活场景", placeholder: "真实生活场景与琐碎细节（越具体越像生活流）" },
      { key: "beats", label: "节拍时间轴", placeholder: "按真实时间顺序：先…然后…最后…" },
      { key: "camera", label: "镜头语言", placeholder: "第一人称手持，轻微晃动，视线自然转移，不切镜或少切镜" },
      { key: "sound", label: "声音", placeholder: "环境原声为主，配乐压低或不用" },
      { key: "dialogue", label: "对白", placeholder: "画外音/自言自语（没有就留空）" },
      { key: "limits", label: "限制清单", placeholder: "不许摆拍感、不许广告腔、不许出现镜头外的手" },
    ],
  },
  {
    key: "talking",
    label: "变体 · 口播",
    note: "人物对镜口播：台词是核心，镜头与表演都为台词服务；台词会进视频节点的台词栏逐字朗读。",
    sections: [
      { key: "format", label: "时长画幅", placeholder: "如：10 秒，竖版 9:16" },
      { key: "subject", label: "人物", placeholder: "出镜人物（有角色卡写资产 ID）、服装、状态" },
      { key: "scene", label: "场景", placeholder: "口播背景，干净不抢戏" },
      { key: "beats", label: "节拍时间轴", placeholder: "开场钩子 → 正文 → 收尾，按台词段落切" },
      { key: "camera", label: "镜头语言", placeholder: "固定中近景或极缓慢推近，眼神看镜头" },
      { key: "sound", label: "声音", placeholder: "人声为主，配乐极低" },
      { key: "dialogue", label: "对白（核心）", placeholder: "要逐字说出的台词全文" },
      { key: "limits", label: "限制清单", placeholder: "口型与台词同步、不许改词、脸不漂移" },
    ],
  },
  {
    key: "long",
    label: "变体 · 多段长片",
    note: "长片拆段：每段单独生成再拼接，段与段靠关键帧 match-cut 衔接（与画布的分段生成是同一条路）。",
    sections: [
      { key: "format", label: "总时长画幅", placeholder: "如：总长 30 秒拆 4 段，横版 16:9" },
      { key: "subject", label: "人物", placeholder: "全片人物（资产 ID），跨段形象锁定要求" },
      { key: "scene", label: "场景线", placeholder: "场景如何随段推进变化" },
      { key: "beats", label: "分段节拍", placeholder: "第 1 段：…（尾帧＝第 2 段首帧）；第 2 段：…" },
      { key: "camera", label: "镜头语言", placeholder: "每段运镜 + 段间衔接方式（match-cut / 动作接点）" },
      { key: "sound", label: "声音", placeholder: "全片声音线，配乐连续不断" },
      { key: "dialogue", label: "对白", placeholder: "台词只放第 1 段或指定段（分段生成规则）" },
      { key: "limits", label: "限制清单", placeholder: "每段 2–3 秒、每段从验过的关键帧起、段间脸与服装不许变" },
    ],
  },
];

/** Default restriction lines every built prompt carries: the realism law
 *  and the aspect lock from the short-film workflow, plus the canvas's
 *  own face-lock rule. */
export const BUILDER_DEFAULT_LIMITS =
  "写实律：动作符合现实物理（重力、惯性、接触），不漂浮不穿模；画幅锁：参考图画幅与输出不一致时不得直接套用；人物脸与服装以参考图为准，不漂移不变色";

/* ---- 短片制片流水线（planShortFilm 的返回形状） ---- */

export interface ShortFilmPlan {
  title: string;
  logline: string;
  theme: string;
  aspect: string;
  characterLocks: {
    name: string;
    lockNote: string;
    assetId: string | null;
    identityRef?: IdentityRef | null;
  }[];
  sceneBeats: { scene: string; beat: string }[];
  keyframes: { label: string; prompt: string }[];
  scenes: {
    beat: string;
    megaPrompt: string;
    durationSec: number;
    dialogue: string;
    startKeyframe: number;
    endKeyframe: number;
  }[];
  voScript: { atSec: number; text: string }[];
}

/* ---- 38 案例技法库（muse-video-skill，按角色维度交叉索引） ----
   每条案例按六个维度拆技法：叙事 / 镜头 / 色彩美术 / 特效 / 声音 / 创意。
   在案例库里按维度或关键词检索，说「参考 Apple 1984」即可把对应技法
   注入提示词。技法条目是可迁移的创作手法提炼，不是原文复制。 */

export type TechniqueDim = "narrative" | "camera" | "color" | "vfx" | "sound" | "creative";

export const TECHNIQUE_DIMS: { key: TechniqueDim; label: string }[] = [
  { key: "narrative", label: "叙事" },
  { key: "camera", label: "镜头" },
  { key: "color", label: "色彩美术" },
  { key: "vfx", label: "特效" },
  { key: "sound", label: "声音" },
  { key: "creative", label: "创意广告" },
];

export interface TechniqueCase {
  id: string;
  title: string;
  category: "商业广告" | "电影" | "LOGO 演绎" | "短片" | "其他";
  year: string;
  summary: string;
  dims: Partial<Record<TechniqueDim, string>>;
}

export const TECHNIQUE_CASES: TechniqueCase[] = [
  { id: "apple-1984", title: "Apple《1984》", category: "商业广告", year: "1984", summary: "超级碗播出的 Macintosh 发布广告：灰暗极权世界里，女运动员掷锤砸碎大屏幕。产品全程没出现，卖的是反叛姿态。", dims: { narrative: "不展示产品，只建一个压迫世界再让主角一击打破——观众记住的是立场不是参数", camera: "低角度仰拍人群制造压迫感，奔跑段落用跟拍与慢镜交替，砸锤一刻切全景定格", color: "全片冷蓝灰极权色调，主角的红短裤与白背心是唯一暖色，色彩即叙事", sound: "领袖广播声贯穿全片，砸碎瞬间声场骤停再爆响", creative: "把竞品的用户画成被统治的人群——不攻击产品，攻击处境" } },
  { id: "guinness-surfer", title: "Guinness《Surfer》", category: "商业广告", year: "1999", summary: "冲浪者等待一道巨浪，浪里奔出白马群。黑白影像 + 独白，把「等待一杯好啤酒」拍成史诗。", dims: { narrative: "把等待本身拍成高潮：好东西值得等，节奏故意慢", camera: "长焦压缩海面，人与马在同一浪涌里并置，慢镜拉长等待的张力", color: "高反差黑白，泡沫与马的白色在黑海面上跳出来，呼应黑啤白沫", sound: "低沉独白念诗式文案，海浪声与马蹄声层层叠进", creative: "产品特性（慢倒、等泡沫沉降）直接转译成视觉母题" } },
  { id: "honda-cog", title: "Honda《Cog》", category: "商业广告", year: "2003", summary: "雅阁零件组成的多米诺连锁反应，一镜到底实拍 606 次才成功。零件自己会动，车最后完整出现。", dims: { narrative: "连锁反应结构：每一环都为下一环蓄势，观众替它屏住呼吸", camera: "单镜头匀速横移跟随连锁，全程不切——真实感就是说服力", vfx: "号称零 CG 的实拍机关，所有运动符合真实物理——写实律的经典教材", sound: "零件碰撞的真实声响就是配乐，结尾一句人声收束", creative: "把「精密工程」从参数变成可观看的过程奇观" } },
  { id: "sony-balls", title: "Sony Bravia《Balls》", category: "商业广告", year: "2005", summary: "25 万只彩色小球从旧金山陡坡倾泻而下，实拍慢镜。为一台电视的色彩表现力而拍。", dims: { narrative: "无剧情无人物，纯粹的色彩事件本身就是故事", camera: "多机位慢镜捕捉球流的弹跳与汇聚，坡顶释放一刻用全景", color: "饱和彩虹色在灰调街道上爆炸——演示的正是产品唯一卖点：色彩", vfx: "全实拍无 CG，球的物理弹跳不可复制才可信", sound: "空灵男声民谣与球的哗哗声形成安静与喧闹的反差", creative: "卖点可视化到极致：不说色彩好，让色彩淹没一条街" } },
  { id: "old-spice", title: "Old Spice《The Man Your Man Could Smell Like》", category: "商业广告", year: "2010", summary: "主角对着镜头快速独白，场景在他身上无缝切换：浴室→游艇→马背。一镜到底的机关喜剧。", dims: { narrative: "直接对目标观众（女性购买者）喊话，独白节奏快到不给思考时间", camera: "单镜头连续场景变换，靠实景机关与演员走位完成，不靠剪辑", sound: "独白语速与场景切换点严丝合缝，口哨声收尾成记忆点", creative: "把「给男人买」这件小事拍成荒谬的男子气概秀" } },
  { id: "nike-write-future", title: "Nike《Write the Future》", category: "商业广告", year: "2010", summary: "世界杯广告：一个射门瞬间分叉出球员的两种人生，蝴蝶效应连锁到国家命运。", dims: { narrative: "一球定人生的分叉叙事：成功与失败两条时间线交替闪现", camera: "主观镜头冲入球场，闪前/闪回用匹配剪辑缝合", sound: "解说声浪随分叉推向极端，狂欢与死寂对切", creative: "把个人表现放大到国家叙事，体育广告的情绪杠杆" } },
  { id: "dove-real-beauty", title: "Dove《Real Beauty Sketches》", category: "商业广告", year: "2013", summary: "法医素描师背对女性，分别按本人描述与陌生人描述画两幅肖像，后者总是更好看。", dims: { narrative: "实验式叙事：用可验证的对比让结论自己成立，不喊口号", camera: "克制的手持观察感，揭晓一刻只拍表情不拍画", color: "柔和的自然光与低饱和，像纪录片而非广告", creative: "品牌议题（真实之美）做成社会实验，传播靠共鸣不靠投放" } },
  { id: "volvo-epic-split", title: "Volvo Trucks《Epic Split》", category: "商业广告", year: "2013", summary: "尚格·云顿在两辆倒行卡车之间缓缓劈叉，演示转向系统的稳定性。真人真车实拍。", dims: { narrative: "一个动作讲完所有事：产品演示即表演本身", camera: "无人机缓拉全景，从脚部特写展开到完整画面，信息逐级释放", sound: "Enya 的空灵音乐与工业场景反差，独白先行定调", creative: "把枯燥的 B2B 参数（动态转向）变成全球围观的行为艺术" } },
  { id: "coke-happiness", title: "Coca-Cola《Happiness Machine》", category: "商业广告", year: "2010", summary: "大学里的自动贩卖机吐出远超预期的可乐、花和披萨，隐藏摄像机记录学生反应。", dims: { narrative: "真实反应叙事：不表演快乐，制造快乐再拍下来", camera: "隐藏机位多角度，剪辑只保留反应峰值", creative: "把品牌词（快乐）做成一个可被偶遇的事件装置" } },
  { id: "redbull-stratos", title: "Red Bull《Stratos》", category: "商业广告", year: "2012", summary: "Baumgartner 从近 3.9 万米平流层跳下，超音速自由落体，全程直播。", dims: { narrative: "事件即广告：品牌不插播内容，品牌制造内容本身", camera: "多机位直播调度：舱内、头盔、地面长焦，跳下一刻全网屏息", creative: "把赞助推到极限——品牌成为人类壮举的出品方" } },
  { id: "john-lewis-bear-hare", title: "John Lewis《The Bear and the Hare》", category: "商业广告", year: "2013", summary: "圣诞广告：从未见过圣诞节的熊，被野兔的礼物闹钟唤醒。手绘 + 定格质感动画。", dims: { narrative: "用「缺席者的回归」讲送礼：礼物的意义是让重要的人在场", camera: "动画镜头语言完全按真人电影调度：景别、推拉、过肩一应俱全", sound: "Lily Allen 翻唱的抒情歌贯穿，歌词与情节互文", creative: "零售广告不拍商品拍情感，圣诞檔的长期主义打法" } },
  { id: "p-and-g-thank-you-mom", title: "P&G《Thank You, Mom》", category: "商业广告", year: "2012", summary: "奥运广告：从清晨叫醒孩子训练的母亲，剪到孩子站上赛场。产品几乎不出现。", dims: { narrative: "把主角让给幕后的人：成功叙事里最动人的配角视角", camera: "多年时间跨度用匹配剪辑压缩：同样的动作，不同年龄", sound: "钢琴单音起，弦乐随成长推进层层加厚", creative: "母品牌不卖单品卖价值观，旗下所有产品共享这份好感" } },
  { id: "always-likeagirl", title: "Always《#LikeAGirl》", category: "商业广告", year: "2014", summary: "让不同年龄的人演示「像女孩一样跑」，成年人的刻板动作与小女孩的认真形成对照。", dims: { narrative: "一句日常贬义词被重新定义：先暴露偏见，再当场推翻", camera: "访谈式固定机位，让表演差异自己说话", creative: "把产品品类议题（青春期自信）做成社会实验短片" } },
  { id: "dollar-shave", title: "Dollar Shave Club 发布视频", category: "商业广告", year: "2012", summary: "创始人亲自出镜在仓库里边走边吐槽剃须刀行业，低成本拍出病毒传播。", dims: { narrative: "创始人直给：90 秒讲清模式、价格与态度，不绕弯", camera: "单镜头跟拍穿越仓库，梗与场景同步切换", sound: "语速快、梗密，笑点节奏按脱口秀密度排布", creative: "低成本本身就是品牌态度：不花冤枉钱，像它的产品一样" } },
  { id: "samsung-ostrich", title: "Samsung《Ostrich》", category: "商业广告", year: "2017", summary: "一只鸵鸟误戴 VR 眼镜后学会了飞翔。不会飞的鸟，靠「看见飞行」学会飞行。", dims: { narrative: "缺陷逆袭叙事：主角的天生短板被产品一次性翻转", vfx: "CG 鸵鸟的羽毛与奔跑物理做到以假乱真，飞行段落放开想象", sound: "Elton John《Rocket Man》在起飞一刻进入，歌词即文案", creative: "产品功能（VR 沉浸）转译成寓言：所见即所能" } },
  { id: "ikea-bookbook", title: "IKEA《Bookbook》", category: "商业广告", year: "2014", summary: "用发布苹果产品的口吻发布一本纸质目录：「无限续航、永不卡顿、触觉界面」。", dims: { narrative: "全程戏仿科技发布会的话术与镜头，笑点来自一本正经的错位", camera: "完全复刻产品发布片的特写与旋转展示镜头", creative: "借对手的语言体系反杀：越像发布会，纸的优势越好笑" } },
  { id: "apple-get-a-mac", title: "Apple《Get a Mac》", category: "商业广告", year: "2006", summary: "白背景前，年轻的 Mac 与西装革履的 PC 对话，30 秒一个梗，连拍 66 支。", dims: { narrative: "人格化对位：把系统之争变成两个人的日常拌嘴", camera: "极简固定双人镜头，所有注意力留给表演与台词", color: "纯白背景无任何美术干扰，品牌识别靠留白", creative: "系列化短剧思维：单支讲一个卖点，长期连载养认知" } },
  { id: "google-parisian-love", title: "Google《Parisian Love》", category: "商业广告", year: "2009", summary: "全片只有搜索框：一个人用搜索完成留学、恋爱、结婚、生子的全部人生节点。", dims: { narrative: "界面即叙事：不拍人脸，只拍他在人生每个关口问了什么", camera: "全程屏幕录制式画面，搜索词就是分镜脚本", sound: "打字声、点击声与钢琴，声音密度随情感推进", creative: "零拍摄成本的概念片：产品界面本身就是演员" } },
  { id: "extra-gum-origami", title: "Extra Gum《Origami》", category: "商业广告", year: "2013", summary: "父亲用口香糖锡纸给女儿折纸鹤，从童年折到她离家上大学，最后一盒纸鹤被发现。", dims: { narrative: "一件小道具贯穿多年：重复动作的情感复利", camera: "同一动作跨年龄匹配剪辑，纸鹤始终是画面锚点", sound: "钢琴极简，留白多于旋律", creative: "包装废料做成情感信物，产品以最轻的方式在场" } },
  { id: "metro-dumb-ways", title: "Metro Trains《Dumb Ways to Die》", category: "商业广告", year: "2012", summary: "铁路安全公益广告做成萌系动画歌曲：一群小怪物用各种蠢方式死去，最后三条才是铁路安全。", dims: { narrative: "先娱乐后说教：安全信息藏在最后一节，前面的荒诞负责传播", camera: "横版卷轴式动画调度，角色排队出场如音乐剧", sound: "洗脑旋律 + 反差萌歌词，歌本身成为独立传播资产", creative: "公益广告的最高境界：观众主动转发一条安全须知" } },
  { id: "lego-movie-ad", title: "LEGO《The Lego Movie》预告式广告", category: "商业广告", year: "2014", summary: "整部电影即广告：乐高把产品变成世界观，让观众为 100 分钟的广告买票。", dims: { narrative: "世界观叙事：规则（一切皆可拼搭）本身就是剧情引擎", vfx: "CG 刻意做成定格质感，连水花与爆炸都是积木颗粒", creative: "内容即产品：电影卖票、玩具卖货、品牌升级一次完成" } },
  { id: "patagonia-footprint", title: "Patagonia 环保议题片", category: "商业广告", year: "2013", summary: "不拍产品线，拍供应链的环境足迹与修复现场，把自家问题摆上台面。", dims: { narrative: "自曝式叙事：先承认自己的污染，再讲补救——可信度来自不护短", camera: "纪录片手持质感，工厂与荒野双线并置", creative: "反消费品牌讲消费克制，立场本身就是最强的品牌资产" } },
  { id: "burberry-kisses", title: "Burberry《Burberry Kisses》", category: "商业广告", year: "2013", summary: "互动广告：用户对着摄像头送出一个吻，封缄成信飞越伦敦送到收信人手里。", dims: { narrative: "用户动作即剧情起点：每个人的吻走一条私人路线", vfx: "手写信 + 城市航拍合成，飞行轨迹按真实地图生成", creative: "把互动机制做成情感仪式而非小游戏，奢侈品牌也玩参与感" } },
  { id: "chipotle-scarecrow", title: "Chipotle《The Scarecrow》", category: "商业广告", year: "2013", summary: "稻草人在工业化食品工厂里日渐麻木，最后回到自家小摊。动画短片 + 配套游戏。", dims: { narrative: "反乌托邦寓言：用一个打工人的觉醒讲食材立场", color: "工厂段冷灰机械色，小摊段暖黄自然光，色彩即立场切换", sound: "翻唱《Pure Imagination》慢速阴郁版，与原曲的甜美反着来", creative: "快餐品牌拍反工业食品片，争议与传播齐飞" } },
  { id: "honda-hands", title: "Honda《Hands》", category: "商业广告", year: "2013", summary: "一双手在桌面上把玩历代本田产品的小模型，捏一捏就变形进化，70 年产品史一镜讲完。", dims: { narrative: "手的独角戏：变形衔接即时间线，产品史变成魔术", camera: "固定俯拍单镜头，所有变化发生在桌面方寸之间", vfx: "实拍模型 + 无缝变形合成，衔接点藏在手掌遮挡处", creative: "企业史这种最难拍的题材，用一双手的可爱机关讲完" } },
  { id: "blade-runner-2049", title: "《银翼杀手 2049》", category: "电影", year: "2017", summary: "丹尼斯·维伦纽瓦执导、罗杰·狄金斯摄影的科幻续作：雾、霓虹与废墟里的复制人叙事。", dims: { narrative: "慢节奏沉浸叙事：信息靠环境与沉默释放，不靠台词解释", camera: "极简构图与缓慢推移，人物常被环境吞没——孤独感的视觉语法", color: "橙黄废墟、粉紫雾霾、冷青城市：每个区域一种单色统治", sound: "低频轰鸣的环境声场，音乐与音效边界消失", vfx: "实景搭建 + 微缩 + CG 扩展，质感统一在雾与光里" } },
  { id: "in-the-mood-for-love", title: "《花样年华》", category: "电影", year: "2000", summary: "王家卫：两个被背叛的人在 60 年代香港的楼梯与面摊间错过彼此。", dims: { narrative: "克制叙事：关键事件全部发生在画外，观众只看见余波", camera: "门框、镜面、走廊构成的框中框构图，偷窥感与距离感并存", color: "浓绿、暗红与旗袍花色的高饱和怀旧色，烟雾与雨夜加深质感", sound: "《Yumeji's Theme》圆舞曲反复出现，重复即命运感", creative: "把「没有发生」拍成最强的发生——留白作为叙事主引擎" } },
  { id: "wandering-earth", title: "《流浪地球》", category: "电影", year: "2019", summary: "郭帆执导：人类带着地球逃离太阳系，行星发动机与地下城的工业美学。", dims: { narrative: "集体主义救援叙事：主角是系统与群像，个人线嵌进工程线", camera: "大量工业全景建立尺度，人物镜头压回中近景保持压迫感", color: "冰蓝地表与橙红发动机火焰的冷暖对冲", vfx: "重工业实景搭建 + CG 扩展，机械结构遵守工程逻辑", sound: "警报、机械轰鸣与无线电人声构成的声音层级" } },
  { id: "pacific-rim", title: "《环太平洋》", category: "电影", year: "2013", summary: "吉尔莫·德尔·托罗：巨型机甲与怪兽在雨夜港口贴身肉搏。", dims: { narrative: "双人共驾设定把机甲戏变成关系戏：同步率即人物关系", camera: "低角度仰拍 + 雨幕，机位常放在被波及的地面视角放大体量", color: "雨夜青蓝底色 + 机甲警示橙，能量光是画面唯一高饱和", vfx: "重量感优先：动作宁可慢而沉，惯性、水花与碎裂全按物理来", sound: "金属应力声与低频脚步，机甲每一步都有声音重量" } },
  { id: "apple-logo-evolution", title: "Apple LOGO 演绎（彩虹条纹→极简）", category: "LOGO 演绎", year: "1977–", summary: "从牛顿插图到彩虹咬痕再到单色极简：LOGO 随品牌阶段不断做减法。", dims: { narrative: "品牌史叙事：每次改版都对应一次产品定位迁移", color: "彩虹条纹（亲和）→ 纯黑/银灰（专业与高端）的色彩收敛", creative: "演绎手法：让 LOGO 经历品牌大事记，形变点藏在转场遮挡处" } },
  { id: "google-doodle", title: "Google Doodle 动态演绎", category: "LOGO 演绎", year: "1998–", summary: "搜索首页 LOGO 随节日与纪念日变装：字母本身变成画布与角色。", dims: { narrative: "字母叙事：每个字母承担一个动作或道具，合起来是一个小故事", creative: "把品牌资产做成内容日历：不变的是位置与识别，变的是全部表现" } },
  { id: "netflix-ta-dum", title: "Netflix《Ta-dum》片头演绎", category: "LOGO 演绎", year: "2019", summary: "红 N 展开成光谱色带穿过剧集世界，配标志性两声音效。", dims: { camera: "一镜穿入：从 LOGO 平面冲进立体光谱隧道", color: "红为起点展开全光谱——暗示内容库的丰富度", sound: "两声 Ta-dum 先于画面成为识别资产，声音 LOGO 与视觉同步设计", creative: "片头即品牌宣言：3 秒内讲清「这里有所有故事」" } },
  { id: "paper-planes-short", title: "短片《Paperman》（迪士尼）", category: "短片", year: "2012", summary: "黑白都市里，纸飞机替男女主角传情。手绘与 CG 结合的无对白短片。", dims: { narrative: "无对白叙事：一件信物（纸飞机）的执着代替全部台词", camera: "跟随纸飞机的主观穿梭镜头把两个空间缝在一起", color: "全片黑白灰，只有一抹红（口红印）——色彩配额制", creative: "奥斯卡短片的结构范本：设定一句话、情感一条线、结尾一回收" } },
  { id: "bao-short", title: "短片《包宝宝》（皮克斯）", category: "短片", year: "2018", summary: "华裔母亲包的包子活了过来，母子关系用食物隐喻讲完。", dims: { narrative: "隐喻叙事：不敢直说的亲子话題，借一个包子全部讲完", camera: "餐桌尺度的微观镜头语言，蒸汽与油光都是情感介质", sound: "无对白，厨房声响与配乐承担全部情绪", creative: "文化符号（包子）+ 普世情感（空巢）的双层结构" } },
  { id: "coke-security-cameras", title: "Coca-Cola《Security Cameras》", category: "其他", year: "2012", summary: "全片由监控摄像头画面剪成：偷车贼之外，监控还拍下了拥抱、接吻与助人。", dims: { narrative: "视角反转：拍坏事的镜头里全是好事，素材立场决定结论", camera: "全部使用监控机位与画质，低清本身成为真实感证据", creative: "零拍摄、纯剪辑立意：换个看法，同一世界完全不同" } },
  { id: "dumb-ways-game", title: "《Dumb Ways to Die》衍生游戏与翻唱生态", category: "其他", year: "2013", summary: "广告歌走红后衍生手游与无数翻唱，安全宣传变成流行文化。", dims: { narrative: "留出可二创的结构：角色与死法都可替换，观众自己续写", sound: "旋律简单到可以被任何人翻唱改编——传播设计的一部分", creative: "把广告当开源作品运营：资产越被玩，信息传得越远" } },
  { id: "bbc-planets-trailer", title: "BBC《Planet Earth II》预告", category: "其他", year: "2016", summary: "鬣蜥逃蛇群一段走红全球：纪录片预告剪出动作片节奏。", dims: { narrative: "单场戏完整弧线：被围、绝境、反杀、脱险，90 秒微型动作片", camera: "地面贴身跟拍把爬行动物拍出主角感，慢镜只用在绝境一刻", sound: "配乐按动作片节拍点剪，静默留给最危险的一秒", creative: "纪录片营销的启示：找到全片最戏剧的一场戏，完整地给" } },
  { id: "japan-rail-omotenashi", title: "JR 东日本新干线清洁队纪实短片", category: "其他", year: "2015", summary: "7 分钟清扫一列新干线的「新干线剧场」，清洁员的动作被拍成舞蹈。", dims: { narrative: "工序叙事：把重复劳动按仪式感重组，平凡工作获得尊严感", camera: "对称构图与定机位段落，动作整齐度自己产生美感", sound: "现场声节奏化：脚步、擦拭、关门声踩成拍点", creative: "服务业品牌片的范式：不讲口号，讲一双手的专业" } },
];

export const PROMPT_LIBRARY: PromptTemplate[] = [
  { title: "电影感人像", category: "人像", target: "image", prompt: "电影感人像摄影，年轻女性站在雨后的街道，霓虹灯光映在湿润地面上，浅景深，85mm 镜头，柔和的蓝橙色调，细腻胶片颗粒" },
  { title: "职业形象照", category: "人像", target: "image", prompt: "专业职业形象照，商务人士穿深色西装，纯灰色背景，柔和的棚拍光线，正面半身构图，表情自信自然，高清细节" },
  { title: "复古港风", category: "人像", target: "image", prompt: "复古港风写真，90 年代香港街景，暖黄色路灯，胶片质感，微微过曝的高光，怀旧氛围" },
  { title: "山间云海", category: "风景", target: "image", prompt: "清晨山间云海，金色阳光洒在层叠的山峦上，云雾在山谷间流动，航拍视角，大气磅礴，国家地理风格" },
  { title: "海边日落", category: "风景", target: "image", prompt: "海边日落，橙红色晚霞铺满天空，海浪轻拍沙滩，远处有灯塔剪影，画面宁静治愈，超广角构图" },
  { title: "雪夜小镇", category: "风景", target: "image", prompt: "雪夜北欧小镇，木屋亮着暖黄灯光，雪花缓缓飘落，街道空无一人，童话般的宁静氛围" },
  { title: "香水广告图", category: "产品", target: "image", prompt: "高端香水广告图，玻璃瓶身立于大理石台面，水花在瓶身周围凝固飞溅，柔和的侧光，奢华简约构图，商业摄影" },
  { title: "手表特写", category: "产品", target: "image", prompt: "机械手表微距特写，金属表盘纹理清晰，齿轮结构精密，黑色背景，戏剧性打光，奢侈品广告风格" },
  { title: "咖啡产品图", category: "产品", target: "image", prompt: "咖啡产品摄影，一杯拉花拿铁放在木质桌上，旁边散落咖啡豆，晨光从窗边洒入，温暖治愈的生活气息" },
  { title: "吉卜力风插画", category: "插画", target: "image", prompt: "吉卜力风格插画，乡间小路两旁是盛开的向日葵，蓝天白云，少女骑着自行车，画面清新明亮，手绘质感" },
  { title: "水墨国风", category: "插画", target: "image", prompt: "中国水墨画风格，远山近水，渔翁独坐小舟，留白构图，淡墨渲染，意境悠远" },
  { title: "扁平插画", category: "插画", target: "image", prompt: "扁平矢量插画，城市街角的咖啡馆，明亮的撞色配色，几何造型，现代 UI 插画风格" },
  { title: "未来建筑", category: "建筑", target: "image", prompt: "未来主义建筑，流线型白色曲面大楼，周围是空中花园，蓝天映衬，建筑摄影，极简科幻感" },
  { title: "日式庭院", category: "建筑", target: "image", prompt: "日式枯山水庭院，白沙与青石，枫树红叶点缀，阳光透过竹帘，宁静禅意，建筑摄影" },
  { title: "拉面特写", category: "美食", target: "image", prompt: "日式拉面特写，热气腾腾，溏心蛋切面诱人，筷子夹起面条，暖色调灯光，美食摄影，食欲感强" },
  { title: "法式甜点", category: "美食", target: "image", prompt: "法式甜点摆盘，马卡龙与莓果塔，粉色系配色，精致优雅，柔和自然光，美食杂志风格" },
  { title: "橘猫特写", category: "动物", target: "image", prompt: "橘猫特写，趴在窗台晒太阳，毛发细节清晰，眼神慵懒，午后暖阳，治愈系宠物摄影" },
  { title: "雪地狐狸", category: "动物", target: "image", prompt: "雪地里的赤狐，回头望向镜头，雪花落在毛发上，冬季森林背景，野生动物摄影大赛风格" },
  { title: "城市延时", category: "视频", target: "video", prompt: "城市延时摄影，车流光轨划过夜空，高楼灯火闪烁，镜头缓慢向前推进" },
  { title: "海浪慢镜", category: "视频", target: "video", prompt: "慢镜头海浪拍打礁石，水花飞溅，夕阳逆光，镜头轻微环绕" },
  ...SHORT_DRAMA_STYLES.map((s) => ({
    title: s.title,
    category: "短剧风格",
    target: "image" as const,
    prompt: s.prompt,
  })),
  ...CAMERA_MOVES.map((s) => ({
    title: s.title,
    category: "运镜",
    target: "video" as const,
    prompt: s.prompt,
  })),
];
