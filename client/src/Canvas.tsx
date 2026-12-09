// The infinite canvas board: dotted workbench field, draggable/resizable
// nodes, bezier connections, minimap, zoom controls. Pointer events are
// delegated at the container level; interactive node controls opt out of
// dragging with data-nodrag.

import {
useEffect,
useRef,
useState,
type DragEvent as ReactDragEvent,
type MouseEvent as ReactMouseEvent,
type PointerEvent as ReactPointerEvent,
} from "react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
isCharacterCardNode,
makeNode,
manualTotalDuration,
parseManual,
PLUGIN_KINDS,
PLUGIN_META,
resolveUpstreamImage,
SEGMENT_SEC_OPTIONS,
VOICE_LANG_LABELS,
type Aspect,
type CanvasNode,
type Graph,
type NodeType,
type PluginKind,
type ReverseTier,
type Viewport,
type VoiceLang,
type VoiceMode,
} from "./model";

const FIELDS = actionFields<typeof Actions>();

export interface CanvasProps {
  graph: Graph;
  selectedId: string | null;
  selectedEdgeId: string | null;
  connectFrom: string | null;
  onGraph: (next: Graph, history: boolean) => void;
  onPushHistory: (snapshot: Graph) => void;
  onSelectNode: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onPortClick: (nodeId: string, side: "in" | "out") => void;
  onGenerateImage: (node: CanvasNode) => void;
  onEditImage: (node: CanvasNode) => void;
  onQuickEditImage: (node: CanvasNode, instruction: string) => void;
  /** 逆推提示词（图片三档：简洁 / 完整 / 英文）。 */
  onReversePromptTier: (node: CanvasNode, tier: ReverseTier) => void;
  onGenerateVideo: (node: CanvasNode) => void;
  /** 视频抽帧：取指定秒数处的一帧，变成图片节点。 */
  onExtractFrame: (node: CanvasNode, timeSec: number, label: string) => void;
  /** 视频抽帧：整段抽帧表（一张图看完整个视频走向）。 */
  onExtractFrameSheet: (node: CanvasNode) => void;
  /** 音频提取：把视频音轨抽成独立音频节点（浏览器本地解码）。 */
  onExtractAudio: (node: CanvasNode) => void;
  /** 抽帧表逆推：按秒切分的时间轴文本节点。 */
  onReverseTimeline: (node: CanvasNode) => void;
  /** 视频配乐：打开配乐合成浮层。 */
  onScoreVideo: (node: CanvasNode) => void;
  /** 音频节点：用户直接上传一个音频文件填进这个节点。 */
  onUploadAudioFile: (node: CanvasNode, file: File) => void;
  /** 音频节点「提取音频」：从选定的视频节点抽音轨，填进这个音频节点
   *  本身（不新建节点）。纯浏览器解码，不走模型。 */
  onExtractAudioInto: (audioNode: CanvasNode, videoNode: CanvasNode) => void;
  /** 图片节点：用户直接上传一张图片文件填进这个节点。 */
  onUploadImageFile: (node: CanvasNode, file: File) => void;
  /** 视频节点：用户直接上传一个视频文件填进这个节点。 */
  onUploadVideoFile: (node: CanvasNode, file: File) => void;
  onPickPortrait: (videoNode: CanvasNode, refNode: CanvasNode) => void;
  onCancelJob: (node: CanvasNode) => void;
  onDeleteNode: (id: string) => void;
  onClearNodeStatus: (id: string) => void;
  /** Open the camera-move (pan/zoom) fallback studio for this image. */
  onPanImage?: (node: CanvasNode) => void;
  /** Deep Live Cam 视频换脸修复：对这段已生成的视频逐帧换脸（换脸
   *  只在视频上做，不在帧图上做），换完节点换成换脸后的视频并记下
   *  每帧的身份相似度。 */
  onFaceSwapVideo?: (node: CanvasNode) => void;
  /** 抽帧核对：对已生成视频抽帧，与提示词逐条核对，报告挂在节点上
   *  （生成完成时 App 会自动跑一次，这里是手动重跑入口）。 */
  onVerifyVideo?: (node: CanvasNode) => void;
  /** Place a plugin node at a world position (drag-from-panel drop and
   *  the double-click menu both land here). */
  onAddPluginAt?: (kind: PluginKind, x: number, y: number) => void;
  /** Open the 导演手册 panel for this manual node (the node itself only
   *  renders a summary; the panel is the full editor). */
  onOpenManual?: (node: CanvasNode) => void;
}

const NODE_TYPE_META: Record<NodeType, { label: string; color: string }> = {
  text: { label: "提示词", color: "#e8a33d" },
  image: { label: "图片", color: "#7fb069" },
  video: { label: "视频", color: "#6fa08e" },
  audio: { label: "音频", color: "#c08552" },
  plugin: { label: "插件", color: "#d08ac0" },
  manual: { label: "导演手册", color: "#8aa5c4" },
};

