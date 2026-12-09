// 无限画布 — app shell: project bar, tool dock, canvas, panels.
// Muse is the AI backend for every generation; there is no API-key config.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { setFailureNoticeText } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../server/src/actions";
import { Canvas } from "./Canvas";
import {
AssistantPanel,
AssetsPanel,
CasesPanel,
DramaPanel,
GalleryPanel,
IdentityPanel,
InteractivePanel,
LibraryPanel,
ManualPanel,
MusicOverlay,
PanOverlay,
PipelinePanel,
PluginsPanel,
StudioPanel,
type AssistantSuggestion,
type KeyframeRef,
} from "./panels";
import { PrevizOverlay } from "./previz";
import {
EMPTY_GRAPH,
PLUGIN_KINDS,
PLUGIN_META,
REVERSE_TIER_LABELS,
SEAM_LABELS,
SEAM_PROMPT_SUFFIX,
applySafetyTranslation,
combatSegmentIssues,
effectivePrompt,
makeNode,
parseGraph,
parseManual,
resolveUpstreamImage,
resolveUpstreamImages,
snapSegmentSec,
uid, urlToJpegBase64,
type CanvasNode,
type EpisodeManual,
type Graph,
type ManualShot,
type IdentityRef,
type InteractiveStory,
type NodeType,
type PluginKind,
type PortraitBox,
type ReverseTier,
type ShortFilmPlan,
type Storyboard,
type WorkflowPlan
} from "./model";
import {
buildFrameSheet,
captureFrameBlob,
sampleTimelineFrames,
extractAudioBlob,
formatSeconds,
loadVideo,
} from "./media-tools";
import { uploadBlobAsAsset as uploadBlobChunked } from "./upload";

setFailureNoticeText((error) => {
  const msg = error instanceof Error ? error.message : "";
  // Server messages written for this UI are already Chinese — keep them.
  if (/[一-鿿]/.test(msg)) return msg;
  return "操作失败，请稍后重试";
});

type PanelKind =
  | "assistant"
  | "plugins"
  | "pipeline"
  | "drama"
  | "manual"
  | "studio"
  | "identity"
  | "interactive"
  | "assets"
  | "gallery"
  | "library"
  | "cases"
  | null;

type Identity = ApiResponse<typeof api, "listIdentities">["identities"][number];

const FIELDS = actionFields<typeof Actions>();

const ACTIVE_KEY = "wxhb:activeProjectId";

/** How many node generations may run at the same time in a batch.
 *  Every node is an independent task (its own server action / spawned
 *  agent job), so batches fan out instead of queuing one-by-one; the cap
 *  only keeps a huge storyboard from firing dozens of simultaneous
 *  model calls at once. */
const PARALLEL_GENERATION_LIMIT = 6;

// Some in-app webviews block localStorage (privacy mode, storage disabled):
// a bare localStorage call throws and takes the whole first render down with
// it, leaving a blank page. Every access goes through these guards so a
// blocked store degrades to "no remembered canvas" instead of a crash.
function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storageSet(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable — the app keeps working without persistence
  }
}
function storageRemove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // storage unavailable — nothing to remove
  }
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : "操作失败，请重试";
}

/** The server's cancelJob writes exactly this reason onto the job row;
 *  pollers tag the errors they throw from it so flows can tell a user
 *  cancellation apart from a genuine generation failure. */
const JOB_CANCELLED_REASON = "已取消";

function isCancelledError(e: unknown): boolean {
  if (
    e instanceof Error &&
    (e as Error & { cancelled?: unknown }).cancelled === true
  ) {
    return true;
  }
  return errText(e) === JOB_CANCELLED_REASON;
}

/** v67: cap a single awaited call so a call that NEVER returns cannot
 *  freeze the segmented round (or any other flow that opts in). The
 *  underlying request is not cancelled — it is abandoned client-side;
 *  server-side work it started keeps its own completion paths (job
 *  rows, the face-swap claim expiry, server node write-backs). The
 *  rejection is tagged so callers can tell "this one call timed out"
 *  apart from a real failure via isTimeoutError. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      const err = new Error(
        `等待超时：${Math.round(ms / 1000)} 秒内没有返回，已放弃这次等待`,
      ) as Error & { wxhbTimeout?: boolean };
      err.wxhbTimeout = true;
      reject(err);
    }, ms);
    p.then(
      (v) => {
        window.clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        window.clearTimeout(timer);
        reject(e instanceof Error ? e : new Error(errText(e)));
      },
    );
  });
}

function isTimeoutError(e: unknown): boolean {
  return (
    e instanceof Error &&
    (e as Error & { wxhbTimeout?: unknown }).wxhbTimeout === true
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() =>
    storageGet(ACTIVE_KEY),
  );
  const [graph, setGraph] = useState<Graph>(EMPTY_GRAPH);
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelKind>(null);
  const [previzOpen, setPrevizOpen] = useState(false);
  // Portrait-cell picker: which video node is picking, on which reference
  // image node. The picked box is stored on the video node itself.
  const [portraitPick, setPortraitPick] = useState<{
    videoNodeId: string;
    refNodeId: string;
  } | null>(null);
  // Camera-move fallback studio target (a still image node or a pipeline
  // keyframe): the overlay renders a pan/zoom clip from its pixels.
  // sourceNote says what the panned image actually IS — for a character
  // card node it is the card's cropped portrait cell, never the card.
  const [panTarget, setPanTarget] = useState<{
    url: string;
    title: string;
    sourceNote?: string;
  } | null>(null);
  const [past, setPast] = useState<Graph[]>([]);
  const [future, setFuture] = useState<Graph[]>([]);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(false);
  const [trackedJobs, setTrackedJobs] = useState<Record<string, string>>({});
  const [topError, setTopError] = useState<string | null>(null);

  const graphRef = useRef(graph);
  graphRef.current = graph;
  const lastSavedJsonRef = useRef<string>("");
  const saveTimerRef = useRef<number | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  /* ---------- projects ---------- */

  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.listProjects({}),
  });

  const createProject = useMutation({
    mutationFn: (name: string) => api.createProject({ name }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setActiveProjectId(data.id);
      storageSet(ACTIVE_KEY, data.id);
    },
    onError: (e) => setTopError(errText(e)),
  });

  // First run: make sure there is a canvas to open.
  useEffect(() => {
    if (projects.data && projects.data.projects.length === 0 && !createProject.isPending) {
      createProject.mutate("我的画布");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects.data]);

  useEffect(() => {
    if (!projects.data) return;
    const list = projects.data.projects;
    if (list.length > 0 && (!activeProjectId || !list.some((p) => p.id === activeProjectId))) {
      const first = list[0]!;
      setActiveProjectId(first.id);
      storageSet(ACTIVE_KEY, first.id);
    }
  }, [projects.data, activeProjectId]);

  const project = useQuery({
    queryKey: ["project", activeProjectId],
    queryFn: () => api.getProject({ id: activeProjectId! }),
    enabled: !!activeProjectId,
  });

  // Load the graph once per project switch.
  useEffect(() => {
    if (!project.data || project.data.id !== activeProjectId) return;
    if (loadedProjectId === project.data.id) return;
    const parsed = parseGraph(project.data.graphJson);
    // Layout repair: a video node's fixed chrome （台词/配音、生成行、抽帧
    // 与插件两行工具） needs ≈470px; canvases saved before the media
    // plugins existed can hold shorter video nodes whose bottom rows
    // would be clipped by the card's overflow. Grow only the height,
    // only when smaller — positions and content are untouched.
    const g: Graph = {
      ...parsed,
      nodes: parsed.nodes.map((n) =>
        n.type === "video" && n.h < 470 ? { ...n, h: 470 } : n,
      ),
    };
    setGraph(g);
    graphRef.current = g;
    lastSavedJsonRef.current = JSON.stringify(g);
    setLoadedProjectId(project.data.id);
    setSelectedId(null);
    setSelectedEdgeId(null);
    setConnectFrom(null);
    setPast([]);
    setFuture([]);
    setTrackedJobs({});
  }, [project.data, activeProjectId, loadedProjectId]);

  // Re-attach to jobs that were running when the page was closed.
  const activeJobs = useQuery({
    queryKey: ["activeJobs", activeProjectId],
    queryFn: () => api.listActiveJobs({ projectId: activeProjectId! }),
    enabled: !!activeProjectId && loadedProjectId === activeProjectId,
  });
  useEffect(() => {
    if (!activeJobs.data || loadedProjectId !== activeProjectId) return;
    setGraph((g) => {
      let next = g;
      for (const job of activeJobs.data.jobs) {
        const node = next.nodes.find((n) => n.id === job.nodeId);
        if (node && node.status !== "queued") {
          next = {
            ...next,
            nodes: next.nodes.map((n) =>
              n.id === job.nodeId
                ? { ...n, status: "queued" as const, jobId: job.id, statusNote: null }
                : n,
            ),
          };
        }
      }
      return next;
    });
    setTrackedJobs((prev) => {
      const merged = { ...prev };
      for (const job of activeJobs.data.jobs) merged[job.id] = job.nodeId;
      return merged;
    });
  }, [activeJobs.data, activeProjectId, loadedProjectId]);

  /* ---------- graph editing ---------- */

  const applyGraph = useCallback((next: Graph, history: boolean) => {
    // The ref must move NOW, synchronously: several flows place a
    // result node and immediately patch the source node's status in
    // the same tick, and patchNode builds on graphRef. Deferring the
    // ref update into the setGraph updater let that patch rebuild the
    // graph from the pre-placement state — the placed node vanished
    // while its "已放到右侧" status note survived.
    if (history) {
      setPast((p) => [...p.slice(-79), graphRef.current]);
      setFuture([]);
    }
    graphRef.current = next;
    setGraph(next);
  }, []);

  const pushHistory = useCallback((snapshot: Graph) => {
    setPast((p) => [...p.slice(-79), snapshot]);
    setFuture([]);
  }, []);

  const undo = useCallback(() => {
    setPast((p) => {
      const prev = p[p.length - 1];
      if (!prev) return p;
      setFuture((f) => [graphRef.current, ...f].slice(0, 80));
      setGraph(prev);
      graphRef.current = prev;
      return p.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((f) => {
      const nxt = f[0];
      if (!nxt) return f;
      setPast((p) => [...p.slice(-79), graphRef.current]);
      setGraph(nxt);
      graphRef.current = nxt;
      return f.slice(1);
    });
  }, []);

  // Debounced autosave.
  useEffect(() => {
    if (!activeProjectId || loadedProjectId !== activeProjectId) return;
    const json = JSON.stringify(graph);
    if (json === lastSavedJsonRef.current) return;
    setSaveState("saving");
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      api
        .saveProject({ id: activeProjectId, graphJson: json })
        .then(() => {
          lastSavedJsonRef.current = json;
          setSaveState("saved");
        })
        .catch(() => setSaveState("error"));
    }, 900);
  }, [graph, activeProjectId, loadedProjectId]);

  const patchNode = useCallback(
    (nodeId: string, partial: Partial<CanvasNode>) => {
      const g = graphRef.current;
      applyGraph(
        {
          ...g,
          nodes: g.nodes.map((n) => (n.id === nodeId ? { ...n, ...partial } : n)),
        },
        false,
      );
    },
    [applyGraph],
  );

  const addNodeAtCenter = useCallback(
    (type: NodeType, text = ""): CanvasNode => {
      const g = graphRef.current;
      const cx = (window.innerWidth / 2 - g.viewport.x) / g.viewport.k - 150;
      const cy = (window.innerHeight / 2 - g.viewport.y) / g.viewport.k - 120;
      const jitter = (g.nodes.length % 5) * 36;
      const node = makeNode(type, cx + jitter, cy + jitter, text);
      applyGraph({ ...g, nodes: [...g.nodes, node] }, true);
      setSelectedId(node.id);
      return node;
    },
    [applyGraph],
  );

  /** Place one of the four media plugins on the canvas as a plugin node
   *  (draggable / wireable, exactly like the other node types). */
  const addPluginNodeAt = useCallback(
    (kind: PluginKind, x: number, y: number): CanvasNode => {
      const g = graphRef.current;
      const node = makeNode("plugin", x, y, "", kind);
      applyGraph({ ...g, nodes: [...g.nodes, node] }, true);
      setSelectedId(node.id);
      return node;
    },
    [applyGraph],
  );

  const addPluginNodeAtCenter = useCallback(
    (kind: PluginKind): CanvasNode => {
      const g = graphRef.current;
      const cx = (window.innerWidth / 2 - g.viewport.x) / g.viewport.k - 150;
      const cy = (window.innerHeight / 2 - g.viewport.y) / g.viewport.k - 120;
      const jitter = (g.nodes.length % 5) * 36;
      return addPluginNodeAt(kind, cx + jitter, cy + jitter);
    },
    [addPluginNodeAt],
  );

  const deleteNode = useCallback(
    (id: string) => {
      const g = graphRef.current;
      applyGraph(
        {
          ...g,
          nodes: g.nodes.filter((n) => n.id !== id),
          edges: g.edges.filter((e) => e.from !== id && e.to !== id),
        },
        true,
      );
      if (selectedId === id) setSelectedId(null);
      if (connectFrom === id) setConnectFrom(null);
    },
    [applyGraph, selectedId, connectFrom],
  );

  const onPortClick = useCallback(
    (nodeId: string, side: "in" | "out") => {
      if (side === "out") {
        setConnectFrom((cur) => (cur === nodeId ? null : nodeId));
        return;
      }
      if (!connectFrom || connectFrom === nodeId) return;
      const g = graphRef.current;
      if (!g.edges.some((e) => e.from === connectFrom && e.to === nodeId)) {
        applyGraph(
          { ...g, edges: [...g.edges, { id: uid(), from: connectFrom, to: nodeId }] },
          true,
        );
      }
      setConnectFrom(null);
    },
    [applyGraph, connectFrom],
  );

  /* ---------- generation ---------- */

  const failNode = useCallback(
    (nodeId: string, e: unknown) =>
      patchNode(nodeId, { status: "error", statusNote: errText(e), jobId: null }),
    [patchNode],
  );

  const generateImage = useMutation({
    mutationFn: async (vars: { node: CanvasNode }) => {
      const g = graphRef.current;
      const prompt = effectivePrompt(g, vars.node);
      if (!prompt) throw new Error("先写提示词，或把一个提示词节点连到这个节点");
      // EVERY image wired into the node travels (v70): the old
      // single-reference lookup passed only the first wired image, so
      // a node wired with a face + a costume + a pose + a depth map
      // generated from the pose alone — the face and the costume the
      // user had wired in never reached the image tool and the result
      // invented both (user's real canvas, 2026-11-28).
      const resolvedAll = resolveUpstreamImages(g, vars.node);
      const refs = resolvedAll.refs;
      const ref = refs[0] ?? null;
      if (!ref && resolvedAll.pendingImages.length > 0) {
        const pending = resolvedAll.pendingImages[0];
        throw new Error(
          `连线里有图片节点「${pending?.title ?? ""}」但它还没有图片——先让它生成图片，或断开这条连线再生成`,
        );
      }
      const keyed = refs
        .filter(
          (r): r is CanvasNode & { blobKey: string } => r.blobKey !== null,
        )
        .slice(0, 6);
      if (keyed.length > 0) {
        // 参考图直传通道：连了参考图（角色卡模板 / 普通参考图）的图片
        // 节点一律走直传——参考图原图直接作图片输入，不再先被 vision
        // 模型翻译成文字提示词。文字转述正是角色卡出图不像的根源：
        // 裙色漂移、服装细节丢失，转述出的敏感词还会让出图被拒。
        // 服务端起代理任务直传出图，这里轮询到任务完成。
        const started = await api.generateImageDirect({
          projectId: activeProjectId!,
          nodeId: vars.node.id,
          prompt,
          referenceBlobKeys: keyed.map((r) => r.blobKey),
          referenceLabels: keyed.map((r) =>
            (r.text.trim() || r.title).slice(0, 200),
          ),
          orientation: vars.node.aspect,
        });
        // Wired images that could NOT travel are named on the node,
        // never silently dropped: references past the per-generation
        // cap or without a stored file, and wired image nodes that
        // hold no image yet.
        const skippedNotes: string[] = [];
        if (refs.length > keyed.length) {
          skippedNotes.push(
            `另有 ${refs.length - keyed.length} 张连入参考图超过单次上限或没有本地文件，未传入`,
          );
        }
        if (resolvedAll.pendingImages.length > 0) {
          skippedNotes.push(
            `另有 ${resolvedAll.pendingImages.length} 张连入的图片节点还没有图片，未传入（${resolvedAll.pendingImages.map((p) => p.title).join("、")}）`,
          );
        }
        const skippedNote =
          skippedNotes.length > 0 ? skippedNotes.join("；") : null;
        // 直传出图（含服务端拒收阶梯重试）跑完才算完成，给足时间。
        const deadline = Date.now() + 20 * 60 * 1000;
        for (;;) {
          await new Promise((r) => setTimeout(r, 4000));
          const { job } = await api.getJob({ jobId: started.jobId });
          if (job.status === "done") {
            if (!job.resultBlobKey || !job.resultUrl) {
              throw new Error("生成完成了但没拿到图片，请重试");
            }
            return {
              assetId: "",
              blobKey: job.resultBlobKey,
              url: job.resultUrl,
              note:
                [started.note, job.note, skippedNote]
                  .filter(Boolean)
                  .join("；") || null,
            };
          }
          if (job.status === "error") {
            throw new Error(job.error || "参考图直传生成失败");
          }
          if (Date.now() > deadline) {
            throw new Error(
              "出图超时：后台任务还没完成。稍后成品会出现在素材库里，可从素材库放回画布",
            );
          }
        }
      }
      let referenceJpegBase64: string | undefined;
      if (ref?.url) {
        referenceJpegBase64 = await urlToJpegBase64(ref.url).catch(
          () => undefined,
        );
      }
      return api.generateImage({
        projectId: activeProjectId!,
        prompt,
        orientation: vars.node.aspect,
        referenceJpegBase64,
      });
    },
    onSuccess: (data, vars) => {
      patchNode(vars.node.id, {
        blobKey: data.blobKey,
        url: data.url,
        mediaKind: "image",
        status: "idle",
        statusNote: data.note,
        jobId: null,
      });
      queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
    },
    onError: (e, vars) => failNode(vars.node.id, e),
  });

  const startJob = useMutation({
    mutationFn: async (vars: {
      node: CanvasNode;
      kind: "video" | "image-edit";
      prompt: string;
      referenceJpegBase64?: string;
      referenceBlobKey?: string;
      dialogue?: string;
      voiceLang?: CanvasNode["voiceLang"];
      voiceMode?: CanvasNode["voiceMode"];
      portraitBox?: PortraitBox | null;
      /** Segmented flow: force this character's card template onto the
       *  job (the reference is the segment keyframe, not the card). */
      templateIdentityId?: string;
      templateBlobKey?: string;
      /** Hard clip-length target (seconds), enforced server-side. */
      durationSec?: number;
      /** Client knew a reference was wired; used to word the node note. */
      expectReference?: boolean;
    }) =>
      api.startGenerationJob({
        projectId: activeProjectId!,
        nodeId: vars.node.id,
        kind: vars.kind,
        prompt: vars.prompt,
        referenceJpegBase64: vars.referenceJpegBase64,
        referenceBlobKey: vars.referenceBlobKey,
        dialogue: vars.dialogue,
        voiceLang: vars.voiceLang,
        voiceMode: vars.voiceMode,
        portraitBox: vars.portraitBox ?? undefined,
        templateIdentityId: vars.templateIdentityId,
        templateBlobKey: vars.templateBlobKey,
        durationSec: vars.durationSec,
        // The video node's 画幅 drives the first-frame orientation
        // lock server-side (v32): the card's portrait crop is cropped
        // to face the same way as the video, never the other way.
        orientation: vars.kind === "video" ? vars.node.aspect : undefined,
      }),
    onSuccess: (data, vars) => {
      const parts: string[] = [];
      if (vars.kind === "video") {
        if (data.cropApplied)
          parts.push(
            data.cropsUsed.length > 0
              ? `已从角色卡按位置裁出并传入：${data.cropsUsed.join("、")}（原图裁切，非重绘）`
              : "已从角色卡按位置裁出特写肖像格作首帧（原图裁切，非重绘）",
          );
        else if (data.needsPortraitPick)
          parts.push(
            "参考图是多格角色卡，但没取到肖像格，本次未用这张卡——点节点上的「选肖像格」框住特写肖像那一格再生成",
          );
        else if (data.usedReference) parts.push("已用上参考图");
        else if (vars.expectReference) parts.push("参考图读取失败，已按纯文字生成");
        if (data.templateNames.length > 0)
          parts.push(
            `已按「${data.templateNames.join("、")}」的角色卡模板生成（卡图直传作人物模板）`,
          );
        if (data.templateImages > 0)
          parts.push(`已附角色卡模板图 ${data.templateImages} 张作图片输入`);
        if (data.faceRefs > 0)
          parts.push(
            `专用脸部参考已排第一位传入（共 ${data.faceRefs} 张：高清特写肖像＋头部多角度），视频以首帧为锚点图生视频、提示词带锁脸指令`,
          );
        if (data.cropApplied || data.templateNames.length > 0)
          parts.push(
            "服装颜色已按角色卡上的实际配色写进视频提示词锁定（面料格高清裁片作颜色参考，不提亮、不改鲜亮经典配色）",
          );
        if (data.templateLibraryEmpty)
          parts.push(
            "本画布模板库是空的：这次一致性只能靠参考图本身——先在「模板库」登记角色并生成角色卡，之后生成视频会把角色卡作为人物模板直传",
          );
      }
      patchNode(vars.node.id, {
        status: "queued",
        jobId: data.jobId,
        statusNote: parts.length > 0 ? parts.join(" · ") : null,
      });
      setTrackedJobs((prev) => ({ ...prev, [data.jobId]: vars.node.id }));
    },
    onError: (e, vars) => failNode(vars.node.id, e),
  });

  const onGenerateImage = useCallback(
    (node: CanvasNode) => {
      patchNode(node.id, { status: "busy", statusNote: null });
      generateImage.mutate({ node });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode],
  );

  const onEditImage = useCallback(
    async (node: CanvasNode) => {
      const g = graphRef.current;
      const instruction = effectivePrompt(g, node);
      if (!instruction) {
        patchNode(node.id, {
          status: "error",
          statusNote: "改图前先在上方写清改图要求（或连一个提示词节点）",
        });
        return;
      }
      if (!node.url) return;
      patchNode(node.id, { status: "busy", statusNote: null });
      try {
        const referenceJpegBase64 = await urlToJpegBase64(node.url);
        startJob.mutate({
          node,
          kind: "image-edit",
          prompt: instruction,
          referenceJpegBase64,
        });
      } catch (e) {
        failNode(node.id, e);
      }
    },
    [patchNode, startJob, failNode],
  );

  /** DramaClaw 图片工具箱：用固定预设要求改图（扩图 / 重打光 / 多视角 /
   *  高清化），走与「改图」相同的后台任务通道。 */
  const onQuickEditImage = useCallback(
    async (node: CanvasNode, instruction: string) => {
      if (!node.url) return;
      patchNode(node.id, { status: "busy", statusNote: null });
      try {
        const referenceJpegBase64 = await urlToJpegBase64(node.url);
        startJob.mutate({
          node,
          kind: "image-edit",
          prompt: instruction,
          referenceJpegBase64,
        });
      } catch (e) {
        failNode(node.id, e);
      }
    },
    [patchNode, startJob, failNode],
  );

  /** 反推提示词（三档：简洁中文 / 完整中文 / 英文详细）：看图生成一条
   *  提示词文本节点，放在原图左侧并连线。 */
  const reversePrompt = useMutation({
    mutationFn: async (vars: { node: CanvasNode; tier: ReverseTier }) => {
      if (vars.node.blobKey) {
        return api.reversePrompt({
          imageBlobKey: vars.node.blobKey,
          tier: vars.tier,
        });
      }
      const referenceJpegBase64 = await urlToJpegBase64(vars.node.url!);
      return api.reversePrompt({
        imageJpegBase64: referenceJpegBase64,
        tier: vars.tier,
      });
    },
    onSuccess: (data, vars) => {
      const g = graphRef.current;
      const src = g.nodes.find((n) => n.id === vars.node.id) ?? vars.node;
      const node = makeNode("text", src.x - 340, src.y, data.prompt);
      node.title = `反推提示词 · ${REVERSE_TIER_LABELS[vars.tier]}`;
      applyGraph(
        {
          ...g,
          nodes: [...g.nodes, node],
          edges: [...g.edges, { id: uid(), from: node.id, to: src.id }],
        },
        true,
      );
      patchNode(src.id, {
        status: "idle",
        statusNote: `反推提示词（${REVERSE_TIER_LABELS[vars.tier]}档）已放到左侧`,
      });
      setSelectedId(node.id);
    },
    onError: (e, vars) => failNode(vars.node.id, e),
  });

  const onReversePromptTier = useCallback(
    (node: CanvasNode, tier: ReverseTier) => {
      if (!node.url) return;
      patchNode(node.id, {
        status: "busy",
        statusNote: `正在反推提示词（${REVERSE_TIER_LABELS[tier]}档）…`,
      });
      reversePrompt.mutate({ node, tier });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode],
  );

  /* ---------- 四个媒体插件：抽帧 / 抽帧表 / 提取音频 / 时间轴逆推 / 配乐 ----------
     抽帧、抽帧表、提取音频全部在浏览器本地完成（解码、定位、合成），不走
     模型；只有时间轴逆推把浏览器抽好的逐秒帧发给 Muse 逐条描述。 */

  /** Place a finished media result as a new node right of its source,
   *  wired source → result. Returns the created node. */
  const placeResultNode = useCallback(
    (
      source: CanvasNode,
      type: NodeType,
      init: Partial<CanvasNode>,
    ): CanvasNode => {
      const g = graphRef.current;
      const src = g.nodes.find((n) => n.id === source.id) ?? source;
      const node = makeNode(type, src.x + src.w + 48, src.y, "");
      Object.assign(node, init);
      // Consecutive results for the same source would otherwise stack
      // on the exact same spot and hide each other; cascade downward
      // until the new node's box no longer overlaps any existing node
      // in the placement column.
      for (let guard = 0; guard < 40; guard++) {
        const clash = g.nodes.some(
          (n) =>
            Math.abs(n.x - node.x) < node.w &&
            node.y < n.y + n.h &&
            node.y + node.h > n.y,
        );
        if (!clash) break;
        node.y += 56;
      }
      applyGraph(
        {
          ...g,
          nodes: [...g.nodes, node],
          edges: [...g.edges, { id: uid(), from: src.id, to: node.id }],
        },
        true,
      );
      setSelectedId(node.id);
      return node;
    },
    [applyGraph],
  );

  const uploadBlobAsAsset = useCallback(
    async (
      blob: Blob,
      kind: "image" | "video" | "audio",
      prompt: string,
    ) => uploadBlobChunked(blob, activeProjectId!, kind, prompt),
    [activeProjectId],
  );

  const onExtractFrame = useCallback(
    async (node: CanvasNode, timeSec: number, label: string) => {
      if (!node.url || !activeProjectId) return;
      patchNode(node.id, { status: "busy", statusNote: `正在抽帧（${label}）…` });
      try {
        const loaded = await loadVideo(node.url);
        let blob: Blob;
        try {
          blob = await captureFrameBlob(loaded, timeSec);
        } finally {
          loaded.dispose();
        }
        const data = await uploadBlobAsAsset(
          blob,
          "image",
          `抽帧 ${label} · ${node.title}`,
        );
        placeResultNode(node, "image", {
          blobKey: data.blobKey,
          url: data.url,
          mediaKind: "image",
          title: `${label} · ${node.title}`.slice(0, 40),
          statusNote: `从视频「${node.title}」${label}处抽出的一帧`,
        });
        patchNode(node.id, {
          status: "idle",
          statusNote: `已抽出 ${label} 的一帧，放在右侧`,
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
      } catch (e) {
        failNode(node.id, e);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId, uploadBlobAsAsset, placeResultNode],
  );

  const onExtractFrameSheet = useCallback(
    async (node: CanvasNode) => {
      if (!node.url || !activeProjectId) return;
      patchNode(node.id, {
        status: "busy",
        statusNote: "正在生成抽帧表（按秒抽帧拼图）…",
      });
      try {
        const sheet = await buildFrameSheet(node.url);
        const data = await uploadBlobAsAsset(
          sheet.blob,
          "image",
          `抽帧表 · ${node.title}`,
        );
        placeResultNode(node, "image", {
          blobKey: data.blobKey,
          url: data.url,
          mediaKind: "image",
          title: `抽帧表 · ${node.title}`.slice(0, 40),
          w: 560,
          h: 420,
          statusNote: `抽帧表：全长 ${formatSeconds(sheet.duration)} 秒，共 ${sheet.frames} 格，每格 ${formatSeconds(sheet.stepSec)} 秒（≤1 秒）`,
        });
        patchNode(node.id, {
          status: "idle",
          statusNote: `抽帧表已生成（${sheet.frames} 格，每格 ${formatSeconds(sheet.stepSec)} 秒），放在右侧`,
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
      } catch (e) {
        failNode(node.id, e);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId, uploadBlobAsAsset, placeResultNode],
  );

  const onExtractAudio = useCallback(
    async (node: CanvasNode) => {
      if (!node.url || !activeProjectId) return;
      patchNode(node.id, {
        status: "busy",
        statusNote: "正在提取音频（浏览器本地解码音轨）…",
      });
      try {
        const { blob, durationSec } = await extractAudioBlob(node.url);
        const data = await uploadBlobAsAsset(
          blob,
          "audio",
          `音轨 · ${node.title}`,
        );
        placeResultNode(node, "audio", {
          blobKey: data.blobKey,
          url: data.url,
          mediaKind: "audio",
          title: `音轨 · ${node.title}`.slice(0, 40),
          statusNote: `从视频「${node.title}」提取的音轨，长 ${formatSeconds(durationSec)} 秒（浏览器本地解码，未走模型）`,
        });
        patchNode(node.id, {
          status: "idle",
          statusNote: "音轨已抽成音频节点，放在右侧",
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
      } catch (e) {
        failNode(node.id, e);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId, uploadBlobAsAsset, placeResultNode],
  );

  // 音频节点自己的「提取音频」：和视频节点 / 音频提取插件同一条浏览器
  // 本地解码通道，区别只是结果填进这个音频节点本身，不新建节点。
  const onExtractAudioInto = useCallback(
    async (audioNode: CanvasNode, videoNode: CanvasNode) => {
      if (!videoNode.url || !activeProjectId) return;
      patchNode(audioNode.id, {
        status: "busy",
        statusNote: "正在提取音频（浏览器本地解码音轨）…",
      });
      try {
        const { blob, durationSec } = await extractAudioBlob(videoNode.url);
        const data = await uploadBlobAsAsset(
          blob,
          "audio",
          `音轨 · ${videoNode.title}`,
        );
        patchNode(audioNode.id, {
          blobKey: data.blobKey,
          url: data.url,
          mediaKind: "audio",
          status: "idle",
          statusNote: `已从视频「${videoNode.title}」提取音轨，长 ${formatSeconds(durationSec)} 秒（浏览器本地解码，未走模型）`,
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
      } catch (e) {
        failNode(audioNode.id, e);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId, uploadBlobAsAsset],
  );

  const onReverseTimeline = useCallback(
    async (node: CanvasNode) => {
      if (!node.url || !activeProjectId) return;
      patchNode(node.id, {
        status: "busy",
        statusNote: "正在按秒抽帧，逐秒逆推时间轴…",
      });
      try {
        // Strictly one frame per second, however long the video is:
        // frames go to the server in chunks of 20 and the per-chunk
        // timelines (labelled with their true positions) are stitched
        // back into one per-second timeline.
        const parts: string[] = [];
        const { totalFrames } = await sampleTimelineFrames(
          node.url,
          20,
          async (chunk) => {
            const data = await api.reverseVideoTimeline({
              frames: chunk.frames,
              intervalSec: chunk.intervalSec,
              durationSec: chunk.durationSec,
              startSec: chunk.startSec,
            });
            parts.push(data.timeline);
          },
        );
        const g = graphRef.current;
        const src = g.nodes.find((n) => n.id === node.id) ?? node;
        const text = makeNode("text", src.x - 340, src.y, parts.join("\n"));
        text.title = `时间轴逆推 · ${src.title}`.slice(0, 40);
        text.w = 380;
        text.h = 460;
        applyGraph(
          {
            ...g,
            nodes: [...g.nodes, text],
            edges: [...g.edges, { id: uid(), from: text.id, to: src.id }],
          },
          true,
        );
        patchNode(node.id, {
          status: "idle",
          statusNote: `时间轴逆推已放到左侧（逐秒一条，共 ${totalFrames} 条）`,
        });
        setSelectedId(text.id);
      } catch (e) {
        failNode(node.id, e);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId, applyGraph],
  );

  /* ---------- 抽帧自动核对（muse-video-prompt-skill） ----------
     视频生成完成后自动跑：浏览器本地按秒抽帧（复用抽帧管线），抽出
     至多 5 帧送 verifyVideoFrames 与生成时的提示词逐条核对，书面报告
     挂回视频节点（verifyReport），并自动沉淀一张案例卡进案例库。
     节点上的「立即核对 / 重新核对」是同一条管线的手动入口。
     v43：核对必须带上这个视频的角色卡参考（分段段节点记着的模板卡
     templateIdentityId / templateBlobKey、提示词里点名的已登记角色、
     或连线的参考图，依次取），并经既有缓存流程取卡的特写肖像格裁片
     作验脸基准——verifyVideoFrames 拿到基准后会逐帧对卡验脸，脸部
     漂移进漂移项、压总分上限并在报告里单列「脸部核对」一节。此前
     这条核对只拿提示词文字，视频提示词按设计不写外貌，脸从来不是
     核对的输入——用户真画布上出现过「62/100、4 项漂移全是动作/
     镜头、脸已明显换人却只字未提」的报告，就是这么来的。 */

  // Resolve a card blobKey to the face-check reference: the card's
  // featured-portrait crop when the cached pan flow can produce one
  // (the server caches the crop per blobKey), else the whole card.
  // Same resolution the segmented face gate uses.
  const resolveFaceRefForCard = useCallback(
    async (
      cardBlobKey: string,
    ): Promise<{ blobKey: string; kind: "crop" | "card" } | null> => {
      if (!activeProjectId) return null;
      try {
        const chk = await api.checkPanSheet({ blobKey: cardBlobKey });
        if (chk.isSheet) {
          let res = await api.cropPanPortrait({
            projectId: activeProjectId,
            blobKey: cardBlobKey,
          });
          if (res.outcome === "inconclusive") {
            res = await api.cropPanPortrait({
              projectId: activeProjectId,
              blobKey: cardBlobKey,
            });
          }
          if (res.outcome === "cropped" && res.blobKey) {
            return { blobKey: res.blobKey, kind: "crop" };
          }
        }
      } catch {
        // Fall through: the whole card is the reference.
      }
      return { blobKey: cardBlobKey, kind: "card" };
    },
    [activeProjectId],
  );

  // Which character card (if any) a video node's face is checked
  // against: the template it was generated with first, then a
  // registered character named in the prompt, then the wired
  // upstream reference image.
  const resolveNodeFaceRef = useCallback(
    async (
      node: CanvasNode,
      promptText: string,
    ): Promise<{ blobKey: string; kind: "crop" | "card" } | null> => {
      if (!activeProjectId) return null;
      let cardBlobKey: string | null = node.templateBlobKey ?? null;
      if (node.templateIdentityId || !cardBlobKey) {
        try {
          const { identities } = await api.listIdentities({
            projectId: activeProjectId,
          });
          const chars = identities.filter(
            (i) => i.kind === "character" && i.refBlobKey,
          );
          const byId = node.templateIdentityId
            ? chars.find((i) => i.id === node.templateIdentityId)
            : undefined;
          if (byId?.refBlobKey) {
            cardBlobKey = byId.refBlobKey;
          } else if (!cardBlobKey) {
            const byName = chars.find(
              (i) =>
                promptText.includes(i.name) || (node.text ?? "").includes(i.name),
            );
            if (byName?.refBlobKey) cardBlobKey = byName.refBlobKey;
          }
        } catch {
          // Keep whatever templateBlobKey gave us.
        }
      }
      if (!cardBlobKey) {
        const up = resolveUpstreamImage(graphRef.current, node);
        if (up.ref?.blobKey) cardBlobKey = up.ref.blobKey;
      }
      if (!cardBlobKey) return null;
      return resolveFaceRefForCard(cardBlobKey);
    },
    [activeProjectId, resolveFaceRefForCard],
  );

  const runVideoVerification = useCallback(
    async (node: CanvasNode, promptText: string) => {
      if (!node.url || !activeProjectId) return;
      try {
        const frames: { dataBase64: string; mimeType: string }[] = [];
        await sampleTimelineFrames(node.url, 20, async (chunk) => {
          frames.push(...chunk.frames);
        });
        if (frames.length === 0) throw new Error("没能从视频里抽出帧");
        const picks: typeof frames = [];
        const want = Math.min(5, frames.length);
        for (let i = 0; i < want; i++) {
          const f = frames[Math.floor((i * frames.length) / want)];
          if (f) picks.push(f);
        }
        const faceRef = await resolveNodeFaceRef(node, promptText || "");
        const report = await api.verifyVideoFrames({
          prompt: (promptText || node.text || "（无提示词）").slice(0, 2000),
          dialogue: node.dialogue ?? "",
          frames: picks,
          ...(faceRef
            ? { faceRefBlobKey: faceRef.blobKey, faceRefKind: faceRef.kind }
            : {}),
          // v45: the action writes the finished report onto the node
          // server-side before returning, so the verdict survives
          // even when this response never reaches the client.
          projectId: activeProjectId,
          nodeId: node.id,
        });
        const faceLine = report.faceChecked
          ? report.faceDrifted
            ? `脸部核对（对角色卡）：✗ 脸部漂移（可判读帧最低脸贴合 ${report.faceScore ?? "—"} 分）——${report.faceSummary}`
            : `脸部核对（对角色卡）：✓ 脸与卡一致（可判读帧最低脸贴合 ${report.faceScore ?? "—"} 分）——${report.faceSummary}`
          : `脸部核对：${report.faceSummary}`;
        const reportText = [
          `核对结论（贴合度 ${report.score}/100）：${report.summary}`,
          "",
          faceLine,
          "",
          "✓ 吃进画面的：",
          ...(report.matched.length
            ? report.matched.map((m) => `· ${m}`)
            : ["· （无明确命中项）"]),
          "",
          "✗ 漂移项：",
          ...(report.drifted.length
            ? report.drifted.map((d) => `· ${d.item}：${d.detail}`)
            : ["· 无明显漂移"]),
        ].join("\n");
        patchNode(node.id, {
          verifyReport: reportText,
          statusNote: `视频已生成 · 抽帧核对 ${report.score}/100${
            report.drifted.length
              ? `，${report.drifted.length} 项漂移`
              : "，无明显漂移"
          }${
            report.faceDrifted
              ? " · ⚠ 脸部漂移：对卡验脸未过（见报告「脸部核对」）"
              : report.faceChecked
                ? " · 脸部核对通过"
                : ""
          }（报告在节点下方「抽帧核对报告」）`,
        });
        void api
          .saveCaseCard({
            projectId: activeProjectId,
            title: `${node.title} · 自动核对`.slice(0, 80),
            promptPoints: (promptText || node.text).slice(0, 300),
            resultSummary: report.faceChecked
              ? `${report.summary} 脸部核对：${report.faceSummary}`
              : report.summary,
            drift: report.drifted.length
              ? report.drifted.map((d) => `${d.item}：${d.detail}`).join("\n")
              : "无明显漂移",
            lesson: "",
            source: "auto",
          })
          .then(() =>
            queryClient.invalidateQueries({
              queryKey: ["caseCards", activeProjectId],
            }),
          )
          .catch(() => undefined);
      } catch (e) {
        // v45: the check may have completed server-side and written
        // its verdict onto the node (both check actions write back
        // before returning) while THIS response never arrived — the
        // gen/示例任务A failure, where the node kept "没跑成" over a
        // finished 未过 verdict and the old folded report. Re-read
        // the stored graph before stamping failure over a verdict
        // that did land.
        let landed: { verifyReport: string; statusNote: string | null } | null =
          null;
        try {
          const fresh = await api.getProject({ id: activeProjectId });
          const parsed = JSON.parse(fresh.graphJson) as {
            nodes?: {
              id: string;
              verifyReport?: unknown;
              statusNote?: unknown;
            }[];
          };
          const sn = parsed.nodes?.find((n) => n.id === node.id);
          if (
            sn &&
            typeof sn.verifyReport === "string" &&
            sn.verifyReport &&
            sn.verifyReport !== node.verifyReport
          ) {
            landed = {
              verifyReport: sn.verifyReport,
              statusNote:
                typeof sn.statusNote === "string" ? sn.statusNote : null,
            };
          }
        } catch {
          // Re-read failed too: fall through to the failure note.
        }
        if (landed) {
          patchNode(node.id, {
            verifyReport: landed.verifyReport,
            statusNote:
              landed.statusNote ??
              "视频已生成 · 抽帧核对结论已写回节点（见节点下方「抽帧核对报告」）",
          });
        } else {
          patchNode(node.id, {
            statusNote: `视频已生成 · 自动抽帧核对没跑成：${errText(e)}（可在节点下方点「立即核对」重试）`,
          });
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, activeProjectId],
  );
  const runVideoVerificationRef = useRef(runVideoVerification);
  runVideoVerificationRef.current = runVideoVerification;

  const onVerifyVideo = useCallback(
    (node: CanvasNode) => {
      const g = graphRef.current;
      const fresh = g.nodes.find((n) => n.id === node.id) ?? node;
      if (!fresh.url) return;
      patchNode(fresh.id, { statusNote: "正在抽帧核对…" });
      void runVideoVerification(fresh, effectivePrompt(g, fresh));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, runVideoVerification],
  );

  const onUploadAudioFile = useCallback(
    async (node: CanvasNode, file: File) => {
      if (!activeProjectId) return;
      patchNode(node.id, { status: "busy", statusNote: "正在上传音频…" });
      try {
        const data = await uploadBlobChunked(
          file,
          activeProjectId,
          "audio",
          file.name,
        );
        patchNode(node.id, {
          blobKey: data.blobKey,
          url: data.url,
          mediaKind: "audio",
          status: "idle",
          statusNote: `已载入「${file.name}」`,
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
      } catch (e) {
        failNode(node.id, e);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId],
  );

  const onUploadImageFile = useCallback(
    async (node: CanvasNode, file: File) => {
      if (!activeProjectId) return;
      patchNode(node.id, { status: "busy", statusNote: "正在上传图片…" });
      try {
        const data = await uploadBlobChunked(
          file,
          activeProjectId,
          "image",
          file.name,
        );
        patchNode(node.id, {
          blobKey: data.blobKey,
          url: data.url,
          mediaKind: "image",
          status: "idle",
          statusNote: `已载入「${file.name}」`,
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
      } catch (e) {
        failNode(node.id, e);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId],
  );

  const onUploadVideoFile = useCallback(
    async (node: CanvasNode, file: File) => {
      if (!activeProjectId) return;
      patchNode(node.id, { status: "busy", statusNote: "正在上传视频…" });
      try {
        const data = await uploadBlobChunked(
          file,
          activeProjectId,
          "video",
          file.name,
        );
        patchNode(node.id, {
          blobKey: data.blobKey,
          url: data.url,
          mediaKind: "video",
          status: "idle",
          statusNote: `已载入「${file.name}」`,
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
      } catch (e) {
        failNode(node.id, e);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId],
  );

  // 视频配乐：which video node is being scored, plus the music candidates
  // (audio nodes on this canvas + the wired audio node first).
  const [musicTargetId, setMusicTargetId] = useState<string | null>(null);

  const onScoreVideo = useCallback((node: CanvasNode) => {
    setMusicTargetId(node.id);
  }, []);

  const onMusicDone = useCallback(
    (video: { blobKey: string; url: string }) => {
      const g = graphRef.current;
      const target = g.nodes.find((n) => n.id === musicTargetId);
      setMusicTargetId(null);
      if (!target) return;
      placeResultNode(target, "video", {
        blobKey: video.blobKey,
        url: video.url,
        mediaKind: "video",
        title: `配乐 · ${target.title}`.slice(0, 40),
        statusNote: "已在浏览器本地合成配乐（画面逐帧重录 + 音轨混音）",
      });
      patchNode(target.id, {
        status: "idle",
        statusNote: "配乐版视频已生成，放在右侧",
      });
      queryClient.invalidateQueries({
        queryKey: ["assets", activeProjectId],
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [musicTargetId, placeResultNode, patchNode, activeProjectId],
  );

  /** Poll an async generation job until it lands or fails (shared by
   *  the segmented flow; the single-node flows keep their own pollers). */
  const pollJobUntilDone = useCallback(
    async (jobId: string, deadlineMs: number) => {
      const deadline = Date.now() + deadlineMs;
      for (;;) {
        await new Promise((r) => setTimeout(r, 4000));
        // v67: one poll call that never returns must not freeze the
        // round past its deadline — abandon the call after 90s and
        // keep polling (the deadline below still bounds the whole
        // wait, and the server-side stuck-job watchdog in getJob
        // usually ends a dead job with a definitive error long
        // before the deadline). Real transport errors still throw.
        let job: ApiResponse<typeof api, "getJob">["job"] | null = null;
        try {
          ({ job } = await withTimeout(api.getJob({ jobId }), 90 * 1000));
        } catch (e) {
          if (!isTimeoutError(e)) throw e;
        }
        if (job) {
          if (job.status === "done") return job;
          if (job.status === "error") {
            const err = new Error(job.error || "生成失败") as Error & {
              cancelled?: boolean;
            };
            if (job.error === JOB_CANCELLED_REASON) err.cancelled = true;
            throw err;
          }
        }
        if (Date.now() > deadline) {
          throw new Error(
            "生成超时：后台任务还没完成，稍后成品会出现在素材库里，可从素材库放回画布",
          );
        }
      }
    },
    [],
  );

  /** Poll an async face-swap job (v49) until its server-side
   *  completion lands: getFaceSwapJob returns "running" while the
   *  detached swap process works on the host, and the first poll
   *  after it finishes performs the ingest + post-swap face gate +
   *  node write-back server-side and returns "done" with the verdict.
   *  onTick reports whole elapsed minutes so the node can show a live
   *  正在换脸 progress note instead of a frozen spinner. */
  const pollFaceSwapUntilDone = useCallback(
    async (
      jobId: string,
      deadlineMs: number,
      onTick?: (elapsedMin: number) => void,
    ) => {
      const startedAt = Date.now();
      const deadline = startedAt + deadlineMs;
      for (;;) {
        await new Promise((r) => setTimeout(r, 10000));
        // v67: one poll call drives the server-side completion and
        // can legitimately take minutes, but a call that NEVER
        // returns must not freeze the round — abandon it after 3
        // minutes and poll again (the completion continues
        // server-side, and a dead completion claim expires after 10
        // minutes so a later poll re-runs it). Real errors throw.
        let job: ApiResponse<typeof api, "getFaceSwapJob"> | null = null;
        try {
          job = await withTimeout(
            api.getFaceSwapJob({ jobId }),
            3 * 60 * 1000,
          );
        } catch (e) {
          if (!isTimeoutError(e)) throw e;
        }
        if (job) {
          if (job.status === "done") return job;
          if (job.status === "error") {
            throw new Error(job.error || "视频换脸失败");
          }
        }
        onTick?.(Math.max(1, Math.round((Date.now() - startedAt) / 60000)));
        if (Date.now() > deadline) {
          throw new Error(
            "换脸等待超时：后台换脸可能还在跑，跑完后服务端会把换脸记录与验脸结论写回这个节点，重新打开画布即可看到；也可以稍后对节点再点一次「换脸修复」，同一个任务不会重复跑",
          );
        }
      }
    },
    [],
  );

  /** 分段生成（动作戏）：单条长视频从第 2 帧起逐帧重画、脸和妆一路漂，
   *  所以这里不再一次生成整条，而是按段拆开顺序生成——每段先用角色卡
   *  直传出一张关键帧静图，再从这张关键帧生成该段 2–3 秒短片；各段连成
   *  一串铺在源节点下方，标明段号，用户按顺序播就是完整一条。
   *
   *  v35 三修（用户实测定位）：
   *  (1) 每段视频必须传全套，跟普通视频一个标准：本段关键帧当首帧，
   *      再加角色卡的肖像 / 3/4 / 侧面三张脸部参考、面料参考，锁脸 /
   *      服装颜色 / 妆容三段指令逐字附加。此前段视频只传了关键帧加
   *      一句锁脸——因为身份是靠源节点连着的卡找到的，段视频的参考
   *      换成关键帧、提示词又不一定带角色名，服务端两条模板匹配
   *      信号全断，卡的裁片和颜色 / 妆容锁根本没进任务。现在段视频
   *      显式带 templateIdentityId / templateBlobKey 强制匹配，并把
   *      角色名写进段提示词兜底；段视频节点本身也存下这两个字段，
   *      单独重跑这一段时走同一条全套通道。
   *  (2) 时长真正生效：段时长作为 durationSec 参数下发，服务端回写
   *      时实测成品、超了就在服务端裁切到目标秒数；客户端再本地
   *      实测一遍写进段节点备注。
   *      v64 再修（用户纠正：问题不在 2/2.5/3 的选项，而在下游生成
   *      出了约 10 秒）：下游视频工具根本没有时长参数，服务端旧任务
   *      文案让执行者「把时长参数设为 X 秒」是一条执行不了的指令——
   *      秒数从未进过下游提示词，模型按默认约 10 秒节奏表演，服务端
   *      再裁掉头部冒充 X 秒段（本拍动作在段内根本没演完）。现在服务
   *      端把时长写成逐字时长指令、附在下游视频提示词的最末尾（全部
   *      锁指令之后）：本段共 X 秒、本拍必须在 X 秒内按这个节奏完整
   *      演完；拆拍的 videoPrompt 也被要求写明同样的节奏句；段提示词
   *      后缀同步带「X 秒内完整演完」。服务端裁切降为兜底：一旦触发，
   *      回写备注会如实写明下游实际秒数并注明这段是长片头部、不是按
   *      目标秒数演的。
   *  (3) 一段失败不许整轮停掉：每段独立 try/catch，失败段标清是哪
   *      一段、哪一步、为什么，继续跑后面的段；已完成的段全部保留，
   *      最后源节点汇总成功 / 失败清单。失败段的视频节点带着模板
   *      字段与时长，选中它点「生成视频」就能单独重跑这一段。
   *
   *  v41 节拍拆分（用户实测定位）：此前每段的关键帧与视频提示词都是
   *  把用户的整段总提示词原样截断传下去，只加一句「第 i 个阶段」——
   *  每段都想在 2–3 秒里演完整个故事。现在开跑前先经服务端
   *  splitSegmentBeats 按叙事节拍拆段（与制片厂六段式节拍时间轴、
   *  短片流水线每场 mega prompt 同一套逻辑，不是另起一套）：每段只
   *  拿自己那一拍的 keyframePrompt / videoPrompt 生成，段节点标题带
   *  节拍名、节点正文就是本段节拍提示词（单独重跑这一段时用的也是
   *  它，不会退回总提示词）；五段锁（脸锁 / 面部特征 / 服装颜色 /
   *  妆容 / 脸部光线，v44 起）与角色卡参考仍由服务端视频通道统一
   *  附加，与节拍无关。
   *  拆分失败（推理出错或段数对不上）时回退到 v40 的整段传法，并
   *  在源节点备注里写明回退原因，绝不静默。
   *
   *  v42 验脸闸门（用户实测第 2 段脸漂移非常严重后定位）：抽查用户
   *  真实一轮（6 段×2 秒）的第 1、2 段关键帧与两段视频首/中/末帧
   *  逐帧对卡，并逐条核对两段的 job 审计记录——提示词、参考图、
   *  四段锁完全同构，漂移不在传参环节。实测（尺度校准后的验脸）：
   *  两段关键帧对卡肖像都存在五官比例层面的偏差（这是当前出图通
   *  道在场景尺度下的渲染水平：第 1 段关键帧脸 60/妆 68，第 2 段
   *  脸 58/妆 62 且服装明显变亮）；区别在成片——第 1 段从首帧到
   *  末帧守住同一张脸，第 2 段一路漂到中/末帧浓妆换人。真正的缺
   *  口是「关键帧没人验就拿去当首帧锚点」＋「成片漂了没人管」
   *  （旧抽帧核对给第 2 段打了 60 分/4 项漂移，也没有任何动作）。
   *  修法：开跑前先经既有两步缓存流程取卡的特写肖像格裁片作验脸
   *  基准；每段关键帧出图后先调 checkSegmentFace 对卡逐项验脸，
   *  不过就重生成（至多 3 次），全不过则这一段不生成视频，逐项
   *  结论永远写在节点上不藏；每段视频出片后抽首/中/末帧再验
   *  （可判读帧必须全部是同一个人、妆容路数与服装颜色对得上），
   *  脸偏的段单独重生成一次（关键帧与节拍词不变），节点保留几
   *  次里脸最贴卡的一版并写明逐帧结论。
   *
   *  v43 再校准（用户在真画布上对第 2 段成片点开「抽帧核对报告」：
   *  62/100、4 项漂移全是动作/镜头、没有一项提脸，但肉眼脸已明显
   *  换人）：逐帧对卡实查——第 2 段关键帧本身贴卡，漂移发生在成
   *  片一步（脸拉长变窄、眼变细带烟熏、唇变薄、下巴变尖、妆明显
   *  变浓，首尾帧一致地不是卡上的人）。闸门没报出来是三层叠加：
   *  (1) 用户读的报告（verifyVideoFrames）从来没拿到过卡，只对提
   *  示词文字，脸根本不是它的输入；(2) v42 的过线（关键帧脸/妆
   *  50/50、视频 55）画在验脸标尺自己的「<65＝已是另一个人」之
   *  下，实测 58–62 分的漂移帧照样过闸；(3) 验脸结论只活在
   *  statusNote 里，被抽帧核对的备注覆盖、也从不进「抽帧核对报
   *  告」。v43 三处全修：过线提到标尺「同一个人」带下限（关键帧
   *  脸 ≥78/妆 ≥75 且脸型不得漂移、七项里至多漂一项；视频每帧脸
   *  ≥78），按用户肉眼标准——看得见的五官比例漂移就是漂移，不再
   *  拿「场景小脸达不到特写分」放行；verifyVideoFrames 带卡核对
   *  （见 runVideoVerification 上方注释）；分段验脸结论同时写进
   *  段节点的 verifyReport，报告面板里直接可见。
   *
   *  v44 光线 + 变形（用户对重生成后的新第 2 段反馈「还是飘，脸部
   *  的光线，脸部的变形」）：先核对新旧——画布上第 2 段现在的成片
   *  是 gen/示例任务A（2026-11-23 06:07 UTC 生成），是 v43 修复之后
   *  重生成的新段，不是修复前的旧片（gen/示例任务B）；它的自动抽帧
   *  核对还因传输确认失败没跑成，节点上挂着的仍是旧报告。逐帧对
   *  卡实查这条新片：关键帧本身贴卡，成片把卡上明亮均匀的中性棚
   *  拍光换成了暖黄的侧向阳光、半边脸压进硬阴影（光源方向、明暗
   *  分布、色温全偏），脸还从首帧到末帧一路拉长变窄（变形）。闸
   *  门没拦住的原因在代码里可证：八项验脸（脸型/眼睛/眉形/鼻子/
   *  嘴唇/下巴/妆容/服装颜色）里根本没有光线这一项——关键帧闸门、
   *  视频逐帧字段、抽帧核对的脸部一节都不比脸上的光，生成侧的四
   *  段锁也从没写过卡上的光（卡面分析甚至不读光线）；变形则只在
   *  关键帧侧靠「脸型」一项硬拦，视频侧没有独立的变形判定，被折
   *  进 samePerson 与总分里，脸拉长了但分数还在 78 以上就放行。
   *  修法：卡面分析新增脸部光线读数（光源方向/明暗/色温），视频
   *  提示词加第五段锁【脸部光线】写明卡上的光（妆容锁之后、最
   *  末）；验脸扩到十项（+脸部光线、+脸部变形），变形按脸型同一
   *  条硬规则拦（漂移即不过、与分数无关），光线计入逐项漂移池；
   *  视频逐帧新增 lightingMatch 与 deformed 两个必过字段；抽帧核
   *  对的脸部一节同步逐项列「光线」「变形」。
   *
   *  v45 结论写回（用户：第 2 段 gen/示例任务A 的 checkSegmentFace
   *  复核已跑完并返回未过——脸 58 分、lightingMatch: false、
   *  pass: false——但节点上仍挂着修复前的旧状态「视频已生成 ·
   *  自动抽帧核对没跑成」，抽帧核对报告仍是折叠的旧报告，等于
   *  没报）：根因是两个核对动作都是纯返回值，结论落不落节点全
   *  靠调用方回填；不是活画布客户端的调用方（代理复核、传输重
   *  试后响应没到客户端）跑完就把结论丢了。修法：checkSegmentFace
   *  与 verifyVideoFrames 带上 projectId + nodeId 后，服务端在
   *  返回前先把逐项结论（脸分、光线、变形、妆容、服装、是否通
   *  过）写进对应节点的 verifyReport 与备注（未过带「⚠ 脸部漂
   *  移」），写回失败重试一次、再失败在节点备注留痕并在返回值
   *  里以 writeBack 明示，绝不静默；本客户端三处调用点全部带上
   *  节点定位。runVideoVerification 的失败分支也改了：先回读服
   *  务端图数据，结论已写回的就采用服务端报告，不再拿「没跑
   *  成」盖掉已落地的结论。第 2 段那次复核结论经
   *  recordNodeVerifyReport 补写回真画布节点。
   *
   *  v46 验门下沉服务端 + 脸部像素保留（用户在真画布上亲测：第 1 段
   *  关键帧脸 60 分、第 2 段 62 分，都未过 78 线，且都被喂给了视频；
   *  生成记录证实肖像裁片排第一、角色写明最高优先级逐项照搬，裁片
   *  原图干净清晰无拉伸无标题字——图和传递都没问题，是下游模型拿到
   *  好参考图仍然重绘脸）：(1) 客户端这道闸只是浏览器标签页里的约
   *  定，绕开这条流程的路径（单独重跑一段、代理驱动、旧客户端）都
   *  能把未过验的关键帧送进视频——验门已下沉到服务端
   *  startGenerationJob：带角色模板的视频任务在建 job 之前先对首帧
   *  关键帧跑同款 10 项验脸（judgeKeyframeFace），未过直接抛错并把
   *  逐项结论写到视频节点，未过关键帧绝不喂视频，与调用方无关。
   *  本流程的客户端闸保留（早失败、逐项结论即时上节点），三次不过
   *  的停段文案按用户口径写死「关键帧连续3次未过，已停住，未喂视
   *  频」。(2) 关键帧出图后、验脸之前先走 preserveKeyframeFace：
   *  低去噪图生图这条路不存在——generate_media 契约没有去噪/强度
   *  参数，下游永远是整帧重绘；能走的是宿主像素合成：把卡上特写
   *  肖像格的真实像素按定位到的脸框羽化椭圆合成进关键帧（只有脸
   *  与头发的椭圆区域是卡上原像素），验脸验的是合成后的图。合成
   *  跑不了（侧脸/背对/脸太小/基准不是裁片/合成失败）时 action 明
   *  说原因，节点备注如实写明本帧的脸是模型重绘像素，绝不静默回
   *  退成「当作保住了」。
   *
   *  v47 换脸修复取代像素合成（用户确认 Deep Live Cam 可行）：像素
   *  合成在真卡上不稳定（两次 91 分但贴片边缘白楔块/硬碎边、同图
   *  还撕裂重影），用户已证实的 Deep Live Cam 换脸（inswapper，
   *  本机 CPU）干净无接缝——第 2 段漂移关键帧实测身份相似度
   *  （ArcFace 余弦）0.521 → 0.854。流程改为：关键帧出图先验原图，
   *  脸 <78 才对它跑 faceSwapKeyframe（源脸＝验脸用的同一张卡肖像
   *  裁片；目标多张脸时换最右侧那张主角脸，绝不按最大脸选），再
   *  对换脸帧跑同一套 10 项验脸；换脸帧过线（脸 ≥78、妆 ≥75、无
   *  硬规则漂移）就用它当本段关键帧，仍不过则走原有重生路径——
   *  换脸与重生共用同一 3 次尝试预算，3 次不过照旧停住并写「关键
   *  帧连续3次未过，已停住，未喂视频」。sim_before/sim_after 与换
   *  脸结论写在关键帧节点上；换脸环境够不到或脚本失败时动作直
   *  接报错、节点如实写明没跑成，绝不静默跳过。关键帧节点上另有
   *  手动「换脸修复」按钮，可对任意关键帧单独重跑换脸。
   *
   *  v48 换脸改到视频上（用户纠正：换脸是在视频换，帧图不换——
   *  v47 把换脸接进关键帧流程是弄错了）：关键帧图保持原样，分段
   *  流程不再对关键帧跑任何换脸，图片节点的「换脸修复」按钮删除；
   *  关键帧验脸改为只记录不拦（脸分/脸型/妆容漂移只写结论），只
   *  有脸部变形与看不到脸还拦（换脸贴着帧自己的地标换，拉长的头
   *  形修不了；服务端 startGenerationJob 同步改）。新动作
   *  faceSwapVideo 在服务端逐帧换脸（swap_video.py，用户已在真机
   *  第 2 段视频实测：48 帧全换、相似度平均 0.719、音轨拷回）：
   *  每段视频出片后先记换脸前验脸，再自动换脸，再对换脸后视频抽
   *  首/中/末帧跑同一套 10 项验脸——过线才采用换脸版，不过线走
   *  原有整段重生路径（重生后同样先换脸再验）；换脸前后的相似度
   *  与验脸结论都写在视频节点上。视频节点新增手动「换脸修复」
   *  按钮，可对任意已生成的视频单独重跑换脸。
   *
   *  v49 换脸改异步（真画布实测故障）：v48 的 faceSwapVideo 在动作
   *  调用内同步跑完 6 分钟换脸，必撞动作调用的 ~30 秒上限——换脸
   *  进程本身在后台跑完了、成品文件也出了，但入库 + 写节点记录的
   *  服务端代码随超时根本没跑，第 2 段节点上永远落不到换脸记录。
   *  现在 faceSwapVideo 只负责启动（解析源脸、建 face_swap_jobs
   *  行、把 swap_video.py 以脱离进程挂到宿主后台、再派一个看守任
   *  务轮询），立即返回 jobId；收尾（入库、服务端抽帧跑换脸后验
   *  脸、写回节点、过线才把节点指向换脸版）由 getFaceSwapJob 在
   *  换脸进程结束后执行一次（状态领取防重复），本流程与「换脸修
   *  复」按钮都改走 启动 + 轮询，轮询时节点显示已等分钟数；服务
   *  端验脸没跑成时本流程回退到浏览器抽帧补跑同一套验脸。
   *
   *  v67 卡死自动化（用户口径，经一次纠正后定稿）：只在分段生成
   *  里跑——各段按顺序自动进行，一段生成完自动继续下一段；哪个
   *  节点停了/卡住了，不是跳过它，而是自动把这个节点本身重跑，
   *  等它完成后才到下一个节点。此前的问题：每段的等待没有可靠
   *  的卡死判定——执行代理任务死了不回写时 job 永远停在
   *  running、轮询只能干等到 20/25 分钟期限（这期间整批停摆），
   *  checkSegmentFace、拆拍、浏览器抽帧、换脸启动这些单次调用
   *  一旦不返回更是无限期冻住。现在的机制：(1) 服务端卡死看门
   *  狗（getJob / listActiveJobs）：生成 job 超过 15 分钟没有任
   *  何更新就判死、原子置为 error 并写明原因（活着的尝试必然回
   *  写，或被服务端自动重试刷新 updatedAt，所以 15 分钟无更新
   *  只可能是没人再管它）；换脸的收尾认领（completing）超过
   *  10 分钟自动过期释放，后续轮询能把收尾重新跑完，不再永远
   *  报 running。(2) 本流程每个无期限等待都加了上限
   *  （withTimeout）：单次轮询调用 90 秒 / 换脸轮询 3 分钟、验
   *  脸单次 5 分钟、拆拍 6 分钟、抽帧 3 分钟、各步启动调用 3
   *  分钟。(3) 卡死自动重启（pollWithStallRestart）：关键帧、
   *  段视频、换脸三步的「启动 + 轮询」一旦命中卡死信号（看门
   *  狗判死、轮询期限到点、等待超时、换脸进程已中断），就把这
   *  一步整套自动重跑，本段不完成不进下一段；最多自动重启 2
   *  次（共 3 次机会），3 次仍完不成的按既有口径记为本段失败、
   *  放行后面的段并在汇总里写明重启次数——不再无限死等，也不
   *  静默。用户取消永远不算卡死，不触发重启。(4) 单节点生成
   *  流程不加这套自动化，维持原样。 */
  const runSegmentedGeneration = useCallback(
    async (
      node: CanvasNode,
      prompt: string,
      resolved: ReturnType<typeof resolveUpstreamImage>,
    ) => {
      const projectId = activeProjectId!;
      const ref = resolved.ref;
      const count = Math.min(6, Math.max(2, Math.round(node.segmentCount || 4)));
      // Snap to the node's three real options (2 / 2.5 / 3): the
      // value flows into splitSegmentBeats (server validates the
      // same three), each segment's clipDurationSec and every
      // duration line, so an off-option value must never leave here.
      const sec = snapSegmentSec(node.segmentSec);
      patchNode(node.id, {
        status: "busy",
        statusNote: `分段生成准备中：共 ${count} 段，每段 ${sec} 秒，先找角色卡…`,
      });
      const failures: { index: number; stage: string; error: string }[] = [];
      let doneCount = 0;
      try {
        // The character whose card the keyframes are drawn from: the
        // wired reference IS the card, or the prompt names a character
        // registered in this canvas's template library.
        const { identities } = await api.listIdentities({ projectId });
        const chars = identities.filter(
          (i) => i.kind === "character" && i.refBlobKey,
        );
        const identity =
          chars.find((i) => ref?.blobKey && i.refBlobKey === ref.blobKey) ??
          chars.find((i) => prompt.includes(i.name)) ??
          null;
        if (!identity && !ref?.blobKey) {
          throw new Error(
            "分段生成需要角色卡：把角色卡图片节点连到这个视频节点，或在提示词里写出模板库里已登记的角色名（先在模板库给角色生成角色卡）",
          );
        }
        // The card that must travel with EVERY segment video as the
        // character template (full lock set), however the segment's
        // own reference (its keyframe) looks.
        const templateIdentityId = identity?.id ?? undefined;
        const templateBlobKey =
          !identity && ref?.blobKey ? ref.blobKey : undefined;
        // Belt and braces: the character's name goes INTO every
        // segment prompt, so name-matching also fires even if an
        // explicit template field is ever dropped.
        const namePrefix =
          identity && !prompt.includes(identity.name)
            ? `主角是角色「${identity.name}」。`
            : "";

        // ---- Face gate setup (v42): every segment keyframe and every
        // finished segment clip is checked against the CARD before it
        // is used / accepted. The check compares against the card's
        // featured-portrait crop (real pixels), resolved ONCE here
        // through the same cached two-step flow the pan gate uses
        // (checkPanSheet → cropPanPortrait; the server caches the crop
        // per blobKey, so this is instant on repeat rounds). If the
        // crop cannot be obtained, the whole card is the reference —
        // the gate still runs, just against a less tight reference.
        const cardBlobKey = identity?.refBlobKey ?? ref?.blobKey ?? null;
        let faceRefBlobKey: string | null = cardBlobKey;
        let faceRefKind: "crop" | "card" = "card";
        if (cardBlobKey) {
          try {
            patchNode(node.id, {
              statusNote:
                "分段生成准备中：正在取角色卡的特写肖像格，作为每段关键帧与成片的验脸基准…",
            });
            const chk = await api.checkPanSheet({ blobKey: cardBlobKey });
            if (chk.isSheet) {
              let res = await api.cropPanPortrait({
                projectId,
                blobKey: cardBlobKey,
              });
              if (res.outcome === "inconclusive") {
                res = await api.cropPanPortrait({
                  projectId,
                  blobKey: cardBlobKey,
                });
              }
              if (res.outcome === "cropped" && res.blobKey) {
                faceRefBlobKey = res.blobKey;
                faceRefKind = "crop";
              }
            }
          } catch {
            // Keep the whole card as the face reference.
          }
        }
        type FaceCheck = ApiResponse<typeof api, "checkSegmentFace">;
        const checkFace = async (
          args: Parameters<typeof api.checkSegmentFace>[0],
        ): Promise<FaceCheck> => {
          // v67: a face check is one inference call — if it never
          // returns, the whole round waits on it forever. Cap each
          // attempt at 5 minutes; a timeout throws into the caller's
          // existing failure path (this segment fails / the check is
          // recorded as not run, and the round moves on).
          try {
            return await withTimeout(
              api.checkSegmentFace(args),
              5 * 60 * 1000,
            );
          } catch {
            // One retry in a fresh transport window (the v37 lesson:
            // never stack retries inside a single invocation).
            return await withTimeout(
              api.checkSegmentFace(args),
              5 * 60 * 1000,
            );
          }
        };
        const videoDriftText = (c: FaceCheck): string => {
          const bad = c.frames.filter(
            (f) =>
              f.faceVisible &&
              (!f.samePerson ||
                f.faceScore < 78 ||
                !f.makeupMatch ||
                !f.costumeMatch ||
                !f.lightingMatch ||
                f.deformed),
          );
          return bad.length
            ? bad.map((f) => `${f.label}：${f.note}`).join("；")
            : c.summary;
        };
        // First / middle / last frames of a finished clip, sampled in
        // the browser with the existing per-second frame pipeline.
        const sampleFirstMidLast = async (
          url: string,
        ): Promise<{ dataBase64: string; mimeType: string }[]> => {
          const all: { dataBase64: string; mimeType: string }[] = [];
          // v67: browser-side sampling of a bad clip must not hang
          // the round — cap the whole sampling at 3 minutes; a
          // timeout throws into the callers' existing best-effort /
          // check-error paths.
          await withTimeout(
            sampleTimelineFrames(url, 20, async (chunk) => {
              all.push(...chunk.frames);
            }),
            3 * 60 * 1000,
          );
          const picks: typeof all = [];
          const idxs = [
            ...new Set([0, Math.floor(all.length / 2), all.length - 1]),
          ].filter((n) => n >= 0);
          for (const ix of idxs) {
            const f = all[ix];
            if (f) picks.push(f);
          }
          return picks;
        };
        const faceFailures: number[] = [];

        // ---- Beat split (v41): the user's ONE total prompt is split
        // into per-segment narrative beats BEFORE anything generates,
        // via the studio's beat-timeline machinery on the server
        // (splitSegmentBeats — the same logic as the six-part beat
        // timeline and the short-film pipeline's per-scene mega
        // prompts). Each segment then generates from its OWN beat
        // prompt; the shared four locks + card references are appended
        // by the server video channel exactly as before. On any split
        // failure the round falls back to the pre-v41 whole-prompt
        // behaviour and the source node says so — never silent.
        type SegBeat = {
          label: string;
          beat: string;
          keyframePrompt: string;
          videoPrompt: string;
        };
        let beats: SegBeat[] | null = null;
        let beatSplitError: string | null = null;
        try {
          patchNode(node.id, {
            statusNote: `分段生成准备中：正在按叙事节拍把总提示词拆成 ${count} 段（制片厂节拍时间轴）…`,
          });
          // v67: a split call that never returns would stop the
          // round before any segment starts — cap it at 6 minutes;
          // a timeout lands in the catch below and falls back to
          // whole-prompt mode exactly like a split error.
          const split = await withTimeout(
            api.splitSegmentBeats({
              prompt,
              segmentCount: count,
              segmentSec: sec,
              aspect: node.aspect,
              projectId,
            // 打戏 + 段缝 (v61): the node's own combat / seam settings
            // travel with the split so beats are written by the combat
            // rules and end the way the chosen seam needs. Off =
            // exactly the pre-v61 split.
            combatEnabled: node.combatEnabled,
            combatIntensity: node.combatIntensity,
            seamMode: node.seamMode,
            // When the round's character resolved to a registered
            // identity, name it as the protagonist; when the card is
            // wired but unregistered, leave it off so the splitter
            // keeps the prompt's own wording for the protagonist
            // instead of casting some other registered character.
              protagonistName: identity?.name ?? undefined,
            }),
            6 * 60 * 1000,
          );
          if (split.beats.length === count) {
            beats = split.beats;
          } else {
            beatSplitError = `拆分返回 ${split.beats.length} 段，与设定的 ${count} 段对不上`;
          }
        } catch (e) {
          beatSplitError = errText(e);
        }
        if (beats) {
          patchNode(node.id, {
            statusNote: `已按节拍拆好 ${count} 段：${beats.map((b, i) => `第 ${i + 1} 段「${b.label}」`).join("、")}——开始逐段生成，每段只演自己这一拍`,
          });
        }

        // ---- v67 卡死自动重启（用户纠正后的口径）：分段流程里某个
        // 节点停了/卡住了，不是跳过它，而是自动把这个节点本身重跑，
        // 等它完成才到下一个节点。判定「卡住」的信号：服务端看门狗
        // 的判死错误（任务卡住）、轮询期限到点（生成超时）、单次调
        // 用等待超时（withTimeout）、换脸进程已中断。命中卡死就把
        // 这一步的「启动 + 轮询」整套重跑，最多自动重启 2 次（共 3
        // 次机会）——绝大多数卡死是执行任务中断，重跑一次就活了；
        // 3 次仍完不成的，不再无限死等（那已经不是卡住、是硬失
        // 败），按既有口径把这一段记为失败、放行后面的段，并在段
        // 节点与源节点汇总里如实写明自动重启过几次。用户取消永远
        // 不是卡死：取消照旧整轮停下，不重启。
        const MAX_STALL_RESTARTS = 2;
        const isStallError = (e: unknown): boolean => {
          if (isCancelledError(e)) return false;
          if (isTimeoutError(e)) return true;
          const msg = errText(e);
          return (
            msg.includes("任务卡住") ||
            msg.includes("生成超时") ||
            msg.includes("等待超时") ||
            msg.includes("进程已中断")
          );
        };
        const pollWithStallRestart = async <T,>(
          start: () => Promise<string>,
          poll: (jobId: string) => Promise<T>,
          onRestart: (restartNo: number, reason: string) => void,
        ): Promise<T> => {
          for (let restart = 0; ; restart++) {
            try {
              return await poll(await start());
            } catch (e) {
              if (!isStallError(e) || restart >= MAX_STALL_RESTARTS) {
                throw e;
              }
              onRestart(restart + 1, errText(e));
            }
          }
        };

        const baseY = node.y + node.h + 64;
        let prevVideoId: string | null = null;
        // Previous segment's feed text (beat mode only), carried so
        // the pre-feed machine check can run its adjacent-segment
        // camera comparison — the check needs two neighbouring texts.
        let prevFeedText: string | null = null;
        for (let i = 1; i <= count; i++) {
          // This segment's own beat (v41) — null when the split fell
          // back to whole-prompt mode.
          const beat = beats?.[i - 1];
          const kfX = node.x + (i - 1) * 736;
          const kf = makeNode("image", kfX, baseY, "");
          kf.title = beat
            ? `第${i}段 · 关键帧（${beat.label}）`
            : `第${i}段 · 关键帧`;
          kf.aspect = node.aspect;
          kf.status = "busy";
          kf.statusNote = "正在用角色卡直传出这一段的关键帧…";
          const vid = makeNode(
            "video",
            kfX + 352,
            baseY,
            beat ? beat.videoPrompt : prompt,
          );
          vid.title = beat ? `第${i}段 · ${beat.label}` : `第${i}段`;
          vid.aspect = node.aspect;
          // Solo re-run contract: this node remembers its character
          // template and its hard length target, so selecting it and
          // pressing 生成视频 re-runs JUST this segment with the full
          // lock set and the same duration enforcement.
          vid.templateIdentityId = templateIdentityId ?? null;
          vid.templateBlobKey = templateBlobKey ?? null;
          vid.clipDurationSec = sec;
          vid.statusNote = "等本段关键帧出来后，从关键帧生成本段短片";
          const gNow = graphRef.current;
          const newEdges = [
            {
              id: uid(),
              from: prevVideoId ?? node.id,
              to: kf.id,
            },
            { id: uid(), from: kf.id, to: vid.id },
          ];
          applyGraph(
            {
              ...gNow,
              nodes: [...gNow.nodes, kf, vid],
              edges: [...gNow.edges, ...newEdges],
            },
            true,
          );
          prevVideoId = vid.id;

          // ---- 投喂前机检 (v61, 打戏开时；v62 五项全跑): this
          // segment's feed text is machine-checked BEFORE anything
          // generates — all five items run here: ≤2 actions, hit-stop,
          // no static words, code-reference consistency, and the
          // adjacent-segment camera/position comparison (the previous
          // beat's feed text goes in as the comparison baseline; the
          // fallback whole-prompt mode shares one text across segments,
          // so that one comparison has nothing distinct to compare and
          // is skipped there). A segment that fails stops here with
          // the reason on its nodes and spends no generation quota;
          // the rest of the round runs on.
          if (node.combatEnabled) {
            const feedText = beat ? beat.videoPrompt : prompt;
            const issues = combatSegmentIssues(
              feedText,
              beat ? (prevFeedText ?? undefined) : undefined,
            );
            if (beat) prevFeedText = feedText;
            if (issues.length > 0) {
              const reason = issues.join("；");
              failures.push({
                index: i,
                stage: "投喂前机检",
                error: reason,
              });
              patchNode(kf.id, {
                status: "idle",
                jobId: null,
                statusNote: `第 ${i} 段投喂前机检未过，已停住，未生成（省额度）：${reason}。改好源节点的总提示词（或关掉打戏）后重新点「分段生成」可再跑这一段`,
              });
              patchNode(vid.id, {
                status: "idle",
                jobId: null,
                statusNote: `第 ${i} 段未生成：投喂前机检未过（${reason}），已停住`,
              });
              patchNode(node.id, {
                statusNote: `分段生成中：第 ${i}/${count} 段投喂前机检未过已停住（${reason}），继续后面的段…`,
              });
              continue;
            }
          }

          // ---- Segment i, step 1: its keyframe, straight from the
          // card — then FACE-CHECKED (v42; pass lines recalibrated in
          // v43 to the user's eye standard — see the server constants
          // note; the v42 gross-failure line waved measured drift
          // through). Diagnosis of the user's real run: nothing ever
          // checked a keyframe before it anchored a segment, and
          // nothing acted on a finished clip's drift — segment 2's
          // clip re-rendered frame by frame into a different,
          // heavy-makeup person while the old prompt-based check just
          // wrote "60/100, 4 drifts" on the node. v48 re-scope (user:
          // the face swap happens in the VIDEO, not in the frame): the
          // keyframe check is now RECORD-ONLY for the face — face
          // score / face traits / makeup are written to the node but
          // never block, because the finished clip's face is replaced
          // frame by frame and the post-swap clip check is the release
          // gate. Only what a video swap cannot fix still blocks here:
          // a DEFORMED face (the swap pastes onto the frame's own
          // landmarks — a warped head stays warped) and a faceless
          // keyframe (nothing to anchor, nothing to swap). Those two
          // regenerate the keyframe (up to 3 attempts total); if none
          // clears them, this segment gets NO video. The keyframe
          // image itself is never face-swapped. The itemized verdict
          // is written to the node either way (server-side too).
          let kfBlobKey: string | null = null;
          let kfAccepted = false;
          try {
            const stageHint =
              i === 1
                ? "整段动作的开场画面"
                : `整段动作进行到第 ${i}/${count} 阶段的画面，承接上一段的动作进度，不要回到开场姿势`;
            // Beat mode: the keyframe is THIS beat's opening frame,
            // from the split's own keyframe prompt — not the whole
            // story squeezed into one still.
            const kfPrompt = beat
              ? `${namePrefix}${beat.keyframePrompt}（分段关键帧：第 ${i} 段/共 ${count} 段「${beat.label}」的起始帧；本段节拍：${beat.beat}）`
              : `${namePrefix}${prompt.slice(0, 900)}（分段关键帧：第 ${i} 段/共 ${count} 段的起始帧，${stageHint}）`;
            patchNode(kf.id, { text: kfPrompt });
            const MAX_KF_ATTEMPTS = 3;
            let lastDrift = "";
            for (
              let attempt = 1;
              attempt <= MAX_KF_ATTEMPTS && !kfAccepted;
              attempt++
            ) {
              patchNode(node.id, {
                statusNote: `分段生成中：第 ${i}/${count} 段关键帧生成中（角色卡直传${attempt > 1 ? `，验脸未过后第 ${attempt} 次重生成` : ""}）…`,
              });
              if (attempt > 1) {
                patchNode(kf.id, {
                  status: "busy",
                  statusNote: `上一张关键帧验脸未过，正在重生成（第 ${attempt}/${MAX_KF_ATTEMPTS} 次）：${lastDrift}`,
                });
              }
              let kfStartNote: string | null = null;
              // v67: if this keyframe's backend job stalls (watchdog
              // verdict / poll deadline / a start call that never
              // returns), automatically re-run THIS keyframe — the
              // round waits for it and only moves on once it lands.
              const kfJob = await pollWithStallRestart(
                async () => {
                  if (identity) {
                    const started = await withTimeout(
                      api.generateKeyframeDirect({
                        projectId,
                        identityId: identity.id,
                        shotPrompt: kfPrompt,
                        styleText: "",
                        orientation: node.aspect,
                      }),
                      3 * 60 * 1000,
                    );
                    kfStartNote = started.note;
                    return started.jobId;
                  }
                  const started = await withTimeout(
                    api.generateImageDirect({
                      projectId,
                      nodeId: kf.id,
                      prompt: kfPrompt,
                      referenceBlobKey: ref!.blobKey!,
                      orientation: node.aspect,
                    }),
                    3 * 60 * 1000,
                  );
                  kfStartNote = started.note;
                  return started.jobId;
                },
                (jobId) => pollJobUntilDone(jobId, 20 * 60 * 1000),
                (restartNo, reason) => {
                  patchNode(node.id, {
                    statusNote: `分段生成中：第 ${i}/${count} 段关键帧卡住了（${reason}），正在自动重跑这一段的关键帧（第 ${restartNo} 次自动重启），它完成前不会开始下一段…`,
                  });
                  patchNode(kf.id, {
                    status: "busy",
                    jobId: null,
                    statusNote: `关键帧任务卡住，正在自动重跑这个节点（第 ${restartNo} 次自动重启）：${reason}`,
                  });
                },
              );
              if (!kfJob.resultBlobKey || !kfJob.resultUrl) {
                throw new Error("关键帧生成完成了但没拿到图片");
              }
              if (!faceRefBlobKey) {
                // No card reference to check against (the round
                // requires a card, so this is only a safety net):
                // accept the frame and say it was not face-checked.
                kfBlobKey = kfJob.resultBlobKey;
                kfAccepted = true;
                patchNode(kf.id, {
                  blobKey: kfJob.resultBlobKey,
                  url: kfJob.resultUrl,
                  mediaKind: "image",
                  status: "idle",
                  statusNote:
                    [kfStartNote, kfJob.note].filter(Boolean).join("；") ||
                    `第 ${i} 段关键帧 · 角色卡直传（本轮没有验脸基准，未验脸）`,
                });
                break;
              }
              patchNode(kf.id, {
                blobKey: kfJob.resultBlobKey,
                url: kfJob.resultUrl,
                mediaKind: "image",
                status: "busy",
                statusNote: `第 ${i} 段关键帧（第 ${attempt} 次）已出，正在对着角色卡${faceRefKind === "crop" ? "特写肖像格" : "整卡"}逐项验脸：脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容、脸部光线、脸部变形、服装颜色（v48：脸只记录不拦——视频出片后逐帧换脸、换脸后验脸才是放行条件；只有脸部变形与看不到脸还拦）…`,
              });
              // ---- Keyframe check (v48 re-scope): the SAME 10-item
              // check runs and its verdict is recorded on the node,
              // but the face no longer gates the keyframe — the
              // finished clip is face-swapped frame by frame and the
              // post-swap clip check is the release gate, so a low
              // face score / drifted face traits / drifted makeup are
              // disclosed, not blocking. The keyframe image itself is
              // NEVER face-swapped (user: 换脸是在视频换，帧图不换；
              // the v47 keyframe swap is removed). What still blocks:
              // 脸部变形 (the video swap pastes the card's face onto
              // the frame's own landmarks — a warped head stays
              // warped) and 看不到脸 (nothing to anchor, nothing to
              // swap). Those regenerate the keyframe within the same
              // 3-attempt budget; the server gate in
              // startGenerationJob enforces the identical rule for
              // every caller.
              const check: FaceCheck = await checkFace({
                kind: "keyframe",
                faceRefBlobKey,
                faceRefKind,
                frameBlobKey: kfJob.resultBlobKey,
                // v45: the verdict also lands on the keyframe node
                // server-side before the action returns.
                projectId,
                nodeId: kf.id,
              });
              const deformationDrifted = check.items.some(
                (it) => it.key === "deformation" && !it.match,
              );
              const kfBlocked = check.unverifiable || deformationDrifted;
              if (!kfBlocked) {
                kfBlobKey = kfJob.resultBlobKey;
                kfAccepted = true;
                // The face verdict is disclosed either way — a bare
                // "通过" must never contradict the judge's itemized
                // verdict, and a recorded face failure must say WHY
                // the frame still anchors the segment (the clip's
                // face gets replaced, then re-judged).
                const deviations = check.items.filter((it) => !it.match);
                patchNode(kf.id, {
                  blobKey: kfJob.resultBlobKey,
                  url: kfJob.resultUrl,
                  mediaKind: "image",
                  status: "idle",
                  statusNote: check.pass
                    ? `第 ${i} 段关键帧验脸通过（脸 ${check.faceScore} 分、妆 ${check.makeupScore ?? "—"} 分${attempt > 1 ? `，第 ${attempt} 次才过` : ""}）：${check.summary}。关键帧图保持原样、不换脸；本段视频出片后会逐帧换脸、再验换脸后的脸`
                    : `第 ${i} 段关键帧验脸已记录（脸 ${check.faceScore} 分、妆 ${check.makeupScore ?? "—"} 分，未过旧线，但关键帧的脸只记录、不拦${deviations.length ? `；偏差项：${deviations.map((d) => `${d.label}：${d.note}`).join("；")}` : ""}）。关键帧图保持原样、不换脸——本段视频出片后逐帧换脸，换脸后的抽帧验脸过线才采用`,
                });
                break;
              }
              lastDrift = check.unverifiable
                ? "画面里看不到主角的脸（没有脸可锚定，生成的视频里也没有脸可换）"
                : `脸部变形：${check.items.find((it) => it.key === "deformation")?.note ?? check.summary}（视频换脸是把卡上的脸贴到帧自己的地标位置上，被拉长/压扁的头形换脸修不了）`;
              // The blocked attempt's frame stays on the node while
              // the next attempt runs — and, on the last attempt, as
              // evidence. It is NEVER the video's first frame:
              // kfBlobKey is only set for an unblocked frame.
              if (attempt === MAX_KF_ATTEMPTS) {
                failures.push({
                  index: i,
                  stage: "关键帧验脸",
                  error: `关键帧连续3次未过，已停住，未喂视频（卡点不是脸分，是${check.unverifiable ? "看不到主角的脸" : "脸部变形"}；最后一次脸 ${check.faceScore} 分、妆 ${check.makeupScore ?? "—"} 分，只记录）：${lastDrift}`,
                });
                patchNode(kf.id, {
                  status: "error",
                  jobId: null,
                  statusNote: `第 ${i} 段关键帧连续3次未过，已停住，未喂视频。卡点：${lastDrift}。脸分本身已不拦（最后一次脸 ${check.faceScore} 分、妆 ${check.makeupScore ?? "—"} 分，只记录在案）。重新点源视频节点的「分段生成」可再试这一段`,
                });
                patchNode(vid.id, {
                  status: "idle",
                  jobId: null,
                  statusNote: `第 ${i} 段已停住：关键帧${check.unverifiable ? "看不到主角的脸" : "脸部变形"}连续3次未过，未喂视频（逐项结论见左侧关键帧节点）`,
                });
              }
            }
          } catch (e) {
            if (isCancelledError(e)) {
              // The user cancelled this segment's keyframe job: stop
              // the round (same rule as a cancelled segment video).
              patchNode(kf.id, {
                status: "idle",
                jobId: null,
                statusNote: "已取消生成",
              });
              patchNode(vid.id, {
                status: "idle",
                jobId: null,
                statusNote: `第 ${i} 段未生成：本段关键帧的生成已被取消`,
              });
              patchNode(node.id, {
                status: "idle",
                statusNote: `分段生成已取消（在第 ${i} 段关键帧处停下）：已完成的 ${doneCount} 段保留在下方，未完成的段不再继续；要继续时重新点「分段生成」即可`,
              });
              queryClient.invalidateQueries({
                queryKey: ["assets", activeProjectId],
              });
              return;
            }
            const msg = errText(e);
            failures.push({ index: i, stage: "关键帧", error: msg });
            patchNode(kf.id, {
              status: "error",
              jobId: null,
              statusNote: `第 ${i} 段关键帧生成失败：${msg}。这一段先跳过，后面的段会继续；修好后重新点源视频节点的「分段生成」可补这一段`,
            });
            patchNode(vid.id, {
              status: "idle",
              jobId: null,
              statusNote: `第 ${i} 段未生成视频：本段关键帧失败（见左侧关键帧节点的失败原因）`,
            });
            continue;
          }
          if (!kfAccepted) continue;

          // ---- Segment i, step 2: its short clip, from that keyframe,
          // with the FULL lock set — keyframe as first frame PLUS the
          // card's face crops (portrait / 3/4 / side), fabric crop and
          // the verbatim face / costume-colour / makeup locks, forced
          // via templateIdentityId / templateBlobKey (v35 fix 1).
          // Then FACE-CHECKED (v42): the finished clip's first /
          // middle / last frames are compared against the card; a
          // drifted segment is regenerated ON ITS OWN (same verified
          // keyframe, same beat prompt — the rest of the round is
          // untouched), and the node keeps the best-scoring attempt.
          // v48: between generation and that check, the clip is
          // FACE-SWAPPED frame by frame on the server (faceSwapVideo)
          // and the check judges the SWAPPED clip — the raw clip's
          // check is kept only as the "before" record. A swap that
          // cannot run fails the segment loudly (the error lands in
          // this segment's failure entry); a swapped clip that fails
          // its check takes the same solo-regeneration path, and the
          // regenerated clip is swapped + checked again.
          try {
            // Beat mode: the clip performs ONLY this segment's beat
            // prompt (mega-prompt style, written by the split). The
            // node text IS this prompt, so a solo re-run of the
            // segment also uses its own beat, never the total prompt.
            // 段缝接法 (v61 D 锁): every seam but the last carries the
            // node's chosen join — the prompt ends the segment the
            // way that seam needs instead of always freezing the last
            // frame. Fallback (no-beat) prompts in combat mode also
            // pass the safety-translation dictionary client-side (the
            // beat path is translated server-side in the split).
            const seamSuffix =
              i < count
                ? `（段缝接法：${SEAM_LABELS[node.seamMode]}——${SEAM_PROMPT_SUFFIX[node.seamMode]}）`
                : "";
            const segPrompt = (
              beat
                ? `${namePrefix}${beat.videoPrompt}（分段生成：第 ${i} 段/共 ${count} 段，本段节拍「${beat.label}」，本段总时长只有 ${sec} 秒，本拍动作必须按 ${sec} 秒的节奏在 ${sec} 秒内完整演完、到达本拍的结尾状态，不要按更长时长铺陈、不要慢动作、不要只演一个开头，只演本段这一拍，不要演其他段的情节${i === count ? "，在本段结尾把整个故事收完" : ""}）`
                : `${namePrefix}${prompt.slice(0, 1500)}（分段生成：第 ${i} 段/共 ${count} 段，本段总时长只有 ${sec} 秒，只演整段动作的第 ${i} 个阶段，本阶段动作必须按 ${sec} 秒的节奏在 ${sec} 秒内完整演完，不要按更长时长铺陈、不要慢动作、不要只演一个开头${i > 1 ? "，从上一段结尾的动作状态自然承接，不要重新从头演" : ""}${i === count ? "，在本段结尾把动作收完" : ""}）`
            ) + seamSuffix;
            const segPromptFinal =
              node.combatEnabled && !beat
                ? applySafetyTranslation(segPrompt)
                : segPrompt;
            patchNode(vid.id, { text: segPromptFinal });
            const MAX_VID_ATTEMPTS = 2;
            type VidAttempt = {
              blobKey: string;
              url: string;
              measuredSec: number | null;
              note: string;
              /** Post-swap video face verdict — the release gate. */
              check: FaceCheck | null;
              checkError: string | null;
              /** Pre-swap (raw clip) face verdict — record only. */
              preCheck: FaceCheck | null;
              /** The Deep Live Cam video swap record, when it ran
               *  (v49: the completed async job — stats + post-swap
               *  verdict from getFaceSwapJob). */
              swap: ApiResponse<typeof api, "getFaceSwapJob"> | null;
            };
            const attemptRank = (a: VidAttempt): number =>
              (a.check?.pass ? 2 : a.check ? 1 : 0) * 1000 +
              (a.check?.faceScore ?? 0);
            let best: VidAttempt | null = null;
            for (
              let attempt = 1;
              attempt <= MAX_VID_ATTEMPTS;
              attempt++
            ) {
              patchNode(node.id, {
                statusNote: `分段生成中：第 ${i}/${count} 段视频生成中（${beat ? `本段节拍「${beat.label}」自己的提示词＋` : ""}关键帧首帧＋角色卡全套参考与五段锁，目标 ${sec} 秒${attempt > 1 ? `；上一版抽帧验脸未过，这是第 ${attempt} 次重生成` : ""}）…`,
              });
              // v67: if this segment's video job stalls, automatically
              // re-run THIS segment's video (same keyframe, same beat
              // prompt) — the round waits for it instead of failing
              // the segment or freezing on it.
              const vJob = await pollWithStallRestart(
                async () => {
                  const started = await withTimeout(
                    api.startGenerationJob({
                      projectId,
                      nodeId: vid.id,
                      kind: "video",
                      prompt: segPromptFinal,
                      referenceBlobKey: kfBlobKey ?? undefined,
                      dialogue:
                        i === 1 ? node.dialogue || undefined : undefined,
                      voiceLang: node.voiceLang,
                      voiceMode: i === 1 ? node.voiceMode : "mute",
                      orientation: node.aspect,
                      durationSec: sec,
                      templateIdentityId,
                      templateBlobKey,
                    }),
                    3 * 60 * 1000,
                  );
                  const startParts: string[] = [];
                  if (started.usedReference)
                    startParts.push("已用本段关键帧作首帧");
                  if (started.faceRefs > 0)
                    startParts.push(
                      `专用脸部参考已排第一位传入（共 ${started.faceRefs} 张：高清特写肖像＋头部多角度），提示词带锁脸指令`,
                    );
                  if (started.templateNames.length > 0)
                    startParts.push(
                      `已按「${started.templateNames.join("、")}」的角色卡模板生成：卡的脸部参考、面料参考与服装颜色、妆容锁全部传入`,
                    );
                  if (started.cropsUsed.length > 0)
                    startParts.push(`已裁并传入：${started.cropsUsed.join("、")}`);
                  patchNode(vid.id, {
                    status: "queued",
                    jobId: started.jobId,
                    statusNote:
                      startParts.length > 0
                        ? startParts.join(" · ")
                        : "已交给 Muse 生成本段视频",
                  });
                  return started.jobId;
                },
                (jobId) => pollJobUntilDone(jobId, 20 * 60 * 1000),
                (restartNo, reason) => {
                  patchNode(node.id, {
                    statusNote: `分段生成中：第 ${i}/${count} 段视频卡住了（${reason}），正在自动重跑这一段的视频（第 ${restartNo} 次自动重启），它完成前不会开始下一段…`,
                  });
                  patchNode(vid.id, {
                    status: "busy",
                    jobId: null,
                    statusNote: `视频任务卡住，正在自动重跑这个节点（第 ${restartNo} 次自动重启）：${reason}`,
                  });
                },
              );
              if (!vJob.resultBlobKey || !vJob.resultUrl) {
                throw new Error("视频生成完成了但没拿到视频");
              }
              // Captured as plain consts: property narrowing on
              // vJob does not survive into the swap-start closure
              // below, and the swap needs the narrowed string.
              const rawVideoBlobKey: string = vJob.resultBlobKey;
              // The server already enforced the target length at
              // completion (probe + trim); measure once more locally so
              // the node reports the clip's real length either way.
              let measuredSec: number | null = null;
              try {
                const loaded = await loadVideo(vJob.resultUrl);
                measuredSec = loaded.duration;
                loaded.dispose();
              } catch {
                measuredSec = null;
              }
              // v48 pipeline for this attempt: (1) face-check the RAW
              // clip — record only, it is the "before" verdict; (2)
              // face-swap the clip frame by frame on the server
              // (faceSwapVideo — a swap that cannot run throws and
              // fails this segment loudly, never silently skipped);
              // (3) face-check the SWAPPED clip with the same video
              // gate — THAT verdict is the release condition.
              let preCheck: FaceCheck | null = null;
              let swap: VidAttempt["swap"] = null;
              let check: FaceCheck | null = null;
              let checkError: string | null = null;
              let candBlobKey = vJob.resultBlobKey;
              let candUrl = vJob.resultUrl;
              if (faceRefBlobKey) {
                patchNode(vid.id, {
                  blobKey: vJob.resultBlobKey,
                  url: vJob.resultUrl,
                  mediaKind: "video",
                  status: "busy",
                  jobId: null,
                  statusNote: `第 ${i} 段视频（第 ${attempt} 次）已出，正在抽首/中/末帧记换脸前的验脸（只记录），随后逐帧换脸、再验换脸后的脸…`,
                });
                try {
                  const frames = await sampleFirstMidLast(vJob.resultUrl);
                  if (frames.length === 0) {
                    throw new Error("没能从视频里抽出帧");
                  }
                  preCheck = await checkFace({
                    kind: "video",
                    faceRefBlobKey,
                    faceRefKind,
                    frames,
                  });
                } catch {
                  // The "before" record is best-effort: its failure
                  // must not block the swap or the release gate.
                  preCheck = null;
                }
                patchNode(vid.id, {
                  statusNote: `第 ${i} 段视频（第 ${attempt} 次）换脸前验脸${preCheck ? `已记：可判读帧最低脸贴合 ${preCheck.faceScore} 分` : "没跑成（只记录项，不影响换脸）"}。正在用 Deep Live Cam 逐帧换脸（本机 CPU，48 帧约 6 分钟，请耐心等）…`,
                });
                // v49: the swap is ASYNC server-side (the v48 sync
                // call died at the action cap every time and the
                // finished swap never reached the node). Start it,
                // then poll: the completion — ingest, post-swap gate
                // on host-extracted frames, node write-back — runs
                // inside getFaceSwapJob on the server, and its
                // verdict IS this attempt's release gate. Only when
                // the server gate itself could not run do we fall
                // back to the browser-sampled checkFace on the
                // swapped clip (same rubric, same write-back).
                // v67: a stalled swap (dead process, a completion
                // claim that never finished, a poll that never
                // returned) restarts THIS swap the same way — the
                // faceSwapVideo start is dedupe-safe, so re-calling
                // it either resumes polling the same live job or
                // starts a fresh one when the old job is dead.
                swap = await pollWithStallRestart(
                  async () => {
                    const swapStart = await withTimeout(
                      api.faceSwapVideo({
                        projectId,
                        targetVideoBlobKey: rawVideoBlobKey,
                        nodeId: vid.id,
                        ...(faceRefKind === "crop"
                          ? { sourceBlobKey: faceRefBlobKey }
                          : identity
                            ? { identityId: identity.id }
                            : {}),
                      }),
                      3 * 60 * 1000,
                    );
                    return swapStart.jobId;
                  },
                  (jobId) =>
                    pollFaceSwapUntilDone(jobId, 25 * 60 * 1000, (elapsedMin) => {
                      patchNode(vid.id, {
                        statusNote: `第 ${i} 段视频（第 ${attempt} 次）正在逐帧换脸（Deep Live Cam 本机 CPU，已等约 ${elapsedMin} 分钟；换脸在服务端后台跑，关掉页面也会由看守任务收尾并写回本节点）…`,
                      });
                    }),
                  (restartNo, reason) => {
                    patchNode(node.id, {
                      statusNote: `分段生成中：第 ${i}/${count} 段视频的换脸卡住了（${reason}），正在自动重跑这一段的换脸（第 ${restartNo} 次自动重启），它完成前不会开始下一段…`,
                    });
                    patchNode(vid.id, {
                      status: "busy",
                      jobId: null,
                      statusNote: `换脸卡住，正在自动重跑（第 ${restartNo} 次自动重启）：${reason}`,
                    });
                  },
                );
                if (!swap.newBlobKey || !swap.url) {
                  throw new Error("换脸完成了但没拿到换脸后的视频");
                }
                candBlobKey = swap.newBlobKey;
                candUrl = swap.url;
                if (swap.verdict) {
                  check = {
                    ...swap.verdict,
                    writeBack: swap.writeBack,
                    writeBackError: swap.writeBackError,
                  };
                  patchNode(vid.id, {
                    blobKey: candBlobKey,
                    url: candUrl,
                    mediaKind: "video",
                    status: "busy",
                    jobId: null,
                    statusNote: `第 ${i} 段视频已逐帧换脸（换了 ${swap.swapped}/${swap.frames} 帧${swap.statsKnown ? `，换脸后相似度平均 ${swap.simMean}` : ""}），换脸后验脸${swap.verdict.pass ? `通过（可判读帧最低脸贴合 ${swap.verdict.faceScore} 分）` : swap.verdict.unverifiable ? "没法严判（抽帧里看不到脸）" : `未过（可判读帧最低脸贴合 ${swap.verdict.faceScore} 分）`}——换脸记录与结论已由服务端写回本节点`,
                  });
                } else {
                  patchNode(vid.id, {
                    blobKey: candBlobKey,
                    url: candUrl,
                    mediaKind: "video",
                    status: "busy",
                    jobId: null,
                    statusNote: `第 ${i} 段视频已逐帧换脸（换了 ${swap.swapped}/${swap.frames} 帧），但服务端换脸后验脸没跑成（${swap.verdictError || "原因不明"}），正在浏览器里抽换脸后视频的首/中/末帧补跑同一套 10 项验脸——过线才采用…`,
                  });
                  try {
                    const frames = await sampleFirstMidLast(candUrl);
                    if (frames.length === 0) {
                      throw new Error("没能从换脸后的视频里抽出帧");
                    }
                    check = await checkFace({
                      kind: "video",
                      faceRefBlobKey,
                      faceRefKind,
                      frames,
                      // v45: the verdict also lands on the segment
                      // video node server-side before returning.
                      projectId,
                      nodeId: vid.id,
                    });
                  } catch (e) {
                    checkError = errText(e);
                  }
                }
              }
              const cand: VidAttempt = {
                blobKey: candBlobKey,
                url: candUrl,
                measuredSec,
                note: vJob.note ?? "",
                check,
                checkError,
                preCheck,
                swap,
              };
              if (!best || attemptRank(cand) > attemptRank(best)) {
                best = cand;
              }
              if (!check) break; // the check itself could not run — do not burn another generation on an unverifiable verdict
              if (check.pass || check.unverifiable) break;
              if (attempt < MAX_VID_ATTEMPTS) {
                patchNode(vid.id, {
                  statusNote: `第 ${i} 段视频换脸后抽帧验脸未过（可判读帧里最低脸贴合 ${check.faceScore} 分）：${videoDriftText(check)}。正在单独重生成这一段（关键帧与本段提示词不变，重生后同样先换脸再验，其他段不受影响）…`,
                });
              }
            }
            const b = best;
            if (!b) throw new Error("视频生成完成了但没拿到视频");
            // v48: the note leads with the swap record (frames
            // swapped + similarities before/after) and the POST-SWAP
            // verdict — that verdict is the release condition now.
            const swapText = b.swap
              ? `已逐帧换脸（换了 ${b.swap.swapped}/${b.swap.frames} 帧${b.swap.skipped ? `，${b.swap.skipped} 帧没检出主角的脸、原样保留` : ""}${b.swap.statsKnown ? `；换脸后每帧与卡上源脸的相似度平均 ${b.swap.simMean}、最低 ${b.swap.simMin}、最高 ${b.swap.simMax}` : ""}${b.preCheck ? `；换脸前验脸最低脸贴合 ${b.preCheck.faceScore} 分` : ""}）`
              : "本轮没有验脸基准，未做换脸";
            const faceNote = !b.check
              ? `${swapText}；换脸后抽帧验脸没跑成（${b.checkError ?? "没有验脸基准"}），本段未经换脸后验脸`
              : b.check.pass
                ? `${swapText}；换脸后抽帧验脸通过（首/中/末帧最低脸贴合 ${b.check.faceScore} 分）：${b.check.summary}`
                : b.check.unverifiable
                  ? `${swapText}；换脸后抽帧里脸太小或看不清，没法严判（${b.check.summary}），已保留本段`
                  : `${swapText}；换脸后抽帧验脸未过（已单独重生成 ${MAX_VID_ATTEMPTS - 1} 次，保留的是几次里脸最贴卡的一版）：${videoDriftText(b.check)}`;
            if (b.check && !b.check.pass && !b.check.unverifiable) {
              faceFailures.push(i);
            }
            // The face verdict also lands in the node's verifyReport
            // (v43): before v43 it lived only in this statusNote,
            // where the prompt-based 抽帧核对 overwrote it — the user
            // read a "62/100, 4 drifts" report that never mentioned
            // the face. A later full 重新核对 replaces this with the
            // combined report (which now face-checks against the
            // same card), so the face verdict is never the thing that
            // silently disappears.
            const swapReportLines = b.swap
              ? [
                  `视频换脸记录（Deep Live Cam · inswapper 逐帧换脸，本机 CPU）：源脸＝${b.swap.sourceHow}；共 ${b.swap.frames} 帧，换了 ${b.swap.swapped} 帧，${b.swap.skipped} 帧没检出主角的脸、原样保留；每帧换的都是最右侧那张脸（主角），原音轨已拷回。`,
                  ...(b.swap.statsKnown
                    ? [
                        `换脸相似度（ArcFace 余弦，越接近 1 越是同一个人）：换脸后每帧平均 ${b.swap.simMean}、最低 ${b.swap.simMin}、最高 ${b.swap.simMax}（单帧极低多半是极端侧脸或遮挡，不按单帧判整段）${b.preCheck ? `；换脸前（原视频）验脸最低脸贴合 ${b.preCheck.faceScore} 分——${b.preCheck.summary}` : "；换脸前验脸没跑成（只记录项）"}。`,
                      ]
                    : []),
                  "",
                ]
              : [];
            const faceReport = b.check
              ? [
                  ...swapReportLines,
                  `脸部核对（换脸后 · 分段验脸闸门 · 对角色卡${faceRefKind === "crop" ? "特写肖像格" : "整卡"}）：${
                    b.check.pass
                      ? "✓ 通过"
                      : b.check.unverifiable
                        ? "？ 抽帧里脸太小或看不清，没法严判"
                        : "✗ 未过——脸部漂移"
                  }（可判读帧最低脸贴合 ${b.check.faceScore} 分，过线标准：每帧同一个人且脸 ≥78、妆容路数与服装颜色对得上、脸部光线（方向/明暗/色温）与卡一致、脸不变形）`,
                  ...b.check.frames.map(
                    (f) =>
                      `· ${f.label}：${f.faceVisible ? `脸贴合 ${f.faceScore} 分${f.samePerson ? "" : "、已不是卡上同一个人"}${f.makeupMatch ? "" : "、妆容路数不对"}${f.costumeMatch ? "" : "、服装颜色不对"}${f.lightingMatch ? "" : "、脸部光线不对（方向/明暗/色温与卡不一致）"}${f.deformed ? "、脸部变形（五官比例被拉扯）" : ""}——${f.note}` : `看不到脸——${f.note}`}`,
                  ),
                  b.check.summary,
                  "",
                  "动作 / 场景 / 镜头的完整抽帧核对：点下方「重新核对」跑（同样包含对卡验脸）。",
                ].join("\n")
              : swapReportLines.length
                ? [
                    ...swapReportLines,
                    `换脸后抽帧验脸没跑成（${b.checkError ?? "没有验脸基准"}），本段未经换脸后验脸。`,
                  ].join("\n")
                : null;
            patchNode(vid.id, {
              blobKey: b.blobKey,
              url: b.url,
              mediaKind: "video",
              status: "idle",
              jobId: null,
              ...(faceReport ? { verifyReport: faceReport } : {}),
              statusNote: `第 ${i} 段 · ${b.measuredSec != null ? `实测 ${formatSeconds(b.measuredSec)} 秒（目标 ${sec} 秒）` : `目标 ${sec} 秒`} · ${faceNote}${b.note ? ` · ${b.note}` : ""}`,
            });
            doneCount += 1;
          } catch (e) {
            if (isCancelledError(e)) {
              // The user pressed 「取消生成」 on this segment's own
              // node: the segment stops here AND the round stops with
              // it — later segments must not start generating behind
              // the user's back after an explicit stop. (A genuine
              // failure below keeps the old behaviour: record it and
              // let later segments run.)
              patchNode(vid.id, {
                status: "idle",
                jobId: null,
                statusNote: "已取消生成",
              });
              patchNode(node.id, {
                status: "idle",
                statusNote: `分段生成已取消（在第 ${i} 段停下）：已完成的 ${doneCount} 段保留在下方，未完成的段不再继续生成；要继续时重新点「分段生成」即可`,
              });
              queryClient.invalidateQueries({
                queryKey: ["assets", activeProjectId],
              });
              return;
            }
            const msg = errText(e);
            failures.push({ index: i, stage: "视频", error: msg });
            patchNode(vid.id, {
              status: "error",
              jobId: null,
              statusNote: `第 ${i} 段视频生成失败：${msg}。本段关键帧已保留在左侧——选中这个视频节点点「生成视频」就能单独重跑这一段（用的仍是本段自己的节拍提示词，会带角色卡全套参考与脸锁 / 面部特征 / 服装颜色 / 妆容 / 脸部光线五段锁，时长 ${sec} 秒会写进下游提示词要求按这个节奏演完，超长时服务端裁切只是兜底并会如实注明）`,
            });
            // Do NOT abort the round: later segments still run.
          }
        }
        // How the prompts were fed this round, stated on the source
        // node either way: per-beat split, or the whole-prompt
        // fallback WITH its reason (v41 — never silent).
        const beatSummary = beats
          ? `本轮提示词按节拍拆分：${beats.map((b, i) => `第 ${i + 1} 段「${b.label}」`).join("、")}，每段只用自己那一拍的提示词生成`
          : `本轮节拍拆分没成功（${beatSplitError ?? "原因不明"}），已回退为整段总提示词逐段生成；可稍后重新点「分段生成」重试拆分`;
        // Face-gate outcome for the round (v42): keyframes that never
        // passed are already in `failures` (stage 关键帧验脸， no video
        // was made from them); clips whose sampled frames still did
        // not match the card after their solo regeneration are listed
        // separately — they exist on the canvas (best attempt kept)
        // but must not read as clean passes.
        const faceSummary =
          faceFailures.length > 0
            ? `脸核对：第 ${faceFailures.join("、")} 段的成片换脸后抽帧验脸未过（已按段自动重生成、保留最贴卡的一版，换脸记录与逐帧结论在该段视频节点上；选中该段点「生成视频」可再单独重跑）`
            : "脸核对：每段关键帧的脸已逐项记录（只记录不拦），每段成片都逐帧换脸且换脸后抽帧验脸通过";
        if (failures.length === 0 && faceFailures.length === 0) {
          patchNode(node.id, {
            status: "idle",
            statusNote: `分段生成完成：${count} 段已按顺序铺在下方并连线（第 1 段 → 第 ${count} 段），按顺序播放就是完整一条，每段目标 ${sec} 秒。${faceSummary}。${beatSummary}`,
          });
        } else if (failures.length === 0) {
          patchNode(node.id, {
            status: "error",
            statusNote: `分段生成结束：${count} 段视频都生成了，但${faceSummary}。其余段的脸都贴卡。${beatSummary}`,
          });
        } else {
          const failText = failures
            .map((f) => `第 ${f.index} 段${f.stage}失败（${f.error}）`)
            .join("；");
          patchNode(node.id, {
            status: "error",
            statusNote: `分段生成结束：成功 ${doneCount}/${count} 段，失败 ${failures.length} 段——${failText}。已完成的段全部保留在下方；失败段按它自己节点上的说明单独重跑即可，不用重跑整轮。${faceFailures.length > 0 ? `${faceSummary}。` : ""}${beatSummary}`,
          });
        }
        queryClient.invalidateQueries({
          queryKey: ["assets", activeProjectId],
        });
      } catch (e) {
        patchNode(node.id, {
          status: "error",
          statusNote: `分段生成没能启动：${errText(e)}`,
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProjectId, patchNode, applyGraph, pollJobUntilDone, pollFaceSwapUntilDone],
  );

  const onGenerateVideo = useCallback(
    async (node: CanvasNode) => {
      const g = graphRef.current;
      const prompt = effectivePrompt(g, node);
      if (!prompt) {
        patchNode(node.id, {
          status: "error",
          statusNote: "先写视频提示词，或把一个提示词节点连到这个节点",
        });
        return;
      }
      // Reference lookup walks the whole upstream chain (image → prompt →
      // video included). A wired-but-empty image node is an explicit error,
      // never a silent text-only generation.
      const resolved = resolveUpstreamImage(g, node);
      const ref = resolved.ref;
      if (!ref && resolved.pendingImage) {
        patchNode(node.id, {
          status: "error",
          statusNote: `连线里有图片节点「${resolved.pendingImage.title}」但它还没有图片——先让它生成图片，或断开这条连线再生成视频`,
        });
        return;
      }
      if (node.segmented) {
        void runSegmentedGeneration(node, prompt, resolved);
        return;
      }
      patchNode(node.id, { status: "busy", statusNote: null });
      let referenceBlobKey: string | undefined;
      let referenceJpegBase64: string | undefined;
      if (ref?.blobKey) {
        referenceBlobKey = ref.blobKey;
      } else if (ref?.url) {
        referenceJpegBase64 = await urlToJpegBase64(ref.url, 1600).catch(
          () => undefined,
        );
      }
      startJob.mutate({
        node,
        kind: "video",
        prompt,
        referenceBlobKey,
        referenceJpegBase64,
        dialogue: node.dialogue,
        voiceLang: node.voiceLang,
        voiceMode: node.voiceMode,
        portraitBox: node.portraitBox,
        // Segment video nodes carry their character template + hard
        // length target on the node itself, so a solo re-run of one
        // segment goes through the same full-lock, duration-enforced
        // channel as the segmented round that created it.
        templateIdentityId: node.templateIdentityId ?? undefined,
        templateBlobKey: node.templateBlobKey ?? undefined,
        durationSec: node.clipDurationSec ?? undefined,
        expectReference: ref !== null,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, startJob, runSegmentedGeneration],
  );

  const onPickPortrait = useCallback(
    (videoNode: CanvasNode, refNode: CanvasNode) => {
      setPortraitPick({ videoNodeId: videoNode.id, refNodeId: refNode.id });
    },
    [],
  );

  /* ---------- 漫剧管线：推镜兜底 ---------- */

  /** 推镜出片入口（v35 建、v37 改两步）：推镜只能推单张场景关键帧，
   *  绝不能推整张多格角色卡——用户在角色卡节点上点推镜，镜头扫过
   *  整卡的格子、标题和文字，出来的根本不是一段戏。现在任何图点
   *  推镜都先经服务端检查：单张图原样打开；多格角色卡自动换成它
   *  特写肖像格的裁片（原图裁切）当画面；卡上取不到肖像格时直接
   *  拦下并在节点上写明先出关键帧再推镜，绝不打开整卡。
   *  v37 为什么拆两步：v36 把「闸门判定＋完整分析（单次视觉调用
   *  实测约 70 秒）」全塞进一次 preparePanSource 调用，用户真画布
   *  上这条调用超出了客户端传输的确认时限，还没等到服务端答复就
   *  断成「The app could not confirm the result」——浮层永远开不
   *  出来（沙盒的动作通道能等几分钟，所以沙盒里验过、真机不行）。
   *  现在拆成 checkPanSheet（两道便宜判定，几秒）＋ cropPanPortrait
   *  （一次定位调用，约 35–55 秒，与能正常确认的反推提示词同量
   *  级），每次调用只背一次重视觉调用；定位没拿到结论时整条动作
   *  重调一次（新的确认窗口），不在一次调用里叠重试。判定与裁片
   *  服务端按 blobKey 缓存，同一张卡再点推镜直接秒开。 */
  const openPanFor = useCallback(
    async (input: {
      blobKey: string | null;
      url: string;
      title: string;
      sourceNodeId?: string;
    }) => {
      if (!input.blobKey || !activeProjectId) {
        // No stored blob to analyse (legacy URL-only node): the
        // server check cannot run, so open what we have.
        setPanTarget({ url: input.url, title: input.title });
        return;
      }
      const blobKey = input.blobKey;
      const projectId = activeProjectId;
      if (input.sourceNodeId) {
        patchNode(input.sourceNodeId, {
          status: "busy",
          statusNote: "正在准备推镜画面：先检查这张图是不是多格角色卡…",
        });
      }
      try {
        const chk = await api.checkPanSheet({ blobKey });
        if (!chk.isSheet) {
          if (input.sourceNodeId) {
            patchNode(input.sourceNodeId, {
              status: "idle",
              statusNote: null,
            });
          }
          setPanTarget({
            url: input.url,
            title: input.title,
            sourceNote: "已确认是单张图（不是多格拼版卡），直接推镜",
          });
          return;
        }
        if (input.sourceNodeId) {
          patchNode(input.sourceNodeId, {
            status: "busy",
            statusNote:
              "已确认是多格角色卡：正在定位并裁出特写肖像格（约半分钟）…",
          });
        }
        let res = await api.cropPanPortrait({ projectId, blobKey });
        if (res.outcome === "inconclusive") {
          // The locator call itself failed: retry the whole action
          // once — a fresh transport confirmation window — instead of
          // stacking retries inside one invocation (the v36 failure).
          res = await api.cropPanPortrait({ projectId, blobKey });
        }
        if (res.outcome !== "cropped" || !res.url) {
          throw new Error(res.sourceNote);
        }
        if (input.sourceNodeId) {
          patchNode(input.sourceNodeId, {
            status: "idle",
            statusNote: res.sourceNote,
          });
        }
        setPanTarget({
          url: res.url,
          title: `${input.title} · 特写肖像`,
          sourceNote: res.sourceNote,
        });
      } catch (e) {
        if (input.sourceNodeId) {
          patchNode(input.sourceNodeId, {
            status: "error",
            statusNote: errText(e),
          });
        } else {
          setTopError(errText(e));
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProjectId, patchNode],
  );

  const onPanImage = useCallback(
    (node: CanvasNode) => {
      if (!node.url) return;
      void openPanFor({
        blobKey: node.blobKey,
        url: node.url,
        title: node.title,
        sourceNodeId: node.id,
      });
    },
    [openPanFor],
  );

  /** Manual Deep Live Cam VIDEO face swap (v48 button, v49 async):
   *  the video node's 「换脸修复」 button. Starts the async swap on
   *  the server for THIS node's video (source face resolved
   *  server-side from the project identity — named explicitly when
   *  this segment video node remembers its character template), shows
   *  a live 正在换脸 state with elapsed minutes, and polls
   *  getFaceSwapJob. The completion runs server-side (ingest +
   *  post-swap face gate + node write-back) and is also driven by a
   *  server-spawned watcher task, so it lands even if this page is
   *  closed meanwhile. Only a passing post-swap verdict points the
   *  node at the swapped clip (a NEW asset; the original video stays
   *  in the library) — otherwise the node keeps the original video
   *  and carries the swap record + verdict saying why. A failure is
   *  stated on the node, never silent. Pure CPU: a 48-frame clip
   *  takes ~6 minutes. */
  const onFaceSwapVideo = useCallback(
    async (node: CanvasNode) => {
      if (!node.blobKey || !activeProjectId) return;
      const projectId = activeProjectId;
      patchNode(node.id, {
        status: "busy",
        statusNote:
          "正在启动 Deep Live Cam 逐帧换脸（服务端后台跑，本机 CPU，48 帧约 6 分钟）：源脸取项目角色卡的特写肖像格，每帧换最右侧那张脸（主角），原音轨会拷回；换完先抽帧验脸，过线才把本节点换成换脸版…",
      });
      try {
        const started = await api.faceSwapVideo({
          projectId,
          targetVideoBlobKey: node.blobKey,
          ...(node.templateIdentityId
            ? { identityId: node.templateIdentityId }
            : {}),
          ...(node.templateBlobKey
            ? { cardBlobKey: node.templateBlobKey }
            : {}),
          nodeId: node.id,
        });
        const done = await pollFaceSwapUntilDone(
          started.jobId,
          25 * 60 * 1000,
          (elapsedMin) => {
            patchNode(node.id, {
              status: "busy",
              statusNote: `正在换脸：Deep Live Cam 已在服务端后台逐帧换脸约 ${elapsedMin} 分钟（48 帧约 6 分钟，帧多更久）——换脸在后台跑，关掉页面也会由看守任务收尾并把记录写回本节点…`,
            });
          },
        );
        if (!done.newBlobKey || !done.url) {
          throw new Error("换脸完成了但没拿到换脸后的视频");
        }
        const verdict = done.verdict;
        const verdictLines = verdict
          ? [
              `换脸后验脸（分段验脸闸门 · 对角色卡特写肖像格）：${verdict.pass ? "✓ 通过" : verdict.unverifiable ? "？ 抽帧里脸太小或看不清，没法严判" : "✗ 未过——脸部漂移"}（可判读帧最低脸贴合 ${verdict.faceScore} 分，过线标准：每帧同一个人且脸 ≥78、妆容路数与服装颜色对得上、脸部光线与卡一致、脸不变形）`,
              ...verdict.frames.map(
                (f) =>
                  `· ${f.label}：${f.faceVisible ? `脸贴合 ${f.faceScore} 分${f.samePerson ? "" : "、已不是卡上同一个人"}${f.makeupMatch ? "" : "、妆容路数不对"}${f.costumeMatch ? "" : "、服装颜色不对"}${f.lightingMatch ? "" : "、脸部光线不对（方向/明暗/色温与卡不一致）"}${f.deformed ? "、脸部变形（五官比例被拉扯）" : ""}——${f.note}` : `看不到脸——${f.note}`}`,
              ),
              verdict.summary,
            ]
          : [
              `换脸后验脸没跑成（${done.verdictError || "原因不明"}）：没有验脸结论前不采用换脸版，节点保留原视频。`,
            ];
        patchNode(node.id, {
          ...(done.adopted
            ? {
                blobKey: done.newBlobKey,
                url: done.url,
                mediaKind: "video" as const,
              }
            : {}),
          status: "idle",
          verifyReport: [
            `视频换脸记录（Deep Live Cam · inswapper 逐帧换脸，本机 CPU）：源脸＝${done.sourceHow}；共 ${done.frames} 帧，换了 ${done.swapped} 帧，${done.skipped} 帧没检出主角的脸、原样保留；每帧换的都是最右侧那张脸（主角；绝不按最大脸选——最大那张可能是配角）。原视频的音轨已拷回。`,
            ...(done.statsKnown
              ? [
                  `换脸后每帧脸与源脸的身份相似度（ArcFace 余弦，越接近 1 越是同一个人）：平均 ${done.simMean}、最低 ${done.simMin}、最高 ${done.simMax}。单帧极低多半是极端侧脸或遮挡，不按单帧判整段失败。`,
                  done.sourcePadded
                    ? "源肖像的脸占满画面，已自动加边距后才检出脸（不加边距检测器会报 0 张脸）。"
                    : "源肖像未加边距即检出脸。",
                ]
              : []),
            "",
            ...verdictLines,
            "",
            done.adopted
              ? "本节点现在播放的是换脸后的视频（新素材，原视频未动、还在素材库里）。"
              : "换脸版已存入素材库（新素材，原视频未动）；本节点保留原视频。点下方「重新核对」可连同动作/场景一起验原视频。",
          ].join("\n"),
          statusNote: done.adopted
            ? `已对视频逐帧换脸并通过换脸后验脸（可判读帧最低脸贴合 ${verdict?.faceScore ?? "—"} 分${done.statsKnown ? `，相似度平均 ${done.simMean}` : ""}，源脸＝${done.sourceHow}）：本节点现在是换脸后的视频——记录与逐帧结论在节点下方`
            : `已对视频逐帧换脸（换了 ${done.swapped}/${done.frames} 帧${done.statsKnown ? `，相似度平均 ${done.simMean}` : ""}，源脸＝${done.sourceHow}），但${verdict ? (verdict.unverifiable ? "换脸后抽帧里脸太小或看不清、没法严判" : `换脸后验脸未过（可判读帧最低脸贴合 ${verdict.faceScore} 分）`) : "换脸后验脸没跑成"}——本节点保留原视频，换脸版已存入素材库，记录与结论在节点下方`,
        });
        queryClient.invalidateQueries({
          queryKey: ["assets", projectId],
        });
      } catch (e) {
        patchNode(node.id, {
          status: "error",
          statusNote: `视频换脸修复没跑成：${errText(e)}`,
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProjectId, patchNode, pollFaceSwapUntilDone],
  );

  const onPanDone = useCallback(
    (video: { blobKey: string; url: string }) => {
      const node = addNodeAtCenter("video");
      patchNode(node.id, {
        blobKey: video.blobKey,
        url: video.url,
        mediaKind: "video",
        title: panTarget ? `推镜 · ${panTarget.title}`.slice(0, 40) : "推镜视频",
        statusNote: "推镜出片：由关键帧原像素渲染，只移动镜头、未重画人物",
      });
      setPanTarget(null);
      setPanel(null);
      queryClient.invalidateQueries({
        queryKey: ["assets", activeProjectId],
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [addNodeAtCenter, patchNode, panTarget, activeProjectId],
  );

  /** Pipeline keyframe → video: lay the frame and a motion-only video
   *  node onto the canvas, wire frame → video, and start the job. The
   *  frame travels as the video's first-frame reference; the character
   *  card template locks the person. */
  const onKeyframeToVideo = useCallback(
    (kf: KeyframeRef, motionPrompt: string) => {
      const g = graphRef.current;
      const center = {
        x: (window.innerWidth / 2 - g.viewport.x) / g.viewport.k,
        y: (window.innerHeight / 2 - g.viewport.y) / g.viewport.k,
      };
      const img = makeNode("image", center.x - 340, center.y - 190, "");
      img.title = kf.title.slice(0, 40);
      img.url = kf.url;
      img.blobKey = kf.blobKey;
      img.mediaKind = "image";
      img.aspect = "landscape";
      const vid = makeNode("video", center.x + 40, center.y - 250, motionPrompt);
      vid.title = `视频 · ${kf.title}`.slice(0, 40);
      applyGraph(
        {
          ...g,
          nodes: [...g.nodes, img, vid],
          edges: [...g.edges, { id: uid(), from: img.id, to: vid.id }],
        },
        true,
      );
      setPanel(null);
      void onGenerateVideo(vid);
    },
    [applyGraph, onGenerateVideo],
  );

  const onKeyframeToCanvas = useCallback(
    (kf: KeyframeRef) => {
      const node = addNodeAtCenter("image", "");
      patchNode(node.id, {
        blobKey: kf.blobKey,
        url: kf.url,
        mediaKind: "image",
        title: kf.title.slice(0, 40),
      });
      setPanel(null);
    },
    [addNodeAtCenter, patchNode],
  );

  /* ---------- 导演手册 (director's manual) ----------
     The manual node carries the whole episode document as JSON; the
     panel edits it through these callbacks. Per-shot generation reuses
     the existing channels untouched: keyframes are generated in the
     panel via generateKeyframeDirect and placed here as image nodes;
     videos are ordinary video nodes wired keyframe → video and run
     through onGenerateVideo (so the full server-side lock set, the
     duration enforcement and the cancel button all apply as usual). */

  const patchManual = useCallback(
    (nodeId: string, manual: EpisodeManual) => {
      patchNode(nodeId, { manualJson: JSON.stringify(manual) });
    },
    [patchNode],
  );

  const patchManualShot = useCallback(
    (nodeId: string, shotNo: number, partial: Partial<ManualShot>) => {
      const g = graphRef.current;
      const node = g.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const manual = parseManual(node.manualJson);
      if (!manual) return;
      patchManual(nodeId, {
        ...manual,
        shots: manual.shots.map((s) =>
          s.no === shotNo ? { ...s, ...partial } : s,
        ),
      });
    },
    [patchManual],
  );

  /** Place a finished manual-shot keyframe as an image node to the
   *  right of the manual node (stacked by shot), wired manual → frame.
   *  Returns the placed node's id. */
  const placeManualKeyframe = useCallback(
    (
      manualNode: CanvasNode,
      shot: ManualShot,
      kf: { blobKey: string; url: string },
    ): string => {
      const g = graphRef.current;
      const img = makeNode(
        "image",
        manualNode.x + manualNode.w + 60,
        manualNode.y + (shot.no - 1) * 420,
        shot.imagePrompt,
      );
      img.title = `首帧 ${shot.firstFrameCode} · ${shot.title}`.slice(0, 40);
      img.url = kf.url;
      img.blobKey = kf.blobKey;
      img.mediaKind = "image";
      const manual = parseManual(manualNode.manualJson);
      img.aspect = manual?.aspect ?? "landscape";
      img.statusNote = `导演手册第 ${shot.no} 镜「${shot.title}」的首帧（${shot.firstFrameCode}）：A 段提示词按角色卡模板直传生成`;
      applyGraph(
        {
          ...g,
          nodes: [...g.nodes, img],
          edges: [...g.edges, { id: uid(), from: manualNode.id, to: img.id }],
        },
        true,
      );
      return img.id;
    },
    [applyGraph],
  );

  /** One manual shot → video: lay a video node wired from the shot's
   *  keyframe node, carrying the B段 segments as its prompt (with their
   *  time ranges), the shot's dialogue, its hard duration and its lead
   *  character's template — then run the ordinary video generation.
   *  Returns false when the shot has no usable keyframe yet. */
  const startManualShotVideo = useCallback(
    (
      manualNode: CanvasNode,
      manual: EpisodeManual,
      shot: ManualShot,
    ): boolean => {
      const g = graphRef.current;
      const kfNode = shot.keyframeNodeId
        ? g.nodes.find((n) => n.id === shot.keyframeNodeId)
        : null;
      if (!kfNode?.blobKey) return false;
      const fmtSec = (n: number) =>
        Number.isInteger(n) ? String(n) : n.toFixed(1);
      const bPrompt =
        (shot.segments.length > 0
          ? shot.segments
              .map(
                (s) =>
                  `${fmtSec(s.startSec)}–${fmtSec(s.endSec)} 秒：${s.prompt}`,
              )
              .join("\n")
          : shot.imagePrompt) +
        // 段缝接法 + 打戏强度 (v61): this shot's seam to the next one
        // is written into the video prompt so the clip ends the way
        // the chosen join needs (not always a frozen last frame).
        `\n段缝接法（本镜与下一镜之间）：${SEAM_LABELS[shot.seamToNext]}——${SEAM_PROMPT_SUFFIX[shot.seamToNext]}` +
        (manual.combatEnabled
          ? `\n打戏强度：${manual.combatIntensity}（按导演手册的打戏规则演：动力链发力、命中定住、镜头跟动作走）`
          : "");
      const dialogue =
        shot.dialogue.trim() ||
        shot.segments
          .map((s) => s.dialogue.trim())
          .filter(Boolean)
          .join("");
      const leadChar = manual.assets.find(
        (a) => shot.characterCodes.includes(a.code) && a.kind === "character",
      );
      const vid = makeNode(
        "video",
        kfNode.x + kfNode.w + 60,
        kfNode.y,
        bPrompt,
      );
      vid.title = `第${shot.no}镜 · ${shot.title}`.slice(0, 40);
      vid.aspect = manual.aspect;
      vid.dialogue = dialogue;
      vid.voiceMode = dialogue ? "voice" : "mute";
      vid.clipDurationSec = shot.durationSec;
      vid.templateIdentityId = leadChar?.identityId ?? null;
      vid.statusNote = `导演手册第 ${shot.no} 镜：B 段分时段提示词生成中（首帧 ${shot.firstFrameCode}）`;
      applyGraph(
        {
          ...graphRef.current,
          nodes: [...graphRef.current.nodes, vid],
          edges: [
            ...graphRef.current.edges,
            { id: uid(), from: kfNode.id, to: vid.id },
          ],
        },
        true,
      );
      patchManualShot(manualNode.id, shot.no, { videoNodeId: vid.id });
      void onGenerateVideo(vid);
      return true;
    },
    [applyGraph, onGenerateVideo, patchManualShot],
  );

  const cancelJob = useMutation({
    mutationFn: (jobId: string) => api.cancelJob({ jobId }),
    onError: (e) => setTopError(errText(e)),
  });

  const onCancelJob = useCallback(
    (node: CanvasNode) => {
      if (node.jobId) {
        cancelJob.mutate(node.jobId);
        setTrackedJobs((prev) => {
          const next = { ...prev };
          delete next[node.jobId!];
          return next;
        });
      }
      patchNode(node.id, {
        status: "idle",
        jobId: null,
        statusNote: "已取消生成",
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode],
  );

  // Poll tracked jobs until they land.
  const trackedIds = useMemo(() => Object.keys(trackedJobs), [trackedJobs]);
  const jobPoll = useQuery({
    queryKey: ["jobPoll", trackedIds.join(",")],
    queryFn: async () => {
      const results: ApiResponse<typeof api, "getJob">["job"][] = [];
      for (const id of trackedIds) {
        const r = await api.getJob({ jobId: id });
        results.push(r.job);
      }
      return results;
    },
    enabled: trackedIds.length > 0,
    refetchInterval: trackedIds.length > 0 ? 4000 : false,
  });

  useEffect(() => {
    if (!jobPoll.data) return;
    for (const job of jobPoll.data) {
      const nodeId = trackedJobs[job.id];
      if (!nodeId) continue;
      if (job.status === "done") {
        patchNode(nodeId, {
          blobKey: job.resultBlobKey,
          url: job.resultUrl,
          mediaKind: job.kind === "video" ? "video" : "image",
          status: "idle",
          jobId: null,
          statusNote:
            job.kind === "video"
              ? job.note
                ? `视频已生成 · ${job.note}`
                : "视频已生成"
              : "改图完成",
        });
        setTrackedJobs((prev) => {
          const next = { ...prev };
          delete next[job.id];
          return next;
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
        // 抽帧自动核对：视频一落节点就自动抽帧与提示词核对，报告挂回
        // 节点并沉淀案例卡（runVideoVerification 内部处理失败提示）。
        if (job.kind === "video" && job.resultUrl) {
          const src = graphRef.current.nodes.find((n) => n.id === nodeId);
          if (src) {
            void runVideoVerificationRef.current(
              {
                ...src,
                url: job.resultUrl,
                blobKey: job.resultBlobKey,
                mediaKind: "video",
              },
              job.prompt,
            );
          }
        }
      } else if (job.status === "error") {
        patchNode(nodeId, {
          status: "error",
          statusNote: job.error ?? "生成失败",
          jobId: null,
        });
        setTrackedJobs((prev) => {
          const next = { ...prev };
          delete next[job.id];
          return next;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobPoll.data]);

  /* ---------- 短片制片流水线铺图（Muse-animated-short-film） ----------
     故事圣经 → 角色卡参考行 → 关键帧 K1..K(N+1) 一排 → 每场视频节点挂在
     自己的首帧关键帧下方（尾帧关键帧只作衔接参照，不进视频的参考图
     解析）→ VO 文本节点。关键帧与视频都走画布既有生成通道。 */
  const layoutShortFilm = useCallback(
    (film: ShortFilmPlan) => {
      const g = graphRef.current;
      let baseX: number;
      let baseY: number;
      if (g.nodes.length > 0) {
        baseX = Math.max(...g.nodes.map((n) => n.x + n.w)) + 140;
        baseY = Math.min(...g.nodes.map((n) => n.y));
      } else {
        const center = viewportCenterWorld();
        baseX = center.x - 480;
        baseY = center.y - 220;
      }
      const aspect: CanvasNode["aspect"] =
        film.aspect === "landscape"
          ? "landscape"
          : film.aspect === "square"
            ? "square"
            : "portrait";
      const bible = makeNode(
        "text",
        baseX,
        baseY,
        [
          `《${film.title}》故事圣经`,
          `Logline：${film.logline}`,
          `主题：${film.theme}`,
          "",
          "【人物锁定】",
          ...film.characterLocks.map(
            (c) => `${c.name}${c.assetId ? `（${c.assetId}）` : ""}：${c.lockNote}`,
          ),
          "",
          "【每场节拍】",
          ...film.sceneBeats.map(
            (s, i) => `第 ${i + 1} 场 · ${s.scene}：${s.beat}`,
          ),
          "",
          "【生成规则】写实律：动作符合现实物理，不漂浮不穿模；画幅锁：全片画幅统一，参考图画幅与输出不一致时不得直接套用；match-cut：每场尾帧即下一场首帧（K 帧共享）。",
        ].join("\n"),
      );
      bible.title = `故事圣经 · ${film.title}`.slice(0, 40);
      bible.h = 460;
      const newNodes: CanvasNode[] = [bible];
      const newEdges: { id: string; from: string; to: string }[] = [];
      // Character card reference row (assetized: the card travels as an
      // image input into the keyframes that depict the character).
      const refNodeByName = new Map<string, CanvasNode>();
      for (const c of film.characterLocks) {
        const ref = c.identityRef;
        if (!ref || !ref.refBlobKey || !ref.refUrl) continue;
        const img = makeNode(
          "image",
          baseX + refNodeByName.size * 360,
          baseY - 440,
          "",
        );
        img.title = `${c.name} 角色卡${c.assetId ? ` · ${c.assetId}` : ""}`.slice(0, 40);
        img.url = ref.refUrl;
        img.blobKey = ref.refBlobKey;
        img.mediaKind = "image";
        refNodeByName.set(c.name, img);
        newNodes.push(img);
        newEdges.push({ id: uid(), from: bible.id, to: img.id });
      }
      const kfY = baseY + 520;
      const keyframeNodes = film.keyframes.map((k, i) => {
        const img = makeNode("image", baseX + i * 360, kfY, k.prompt);
        img.title = k.label.slice(0, 40);
        img.aspect = aspect;
        newNodes.push(img);
        newEdges.push({ id: uid(), from: bible.id, to: img.id });
        for (const [name, refNode] of refNodeByName) {
          if (k.prompt.includes(name)) {
            newEdges.push({ id: uid(), from: refNode.id, to: img.id });
          }
        }
        return img;
      });
      film.scenes.forEach((scene, i) => {
        const startKf = keyframeNodes[scene.startKeyframe];
        if (!startKf) return;
        const vid = makeNode("video", startKf.x, kfY + 460, scene.megaPrompt);
        vid.title = `第 ${i + 1} 场 · 视频`.slice(0, 40);
        vid.aspect = aspect;
        vid.dialogue = scene.dialogue;
        newNodes.push(vid);
        newEdges.push({ id: uid(), from: startKf.id, to: vid.id });
        newEdges.push({ id: uid(), from: bible.id, to: vid.id });
      });
      if (film.voScript.length > 0) {
        const vo = makeNode(
          "text",
          baseX,
          kfY + 1020,
          [
            "旁白 VO（带时间戳，录好后传成音频节点，成片组装时混入）：",
            ...film.voScript.map(
              (v) =>
                `[${Math.floor(v.atSec / 60)}:${String(v.atSec % 60).padStart(2, "0")}] ${v.text}`,
            ),
          ].join("\n"),
        );
        vo.title = `旁白 VO · ${film.title}`.slice(0, 40);
        vo.h = 320;
        newNodes.push(vo);
        newEdges.push({ id: uid(), from: bible.id, to: vo.id });
      }
      applyGraph(
        { ...g, nodes: [...g.nodes, ...newNodes], edges: [...g.edges, ...newEdges] },
        true,
      );
      setSelectedId(bible.id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applyGraph],
  );

  /* ---------- project ops ---------- */

  const renameProject = useMutation({
    mutationFn: (name: string) =>
      api.saveProject({ id: activeProjectId!, name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
    onError: (e) => setTopError(errText(e)),
  });

  const deleteProject = useMutation({
    mutationFn: () => api.deleteProject({ id: activeProjectId! }),
    onSuccess: () => {
      setConfirmDeleteProject(false);
      setLoadedProjectId(null);
      setActiveProjectId(null);
      storageRemove(ACTIVE_KEY);
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (e) => setTopError(errText(e)),
  });

  const exportProject = () => {
    const name =
      projects.data?.projects.find((p) => p.id === activeProjectId)?.name ??
      "无限画布";
    const payload = JSON.stringify(
      { name, graph: graphRef.current, exportedAt: new Date().toISOString() },
      null,
      2,
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.canvas.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importProject = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { name?: string; graph?: Graph };
      if (!parsed.graph || !Array.isArray(parsed.graph.nodes)) {
        throw new Error("文件不是有效的画布导出");
      }
      const created = await api.createProject({
        name: `${parsed.name ?? "导入的画布"}（导入）`.slice(0, 60),
      });
      await api.saveProject({
        id: created.id,
        graphJson: JSON.stringify(parsed.graph),
      });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setActiveProjectId(created.id);
      storageSet(ACTIVE_KEY, created.id);
    } catch (e) {
      setTopError(errText(e));
    }
  };

  /* ---------- assistant context ---------- */

  const getContextSummary = useCallback(() => {
    const g = graphRef.current;
    const lines: string[] = [
      `画布上共有 ${g.nodes.length} 个节点（提示词 ${g.nodes.filter((n) => n.type === "text").length}、图片 ${g.nodes.filter((n) => n.type === "image").length}、视频 ${g.nodes.filter((n) => n.type === "video").length}），${g.edges.length} 条连线。`,
    ];
    const sel = g.nodes.find((n) => n.id === selectedId);
    if (sel) {
      lines.push(
        `当前选中节点：「${sel.title}」（${sel.type === "text" ? "提示词" : sel.type === "image" ? "图片" : "视频"}节点）${sel.text ? `，其提示词是：「${sel.text}」` : ""}${sel.url ? "，已有生成结果" : "，尚无生成结果"}。`,
      );
      const upstream = g.edges
        .filter((e) => e.to === sel.id)
        .map((e) => g.nodes.find((n) => n.id === e.from))
        .filter(Boolean)
        .map((n) => `「${n!.title}」${n!.text ? `：${n!.text}` : ""}`);
      if (upstream.length > 0) lines.push(`它的上游节点：${upstream.join("；")}。`);
    }
    return lines.join("\n");
  }, [selectedId]);

  const getSelectedImageBase64 = useCallback(async (): Promise<string | null> => {
    const g = graphRef.current;
    const sel = g.nodes.find((n) => n.id === selectedId);
    if (!sel?.url || sel.mediaKind !== "image") return null;
    return urlToJpegBase64(sel.url).catch(() => null);
  }, [selectedId]);

  const getSelectedImageBlobKey = useCallback((): string | null => {
    const g = graphRef.current;
    const sel = g.nodes.find((n) => n.id === selectedId);
    if (!sel || sel.mediaKind !== "image") return null;
    return sel.blobKey ?? null;
  }, [selectedId]);

  const onGenerateFromSuggestion = useCallback(
    (s: AssistantSuggestion) => {
      const node = addNodeAtCenter(s.kind, s.prompt);
      setPanel(null);
      if (s.kind === "image") {
        patchNode(node.id, { status: "busy", statusNote: null });
        generateImage.mutate({ node: { ...node, text: s.prompt } });
      } else {
        patchNode(node.id, { status: "busy", statusNote: null });
        startJob.mutate({ node, kind: "video", prompt: s.prompt });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [addNodeAtCenter, patchNode],
  );


  /* ---------- DramaClaw v4: workflow / storyboard / story layout ---------- */

  /** World coordinates of the current viewport centre — new workflows are
   *  laid out where the user is looking. */
  const viewportCenterWorld = useCallback(() => {
    const g = graphRef.current;
    return {
      x: (window.innerWidth / 2 - g.viewport.x) / g.viewport.k,
      y: (window.innerHeight / 2 - g.viewport.y) / g.viewport.k,
    };
  }, []);

  /** Generate the given image nodes in parallel, reporting progress.
   *  Every node is an independent task: all of them are marked at once
   *  and a small worker pool (PARALLEL_GENERATION_LIMIT) keeps that many
   *  generations in flight simultaneously — each node lands or errors on
   *  its own instead of waiting for every node before it to finish.
   *  Single-node generation was always independent; batch flows (导演
   *  工作流、短剧流水线首帧） used to await one node at a time, which is
   *  the wait this replaces. */
  const generateNodesInParallel = useCallback(
    async (
      nodes: CanvasNode[],
      onProgress?: (done: number, total: number) => void,
    ) => {
      for (const node of nodes) {
        patchNode(node.id, { status: "queued", statusNote: "排队等待并行生成…" });
      }
      let done = 0;
      let next = 0;
      const runOne = async (node: CanvasNode) => {
        patchNode(node.id, { status: "busy", statusNote: null });
        try {
          const data = await generateImage.mutateAsync({ node });
          patchNode(node.id, {
            blobKey: data.blobKey,
            url: data.url,
            mediaKind: "image",
            status: "idle",
            statusNote: data.note,
            jobId: null,
          });
        } catch (e) {
          failNode(node.id, e);
        }
        done += 1;
        onProgress?.(done, nodes.length);
      };
      const worker = async () => {
        for (;;) {
          const idx = next;
          next += 1;
          const node = nodes[idx];
          if (!node) return;
          await runOne(node);
        }
      };
      const lanes = Math.min(PARALLEL_GENERATION_LIMIT, nodes.length);
      await Promise.all(
        Array.from({ length: lanes }, () => worker()),
      );
      queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patchNode, failNode, activeProjectId],
  );

  /** Lay a workflow plan (director mode or a built-in Skill recipe) onto
   *  the canvas: columns by dependency depth, rows within each depth. */
  const layoutWorkflow = useCallback(
    async (
      plan: WorkflowPlan,
      generateImages: boolean,
      onProgress?: (done: number, total: number) => void,
    ) => {
      const g = graphRef.current;
      const center = viewportCenterWorld();
      const baseX = center.x - 150;
      const baseY = center.y - 200;
      const depth = new Map<string, number>();
      const depthOf = (key: string, guard: number): number => {
        const cached = depth.get(key);
        if (cached !== undefined) return cached;
        if (guard > 12) return 0;
        const incoming = plan.edges.filter((e) => e.to === key);
        const d =
          incoming.length === 0
            ? 0
            : Math.max(...incoming.map((e) => depthOf(e.from, guard + 1))) + 1;
        depth.set(key, d);
        return d;
      };
      const rowsInDepth = new Map<number, number>();
      const created = new Map<string, CanvasNode>();
      const newNodes: CanvasNode[] = [];
      for (const pn of plan.nodes) {
        const d = depthOf(pn.key, 0);
        const row = rowsInDepth.get(d) ?? 0;
        rowsInDepth.set(d, row + 1);
        const node = makeNode(
          pn.type,
          baseX + d * 370,
          baseY + row * 430,
          pn.prompt,
        );
        node.title = pn.title;
        if (pn.type !== "text") node.aspect = "landscape";
        created.set(pn.key, node);
        newNodes.push(node);
      }
      const newEdges = plan.edges
        .filter((e) => created.has(e.from) && created.has(e.to))
        .map((e) => ({
          id: uid(),
          from: created.get(e.from)!.id,
          to: created.get(e.to)!.id,
        }));
      // Identity reference images: one image node per referenced identity
      // in a row above the block, wired from its setting text node and into
      // every image/video node depicting it, so generation picks it up as
      // the reference image (upstreamImageNode) — the look is locked by
      // both the verbatim description and the reference photo.
      const refNodeByIdentity = new Map<string, CanvasNode>();
      for (const pn of plan.nodes) {
        const ref = pn.identityRef;
        if (!ref?.refBlobKey || !ref?.refUrl) continue;
        if (refNodeByIdentity.has(ref.identityId)) continue;
        if (!created.has(pn.key)) continue;
        const img = makeNode(
          "image",
          baseX + refNodeByIdentity.size * 370,
          baseY - 440,
          "",
        );
        img.title = `${ref.name} 参考图`.slice(0, 40);
        img.url = ref.refUrl;
        img.blobKey = ref.refBlobKey;
        img.mediaKind = "image";
        refNodeByIdentity.set(ref.identityId, img);
        newNodes.push(img);
      }
      for (const pn of plan.nodes) {
        const ref = pn.identityRef;
        if (!ref) continue;
        const refNode = refNodeByIdentity.get(ref.identityId);
        const target = created.get(pn.key);
        if (!refNode || !target || refNode.id === target.id) continue;
        if (target.type === "text") {
          newEdges.push({ id: uid(), from: target.id, to: refNode.id });
        } else {
          newEdges.push({ id: uid(), from: refNode.id, to: target.id });
        }
      }
      applyGraph(
        { ...g, nodes: [...g.nodes, ...newNodes], edges: [...g.edges, ...newEdges] },
        true,
      );
      setPanel(null);
      const imageNodes = newNodes.filter(
        (n) => n.type === "image" && !n.url,
      );
      if (generateImages && imageNodes.length > 0) {
        await generateNodesInParallel(imageNodes, onProgress);
      }
    },
    [applyGraph, viewportCenterWorld, generateNodesInParallel],
  );

  /** Apply a saved Skill (a stored graph snapshot): remap ids and drop it
   *  to the right of the current content. */
  const applySkillGraph = useCallback(
    (graphJson: string, name: string) => {
      const saved = parseGraph(graphJson);
      if (saved.nodes.length === 0) {
        setTopError(`Skill「${name}」是空的，铺不了`);
        return;
      }
      const g = graphRef.current;
      const baseX =
        g.nodes.length > 0
          ? Math.max(...g.nodes.map((n) => n.x + n.w)) + 140
          : viewportCenterWorld().x - 150;
      const baseY =
        g.nodes.length > 0
          ? Math.min(...g.nodes.map((n) => n.y))
          : viewportCenterWorld().y - 200;
      const minX = Math.min(...saved.nodes.map((n) => n.x));
      const minY = Math.min(...saved.nodes.map((n) => n.y));
      const idMap = new Map<string, string>();
      const newNodes = saved.nodes.map((n) => {
        const id = uid();
        idMap.set(n.id, id);
        return {
          ...n,
          id,
          x: baseX + (n.x - minX),
          y: baseY + (n.y - minY),
          status: "idle" as const,
          jobId: null,
          statusNote: null,
        };
      });
      const newEdges = saved.edges
        .filter((e) => idMap.has(e.from) && idMap.has(e.to))
        .map((e) => ({
          id: uid(),
          from: idMap.get(e.from)!,
          to: idMap.get(e.to)!,
        }));
      applyGraph(
        { ...g, nodes: [...g.nodes, ...newNodes], edges: [...g.edges, ...newEdges] },
        true,
      );
      setPanel(null);
    },
    [applyGraph, viewportCenterWorld],
  );

  /** Lay a structured storyboard onto the canvas: a 设定 node plus, per
   *  shot, 分镜卡 → 首帧 → 视频 chains. Characters and scenes are also
   *  registered into the identity library (XiaTang) for reuse. */
  const layoutStoryboard = useCallback(
    async (
      sb: Storyboard,
      generateFirstFrames: boolean,
      onProgress?: (message: string) => void,
    ) => {
      const g = graphRef.current;
      let baseX: number;
      let baseY: number;
      if (g.nodes.length > 0) {
        baseX = Math.max(...g.nodes.map((n) => n.x + n.w)) + 140;
        baseY = Math.min(...g.nodes.map((n) => n.y));
      } else {
        const center = viewportCenterWorld();
        baseX = center.x - 480;
        baseY = center.y - 220;
      }
      const setup = makeNode(
        "text",
        baseX,
        baseY,
        [
          `《${sb.title}》`,
          sb.logline,
          "",
          "【角色】",
          ...sb.characters.map((c) => `${c.name}：${c.description}`),
          "",
          "【场景】",
          ...sb.scenes.map((s) => `${s.name}：${s.description}`),
        ].join("\n"),
      );
      setup.title = `设定 · ${sb.title}`.slice(0, 40);
      setup.h = 420;
      const newNodes: CanvasNode[] = [setup];
      const newEdges: { id: string; from: string; to: string }[] = [];
      const firstFrames: CanvasNode[] = [];
      // Identity reference images (from the identity library): a row above
      // the setup node, each wired into the shot image nodes that depict
      // the identity, so first-frame generation uses it as reference.
      const refNodeByIdentity = new Map<string, CanvasNode>();
      const refNodeFor = (ref: IdentityRef): CanvasNode | null => {
        if (!ref.refBlobKey || !ref.refUrl) return null;
        const existing = refNodeByIdentity.get(ref.identityId);
        if (existing) return existing;
        const img = makeNode(
          "image",
          baseX + refNodeByIdentity.size * 360,
          baseY - 440,
          "",
        );
        img.title = `${ref.name} 参考图`.slice(0, 40);
        img.url = ref.refUrl;
        img.blobKey = ref.refBlobKey;
        img.mediaKind = "image";
        refNodeByIdentity.set(ref.identityId, img);
        newNodes.push(img);
        newEdges.push({ id: uid(), from: setup.id, to: img.id });
        return img;
      };
      for (const c of sb.characters) {
        if (c.identityRef) refNodeFor(c.identityRef);
      }
      for (const s of sb.scenes) {
        if (s.identityRef) refNodeFor(s.identityRef);
      }
      sb.shots.forEach((shot, i) => {
        const y = baseY + (i + 1) * 440;
        const card = makeNode(
          "text",
          baseX,
          y,
          [
            `【镜头 ${i + 1}】${shot.scene}`,
            `景别：${shot.shotSize}｜运镜：${shot.camera}｜时长：约 ${shot.durationSec} 秒`,
            `画面：${shot.visual}`,
            `台词：${shot.dialogue || "（无）"}`,
          ].join("\n"),
        );
        card.title = `分镜 ${i + 1} · ${shot.scene}`.slice(0, 40);
        const img = makeNode("image", baseX + 360, y, shot.imagePrompt);
        img.title = `镜头 ${i + 1} 首帧`;
        img.aspect = "landscape";
        const vid = makeNode("video", baseX + 720, y, shot.videoPrompt);
        vid.title = `镜头 ${i + 1} 视频`;
        newNodes.push(card, img, vid);
        newEdges.push(
          { id: uid(), from: setup.id, to: card.id },
          { id: uid(), from: card.id, to: img.id },
          { id: uid(), from: card.id, to: vid.id },
          { id: uid(), from: img.id, to: vid.id },
        );
        for (const ref of shot.identityRefs ?? []) {
          const refNode = refNodeFor(ref);
          if (refNode) {
            newEdges.push({ id: uid(), from: refNode.id, to: img.id });
          }
        }
        firstFrames.push(img);
      });
      applyGraph(
        { ...g, nodes: [...g.nodes, ...newNodes], edges: [...g.edges, ...newEdges] },
        true,
      );
      // Register characters/scenes as identities (deduplicated server-side).
      if (activeProjectId) {
        for (const c of sb.characters) {
          void api
            .saveIdentity({
              projectId: activeProjectId,
              kind: "character",
              name: c.name,
            })
            .catch(() => undefined);
        }
        for (const s of sb.scenes) {
          void api
            .saveIdentity({
              projectId: activeProjectId,
              kind: "scene",
              name: s.name,
            })
            .catch(() => undefined);
        }
        queryClient.invalidateQueries({
          queryKey: ["identities", activeProjectId],
        });
      }
      if (generateFirstFrames && firstFrames.length > 0) {
        await generateNodesInParallel(firstFrames, (done, total) =>
          onProgress?.(`首帧并行生成中，已完成 ${done}/${total}…`),
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applyGraph, viewportCenterWorld, generateNodesInParallel, activeProjectId],
  );

  /** Lay an interactive story onto the canvas for production: per segment
   *  a 正文 text node → 画面 image node → 视频 node chain, with choice
   *  edges connecting segment chains. */
  const layoutInteractiveStory = useCallback(
    (story: InteractiveStory) => {
      const g = graphRef.current;
      let baseX: number;
      let baseY: number;
      if (g.nodes.length > 0) {
        baseX = Math.max(...g.nodes.map((n) => n.x + n.w)) + 140;
        baseY = Math.min(...g.nodes.map((n) => n.y));
      } else {
        const center = viewportCenterWorld();
        baseX = center.x - 480;
        baseY = center.y - 220;
      }
      // Rows by BFS depth from the start segment so branches read left→right.
      const depth = new Map<string, number>();
      const queue: [string, number][] = [[story.startKey, 0]];
      while (queue.length > 0) {
        const [key, d] = queue.shift()!;
        if (depth.has(key)) continue;
        depth.set(key, d);
        const seg = story.segments.find((s) => s.key === key);
        for (const c of seg?.choices ?? []) queue.push([c.to, d + 1]);
      }
      const rowsInDepth = new Map<number, number>();
      const created = new Map<string, { text: CanvasNode; img: CanvasNode; vid: CanvasNode }>();
      const newNodes: CanvasNode[] = [];
      const newEdges: { id: string; from: string; to: string }[] = [];
      // Identity reference images in a row above the story grid, wired
      // into each segment image node that depicts the identity.
      const refNodeByIdentity = new Map<string, CanvasNode>();
      const refNodeFor = (ref: IdentityRef): CanvasNode | null => {
        if (!ref.refBlobKey || !ref.refUrl) return null;
        const existing = refNodeByIdentity.get(ref.identityId);
        if (existing) return existing;
        const img = makeNode(
          "image",
          baseX + refNodeByIdentity.size * 370,
          baseY - 440,
          "",
        );
        img.title = `${ref.name} 参考图`.slice(0, 40);
        img.url = ref.refUrl;
        img.blobKey = ref.refBlobKey;
        img.mediaKind = "image";
        refNodeByIdentity.set(ref.identityId, img);
        newNodes.push(img);
        return img;
      };
      for (const seg of story.segments) {
        const d = depth.get(seg.key) ?? story.segments.indexOf(seg);
        const row = rowsInDepth.get(d) ?? 0;
        rowsInDepth.set(d, row + 1);
        const x = baseX + d * 1100;
        const y = baseY + row * 440;
        const text = makeNode(
          "text",
          x,
          y,
          `${seg.text}${seg.ending ? "\n\n【结局】" : ""}`,
        );
        text.title = `互动 · ${seg.title}`.slice(0, 40);
        const img = makeNode("image", x + 360, y, seg.imagePrompt);
        img.title = `${seg.title} 画面`.slice(0, 40);
        img.aspect = "landscape";
        if (seg.mediaUrl && seg.mediaBlobKey) {
          img.url = seg.mediaUrl;
          img.blobKey = seg.mediaBlobKey;
          img.mediaKind = "image";
        }
        const vid = makeNode("video", x + 720, y, seg.videoPrompt);
        vid.title = `${seg.title} 视频`.slice(0, 40);
        created.set(seg.key, { text, img, vid });
        newNodes.push(text, img, vid);
        newEdges.push(
          { id: uid(), from: text.id, to: img.id },
          { id: uid(), from: text.id, to: vid.id },
          { id: uid(), from: img.id, to: vid.id },
        );
        for (const ref of seg.identityRefs ?? []) {
          const refNode = refNodeFor(ref);
          if (refNode) {
            newEdges.push({ id: uid(), from: refNode.id, to: img.id });
          }
        }
      }
      for (const seg of story.segments) {
        const from = created.get(seg.key);
        if (!from) continue;
        for (const c of seg.choices) {
          const to = created.get(c.to);
          if (to) newEdges.push({ id: uid(), from: from.vid.id, to: to.text.id });
        }
      }
      applyGraph(
        { ...g, nodes: [...g.nodes, ...newNodes], edges: [...g.edges, ...newEdges] },
        true,
      );
      setPanel(null);
    },
    [applyGraph, viewportCenterWorld],
  );

  /** Put an identity on the canvas: its canonical description as a text
   *  node, plus its reference image (if any) as a connected image node. */
  const addIdentityToCanvas = useCallback(
    (identity: Identity) => {
      const g = graphRef.current;
      const center = viewportCenterWorld();
      const kindLabel =
        identity.kind === "character"
          ? "角色"
          : identity.kind === "scene"
            ? "场景"
            : "道具";
      const text = makeNode(
        "text",
        center.x - 330,
        center.y - 120,
        identity.kind === "character"
          ? `${identity.name}：形象以角色卡为人物模板（生成时卡图会作为图片输入直传）`
          : `${identity.name}：形象以模板图为准（生成时模板图会作为图片输入直传）`,
      );
      text.title = `${kindLabel} · ${identity.name}`.slice(0, 40);
      const newNodes: CanvasNode[] = [text];
      const newEdges: { id: string; from: string; to: string }[] = [];
      if (identity.refUrl && identity.refBlobKey) {
        const img = makeNode("image", center.x + 30, center.y - 120, "");
        img.title = `${identity.name} ${identity.kind === "character" ? "角色卡模板" : "模板图"}`.slice(0, 40);
        img.url = identity.refUrl;
        img.blobKey = identity.refBlobKey;
        img.mediaKind = "image";
        newNodes.push(img);
        newEdges.push({ id: uid(), from: text.id, to: img.id });
      }
      applyGraph(
        { ...g, nodes: [...g.nodes, ...newNodes], edges: [...g.edges, ...newEdges] },
        true,
      );
      setPanel(null);
      setSelectedId(text.id);
    },
    [applyGraph, viewportCenterWorld],
  );

  /** Character card: drop the generated multi-panel sheet on the canvas as
   *  a large image node next to the identity's description node. */
  const addCharacterCardToCanvas = useCallback(
    (identity: Identity, card: { blobKey: string; url: string }) => {
      const g = graphRef.current;
      const center = viewportCenterWorld();
      const node = makeNode("image", center.x - 330, center.y - 200, "");
      node.title = `角色卡 · ${identity.name}`.slice(0, 40);
      node.url = card.url;
      node.blobKey = card.blobKey;
      node.mediaKind = "image";
      node.w = 660;
      node.h = 400;
      applyGraph(
        { ...g, nodes: [...g.nodes, node] },
        true,
      );
      // Keep the identity panel open: the panel shows the fresh card with
      // its "set as this identity's reference image" button, which the user
      // clicks right after generation. Closing the panel here unmounted it
      // and destroyed that state.
      setSelectedId(node.id);
    },
    [applyGraph, viewportCenterWorld],
  );

  /** Previz capture: store the frame as an asset and drop it on the canvas
   *  as an image node, ready to feed generation as a composition reference. */
  const onPrevizCapture = useCallback(
    async (jpegBase64: string) => {
      if (!activeProjectId || !jpegBase64) return;
      try {
        const data = await api.uploadAsset({
          projectId: activeProjectId,
          kind: "image",
          dataBase64: jpegBase64,
          mimeType: "image/jpeg",
          prompt: "3D 预演帧（构图参考）",
        });
        const node = addNodeAtCenter("image", "");
        patchNode(node.id, {
          blobKey: data.blobKey,
          url: data.url,
          mediaKind: "image",
          title: "预演帧",
        });
        queryClient.invalidateQueries({ queryKey: ["assets", activeProjectId] });
      } catch (e) {
        setTopError(errText(e));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProjectId, addNodeAtCenter, patchNode],
  );

  /* ---------- keyboard ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing =
        target.tagName === "TEXTAREA" ||
        target.tagName === "INPUT" ||
        target.tagName === "SELECT" ||
        target.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (typing) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        if (typing) return;
        e.preventDefault();
        redo();
        return;
      }
      if (e.key === "Escape") {
        setConnectFrom(null);
        setPanel(null);
        return;
      }
      if (typing) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedEdgeId) {
          e.preventDefault();
          const g = graphRef.current;
          applyGraph(
            { ...g, edges: g.edges.filter((ed) => ed.id !== selectedEdgeId) },
            true,
          );
          setSelectedEdgeId(null);
        } else if (selectedId) {
          e.preventDefault();
          deleteNode(selectedId);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, selectedId, selectedEdgeId, applyGraph, deleteNode]);

  /* ---------- render ---------- */

  const activeProject = projects.data?.projects.find((p) => p.id === activeProjectId);
  const loadingCanvas =
    !!activeProjectId && (project.isPending || loadedProjectId !== activeProjectId);

  return (
    <div className="fixed inset-0 flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Top bar */}
      <header className="z-40 flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 pb-2 pt-safe">
        <label className="sr-only" htmlFor="project-select">
          选择画布
        </label>
        <select
          id="project-select"
          className="h-10 max-w-32 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm min-[560px]:max-w-44"
          value={activeProjectId ?? ""}
          onChange={(e) => {
            setActiveProjectId(e.target.value);
            storageSet(ACTIVE_KEY, e.target.value);
          }}
        >
          {projects.data?.projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="h-10 shrink-0 rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm"
          onClick={() => createProject.mutate("未命名画布")}
        >
          新建画布
        </button>
        {activeProject && (
          <input
            aria-label="画布名称"
            className="hidden h-10 min-w-0 flex-1 rounded-[var(--radius)] border border-transparent bg-transparent px-2 text-sm outline-none focus:border-[var(--border)] min-[560px]:block"
            value={activeProject.name}
            {...FIELDS.saveProject.name}
            onChange={(e) =>
              queryClient.setQueryData(
                ["projects"],
                (old: ApiResponse<typeof api, "listProjects"> | undefined) =>
                  old
                    ? {
                        projects: old.projects.map((p) =>
                          p.id === activeProject.id
                            ? { ...p, name: e.target.value }
                            : p,
                        ),
                      }
                    : old,
              )
            }
            onBlur={(e) => {
              const name = e.target.value.trim();
              if (name && name !== activeProject.name) renameProject.mutate(name);
              if (!name) {
                queryClient.invalidateQueries({ queryKey: ["projects"] });
              }
            }}
          />
        )}
        <span className="font-mono-x ml-auto hidden shrink-0 text-xs text-[var(--dim)] min-[460px]:inline" role="status">
          {saveState === "saving"
            ? "保存中…"
            : saveState === "error"
              ? "保存失败，继续编辑会自动重试"
              : "已保存"}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            className="h-10 rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm"
            onClick={() => importRef.current?.click()}
          >
            导入
          </button>
          <button
            type="button"
            className="h-10 rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm"
            onClick={exportProject}
          >
            导出
          </button>
          {confirmDeleteProject ? (
            <button
              type="button"
              className="h-10 rounded-[var(--radius)] bg-[var(--danger)] px-3 text-sm font-semibold text-white"
              onClick={() => deleteProject.mutate()}
            >
              确认删除
            </button>
          ) : (
            <button
              type="button"
              className="h-10 rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm text-[var(--dim)]"
              onClick={() => setConfirmDeleteProject(true)}
              onBlur={() => setConfirmDeleteProject(false)}
            >
              删除
            </button>
          )}
        </div>
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="导入画布 JSON 文件"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importProject(f);
            e.target.value = "";
          }}
        />
      </header>

      {topError && (
        <div className="z-40 flex items-center gap-2 bg-[#3a2318] px-3 py-2 text-sm text-[#f0c9b8]">
          <span className="flex-1">{topError}</span>
          <button
            type="button"
            aria-label="关闭错误提示"
            className="h-8 w-8 rounded-md hover:bg-black/20"
            onClick={() => setTopError(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* Canvas + dock */}
      <div className="relative min-h-0 flex-1">
        {projects.isError || (activeProjectId && project.isError) ? (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 text-center shadow-xl">
              <p className="text-base font-semibold">画布没能打开</p>
              <p className="pt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                {errText(projects.error ?? project.error)}
                。你的画布数据没有丢，点下方按钮再试一次。
              </p>
              <button
                type="button"
                className="mt-4 h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)]"
                onClick={() => {
                  void projects.refetch();
                  if (activeProjectId) void project.refetch();
                }}
              >
                重新加载
              </button>
            </div>
          </div>
        ) : loadingCanvas ? (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-[var(--dim)]">
            正在打开画布…
          </div>
        ) : activeProjectId ? (
          <Canvas
            key={activeProjectId}
            graph={graph}
            selectedId={selectedId}
            selectedEdgeId={selectedEdgeId}
            connectFrom={connectFrom}
            onGraph={applyGraph}
            onPushHistory={pushHistory}
            onSelectNode={setSelectedId}
            onSelectEdge={setSelectedEdgeId}
            onPortClick={onPortClick}
            onGenerateImage={onGenerateImage}
            onEditImage={onEditImage}
            onQuickEditImage={onQuickEditImage}
            onReversePromptTier={onReversePromptTier}
            onGenerateVideo={onGenerateVideo}
            onExtractFrame={onExtractFrame}
            onExtractFrameSheet={onExtractFrameSheet}
            onExtractAudio={onExtractAudio}
            onReverseTimeline={onReverseTimeline}
            onScoreVideo={onScoreVideo}
            onUploadAudioFile={onUploadAudioFile}
            onExtractAudioInto={onExtractAudioInto}
            onUploadImageFile={onUploadImageFile}
            onUploadVideoFile={onUploadVideoFile}
            onPickPortrait={onPickPortrait}
            onCancelJob={onCancelJob}
            onDeleteNode={deleteNode}
            onClearNodeStatus={(id) =>
              patchNode(id, { status: "idle", statusNote: null })
            }
            onPanImage={onPanImage}
            onFaceSwapVideo={onFaceSwapVideo}
            onVerifyVideo={onVerifyVideo}
            onAddPluginAt={addPluginNodeAt}
            onOpenManual={(node) => {
              setSelectedId(node.id);
              setPanel("manual");
            }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-[var(--dim)]">
            正在准备画布…
          </div>
        )}

        {activeProjectId && !loadingCanvas && graph.nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <div className="pointer-events-auto w-full max-w-sm rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 text-center shadow-xl">
              <p className="text-base font-semibold">从一个节点开始</p>
              <p className="pt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                写下提示词，或直接生成图片、视频。节点之间可以连线：提示词喂给生成节点，图片可以作参考图、改图，或当视频首帧。双击空白处也能新建节点。视频抽帧、音频提取、逆推提示词、视频配乐四个插件本身也是节点，可以放上画布拖动、连线使用：双击空白处新建，或从底部工具坞「插件」面板把插件卡拖进来。
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-4">
                <button
                  type="button"
                  className="h-10 rounded-md border border-[var(--border)] px-3 text-sm"
                  onClick={() => addNodeAtCenter("text")}
                >
                  写提示词
                </button>
                <button
                  type="button"
                  className="h-10 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
                  onClick={() => addNodeAtCenter("image")}
                >
                  生成图片
                </button>
                <button
                  type="button"
                  className="h-10 rounded-md border border-[var(--border)] px-3 text-sm"
                  onClick={() => addNodeAtCenter("video")}
                >
                  生成视频
                </button>
              </div>
              <p className="pt-4 text-xs text-[var(--dim)]">放一个插件节点到画布上：</p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {PLUGIN_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    onClick={() => addPluginNodeAtCenter(kind)}
                  >
                    {PLUGIN_META[kind].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tool dock */}
        <div className="absolute bottom-3 left-1/2 z-30 flex w-max max-w-[97vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-1.5 pb-safe shadow-xl">
          <DockButton label="提示词" onClick={() => addNodeAtCenter("text")} />
          <DockButton label="图片" accent onClick={() => addNodeAtCenter("image")} />
          <DockButton label="视频" onClick={() => addNodeAtCenter("video")} />
          <DockButton label="音频" onClick={() => addNodeAtCenter("audio")} />
          <DockButton label="手册" onClick={() => addNodeAtCenter("manual")} />
          <span className="mx-0.5 h-6 w-px bg-[var(--border)]" />
          <DockButton label="撤销" disabled={past.length === 0} onClick={undo} />
          <DockButton label="重做" disabled={future.length === 0} onClick={redo} />
          <DockButton
            label="删选中"
            disabled={!selectedId && !selectedEdgeId}
            onClick={() => {
              if (selectedEdgeId) {
                applyGraph(
                  { ...graphRef.current, edges: graphRef.current.edges.filter((e) => e.id !== selectedEdgeId) },
                  true,
                );
                setSelectedEdgeId(null);
              } else if (selectedId) {
                deleteNode(selectedId);
              }
            }}
          />
          <span className="mx-0.5 h-6 w-px bg-[var(--border)]" />
          <DockButton
            label="助手"
            active={panel === "assistant"}
            onClick={() => setPanel(panel === "assistant" ? null : "assistant")}
          />
          <DockButton
            label="插件"
            active={panel === "plugins"}
            onClick={() => setPanel(panel === "plugins" ? null : "plugins")}
          />
          <DockButton
            label="短剧流水线"
            active={panel === "pipeline"}
            onClick={() => setPanel(panel === "pipeline" ? null : "pipeline")}
          />
          <DockButton
            label="漫剧管线"
            active={panel === "drama"}
            onClick={() => setPanel(panel === "drama" ? null : "drama")}
          />
          <DockButton
            label="导演手册"
            active={panel === "manual"}
            onClick={() => setPanel(panel === "manual" ? null : "manual")}
          />
          <DockButton
            label="制片厂"
            active={panel === "studio"}
            onClick={() => setPanel(panel === "studio" ? null : "studio")}
          />
          <DockButton
            label="模板库"
            active={panel === "identity"}
            onClick={() => setPanel(panel === "identity" ? null : "identity")}
          />
          <DockButton
            label="互动剧"
            active={panel === "interactive"}
            onClick={() => setPanel(panel === "interactive" ? null : "interactive")}
          />
          <DockButton label="预演台" onClick={() => setPrevizOpen(true)} />
          <DockButton
            label="素材"
            active={panel === "assets"}
            onClick={() => setPanel(panel === "assets" ? null : "assets")}
          />
          <DockButton
            label="图库"
            active={panel === "gallery"}
            onClick={() => setPanel(panel === "gallery" ? null : "gallery")}
          />
          <DockButton
            label="提示词库"
            active={panel === "library"}
            onClick={() => setPanel(panel === "library" ? null : "library")}
          />
          <DockButton
            label="案例库"
            active={panel === "cases"}
            onClick={() => setPanel(panel === "cases" ? null : "cases")}
          />
        </div>

        {panel === "assistant" && activeProjectId && (
          <AssistantPanel
            projectId={activeProjectId}
            getContextSummary={getContextSummary}
            getSelectedImageBase64={getSelectedImageBase64}
            getSelectedImageBlobKey={getSelectedImageBlobKey}
            onInsertPromptNode={(prompt) => addNodeAtCenter("text", prompt)}
            onGenerateFromSuggestion={onGenerateFromSuggestion}
            onLayoutWorkflow={layoutWorkflow}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "plugins" && activeProjectId && (
          <PluginsPanel
            nodes={graph.nodes}
            selectedId={selectedId}
            onExtractFrame={onExtractFrame}
            onExtractFrameSheet={onExtractFrameSheet}
            onExtractAudio={onExtractAudio}
            onReverseTimeline={onReverseTimeline}
            onScoreVideo={(node) => {
              onScoreVideo(node);
              setPanel(null);
            }}
            onReversePromptTier={onReversePromptTier}
            onAddNode={(type) => addNodeAtCenter(type)}
            onAddPluginNode={(kind) => {
              addPluginNodeAtCenter(kind);
              setPanel(null);
            }}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "pipeline" && activeProjectId && (
          <PipelinePanel
            projectId={activeProjectId}
            onLayoutStoryboard={layoutStoryboard}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "drama" && activeProjectId && (
          <DramaPanel
            projectId={activeProjectId}
            onOpenIdentities={() => setPanel("identity")}
            onCardGenerated={addCharacterCardToCanvas}
            onKeyframeToCanvas={onKeyframeToCanvas}
            onKeyframeToVideo={onKeyframeToVideo}
            onPanKeyframe={(kf) =>
              void openPanFor({
                blobKey: kf.blobKey,
                url: kf.url,
                title: kf.title,
              })
            }
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "manual" && activeProjectId && (
          <ManualPanel
            projectId={activeProjectId}
            node={
              (selectedId
                ? graph.nodes.find(
                    (n) => n.id === selectedId && n.type === "manual",
                  )
                : undefined) ??
              graph.nodes.find((n) => n.type === "manual") ??
              null
            }
            nodes={graph.nodes}
            onCreateNode={() => addNodeAtCenter("manual")}
            onSelectNode={(id) => setSelectedId(id)}
            onPatchManual={patchManual}
            onPatchShot={patchManualShot}
            onPlaceKeyframe={placeManualKeyframe}
            onShotVideo={startManualShotVideo}
            onOpenIdentities={() => setPanel("identity")}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "assets" && activeProjectId && (
          <AssetsPanel
            projectId={activeProjectId}
            onAddToCanvas={(asset) => {
              const node = addNodeAtCenter(
                asset.kind === "video"
                  ? "video"
                  : asset.kind === "audio"
                    ? "audio"
                    : "image",
                asset.prompt,
              );
              patchNode(node.id, {
                blobKey: asset.blobKey,
                url: asset.url,
                mediaKind:
                  asset.kind === "video"
                    ? "video"
                    : asset.kind === "audio"
                      ? "audio"
                      : "image",
                title:
                  asset.kind === "video"
                    ? "视频"
                    : asset.kind === "audio"
                      ? "音频"
                      : "图片",
              });
            }}
            onUploadToCanvas={(asset) => {
              const node = addNodeAtCenter(
                asset.kind === "video"
                  ? "video"
                  : asset.kind === "audio"
                    ? "audio"
                    : "image",
                asset.prompt,
              );
              patchNode(node.id, {
                blobKey: asset.blobKey,
                url: asset.url,
                mediaKind:
                  asset.kind === "video"
                    ? "video"
                    : asset.kind === "audio"
                      ? "audio"
                      : "image",
              });
            }}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "gallery" && activeProjectId && (
          <GalleryPanel
            projectId={activeProjectId}
            onAddToCanvas={(asset) => {
              const node = addNodeAtCenter("image", asset.prompt);
              patchNode(node.id, {
                blobKey: asset.blobKey,
                url: asset.url,
                mediaKind: "image",
                title: "图片",
              });
            }}
            onInsertPrompt={(prompt) => {
              addNodeAtCenter("text", prompt);
              setPanel(null);
            }}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "identity" && activeProjectId && (
          <IdentityPanel
            projectId={activeProjectId}
            onAddToCanvas={addIdentityToCanvas}
            onCardGenerated={addCharacterCardToCanvas}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "interactive" && activeProjectId && (
          <InteractivePanel
            projectId={activeProjectId}
            onLayoutStory={layoutInteractiveStory}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "studio" && activeProjectId && (
          <StudioPanel
            projectId={activeProjectId}
            nodes={graph.nodes}
            selectedNode={
              graph.nodes.find((n) => n.id === selectedId) ?? null
            }
            onInsertText={(text, title) => {
              const node = addNodeAtCenter("text", text);
              if (title) patchNode(node.id, { title: title.slice(0, 40) });
            }}
            onFillVideoNode={(nodeId, prompt, dialogue) =>
              patchNode(nodeId, { text: prompt, dialogue })
            }
            onLayoutShortFilm={layoutShortFilm}
            onFilmAssembled={(film) => {
              const node = addNodeAtCenter("video", "");
              patchNode(node.id, {
                blobKey: film.blobKey,
                url: film.url,
                mediaKind: "video",
                title: `成片 · ${film.title}`.slice(0, 40),
                statusNote: `成片已组装：${film.clips} 段拼接${
                  film.durationSec
                    ? `，总时长约 ${Math.round(film.durationSec)} 秒`
                    : ""
                }（服务端 FFmpeg 归一化 + 拼接 + 混音）`,
              });
              queryClient.invalidateQueries({
                queryKey: ["assets", activeProjectId],
              });
            }}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "cases" && activeProjectId && (
          <CasesPanel
            projectId={activeProjectId}
            onInsertText={(text, title) => {
              const node = addNodeAtCenter("text", text);
              if (title) patchNode(node.id, { title: title.slice(0, 40) });
              setPanel(null);
            }}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "library" && (
          <LibraryPanel
            onInsert={(prompt, target) => {
              addNodeAtCenter(target, prompt);
              setPanel(null);
            }}
            onApplyPlan={(plan) => void layoutWorkflow(plan, false)}
            onApplyGraphJson={applySkillGraph}
            getGraphJson={() => JSON.stringify(graphRef.current)}
            onClose={() => setPanel(null)}
          />
        )}
      </div>
      {previzOpen && activeProjectId && (
        <PrevizOverlay
          onCapture={(jpegBase64) => void onPrevizCapture(jpegBase64)}
          onClose={() => setPrevizOpen(false)}
        />
      )}
      {panTarget && activeProjectId && (
        <PanOverlay
          projectId={activeProjectId}
          imageUrl={panTarget.url}
          title={panTarget.title}
          sourceNote={panTarget.sourceNote}
          onDone={onPanDone}
          onClose={() => setPanTarget(null)}
        />
      )}
      {musicTargetId &&
        activeProjectId &&
        (() => {
          const target = graph.nodes.find((n) => n.id === musicTargetId);
          if (!target?.url) return null;
          const wiredIds = new Set(
            graph.edges.filter((e) => e.to === target.id).map((e) => e.from),
          );
          const audioNodes = graph.nodes.filter(
            (n) => n.type === "audio" && n.url,
          );
          const candidates = [
            ...audioNodes
              .filter((n) => wiredIds.has(n.id))
              .map((n) => ({ label: `${n.title}（已连线）`, url: n.url! })),
            ...audioNodes
              .filter((n) => !wiredIds.has(n.id))
              .map((n) => ({ label: n.title, url: n.url! })),
          ];
          return (
            <MusicOverlay
              projectId={activeProjectId}
              videoTitle={target.title}
              videoUrl={target.url}
              candidates={candidates}
              onDone={onMusicDone}
              onClose={() => setMusicTargetId(null)}
            />
          );
        })()}
      {portraitPick &&
        (() => {
          const videoNode = graph.nodes.find(
            (n) => n.id === portraitPick.videoNodeId,
          );
          const refNode = graph.nodes.find(
            (n) => n.id === portraitPick.refNodeId,
          );
          if (!videoNode || !refNode?.url) return null;
          return (
            <PortraitPickOverlay
              imageUrl={refNode.url}
              imageTitle={refNode.title}
              initial={videoNode.portraitBox}
              onConfirm={(box) => {
                patchNode(videoNode.id, { portraitBox: box });
                setPortraitPick(null);
              }}
              onClear={() => {
                patchNode(videoNode.id, { portraitBox: null });
                setPortraitPick(null);
              }}
              onClose={() => setPortraitPick(null)}
            />
          );
        })()}
    </div>
  );
}

/** 选肖像格：在多格角色卡上拖框（或点按）选中特写肖像那一格。选格以整图
 *  相对坐标存到视频节点上，生成时服务端按这个位置把原图裁出来作首帧。 */
function PortraitPickOverlay(props: {
  imageUrl: string;
  imageTitle: string;
  initial: PortraitBox | null;
  onConfirm: (box: PortraitBox) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const [box, setBox] = useState<PortraitBox | null>(props.initial);

  const fracAt = (clientX: number, clientY: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  };

  const boxFromTo = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return { x, y, w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-full w-full max-w-2xl flex-col rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
        <div className="border-b border-[var(--border)] px-4 py-3">
          <p className="text-base font-semibold">选肖像格</p>
          <p className="pt-0.5 text-sm leading-relaxed text-[var(--dim)]">
            在「{props.imageTitle}」上拖框，框住特写肖像（FEATURED
            PORTRAIT）那一整格；点按一下会按默认大小放一个框。生成视频时，这一格会被按原图裁出来作首帧——裁的是原图本身，不重绘。
          </p>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4">
          <div
            ref={wrapRef}
            className="relative inline-block max-w-full touch-none select-none"
            onPointerDown={(e) => {
              const f = fracAt(e.clientX, e.clientY);
              if (!f) return;
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              dragRef.current = f;
              setBox({ x: f.x, y: f.y, w: 0, h: 0 });
            }}
            onPointerMove={(e) => {
              const start = dragRef.current;
              if (!start) return;
              const f = fracAt(e.clientX, e.clientY);
              if (!f) return;
              setBox(boxFromTo(start, f));
            }}
            onPointerUp={(e) => {
              const start = dragRef.current;
              dragRef.current = null;
              if (!start) return;
              const f = fracAt(e.clientX, e.clientY);
              if (!f) return;
              const dragged = boxFromTo(start, f);
              if (dragged.w >= 0.03 && dragged.h >= 0.03) {
                setBox(dragged);
              } else {
                // A tap, not a drag: drop a default-size box on the tap.
                const w = 0.34;
                const h = 0.44;
                setBox({
                  x: Math.min(1 - w, Math.max(0, f.x - w / 2)),
                  y: Math.min(1 - h, Math.max(0, f.y - h / 2)),
                  w,
                  h,
                });
              }
            }}
          >
            <img
              src={props.imageUrl}
              alt={props.imageTitle}
              className="block max-h-[62vh] w-auto max-w-full"
              draggable={false}
            />
            {box && (
              <div
                className="pointer-events-none absolute border-2 border-[var(--accent)] bg-[rgba(232,163,61,0.15)]"
                style={{
                  left: `${box.x * 100}%`,
                  top: `${box.y * 100}%`,
                  width: `${box.w * 100}%`,
                  height: `${box.h * 100}%`,
                }}
              />
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] px-4 py-3">
          <button
            type="button"
            className="h-10 rounded-md border border-[var(--border)] px-3.5 text-sm"
            onClick={props.onClose}
          >
            取消
          </button>
          {props.initial && (
            <button
              type="button"
              className="h-10 rounded-md border border-[var(--border)] px-3.5 text-sm text-[var(--danger)]"
              onClick={props.onClear}
            >
              清除选格（改回自动定位）
            </button>
          )}
          <span className="flex-1" />
          <button
            type="button"
            className="h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
            disabled={!box || box.w < 0.03 || box.h < 0.03}
            onClick={() => box && props.onConfirm(box)}
          >
            用这格作首帧
          </button>
        </div>
      </div>
    </div>
  );
}

function DockButton(props: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  accent?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
      className={`h-10 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm disabled:opacity-40 ${
        props.active
          ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]"
          : props.accent
            ? "font-semibold text-[var(--accent)]"
            : "text-[var(--text)] hover:bg-[var(--surface-alt)]"
      }`}
    >
      {props.label}
    </button>
  );
}