function edgePath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(48, Math.abs(x2 - x1) / 2);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export function Canvas(props: CanvasProps) {
  const { graph } = props;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [vp, setVp] = useState<Viewport>(graph.viewport);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [pointerWorld, setPointerWorld] = useState<{ x: number; y: number } | null>(null);
  const [addMenu, setAddMenu] = useState<{ sx: number; sy: number; wx: number; wy: number } | null>(null);

  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const panRef = useRef<{ sx: number; sy: number; vx: number; vy: number } | null>(null);
  const pinchRef = useRef<{ dist: number; cx: number; cy: number; vp: Viewport } | null>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number; start: Graph; moved: boolean } | null>(null);
  const resizeRef = useRef<{ id: string; sw: number; sh: number; sx: number; sy: number; start: Graph } | null>(null);

  // Report viewport changes up for autosave (no history entries for camera moves).
  const vpRef = useRef(vp);
  const skipVpPersistRef = useRef(false);
  useEffect(() => {
    if (vpRef.current !== vp) {
      vpRef.current = vp;
      if (skipVpPersistRef.current) {
        // One-off programmatic framing (phone auto-fit): don't overwrite
        // the saved viewport with it.
        skipVpPersistRef.current = false;
        return;
      }
      props.onGraph({ ...props.graph, viewport: vp }, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      setVp((cur) => {
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        const k = Math.min(2.5, Math.max(0.15, cur.k * factor));
        const wx = (mx - cur.x) / cur.k;
        const wy = (my - cur.y) / cur.k;
        return { k, x: mx - wx * k, y: my - wy * k };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const toWorld = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - vp.x) / vp.k,
      y: (clientY - rect.top - vp.y) / vp.k,
    };
  };

  const zoomAtCenter = (factor: number) => {
    setVp((cur) => {
      const k = Math.min(2.5, Math.max(0.15, cur.k * factor));
      const cx = size.w / 2;
      const cy = size.h / 2;
      const wx = (cx - cur.x) / cur.k;
      const wy = (cy - cur.y) / cur.k;
      return { k, x: cx - wx * k, y: cy - wy * k };
    });
  };

  const computeFit = (): Viewport => {
    if (graph.nodes.length === 0) return { x: 0, y: 0, k: 1 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of graph.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.w);
      maxY = Math.max(maxY, n.y + n.h);
    }
    const bw = maxX - minX + 120;
    const bh = maxY - minY + 120;
    // The fit zoom floor is far below the interactive zoom floor
    // (0.15): a graph laid out wide on a desktop needs k < 0.15 to
    // actually fit a phone-width screen — clamping the fit at 0.15
    // left the outermost nodes (and their connector ports) hanging
    // off both edges of the fitted view.
    const k = Math.min(1.5, Math.max(0.05, Math.min(size.w / bw, size.h / bh)));
    return {
      k,
      x: size.w / 2 - ((minX + maxX) / 2) * k,
      y: size.h / 2 - ((minY + maxY) / 2) * k,
    };
  };

  const fitView = () => setVp(computeFit());

  // On a phone-width screen, a viewport framed on a desktop leaves nodes
  // hanging off the edge (ports unreachable). Fit the content once on
  // mount — view only: the saved viewport is left untouched so the desktop
  // framing survives (see skipVpPersistRef in the vp sync effect).
  const autoFittedRef = useRef(false);
  useEffect(() => {
    if (autoFittedRef.current) return;
    if (size.w === 0 || size.w >= 640 || graph.nodes.length === 0) return;
    autoFittedRef.current = true;
    skipVpPersistRef.current = true;
    setVp(computeFit());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, graph.nodes.length]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button === 2) return;
    const target = e.target as HTMLElement;
    const nodeEl = target.closest<HTMLElement>("[data-node-id]");
    const nodeId = nodeEl?.dataset.nodeId ?? null;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      containerRef.current?.setPointerCapture(e.pointerId);
      const pts = [...pointersRef.current.values()];
      const a = pts[0]!;
      const b = pts[1]!;
      pinchRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
        vp,
      };
      dragRef.current = null;
      panRef.current = null;
      return;
    }

    const resizeEl = target.closest<HTMLElement>("[data-resize-id]");
    if (resizeEl && nodeId) {
      const node = graph.nodes.find((n) => n.id === nodeId);
      if (node) {
        containerRef.current?.setPointerCapture(e.pointerId);
        resizeRef.current = {
          id: nodeId,
          sw: node.w,
          sh: node.h,
          sx: e.clientX,
          sy: e.clientY,
          start: graph,
        };
        props.onSelectNode(nodeId);
        return;
      }
    }

    if (target.closest("[data-nodrag]")) {
      pointersRef.current.delete(e.pointerId);
      if (nodeId) props.onSelectNode(nodeId);
      return;
    }

    const edgeEl = target.closest<HTMLElement>("[data-edge-id]");
    if (edgeEl?.dataset.edgeId) {
      pointersRef.current.delete(e.pointerId);
      props.onSelectEdge(edgeEl.dataset.edgeId);
      props.onSelectNode(null);
      return;
    }

    if (nodeId) {
      const node = graph.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      containerRef.current?.setPointerCapture(e.pointerId);
      const w = toWorld(e.clientX, e.clientY);
      dragRef.current = {
        id: nodeId,
        dx: w.x - node.x,
        dy: w.y - node.y,
        start: graph,
        moved: false,
      };
      props.onSelectNode(nodeId);
      props.onSelectEdge(null);
      return;
    }

    containerRef.current?.setPointerCapture(e.pointerId);
    panRef.current = { sx: e.clientX, sy: e.clientY, vx: vp.x, vy: vp.y };
    props.onSelectNode(null);
    props.onSelectEdge(null);
    setAddMenu(null);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    setPointerWorld(toWorld(e.clientX, e.clientY));

    if (pinchRef.current && pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()];
      const a = pts[0]!;
      const b = pts[1]!;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const start = pinchRef.current;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const k = Math.min(2.5, Math.max(0.15, start.vp.k * (dist / Math.max(1, start.dist))));
      const anchorX = start.cx - rect.left;
      const anchorY = start.cy - rect.top;
      const wx = (anchorX - start.vp.x) / start.vp.k;
      const wy = (anchorY - start.vp.y) / start.vp.k;
      setVp({
        k,
        x: cx - rect.left - wx * k,
        y: cy - rect.top - wy * k,
      });
      return;
    }

    if (resizeRef.current) {
      const r = resizeRef.current;
      const w = Math.max(240, r.sw + (e.clientX - r.sx) / vp.k);
      const h = Math.max(180, r.sh + (e.clientY - r.sy) / vp.k);
      props.onGraph(
        {
          ...graph,
          nodes: graph.nodes.map((n) => (n.id === r.id ? { ...n, w, h } : n)),
        },
        false,
      );
      return;
    }

    if (dragRef.current) {
      const d = dragRef.current;
      const w = toWorld(e.clientX, e.clientY);
      d.moved = true;
      props.onGraph(
        {
          ...graph,
          nodes: graph.nodes.map((n) =>
            n.id === d.id ? { ...n, x: w.x - d.dx, y: w.y - d.dy } : n,
          ),
        },
        false,
      );
      return;
    }

    if (panRef.current) {
      const p = panRef.current;
      setVp((cur) => ({
        ...cur,
        x: p.vx + (e.clientX - p.sx),
        y: p.vy + (e.clientY - p.sy),
      }));
    }
  };

  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (dragRef.current?.moved) props.onPushHistory(dragRef.current.start);
    if (dragRef.current) dragRef.current = null;
    if (resizeRef.current) {
      props.onPushHistory(resizeRef.current.start);
      resizeRef.current = null;
    }
    panRef.current = null;
  };

  const onDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("[data-node-id]") || target.closest("[data-nodrag]")) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const w = toWorld(e.clientX, e.clientY);
    setAddMenu({
      sx: e.clientX - rect.left,
      sy: e.clientY - rect.top,
      wx: w.x,
      wy: w.y,
    });
  };

  const addNodeAt = (type: NodeType) => {
    if (!addMenu) return;
    const node = makeNode(type, addMenu.wx - 150, addMenu.wy - 40);
    props.onGraph(
      { ...graph, nodes: [...graph.nodes, node] },
      true,
    );
    props.onSelectNode(node.id);
    setAddMenu(null);
  };

  const addPluginAt = (kind: PluginKind) => {
    if (!addMenu) return;
    if (props.onAddPluginAt) {
      props.onAddPluginAt(kind, addMenu.wx - 150, addMenu.wy - 40);
    } else {
      const node = makeNode("plugin", addMenu.wx - 150, addMenu.wy - 40, "", kind);
      props.onGraph({ ...graph, nodes: [...graph.nodes, node] }, true);
      props.onSelectNode(node.id);
    }
    setAddMenu(null);
  };

  // Drag a plugin card from the 插件 panel and drop it on the canvas:
  // the card carries its PluginKind in the drag payload, the drop point
  // becomes the plugin node's position — same as dropping any node.
  const onCanvasDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes("application/x-wxhb-plugin")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  };
  const onCanvasDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    const kind = e.dataTransfer.getData(
      "application/x-wxhb-plugin",
    ) as PluginKind;
    if (!kind || !(kind in PLUGIN_META)) return;
    e.preventDefault();
    const w = toWorld(e.clientX, e.clientY);
    if (props.onAddPluginAt) {
      props.onAddPluginAt(kind, w.x - 150, w.y - 40);
    } else {
      const node = makeNode("plugin", w.x - 150, w.y - 40, "", kind);
      props.onGraph({ ...graph, nodes: [...graph.nodes, node] }, true);
      props.onSelectNode(node.id);
    }
  };

  const nodeById = (id: string) => graph.nodes.find((n) => n.id === id);
  const connectSource = props.connectFrom ? nodeById(props.connectFrom) : null;

  // Minimap geometry
  const mmW = 168;
  const mmH = 116;
  let mm: { scale: number; ox: number; oy: number; bw: number; bh: number } | null = null;
  if (graph.nodes.length > 0) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of graph.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.w);
      maxY = Math.max(maxY, n.y + n.h);
    }
    const pad = 160;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
    const bw = maxX - minX;
    const bh = maxY - minY;
    const scale = Math.min(mmW / bw, mmH / bh);
    mm = { scale, ox: minX, oy: minY, bw, bh };
  }
  const viewWorld = {
    x: -vp.x / vp.k,
    y: -vp.y / vp.k,
    w: size.w / vp.k,
    h: size.h / vp.k,
  };

  const minimapJump = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!mm) return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const wx = mm.ox + (e.clientX - rect.left) / mm.scale;
    const wy = mm.oy + (e.clientY - rect.top) / mm.scale;
    setVp((cur) => ({
      ...cur,
      x: size.w / 2 - wx * cur.k,
      y: size.h / 2 - wy * cur.k,
    }));
  };

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden touch-none select-none"
      style={{
        backgroundImage:
          "radial-gradient(circle, #3d372c 1.1px, transparent 1.1px)",
        backgroundSize: `${26 * vp.k}px ${26 * vp.k}px`,
        backgroundPosition: `${vp.x}px ${vp.y}px`,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onDoubleClick={onDoubleClick}
      onDragOver={onCanvasDragOver}
      onDrop={onCanvasDrop}
    >
      <div
        className="absolute left-0 top-0"
        style={{
          transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.k})`,
          transformOrigin: "0 0",
          width: 1,
          height: 1,
        }}
      >
        <svg
          className="absolute left-0 top-0 overflow-visible"
          width={1}
          height={1}
          aria-hidden
        >
          {graph.edges.map((edge) => {
            const a = nodeById(edge.from);
            const b = nodeById(edge.to);
            if (!a || !b) return null;
            const d = edgePath(a.x + a.w, a.y + a.h / 2, b.x, b.y + b.h / 2);
            const selected = props.selectedEdgeId === edge.id;
            return (
              <g key={edge.id}>
                <path
                  d={d}
                  data-edge-id={edge.id}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  style={{ pointerEvents: "stroke", cursor: "pointer" }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={selected ? "#e8a33d" : "#6b6252"}
                  strokeWidth={selected ? 3 : 2}
                  style={{ pointerEvents: "none" }}
                />
              </g>
            );
          })}
          {connectSource && pointerWorld && (
            <path
              d={edgePath(
                connectSource.x + connectSource.w,
                connectSource.y + connectSource.h / 2,
                pointerWorld.x,
                pointerWorld.y,
              )}
              fill="none"
              stroke="#e8a33d"
              strokeWidth={2}
              strokeDasharray="7 6"
              style={{ pointerEvents: "none" }}
            />
          )}
        </svg>

        {graph.nodes.map((node) => {
          // A connector port is pure connection UI: it only exists to be
          // clicked when the user can see it. Mount its button only while
          // the port itself is fully inside the visible canvas area —
          // ports of nodes outside the current camera view are not
          // rendered at all (they appear the moment the view pans to
          // them), instead of sitting in the DOM as off-screen controls
          // clipped by the canvas viewport. The edge lines themselves
          // are anchored in the SVG layer above and are unaffected.
          const portHalf = 15 * vp.k;
          const portCy = (node.y + node.h / 2) * vp.k + vp.y;
          const portVisible = (cx: number) =>
            size.w > 0 &&
            size.h > 0 &&
            cx - portHalf >= 0 &&
            cx + portHalf <= size.w &&
            portCy - portHalf >= 0 &&
            portCy + portHalf <= size.h;
          return (
          <NodeCard
            key={node.id}
            node={node}
            graph={graph}
            selected={props.selectedId === node.id}
            connectActive={props.connectFrom !== null}
            isConnectSource={props.connectFrom === node.id}
            showInPort={portVisible(node.x * vp.k + vp.x)}
            showOutPort={portVisible((node.x + node.w) * vp.k + vp.x)}
            onGraph={props.onGraph}
            onPushHistory={props.onPushHistory}
            onPortClick={props.onPortClick}
            onGenerateImage={props.onGenerateImage}
            onEditImage={props.onEditImage}
            onQuickEditImage={props.onQuickEditImage}
            onReversePromptTier={props.onReversePromptTier}
            onGenerateVideo={props.onGenerateVideo}
            onExtractFrame={props.onExtractFrame}
            onExtractFrameSheet={props.onExtractFrameSheet}
            onExtractAudio={props.onExtractAudio}
            onReverseTimeline={props.onReverseTimeline}
            onScoreVideo={props.onScoreVideo}
            onUploadAudioFile={props.onUploadAudioFile}
            onExtractAudioInto={props.onExtractAudioInto}
            onUploadImageFile={props.onUploadImageFile}
            onUploadVideoFile={props.onUploadVideoFile}
            onPickPortrait={props.onPickPortrait}
            onCancelJob={props.onCancelJob}
            onDeleteNode={props.onDeleteNode}
            onClearNodeStatus={props.onClearNodeStatus}
            onPanImage={props.onPanImage}
            onFaceSwapVideo={props.onFaceSwapVideo}
            onVerifyVideo={props.onVerifyVideo}
            onOpenManual={props.onOpenManual}
          />
          );
        })}
      </div>

      {props.connectFrom && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-full border border-[var(--accent)] bg-[#241d10] px-4 py-1.5 text-sm text-[var(--accent)]">
          连线中：点击目标节点左侧圆点完成连线，Esc 取消
        </div>
      )}

      {addMenu && (
        <div
          data-nodrag
          className="absolute z-30 min-w-40 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl"
          style={{ left: addMenu.sx, top: addMenu.sy }}
        >
          <p className="px-2 pb-1 pt-1.5 text-xs text-[var(--dim)]">在此新建节点</p>
          {(Object.keys(NODE_TYPE_META) as NodeType[])
            .filter((t) => t !== "plugin")
            .map((t) => (
              <button
                key={t}
                type="button"
                className="block w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-[var(--surface-alt)]"
                onClick={() => addNodeAt(t)}
              >
                <span
                  className="mr-2 inline-block h-2 w-2 rounded-full"
                  style={{ background: NODE_TYPE_META[t].color }}
                />
                {NODE_TYPE_META[t].label}节点
              </button>
            ))}
          <p className="px-2 pb-1 pt-2 text-xs text-[var(--dim)]">
            在此新建插件节点
          </p>
          {PLUGIN_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              className="block w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-[var(--surface-alt)]"
              onClick={() => addPluginAt(kind)}
            >
              <span
                className="mr-2 inline-block h-2 w-2 rounded-full"
                style={{ background: PLUGIN_META[kind].color }}
              />
              {PLUGIN_META[kind].label}
            </button>
          ))}
          <button
            type="button"
            className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-[var(--dim)] hover:bg-[var(--surface-alt)]"
            onClick={() => setAddMenu(null)}
          >
            取消
          </button>
        </div>
      )}

      {/* Zoom controls + minimap */}
      <div className="absolute right-3 top-3 z-20 flex flex-col items-end gap-2" data-nodrag>
        <div className="flex items-center gap-1 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-1">
          <button type="button" aria-label="缩小" className="h-9 w-9 rounded-md text-lg hover:bg-[var(--surface-alt)]" onClick={() => zoomAtCenter(0.8)}>
            −
          </button>
          <span className="font-mono-x w-12 text-center text-xs text-[var(--dim)]">
            {Math.round(vp.k * 100)}%
          </span>
          <button type="button" aria-label="放大" className="h-9 w-9 rounded-md text-lg hover:bg-[var(--surface-alt)]" onClick={() => zoomAtCenter(1.25)}>
            +
          </button>
          <button type="button" aria-label="适应画布" className="h-9 rounded-md px-2 text-sm hover:bg-[var(--surface-alt)]" onClick={fitView}>
            适应
          </button>
        </div>
        {mm && (
          <div
            className="relative overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[#1b1913]"
            style={{ width: mmW, height: mmH }}
            onPointerDown={(e) => {
              e.stopPropagation();
              minimapJump(e);
            }}
            role="button"
            aria-label="小地图，点击跳转"
          >
            {graph.nodes.map((n) => (
              <div
                key={n.id}
                className="absolute rounded-[2px]"
                style={{
                  left: (n.x - mm.ox) * mm.scale,
                  top: (n.y - mm.oy) * mm.scale,
                  width: Math.max(3, n.w * mm.scale),
                  height: Math.max(3, n.h * mm.scale),
                  background: NODE_TYPE_META[n.type].color,
                  opacity: props.selectedId === n.id ? 1 : 0.55,
                }}
              />
            ))}
            <div
              className="pointer-events-none absolute border border-[var(--accent)]"
              style={{
                left: (viewWorld.x - mm.ox) * mm.scale,
                top: (viewWorld.y - mm.oy) * mm.scale,
                width: Math.max(6, viewWorld.w * mm.scale),
                height: Math.max(6, viewWorld.h * mm.scale),
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

interface NodeCardProps {
  node: CanvasNode;
  graph: Graph;
  selected: boolean;
  connectActive: boolean;
  isConnectSource: boolean;
  // Whether each connector port is fully inside the visible canvas
  // area; an off-view port's button is not mounted at all (see the
  // port-visibility computation where NodeCard is rendered).
  showInPort: boolean;
  showOutPort: boolean;
  onGraph: (next: Graph, history: boolean) => void;
  onPushHistory: (snapshot: Graph) => void;
  onPortClick: (nodeId: string, side: "in" | "out") => void;
  onGenerateImage: (node: CanvasNode) => void;
  onEditImage: (node: CanvasNode) => void;
  onQuickEditImage: (node: CanvasNode, instruction: string) => void;
  onReversePromptTier: (node: CanvasNode, tier: ReverseTier) => void;
  onGenerateVideo: (node: CanvasNode) => void;
  onExtractFrame: (node: CanvasNode, timeSec: number, label: string) => void;
  onExtractFrameSheet: (node: CanvasNode) => void;
  onExtractAudio: (node: CanvasNode) => void;
  onReverseTimeline: (node: CanvasNode) => void;
  onScoreVideo: (node: CanvasNode) => void;
  onUploadAudioFile: (node: CanvasNode, file: File) => void;
  onExtractAudioInto: (audioNode: CanvasNode, videoNode: CanvasNode) => void;
  onUploadImageFile: (node: CanvasNode, file: File) => void;
  onUploadVideoFile: (node: CanvasNode, file: File) => void;
  onPickPortrait: (videoNode: CanvasNode, refNode: CanvasNode) => void;
  onCancelJob: (node: CanvasNode) => void;
  onDeleteNode: (id: string) => void;
  onClearNodeStatus: (id: string) => void;
  onPanImage?: (node: CanvasNode) => void;
  onFaceSwapVideo?: (node: CanvasNode) => void;
  onVerifyVideo?: (node: CanvasNode) => void;
  onOpenManual?: (node: CanvasNode) => void;
}

/** DramaClaw 图片工具箱里最常用的四个一键改图预设（扩图 / 重打光 /
 *  多视角 / 高清化），都走现有的改图通道，只是把要求写死成预设。 */
const QUICK_EDITS: { label: string; instruction: string }[] = [
  {
    label: "扩图",
    instruction:
      "向外扩展画面（outpainting）：保持原图主体、风格与光线完全不变，自然补全四周被裁掉的环境与背景，画面更宽广，衔接处无缝自然",
  },
  {
    label: "重打光",
    instruction:
      "重新打光：保持主体、构图与内容不变，把光线改成黄昏时分的金色侧逆光，氛围温暖，阴影柔和，高光细腻，电影感增强",
  },
  {
    label: "多视角",
    instruction:
      "生成同一主体的多视角设定图：正面、侧面、背面三个视角并排展示，纯色背景，主体造型、服装、颜色在三个视角间严格一致，设定图风格",
  },
  {
    label: "高清化",
    instruction:
      "高清化重绘：保持构图与内容完全不变，提升细节锐度与质感，去除噪点与模糊，画面更精致清晰",
  },
];

/** 导演手册 node body: a readable summary only — the episode title, the
 *  shot table at a glance, and the last continuity-check verdict. The
 *  full structured editor (asset list / per-shot A段+B段 / checklist /
 *  per-shot generation buttons) is the 导演手册 panel, opened from here. */
function ManualNodeBody(p: {
  node: CanvasNode;
  onOpenManual?: (node: CanvasNode) => void;
}) {
  const { node } = p;
  const manual = parseManual(node.manualJson);
  if (!manual) {
    return (
      <>
        <div className="flex flex-1 flex-col items-center justify-center px-4">
          <p className="text-center text-sm leading-relaxed text-[var(--dim)]">
            还没有手册内容。打开导演手册面板，粘贴本集故事 /
            剧本（或从画布上的剧本节点带入），生成本集的资产清单、分镜表（A
            段分镜图提示词 + B 段分时段视频提示词）和连续性检查清单。
          </p>
        </div>
        <div className="shrink-0 border-t border-[var(--border)] p-2.5">
          <button
            type="button"
            data-nodrag
            className="h-9 w-full rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
            onClick={() => p.onOpenManual?.(node)}
          >
            打开导演手册
          </button>
        </div>
      </>
    );
  }
  const total = manualTotalDuration(manual);
  const checks = manual.lastChecks;
  const passCount = checks?.filter((c) => c.status === "pass").length ?? 0;
  const failCount = checks?.filter((c) => c.status === "fail").length ?? 0;
  const manualDone = manual.checklist.filter((c) => c.checked).length;
  const kfDone = manual.shots.filter((s) => s.keyframeBlobKey).length;
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
        <p className="text-sm font-medium">
          {manual.episodeTitle || "未命名一集"}
        </p>
        {manual.logline && (
          <p className="line-clamp-2 pt-0.5 text-xs leading-relaxed text-[var(--dim)]">
            {manual.logline}
          </p>
        )}
        <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
          {manual.shots.length} 镜 · 合计 {Math.round(total)} 秒
          {manual.targetDurationSec
            ? ` / 目标 ${manual.targetDurationSec} 秒`
            : ""}{" "}
          · 资产 {manual.assets.length} 项 · 关键帧 {kfDone}/
          {manual.shots.length}
          {manual.combatEnabled ? ` · 打戏 ${manual.combatIntensity}` : ""}
        </p>
        <div className="flex flex-col gap-1 pt-2">
          {manual.shots.slice(0, 8).map((s) => (
            <p key={s.no} className="truncate text-xs leading-relaxed">
              <span className="font-mono-x text-[var(--accent)]">
                {s.firstFrameCode}
              </span>{" "}
              第{s.no}镜 {s.title}
              <span className="text-[var(--dim)]">
                {" "}
                · {s.durationSec}秒{s.keyframeBlobKey ? " · 关键帧✓" : ""}
                {s.videoNodeId ? " · 视频✓" : ""}
              </span>
            </p>
          ))}
          {manual.shots.length > 8 && (
            <p className="text-xs text-[var(--dim)]">
              …共 {manual.shots.length} 镜，在手册面板里看全
            </p>
          )}
        </div>
        {checks && (
          <p className="pt-2 text-xs leading-relaxed">
            连续性自动检查：
            <span className="text-[var(--teal)]">{passCount} 项通过</span>
            {failCount > 0 && (
              <span className="text-[var(--danger)]">
                {" "}
                · {failCount} 项不通过
              </span>
            )}
            <span className="text-[var(--dim)]">
              {" "}
              · 人工确认 {manualDone}/{manual.checklist.length}
            </span>
          </p>
        )}
      </div>
      <div className="shrink-0 border-t border-[var(--border)] p-2.5">
        <button
          type="button"
          data-nodrag
          className="h-9 w-full rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
          onClick={() => p.onOpenManual?.(node)}
        >
          打开导演手册（编辑 / 生成 / 检查）
        </button>
      </div>
    </>
  );
}

function NodeCard(p: NodeCardProps) {
  const { node, graph } = p;
  const meta =
    node.type === "plugin" && node.pluginKind
      ? { label: "插件", color: PLUGIN_META[node.pluginKind].color }
      : NODE_TYPE_META[node.type];
  const focusSnapshot = useRef<Graph | null>(null);
  const busy = node.status === "busy" || node.status === "queued";
  // Video plugins （抽帧）: duration learned from the rendered <video>,
  // and the user-chosen frame-range （取首帧 = 区间起点，取尾帧 = 区间终点）.
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [rangeStart, setRangeStart] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [rangeEnd, setRangeEnd] = useState("");
  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const imageFileRef = useRef<HTMLInputElement | null>(null);
  const videoFileRef = useRef<HTMLInputElement | null>(null);
  const rangeEndIsTail = rangeEnd.trim() === "";
  const rangeEndSec = rangeEndIsTail
    ? videoDuration != null
      ? Math.max(0, videoDuration - 0.05)
      : // Metadata not in yet: hand the extractor "the end" itself —
        // seekTo clamps it to the real last frame. (Falling back to 0
        // here would capture the FIRST frame and call it the tail.)
        Number.POSITIVE_INFINITY
    : Math.max(0, Number(rangeEnd) || 0);
  const rangeEndLabel =
    rangeEndIsTail && videoDuration == null
      ? "尾帧 片尾"
      : `尾帧 ${rangeEndSec.toFixed(1)}s`;

  const patch = (partial: Partial<CanvasNode>, history = false) => {
    p.onGraph(
      {
        ...graph,
        nodes: graph.nodes.map((n) =>
          n.id === node.id ? { ...n, ...partial } : n,
        ),
      },
      history,
    );
  };

  const beginEdit = () => {
    focusSnapshot.current = graph;
  };
  const endEdit = () => {
    if (focusSnapshot.current && focusSnapshot.current !== graph) {
      p.onPushHistory(focusSnapshot.current);
    }
    focusSnapshot.current = null;
  };

  // Transitive lookup: an image wired through a prompt node still counts
  // (图片 → 提示词 → 视频), and a wired-but-empty image node is surfaced
  // as a warning instead of failing silently at generation time.
  const resolvedRef =
    node.type === "video" ? resolveUpstreamImage(graph, node) : null;
  const refIsCard =
    resolvedRef?.ref != null && isCharacterCardNode(resolvedRef.ref);
  // Plugin nodes: the node itself is the tool. Its target is the media
  // node picked inside it, else the suitable node wired into its left
  // port, else the first suitable media node on the canvas. Running a
  // plugin calls the same App handlers as the panel / node tool rows,
  // with the target as the source — results land as new nodes next to
  // the target, exactly like before.
  const pluginKind = node.type === "plugin" ? (node.pluginKind ?? "frame") : null;
  const pluginMeta = pluginKind ? PLUGIN_META[pluginKind] : null;
  const pluginCandidates: CanvasNode[] =
    node.type !== "plugin"
      ? []
      : graph.nodes.filter((n) => {
          if (!n.url) return false;
          if (pluginKind === "reverse")
            return (
              (n.type === "image" && n.mediaKind === "image") ||
              (n.type === "video" && n.mediaKind === "video")
            );
          return n.type === "video" && n.mediaKind === "video";
        });
  const pluginWiredTarget =
    node.type === "plugin"
      ? (pluginCandidates.find((n) =>
          graph.edges.some((e) => e.to === node.id && e.from === n.id),
        ) ?? null)
      : null;
  const pluginTarget =
    node.type === "plugin"
      ? (pluginCandidates.find((n) => n.id === node.pluginTargetId) ??
        pluginWiredTarget ??
        pluginCandidates[0] ??
        null)
      : null;
  const pluginTargetBusy =
    pluginTarget?.status === "busy" || pluginTarget?.status === "queued";

  // Audio nodes: the in-node 「提取音频」 source resolves exactly like a
  // plugin node's target — the video picked inside the node, else the
  // video wired into its left port, else the first video node on the
  // canvas. The extracted track fills THIS node (no new node is made).
  const audioVideoCandidates: CanvasNode[] =
    node.type !== "audio"
      ? []
      : graph.nodes.filter(
          (n) => n.url && n.type === "video" && n.mediaKind === "video",
        );
  const audioWiredSource =
    node.type === "audio"
      ? (audioVideoCandidates.find((n) =>
          graph.edges.some((e) => e.to === node.id && e.from === n.id),
        ) ?? null)
      : null;
  const audioSource =
    node.type === "audio"
      ? (audioVideoCandidates.find((n) => n.id === node.audioSourceId) ??
        audioWiredSource ??
        audioVideoCandidates[0] ??
        null)
      : null;
  const audioSourceBusy =
    audioSource?.status === "busy" || audioSource?.status === "queued";

  return (
    <div
      data-node-id={node.id}
      className="absolute flex flex-col overflow-visible rounded-[var(--radius)] border bg-[var(--surface)] shadow-lg"
      style={{
        left: node.x,
        top: node.y,
        width: node.w,
        height: node.h,
        borderColor: p.selected
          ? "var(--accent)"
          : p.isConnectSource
            ? "var(--teal)"
            : "var(--border)",
        borderWidth: p.selected || p.isConnectSource ? 2 : 1,
      }}
    >
      {/* Ports — mounted only while fully inside the visible canvas
          area (p.showInPort / p.showOutPort); a port outside the camera
          view is connection UI the user cannot see or click, so it is
          not rendered until the view pans to it. */}
      {p.showInPort && (
        <button
          type="button"
          data-nodrag
          aria-label={`连接输入到${node.title}`}
          className="absolute -left-[15px] top-1/2 z-10 h-[30px] w-[30px] -translate-y-1/2 rounded-full border-2 border-[#6b6252] bg-[var(--surface)] hover:border-[var(--accent)]"
          style={
            p.connectActive && !p.isConnectSource
              ? { borderColor: "var(--accent)", boxShadow: "0 0 0 4px rgba(232,163,61,.25)" }
              : undefined
          }
          onClick={() => p.onPortClick(node.id, "in")}
        />
      )}
      {p.showOutPort && (
        <button
          type="button"
          data-nodrag
          aria-label={`从${node.title}连线`}
          className="absolute -right-[15px] top-1/2 z-10 h-[30px] w-[30px] -translate-y-1/2 rounded-full border-2 bg-[var(--surface)] hover:border-[var(--accent)]"
          style={{ borderColor: p.isConnectSource ? "var(--accent)" : "#6b6252" }}
          onClick={() => p.onPortClick(node.id, "out")}
        />
      )}

      <div className="flex h-full flex-col overflow-hidden rounded-[var(--radius)]">
        {/* Header — drag handle */}
        <div className="flex cursor-grab items-center gap-2 border-b border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1.5 active:cursor-grabbing">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: meta.color }}
          />
          <span className="font-mono-x shrink-0 text-[11px] uppercase tracking-wide text-[var(--dim)]">
            {meta.label}
          </span>
          <input
            data-nodrag
            aria-label="节点标题"
            className="min-w-0 flex-1 bg-transparent text-sm font-medium outline-none"
            value={node.title}
            {...FIELDS.structureScript.title}
            onFocus={beginEdit}
            onBlur={endEdit}
            onChange={(e) => patch({ title: e.target.value })}
          />
          <button
            type="button"
            data-nodrag
            aria-label={`删除节点${node.title}`}
            className="h-8 w-8 shrink-0 rounded-md text-[var(--dim)] hover:bg-[#3a2c22] hover:text-[var(--danger)]"
            onClick={() => p.onDeleteNode(node.id)}
          >
            ✕
          </button>
        </div>

        {node.type === "text" && (
          <>
            <textarea
              data-nodrag
              aria-label="提示词内容"
              className="min-h-0 flex-1 resize-none bg-transparent p-3 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
              placeholder="写下提示词、画面描述或创作要求…连到图片 / 视频节点后，生成时会自动带上。"
              value={node.text}
              onFocus={beginEdit}
              onBlur={endEdit}
              onChange={(e) => patch({ text: e.target.value })}
            />
            <div className="flex items-center justify-between border-t border-[var(--border)] px-3 py-1.5">
              <span className="text-xs text-[var(--dim)]">
                从右侧圆点连线到图片 / 视频节点
              </span>
              <span className="font-mono-x text-xs text-[var(--dim)]">
                {node.text.length}/2000
              </span>
            </div>
          </>
        )}

        {node.type === "manual" && (
          <ManualNodeBody node={node} onOpenManual={p.onOpenManual} />
        )}

        {node.type === "audio" && (
          <>
            <div className="relative flex min-h-[72px] flex-1 flex-col items-center justify-center gap-2 bg-[#14120d] px-3">
              {node.url && node.mediaKind === "audio" ? (
                <audio
                  data-nodrag
                  src={node.url}
                  controls
                  className="w-full"
                  aria-label={`播放音频${node.title}`}
                />
              ) : node.status !== "busy" ? (
                <span className="text-center text-sm leading-relaxed text-[var(--dim)]">
                  还没有音频
                  <br />
                  <span className="text-xs text-[#6f6656]">
                    上传一首音乐，或在下方从视频里提取音轨
                  </span>
                </span>
              ) : null}
              {node.status === "busy" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55">
                  <div className="wxhb-spinner" />
                  <span className="px-3 text-center text-sm text-[var(--text)]">
                    {node.statusNote ?? "处理中…"}
                  </span>
                </div>
              )}
              {node.status === "error" && (
                <div className="absolute inset-x-0 bottom-0 flex items-start gap-2 bg-[#3a2318]/95 px-3 py-2">
                  <span className="flex-1 text-xs leading-relaxed text-[#f0c9b8]">
                    {node.statusNote ?? "处理失败"}
                  </span>
                  <button
                    type="button"
                    data-nodrag
                    aria-label="关闭错误提示"
                    className="h-7 w-7 shrink-0 rounded-md text-[#f0c9b8] hover:bg-black/20"
                    onClick={() => p.onClearNodeStatus(node.id)}
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
            <p className="shrink-0 border-t border-[var(--border)] px-3 py-1.5 text-[11px] leading-snug text-[var(--dim)]">
              配乐用法：在视频节点点「配乐」，选这段音频合成；或把音频节点连到视频节点再点「配乐」。
            </p>
            <div className="shrink-0 border-t border-[var(--border)] px-3 py-2">
              <span className="block text-xs text-[var(--dim)]">
                从视频提取音轨（纯浏览器解码，不走模型）
              </span>
              {/* The extract button is ALWAYS rendered — with no video on
                  the canvas it stays visible but disabled, with the reason
                  written under it. (It used to be swapped out for a hint
                  paragraph when no video existed, which read as "the audio
                  node only has an upload button".) */}
              <div className="flex items-center gap-1.5 pt-1.5">
                {audioVideoCandidates.length > 0 && (
                  <select
                    data-nodrag
                    aria-label="选择提取音轨的来源视频"
                    className="h-9 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
                    value={audioSource?.id ?? ""}
                    onChange={(e) =>
                      patch({ audioSourceId: e.target.value }, true)
                    }
                  >
                    {audioVideoCandidates.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title || "未命名"}
                        {audioWiredSource?.id === n.id ? "（已连线）" : ""}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  data-nodrag
                  aria-label={node.url ? "重新提取音频" : "提取音频"}
                  className="h-9 flex-1 rounded-md border border-[var(--accent)] px-3 text-sm font-medium text-[var(--accent)] disabled:border-[var(--border)] disabled:text-[var(--dim)] disabled:opacity-60"
                  disabled={busy || audioSourceBusy || !audioSource}
                  title="把所选视频的音轨单独抽出来，放进这个音频节点。纯浏览器解码，不走模型"
                  onClick={() => {
                    if (audioSource) p.onExtractAudioInto(node, audioSource);
                  }}
                >
                  {node.url ? "重新提取" : "提取音频"}
                </button>
              </div>
              {audioVideoCandidates.length === 0 && (
                <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                  画布上还没有带视频的视频节点，按钮先置灰。先生成或上传一段视频，或把视频节点连到这个节点，就能点它提取。
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-[var(--border)] px-2.5 py-2">
              <button
                type="button"
                data-nodrag
                className="h-9 flex-1 rounded-md border border-[var(--border)] px-3 text-sm disabled:opacity-45"
                disabled={busy}
                onClick={() => audioFileRef.current?.click()}
              >
                {node.url ? "换一段音频" : "上传音频"}
              </button>
              <input
                ref={audioFileRef}
                type="file"
                accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/aac,audio/webm"
                className="hidden"
                aria-label="上传音频文件到这个节点"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) p.onUploadAudioFile(node, f);
                  e.target.value = "";
                }}
              />
              {node.url && (
                <a
                  data-nodrag
                  href={node.url}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-9 items-center rounded-md border border-[var(--border)] px-2.5 text-sm"
                  aria-label={`下载${node.title}`}
                >
                  下载
                </a>
              )}
            </div>
            {node.status === "idle" && node.statusNote ? (
              <div className="shrink-0 px-3 pb-2 text-xs text-[var(--dim)]">
                {node.statusNote}
              </div>
            ) : null}
          </>
        )}

        {node.type === "plugin" && pluginMeta && (
          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
            <p className="text-xs leading-relaxed text-[var(--dim)]">
              {pluginMeta.description}
            </p>
            <label
              className="block text-xs text-[var(--dim)]"
              htmlFor={`plugin-target-${node.id}`}
            >
              处理目标
            </label>
            {pluginCandidates.length === 0 ? (
              <p className="text-xs leading-relaxed text-[var(--dim)]">
                {pluginKind === "reverse"
                  ? "画布上还没有带图片的图片节点或带视频的视频节点。先生成或放上一张图 / 一段视频，再回来用这个插件节点。"
                  : "画布上还没有带视频的视频节点。先生成一段视频，或从「素材」把已有视频放上画布，再回来用这个插件节点。"}
              </p>
            ) : (
              <select
                id={`plugin-target-${node.id}`}
                data-nodrag
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
                value={pluginTarget?.id ?? ""}
                onChange={(e) =>
                  patch({ pluginTargetId: e.target.value }, true)
                }
              >
                {pluginCandidates.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title || "未命名"}
                    {pluginWiredTarget?.id === n.id ? "（已连线）" : ""}
                  </option>
                ))}
              </select>
            )}
            <p className="text-[11px] leading-snug text-[var(--dim)]">
              {pluginWiredTarget
                ? `已连线输入：「${pluginWiredTarget.title}」会自动成为处理目标（在上面改选也可以）。`
                : "把视频 / 图片节点从它的右侧圆点连到本节点左侧圆点，它就会成为处理目标；不连线时用上面选的那个。"}
            </p>

            {pluginKind === "frame" && pluginTarget && (
              <>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--dim)]">
                  <label className="flex items-center gap-1">
                    起
                    <input
                      data-nodrag
                      type="number"
                      min={0}
                      step={0.1}
                      aria-label="插件抽帧区间起始秒"
                      className="font-mono-x h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-xs outline-none"
                      value={rangeStart}
                      onChange={(e) =>
                        setRangeStart(Math.max(0, Number(e.target.value) || 0))
                      }
                    />
                    秒
                  </label>
                  <label className="flex items-center gap-1">
                    止
                    <input
                      data-nodrag
                      type="number"
                      min={0}
                      step={0.1}
                      aria-label="插件抽帧区间结束秒"
                      placeholder="片尾"
                      className="font-mono-x h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-xs outline-none"
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(e.target.value)}
                    />
                    秒（留空＝片尾）
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-nodrag
                    className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={pluginTargetBusy}
                    title="取抽帧区间起点那一帧，变成一张图片节点（浏览器本地抽帧）"
                    onClick={() =>
                      p.onExtractFrame(
                        pluginTarget,
                        rangeStart,
                        `首帧 ${rangeStart.toFixed(1)}s`,
                      )
                    }
                  >
                    取首帧
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={pluginTargetBusy}
                    title="取抽帧区间终点那一帧，变成一张图片节点；止秒留空就是视频片尾"
                    onClick={() =>
                      p.onExtractFrame(pluginTarget, rangeEndSec, rangeEndLabel)
                    }
                  >
                    取尾帧
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={pluginTargetBusy}
                    title="按时长自动分格、每格不超过 1 秒，拼成一张抽帧表图片——整个视频的走向一张图看完"
                    onClick={() => p.onExtractFrameSheet(pluginTarget)}
                  >
                    抽帧表
                  </button>
                </div>
              </>
            )}

            {pluginKind === "audio" && pluginTarget && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-nodrag
                  className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                  disabled={pluginTargetBusy}
                  title="把这段视频的音轨单独抽出来，变成一个音频节点。纯浏览器解码，不走模型"
                  onClick={() => p.onExtractAudio(pluginTarget)}
                >
                  提取音频
                </button>
              </div>
            )}

            {pluginKind === "reverse" && pluginTarget && (
              <div className="flex flex-wrap gap-1.5">
                {pluginTarget.type === "image" &&
                  (
                    [
                      ["concise", "简洁中文"],
                      ["full", "完整中文"],
                      ["english", "英文详细"],
                    ] as [ReverseTier, string][]
                  ).map(([tier, label]) => (
                    <button
                      key={tier}
                      type="button"
                      data-nodrag
                      className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                      disabled={pluginTargetBusy}
                      title={`逆推提示词 · ${label}档`}
                      onClick={() => p.onReversePromptTier(pluginTarget, tier)}
                    >
                      {label}
                    </button>
                  ))}
                {pluginTarget.type === "video" && (
                  <button
                    type="button"
                    data-nodrag
                    className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={pluginTargetBusy}
                    title="浏览器按秒抽帧，Muse 逐秒逆推成时间轴——每秒发生了什么、镜头怎么动、光线怎么变，一条一条列出来"
                    onClick={() => p.onReverseTimeline(pluginTarget)}
                  >
                    抽帧表逆推（时间轴）
                  </button>
                )}
                {pluginTarget.type === "image" && (
                  <p className="w-full text-[11px] leading-snug text-[var(--dim)]">
                    目标是视频时，第四档「抽帧表逆推（时间轴）」会替换上面三档——把目标改选成一个视频节点即可。
                  </p>
                )}
              </div>
            )}

            {pluginKind === "music" && pluginTarget && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-nodrag
                  className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                  disabled={pluginTargetBusy}
                  title="选一段音频作为配乐，在浏览器本地合成成一条带配乐的新视频"
                  onClick={() => p.onScoreVideo(pluginTarget)}
                >
                  打开配乐合成
                </button>
              </div>
            )}

            {pluginTarget?.statusNote && (
              <p className="text-xs leading-relaxed text-[var(--dim)]">
                {pluginTarget.status === "busy" || pluginTarget.status === "queued"
                  ? "处理中："
                  : ""}
                {pluginTarget.statusNote}
              </p>
            )}
            <p className="mt-auto text-[11px] leading-snug text-[var(--dim)]">
              结果会落成目标旁边的新节点，和在目标节点上点小按钮一样。
            </p>
          </div>
        )}

        {node.type !== "text" &&
          node.type !== "audio" &&
          node.type !== "plugin" &&
          node.type !== "manual" && (
          <>
            <div className="relative min-h-[48px] flex-1 bg-[#14120d]">
              {node.url && node.mediaKind === "image" && (
                <img
                  src={node.url}
                  alt={node.text || node.title}
                  className="absolute inset-0 h-full w-full object-cover"
                  draggable={false}
                />
              )}
              {node.url && node.mediaKind === "video" && (
                <video
                  data-nodrag
                  src={node.url}
                  controls
                  playsInline
                  className="absolute inset-0 h-full w-full object-contain"
                  onLoadedMetadata={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0) setVideoDuration(d);
                  }}
                />
              )}
              {!node.url && node.status !== "busy" && node.status !== "queued" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center">
                  <span className="text-sm text-[var(--dim)]">
                    {node.type === "image" ? "还没有图片" : "还没有视频"}
                  </span>
                  <span className="text-xs text-[#6f6656]">
                    {node.type === "image"
                      ? "写好提示词点「生成图片」，或点下方「上传图片」"
                      : "视频由 Muse 在后台生成，或点下方「上传视频」"}
                  </span>
                </div>
              )}
              {node.status === "busy" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 px-4 text-center">
                  <div className="wxhb-spinner" />
                  <span className="text-sm text-[var(--text)]">
                    {node.statusNote ??
                      (node.type === "video"
                        ? "Muse 正在处理…"
                        : "Muse 正在生成图片…")}
                  </span>
                  {node.jobId && (
                    <button
                      type="button"
                      data-nodrag
                      className="rounded-md border border-[var(--danger)] bg-[var(--surface)] px-3 py-1 text-sm font-medium text-[var(--danger)]"
                      onClick={() => p.onCancelJob(node)}
                    >
                      取消生成
                    </button>
                  )}
                </div>
              )}
              {node.status === "queued" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 px-4 text-center">
                  <span className="wxhb-busy-dot h-3 w-3 rounded-full bg-[var(--accent)]" />
                  <span className="text-sm text-[var(--text)]">
                    已交给 Muse 生成{node.type === "video" ? "视频" : "图片"}，完成后自动出现
                  </span>
                  <button
                    type="button"
                    data-nodrag
                    className="rounded-md border border-[var(--danger)] bg-[var(--surface)] px-3 py-1 text-sm font-medium text-[var(--danger)]"
                    onClick={() => p.onCancelJob(node)}
                  >
                    取消生成
                  </button>
                </div>
              )}
              {node.status === "error" && (
                <div className="absolute inset-x-0 bottom-0 flex items-start gap-2 bg-[#3a2318]/95 px-3 py-2">
                  <span className="flex-1 text-xs leading-relaxed text-[#f0c9b8]">
                    {node.statusNote ?? "生成失败"}
                  </span>
                  <button
                    type="button"
                    data-nodrag
                    aria-label="关闭错误提示"
                    className="h-7 w-7 shrink-0 rounded-md text-[#f0c9b8] hover:bg-black/20"
                    onClick={() => p.onClearNodeStatus(node.id)}
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>

            <textarea
              data-nodrag
              aria-label={node.type === "image" ? "图片提示词" : "视频提示词"}
              className="h-14 shrink-0 resize-none border-t border-[var(--border)] bg-transparent p-2.5 text-sm leading-snug outline-none placeholder:text-[#6f6656]"
              placeholder={
                node.type === "image"
                  ? "提示词（留空则用相连提示词节点的内容）"
                  : "描述想要的视频画面与镜头运动…"
              }
              value={node.text}
              onFocus={beginEdit}
              onBlur={endEdit}
              onChange={(e) => patch({ text: e.target.value })}
            />

            {node.type === "video" && (
              <div className="shrink-0 border-t border-[var(--border)] px-2.5 py-1.5">
                <div className="flex items-center gap-1.5">
                  <input
                    data-nodrag
                    aria-label="视频台词"
                    className="h-9 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm outline-none placeholder:text-[#6f6656]"
                    placeholder="台词（可空，配音时逐字朗读）"
                    {...FIELDS.startGenerationJob.dialogue}
                    value={node.dialogue}
                    onFocus={beginEdit}
                    onBlur={endEdit}
                    onChange={(e) => patch({ dialogue: e.target.value })}
                  />
                  <label className="sr-only" htmlFor={`vlang-${node.id}`}>
                    配音语言
                  </label>
                  <select
                    id={`vlang-${node.id}`}
                    data-nodrag
                    className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                    value={node.voiceLang}
                    onChange={(e) =>
                      patch({ voiceLang: e.target.value as VoiceLang }, true)
                    }
                  >
                    {(Object.keys(VOICE_LANG_LABELS) as VoiceLang[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {VOICE_LANG_LABELS[k]}
                        </option>
                      ),
                    )}
                  </select>
                  <label className="sr-only" htmlFor={`vmode-${node.id}`}>
                    声音模式
                  </label>
                  <select
                    id={`vmode-${node.id}`}
                    data-nodrag
                    className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                    value={node.voiceMode}
                    onChange={(e) =>
                      patch({ voiceMode: e.target.value as VoiceMode }, true)
                    }
                  >
                    <option value="voice">配音</option>
                    <option value="mute">静音</option>
                    <option value="subtitle">仅字幕</option>
                  </select>
                </div>
                {node.voiceMode === "voice" && (
                  <p className="pt-1.5 text-[11px] leading-snug text-[var(--dim)]">
                    配音由下游视频模型生成，中文发音不稳定：已要求逐字朗读，不可靠时自动改无对白并在节点注明；也可改选「仅字幕」。
                  </p>
                )}
                {node.voiceMode === "subtitle" && (
                  <p className="pt-1.5 text-[11px] leading-snug text-[var(--dim)]">
                    不配音，台词会烧录成画面底部字幕。
                  </p>
                )}
              </div>
            )}

            {node.type === "video" && (
              <div className="shrink-0 border-t border-[var(--border)] px-2.5 py-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="flex h-9 cursor-pointer items-center gap-1.5 text-sm">
                    <input
                      data-nodrag
                      type="checkbox"
                      aria-label="分段生成开关"
                      className="h-4 w-4 accent-[var(--accent)]"
                      checked={node.segmented}
                      disabled={busy}
                      onChange={(e) =>
                        patch(
                          {
                            segmented: e.target.checked,
                            // The extra controls need room; grow the
                            // card once when the mode is switched on.
                            ...(e.target.checked && node.h < 640
                              ? { h: 640 }
                              : {}),
                          },
                          true,
                        )
                      }
                    />
                    分段生成
                  </label>
                  {node.segmented && (
                    <>
                      <label className="sr-only" htmlFor={`segsec-${node.id}`}>
                        每段时长
                      </label>
                      <select
                        id={`segsec-${node.id}`}
                        data-nodrag
                        className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                        value={String(node.segmentSec)}
                        onChange={(e) =>
                          patch(
                            { segmentSec: Number(e.target.value) || 3 },
                            true,
                          )
                        }
                      >
                        {SEGMENT_SEC_OPTIONS.map((s) => (
                          <option key={s} value={String(s)}>
                            每段 {s} 秒
                          </option>
                        ))}
                      </select>
                      <label className="sr-only" htmlFor={`segcnt-${node.id}`}>
                        分段段数
                      </label>
                      <select
                        id={`segcnt-${node.id}`}
                        data-nodrag
                        className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                        value={String(node.segmentCount)}
                        onChange={(e) =>
                          patch(
                            { segmentCount: Number(e.target.value) || 4 },
                            true,
                          )
                        }
                      >
                        {[2, 3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>
                            {n} 段
                          </option>
                        ))}
                      </select>
                      <span className="text-[11px] text-[var(--dim)]">
                        共约{" "}
                        {Number.isInteger(
                          node.segmentSec * node.segmentCount,
                        )
                          ? node.segmentSec * node.segmentCount
                          : (node.segmentSec * node.segmentCount).toFixed(
                              1,
                            )}{" "}
                        秒
                      </span>
                    </>
                  )}
                </div>
                {node.segmented && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                    <label className="flex h-9 cursor-pointer items-center gap-1.5 text-sm">
                      <input
                        data-nodrag
                        type="checkbox"
                        aria-label="打戏模式开关"
                        className="h-4 w-4 accent-[var(--accent)]"
                        checked={node.combatEnabled}
                        disabled={busy}
                        onChange={(e) =>
                          patch(
                            {
                              combatEnabled: e.target.checked,
                              ...(e.target.checked && node.h < 720
                                ? { h: 720 }
                                : {}),
                            },
                            true,
                          )
                        }
                      />
                      打戏
                    </label>
                    {node.combatEnabled && (
                      <>
                        <label className="sr-only" htmlFor={`combat-${node.id}`}>
                          动作强度档
                        </label>
                        <select
                          id={`combat-${node.id}`}
                          data-nodrag
                          className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                          value={node.combatIntensity}
                          onChange={(e) =>
                            patch(
                              {
                                combatIntensity: e.target
                                  .value as CanvasNode["combatIntensity"],
                              },
                              true,
                            )
                          }
                        >
                          <option value="R1">R1 写实克制</option>
                          <option value="R2">R2 强化动作</option>
                          <option value="R3">R3 夸张表现</option>
                        </select>
                        <label className="sr-only" htmlFor={`seam-${node.id}`}>
                          段缝接法
                        </label>
                        <select
                          id={`seam-${node.id}`}
                          data-nodrag
                          className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                          value={node.seamMode}
                          onChange={(e) =>
                            patch(
                              {
                                seamMode: e.target
                                  .value as CanvasNode["seamMode"],
                              },
                              true,
                            )
                          }
                        >
                          <option value="lastframe">缝：末帧定格承接</option>
                          <option value="hardcut">缝：换机位硬切</option>
                          <option value="emptyshot">缝：空镜过渡</option>
                          <option value="trick">缝：技巧型转场</option>
                        </select>
                      </>
                    )}
                  </div>
                )}
                {node.segmented && node.combatEnabled && (
                  <p className="max-h-16 overflow-y-auto pt-1 text-[11px] leading-snug text-[var(--dim)]">
                    打戏开后：拆拍按打戏引擎写——每记重击走 11
                    环动力链（脚→胯→肩→拳/腿）、招式用真实格斗招式名、每拍
                    起-爆-顿-收、命中瞬间定住、受力反馈写实；镜头跟动作走、禁站桩式对打；受击方写明防守与闪避；B
                    段禁静止表演词。每段生成前先跑投喂前机检（单段动作 ≤2
                    个、命中要有定住、相邻段机位或位置有变化、无静止词、编号引用一致），不过的段停住并在节点写明原因，不花额度。段与段按所选接法写首尾。血腥描写会按安全转译改写成合规受力描写；下游安全检查仍是最终裁决，不承诺一定通过。
                  </p>
                )}
                {node.segmented && (
                  <p className="max-h-20 overflow-y-auto pt-1 text-[11px] leading-snug text-[var(--dim)]">
                    打开后点「分段生成」：不再一次生成整条，而是每段先用角色卡直传出一张关键帧，再从关键帧生成{" "}
                    {node.segmentSec} 秒短片；{node.segmentCount}{" "}
                    段按顺序连成一串铺在画布下方（第 1 段 → 第{" "}
                    {node.segmentCount}
                    段），按顺序播就是完整一条。每段关键帧出图后先对着角色卡逐项验脸（脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容、脸部光线、脸部变形、服装颜色），但关键帧的脸只记录、不拦（关键帧图保持原样、从不换脸），只有脸部变形和看不到脸才会拦下重生成关键帧——因为换脸是在视频上换：每段视频出片后先在服务端用 Deep Live Cam 逐帧换脸（把卡上肖像的脸换进每一帧、原音轨拷回，本机 CPU，48 帧约 6 分钟），再抽换脸后视频的首/中/末帧跑同一套验脸，过线才采用，脸偏的段单独重生成（重生后同样先换脸再验）；换脸前后的相似度与验脸结论都记在该段视频节点上。提示词只写一段总的就行：开跑前先按叙事节拍自动拆成{" "}
                    {node.segmentCount}{" "}
                    段（走制片厂节拍时间轴那套拆法），每段只拿自己那一拍的提示词生成——第 1 段只演第 1
                    拍，不会每段都把整个故事演一遍；拆好的节拍会写在源节点备注和每段的标题里，拆分失败会写明原因并回退整段传法。每段视频都带全套：关键帧当首帧＋角色卡的肖像 / 3/4 /
                    侧面脸部参考＋面料参考，脸锁、面部特征、服装颜色、妆容、脸部光线五段指令逐字附加，跟普通视频一个标准。每段时长是写进下游提示词本身的（下游视频工具没有时长参数可设）：提示词会要求本拍按{" "}
                    {node.segmentSec}{" "}
                    秒的节奏、在这几秒内完整演完，而不是先生成一条约 10
                    秒的长片再裁短；下游万一仍出长，服务端裁切只作兜底，段节点备注会如实写明下游实际出了多少秒、并注明裁过的段是长片头部。某一段失败不会停掉整轮：已完成的段保留，失败段在它自己的节点上写明原因，选中它点「生成视频」可单独重跑那一段。台词只放在第
                    1 段。需要角色卡：把角色卡图片连到这个节点，或在提示词里写模板库里已登记的角色名。
                  </p>
                )}
              </div>
            )}

            <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-[var(--border)] px-2.5 py-2">
              {node.type === "image" && (
                <>
                  <label className="sr-only" htmlFor={`aspect-${node.id}`}>
                    画幅
                  </label>
                  <select
                    id={`aspect-${node.id}`}
                    data-nodrag
                    className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                    value={node.aspect}
                    onChange={(e) => patch({ aspect: e.target.value as Aspect }, true)}
                  >
                    <option value="square">方形</option>
                    <option value="landscape">横版</option>
                    <option value="portrait">竖版</option>
                  </select>
                  <button
                    type="button"
                    data-nodrag
                    className="h-9 flex-1 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                    disabled={busy}
                    onClick={() => p.onGenerateImage(node)}
                  >
                    {node.url ? "重新生成" : "生成图片"}
                  </button>
                  {node.url && node.mediaKind === "image" && (
                    <button
                      type="button"
                      data-nodrag
                      className="h-9 rounded-md border border-[var(--border)] px-2.5 text-sm disabled:opacity-45"
                      disabled={busy}
                      title="用上方提示词作为改图要求，基于当前图片重新生成"
                      onClick={() => p.onEditImage(node)}
                    >
                      改图
                    </button>
                  )}
                  <button
                    type="button"
                    data-nodrag
                    className="h-9 rounded-md border border-[var(--border)] px-2.5 text-sm disabled:opacity-45"
                    disabled={busy}
                    title="从本机选一张图片填进这个节点（已有图片会被替换）"
                    onClick={() => imageFileRef.current?.click()}
                  >
                    {node.url ? "替换图片" : "上传图片"}
                  </button>
                  <input
                    ref={imageFileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    aria-label="上传图片文件到这个节点"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) p.onUploadImageFile(node, f);
                      e.target.value = "";
                    }}
                  />
                </>
              )}
              {node.type === "video" && (
                <>
                  <label className="sr-only" htmlFor={`aspect-${node.id}`}>
                    画幅
                  </label>
                  <select
                    id={`aspect-${node.id}`}
                    data-nodrag
                    className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                    value={node.aspect}
                    onChange={(e) => patch({ aspect: e.target.value as Aspect }, true)}
                  >
                    <option value="square">方形</option>
                    <option value="landscape">横版</option>
                    <option value="portrait">竖版</option>
                  </select>
                  <button
                    type="button"
                    data-nodrag
                    className="h-9 flex-1 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                    disabled={busy}
                    onClick={() => p.onGenerateVideo(node)}
                  >
                    {node.segmented
                      ? `分段生成（${node.segmentCount} 段）`
                      : node.url
                        ? "重新生成视频"
                        : "生成视频"}
                  </button>
                  {node.jobId && busy && (
                    <button
                      type="button"
                      data-nodrag
                      className="h-9 shrink-0 rounded-md border border-[var(--danger)] px-3 text-sm font-medium text-[var(--danger)]"
                      title="立即停止这个节点正在跑的生成任务：服务端会作废该任务（含 502 / 安全检查的自动重试，不再继续跑），节点马上回到可重新生成的状态"
                      onClick={() => p.onCancelJob(node)}
                    >
                      取消生成
                    </button>
                  )}
                  <button
                    type="button"
                    data-nodrag
                    className="h-9 rounded-md border border-[var(--border)] px-2.5 text-sm disabled:opacity-45"
                    disabled={busy}
                    title="从本机选一个视频文件填进这个节点（已有视频会被替换）"
                    onClick={() => videoFileRef.current?.click()}
                  >
                    {node.url ? "替换视频" : "上传视频"}
                  </button>
                  <input
                    ref={videoFileRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
                    className="hidden"
                    aria-label="上传视频文件到这个节点"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) p.onUploadVideoFile(node, f);
                      e.target.value = "";
                    }}
                  />
                </>
              )}
              {node.url && (
                <a
                  data-nodrag
                  href={node.url}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-9 items-center rounded-md border border-[var(--border)] px-2.5 text-sm"
                  aria-label={`下载${node.title}`}
                >
                  下载
                </a>
              )}
            </div>
            {node.type === "image" && node.url && node.mediaKind === "image" && (
              <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-[var(--border)] px-2.5 py-1.5">
                <span className="text-[11px] text-[var(--dim)]">工具</span>
                {QUICK_EDITS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={busy}
                    title={q.instruction}
                    onClick={() => p.onQuickEditImage(node, q.instruction)}
                  >
                    {q.label}
                  </button>
                ))}
                <span className="text-[11px] text-[var(--dim)]">逆推提示词</span>
                {(
                  [
                    ["concise", "反推·简洁"],
                    ["full", "反推·完整"],
                    ["english", "反推·英文"],
                  ] as [ReverseTier, string][]
                ).map(([tier, label]) => (
                  <button
                    key={tier}
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={busy}
                    title={
                      tier === "concise"
                        ? "逆推提示词·简洁中文：只写主体、场景、风格等核心元素，一条短提示词"
                        : tier === "english"
                          ? "逆推提示词·英文详细：a detailed English prompt, ready to paste into any image model"
                          : "逆推提示词·完整中文：主体、场景、构图、光线、风格全覆盖的完整提示词"
                    }
                    onClick={() => p.onReversePromptTier(node, tier)}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  data-nodrag
                  className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                  disabled={busy}
                  title={
                    isCharacterCardNode(node)
                      ? "角色卡不能整卡推镜（镜头会扫过格子、标题和文字）：点击后自动裁出这张卡的特写肖像格当画面推镜，绝不推整张卡。想要一场戏的推镜，先用这张卡生成一张场景关键帧，再对那张关键帧点推镜出片"
                      : "把这张静图渲染成推 / 拉 / 移镜头的视频片段：只移动镜头，不重画人物——视频生成被拒或人物漂移时用它兜底出片"
                  }
                  onClick={() => p.onPanImage?.(node)}
                >
                  {isCharacterCardNode(node) ? "推镜（裁肖像格）" : "推镜出片"}
                </button>
              </div>
            )}
            {node.type === "video" && node.url && node.mediaKind === "video" && (
              <div className="shrink-0 border-t border-[var(--border)] px-2.5 py-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[var(--dim)]">抽帧</span>
                  <label className="flex items-center gap-1 text-[11px] text-[var(--dim)]">
                    起
                    <input
                      data-nodrag
                      type="number"
                      min={0}
                      step={0.1}
                      aria-label="抽帧区间起始秒"
                      className="font-mono-x h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-xs outline-none"
                      value={rangeStart}
                      onFocus={beginEdit}
                      onBlur={endEdit}
                      onChange={(e) =>
                        setRangeStart(Math.max(0, Number(e.target.value) || 0))
                      }
                    />
                    秒
                  </label>
                  <label className="flex items-center gap-1 text-[11px] text-[var(--dim)]">
                    止
                    <input
                      data-nodrag
                      type="number"
                      min={0}
                      step={0.1}
                      aria-label="抽帧区间结束秒"
                      placeholder={
                        videoDuration != null
                          ? (videoDuration - 0.05).toFixed(1)
                          : "片尾"
                      }
                      className="font-mono-x h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-xs outline-none placeholder:text-[#6f6656]"
                      value={rangeEnd}
                      onFocus={beginEdit}
                      onBlur={endEdit}
                      onChange={(e) => setRangeEnd(e.target.value)}
                    />
                    秒
                  </label>
                  <button
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={busy}
                    title="取抽帧区间起点那一帧，变成一张图片节点（浏览器本地抽帧）"
                    onClick={() =>
                      p.onExtractFrame(
                        node,
                        rangeStart,
                        `首帧 ${rangeStart.toFixed(1)}s`,
                      )
                    }
                  >
                    取首帧
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={busy}
                    title="取抽帧区间终点那一帧，变成一张图片节点；止秒留空就是视频片尾"
                    onClick={() =>
                      p.onExtractFrame(node, rangeEndSec, rangeEndLabel)
                    }
                  >
                    取尾帧
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                    disabled={busy}
                    title="按时长自动分格、每格不超过 1 秒，拼成一张抽帧表图片——整个视频的走向一张图看完"
                    onClick={() => p.onExtractFrameSheet(node)}
                  >
                    抽帧表
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-[var(--dim)]">媒体插件</span>
                  <button
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--teal)] hover:text-[var(--teal)] disabled:opacity-45"
                    disabled={busy}
                    title="把这段视频的音轨单独抽出来，变成一个音频节点。纯浏览器解码，不走模型"
                    onClick={() => p.onExtractAudio(node)}
                  >
                    提取音频
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--teal)] hover:text-[var(--teal)] disabled:opacity-45"
                    disabled={busy}
                    title="抽帧表逆推：浏览器按秒抽帧，Muse 逐秒逆推成时间轴——每秒发生了什么、镜头怎么动、光线怎么变，一条一条列出来"
                    onClick={() => p.onReverseTimeline(node)}
                  >
                    时间轴逆推
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--teal)] hover:text-[var(--teal)] disabled:opacity-45"
                    disabled={busy}
                    title="给这段视频配上音乐：选一段音频（或上传），在浏览器本地合成成一条带配乐的新视频"
                    onClick={() => p.onScoreVideo(node)}
                  >
                    配乐
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--teal)] hover:text-[var(--teal)] disabled:opacity-45"
                    disabled={busy}
                    title="用 Deep Live Cam（本机 inswapper）在服务端对这段视频逐帧换脸：源脸是项目角色卡的特写肖像格，每帧换最右侧那张脸（主角），原音轨拷回。换脸只对视频做、不对帧图做。纯 CPU，48 帧约 6 分钟——换脸在服务端后台跑，点完显示「正在换脸」，关掉页面也会跑完并把记录写回节点；换完先抽帧验脸，过线才把节点换成换脸版（原视频不动、还在素材库），未过保留原视频并写明结论"
                    onClick={() => p.onFaceSwapVideo?.(node)}
                  >
                    换脸修复
                  </button>
                </div>
              </div>
            )}
            {node.type === "video" && resolvedRef?.ref && (
              <div className="shrink-0 px-3 pb-1 text-xs text-[var(--dim)]">
                {resolvedRef.via.length > 0
                  ? `已连接参考图（经「${resolvedRef.via.map((v) => v.title).join("、")}」中转），将用作视频首帧参考。`
                  : "已连接参考图，将用作视频首帧参考。"}
                {refIsCard
                  ? "这张是多格角色卡：生成时按位置裁出特写肖像（只留脸和头发、去掉手写字和边框）作首帧、全身正面格与服装面料格（只裁面料那一格、高清放大作颜色参考）一并传入（裁原图、不重绘），整张卡不会当首帧。"
                  : ""}
              </div>
            )}
            {node.type === "video" && refIsCard && resolvedRef?.ref && (
              <div className="flex shrink-0 flex-wrap items-center gap-1.5 px-3 pb-1.5">
                <span className="text-xs text-[var(--dim)]">
                  {node.portraitBox
                    ? "肖像格：已手动选定，生成时按这格裁切"
                    : "肖像格：自动定位特写肖像，取不到时会停下让你选"}
                </span>
                <button
                  type="button"
                  data-nodrag
                  className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
                  disabled={busy}
                  onClick={() => p.onPickPortrait(node, resolvedRef.ref!)}
                >
                  {node.portraitBox ? "重选肖像格" : "选肖像格"}
                </button>
                {node.portraitBox && (
                  <button
                    type="button"
                    data-nodrag
                    aria-label="清除已选的肖像格"
                    className="h-8 rounded-full border border-[var(--border)] px-2.5 text-xs text-[var(--dim)] hover:text-[var(--danger)] disabled:opacity-45"
                    disabled={busy}
                    onClick={() => patch({ portraitBox: null }, true)}
                  >
                    清除
                  </button>
                )}
              </div>
            )}
            {node.type === "video" &&
              !resolvedRef?.ref &&
              resolvedRef?.pendingImage && (
                <div className="shrink-0 px-3 pb-1 text-xs text-[#e8a33d]">
                  连线里有图片节点「{resolvedRef.pendingImage.title}
                  」但还没有图片——生成视频前先让它出图，否则会报错。
                </div>
              )}
            {node.status === "idle" && node.statusNote ? (
              <div className="max-h-24 shrink-0 overflow-y-auto px-3 pb-2 text-xs text-[var(--dim)]">
                {node.statusNote}
              </div>
            ) : null}
            {node.type === "video" && node.url && node.mediaKind === "video" && (
              <div className="shrink-0 border-t border-[var(--border)] px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium">抽帧核对报告</span>
                  <button
                    type="button"
                    data-nodrag
                    aria-expanded={reportOpen}
                    className="h-7 rounded-full border border-[var(--border)] px-2.5 text-[11px] text-[var(--dim)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    onClick={() => setReportOpen((v) => !v)}
                  >
                    {reportOpen ? "收起" : node.verifyReport ? "展开报告" : "说明"}
                  </button>
                  <button
                    type="button"
                    data-nodrag
                    className="h-7 rounded-full border border-[var(--border)] px-2.5 text-[11px] hover:border-[var(--teal)] hover:text-[var(--teal)] disabled:opacity-45"
                    disabled={busy}
                    title="浏览器本地抽帧，Muse 逐条核对提示词吃进了哪些、漂了哪些，并沉淀一张案例卡"
                    onClick={() => p.onVerifyVideo?.(node)}
                  >
                    {node.verifyReport ? "重新核对" : "立即核对"}
                  </button>
                </div>
                {reportOpen &&
                  (node.verifyReport ? (
                    <div className="max-h-48 overflow-y-auto pt-1.5 text-xs leading-relaxed whitespace-pre-wrap text-[var(--dim)]">
                      {node.verifyReport}
                    </div>
                  ) : (
                    <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                      还没有核对报告。视频生成完成后会自动抽帧核对：哪些提示词吃进了画面、哪些偏了（漂移项逐条列清）；连了角色卡的视频还会逐帧对卡验脸（脸型、眼睛、眉形、鼻子、嘴唇、下巴、妆容），脸部漂移单列在报告里。报告挂在这个节点上，并自动沉淀一张案例卡进案例库。
                    </p>
                  ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Resize handle */}
      <div
        data-resize-id={node.id}
        data-nodrag
        aria-hidden
        className="absolute -bottom-1.5 -right-1.5 z-10 h-7 w-7 cursor-nwse-resize"
        style={{ touchAction: "none" }}
      >
        <div className="absolute bottom-1.5 right-1.5 h-3 w-3 rounded-sm border-b-2 border-r-2 border-[#6b6252]" />
      </div>
    </div>
  );
}
