// Side panels: Muse assistant chat, asset library, prompt-template library.

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
useInfiniteQuery,
useMutation,
useQuery,
useQueryClient,
} from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { bytesToBase64 } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
BUILDER_DEFAULT_LIMITS,
BUILTIN_SKILLS,
CREW_ROLES,
GALLERY_TABS,
MANUAL_KIND_LABELS,
PLUGIN_KINDS,
PLUGIN_META,
PROMPT_BUILDER_VARIANTS,
PROMPT_CATEGORIES,
PROMPT_LIBRARY,
REVERSE_TIER_LABELS,
SHORT_DRAMA_STYLES,
TECHNIQUE_CASES,
TECHNIQUE_DIMS,
COMBAT_INTENSITY_LABELS,
SEAM_LABELS,
assetIdFor,
emptyManual,
manualTotalDuration,
parseGraph,
parseManual,
type Aspect,
type CanvasNode,
type CrewRole,
type EpisodeManual,
type GalleryKey,
type InteractiveStory,
type ManualAssetKind,
type ManualShot,
type NodeType,
type PluginKind,
type ReverseTier,
type ShortFilmPlan,
type Storyboard,
type TechniqueDim,
type WorkflowPlan,
} from "./model";
import { mixVideoWithMusic } from "./media-tools";
import { uploadBlobAsAsset as uploadBlobChunked } from "./upload";

const FIELDS = actionFields<typeof Actions>();

type Asset = ApiResponse<typeof api, "listAssets">["assets"][number];

function errText(e: unknown): string {
  return e instanceof Error ? e.message : "操作失败，请重试";
}

export function PanelShell(props: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="absolute inset-y-0 right-0 z-40 flex w-[min(94vw,400px)] flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl">
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 pt-safe">
        <h2 className="text-base font-semibold">{props.title}</h2>
        <button
          type="button"
          aria-label="关闭面板"
          className="h-9 w-9 rounded-md text-lg text-[var(--dim)] hover:bg-[var(--surface-alt)]"
          onClick={props.onClose}
        >
          ✕
        </button>
      </div>
      {props.children}
    </div>
  );
}

/* ---------------- Assistant ---------------- */

export interface AssistantSuggestion {
  prompt: string;
  kind: "image" | "video";
}

export function AssistantPanel(props: {
  projectId: string;
  getContextSummary: () => string;
  getSelectedImageBase64: () => Promise<string | null>;
  getSelectedImageBlobKey: () => string | null;
  onInsertPromptNode: (prompt: string) => void;
  onGenerateFromSuggestion: (s: AssistantSuggestion) => void;
  onLayoutWorkflow: (
    plan: WorkflowPlan,
    generateImages: boolean,
    onProgress?: (done: number, total: number) => void,
  ) => Promise<void>;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<AssistantSuggestion | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  /* Director mode (DramaClaw 夏导演): brief → planned workflow → canvas. */
  const [directorOpen, setDirectorOpen] = useState(false);
  const [brief, setBrief] = useState("");
  const [plan, setPlan] = useState<WorkflowPlan | null>(null);
  const [planFailure, setPlanFailure] = useState<string | null>(null);
  const [layingOut, setLayingOut] = useState(false);
  const [layoutProgress, setLayoutProgress] = useState<string | null>(null);

  const planWorkflow = useMutation({
    mutationFn: (text: string) =>
      api.planWorkflow({
        projectId: props.projectId,
        brief: text,
        contextSummary: props.getContextSummary(),
      }),
    onSuccess: (data) => {
      setPlanFailure(null);
      setPlan(data.plan);
      queryClient.invalidateQueries({ queryKey: ["chat", props.projectId] });
    },
    onError: (e) => setPlanFailure(errText(e)),
  });

  const submitBrief = () => {
    const text = brief.trim();
    if (!text) {
      setPlanFailure("先写一句简报，比如：做一支 30 秒的国风香水广告");
      return;
    }
    setPlan(null);
    planWorkflow.mutate(text);
  };

  const layoutPlan = async (generateImages: boolean) => {
    if (!plan) return;
    setLayingOut(true);
    setLayoutProgress(null);
    try {
      await props.onLayoutWorkflow(plan, generateImages, (done, total) =>
        setLayoutProgress(`图片并行生成中，已完成 ${done}/${total}…`),
      );
      setPlan(null);
      setBrief("");
    } finally {
      setLayingOut(false);
      setLayoutProgress(null);
    }
  };

  const messages = useQuery({
    queryKey: ["chat", props.projectId],
    queryFn: () => api.listChatMessages({ projectId: props.projectId, limit: 100 }),
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.data, suggestion]);

  const send = useMutation({
    mutationFn: async (text: string) => {
      // Prefer the selected node's stored blobKey (the server reads the
      // bytes itself); only nodes without one fall back to base64.
      const blobKey = props.getSelectedImageBlobKey();
      if (blobKey) {
        return api.assistantChat({
          projectId: props.projectId,
          message: text,
          contextSummary: props.getContextSummary(),
          selectedImageBlobKey: blobKey,
        });
      }
      const image = await props.getSelectedImageBase64().catch(() => null);
      return api.assistantChat({
        projectId: props.projectId,
        message: text,
        contextSummary: props.getContextSummary(),
        selectedImageJpegBase64: image ?? undefined,
      });
    },
    onSuccess: (data) => {
      setFailure(null);
      if (data.suggestedPrompt && data.suggestedKind) {
        setSuggestion({ prompt: data.suggestedPrompt, kind: data.suggestedKind });
      } else {
        setSuggestion(null);
      }
      queryClient.invalidateQueries({ queryKey: ["chat", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const clear = useMutation({
    mutationFn: () => api.clearChat({ projectId: props.projectId }),
    onSuccess: () => {
      setSuggestion(null);
      queryClient.invalidateQueries({ queryKey: ["chat", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const submit = () => {
    const text = draft.trim();
    if (!text) {
      setFailure("先写点内容再发送");
      return;
    }
    setDraft("");
    send.mutate(text);
  };

  return (
    <PanelShell title="画布助手 · Muse" onClose={props.onClose}>
      <div className="border-b border-[var(--border)] px-4 py-3">
        <button
          type="button"
          className="flex w-full items-center justify-between text-left"
          aria-expanded={directorOpen}
          onClick={() => setDirectorOpen(!directorOpen)}
        >
          <span className="text-sm font-semibold">
            导演模式 <span className="font-normal text-[var(--dim)]">· 一句话简报 → 整套工作流</span>
          </span>
          <span className="text-[var(--dim)]">{directorOpen ? "收起" : "展开"}</span>
        </button>
        {directorOpen && (
          <div className="pt-2.5">
            <label className="sr-only" htmlFor="director-brief">
              创作简报
            </label>
            <textarea
              id="director-brief"
              className="max-h-28 min-h-16 w-full resize-none rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm outline-none placeholder:text-[#6f6656]"
              placeholder="例如：做一支 30 秒的国风香水广告，要有产品特写和模特手持镜头"
              value={brief}
              {...FIELDS.planWorkflow.brief}
              rows={3}
              onChange={(e) => setBrief(e.target.value)}
            />
            {planFailure && (
              <p className="pt-1.5 text-sm text-[var(--danger)]">{planFailure}</p>
            )}
            <button
              type="button"
              className="mt-2 h-10 w-full rounded-md bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
              disabled={planWorkflow.isPending || layingOut}
              onClick={submitBrief}
            >
              {planWorkflow.isPending ? "导演正在规划…" : "规划工作流"}
            </button>
            {plan && (
              <div className="mt-3 rounded-[var(--radius)] border border-[var(--accent)] bg-[#241d10] p-3">
                <p className="text-sm font-semibold">{plan.title}</p>
                <p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">{plan.summary}</p>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {plan.nodes.map((n) => (
                    <span
                      key={n.key}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
                    >
                      {n.type === "text" ? "文本" : n.type === "image" ? "图片" : "视频"} · {n.title}
                      {n.identityRef?.refBlobKey ? (
                        <span className="text-[var(--teal)]"> · 模板图</span>
                      ) : null}
                    </span>
                  ))}
                </div>
                {layoutProgress && (
                  <p className="pt-2 text-sm text-[var(--accent)]" role="status">
                    {layoutProgress}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-3">
                  <button
                    type="button"
                    className="h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                    disabled={layingOut}
                    onClick={() => void layoutPlan(false)}
                  >
                    铺到画布
                  </button>
                  <button
                    type="button"
                    className="h-9 rounded-md border border-[var(--accent)] px-3 text-sm text-[var(--accent)] disabled:opacity-45"
                    disabled={layingOut}
                    onClick={() => void layoutPlan(true)}
                  >
                    {layingOut ? "执行中…" : "铺到画布并生成图片"}
                  </button>
                  <button
                    type="button"
                    className="h-9 rounded-md border border-[var(--border)] px-3 text-sm text-[var(--dim)] disabled:opacity-45"
                    disabled={layingOut}
                    onClick={() => setPlan(null)}
                  >
                    丢弃方案
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {messages.isPending && <p className="text-sm text-[var(--dim)]">加载对话中…</p>}
        {messages.data && messages.data.messages.length === 0 && (
          <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3 text-sm leading-relaxed text-[var(--dim)]">
            我就是这个画布的底层 AI。可以问我画面怎么改、让我帮你写生图 /
            生视频提示词，或者选中画布上的节点后让我结合它来聊。让我写提示词时，我会给出一键生成入口。
          </div>
        )}
        <div className="flex flex-col gap-3">
          {messages.data?.messages.map((m) => (
            <div
              key={m.id}
              className={
                m.role === "user"
                  ? "max-w-[88%] self-end rounded-[var(--radius)] bg-[#3d2f16] px-3 py-2"
                  : "max-w-[92%] self-start rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2"
              }
            >
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</p>
            </div>
          ))}
          {send.isPending && (
            <p className="self-start text-sm text-[var(--dim)]">
              <span className="wxhb-busy-dot mr-2 inline-block h-2 w-2 rounded-full bg-[var(--accent)]" />
              Muse 正在思考…
            </p>
          )}
        </div>

        {suggestion && (
          <div className="mt-3 rounded-[var(--radius)] border border-[var(--accent)] bg-[#241d10] p-3">
            <p className="font-mono-x text-xs uppercase tracking-wide text-[var(--accent)]">
              建议提示词 · {suggestion.kind === "image" ? "图片" : "视频"}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed">{suggestion.prompt}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                className="h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
                onClick={() => props.onGenerateFromSuggestion(suggestion)}
              >
                直接生成{suggestion.kind === "image" ? "图片" : "视频"}节点
              </button>
              <button
                type="button"
                className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                onClick={() => props.onInsertPromptNode(suggestion.prompt)}
              >
                插入为提示词节点
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-[var(--border)] p-3 pb-safe">
        {failure && (
          <p className="pb-2 text-sm text-[var(--danger)]">{failure}</p>
        )}
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="assistant-input">
            给助手发消息
          </label>
          <textarea
            id="assistant-input"
            className="max-h-28 min-h-11 flex-1 resize-none rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm outline-none placeholder:text-[#6f6656]"
            placeholder="问 Muse：帮我把这张图改成夜景…"
            value={draft}
            {...FIELDS.assistantChat.message}
            rows={2}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
          />
          <button
            type="button"
            className="h-11 shrink-0 rounded-[var(--radius)] bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
            disabled={send.isPending}
            onClick={submit}
          >
            发送
          </button>
        </div>
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-[var(--dim)]">Ctrl/⌘ + Enter 发送</span>
          <button
            type="button"
            className="h-8 rounded-md px-2 text-xs text-[var(--dim)] hover:bg-[var(--surface-alt)]"
            onClick={() => clear.mutate()}
          >
            清空对话
          </button>
        </div>
      </div>
    </PanelShell>
  );
}

/* ---------------- Assets ---------------- */

export function AssetsPanel(props: {
  projectId: string;
  onAddToCanvas: (asset: Asset) => void;
  onUploadToCanvas: (asset: Asset) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<
    "all" | "image" | "video" | "upload" | "audio"
  >("all");
  const [failure, setFailure] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const assets = useQuery({
    queryKey: ["assets", props.projectId],
    queryFn: () => api.listAssets({ projectId: props.projectId, limit: 100 }),
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const mimeType = file.type || "application/octet-stream";
      const kind = mimeType.startsWith("video/")
        ? "video"
        : mimeType.startsWith("audio/")
          ? "audio"
          : "image";
      const data = await uploadBlobChunked(
        file,
        props.projectId,
        kind,
        file.name,
      );
      return { data, kind };
    },
    onSuccess: ({ data, kind }) => {
      setFailure(null);
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] });
      props.onUploadToCanvas({
        id: data.assetId,
        projectId: props.projectId,
        kind: kind === "audio" ? "audio" : "upload",
        blobKey: data.blobKey,
        url: data.url,
        prompt: "",
        createdAt: new Date().toISOString(),
      });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteAsset({ id }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] }),
    onError: (e) => setFailure(errText(e)),
  });

  const shown =
    assets.data?.assets.filter((a) => filter === "all" || a.kind === filter) ??
    [];

  return (
    <PanelShell title="素材库" onClose={props.onClose}>
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-2.5">
        {(
          [
            ["all", "全部"],
            ["image", "图片"],
            ["video", "视频"],
            ["audio", "音频"],
            ["upload", "上传"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`h-9 rounded-full px-3 text-sm ${filter === key ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className="ml-auto h-9 rounded-md border border-[var(--accent)] px-3 text-sm text-[var(--accent)]"
          onClick={() => fileRef.current?.click()}
        >
          上传素材
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/aac,audio/webm"
          className="hidden"
          aria-label="上传图片、视频或音频文件"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload.mutate(f);
            e.target.value = "";
          }}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {failure && <p className="pb-2 text-sm text-[var(--danger)]">{failure}</p>}
        {upload.isPending && (
          <p className="pb-2 text-sm text-[var(--dim)]">正在上传…</p>
        )}
        {assets.isPending && <p className="text-sm text-[var(--dim)]">加载素材中…</p>}
        {assets.data && shown.length === 0 && (
          <p className="px-1 py-6 text-center text-sm leading-relaxed text-[var(--dim)]">
            还没有素材。在画布上生成图片 / 视频，或点「上传素材」，它们都会沉淀到这里。
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          {shown.map((a) => (
            <div
              key={a.id}
              className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)]"
            >
              <div className="relative aspect-square bg-[#14120d]">
                {a.kind === "video" ? (
                  <video
                    src={a.url}
                    className="absolute inset-0 h-full w-full object-cover"
                    muted
                    playsInline
                    preload="metadata"
                  />
                ) : a.kind === "audio" ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-2">
                    <span className="text-2xl text-[var(--dim)]">♪</span>
                    <audio
                      src={a.url}
                      controls
                      className="w-full"
                      aria-label={`播放音频素材${a.prompt || ""}`}
                    />
                  </div>
                ) : (
                  <img
                    src={a.url}
                    alt={a.prompt || "素材"}
                    className="absolute inset-0 h-full w-full object-cover"
                    loading="lazy"
                  />
                )}
                {a.kind === "video" && (
                  <span className="font-mono-x absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                    VIDEO
                  </span>
                )}
                {a.kind === "audio" && (
                  <span className="font-mono-x absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                    AUDIO
                  </span>
                )}
              </div>
              <p className="line-clamp-2 min-h-8 px-2 pt-1.5 text-xs leading-snug text-[var(--dim)]">
                {a.prompt || "（无提示词）"}
              </p>
              <div className="flex gap-1.5 p-2">
                <button
                  type="button"
                  className="h-8 flex-1 rounded-md bg-[var(--accent)] text-xs font-semibold text-[var(--accent-ink)]"
                  onClick={() => props.onAddToCanvas(a)}
                >
                  放到画布
                </button>
                <a
                  href={a.url}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-8 items-center rounded-md border border-[var(--border)] px-2 text-xs"
                  aria-label="下载素材"
                >
                  下载
                </a>
                <button
                  type="button"
                  className="h-8 rounded-md border border-[var(--border)] px-2 text-xs text-[var(--dim)] hover:text-[var(--danger)]"
                  aria-label="删除素材"
                  onClick={() => remove.mutate(a.id)}
                >
                  删除
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </PanelShell>
  );
}

/* ---------------- Prompt library ---------------- */

export function LibraryPanel(props: {
  onInsert: (prompt: string, target: "image" | "video") => void;
  onApplyPlan: (plan: WorkflowPlan) => void;
  onApplyGraphJson: (graphJson: string, name: string) => void;
  getGraphJson: () => string;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"templates" | "skills">("templates");
  const [category, setCategory] = useState<string>("全部");
  const [query, setQuery] = useState("");
  const shown = PROMPT_LIBRARY.filter(
    (t) =>
      (category === "全部" || t.category === category) &&
      (query.trim() === "" ||
        t.title.includes(query.trim()) ||
        t.prompt.includes(query.trim())),
  );
  return (
    <PanelShell title="提示词库 · Skills" onClose={props.onClose}>
      <div className="flex gap-2 border-b border-[var(--border)] px-4 py-2.5">
        <button
          type="button"
          className={`h-9 rounded-full px-3.5 text-sm ${tab === "templates" ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
          onClick={() => setTab("templates")}
        >
          提示词模板
        </button>
        <button
          type="button"
          className={`h-9 rounded-full px-3.5 text-sm ${tab === "skills" ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
          onClick={() => setTab("skills")}
        >
          工作流 Skills
        </button>
      </div>
      {tab === "skills" ? (
        <SkillsTab
          onApplyPlan={props.onApplyPlan}
          onApplyGraphJson={props.onApplyGraphJson}
          getGraphJson={props.getGraphJson}
        />
      ) : (
        <>
      <div className="border-b border-[var(--border)] px-4 py-3">
        <label className="sr-only" htmlFor="library-search">
          搜索模板
        </label>
        <input
          id="library-search"
          className="h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
          placeholder="搜索模板…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex flex-wrap gap-1.5 pt-2.5">
          {PROMPT_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`h-8 rounded-full px-2.5 text-xs ${category === c ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {shown.length === 0 && (
          <p className="py-6 text-center text-sm text-[var(--dim)]">没有匹配的模板</p>
        )}
        <div className="flex flex-col gap-2.5">
          {shown.map((t) => (
            <div
              key={t.title}
              className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{t.title}</span>
                <span className="font-mono-x shrink-0 text-[11px] text-[var(--dim)]">
                  {t.category} · {t.target === "video" ? "视频" : "图片"}
                </span>
              </div>
              <p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">{t.prompt}</p>
              <button
                type="button"
                className="mt-2 h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
                onClick={() => props.onInsert(t.prompt, t.target)}
              >
                放入画布
              </button>
            </div>
          ))}
        </div>
      </div>
        </>
      )}
    </PanelShell>
  );
}

/* ---------------- Workflow Skills (DramaClaw Skills / Recipes) ---------------- */

function SkillsTab(props: {
  onApplyPlan: (plan: WorkflowPlan) => void;
  onApplyGraphJson: (graphJson: string, name: string) => void;
  getGraphJson: () => string;
}) {
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<string | null>(null);
  const [skillName, setSkillName] = useState("");
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const skills = useQuery({
    queryKey: ["skills"],
    queryFn: () => api.listSkills({}),
  });

  const save = useMutation({
    mutationFn: (name: string) =>
      api.saveSkill({ name, graphJson: props.getGraphJson() }),
    onSuccess: () => {
      setFailure(null);
      setSavedNote("已存入「我的 Skills」，在任何画布都能一键铺开");
      setSkillName("");
      queryClient.invalidateQueries({ queryKey: ["skills"] });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteSkill({ id }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["skills"] }),
    onError: (e) => setFailure(errText(e)),
  });

  const submitSave = () => {
    const name = skillName.trim();
    if (!name) {
      setFailure("先给这个 Skill 起个名字");
      return;
    }
    save.mutate(name);
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      {failure && <p className="pb-2 text-sm text-[var(--danger)]">{failure}</p>}
      <p className="px-1 pb-2 text-sm leading-relaxed text-[var(--dim)]">
        Skill 是可以整套复用的工作流：内置配方一键铺到画布，你也可以把当前画布摆好的节点链存成自己的 Skill。
      </p>
      <p className="font-mono-x px-1 pb-1.5 text-xs uppercase tracking-wide text-[var(--dim)]">
        内置配方
      </p>
      <div className="flex flex-col gap-2.5">
        {BUILTIN_SKILLS.map((s) => (
          <div
            key={s.title}
            className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
          >
            <p className="text-sm font-medium">{s.title}</p>
            <p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">{s.description}</p>
            <p className="font-mono-x pt-1.5 text-[11px] text-[var(--dim)]">
              {s.nodes.length} 个节点 · {s.edges.length} 条连线
            </p>
            <button
              type="button"
              className="mt-2 h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
              onClick={() => props.onApplyPlan(s)}
            >
              铺到画布
            </button>
          </div>
        ))}
      </div>

      <p className="font-mono-x px-1 pb-1.5 pt-4 text-xs uppercase tracking-wide text-[var(--dim)]">
        我的 Skills
      </p>
      {skills.isPending && <p className="px-1 text-sm text-[var(--dim)]">加载中…</p>}
      {skills.data && skills.data.skills.length === 0 && (
        <p className="px-1 text-sm leading-relaxed text-[var(--dim)]">
          还没有存过 Skill。在画布上摆好一条节点链，回到这里命名保存。
        </p>
      )}
      <div className="flex flex-col gap-2.5">
        {skills.data?.skills.map((s) => {
          let count = 0;
          try {
            count = parseGraph(s.graphJson).nodes.length;
          } catch {
            count = 0;
          }
          return (
            <div
              key={s.id}
              className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{s.name}</span>
                <span className="font-mono-x shrink-0 text-[11px] text-[var(--dim)]">
                  {count} 个节点
                </span>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  className="h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
                  onClick={() => props.onApplyGraphJson(s.graphJson, s.name)}
                >
                  铺到画布
                </button>
                <button
                  type="button"
                  className="h-9 rounded-md border border-[var(--border)] px-3 text-sm text-[var(--dim)] hover:text-[var(--danger)]"
                  onClick={() => remove.mutate(s.id)}
                >
                  删除
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 rounded-[var(--radius)] border border-[var(--border)] p-3">
        <label className="text-sm font-medium" htmlFor="skill-name">
          把当前画布存为 Skill
        </label>
        <div className="flex gap-2 pt-2">
          <input
            id="skill-name"
            className="h-10 min-w-0 flex-1 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
            placeholder="Skill 名称，如：我的广告链"
            value={skillName}
            {...FIELDS.saveSkill.name}
            onChange={(e) => setSkillName(e.target.value)}
          />
          <button
            type="button"
            className="h-10 shrink-0 rounded-md bg-[var(--accent)] px-3.5 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
            disabled={save.isPending}
            onClick={submitSave}
          >
            {save.isPending ? "保存中…" : "保存"}
          </button>
        </div>
        {savedNote && (
          <p className="pt-2 text-sm text-[var(--teal)]" role="status">
            {savedNote}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------------- Reference gallery (ai-costume-gallery-zh) ---------------- */

type GalleryItem = ApiResponse<typeof api, "listGallery">["items"][number];

export function GalleryPanel(props: {
  projectId: string;
  onAddToCanvas: (asset: Asset) => void;
  onInsertPrompt: (prompt: string) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<GalleryKey>("costume");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [derivingId, setDerivingId] = useState<string | null>(null);
  const [deriveNote, setDeriveNote] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => window.clearTimeout(t);
  }, [query]);

  const list = useInfiniteQuery({
    queryKey: ["gallery", tab, category, debouncedQuery],
    queryFn: ({ pageParam }) =>
      api.listGallery({
        gallery: tab,
        category,
        query: debouncedQuery,
        offset: pageParam,
        limit: 30,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((n, p) => n + p.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
  });

  const firstPage = list.data?.pages[0];
  const items: GalleryItem[] =
    list.data?.pages.flatMap((p) => p.items) ?? [];
  const total = firstPage?.total ?? 0;
  const categories = firstPage?.categories ?? [];
  const galleries = firstPage?.galleries ?? [];
  const syncedAt = firstPage?.syncedAt ?? null;
  const libraryEmpty =
    !!firstPage && galleries.length > 0 && galleries.every((g) => g.count === 0);
  const tabCount = (key: string) =>
    galleries.find((g) => g.key === key)?.count ?? 0;

  const sync = useMutation({
    mutationFn: () => api.refreshGallery({}),
    onSuccess: () => {
      setFailure(null);
      queryClient.invalidateQueries({ queryKey: ["gallery"] });
    },
    onError: (e) => setFailure(errText(e)),
  });

  // 男性脸型 import continuation: the 784 portraits land in batches
  // (a watcher normally drives them); this button resumes the import
  // by hand if the group is ever short of 784.
  const importMaleFace = useMutation({
    mutationFn: () => api.importMaleFaceLibrary({}),
    onSuccess: () => {
      setFailure(null);
      queryClient.invalidateQueries({ queryKey: ["gallery"] });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const importItem = useMutation({
    mutationFn: (itemId: string) =>
      api.importGalleryImage({ projectId: props.projectId, itemId }),
    onMutate: (itemId) => setImportingId(itemId),
    onSuccess: (data) => {
      setFailure(null);
      props.onAddToCanvas({
        id: data.assetId,
        projectId: props.projectId,
        kind: "image",
        blobKey: data.blobKey,
        url: data.url,
        prompt: data.prompt,
        createdAt: new Date().toISOString(),
      });
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
    onSettled: () => setImportingId(null),
  });

  // Derive male face shapes from one portrait-library item: the
  // server generates both directions （亚洲男性 / 欧美男性） into the
  // separate 男性脸型 library; on success jump straight to it.
  // force re-derives (replacing the old images) — used by the
  // 「按新发型重新衍生」 button on already-derived cards after the
  // hairstyle / eye rules were corrected.
  const derive = useMutation({
    mutationFn: (v: { itemId: string; force?: boolean }) =>
      api.deriveMalePortrait({
        sourceItemId: v.itemId,
        force: v.force ?? false,
      }),
    onMutate: (v) => setDerivingId(v.itemId),
    onSuccess: (data) => {
      setFailure(null);
      setDeriveNote(data.note);
      setTab("portrait-male");
      setCategory("");
      queryClient.invalidateQueries({ queryKey: ["gallery"] });
    },
    onError: (e) => setFailure(errText(e)),
    onSettled: () => setDerivingId(null),
  });

  // Original-image localize job (v68 PNG; v69 adds the anime
  // library's JPGs): poll while it runs; when it settles, refresh
  // the list so cards pick up their local copies.
  const localJob = useQuery({
    queryKey: ["galleryLocalJob"],
    queryFn: () => api.getGalleryDownloadJob({}),
    refetchInterval: (q) =>
      q.state.data?.job?.status === "running" ? 3000 : false,
  });
  const dlJob = localJob.data?.job ?? null;
  const handledJobRef = useRef<string>("");
  useEffect(() => {
    if (!dlJob || dlJob.status === "running") return;
    const key = `${dlJob.jobId}:${dlJob.status}`;
    if (handledJobRef.current === key) return;
    handledJobRef.current = key;
    queryClient.invalidateQueries({ queryKey: ["gallery"] });
  }, [dlJob, queryClient]);
  const startLocalize = useMutation({
    mutationFn: () => api.startGalleryLocalize({}),
    onSuccess: () => {
      setFailure(null);
      queryClient.invalidateQueries({ queryKey: ["galleryLocalJob"] });
    },
    onError: (e) => setFailure(errText(e)),
  });
  const localCount = firstPage?.localCount ?? localJob.data?.localCount ?? 0;
  const originalTotal = firstPage?.originalTotal ?? localJob.data?.originalTotal ?? 0;
  const allLocal = originalTotal > 0 && localCount >= originalTotal;
  const dlRunning = dlJob?.status === "running";
  const dlPercent =
    dlJob && dlJob.total > 0
      ? Math.min(100, Math.round((dlJob.downloaded / dlJob.total) * 100))
      : 0;

  return (
    <PanelShell title="参考图库" onClose={props.onClose}>
      <div className="border-b border-[var(--border)] px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          {GALLERY_TABS.filter(
            // 男性脸型（衍生）组被删空后不再出现；重新衍生出图后
            // count > 0，它会自己回来。其他图库标签照常显示。
            (t) => t.key !== "portrait-male" || tabCount(t.key) > 0,
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              className={`h-8 rounded-full px-2.5 text-xs ${tab === t.key ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border)]"}`}
              onClick={() => {
                setTab(t.key);
                setCategory("");
              }}
            >
              {t.label}
              {tabCount(t.key) > 0 ? ` ${tabCount(t.key)}` : ""}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="gallery-search">
          搜索图库（中文关键词或编号）
        </label>
        <input
          id="gallery-search"
          className="mt-2.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
          placeholder="搜关键词或编号，如：针织、碎花、站姿、SPR-0001…"
          value={query}
          {...FIELDS.listGallery.query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2.5">
            <button
              type="button"
              className={`h-8 rounded-full px-2.5 text-xs ${category === "" ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
              onClick={() => setCategory("")}
            >
              全部分类
            </button>
            {categories.map((c) => (
              <button
                key={c.name}
                type="button"
                className={`h-8 rounded-full px-2.5 text-xs ${category === c.name ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
                onClick={() => setCategory(c.name)}
              >
                {c.name} {c.count}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between pt-2.5 text-xs text-[var(--dim)]">
          <span role="status">
            {syncedAt
              ? `共 ${total} 条 · 索引同步于 ${new Date(syncedAt).toLocaleDateString("zh-CN")}`
              : "图库尚未同步"}
          </span>
          <button
            type="button"
            className="h-8 shrink-0 rounded-md px-2 text-xs text-[var(--accent)] hover:bg-[var(--surface-alt)] disabled:opacity-45"
            disabled={sync.isPending}
            onClick={() => sync.mutate()}
          >
            {sync.isPending ? "同步中…" : "同步最新索引"}
          </button>
        </div>
        <div className="pt-2">
          {dlRunning && dlJob ? (
            <div>
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-alt)]"
                role="progressbar"
                aria-valuenow={dlPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="原图下载到本地的进度"
              >
                <div
                  className="h-full rounded-full bg-[var(--accent)]"
                  style={{ width: `${dlPercent}%` }}
                />
              </div>
              <p className="pt-1.5 text-xs text-[var(--dim)]" role="status">
                正在把原图存到画布空间：{dlJob.downloaded} / {dlJob.total}
                {dlJob.failed > 0 ? ` · 失败 ${dlJob.failed}（可续传重试）` : ""}
                。下载在后台顺序进行，有看守任务持续把原图存入画布空间，面板关掉也会继续；重新打开可看最新进度。
              </p>
            </div>
          ) : allLocal ? (
            <p className="text-xs text-[var(--dim)]" role="status">
              本地原图：{localCount} / {originalTotal} 张原图已全部存到画布空间，放到画布直接读本地，不再等源站。
            </p>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[var(--dim)]">
                本地原图：已存 {localCount} / {originalTotal} 张原图
              </span>
              <button
                type="button"
                className="h-8 shrink-0 rounded-md px-2 text-xs text-[var(--accent)] hover:bg-[var(--surface-alt)] disabled:opacity-45"
                disabled={startLocalize.isPending || originalTotal === 0}
                onClick={() => startLocalize.mutate()}
              >
                {startLocalize.isPending
                  ? "启动中…"
                  : localCount > 0
                    ? "继续下载到本地"
                    : "全部原图存到本地"}
              </button>
            </div>
          )}
          {!dlRunning && dlJob?.status === "error" && dlJob.error && (
            <p className="pt-1 text-xs text-[var(--danger)]">{dlJob.error}</p>
          )}
        </div>
        {tab === "portrait-male" && (
          <p className="pt-2 text-xs leading-relaxed text-[var(--dim)]">
            这里是由脸型库衍生出的男性脸型，按「亚洲男性 / 欧美男性」两个方向分类存放。发型不沿用原图：亚洲版是韩式两段式纹理短碎盖＋低渐变、眼睛大而睁开不眯眼，欧美版是侧分纹理 quiff＋中渐变。在「脸型」标签页里，点任意一张卡片上的「衍生男性版」就会按这两个方向各生成一版存到这里；对已衍生的图不满意，点卡片上的「按新发型重新衍生」会替换旧图重新生成两版。
          </p>
        )}
        {tab === "male-face" && (
          <div className="flex items-center justify-between gap-2 pt-2">
            <p className="text-xs leading-relaxed text-[var(--dim)]">
              这里是发型库的 784
              张男士正面肖像，按发型分类存放，图片都已存到画布空间，可直接放到画布当生成参考图。
              {tabCount("male-face") < 784
                ? `目前已存 ${tabCount("male-face")} / 784 张，导入在后台分批进行。`
                : ""}
            </p>
            {tabCount("male-face") < 784 && (
              <button
                type="button"
                className="h-8 shrink-0 rounded-md px-2 text-xs text-[var(--accent)] hover:bg-[var(--surface-alt)] disabled:opacity-45"
                disabled={importMaleFace.isPending}
                onClick={() => importMaleFace.mutate()}
              >
                {importMaleFace.isPending ? "导入中…" : "继续导入"}
              </button>
            )}
          </div>
        )}
        {tab === "portrait-male" && deriveNote && (
          <p className="pt-1.5 text-xs leading-relaxed text-[var(--teal)]" role="status">
            {deriveNote}
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {failure && <p className="pb-2 text-sm text-[var(--danger)]">{failure}</p>}
        {list.isPending && (
          <p className="text-sm text-[var(--dim)]">加载图库中…</p>
        )}
        {list.isError && (
          <p className="py-4 text-center text-sm text-[var(--danger)]">
            图库加载失败，关掉面板重新打开再试一次。
          </p>
        )}
        {libraryEmpty && (
          <div className="px-1 py-6 text-center">
            <p className="text-sm leading-relaxed text-[var(--dim)]">
              本地图库还是空的。点下方按钮，从开源项目 ai-costume-gallery-zh
              同步六个图库的中文索引（服装、脸型、姿势、深度、二次元，共八千多条）。
            </p>
            <button
              type="button"
              className="mt-4 h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
              disabled={sync.isPending}
              onClick={() => sync.mutate()}
            >
              {sync.isPending ? "正在同步…" : "同步图库索引"}
            </button>
          </div>
        )}
        {!libraryEmpty && list.data && items.length === 0 && (
          <p className="py-6 text-center text-sm text-[var(--dim)]">
            没有匹配的条目，换个关键词试试
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)]"
            >
              <div className="relative aspect-square bg-[#14120d]">
                <img
                  src={item.thumbUrl}
                  alt={item.title}
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
              <p className="line-clamp-2 px-2 pt-1.5 text-xs font-medium leading-snug">
                {item.title}
              </p>
              <p className="px-2 text-[11px] text-[var(--dim)]">
                {item.sourceId}
                {item.category ? ` · ${item.category}` : ""}
              </p>
              {item.tags && (
                <p className="line-clamp-1 px-2 pb-0.5 text-[11px] text-[var(--dim)]">
                  {item.tags}
                </p>
              )}
              {item.localUrl && (
                <p className="px-2 pb-0.5 text-[11px] font-medium text-[var(--teal)]">
                  原图已存本地
                </p>
              )}
              <div className="flex gap-1.5 p-2">
                <button
                  type="button"
                  className="h-8 flex-1 rounded-md bg-[var(--accent)] text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                  disabled={importingId === item.id}
                  onClick={() => importItem.mutate(item.id)}
                >
                  {importingId === item.id ? "导入中…" : "放到画布"}
                </button>
                {item.promptText && (
                  <button
                    type="button"
                    className="h-8 rounded-md border border-[var(--border)] px-2 text-xs"
                    onClick={() => props.onInsertPrompt(item.promptText)}
                  >
                    提示词
                  </button>
                )}
                <a
                  href={item.localUrl ?? item.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-8 items-center rounded-md border border-[var(--border)] px-2 text-xs"
                  aria-label={`查看原图 ${item.sourceId}`}
                >
                  原图
                </a>
              </div>
              {tab === "portrait" && (
                <div className="px-2 pb-2">
                  <button
                    type="button"
                    className="h-8 w-full rounded-md border border-[var(--border)] text-xs disabled:opacity-45"
                    disabled={derivingId === item.id}
                    onClick={() => derive.mutate({ itemId: item.id })}
                    aria-label={`由 ${item.sourceId} 衍生男性版脸型（亚洲男性与欧美男性各一版）`}
                  >
                    {derivingId === item.id
                      ? "衍生中（两版）…"
                      : "衍生男性版（亚洲＋欧美）"}
                  </button>
                </div>
              )}
              {tab === "portrait-male" &&
                (() => {
                  // Derived rows carry sourceId "<原编号>-M-AS/-M-EU";
                  // the source portrait item id is "portrait:<原编号>".
                  const originId = item.sourceId.replace(/-M-(AS|EU)$/, "");
                  const sourceItemId = `portrait:${originId}`;
                  const busy = derivingId === sourceItemId;
                  return (
                    <div className="px-2 pb-2">
                      <button
                        type="button"
                        className="h-8 w-full rounded-md border border-[var(--border)] text-xs disabled:opacity-45"
                        disabled={busy}
                        onClick={() =>
                          derive.mutate({ itemId: sourceItemId, force: true })
                        }
                        aria-label={`按新发型标准重新衍生 ${originId} 的男性版脸型（亚洲男性与欧美男性各一版，替换旧图）`}
                      >
                        {busy ? "重新衍生中（两版）…" : "按新发型重新衍生"}
                      </button>
                    </div>
                  );
                })()}
            </div>
          ))}
        </div>
        {list.hasNextPage && (
          <button
            type="button"
            className="mt-3 h-10 w-full rounded-md border border-[var(--border)] text-sm disabled:opacity-45"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {list.isFetchingNextPage ? "加载中…" : `加载更多（已显示 ${items.length} / ${total}）`}
          </button>
        )}
      </div>

      <div className="border-t border-[var(--border)] px-4 py-2.5 pb-safe text-[11px] leading-relaxed text-[var(--dim)]">
        数据来源：开源项目{" "}
        <a
          href="https://github.com/Deeyu/ai-costume-gallery-zh"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--accent)] underline"
        >
          ai-costume-gallery-zh
        </a>
        （Deeyu 中文整理），原始素材作者：ギア（服装 / 姿势 / 深度）、あぎ（脸型）、たき
        AI（二次元），图片版权归原作者所有，仅作创作参考。已接入原库完整数据（含全部体系与分类）。{" "}
        <a
          href="https://deeyu.github.io/ai-costume-gallery-zh/"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--accent)] underline"
        >
          打开在线图库
        </a>
        <br />
        「男性脸型」库来源：{" "}
        <a
          href="https://arv-228.github.io/AI-Male-Hairstyle-library/"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--accent)] underline"
        >
          https://arv-228.github.io/AI-Male-Hairstyle-library
        </a>
        （784 张，已存入画布空间）。
      </div>
    </PanelShell>
  );
}

/* ---------------- Series pipeline (DramaClaw XiaJi) ---------------- */

export function PipelinePanel(props: {
  projectId: string;
  onLayoutStoryboard: (
    sb: Storyboard,
    generateFirstFrames: boolean,
    onProgress?: (message: string) => void,
  ) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [script, setScript] = useState("");
  const [styleTitle, setStyleTitle] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [sb, setSb] = useState<Storyboard | null>(null);
  const [layingOut, setLayingOut] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [laidOut, setLaidOut] = useState(false);
  // Structured storyboard card view (muse-video-skill): 6/9-grid cells
  // with per-shot 灯光/美术/VFX fields, the film palette, and the
  // subtitle layer switched independently of the image prompts.
  const [gridMode, setGridMode] = useState<6 | 9>(6);
  const [subtitleLang, setSubtitleLang] = useState<"zh" | "en" | "bi">("bi");

  const structure = useMutation({
    mutationFn: () => {
      const style = SHORT_DRAMA_STYLES.find((s) => s.title === styleTitle);
      return api.structureScript({
        script: script.trim(),
        styleText: style?.prompt ?? "",
        title: title.trim(),
        projectId: props.projectId,
      });
    },
    onSuccess: (data) => {
      setFailure(null);
      setSb(data.storyboard);
      setLaidOut(false);
    },
    onError: (e) => setFailure(errText(e)),
  });

  const submit = () => {
    if (script.trim().length < 10) {
      setFailure("先粘贴一段至少十几字的剧本或故事梗概");
      return;
    }
    setSb(null);
    structure.mutate();
  };

  const layout = async (generateFirstFrames: boolean) => {
    if (!sb) return;
    setLayingOut(true);
    setProgress(null);
    try {
      await props.onLayoutStoryboard(sb, generateFirstFrames, (message) =>
        setProgress(message),
      );
      setLaidOut(true);
    } finally {
      setLayingOut(false);
      setProgress(null);
    }
  };

  const exportStoryboard = () => {
    if (!sb) return;
    const lines = [
      `# 《${sb.title}》分镜表`,
      "",
      `一句话故事：${sb.logline}`,
      "",
      "## 角色",
      ...sb.characters.map((c) => `- ${c.name}：${c.description}`),
      "",
      "## 场景",
      ...sb.scenes.map((s) => `- ${s.name}：${s.description}`),
      "",
      ...(sb.palette && sb.palette.length > 0
        ? ["", "## 美术色板（hex）", sb.palette.join("  ")]
        : []),
      "## 分镜",
      ...sb.shots.flatMap((s, i) => [
        "",
        `### 镜头 ${i + 1} · ${s.scene}`,
        `- 景别：${s.shotSize}｜运镜：${s.camera}｜时长：约 ${s.durationSec} 秒`,
        `- 画面：${s.visual}`,
        `- 台词：${s.dialogue || "（无）"}`,
        ...(s.lighting ? [`- 灯光：${s.lighting}`] : []),
        ...(s.artDirection ? [`- 美术：${s.artDirection}`] : []),
        ...(s.vfx ? [`- 特效：${s.vfx}`] : []),
        `- 首帧提示词：${s.imagePrompt}`,
        `- 视频提示词：${s.videoPrompt}`,
        ...(s.subtitleZh || s.subtitleEn
          ? [
              `- 字幕（独立层，烧录时叠加）：中「${s.subtitleZh ?? ""}」／英「${s.subtitleEn ?? ""}」`,
            ]
          : []),
      ]),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sb.title}-分镜表.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PanelShell title="短剧流水线" onClose={props.onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          粘贴剧本或故事梗概，Muse 会拆出角色、场景和逐镜头分镜；确认后一键铺到画布：每个镜头是「分镜卡
          → 首帧图 → 视频」的节点链。按漫剧管线生产：视频提示词只写动作与运镜（长相服装由首帧和角色卡模板锁定）；有角色卡的角色，首帧生成时会把卡作为模板图连进首帧节点直传。
        </p>
        <label className="mt-3 block text-sm font-medium" htmlFor="pipeline-title">
          作品名（可选）
        </label>
        <input
          id="pipeline-title"
          className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
          placeholder="如：归灵司 第一集"
          value={title}
          {...FIELDS.structureScript.title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <label className="mt-3 block text-sm font-medium" htmlFor="pipeline-style">
          全片统一风格（可选）
        </label>
        <select
          id="pipeline-style"
          className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
          value={styleTitle}
          onChange={(e) => setStyleTitle(e.target.value)}
        >
          <option value="">不指定，按题材自动</option>
          {SHORT_DRAMA_STYLES.map((s) => (
            <option key={s.title} value={s.title}>
              {s.title}
            </option>
          ))}
        </select>
        <label className="mt-3 block text-sm font-medium" htmlFor="pipeline-script">
          剧本 / 故事梗概
        </label>
        <textarea
          id="pipeline-script"
          className="mt-1.5 min-h-40 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
          placeholder="把剧本、小说片段或故事梗概粘贴到这里，越完整分镜越准…"
          value={script}
          {...FIELDS.structureScript.script}
          rows={8}
          onChange={(e) => setScript(e.target.value)}
        />
        {failure && <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>}
        <button
          type="button"
          className="mt-3 h-10 w-full rounded-md bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
          disabled={structure.isPending || layingOut}
          onClick={submit}
        >
          {structure.isPending ? "正在拆分镜…" : "拆解分镜"}
        </button>

        {sb && (
          <div className="pt-4">
            <p className="text-base font-semibold">《{sb.title}》</p>
            <p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">{sb.logline}</p>
            {sb.characters.length > 0 && (
              <p className="pt-2 text-sm leading-relaxed">
                <span className="text-[var(--dim)]">角色：</span>
                {sb.characters.map((c, i) => (
                  <span key={c.name}>
                    {i > 0 ? "、" : ""}
                    {c.name}
                    {c.identityRef ? (
                      <span className="text-[var(--teal)]">（模板库）</span>
                    ) : null}
                  </span>
                ))}
              </p>
            )}
            {sb.scenes.length > 0 && (
              <p className="text-sm leading-relaxed">
                <span className="text-[var(--dim)]">场景：</span>
                {sb.scenes.map((s, i) => (
                  <span key={s.name}>
                    {i > 0 ? "、" : ""}
                    {s.name}
                    {s.identityRef ? (
                      <span className="text-[var(--teal)]">（模板库）</span>
                    ) : null}
                  </span>
                ))}
              </p>
            )}
            <div className="flex flex-col gap-2 pt-3">
              {sb.shots.map((s, i) => (
                <div
                  key={i}
                  className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
                >
                  <p className="text-sm font-medium">
                    镜头 {i + 1} · {s.scene}
                    <span className="font-mono-x pl-2 text-[11px] font-normal text-[var(--dim)]">
                      {s.shotSize}｜{s.camera}｜约 {s.durationSec} 秒
                    </span>
                  </p>
                  <p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">{s.visual}</p>
                  {s.dialogue && (
                    <p className="pt-1 text-sm leading-relaxed">台词：{s.dialogue}</p>
                  )}
                  {s.videoPromptCleaned && (
                    <p className="pt-1 text-xs leading-relaxed text-[var(--teal)]">
                      视频提示词已按「只写动作与运镜」清理：删掉了混入的外貌/服装描述，长相由首帧锁定。
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">结构化分镜卡</p>
                <div className="flex overflow-hidden rounded-md border border-[var(--border)]" role="group" aria-label="宫格模式">
                  {([6, 9] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={gridMode === m}
                      className={`h-8 px-2.5 text-xs ${gridMode === m ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "text-[var(--dim)]"}`}
                      onClick={() => setGridMode(m)}
                    >
                      {m} 宫格
                    </button>
                  ))}
                </div>
                <div className="flex overflow-hidden rounded-md border border-[var(--border)]" role="group" aria-label="字幕层语言">
                  {(
                    [
                      ["zh", "字幕·中"],
                      ["en", "字幕·英"],
                      ["bi", "字幕·双语"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={subtitleLang === key}
                      className={`h-8 px-2.5 text-xs ${subtitleLang === key ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "text-[var(--dim)]"}`}
                      onClick={() => setSubtitleLang(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                每格含描述 / 机位 / 灯光 / 美术 / 特效 / 生图 prompt；字幕是独立层，与画面提示词解耦，烧录时按这里的中/英/双语选择叠加，不写进生图提示词。
              </p>
              {sb.palette && sb.palette.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2" aria-label="全片美术色板">
                  <span className="text-xs text-[var(--dim)]">美术色板</span>
                  {sb.palette.map((hex) => (
                    <span
                      key={hex}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] py-0.5 pr-2 pl-1 text-[11px]"
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/30"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="font-mono-x">{hex}</span>
                    </span>
                  ))}
                </div>
              )}
              <div
                className={`grid gap-2 pt-3 ${gridMode === 6 ? "grid-cols-2" : "grid-cols-3"}`}
              >
                {sb.shots.map((s, i) => (
                  <div
                    key={i}
                    className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5"
                  >
                    <p className="text-xs font-semibold">
                      格 {i + 1} · {s.scene}
                    </p>
                    <p className="font-mono-x pt-0.5 text-[10px] leading-relaxed text-[var(--dim)]">
                      {s.shotSize}｜{s.camera}｜约 {s.durationSec} 秒
                    </p>
                    <p className="pt-1 text-xs leading-relaxed">{s.visual}</p>
                    {s.lighting && (
                      <p className="pt-1 text-[11px] leading-relaxed text-[var(--dim)]">
                        灯光：{s.lighting}
                      </p>
                    )}
                    {s.artDirection && (
                      <p className="pt-0.5 text-[11px] leading-relaxed text-[var(--dim)]">
                        美术：{s.artDirection}
                      </p>
                    )}
                    {s.vfx && (
                      <p className="pt-0.5 text-[11px] leading-relaxed text-[var(--dim)]">
                        特效：{s.vfx}
                      </p>
                    )}
                    <p className="pt-1 line-clamp-4 text-[11px] leading-relaxed text-[var(--dim)]">
                      生图：{s.imagePrompt}
                    </p>
                    {(s.subtitleZh || s.subtitleEn) && (
                      <div className="mt-1.5 rounded bg-black/35 px-1.5 py-1 text-center">
                        {(subtitleLang === "zh" || subtitleLang === "bi") &&
                          s.subtitleZh && (
                            <p className="text-[11px] leading-snug text-[#f2ead9]">
                              {s.subtitleZh}
                            </p>
                          )}
                        {(subtitleLang === "en" || subtitleLang === "bi") &&
                          s.subtitleEn && (
                            <p className="text-[10px] leading-snug text-[#cfc4ab]">
                              {s.subtitleEn}
                            </p>
                          )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            {progress && (
              <p className="pt-3 text-sm text-[var(--accent)]" role="status">
                {progress}
              </p>
            )}
            {laidOut && !layingOut && (
              <p className="pt-3 text-sm text-[var(--teal)]" role="status">
                已铺到画布（在现有内容右侧），关掉面板就能看到整条分镜链。有角色卡模板的角色，首帧节点已连上卡图，生成时直传锁形象。
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-3">
              <button
                type="button"
                className="h-10 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                disabled={layingOut}
                onClick={() => void layout(false)}
              >
                铺到画布
              </button>
              <button
                type="button"
                className="h-10 rounded-md border border-[var(--accent)] px-3 text-sm text-[var(--accent)] disabled:opacity-45"
                disabled={layingOut}
                onClick={() => void layout(true)}
              >
                {layingOut ? "执行中…" : "铺到画布并生成全部首帧"}
              </button>
              <button
                type="button"
                className="h-10 rounded-md border border-[var(--border)] px-3 text-sm disabled:opacity-45"
                disabled={layingOut}
                onClick={exportStoryboard}
              >
                导出分镜表
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="border-t border-[var(--border)] px-4 py-2.5 pb-safe text-[11px] leading-relaxed text-[var(--dim)]">
        流水线与导演模式的思路来自开源项目{" "}
        <a
          href="https://github.com/dramaclaw/dramaclaw"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--accent)] underline"
        >
          DramaClaw
        </a>
        （Series 剧集流水线 / 夏导演），已按本画布的节点模型重新实现，生成仍由 Muse 完成。
      </div>
    </PanelShell>
  );
}

/* ---------------- Identity library (DramaClaw XiaTang) ---------------- */

type Identity = ApiResponse<typeof api, "listIdentities">["identities"][number];

const IDENTITY_KINDS = [
  { key: "character", label: "角色" },
  { key: "scene", label: "场景" },
  { key: "prop", label: "道具" },
  { key: "effect", label: "特效" },
] as const;

export function IdentityPanel(props: {
  projectId: string;
  onAddToCanvas: (identity: Identity) => void;
  onCardGenerated: (identity: Identity, card: { blobKey: string; url: string }) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<Identity["kind"]>("character");
  const [name, setName] = useState("");
  // 不变锚点 form slots (3–4 never-change features of the asset card).
  const [anchorSlots, setAnchorSlots] = useState<string[]>(["", "", "", ""]);
  // One-off creation briefs for character cards, keyed by identity id:
  // the text is used once when the card is generated and never stored —
  // the generated card itself is the character template.
  const [briefs, setBriefs] = useState<Record<string, string>>({});
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [cardGeneratingId, setCardGeneratingId] = useState<string | null>(null);
  const [cards, setCards] = useState<
    Record<string, { blobKey: string; url: string; note: string | null }>
  >({});
  const [settingRefId, setSettingRefId] = useState<string | null>(null);

  const identities = useQuery({
    queryKey: ["identities", props.projectId],
    queryFn: () => api.listIdentities({ projectId: props.projectId }),
  });

  const assets = useQuery({
    queryKey: ["assets", props.projectId],
    queryFn: () => api.listAssets({ projectId: props.projectId, limit: 100 }),
  });

  // The card to show for an identity: the one just generated in this panel
  // session if there is one, otherwise the newest character-card asset on
  // record (prompt "角色卡 · 名字", assets come back newest first). This
  // recovery is what keeps the preview and the "set as reference image"
  // button alive after the panel is closed and reopened.
  const cardFor = (identity: Identity) => {
    const local = cards[identity.id];
    if (local) return local;
    const asset = (assets.data?.assets ?? []).find(
      (a) => a.kind === "image" && a.prompt === `角色卡 · ${identity.name}`,
    );
    return asset
      ? { blobKey: asset.blobKey, url: asset.url, note: null as string | null }
      : undefined;
  };

  const save = useMutation({
    mutationFn: () =>
      api.saveIdentity({
        id: editingId ?? undefined,
        projectId: props.projectId,
        kind,
        name: name.trim(),
        anchors: anchorSlots.map((a) => a.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      setFailure(null);
      setEditingId(null);
      setName("");
      setAnchorSlots(["", "", "", ""]);
      queryClient.invalidateQueries({ queryKey: ["identities", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteIdentity({ id }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["identities", props.projectId] }),
    onError: (e) => setFailure(errText(e)),
  });

  const genRef = useMutation({
    mutationFn: async (identity: Identity) => {
      const media = await api.generateImage({
        projectId: props.projectId,
        prompt: `${identity.kind === "character" ? "角色设定图，正面全身，纯色背景" : identity.kind === "scene" ? "场景设定图，无人物，环境全貌" : identity.kind === "effect" ? "特效设定图，纯色背景，完整呈现这个特效的形态、颜色与质感" : "道具设定图，纯色背景，主体居中"}：${identity.name}`,
        orientation: identity.kind === "scene" ? "landscape" : "portrait",
      });
      await api.saveIdentity({
        id: identity.id,
        projectId: props.projectId,
        kind: identity.kind,
        name: identity.name,
        refBlobKey: media.blobKey,
      });
      return media;
    },
    onMutate: (identity) => setGeneratingId(identity.id),
    onSuccess: () => {
      setFailure(null);
      queryClient.invalidateQueries({ queryKey: ["identities", props.projectId] });
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
    onSettled: () => setGeneratingId(null),
  });

  const genCard = useMutation({
    mutationFn: (identity: Identity) =>
      api.generateCharacterCard({
        projectId: props.projectId,
        identityId: identity.id,
        brief: (briefs[identity.id] ?? "").trim(),
      }),
    onMutate: (identity) => setCardGeneratingId(identity.id),
    onSuccess: (data, identity) => {
      setFailure(null);
      setCards((prev) => ({
        ...prev,
        [identity.id]: { blobKey: data.blobKey, url: data.url, note: data.note },
      }));
      props.onCardGenerated(identity, { blobKey: data.blobKey, url: data.url });
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] });
      // The server may have written the card back as the identity's
      // reference image — refresh so the card shows its linked state.
      queryClient.invalidateQueries({ queryKey: ["identities", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
    onSettled: () => setCardGeneratingId(null),
  });

  const setCardAsRef = useMutation({
    mutationFn: async (identity: Identity) => {
      const card = cardFor(identity);
      if (!card) throw new Error("还没有生成角色卡");
      await api.saveIdentity({
        id: identity.id,
        projectId: props.projectId,
        kind: identity.kind,
        name: identity.name,
        refBlobKey: card.blobKey,
      });
    },
    onMutate: (identity) => setSettingRefId(identity.id),
    onSuccess: () => {
      setFailure(null);
      queryClient.invalidateQueries({ queryKey: ["identities", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
    onSettled: () => setSettingRefId(null),
  });

  const submit = () => {
    const correction = !name.trim()
      ? "先给模板起个名字，比如角色名或场景名"
      : null;
    setFailure(correction);
    if (correction) return;
    save.mutate();
  };

  const byKind = (k: string) =>
    identities.data?.identities.filter((i) => i.kind === k) ?? [];

  return (
    <PanelShell title="模板库 · 角色卡" onClose={props.onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          每个角色、场景、道具、特效在这里由一张模板图定义：角色就是它的角色卡。生成视频和图片时，这张卡（以及按位置裁出的特写肖像、全身、服装面料格）会作为图片输入直接传给生成工具，人物长相与服装以卡为准。这里不再存文字版「角色圣经」——圣经描述锁不住脸和服装，已经删掉；要改形象，就重新生成角色卡换模板。每张卡还可以写 3–4 个「不变锚点」（绝不能变的特征），导演手册的资产清单会逐集带上它们做连续性核对。
        </p>
        {failure && <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>}

        <div className="mt-3 rounded-[var(--radius)] border border-[var(--border)] p-3">
          <p className="text-sm font-medium">{editingId ? "编辑模板" : "新建模板"}</p>
          <div className="flex gap-1.5 pt-2">
            {IDENTITY_KINDS.map((k) => (
              <button
                key={k.key}
                type="button"
                className={`h-8 rounded-full px-3 text-xs ${kind === k.key ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
                onClick={() => setKind(k.key)}
              >
                {k.label}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="identity-name">
            模板名称
          </label>
          <input
            id="identity-name"
            className="mt-2 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
            placeholder="名称，如：阿灵 / 废弃祠堂 / 铜镜"
            value={name}
            {...FIELDS.saveIdentity.name}
            onChange={(e) => setName(e.target.value)}
          />
          <p className="pt-2 text-xs leading-relaxed text-[var(--dim)]">
            先登记名字，再在下方给角色生成角色卡（或给场景/道具/特效生成模板图）——模板图才是定义，名字只是索引。
          </p>
          <p className="pt-3 text-xs font-medium text-[var(--dim)]">
            不变锚点（3–4 个这个资产绝不能变的特征，导演手册逐集核对）
          </p>
          <div className="flex flex-col gap-1.5 pt-1.5">
            {anchorSlots.map((slot, i) => (
              <input
                key={i}
                aria-label={`不变锚点 ${i + 1}`}
                className="h-9 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
                placeholder={
                  i === 0
                    ? "如：左眉尾一颗小痣 / 铜镜背刻缠枝纹"
                    : `不变锚点 ${i + 1}（可留空）`
                }
                value={slot}
                maxLength={80}
                onChange={(e) =>
                  setAnchorSlots((prev) =>
                    prev.map((v, j) => (j === i ? e.target.value : v)),
                  )
                }
              />
            ))}
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              className="h-9 rounded-md bg-[var(--accent)] px-3.5 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
              disabled={save.isPending}
              onClick={submit}
            >
              {save.isPending ? "保存中…" : editingId ? "保存修改" : "登记模板"}
            </button>
            {editingId && (
              <button
                type="button"
                className="h-9 rounded-md border border-[var(--border)] px-3 text-sm text-[var(--dim)]"
                onClick={() => {
                  setEditingId(null);
                  setName("");
                  setAnchorSlots(["", "", "", ""]);
                }}
              >
                取消编辑
              </button>
            )}
          </div>
        </div>

        {identities.isPending && (
          <p className="pt-3 text-sm text-[var(--dim)]">加载模板库中…</p>
        )}
        {IDENTITY_KINDS.map((k) => (
          <div key={k.key}>
            {byKind(k.key).length > 0 && (
              <p className="font-mono-x pb-1.5 pt-4 text-xs uppercase tracking-wide text-[var(--dim)]">
                {k.label} · {byKind(k.key).length}
              </p>
            )}
            <div className="flex flex-col gap-2.5">
              {byKind(k.key).map((identity) => (
                <div
                  key={identity.id}
                  className="flex gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
                >
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-md bg-[#14120d]">
                    {identity.refUrl ? (
                      <img
                        src={identity.refUrl}
                        alt={`${identity.name}参考图`}
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center px-1 text-center text-[11px] text-[var(--dim)]">
                        无参考图
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {identity.name}
                      {identity.refBlobKey ? (
                        <span
                          className="ml-2 rounded-full border border-[var(--teal)] px-2 py-0.5 align-middle text-[11px] font-normal text-[var(--teal)]"
                          title="这个模板已有模板图：生成时它会作为图片输入直传"
                        >
                          {identity.kind === "character" ? "角色卡模板" : "模板图已就绪"}
                        </span>
                      ) : (
                        <span className="ml-2 rounded-full border border-[var(--border)] px-2 py-0.5 align-middle text-[11px] font-normal text-[var(--dim)]">
                          还没有模板图
                        </span>
                      )}
                    </p>
                    <p className="pt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                      {identity.kind === "character"
                        ? "人物模板＝这张角色卡：生成视频/图片时整卡加肖像、全身、服装裁切格一起直传。"
                        : "生成时这张模板图会作为图片输入直传，形象以图为准。"}
                    </p>
                    <p className="pt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                      资产 ID：
                      <span className="font-mono-x text-[var(--accent)]">
                        {assetIdFor(identity.kind, identity.id)}
                      </span>
                      （提示词与制片方案里用这个 ID 指代它，全链引用不转述）
                    </p>
                    {identity.anchors.length > 0 ? (
                      <p className="pt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                        不变锚点：
                        <span className="text-[var(--text)]">
                          {identity.anchors.join("、")}
                        </span>
                      </p>
                    ) : (
                      <p className="pt-0.5 text-xs leading-relaxed text-[#6f6656]">
                        还没写不变锚点——点「编辑」补 3–4 个绝不能变的特征，导演手册会逐集核对。
                      </p>
                    )}
                    {identity.kind === "character" && (
                      <>
                        <label
                          className="sr-only"
                          htmlFor={`card-brief-${identity.id}`}
                        >
                          {identity.name}的角色外貌（生成角色卡时用）
                        </label>
                        <textarea
                          id={`card-brief-${identity.id}`}
                          className="mt-2 min-h-14 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs leading-relaxed outline-none placeholder:text-[#6f6656]"
                          placeholder="角色外貌（只在生成这张卡时用一次，不存档）：照着小说原文写脸、发型、服装、身材…"
                          value={briefs[identity.id] ?? ""}
                          {...FIELDS.generateCharacterCard.brief}
                          rows={2}
                          onChange={(e) =>
                            setBriefs((prev) => ({
                              ...prev,
                              [identity.id]: e.target.value,
                            }))
                          }
                        />
                      </>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      <button
                        type="button"
                        className="h-8 rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-ink)]"
                        onClick={() => props.onAddToCanvas(identity)}
                      >
                        放到画布
                      </button>
                      <button
                        type="button"
                        className="h-8 rounded-md border border-[var(--border)] px-2.5 text-xs disabled:opacity-45"
                        disabled={generatingId === identity.id}
                        onClick={() => genRef.mutate(identity)}
                      >
                        {generatingId === identity.id
                          ? "生成中…"
                          : identity.refUrl
                            ? "重生成模板图"
                            : "生成模板图"}
                      </button>
                      {identity.kind === "character" && (
                        <button
                          type="button"
                          className="h-8 rounded-md border border-[var(--accent)] px-2.5 text-xs font-medium text-[var(--accent)] disabled:opacity-45"
                          disabled={cardGeneratingId === identity.id}
                          onClick={() => genCard.mutate(identity)}
                        >
                          {cardGeneratingId === identity.id
                            ? "角色卡生成中…"
                            : cardFor(identity)
                              ? "重新生成角色卡"
                              : "生成角色卡"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="h-8 rounded-md border border-[var(--border)] px-2.5 text-xs"
                        onClick={() => {
                          setEditingId(identity.id);
                          setKind(identity.kind);
                          setName(identity.name);
                          setAnchorSlots([
                            identity.anchors[0] ?? "",
                            identity.anchors[1] ?? "",
                            identity.anchors[2] ?? "",
                            identity.anchors[3] ?? "",
                          ]);
                        }}
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        className="h-8 rounded-md border border-[var(--border)] px-2.5 text-xs text-[var(--dim)] hover:text-[var(--danger)]"
                        onClick={() => remove.mutate(identity.id)}
                      >
                        删除
                      </button>
                    </div>
                    {cardGeneratingId === identity.id && (
                      <p className="flex items-center gap-2 pt-2 text-xs text-[var(--dim)]">
                        <span className="wxhb-busy-dot inline-block h-2 w-2 rounded-full bg-[var(--accent)]" />
                        正在排版多格角色卡（五视图、表情、动作、配色板），生成好会自动成为这个角色的人物模板并铺到画布上…
                      </p>
                    )}
                    {cardFor(identity) && (
                      <div className="pt-2.5">
                        <img
                          src={cardFor(identity)!.url}
                          alt={`${identity.name}角色卡`}
                          className="w-full rounded-md border border-[var(--border)]"
                          loading="lazy"
                        />
                        {cardFor(identity)!.note && (
                          <p className="pt-1.5 text-xs text-[var(--dim)]">
                            {cardFor(identity)!.note}
                          </p>
                        )}
                        {identity.refBlobKey === cardFor(identity)!.blobKey ? (
                          <p className="pt-1.5 text-xs text-[var(--teal)]">
                            这张卡已是该角色的人物模板，之后生成视频/图片都会直传这张卡。
                          </p>
                        ) : (
                          <button
                            type="button"
                            className="mt-1.5 h-8 rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                            disabled={settingRefId === identity.id}
                            onClick={() => setCardAsRef.mutate(identity)}
                          >
                            {settingRefId === identity.id
                              ? "设置中…"
                              : "把这张卡设为该角色的人物模板"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {identities.data && identities.data.identities.length === 0 && (
          <p className="px-1 py-5 text-center text-sm leading-relaxed text-[var(--dim)]">
            模板库还是空的。用上面的表单登记第一个角色，或用短剧流水线拆一次分镜，角色和场景会自动进来（再给角色生成角色卡作为人物模板）。
          </p>
        )}
      </div>
      <div className="border-t border-[var(--border)] px-4 py-2.5 pb-safe text-[11px] leading-relaxed text-[var(--dim)]">
        模板库的思路来自开源项目{" "}
        <a
          href="https://github.com/dramaclaw/dramaclaw"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--accent)] underline"
        >
          DramaClaw
        </a>
        的夏堂（XiaTang）资产库，按本画布的模型重新实现。
      </div>
    </PanelShell>
  );
}

/* ---------------- Interactive stories (DramaClaw) ---------------- */

export function InteractivePanel(props: {
  projectId: string;
  onLayoutStory: (story: InteractiveStory) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [brief, setBrief] = useState("");
  const [styleTitle, setStyleTitle] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [story, setStory] = useState<InteractiveStory | null>(null);
  const [storyId, setStoryId] = useState<string | null>(null);
  const [mode, setMode] = useState<"edit" | "play">("edit");
  const [playKey, setPlayKey] = useState<string | null>(null);
  const [path, setPath] = useState<string[]>([]);
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);

  const saved = useQuery({
    queryKey: ["interactiveStories", props.projectId],
    queryFn: () => api.listInteractiveStories({ projectId: props.projectId }),
  });

  const plan = useMutation({
    mutationFn: () => {
      const style = SHORT_DRAMA_STYLES.find((s) => s.title === styleTitle);
      return api.planInteractiveStory({
        brief: brief.trim(),
        styleText: style?.prompt ?? "",
        projectId: props.projectId,
      });
    },
    onSuccess: (data) => {
      setFailure(null);
      setStory(data.story);
      setStoryId(null);
      setMode("edit");
    },
    onError: (e) => setFailure(errText(e)),
  });

  const save = useMutation({
    mutationFn: (s: InteractiveStory) =>
      api.saveInteractiveStory({
        id: storyId ?? undefined,
        projectId: props.projectId,
        title: s.title,
        dataJson: JSON.stringify(s),
      }),
    onSuccess: (data) => {
      setStoryId(data.id);
      queryClient.invalidateQueries({
        queryKey: ["interactiveStories", props.projectId],
      });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const removeSaved = useMutation({
    mutationFn: (id: string) => api.deleteInteractiveStory({ id }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["interactiveStories", props.projectId],
      }),
    onError: (e) => setFailure(errText(e)),
  });

  const genImage = useMutation({
    mutationFn: async (segKey: string) => {
      const seg = story?.segments.find((s) => s.key === segKey);
      if (!seg) throw new Error("片段不存在");
      const media = await api.generateImage({
        projectId: props.projectId,
        prompt: seg.imagePrompt,
        orientation: "landscape",
      });
      return { segKey, url: media.url, blobKey: media.blobKey };
    },
    onMutate: (segKey) => setGeneratingKey(segKey),
    onSuccess: (data) => {
      setFailure(null);
      setStory((cur) => {
        if (!cur) return cur;
        const next: InteractiveStory = {
          ...cur,
          segments: cur.segments.map((s) =>
            s.key === data.segKey
              ? { ...s, mediaUrl: data.url, mediaBlobKey: data.blobKey }
              : s,
          ),
        };
        if (storyId) save.mutate(next);
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
    onSettled: () => setGeneratingKey(null),
  });

  const submitPlan = () => {
    if (brief.trim().length < 4) {
      setFailure("先写一句简报，比如：密室逃脱，玩家要在三个房间里找钥匙，有两个结局");
      return;
    }
    plan.mutate();
  };

  const startPlay = () => {
    if (!story) return;
    setPlayKey(story.startKey);
    setPath([story.startKey]);
    setMode("play");
  };

  const segByKey = (key: string | null) =>
    story?.segments.find((s) => s.key === key) ?? null;
  const current = segByKey(playKey);
  const endingsTotal = story?.segments.filter((s) => s.ending).length ?? 0;
  const endingsReached = new Set(
    path.filter((k) => segByKey(k)?.ending),
  ).size;

  return (
    <PanelShell title="互动剧" onClose={props.onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          写一句简报，Muse 会规划一张带选择点和多结局的分支故事图：先在内置播放器里试玩，满意了再把每个片段铺到画布生产画面和视频。
        </p>
        {failure && <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>}

        <label className="mt-3 block text-sm font-medium" htmlFor="interactive-brief">
          故事简报
        </label>
        <textarea
          id="interactive-brief"
          className="mt-1.5 min-h-20 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
          placeholder="例如：深夜便利店，玩家扮演店员，今晚来的三位顾客里有一位不是人…"
          value={brief}
          {...FIELDS.planInteractiveStory.brief}
          rows={3}
          onChange={(e) => setBrief(e.target.value)}
        />
        <label className="mt-3 block text-sm font-medium" htmlFor="interactive-style">
          视觉风格（可选）
        </label>
        <select
          id="interactive-style"
          className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
          value={styleTitle}
          onChange={(e) => setStyleTitle(e.target.value)}
        >
          <option value="">不指定，按题材自动</option>
          {SHORT_DRAMA_STYLES.map((s) => (
            <option key={s.title} value={s.title}>
              {s.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="mt-3 h-10 w-full rounded-md bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
          disabled={plan.isPending}
          onClick={submitPlan}
        >
          {plan.isPending ? "正在规划分支…" : "规划互动故事"}
        </button>

        {saved.data && saved.data.stories.length > 0 && (
          <div className="pt-4">
            <p className="font-mono-x pb-1.5 text-xs uppercase tracking-wide text-[var(--dim)]">
              已保存的故事
            </p>
            <div className="flex flex-col gap-2">
              {saved.data.stories.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate text-sm">{s.title}</span>
                  <button
                    type="button"
                    className="h-8 shrink-0 rounded-md border border-[var(--border)] px-2.5 text-xs"
                    onClick={() => {
                      try {
                        const parsed = JSON.parse(s.dataJson) as InteractiveStory;
                        setStory(parsed);
                        setStoryId(s.id);
                        setMode("edit");
                        setFailure(null);
                      } catch {
                        setFailure("这个故事的数据损坏了，打不开");
                      }
                    }}
                  >
                    打开
                  </button>
                  <button
                    type="button"
                    className="h-8 shrink-0 rounded-md border border-[var(--border)] px-2.5 text-xs text-[var(--dim)] hover:text-[var(--danger)]"
                    onClick={() => removeSaved.mutate(s.id)}
                  >
                    删除
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {story && mode === "edit" && (
          <div className="pt-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-base font-semibold">《{story.title}》</p>
                <p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">{story.logline}</p>
                <p className="font-mono-x pt-1.5 text-[11px] text-[var(--dim)]">
                  {story.segments.length} 个片段 · {endingsTotal} 个结局
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-3">
              <button
                type="button"
                className="h-10 rounded-md bg-[var(--accent)] px-3.5 text-sm font-semibold text-[var(--accent-ink)]"
                onClick={startPlay}
              >
                试玩
              </button>
              <button
                type="button"
                className="h-10 rounded-md border border-[var(--accent)] px-3 text-sm text-[var(--accent)] disabled:opacity-45"
                disabled={save.isPending}
                onClick={() => save.mutate(story)}
              >
                {save.isPending ? "保存中…" : storyId ? "保存更新" : "保存故事"}
              </button>
              <button
                type="button"
                className="h-10 rounded-md border border-[var(--border)] px-3 text-sm"
                onClick={() => props.onLayoutStory(story)}
              >
                铺到画布生产
              </button>
            </div>
            <div className="flex flex-col gap-2 pt-3">
              {story.segments.map((seg) => (
                <div
                  key={seg.key}
                  className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
                >
                  <p className="text-sm font-medium">
                    {seg.title}
                    {seg.key === story.startKey && (
                      <span className="ml-2 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
                        起点
                      </span>
                    )}
                    {seg.ending && (
                      <span className="ml-2 rounded-full border border-[var(--teal)] px-2 py-0.5 text-[11px] text-[var(--teal)]">
                        结局
                      </span>
                    )}
                    {(seg.identityRefs?.length ?? 0) > 0 && (
                      <span className="ml-2 rounded-full border border-[var(--teal)] px-2 py-0.5 text-[11px] text-[var(--teal)]">
                        模板库 · {seg.identityRefs!.map((r) => r.name).join("、")}
                      </span>
                    )}
                  </p>
                  <p className="line-clamp-3 pt-1 text-sm leading-relaxed text-[var(--dim)]">
                    {seg.text}
                  </p>
                  {seg.choices.length > 0 && (
                    <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                      选项：
                      {seg.choices
                        .map(
                          (c) =>
                            `${c.label} → ${story.segments.find((s) => s.key === c.to)?.title ?? c.to}`,
                        )
                        .join("；")}
                    </p>
                  )}
                  <div className="flex items-center gap-2 pt-2">
                    {seg.mediaUrl && (
                      <img
                        src={seg.mediaUrl}
                        alt={seg.title}
                        className="h-10 w-16 rounded object-cover"
                        loading="lazy"
                      />
                    )}
                    <button
                      type="button"
                      className="h-8 rounded-md border border-[var(--border)] px-2.5 text-xs disabled:opacity-45"
                      disabled={generatingKey === seg.key}
                      onClick={() => genImage.mutate(seg.key)}
                    >
                      {generatingKey === seg.key
                        ? "生成中…"
                        : seg.mediaUrl
                          ? "重生成画面"
                          : "生成画面"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {story && mode === "play" && current && (
          <div className="pt-4">
            <div className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)]">
              {current.mediaUrl ? (
                <img
                  src={current.mediaUrl}
                  alt={current.title}
                  className="aspect-video w-full object-cover"
                />
              ) : (
                <div className="flex aspect-video w-full items-center justify-center bg-[#14120d] px-4 text-center text-sm text-[var(--dim)]">
                  这个片段还没生成画面（回编辑模式可生成）
                </div>
              )}
              <div className="p-4">
                <p className="text-base font-semibold">{current.title}</p>
                <p className="whitespace-pre-wrap pt-2 text-sm leading-relaxed">
                  {current.text}
                </p>
                {current.ending ? (
                  <div className="pt-4">
                    <p className="text-sm font-semibold text-[var(--teal)]">
                      —— 结局 ——
                    </p>
                    <p className="pt-1 text-xs text-[var(--dim)]" role="status">
                      本次路线走了 {path.length} 个片段；这个故事共有 {endingsTotal} 个结局，你已抵达 {endingsReached} 个。
                    </p>
                    <button
                      type="button"
                      className="mt-3 h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)]"
                      onClick={startPlay}
                    >
                      从头再玩
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 pt-4">
                    {current.choices.map((c) => (
                      <button
                        key={c.label}
                        type="button"
                        className="min-h-11 rounded-md border border-[var(--accent)] px-3 py-2 text-left text-sm text-[var(--accent)] hover:bg-[#241d10]"
                        onClick={() => {
                          setPlayKey(c.to);
                          setPath((p) => [...p, c.to]);
                        }}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-2 pt-3">
              <button
                type="button"
                className="h-9 rounded-md border border-[var(--border)] px-3 text-sm"
                onClick={() => setMode("edit")}
              >
                回到编辑
              </button>
              <span className="self-center text-xs text-[var(--dim)]" role="status">
                进度：第 {path.length} 段
              </span>
            </div>
          </div>
        )}
      </div>
      <div className="border-t border-[var(--border)] px-4 py-2.5 pb-safe text-[11px] leading-relaxed text-[var(--dim)]">
        互动剧的思路来自开源项目{" "}
        <a
          href="https://github.com/dramaclaw/dramaclaw"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--accent)] underline"
        >
          DramaClaw
        </a>
        的 Interactive Stories，按本画布的模型重新实现，规划与生成仍由 Muse 完成。
      </div>
    </PanelShell>
  );
}

export type { NodeType };

/* ---------------- 漫剧管线：角色卡模板出帧 ----------------
   Consistency is carried by the character card itself: a character's
   generated card is its template, keyframes are generated by passing
   the card (and its positional crops) to the image tool as image
   inputs, and frames become videos with motion-only prompts. The old
   text bible + verification pipeline was deleted (v26) at the user's
   direction — it never held the face or the outfit. */

/** One finished keyframe from the direct-image channel: the server
 *  starts a job, the panel polls it to completion. */
interface KeyframeOutcome {
  blobKey: string;
  url: string;
  note: string | null;
}

export interface KeyframeRef {
  blobKey: string;
  url: string;
  title: string;
}

export function DramaPanel(props: {
  projectId: string;
  onOpenIdentities: () => void;
  onCardGenerated: (
    identity: Identity,
    card: { blobKey: string; url: string },
  ) => void;
  onKeyframeToCanvas: (kf: KeyframeRef) => void;
  onKeyframeToVideo: (kf: KeyframeRef, motionPrompt: string) => void;
  onPanKeyframe: (kf: KeyframeRef) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<string | null>(null);
  const [identityId, setIdentityId] = useState("");
  const [sceneId, setSceneId] = useState("");
  const [shotPrompt, setShotPrompt] = useState("");
  const [styleTitle, setStyleTitle] = useState("");
  const [orientation, setOrientation] = useState<
    "landscape" | "portrait" | "square"
  >("landscape");
  const [cardGeneratingId, setCardGeneratingId] = useState<string | null>(
    null,
  );
  const [result, setResult] = useState<KeyframeOutcome | null>(null);
  const [motionPrompt, setMotionPrompt] = useState("");

  const identities = useQuery({
    queryKey: ["identities", props.projectId],
    queryFn: () => api.listIdentities({ projectId: props.projectId }),
  });
  const all = identities.data?.identities ?? [];
  const characters = all.filter((i) => i.kind === "character");
  const scenes = all.filter((i) => i.kind === "scene");
  const selectedChar =
    characters.find((c) => c.id === identityId) ?? characters[0];

  const genCard = useMutation({
    mutationFn: (identity: Identity) =>
      api.generateCharacterCard({
        projectId: props.projectId,
        identityId: identity.id,
      }),
    onMutate: (identity) => setCardGeneratingId(identity.id),
    onSuccess: (data, identity) => {
      setFailure(null);
      props.onCardGenerated(identity, {
        blobKey: data.blobKey,
        url: data.url,
      });
      queryClient.invalidateQueries({
        queryKey: ["identities", props.projectId],
      });
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
    onSettled: () => setCardGeneratingId(null),
  });

  // Direct-image channel: the server starts an agent job that hands
  // the character's card template itself to the image tool — no vision
  // re-description into words. Poll the job here until it lands.
  const genKeyframeDirect = useMutation({
    mutationFn: async (): Promise<KeyframeOutcome> => {
      const style = SHORT_DRAMA_STYLES.find((s) => s.title === styleTitle);
      const started = await api.generateKeyframeDirect({
        projectId: props.projectId,
        identityId: selectedChar!.id,
        sceneIdentityId: sceneId || undefined,
        shotPrompt: shotPrompt.trim(),
        styleText: style?.prompt ?? "",
        orientation,
      });
      // 出帧（含服务端拒收阶梯重试）跑完才算完成，给足时间。
      const deadline = Date.now() + 20 * 60 * 1000;
      for (;;) {
        await new Promise((r) => setTimeout(r, 4000));
        const { job } = await api.getJob({ jobId: started.jobId });
        if (job.status === "done") {
          if (!job.resultBlobKey || !job.resultUrl) {
            throw new Error("生成完成了但没拿到图片，请重试");
          }
          return {
            blobKey: job.resultBlobKey,
            url: job.resultUrl,
            note:
              [started.note, job.note].filter(Boolean).join("；") || null,
          };
        }
        if (job.status === "error") {
          throw new Error(job.error || "关键帧生成失败");
        }
        if (Date.now() > deadline) {
          throw new Error(
            "出帧超时：后台任务还没完成。稍后这张帧会出现在素材库里，可从素材库放回画布",
          );
        }
      }
    },
    onSuccess: (data) => {
      setFailure(null);
      setResult(data);
      setMotionPrompt("");
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const keyframeBusy = genKeyframeDirect.isPending;

  const submitKeyframe = () => {
    if (!selectedChar) {
      setFailure("先在模板库登记一个角色，再给它生成角色卡作为人物模板");
      return;
    }
    if (!selectedChar.refBlobKey) {
      setFailure(
        `角色「${selectedChar.name}」还没有角色卡模板：先点上方「生成角色卡」，卡会成为这个角色的人物模板，再来出关键帧`,
      );
      return;
    }
    if (shotPrompt.trim().length < 2) {
      setFailure("写一句本镜画面：谁在什么地方、做什么、什么景别");
      return;
    }
    setResult(null);
    genKeyframeDirect.mutate();
  };

  const resultKf: KeyframeRef | null = result
    ? {
        blobKey: result.blobKey,
        url: result.url,
        title: `关键帧 · ${selectedChar?.name ?? ""}`,
      }
    : null;

  return (
    <PanelShell title="漫剧管线 · 角色卡模板" onClose={props.onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          小说改漫剧，角色对不上原文就是撕裂感。这条管线把一致性放在角色卡上：角色的生成角色卡就是他的人物模板（文字版角色圣经锁不住脸和服装，已经删掉）。每镜先按模板出关键帧——角色卡原图加按位置裁出的特写肖像格（高清放大、排第一位作专用脸部参考）、全身格、服装格一起直传给出图工具，不先翻译成文字；关键帧转视频时只写动作与运镜，长相服装由帧和卡锁定；视频被拒或人物漂移时，用关键帧推镜兜底出片——只移动镜头，不重画人。
        </p>
        {failure && (
          <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>
        )}

        <p className="font-mono-x pb-1.5 pt-4 text-xs uppercase tracking-wide text-[var(--dim)]">
          1 · 角色卡模板
        </p>
        {identities.isPending && (
          <p className="text-sm text-[var(--dim)]">加载模板库中…</p>
        )}
        {identities.data && characters.length === 0 && (
          <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3">
            <p className="text-sm leading-relaxed">
              还没有角色。先去模板库登记主角，再回到这里生成角色卡——卡就是这个角色的人物模板。
            </p>
            <button
              type="button"
              className="mt-2 h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
              onClick={props.onOpenIdentities}
            >
              去模板库登记角色
            </button>
          </div>
        )}
        <div className="flex flex-col gap-2.5">
          {characters.map((c) => (
            <div
              key={c.id}
              className="flex gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
            >
              {c.refUrl ? (
                <img
                  src={c.refUrl}
                  alt={`${c.name}角色卡模板`}
                  className="h-16 w-16 shrink-0 rounded-md border border-[var(--border)] object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-dashed border-[var(--border)] text-[11px] text-[var(--dim)]">
                  无角色卡
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {c.name}
                  <span className="ml-2 rounded-full border border-[var(--teal)] px-2 py-0.5 align-middle text-[11px] font-normal text-[var(--teal)]">
                    {c.refBlobKey ? "角色卡模板" : "还没有角色卡"}
                  </span>
                </p>
                <p className="line-clamp-2 pt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                  {c.refBlobKey
                    ? "生成图片/视频时，这张卡会作为这个角色的人物模板直传。"
                    : "先生成角色卡：外貌说明在模板库的角色条目里填（只用一次）。"}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  <button
                    type="button"
                    className="h-8 rounded-md border border-[var(--accent)] px-2.5 text-xs font-medium text-[var(--accent)] disabled:opacity-45"
                    disabled={cardGeneratingId === c.id}
                    onClick={() => genCard.mutate(c)}
                  >
                    {cardGeneratingId === c.id
                      ? "角色卡生成中…"
                      : c.refUrl
                        ? "重新生成角色卡"
                        : "生成角色卡"}
                  </button>
                  <button
                    type="button"
                    className="h-8 rounded-md border border-[var(--border)] px-2.5 text-xs"
                    onClick={props.onOpenIdentities}
                  >
                    去模板库
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <p className="font-mono-x pb-1.5 pt-5 text-xs uppercase tracking-wide text-[var(--dim)]">
          2 · 按角色卡模板出关键帧
        </p>
        <label className="block text-sm font-medium" htmlFor="drama-char">
          本镜角色
        </label>
        <select
          id="drama-char"
          className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
          value={selectedChar?.id ?? ""}
          onChange={(e) => setIdentityId(e.target.value)}
        >
          {characters.length === 0 && <option value="">（暂无角色）</option>}
          {characters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="mt-3 block text-sm font-medium" htmlFor="drama-scene">
          场景（可选，用场景模板图锁环境）
        </label>
        <select
          id="drama-scene"
          className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
          value={sceneId}
          onChange={(e) => setSceneId(e.target.value)}
        >
          <option value="">不指定</option>
          {scenes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <label className="mt-3 block text-sm font-medium" htmlFor="drama-style">
          全片统一风格（可选）
        </label>
        <select
          id="drama-style"
          className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
          value={styleTitle}
          onChange={(e) => setStyleTitle(e.target.value)}
        >
          <option value="">不指定</option>
          {SHORT_DRAMA_STYLES.map((s) => (
            <option key={s.title} value={s.title}>
              {s.title}
            </option>
          ))}
        </select>
        <label className="mt-3 block text-sm font-medium" htmlFor="drama-shot">
          本镜画面
        </label>
        <textarea
          id="drama-shot"
          className="mt-1.5 min-h-20 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
          placeholder="如：中近景，她站在雨夜的祠堂门口，抬头望向匾额，神情警觉"
          value={shotPrompt}
          {...FIELDS.generateKeyframeDirect.shotPrompt}
          rows={3}
          onChange={(e) => setShotPrompt(e.target.value)}
        />
        <div className="flex items-center gap-2 pt-3">
          <label className="sr-only" htmlFor="drama-orientation">
            画幅
          </label>
          <select
            id="drama-orientation"
            className="h-10 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
            value={orientation}
            onChange={(e) =>
              setOrientation(
                e.target.value as "landscape" | "portrait" | "square",
              )
            }
          >
            <option value="landscape">横版</option>
            <option value="portrait">竖版</option>
            <option value="square">方形</option>
          </select>
          <button
            type="button"
            className="h-10 flex-1 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
            disabled={keyframeBusy || characters.length === 0}
            onClick={submitKeyframe}
          >
            {genKeyframeDirect.isPending
              ? "角色卡直传出帧中（约 1–3 分钟）…"
              : "生成关键帧"}
          </button>
        </div>
        {selectedChar?.refBlobKey && !keyframeBusy && (
          <p className="pt-2 text-xs leading-relaxed text-[var(--dim)]">
            「{selectedChar.name}」的人物模板就是这张角色卡：出帧走卡图直传——整卡原图（还会按位置裁出肖像/全身/服装格）直接作图片输入，不先翻译成文字，脸、裙色和服装细节都按卡锁。
          </p>
        )}

        {result && resultKf && (
          <div className="mt-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3">
            <img
              src={result.url}
              alt="刚生成的关键帧"
              className="w-full rounded-md border border-[var(--border)]"
            />
            {result.note && (
              <p className="pt-2 text-xs leading-relaxed text-[var(--dim)]">
                {result.note}
              </p>
            )}
            <label
              className="mt-3 block text-sm font-medium"
              htmlFor="drama-motion"
            >
              转视频的动作提示词（只写动作与运镜）
            </label>
            <input
              id="drama-motion"
              className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
              placeholder="如：她缓缓抬头，镜头缓慢推近到面部特写"
              value={motionPrompt}
              onChange={(e) => setMotionPrompt(e.target.value)}
            />
            <div className="flex flex-wrap gap-2 pt-3">
              <button
                type="button"
                className="h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                disabled={!motionPrompt.trim()}
                title="把关键帧和视频节点铺到画布并开始生成视频"
                onClick={() =>
                  props.onKeyframeToVideo(resultKf, motionPrompt.trim())
                }
              >
                转视频
              </button>
              <button
                type="button"
                className="h-9 rounded-md border border-[var(--accent)] px-3 text-sm text-[var(--accent)]"
                onClick={() => props.onPanKeyframe(resultKf)}
              >
                推镜出片（兜底）
              </button>
              <button
                type="button"
                className="h-9 rounded-md border border-[var(--border)] px-3 text-sm"
                onClick={() => props.onKeyframeToCanvas(resultKf)}
              >
                放到画布
              </button>
            </div>
          </div>
        )}

      </div>
    </PanelShell>
  );
}

/* ---------------- 导演手册 (director's manual) ----------------
   One manual node = one episode. The panel is the full structured
   editor: generate the manual from this episode's script (server
   action generateManual, using the project's template library),
   edit the asset list / shot table / checklist in place, run the
   server's automatic continuity checks, and fire per-shot generation
   through the EXISTING channels — A段 → generateKeyframeDirect
   (card-template direct channel), B段 → an ordinary video node run
   through App's onGenerateVideo (startGenerationJob with its full
   lock set). The manual itself never generates anything directly. */

export function ManualPanel(props: {
  projectId: string;
  node: CanvasNode | null;
  nodes: CanvasNode[];
  onCreateNode: () => CanvasNode;
  onSelectNode: (id: string) => void;
  onPatchManual: (nodeId: string, manual: EpisodeManual) => void;
  onPatchShot: (
    nodeId: string,
    shotNo: number,
    partial: Partial<ManualShot>,
  ) => void;
  onPlaceKeyframe: (
    manualNode: CanvasNode,
    shot: ManualShot,
    kf: { blobKey: string; url: string },
  ) => string;
  onShotVideo: (
    manualNode: CanvasNode,
    manual: EpisodeManual,
    shot: ManualShot,
  ) => boolean;
  onOpenIdentities: () => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<string | null>(null);
  const [scriptText, setScriptText] = useState("");
  const [styleTitle, setStyleTitle] = useState("");
  const [genTarget, setGenTarget] = useState("");
  const [genShotCount, setGenShotCount] = useState("");
  const [expandedShot, setExpandedShot] = useState<number | null>(null);
  const [kfBusy, setKfBusy] = useState<Record<number, boolean>>({});
  const [kfNotes, setKfNotes] = useState<Record<number, string>>({});
  const [allKfBusy, setAllKfBusy] = useState(false);
  const [allKfNote, setAllKfNote] = useState<string | null>(null);

  const identities = useQuery({
    queryKey: ["identities", props.projectId],
    queryFn: () => api.listIdentities({ projectId: props.projectId }),
  });
  const assets = useQuery({
    queryKey: ["assets", props.projectId],
    queryFn: () => api.listAssets({ projectId: props.projectId, limit: 100 }),
  });

  const node = props.node;
  const parsed = node ? parseManual(node.manualJson) : null;
  const manual: EpisodeManual | null = node
    ? (parsed ?? emptyManual("landscape"))
    : null;
  const manualNodes = props.nodes.filter((n) => n.type === "manual");
  const textNodes = props.nodes.filter(
    (n) => n.type === "text" && n.text.trim().length > 0,
  );

  const update = (fn: (m: EpisodeManual) => EpisodeManual) => {
    if (!node || !manual) return;
    props.onPatchManual(node.id, fn(manual));
  };
  const updateShot = (no: number, partial: Partial<ManualShot>) =>
    update((m) => ({
      ...m,
      shots: m.shots.map((s) => (s.no === no ? { ...s, ...partial } : s)),
    }));

  const genManual = useMutation({
    mutationFn: () => {
      const style = SHORT_DRAMA_STYLES.find((s) => s.title === styleTitle);
      const targetNum = Number(genTarget);
      const countNum = Number(genShotCount);
      return api.generateManual({
        projectId: props.projectId,
        scriptText: scriptText.trim(),
        episodeTitle: (manual?.episodeTitle ?? "").slice(0, 60),
        styleText: style?.prompt ?? manual?.styleText ?? "",
        aspect: manual?.aspect ?? "landscape",
        targetDurationSec:
          genTarget.trim() && Number.isFinite(targetNum) && targetNum >= 10
            ? Math.round(targetNum)
            : undefined,
        shotCount:
          genShotCount.trim() && Number.isFinite(countNum) && countNum >= 1
            ? Math.min(30, Math.round(countNum))
            : undefined,
        combatEnabled: manual?.combatEnabled ?? false,
        combatIntensity: manual?.combatIntensity ?? "R1",
      });
    },
    onSuccess: (data) => {
      setFailure(null);
      if (node) props.onPatchManual(node.id, data.manual);
      queryClient.invalidateQueries({ queryKey: ["assets", props.projectId] });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const verify = useMutation({
    mutationFn: () => api.verifyManual({ manual: manual! }),
    onSuccess: (data) => {
      setFailure(null);
      update((m) => ({ ...m, lastChecks: data.checks }));
    },
    onError: (e) => setFailure(errText(e)),
  });

  const submitGenerate = () => {
    if (!node) return;
    if (scriptText.trim().length < 10) {
      setFailure("先粘贴本集故事 / 剧本（至少十来个字），或从上方选一个画布上的剧本节点带入");
      return;
    }
    setFailure(null);
    genManual.mutate();
  };

  /** One shot's keyframe through the existing card-template direct
   *  channel (the same one the 漫剧管线 panel uses): A段 is the prompt,
   *  the shot's lead character's card is the template. */
  const runShotKeyframe = async (shot: ManualShot): Promise<boolean> => {
    if (!node || !manual) return false;
    const all = identities.data?.identities ?? [];
    const leadAsset = manual.assets.find(
      (a) =>
        shot.characterCodes.includes(a.code) &&
        a.kind === "character" &&
        a.identityId,
    );
    const identity = leadAsset
      ? all.find((i) => i.id === leadAsset.identityId)
      : undefined;
    if (!identity) {
      setKfNotes((prev) => ({
        ...prev,
        [shot.no]:
          "本镜出场角色还没关联到模板库角色：先在本集资产清单里把角色关联到模板库（或去模板库登记），关键帧要按它的角色卡出",
      }));
      return false;
    }
    if (!identity.refBlobKey) {
      setKfNotes((prev) => ({
        ...prev,
        [shot.no]: `角色「${identity.name}」还没有角色卡模板：先在模板库 / 漫剧管线里给它生成角色卡，再来出关键帧`,
      }));
      return false;
    }
    const sceneAsset = manual.assets.find(
      (a) => a.code === shot.sceneCode && a.identityId,
    );
    setKfBusy((prev) => ({ ...prev, [shot.no]: true }));
    setKfNotes((prev) => ({
      ...prev,
      [shot.no]: "正在按角色卡模板直传出关键帧（约 1–3 分钟）…",
    }));
    try {
      const started = await api.generateKeyframeDirect({
        projectId: props.projectId,
        identityId: identity.id,
        sceneIdentityId: sceneAsset?.identityId ?? undefined,
        shotPrompt: shot.imagePrompt.trim(),
        styleText: manual.styleText,
        orientation: manual.aspect,
      });
      const deadline = Date.now() + 20 * 60 * 1000;
      for (;;) {
        await new Promise((r) => setTimeout(r, 4000));
        const { job } = await api.getJob({ jobId: started.jobId });
        if (job.status === "done") {
          if (!job.resultBlobKey || !job.resultUrl) {
            throw new Error("生成完成了但没拿到图片，请重试");
          }
          const placedId = props.onPlaceKeyframe(node, shot, {
            blobKey: job.resultBlobKey,
            url: job.resultUrl,
          });
          props.onPatchShot(node.id, shot.no, {
            keyframeBlobKey: job.resultBlobKey,
            keyframeNodeId: placedId,
          });
          setKfNotes((prev) => ({
            ...prev,
            [shot.no]: `关键帧 ${shot.firstFrameCode} 已生成并放到画布（手册右侧），可以点「生成视频」了`,
          }));
          queryClient.invalidateQueries({
            queryKey: ["assets", props.projectId],
          });
          return true;
        }
        if (job.status === "error") {
          throw new Error(job.error || "关键帧生成失败");
        }
        if (Date.now() > deadline) {
          throw new Error(
            "出帧超时：后台任务还没完成。稍后这张帧会出现在素材库里，可从素材库放回画布后在分镜表里重跑本镜",
          );
        }
      }
    } catch (e) {
      setKfNotes((prev) => ({ ...prev, [shot.no]: errText(e) }));
      return false;
    } finally {
      setKfBusy((prev) => ({ ...prev, [shot.no]: false }));
    }
  };

  const runAllKeyframes = async () => {
    if (!manual) return;
    const targets = manual.shots.filter((s) => !s.keyframeBlobKey);
    if (targets.length === 0) {
      setAllKfNote("每一镜都已经有关键帧了");
      return;
    }
    setAllKfBusy(true);
    let ok = 0;
    let skipped = 0;
    for (const shot of targets) {
      setAllKfNote(
        `正在生成本集全部关键帧：${ok + skipped + 1}/${targets.length}（第 ${shot.no} 镜）…`,
      );
      // Re-read the freshest shot state is unnecessary here: keyframe
      // generation only depends on the shot's prompt + assets, which do
      // not change during this loop.
      const done = await runShotKeyframe(shot);
      if (done) ok += 1;
      else skipped += 1;
    }
    setAllKfBusy(false);
    setAllKfNote(
      `本集关键帧生成完毕：成功 ${ok} 镜${skipped > 0 ? `，${skipped} 镜没成（原因写在各镜下方，多半是角色还没关联模板库或没有角色卡）` : ""}`,
    );
  };

  const [videoGateBusy, setVideoGateBusy] = useState(false);

  const startShotVideo = (shot: ManualShot) => {
    if (!node || !manual) return;
    if (!shot.keyframeBlobKey) {
      setFailure(`第 ${shot.no} 镜还没有关键帧：先点「生成关键帧」，视频从这张首帧（${shot.firstFrameCode}）开始动`);
      return;
    }
    const fire = () => {
      const ok = props.onShotVideo(node, manual, shot);
      if (!ok) {
        setFailure(
          `第 ${shot.no} 镜的关键帧节点不在画布上了：重新点「生成关键帧」放一张，再生成视频`,
        );
      } else {
        setFailure(null);
      }
    };
    if (!manual.combatEnabled) {
      fire();
      return;
    }
    // 投喂前机检 (打戏开时): run the server's checks first; a failing
    // item that names THIS shot stops the generation before it spends
    // any quota, with the reason shown here and in the checks list.
    setVideoGateBusy(true);
    setFailure(null);
    api
      .verifyManual({ manual })
      .then(({ checks }) => {
        update((m) => ({ ...m, lastChecks: checks }));
        const tag = `第 ${shot.no} 镜`;
        const bad = checks.filter(
          (c) =>
            c.status === "fail" &&
            (c.key.startsWith("preflight") ||
              c.key === "positions-axis" ||
              c.key === "code-refs-b" ||
              c.key === "asset-codes-complete") &&
            c.detail.includes(tag),
        );
        if (bad.length > 0) {
          setFailure(
            `第 ${shot.no} 镜投喂前机检未过，已停住不生成（省额度）：${bad.map((c) => `${c.label}——${c.detail}`).join("；")}。改好这一镜再生成；全部机检结果已刷新到下方连续性检查里`,
          );
          return;
        }
        fire();
      })
      .catch((e) => {
        setFailure(`第 ${shot.no} 镜投喂前机检没跑成（${errText(e)}），已停住不生成，稍后再试`);
      })
      .finally(() => setVideoGateBusy(false));
  };

  const importLibraryAssets = () => {
    const all = identities.data?.identities ?? [];
    if (all.length === 0) {
      setFailure("模板库还是空的：先去模板库登记角色 / 场景 / 道具 / 特效，再回来导入");
      return;
    }
    update((m) => {
      const have = new Set(
        m.assets.map((a) => a.identityId).filter(Boolean) as string[],
      );
      const additions = all
        .filter((i) => !have.has(i.id))
        .map((i) => ({
          code: assetIdFor(i.kind, i.id),
          kind: i.kind,
          name: i.name,
          identityId: i.id,
          anchors: i.anchors,
        }));
      return { ...m, assets: [...m.assets, ...additions] };
    });
  };

  const nextLocalCode = (kind: ManualAssetKind): string => {
    if (!manual) return "";
    const prefix =
      kind === "character"
        ? "CHR"
        : kind === "scene"
          ? "SCN"
          : kind === "effect"
            ? "FX"
            : "PRP";
    let n = 1;
    while (manual.assets.some((a) => a.code === `${prefix}-L${String(n).padStart(2, "0")}`)) {
      n += 1;
    }
    return `${prefix}-L${String(n).padStart(2, "0")}`;
  };

  const addShot = () => {
    update((m) => {
      const no = m.shots.length + 1;
      return {
        ...m,
        shots: [
          ...m.shots,
          {
            no,
            title: "",
            durationSec: 5,
            sceneCode: "",
            characterCodes: [],
            propCodes: [],
            imagePrompt: "",
            segments: [{ startSec: 0, endSec: 5, prompt: "", dialogue: "" }],
            lipSync: false,
            dialogue: "",
            position: "",
            seamToNext: "lastframe",
            firstFrameCode: `KF-${String(no).padStart(2, "0")}`,
            keyframeBlobKey: null,
            keyframeNodeId: null,
            videoNodeId: null,
            states: [],
          },
        ],
      };
    });
  };

  const removeShot = (no: number) => {
    update((m) => ({
      ...m,
      shots: m.shots
        .filter((s) => s.no !== no)
        .map((s, i) => ({
          ...s,
          no: i + 1,
          firstFrameCode: `KF-${String(i + 1).padStart(2, "0")}`,
        })),
    }));
  };

  const keyframeUrlFor = (shot: ManualShot): string | null => {
    if (!shot.keyframeBlobKey) return null;
    const asset = (assets.data?.assets ?? []).find(
      (a) => a.blobKey === shot.keyframeBlobKey,
    );
    return asset?.url ?? null;
  };

  const inputCls =
    "h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-sm outline-none placeholder:text-[#6f6656]";
  const areaCls =
    "w-full resize-y rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]";
  const smallBtn =
    "h-8 rounded-md border border-[var(--border)] px-2.5 text-xs disabled:opacity-45";

  return (
    <PanelShell title="导演手册" onClose={props.onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          一本手册对应一集（或一段戏）：本集资产清单（编号 / 类型 /
          名称 / 来源资产 / 不变锚点）、分镜表（每镜 A 段分镜图提示词 + B
          段按时间段切分的视频提示词）、结尾连续性检查清单。手册只是分段生成的输入层——每镜的关键帧仍走角色卡直传通道、视频仍走画布原有的视频生成（全套锁与时长都在那边），手册不另起一套生成。
        </p>
        {failure && (
          <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>
        )}

        {manualNodes.length > 1 && (
          <div className="pt-3">
            <label className="block text-sm font-medium" htmlFor="manual-pick">
              本画布的手册节点
            </label>
            <select
              id="manual-pick"
              className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
              value={node?.id ?? ""}
              onChange={(e) => props.onSelectNode(e.target.value)}
            >
              {manualNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {!node && (
          <div className="mt-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3">
            <p className="text-sm leading-relaxed">
              画布上还没有导演手册节点。先放一个手册节点，再在这里生成或手写这一集的手册。
            </p>
            <button
              type="button"
              className="mt-2 h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)]"
              onClick={() => props.onCreateNode()}
            >
              新建导演手册节点
            </button>
          </div>
        )}

        {node && manual && (
          <>
            {/* ---------- 生成 ---------- */}
            <p className="font-mono-x pb-1.5 pt-4 text-xs uppercase tracking-wide text-[var(--dim)]">
              1 · 生成本集手册
            </p>
            <label className="block text-sm font-medium" htmlFor="manual-source">
              从画布节点带入剧本（可选）
            </label>
            <select
              id="manual-source"
              className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
              value=""
              onChange={(e) => {
                const src = textNodes.find((n) => n.id === e.target.value);
                if (src) setScriptText(src.text);
              }}
            >
              <option value="">选一个提示词 / 剧本节点，把它的文字带入下方…</option>
              {textNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}（{n.text.trim().slice(0, 24)}…）
                </option>
              ))}
            </select>
            <label className="mt-3 block text-sm font-medium" htmlFor="manual-script">
              本集故事 / 剧本
            </label>
            <textarea
              id="manual-script"
              className="mt-1.5 min-h-28 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
              placeholder="粘贴这一集的故事或剧本：场景、出场人物、动作与对白。生成时会结合本项目模板库，把资产编号、不变锚点和分镜表一次写好。"
              value={scriptText}
              {...FIELDS.generateManual.scriptText}
              rows={5}
              onChange={(e) => setScriptText(e.target.value)}
            />
            <div className="flex flex-wrap items-end gap-2 pt-3">
              <div>
                <label className="block text-xs text-[var(--dim)]" htmlFor="manual-style">
                  全片统一风格（画布现有定调）
                </label>
                <select
                  id="manual-style"
                  className="mt-1 h-10 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
                  value={styleTitle}
                  onChange={(e) => setStyleTitle(e.target.value)}
                >
                  <option value="">不指定（按题材定）</option>
                  {SHORT_DRAMA_STYLES.map((s) => (
                    <option key={s.title} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--dim)]" htmlFor="manual-target">
                  本集目标时长（秒，可空）
                </label>
                <input
                  id="manual-target"
                  type="number"
                  min={10}
                  max={3600}
                  className="mt-1 h-10 w-24 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
                  value={genTarget}
                  onChange={(e) => setGenTarget(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--dim)]" htmlFor="manual-shotcount">
                  期望镜数（可空）
                </label>
                <input
                  id="manual-shotcount"
                  type="number"
                  min={1}
                  max={30}
                  className="mt-1 h-10 w-20 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
                  value={genShotCount}
                  onChange={(e) => setGenShotCount(e.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="mt-3 h-10 w-full rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
              disabled={genManual.isPending}
              onClick={submitGenerate}
            >
              {genManual.isPending
                ? "正在生成导演手册（资产清单 + 分镜表 + 检查清单）…"
                : parsed
                  ? "重新生成导演手册（覆盖当前内容）"
                  : "生成导演手册"}
            </button>
            <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
              画幅取手册的实际设置（下方可改）；镜数与时长填了就按填的来，没填按剧本内容定，不写死任何默认值。
            </p>

            {/* ---------- 本集设置 ---------- */}
            <p className="font-mono-x pb-1.5 pt-5 text-xs uppercase tracking-wide text-[var(--dim)]">
              2 · 本集设置
            </p>
            <label className="block text-sm font-medium" htmlFor="manual-title">
              本集标题
            </label>
            <input
              id="manual-title"
              className={`${inputCls} mt-1.5`}
              value={manual.episodeTitle}
              {...FIELDS.generateManual.episodeTitle}
              onChange={(e) =>
                update((m) => ({ ...m, episodeTitle: e.target.value }))
              }
            />
            <label className="mt-3 block text-sm font-medium" htmlFor="manual-logline">
              一句话故事
            </label>
            <input
              id="manual-logline"
              className={`${inputCls} mt-1.5`}
              value={manual.logline}
              maxLength={400}
              onChange={(e) =>
                update((m) => ({ ...m, logline: e.target.value }))
              }
            />
            <div className="flex flex-wrap items-end gap-2 pt-3">
              <div>
                <label className="block text-xs text-[var(--dim)]" htmlFor="manual-aspect">
                  画幅
                </label>
                <select
                  id="manual-aspect"
                  className="mt-1 h-10 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
                  value={manual.aspect}
                  onChange={(e) =>
                    update((m) => ({
                      ...m,
                      aspect: e.target.value as Aspect,
                    }))
                  }
                >
                  <option value="landscape">横版</option>
                  <option value="portrait">竖版</option>
                  <option value="square">方形</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--dim)]" htmlFor="manual-target2">
                  本集目标时长（秒，空 = 不设）
                </label>
                <input
                  id="manual-target2"
                  type="number"
                  min={0}
                  max={86400}
                  className="mt-1 h-10 w-28 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
                  value={manual.targetDurationSec ?? ""}
                  onChange={(e) =>
                    update((m) => ({
                      ...m,
                      targetDurationSec: e.target.value
                        ? Math.max(0, Math.round(Number(e.target.value)) || 0)
                        : null,
                    }))
                  }
                />
              </div>
              <p className="pb-1 text-xs text-[var(--dim)]">
                各镜合计 {Math.round(manualTotalDuration(manual))} 秒
              </p>
            </div>
            <label className="mt-3 block text-sm font-medium" htmlFor="manual-styletext">
              全片统一风格（已定调，A 段提示词沿用它）
            </label>
            <textarea
              id="manual-styletext"
              className={`${areaCls} mt-1.5 min-h-14`}
              value={manual.styleText}
              {...FIELDS.generateManual.styleText}
              rows={2}
              onChange={(e) =>
                update((m) => ({ ...m, styleText: e.target.value }))
              }
            />
            <div className="mt-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex h-9 cursor-pointer items-center gap-1.5 text-sm font-medium">
                  <input
                    type="checkbox"
                    aria-label="打戏模式开关"
                    className="h-4 w-4 accent-[var(--accent)]"
                    checked={manual.combatEnabled}
                    onChange={(e) =>
                      update((m) => ({
                        ...m,
                        combatEnabled: e.target.checked,
                      }))
                    }
                  />
                  打戏模式
                </label>
                <label className="sr-only" htmlFor="manual-combat-intensity">
                  动作强度档
                </label>
                <select
                  id="manual-combat-intensity"
                  className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-sm disabled:opacity-45"
                  value={manual.combatIntensity}
                  disabled={!manual.combatEnabled}
                  onChange={(e) =>
                    update((m) => ({
                      ...m,
                      combatIntensity: e.target
                        .value as EpisodeManual["combatIntensity"],
                    }))
                  }
                >
                  {(
                    Object.keys(COMBAT_INTENSITY_LABELS) as EpisodeManual["combatIntensity"][]
                  ).map((k) => (
                    <option key={k} value={k}>
                      {COMBAT_INTENSITY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                开后（重新）生成手册时，打戏镜按打戏引擎写：每记重击走 11
                环动力链、招式用真实格斗招式名、每拍 起-爆-顿-收
                并在命中瞬间定住、受力反馈写实；镜头跟动作走、禁站桩式对打；受击方写明防守与闪避；B
                段禁静止表演词。生成视频前会先跑投喂前机检（单镜动作 ≤2
                个、命中要有定住、相邻镜机位或位置有变化、无静止词、编号引用一致），不过的那一镜停住不生成。B
                段里的血腥 / 断肢描写会按安全转译词典改写成合规的受力描写（气浪震散、火花消散、重创定格等）——内容本身改成合规的，下游服务的安全检查仍是最终裁决，不承诺一定通过。不开时手册与生成流程和之前完全一样。
              </p>
            </div>

            {/* ---------- 资产清单 ---------- */}
            <div className="flex items-center justify-between pb-1.5 pt-5">
              <p className="font-mono-x text-xs uppercase tracking-wide text-[var(--dim)]">
                3 · 本集资产清单 · {manual.assets.length}
              </p>
              <button
                type="button"
                className={smallBtn}
                onClick={importLibraryAssets}
              >
                从模板库导入全部
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {manual.assets.map((asset, ai) => (
                <div
                  key={`${asset.code}-${ai}`}
                  className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-x shrink-0 text-xs text-[var(--accent)]">
                      {asset.code || "（无编号）"}
                    </span>
                    <select
                      aria-label={`资产 ${asset.code} 的类型`}
                      className="h-8 shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1 text-xs"
                      value={asset.kind}
                      onChange={(e) =>
                        update((m) => ({
                          ...m,
                          assets: m.assets.map((a, j) =>
                            j === ai
                              ? { ...a, kind: e.target.value as ManualAssetKind }
                              : a,
                          ),
                        }))
                      }
                    >
                      {(
                        Object.keys(MANUAL_KIND_LABELS) as ManualAssetKind[]
                      ).map((k) => (
                        <option key={k} value={k}>
                          {MANUAL_KIND_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label={`资产 ${asset.code} 的名称`}
                      className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-sm outline-none"
                      value={asset.name}
                      maxLength={60}
                      onChange={(e) =>
                        update((m) => ({
                          ...m,
                          assets: m.assets.map((a, j) =>
                            j === ai ? { ...a, name: e.target.value } : a,
                          ),
                        }))
                      }
                    />
                    <button
                      type="button"
                      aria-label={`删除资产 ${asset.code}`}
                      className="h-8 w-8 shrink-0 rounded-md text-[var(--dim)] hover:text-[var(--danger)]"
                      onClick={() =>
                        update((m) => ({
                          ...m,
                          assets: m.assets.filter((_, j) => j !== ai),
                        }))
                      }
                    >
                      ✕
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1.5">
                    <label className="shrink-0 text-xs text-[var(--dim)]">
                      来源资产
                    </label>
                    <select
                      aria-label={`资产 ${asset.code} 的来源（模板库）`}
                      className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1 text-xs"
                      value={asset.identityId ?? ""}
                      onChange={(e) => {
                        const idn = (identities.data?.identities ?? []).find(
                          (i) => i.id === e.target.value,
                        );
                        update((m) => ({
                          ...m,
                          assets: m.assets.map((a, j) =>
                            j === ai
                              ? {
                                  ...a,
                                  identityId: idn ? idn.id : null,
                                  code: idn
                                    ? assetIdFor(idn.kind, idn.id)
                                    : a.code,
                                  kind: idn ? idn.kind : a.kind,
                                  name: idn ? idn.name : a.name,
                                  anchors:
                                    idn && idn.anchors.length > 0
                                      ? idn.anchors
                                      : a.anchors,
                                }
                              : a,
                          ),
                        }));
                      }}
                    >
                      <option value="">本集新建（不关联模板库）</option>
                      {(identities.data?.identities ?? []).map((i) => (
                        <option key={i.id} value={i.id}>
                          {MANUAL_KIND_LABELS[i.kind]}「{i.name}」（
                          {assetIdFor(i.kind, i.id)}）
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="block pt-1.5 text-xs text-[var(--dim)]">
                    不变锚点（逗号分隔，3–4 个）
                  </label>
                  <input
                    aria-label={`资产 ${asset.code} 的不变锚点`}
                    className="mt-1 h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs outline-none"
                    value={asset.anchors.join("，")}
                    onChange={(e) =>
                      update((m) => ({
                        ...m,
                        assets: m.assets.map((a, j) =>
                          j === ai
                            ? {
                                ...a,
                                anchors: e.target.value
                                  .split(/[，,、]/)
                                  .map((x) => x.trim())
                                  .filter(Boolean)
                                  .slice(0, 6),
                              }
                            : a,
                        ),
                      }))
                    }
                  />
                </div>
              ))}
              {manual.assets.length === 0 && (
                <p className="text-sm leading-relaxed text-[var(--dim)]">
                  还没有资产。点「从模板库导入全部」把已登记的人物 /
                  场景 / 道具 / 特效带进来，或在下方手动新增。
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {(
                Object.keys(MANUAL_KIND_LABELS) as ManualAssetKind[]
              ).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={smallBtn}
                  onClick={() =>
                    update((m) => ({
                      ...m,
                      assets: [
                        ...m.assets,
                        {
                          code: nextLocalCode(k),
                          kind: k,
                          name: "",
                          identityId: null,
                          anchors: [],
                        },
                      ],
                    }))
                  }
                >
                  + {MANUAL_KIND_LABELS[k]}
                </button>
              ))}
              <button
                type="button"
                className={smallBtn}
                onClick={props.onOpenIdentities}
              >
                去模板库登记
              </button>
            </div>

            {/* ---------- 分镜表 ---------- */}
            <div className="flex items-center justify-between pb-1.5 pt-5">
              <p className="font-mono-x text-xs uppercase tracking-wide text-[var(--dim)]">
                4 · 分镜表 · {manual.shots.length} 镜
              </p>
              <button
                type="button"
                className="h-8 rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                disabled={allKfBusy || genManual.isPending}
                onClick={() => void runAllKeyframes()}
              >
                {allKfBusy ? "全部关键帧生成中…" : "生成本集全部关键帧"}
              </button>
            </div>
            {allKfNote && (
              <p className="pb-2 text-xs leading-relaxed text-[var(--dim)]">
                {allKfNote}
              </p>
            )}
            <div className="flex flex-col gap-2">
              {manual.shots.map((shot) => {
                const expanded = expandedShot === shot.no;
                const kfUrl = keyframeUrlFor(shot);
                const sceneAssets = manual.assets.filter(
                  (a) => a.kind === "scene",
                );
                const charAssets = manual.assets.filter(
                  (a) => a.kind === "character",
                );
                const propAssets = manual.assets.filter(
                  (a) => a.kind === "prop" || a.kind === "effect",
                );
                const toggleCode = (
                  list: string[],
                  code: string,
                ): string[] =>
                  list.includes(code)
                    ? list.filter((c) => c !== code)
                    : [...list, code];
                return (
                  <div
                    key={shot.no}
                    className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-x shrink-0 text-xs text-[var(--accent)]">
                        {shot.firstFrameCode}
                      </span>
                      <span className="shrink-0 text-sm font-medium">
                        第{shot.no}镜
                      </span>
                      <input
                        aria-label={`第 ${shot.no} 镜镜头名`}
                        className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-sm outline-none"
                        value={shot.title}
                        maxLength={80}
                        placeholder="镜头名"
                        onChange={(e) =>
                          updateShot(shot.no, { title: e.target.value })
                        }
                      />
                      <button
                        type="button"
                        className={smallBtn}
                        aria-expanded={expanded}
                        onClick={() =>
                          setExpandedShot(expanded ? null : shot.no)
                        }
                      >
                        {expanded ? "收起" : "编辑"}
                      </button>
                    </div>
                    <p className="pt-1 text-xs leading-relaxed text-[var(--dim)]">
                      {shot.durationSec} 秒 · 场景{" "}
                      {manual.assets.find((a) => a.code === shot.sceneCode)
                        ?.name ?? shot.sceneCode ?? "未定"}{" "}
                      · 角色{" "}
                      {shot.characterCodes
                        .map(
                          (c) =>
                            manual.assets.find((a) => a.code === c)?.name ?? c,
                        )
                        .join("、") || "无"}
                      {shot.lipSync ? " · 口型镜" : ""}
                      {shot.keyframeBlobKey ? " · 关键帧✓" : ""}
                      {shot.videoNodeId ? " · 已建视频节点" : ""}
                    </p>
                    {kfUrl && (
                      <img
                        src={kfUrl}
                        alt={`第 ${shot.no} 镜关键帧 ${shot.firstFrameCode}`}
                        className="mt-2 w-full rounded-md border border-[var(--border)]"
                        loading="lazy"
                      />
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      <button
                        type="button"
                        className="h-8 rounded-md border border-[var(--accent)] px-2.5 text-xs font-medium text-[var(--accent)] disabled:opacity-45"
                        disabled={kfBusy[shot.no] || allKfBusy}
                        onClick={() => void runShotKeyframe(shot)}
                      >
                        {kfBusy[shot.no]
                          ? "关键帧生成中…"
                          : shot.keyframeBlobKey
                            ? "重新生成关键帧"
                            : "生成关键帧"}
                      </button>
                      <button
                        type="button"
                        className="h-8 rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                        disabled={!shot.keyframeBlobKey || videoGateBusy}
                        title={
                          shot.keyframeBlobKey
                            ? "在本镜关键帧上建视频节点并生成（B 段提示词 + 本镜时长）"
                            : "先生成本镜关键帧，视频从首帧开始动"
                        }
                        onClick={() => startShotVideo(shot)}
                      >
                        {videoGateBusy ? "投喂前机检中…" : "生成视频"}
                      </button>
                    </div>
                    {kfNotes[shot.no] && (
                      <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                        {kfNotes[shot.no]}
                      </p>
                    )}
                    {expanded && (
                      <div className="border-t border-[var(--border)] pt-2.5">
                        <div className="flex flex-wrap items-end gap-2">
                          <div>
                            <label className="block text-xs text-[var(--dim)]">
                              时长（秒）
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={60}
                              aria-label={`第 ${shot.no} 镜时长`}
                              className="mt-1 h-9 w-20 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
                              value={shot.durationSec}
                              onChange={(e) =>
                                updateShot(shot.no, {
                                  durationSec: Math.max(
                                    0,
                                    Number(e.target.value) || 0,
                                  ),
                                })
                              }
                            />
                          </div>
                          <div className="min-w-32 flex-1">
                            <label className="block text-xs text-[var(--dim)]">
                              场景
                            </label>
                            <select
                              aria-label={`第 ${shot.no} 镜场景`}
                              className="mt-1 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1 text-sm"
                              value={shot.sceneCode}
                              onChange={(e) =>
                                updateShot(shot.no, {
                                  sceneCode: e.target.value,
                                })
                              }
                            >
                              <option value="">未定</option>
                              {sceneAssets.map((a) => (
                                <option key={a.code} value={a.code}>
                                  {a.name}（{a.code}）
                                </option>
                              ))}
                            </select>
                          </div>
                          <label className="flex items-center gap-1.5 pb-1 text-sm">
                            <input
                              type="checkbox"
                              checked={shot.lipSync}
                              onChange={(e) =>
                                updateShot(shot.no, {
                                  lipSync: e.target.checked,
                                })
                              }
                            />
                            口型镜
                          </label>
                        </div>
                        <p className="pt-2 text-xs text-[var(--dim)]">
                          出场角色（点选切换）
                        </p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {charAssets.length === 0 && (
                            <span className="text-xs text-[#6f6656]">
                              资产清单里还没有人物
                            </span>
                          )}
                          {charAssets.map((a) => (
                            <button
                              key={a.code}
                              type="button"
                              aria-pressed={shot.characterCodes.includes(a.code)}
                              className={`h-8 rounded-full px-2.5 text-xs ${shot.characterCodes.includes(a.code) ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
                              onClick={() =>
                                updateShot(shot.no, {
                                  characterCodes: toggleCode(
                                    shot.characterCodes,
                                    a.code,
                                  ),
                                })
                              }
                            >
                              {a.name}
                            </button>
                          ))}
                        </div>
                        <p className="pt-2 text-xs text-[var(--dim)]">
                          道具 / 特效（点选切换）
                        </p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {propAssets.length === 0 && (
                            <span className="text-xs text-[#6f6656]">
                              资产清单里还没有道具 / 特效
                            </span>
                          )}
                          {propAssets.map((a) => (
                            <button
                              key={a.code}
                              type="button"
                              aria-pressed={shot.propCodes.includes(a.code)}
                              className={`h-8 rounded-full px-2.5 text-xs ${shot.propCodes.includes(a.code) ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
                              onClick={() =>
                                updateShot(shot.no, {
                                  propCodes: toggleCode(
                                    shot.propCodes,
                                    a.code,
                                  ),
                                })
                              }
                            >
                              {a.name}
                            </button>
                          ))}
                        </div>
                        <label className="block pt-3 text-xs font-medium text-[var(--dim)]">
                          A 段 · 分镜图提示词（生成关键帧用）
                        </label>
                        <textarea
                          aria-label={`第 ${shot.no} 镜 A 段提示词`}
                          className={`${areaCls} mt-1 min-h-20`}
                          value={shot.imagePrompt}
                          {...FIELDS.generateKeyframeDirect.shotPrompt}
                          rows={3}
                          onChange={(e) =>
                            updateShot(shot.no, {
                              imagePrompt: e.target.value,
                            })
                          }
                        />
                        <label className="block pt-3 text-xs font-medium text-[var(--dim)]">
                          本镜台词（口型镜按每秒约 4 字核对）
                        </label>
                        <input
                          aria-label={`第 ${shot.no} 镜台词`}
                          className={`${inputCls} mt-1`}
                          value={shot.dialogue}
                          maxLength={800}
                          onChange={(e) =>
                            updateShot(shot.no, { dialogue: e.target.value })
                          }
                        />
                        <label className="block pt-3 text-xs font-medium text-[var(--dim)]">
                          站位声明（谁在左谁在右、朝哪边、180 度轴线、位移链）
                        </label>
                        <textarea
                          aria-label={`第 ${shot.no} 镜站位声明`}
                          className={`${areaCls} mt-1 min-h-14`}
                          value={shot.position}
                          maxLength={600}
                          rows={2}
                          placeholder="如：[CHR-L01] 在画面左侧朝右，[CHR-11AD6D] 在画面右侧朝左；轴线：两人连线为轴，机位在轴线南侧不越轴；位移链：[CHR-L01] 退到柜台边、松开了手"
                          onChange={(e) =>
                            updateShot(shot.no, {
                              position: e.target.value,
                            })
                          }
                        />
                        <div className="flex flex-wrap items-end gap-2 pt-3">
                          <div>
                            <label className="block text-xs font-medium text-[var(--dim)]">
                              段缝接法（本镜 → 下一镜）
                            </label>
                            <select
                              aria-label={`第 ${shot.no} 镜段缝接法`}
                              className="mt-1 h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-sm"
                              value={shot.seamToNext}
                              onChange={(e) =>
                                updateShot(shot.no, {
                                  seamToNext: e.target
                                    .value as ManualShot["seamToNext"],
                                })
                              }
                            >
                              {(
                                Object.keys(SEAM_LABELS) as ManualShot["seamToNext"][]
                              ).map((k) => (
                                <option key={k} value={k}>
                                  {SEAM_LABELS[k]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <p className="pb-1 text-xs leading-relaxed text-[var(--dim)]">
                            生成本镜视频时，接法会写进提示词，结尾按所选接法收，不再全都末帧定格承接。
                          </p>
                        </div>
                        <p className="pt-3 text-xs font-medium text-[var(--dim)]">
                          B 段 · 视频提示词（按时间段切分，生成视频时按段拼入）
                        </p>
                        <div className="flex flex-col gap-2 pt-1.5">
                          {shot.segments.map((seg, si) => (
                            <div
                              key={si}
                              className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-2"
                            >
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  step={0.5}
                                  aria-label={`第 ${shot.no} 镜第 ${si + 1} 段起始秒`}
                                  className="h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                                  value={seg.startSec}
                                  onChange={(e) =>
                                    updateShot(shot.no, {
                                      segments: shot.segments.map((x, j) =>
                                        j === si
                                          ? {
                                              ...x,
                                              startSec: Math.max(
                                                0,
                                                Number(e.target.value) || 0,
                                              ),
                                            }
                                          : x,
                                      ),
                                    })
                                  }
                                />
                                <span className="text-xs text-[var(--dim)]">–</span>
                                <input
                                  type="number"
                                  min={0}
                                  step={0.5}
                                  aria-label={`第 ${shot.no} 镜第 ${si + 1} 段结束秒`}
                                  className="h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 text-sm"
                                  value={seg.endSec}
                                  onChange={(e) =>
                                    updateShot(shot.no, {
                                      segments: shot.segments.map((x, j) =>
                                        j === si
                                          ? {
                                              ...x,
                                              endSec: Math.max(
                                                0,
                                                Number(e.target.value) || 0,
                                              ),
                                            }
                                          : x,
                                      ),
                                    })
                                  }
                                />
                                <span className="text-xs text-[var(--dim)]">秒</span>
                                <span className="flex-1" />
                                <button
                                  type="button"
                                  aria-label={`删除第 ${shot.no} 镜第 ${si + 1} 个时间段`}
                                  className="h-8 w-8 rounded-md text-[var(--dim)] hover:text-[var(--danger)]"
                                  onClick={() =>
                                    updateShot(shot.no, {
                                      segments: shot.segments.filter(
                                        (_, j) => j !== si,
                                      ),
                                    })
                                  }
                                >
                                  ✕
                                </button>
                              </div>
                              <textarea
                                aria-label={`第 ${shot.no} 镜第 ${si + 1} 段视频提示词`}
                                className="mt-1.5 min-h-12 w-full resize-y rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
                                placeholder="只写动作与运镜，资产用 [编号] 引用，如 [CHR-XXXXXX] 缓缓回头，镜头缓慢推近"
                                value={seg.prompt}
                                maxLength={2400}
                                rows={2}
                                onChange={(e) =>
                                  updateShot(shot.no, {
                                    segments: shot.segments.map((x, j) =>
                                      j === si
                                        ? { ...x, prompt: e.target.value }
                                        : x,
                                    ),
                                  })
                                }
                              />
                              <input
                                aria-label={`第 ${shot.no} 镜第 ${si + 1} 段台词`}
                                className="mt-1.5 h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-xs outline-none placeholder:text-[#6f6656]"
                                placeholder="这一时段的台词（没有就留空）"
                                value={seg.dialogue}
                                maxLength={600}
                                onChange={(e) =>
                                  updateShot(shot.no, {
                                    segments: shot.segments.map((x, j) =>
                                      j === si
                                        ? { ...x, dialogue: e.target.value }
                                        : x,
                                    ),
                                  })
                                }
                              />
                            </div>
                          ))}
                          <button
                            type="button"
                            className={smallBtn}
                            onClick={() => {
                              const last =
                                shot.segments[shot.segments.length - 1];
                              const start = last ? last.endSec : 0;
                              updateShot(shot.no, {
                                segments: [
                                  ...shot.segments,
                                  {
                                    startSec: start,
                                    endSec: Math.max(
                                      start + 1,
                                      shot.durationSec,
                                    ),
                                    prompt: "",
                                    dialogue: "",
                                  },
                                ],
                              });
                            }}
                          >
                            + 加一个时间段
                          </button>
                        </div>
                        <p className="pt-3 text-xs font-medium text-[var(--dim)]">
                          资产状态码（只进不退：同一资产在本集内只能递增）
                        </p>
                        <div className="flex flex-col gap-1.5 pt-1.5">
                          {shot.states.map((st, si) => (
                            <div key={si} className="flex items-center gap-1.5">
                              <select
                                aria-label={`第 ${shot.no} 镜状态资产 ${si + 1}`}
                                className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1 text-xs"
                                value={st.code}
                                onChange={(e) =>
                                  updateShot(shot.no, {
                                    states: shot.states.map((x, j) =>
                                      j === si
                                        ? { ...x, code: e.target.value }
                                        : x,
                                    ),
                                  })
                                }
                              >
                                <option value="">选资产…</option>
                                {manual.assets.map((a) => (
                                  <option key={a.code} value={a.code}>
                                    {a.name}（{a.code}）
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={0}
                                max={999}
                                aria-label={`第 ${shot.no} 镜状态码 ${si + 1}`}
                                className="h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-sm"
                                value={st.state}
                                onChange={(e) =>
                                  updateShot(shot.no, {
                                    states: shot.states.map((x, j) =>
                                      j === si
                                        ? {
                                            ...x,
                                            state: Math.max(
                                              0,
                                              Math.round(
                                                Number(e.target.value) || 0,
                                              ),
                                            ),
                                          }
                                        : x,
                                    ),
                                  })
                                }
                              />
                              <button
                                type="button"
                                aria-label={`删除第 ${shot.no} 镜第 ${si + 1} 条状态`}
                                className="h-8 w-8 rounded-md text-[var(--dim)] hover:text-[var(--danger)]"
                                onClick={() =>
                                  updateShot(shot.no, {
                                    states: shot.states.filter(
                                      (_, j) => j !== si,
                                    ),
                                  })
                                }
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            className={smallBtn}
                            onClick={() =>
                              updateShot(shot.no, {
                                states: [
                                  ...shot.states,
                                  { code: "", state: 0 },
                                ],
                              })
                            }
                          >
                            + 加一条状态
                          </button>
                        </div>
                        <button
                          type="button"
                          className="mt-3 h-8 rounded-md border border-[var(--border)] px-2.5 text-xs text-[var(--dim)] hover:text-[var(--danger)]"
                          onClick={() => removeShot(shot.no)}
                        >
                          删除这一镜
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {manual.shots.length === 0 && (
                <p className="text-sm leading-relaxed text-[var(--dim)]">
                  还没有分镜。用上方「生成导演手册」按剧本拆，或手动加镜。
                </p>
              )}
            </div>
            <button type="button" className={`${smallBtn} mt-2`} onClick={addShot}>
              + 手动加一镜
            </button>

            {/* ---------- 连续性检查 ---------- */}
            <div className="flex items-center justify-between pb-1.5 pt-5">
              <p className="font-mono-x text-xs uppercase tracking-wide text-[var(--dim)]">
                5 · 连续性检查清单
              </p>
              <button
                type="button"
                className="h-8 rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-45"
                disabled={verify.isPending}
                onClick={() => verify.mutate()}
              >
                {verify.isPending ? "检查中…" : "运行自动检查"}
              </button>
            </div>
            <p className="text-xs font-medium text-[var(--dim)]">自动验（服务端）</p>
            {manual.lastChecks ? (
              <div className="flex flex-col gap-1.5 pt-1.5">
                {manual.lastChecks.map((c) => (
                  <div
                    key={c.key}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-2"
                  >
                    <p className="text-sm">
                      {c.status === "pass" ? (
                        <span className="text-[var(--teal)]">✓ 通过</span>
                      ) : c.status === "fail" ? (
                        <span className="text-[var(--danger)]">✗ 不通过</span>
                      ) : (
                        <span className="text-[var(--dim)]">– 未判定</span>
                      )}{" "}
                      {c.label}
                    </p>
                    <p className="pt-0.5 text-xs leading-relaxed text-[var(--dim)]">
                      {c.detail}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                还没跑过自动检查。点「运行自动检查」，服务端会逐项验：各时段时间和、本集总时长、资产引用、台词字数与时段、状态码只进不退、每镜编号列表是否列全实际出现的资产、B 段是否只用 [编号] 引用、站位声明与轴线；开了打戏还会跑投喂前机检（单镜动作数、命中定住、相邻镜机位变化、无静止表演词）。
              </p>
            )}
            <p className="pt-3 text-xs font-medium text-[var(--dim)]">
              人工确认（逐项勾选，存进手册）
            </p>
            <div className="flex flex-col gap-1 pt-1.5">
              {manual.checklist.map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-start gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={item.checked}
                    onChange={(e) =>
                      update((m) => ({
                        ...m,
                        checklist: m.checklist.map((c) =>
                          c.key === item.key
                            ? { ...c, checked: e.target.checked }
                            : c,
                        ),
                      }))
                    }
                  />
                  <span className={item.checked ? "text-[var(--dim)] line-through" : ""}>
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="border-t border-[var(--border)] px-4 py-2.5 pb-safe text-[11px] leading-relaxed text-[var(--dim)]">
        手册结构（资产卡 + 不变锚点、分集导演手册、集尾连续性检查）借鉴开源模板库{" "}
        <span className="text-[var(--accent)]">zhanghao123vip/ai-manju-skills</span>{" "}
        的制作流程，按本画布的资产编号与生成通道重新实现：引用一律用画布的 [资产编号]
        格式，不用原模板的 &#123;&#123;Mixed N&#125;&#125; 写法。打戏规则（动力链 /
        拆招 / 摄影机行为锁 / 段缝接法 / 站位轴线 / 投喂前机检 / 安全转译）取自{" "}
        <span className="text-[var(--accent)]">lixiaoxiao9888-create/manju-laoli-skill</span>{" "}
        的 sd-real-engine 与 sd-combat-engine，只取规则，不引其 Seedance
        专属语法与技能路由。
      </div>
    </PanelShell>
  );
}

/* ---------------- 推镜出片（关键帧兜底） ----------------
   Renders a still keyframe into a real video clip by animating only the
   camera (push-in / pull-out / pan) on a <canvas> and recording the
   canvas stream. The person in the frame is never redrawn — the pixels
   are the verified keyframe's own — so this is the fallback that ships
   a shot when the video model refuses the job or drifts off-bible. */

type PanMode = "in" | "out" | "left" | "right";

const PAN_MODES: { key: PanMode; label: string }[] = [
  { key: "in", label: "推近" },
  { key: "out", label: "拉远" },
  { key: "left", label: "左移" },
  { key: "right", label: "右移" },
];

const PAN_W = 960;
const PAN_H = 540;
const PAN_MS = 5000;

function drawPanFrame(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  mode: PanMode,
  t: number,
) {
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) return;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const base = Math.max(PAN_W / iw, PAN_H / ih);
  let zoom = 1.16;
  let ox = 0;
  if (mode === "in") zoom = 1 + 0.3 * t;
  else if (mode === "out") zoom = 1.3 - 0.3 * t;
  else if (mode === "left") ox = (t - 0.5) * PAN_W * 0.12;
  else ox = (0.5 - t) * PAN_W * 0.12;
  const w = iw * base * zoom;
  const h = ih * base * zoom;
  ctx2d.fillStyle = "#000";
  ctx2d.fillRect(0, 0, PAN_W, PAN_H);
  ctx2d.drawImage(img, (PAN_W - w) / 2 + ox, (PAN_H - h) / 2, w, h);
}

export function PanOverlay(props: {
  projectId: string;
  imageUrl: string;
  title: string;
  /** What the panned image actually is, from the server's pan-source
   *  check (App's checkPanSheet + cropPanPortrait): a single scene
   *  keyframe, or a character card's cropped portrait cell. Shown
   *  verbatim so the user can see the pan is NOT moving over a whole
   *  card. */
  sourceNote?: string;
  onDone: (video: { blobKey: string; url: string }) => void;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const animStopRef = useRef<(() => void) | null>(null);
  const [mode, setMode] = useState<PanMode>("in");
  const modeRef = useRef<PanMode>("in");
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    modeRef.current = mode;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (canvas && img && ready && !playing && !recording) {
      drawPanFrame(canvas, img, mode, 0);
    }
  }, [mode, ready, playing, recording]);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setReady(true);
      const canvas = canvasRef.current;
      if (canvas) drawPanFrame(canvas, img, modeRef.current, 0);
    };
    img.onerror = () => setFailure("这张图加载失败，换一张再试");
    img.src = props.imageUrl;
    return () => {
      animStopRef.current?.();
      animStopRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.imageUrl]);

  // The animation is driven by a wall-clock timer, NOT by
  // requestAnimationFrame alone: rAF is throttled or fully paused in
  // background tabs and in embedded/headless renderers, which left the
  // recorder running against a frozen canvas (the clip came out as a
  // still, or the flow never completed and could not be confirmed).
  // A 33ms interval keeps drawing at ~30fps wherever timers run, and
  // progress is computed from elapsed wall time, so the pan always
  // sweeps the full move in PAN_MS regardless of frame delivery.
  const animate = (onFrame: (t: number) => void) =>
    new Promise<void>((resolve) => {
      const start = performance.now();
      let settled = false;
      let timer = 0;
      const stop = () => {
        if (settled) return;
        settled = true;
        window.clearInterval(timer);
        if (animStopRef.current === stop) animStopRef.current = null;
        resolve();
      };
      timer = window.setInterval(() => {
        const t = Math.min(1, (performance.now() - start) / PAN_MS);
        onFrame(t);
        if (t >= 1) stop();
      }, 33);
      animStopRef.current = stop;
      onFrame(0);
    });

  const togglePlay = async () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || recording) return;
    if (playing) {
      animStopRef.current?.();
      animStopRef.current = null;
      setPlaying(false);
      drawPanFrame(canvas, img, modeRef.current, 0);
      return;
    }
    setPlaying(true);
    await animate((t) => drawPanFrame(canvas, img, modeRef.current, t));
    setPlaying(false);
    drawPanFrame(canvas, img, modeRef.current, 0);
  };

  const record = async () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || recording) return;
    // Production is SYNCHRONOUS frame rendering + server assembly —
    // deliberately no MediaRecorder, no captureStream, no timers.
    // In embedded/throttled renderers the recorder ran the full take
    // with a live, unmuted track and still produced a 0-byte blob,
    // and timer-driven canvas snapshots were starved down to a
    // couple of frames (both reproduced live in the audit sandbox,
    // with the diagnostics printed in the failure message). Here
    // every frame is drawn and read back with toDataURL in one
    // blocking pass — nothing asynchronous can be starved — then
    // the frames are packed into one length-prefixed container,
    // uploaded through the chunked-upload scratch files, and the
    // server's ffmpeg assembles the MP4. Every frame is the
    // keyframe's own pixels, so the face and makeup cannot drift.
    setFailure(null);
    setRecording(true);
    // Let the busy state paint before the blocking render pass.
    await new Promise((r) => window.setTimeout(r, 80));
    try {
      const STEPS = 60;
      const FPS = 12;
      const frameBytes: Uint8Array[] = [];
      for (let i = 0; i <= STEPS; i++) {
        drawPanFrame(canvas, img, modeRef.current, i / STEPS);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
        frameBytes.push(bytes);
      }
      drawPanFrame(canvas, img, modeRef.current, 0);
      // Container: "PAN1" + per frame [uint32le length][JPEG bytes].
      let total = 4;
      for (const f of frameBytes) total += 4 + f.length;
      const container = new Uint8Array(total);
      container.set([0x50, 0x41, 0x4e, 0x31], 0);
      let off = 4;
      const view = new DataView(container.buffer);
      for (const f of frameBytes) {
        view.setUint32(off, f.length, true);
        off += 4;
        container.set(f, off);
        off += f.length;
      }
      const blob = new Blob([container], {
        type: "application/octet-stream",
      });
      const chunkPaths: string[] = [];
      const CHUNK = 512 * 1024;
      for (let o = 0; o < blob.size; o += CHUNK) {
        const part = blob.slice(o, Math.min(blob.size, o + CHUNK));
        const bytes = new Uint8Array(await part.arrayBuffer());
        const { path } = await api.storeUploadChunk({
          dataBase64: bytesToBase64(bytes),
          ext: "bin",
        });
        chunkPaths.push(path);
      }
      const data = await api.assemblePanVideo({
        projectId: props.projectId,
        chunkPaths,
        fps: FPS,
      });
      props.onDone({ blobKey: data.blobKey, url: data.url });
    } catch (e) {
      const msg = errText(e);
      setFailure(
        /[一-鿿]/.test(msg) ? msg : "出片没完成，请重试",
      );
    } finally {
      setRecording(false);
      const c = canvasRef.current;
      const im = imgRef.current;
      if (c && im) drawPanFrame(c, im, modeRef.current, 0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3">
      <div className="flex max-h-full w-full max-w-2xl flex-col overflow-y-auto rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-base font-semibold">推镜出片 · {props.title}</h2>
          <button
            type="button"
            aria-label="关闭推镜出片"
            className="h-9 w-9 rounded-md text-lg text-[var(--dim)] hover:bg-[var(--surface-alt)]"
            onClick={props.onClose}
          >
            ✕
          </button>
        </div>
        <div className="px-4 py-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            只移动镜头、不重画人物：这段视频的每一帧都是下面这张图本身的像素，所以脸和服装不可能漂。适合视频生成被拒、或生成出来人不像时兜底出片。推镜只能推单张场景图：多格角色卡绝不整卡推镜。
          </p>
          {props.sourceNote && (
            <p className="mt-2 rounded-md border border-[var(--teal)] bg-[#16211c] px-3 py-2 text-sm leading-relaxed text-[var(--teal)]" role="status">
              本次推镜画面：{props.sourceNote}
            </p>
          )}
          <canvas
            ref={canvasRef}
            width={PAN_W}
            height={PAN_H}
            className="mt-3 w-full rounded-md border border-[var(--border)] bg-black"
            aria-label="推镜预览画面"
          />
          {failure && (
            <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-3">
            <div className="flex gap-1.5" role="group" aria-label="镜头运动">
              {PAN_MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className={`h-9 rounded-full px-3.5 text-sm ${mode === m.key ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
                  disabled={recording}
                  onClick={() => setMode(m.key)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[var(--dim)]">时长约 5 秒</span>
          </div>
          <div className="flex flex-wrap gap-2 pt-3 pb-1">
            <button
              type="button"
              className="h-10 rounded-md border border-[var(--border)] px-4 text-sm disabled:opacity-45"
              disabled={!ready || recording}
              onClick={() => void togglePlay()}
            >
              {playing ? "停止预览" : "预览"}
            </button>
            <button
              type="button"
              className="h-10 flex-1 rounded-md bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
              disabled={!ready || recording || playing}
              onClick={() => void record()}
            >
              {recording ? "正在录制出片…" : "录制出片并放到画布"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 视频配乐（浏览器本地合成） ---------------- */

export interface MusicCandidate {
  label: string;
  url: string;
}

/** Score a video with a music track. The mix happens entirely in the
 *  browser (canvas re-render + Web Audio mixdown into a MediaRecorder),
 *  so it works on any video on the canvas — generated or uploaded — and
 *  never round-trips through a model. Music sources: audio nodes on the
 *  canvas (wired ones first), audio assets in the library, or a fresh
 *  upload right here. */
export function MusicOverlay(props: {
  projectId: string;
  videoTitle: string;
  videoUrl: string;
  candidates: MusicCandidate[];
  onDone: (video: { blobKey: string; url: string }) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [extra, setExtra] = useState<MusicCandidate[]>([]);
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  const [musicVolume, setMusicVolume] = useState(0.8);
  const [keepOriginal, setKeepOriginal] = useState(false);
  const [originalVolume, setOriginalVolume] = useState(0.5);
  const [mixing, setMixing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const audioAssets = useQuery({
    queryKey: ["assets", props.projectId],
    queryFn: () => api.listAssets({ projectId: props.projectId, limit: 100 }),
  });
  const assetCandidates: MusicCandidate[] = (
    audioAssets.data?.assets ?? []
  )
    .filter((a) => a.kind === "audio")
    .map((a) => ({ label: a.prompt || "音频素材", url: a.url }));

  const allCandidates = [...extra, ...props.candidates, ...assetCandidates];
  const seen = new Set<string>();
  const candidates = allCandidates.filter((c) => {
    if (seen.has(c.url)) return false;
    seen.add(c.url);
    return true;
  });
  const activeUrl = selectedUrl ?? candidates[0]?.url ?? null;

  const uploadMusic = useMutation({
    mutationFn: async (file: File) => {
      const data = await uploadBlobChunked(
        file,
        props.projectId,
        "audio",
        file.name,
      );
      return { data, name: file.name };
    },
    onSuccess: ({ data, name }) => {
      setFailure(null);
      setExtra((prev) => [{ label: name, url: data.url }, ...prev]);
      setSelectedUrl(data.url);
      queryClient.invalidateQueries({
        queryKey: ["assets", props.projectId],
      });
    },
    onError: (e) => setFailure(errText(e)),
  });

  const mix = async () => {
    if (!activeUrl || mixing) return;
    setFailure(null);
    setMixing(true);
    setProgress(0);
    try {
      const blob = await mixVideoWithMusic({
        videoUrl: props.videoUrl,
        musicUrl: activeUrl,
        musicVolume,
        keepOriginalAudio: keepOriginal,
        originalVolume,
        onProgress: (f) => setProgress(f),
      });
      const data = await uploadBlobChunked(
        blob,
        props.projectId,
        "video",
        `配乐 · ${props.videoTitle}`,
      );
      props.onDone({ blobKey: data.blobKey, url: data.url });
    } catch (e) {
      const msg = errText(e);
      setFailure(
        /[一-鿿]/.test(msg)
          ? msg
          : "合成没完成，请重试；合成时请保持页面停留在前台",
      );
    } finally {
      setMixing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3">
      <div className="flex max-h-full w-full max-w-2xl flex-col overflow-y-auto rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-base font-semibold">视频配乐 · {props.videoTitle}</h2>
          <button
            type="button"
            aria-label="关闭配乐"
            className="h-9 w-9 rounded-md text-lg text-[var(--dim)] hover:bg-[var(--surface-alt)]"
            onClick={props.onClose}
          >
            ✕
          </button>
        </div>
        <div className="px-4 py-3">
          <p className="text-sm leading-relaxed text-[var(--dim)]">
            在浏览器本地合成：画面逐帧重录，音乐混进音轨，生成一条新的带配乐视频放到画布上，原视频不动。音乐比视频短会自动循环，长了会在片尾截断。合成按视频实时时长进行，请保持页面在前台。
          </p>
          <video
            src={props.videoUrl}
            controls
            playsInline
            className="mt-3 max-h-56 w-full rounded-md border border-[var(--border)] bg-black object-contain"
            aria-label="要配乐的视频预览"
          />
          <div className="pt-3">
            <span className="text-sm font-medium">选配乐</span>
            {candidates.length === 0 && (
              <p className="pt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                画布和素材库里还没有音频。先上传一首音乐，或在视频节点上用「提取音频」把别的视频的音轨抽成音频。
              </p>
            )}
            <div className="flex flex-col gap-1.5 pt-2">
              {candidates.map((c) => (
                <label
                  key={c.url}
                  className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-sm ${
                    activeUrl === c.url
                      ? "border-[var(--accent)] bg-[var(--surface-alt)]"
                      : "border-[var(--border)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="music-source"
                    className="h-4 w-4 shrink-0"
                    checked={activeUrl === c.url}
                    onChange={() => setSelectedUrl(c.url)}
                  />
                  <span className="min-w-0 flex-1 truncate">{c.label}</span>
                  <audio
                    src={c.url}
                    controls
                    className="h-8 w-40 shrink-0"
                    aria-label={`试听${c.label}`}
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              className="mt-2 h-9 rounded-md border border-[var(--accent)] px-3 text-sm text-[var(--accent)] disabled:opacity-45"
              disabled={uploadMusic.isPending || mixing}
              onClick={() => fileRef.current?.click()}
            >
              {uploadMusic.isPending ? "正在上传…" : "上传一首音乐"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/aac,audio/webm"
              className="hidden"
              aria-label="上传音乐文件作配乐"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadMusic.mutate(f);
                e.target.value = "";
              }}
            />
          </div>
          <div className="flex flex-col gap-2.5 pt-4">
            <label className="flex items-center gap-3 text-sm">
              <span className="w-20 shrink-0">音乐音量</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                aria-label="音乐音量"
                className="min-w-0 flex-1"
                value={musicVolume}
                disabled={mixing}
                onChange={(e) => setMusicVolume(Number(e.target.value))}
              />
              <span className="font-mono-x w-10 text-right text-xs text-[var(--dim)]">
                {Math.round(musicVolume * 100)}%
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={keepOriginal}
                disabled={mixing}
                onChange={(e) => setKeepOriginal(e.target.checked)}
              />
              保留视频原声（台词 / 环境声）一起混
            </label>
            {keepOriginal && (
              <label className="flex items-center gap-3 text-sm">
                <span className="w-20 shrink-0">原声音量</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  aria-label="原声音量"
                  className="min-w-0 flex-1"
                  value={originalVolume}
                  disabled={mixing}
                  onChange={(e) => setOriginalVolume(Number(e.target.value))}
                />
                <span className="font-mono-x w-10 text-right text-xs text-[var(--dim)]">
                  {Math.round(originalVolume * 100)}%
                </span>
              </label>
            )}
          </div>
          {failure && (
            <p className="pt-3 text-sm text-[var(--danger)]">{failure}</p>
          )}
          {mixing && (
            <div className="pt-3">
              <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]">
                <div
                  className="h-full bg-[var(--accent)] transition-[width]"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <p className="pt-1.5 text-xs text-[var(--dim)]">
                正在合成… {Math.round(progress * 100)}%（按视频时长实时合成中）
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-2 pb-1 pt-4">
            <button
              type="button"
              className="h-10 rounded-md border border-[var(--border)] px-4 text-sm disabled:opacity-45"
              disabled={mixing}
              onClick={props.onClose}
            >
              取消
            </button>
            <button
              type="button"
              className="h-10 flex-1 rounded-md bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
              disabled={!activeUrl || mixing}
              onClick={() => void mix()}
            >
              {mixing ? "正在合成配乐…" : "合成配乐视频"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 媒体插件（四插件总入口） ----------------
   视频抽帧 / 音频提取 / 逆推提示词（四档）/ 视频配乐的统一入口：四个插件
   本来只藏在图片、视频节点底部的小按钮行里（节点没媒体时根本不出现），
   用户在画布上找不到。这里把四个插件按名列全：选目标节点 → 点按钮，
   走的还是 App 里同一批处理函数，结果照样落成画布上的新节点。 */

function PluginNodePicker(props: {
  label: string;
  nodes: CanvasNode[];
  value: string;
  onChange: (id: string) => void;
  emptyHint: string;
  addLabel: string;
  onAdd: () => void;
}) {
  if (props.nodes.length === 0) {
    return (
      <div className="pt-2">
        <p className="text-xs leading-relaxed text-[var(--dim)]">
          {props.emptyHint}
        </p>
        <button
          type="button"
          className="mt-2 h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)]"
          onClick={props.onAdd}
        >
          {props.addLabel}
        </button>
      </div>
    );
  }
  return (
    <div className="pt-2">
      <label className="block text-xs text-[var(--dim)]" htmlFor={props.label}>
        {props.label}
      </label>
      <select
        id={props.label}
        className="mt-1 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      >
        {props.nodes.map((n) => (
          <option key={n.id} value={n.id}>
            {n.title || "未命名"}
          </option>
        ))}
      </select>
    </div>
  );
}

function PluginActionButton(props: {
  label: string;
  title: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="h-9 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
      disabled={props.disabled}
      title={props.title}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}

export function PluginsPanel(props: {
  nodes: CanvasNode[];
  selectedId: string | null;
  onExtractFrame: (node: CanvasNode, timeSec: number, label: string) => void;
  onExtractFrameSheet: (node: CanvasNode) => void;
  onExtractAudio: (node: CanvasNode) => void;
  onReverseTimeline: (node: CanvasNode) => void;
  onScoreVideo: (node: CanvasNode) => void;
  onReversePromptTier: (node: CanvasNode, tier: ReverseTier) => void;
  onAddNode: (type: NodeType) => void;
  /** Put a plugin on the canvas as its own draggable plugin node. */
  onAddPluginNode: (kind: PluginKind) => void;
  onClose: () => void;
}) {
  const videos = props.nodes.filter(
    (n) => n.type === "video" && n.url && n.mediaKind === "video",
  );
  const images = props.nodes.filter(
    (n) => n.type === "image" && n.url && n.mediaKind === "image",
  );
  const [videoId, setVideoId] = useState<string | null>(null);
  const [imageId, setImageId] = useState<string | null>(null);
  const [frameStart, setFrameStart] = useState(0);
  const [frameEnd, setFrameEnd] = useState("");

  // Selecting a media node on the canvas retargets the panel to it (only
  // when the selection actually changes — a manual dropdown pick is not
  // overridden by unrelated graph updates).
  const lastSelRef = useRef<string | null>(null);
  useEffect(() => {
    if (props.selectedId === lastSelRef.current) return;
    lastSelRef.current = props.selectedId;
    const sel = props.nodes.find((n) => n.id === props.selectedId);
    if (!sel?.url) return;
    if (sel.type === "video" && sel.mediaKind === "video") setVideoId(sel.id);
    if (sel.type === "image" && sel.mediaKind === "image") setImageId(sel.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.selectedId]);

  const video = videos.find((v) => v.id === videoId) ?? videos[0] ?? null;
  const image = images.find((v) => v.id === imageId) ?? images[0] ?? null;
  const videoBusy = video?.status === "busy" || video?.status === "queued";
  const imageBusy = image?.status === "busy" || image?.status === "queued";

  const endIsTail = frameEnd.trim() === "";
  const endSec = endIsTail
    ? Number.POSITIVE_INFINITY
    : Math.max(0, Number(frameEnd) || 0);
  const endLabel = endIsTail ? "尾帧 片尾" : `尾帧 ${endSec.toFixed(1)}s`;

  const sectionCls =
    "rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3";
  const descCls = "pt-1 text-xs leading-relaxed text-[var(--dim)]";
  const rowCls = "flex flex-wrap gap-1.5 pt-2.5";

  return (
    <PanelShell title="媒体插件" onClose={props.onClose}>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 pb-safe">
        <section className={sectionCls} aria-label="把插件放到画布上">
          <h3 className="text-sm font-semibold">把插件放到画布上</h3>
          <p className={descCls}>
            四个插件本身就是画布节点，和提示词 / 图片 / 视频节点一样能拖动、连线、删除。把下面的插件卡拖到画布上放下即可；手机上拖不动时，点卡上的「放到画布」也一样。放好后，把视频 /
            图片节点连到插件节点的左侧圆点，或在插件节点里直接选目标，点节点里的按钮运行，结果落成新节点。
          </p>
          <div className="space-y-2 pt-2.5">
            {PLUGIN_KINDS.map((kind) => (
              <div
                key={kind}
                draggable
                title="拖到画布上放下，或点「放到画布」"
                className="flex cursor-grab items-center gap-2 rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-3 py-2 active:cursor-grabbing"
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-wxhb-plugin", kind);
                  e.dataTransfer.effectAllowed = "copy";
                }}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: PLUGIN_META[kind].color }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    {PLUGIN_META[kind].label}
                  </span>
                  <span className="block truncate text-xs text-[var(--dim)]">
                    拖进画布，像普通节点一样用
                  </span>
                </span>
                <button
                  type="button"
                  className="h-9 shrink-0 rounded-full border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  aria-label={`把${PLUGIN_META[kind].label}放到画布`}
                  onClick={() => props.onAddPluginNode(kind)}
                >
                  放到画布
                </button>
              </div>
            ))}
          </div>
        </section>

        <p className="text-xs leading-relaxed text-[var(--dim)]">
          不放节点、直接运行也可以：下面选好目标节点点按钮，结果会落成画布上的新节点（和在节点上点小按钮、和用插件节点是同一条通道）。抽帧、提取音频、配乐在浏览器本地完成，不走模型；逆推提示词由
          Muse 看图/看帧后写出。
        </p>

        <section className={sectionCls} aria-label="视频抽帧">
          <h3 className="text-sm font-semibold">插件一 · 视频抽帧</h3>
          <p className={descCls}>
            取任意区间的首帧、尾帧各成一张图片；或生成抽帧表——按时长自动分格、每格不超过
            1 秒，一张图看完整个视频的走向。
          </p>
          <PluginNodePicker
            label="抽帧目标视频"
            nodes={videos}
            value={video?.id ?? ""}
            onChange={setVideoId}
            emptyHint="画布上还没有带视频的视频节点。先新建一个视频节点生成一段视频，或在「素材」里把已有视频放上画布，再回来抽帧。"
            addLabel="新建视频节点"
            onAdd={() => props.onAddNode("video")}
          />
          {video && (
            <>
              <div className="flex flex-wrap items-center gap-1.5 pt-2.5 text-xs text-[var(--dim)]">
                <label className="flex items-center gap-1">
                  起
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    aria-label="抽帧区间起始秒"
                    className="font-mono-x h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-xs outline-none"
                    value={frameStart}
                    onChange={(e) =>
                      setFrameStart(Math.max(0, Number(e.target.value) || 0))
                    }
                  />
                  秒
                </label>
                <label className="flex items-center gap-1">
                  止
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    aria-label="抽帧区间结束秒"
                    placeholder="片尾"
                    className="font-mono-x h-8 w-16 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-xs outline-none"
                    value={frameEnd}
                    onChange={(e) => setFrameEnd(e.target.value)}
                  />
                  秒（留空＝片尾）
                </label>
              </div>
              <div className={rowCls}>
                <PluginActionButton
                  label="取首帧"
                  title="取抽帧区间起点那一帧，变成一张图片节点（浏览器本地抽帧）"
                  disabled={videoBusy}
                  onClick={() =>
                    props.onExtractFrame(
                      video,
                      frameStart,
                      `首帧 ${frameStart.toFixed(1)}s`,
                    )
                  }
                />
                <PluginActionButton
                  label="取尾帧"
                  title="取抽帧区间终点那一帧，变成一张图片节点；止秒留空就是视频片尾"
                  disabled={videoBusy}
                  onClick={() => props.onExtractFrame(video, endSec, endLabel)}
                />
                <PluginActionButton
                  label="抽帧表"
                  title="按时长自动分格、每格不超过 1 秒，拼成一张抽帧表图片——整个视频的走向一张图看完"
                  disabled={videoBusy}
                  onClick={() => props.onExtractFrameSheet(video)}
                />
              </div>
              {video.statusNote && (
                <p className="pt-2 text-xs leading-relaxed text-[var(--dim)]">
                  {video.statusNote}
                </p>
              )}
            </>
          )}
        </section>

        <section className={sectionCls} aria-label="音频提取">
          <h3 className="text-sm font-semibold">插件二 · 音频提取</h3>
          <p className={descCls}>
            把视频的音轨单独抽出来，变成一个可以播放、下载、拿去配乐的音频节点。纯浏览器解码，不走模型；视频没有音轨时会如实报错。
          </p>
          <PluginNodePicker
            label="提取目标视频"
            nodes={videos}
            value={video?.id ?? ""}
            onChange={setVideoId}
            emptyHint="画布上还没有带视频的视频节点。先新建一个视频节点生成一段视频，或在「素材」里把已有视频放上画布，再回来提取音频。"
            addLabel="新建视频节点"
            onAdd={() => props.onAddNode("video")}
          />
          {video && (
            <div className={rowCls}>
              <PluginActionButton
                label="提取音频"
                title="把这段视频的音轨单独抽出来，变成一个音频节点。纯浏览器解码，不走模型"
                disabled={videoBusy}
                onClick={() => props.onExtractAudio(video)}
              />
            </div>
          )}
        </section>

        <section className={sectionCls} aria-label="逆推提示词">
          <h3 className="text-sm font-semibold">插件三 · 逆推提示词（四档）</h3>
          <p className={descCls}>
            图片三档：简洁中文（一条短提示词）、完整中文（主体、场景、构图、光线、风格全覆盖）、英文详细（可直接粘贴到任何生图模型）。第四档对视频：抽帧表逆推——按秒切分的时间轴，每秒发生了什么、镜头怎么动、光线怎么变，一条一条列出来。
          </p>
          <PluginNodePicker
            label="逆推目标图片"
            nodes={images}
            value={image?.id ?? ""}
            onChange={setImageId}
            emptyHint="画布上还没有图片节点。先新建一个图片节点生成或放一张图，再回来逆推它的提示词。"
            addLabel="新建图片节点"
            onAdd={() => props.onAddNode("image")}
          />
          {image && (
            <div className={rowCls}>
              {(
                [
                  ["concise", "简洁中文"],
                  ["full", "完整中文"],
                  ["english", "英文详细"],
                ] as [ReverseTier, string][]
              ).map(([tier, label]) => (
                <PluginActionButton
                  key={tier}
                  label={label}
                  title={`逆推提示词 · ${REVERSE_TIER_LABELS[tier]}档`}
                  disabled={imageBusy}
                  onClick={() => props.onReversePromptTier(image, tier)}
                />
              ))}
            </div>
          )}
          <PluginNodePicker
            label="时间轴逆推目标视频"
            nodes={videos}
            value={video?.id ?? ""}
            onChange={setVideoId}
            emptyHint="画布上还没有带视频的视频节点，时间轴逆推需要一段视频。"
            addLabel="新建视频节点"
            onAdd={() => props.onAddNode("video")}
          />
          {video && (
            <div className={rowCls}>
              <PluginActionButton
                label="抽帧表逆推（时间轴）"
                title="浏览器按秒抽帧，Muse 逐秒逆推成时间轴——每秒发生了什么、镜头怎么动、光线怎么变，一条一条列出来"
                disabled={videoBusy}
                onClick={() => props.onReverseTimeline(video)}
              />
            </div>
          )}
        </section>

        <section className={sectionCls} aria-label="视频配乐">
          <h3 className="text-sm font-semibold">插件四 · 视频配乐</h3>
          <p className={descCls}>
            给视频配上音乐：选一段音频（画布上的音频节点、素材库音频，或现场上传），可调音乐与原声音量，在浏览器本地合成一条带配乐的新视频，原视频不动。
          </p>
          <PluginNodePicker
            label="配乐目标视频"
            nodes={videos}
            value={video?.id ?? ""}
            onChange={setVideoId}
            emptyHint="画布上还没有带视频的视频节点。先新建一个视频节点生成一段视频，或在「素材」里把已有视频放上画布，再回来配乐。"
            addLabel="新建视频节点"
            onAdd={() => props.onAddNode("video")}
          />
          {video && (
            <div className={rowCls}>
              <PluginActionButton
                label="打开配乐合成"
                title="选一段音频作为配乐，在浏览器本地合成成一条带配乐的新视频"
                disabled={videoBusy}
                onClick={() => props.onScoreVideo(video)}
              />
            </div>
          )}
        </section>
      </div>
    </PanelShell>
  );
}

/* ---------------- 制片厂（三个开源工作流接入） ----------------
提示词搭建器（muse-video-prompt-skill 六段式）/ 六角色虚拟剧组
（muse-video-skill，导演模式的扩展）/ 短片制片流水线
（Muse-animated-short-film：故事圣经 → 关键帧 → mega prompt → VO →
成片组装）。多段拼接、抽帧、配乐、人物一致性都复用画布既有能力，
这里只补缺的环节，不并存第二套。 */

export function StudioPanel(props: {
projectId: string;
nodes: CanvasNode[];
selectedNode: CanvasNode | null;
onInsertText: (text: string, title?: string) => void;
onFillVideoNode: (nodeId: string, prompt: string, dialogue: string) => void;
onLayoutShortFilm: (film: ShortFilmPlan) => void;
onFilmAssembled: (film: {
blobKey: string;
url: string;
title: string;
clips: number;
durationSec: number | null;
}) => void;
onClose: () => void;
}) {
const [tab, setTab] = useState<"builder" | "crew" | "film">("builder");
return (
<PanelShell title="制片厂" onClose={props.onClose}>
<div className="flex gap-1 border-b border-[var(--border)] px-3 py-2" role="tablist" aria-label="制片厂工具">
{(
[
["builder", "提示词搭建器"],
["crew", "虚拟剧组"],
["film", "短片制片"],
] as const
).map(([key, label]) => (
<button
key={key}
type="button"
role="tab"
aria-selected={tab === key}
className={`h-9 rounded-md px-3 text-sm ${tab === key? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]": "text-[var(--dim)] hover:bg-[var(--surface-alt)]"}`}
onClick={() => setTab(key)}
>
{label}
</button>
))}
</div>
<div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
{tab === "builder" && (
<PromptBuilderSection
selectedNode={props.selectedNode}
onInsertText={props.onInsertText}
onFillVideoNode={props.onFillVideoNode}
/>
)}
{tab === "crew" && <CrewSection selectedNode={props.selectedNode} onInsertText={props.onInsertText} />}
{tab === "film" && (
<ShortFilmSection
projectId={props.projectId}
nodes={props.nodes}
onLayoutShortFilm={props.onLayoutShortFilm}
onFilmAssembled={props.onFilmAssembled}
/>
)}
</div>
<div className="border-t border-[var(--border)] px-4 py-2.5 pb-safe text-[11px] leading-relaxed text-[var(--dim)]">
接入来源：muse-video-prompt-skill（六段式提示词）、Muse-animated-short-film（短片制片流水线）、muse-video-skill（虚拟剧组）三个开源工作流的有效部分，已融进画布现有结构；useapi/muse-api 未接入——它是第三方付费 API 包装（需把账号交第三方托管），画布原生生成已有批量生成与 FFmpeg 拼接。
</div>
</PanelShell>
);
}

function PromptBuilderSection(props: {
selectedNode: CanvasNode | null;
onInsertText: (text: string, title?: string) => void;
onFillVideoNode: (nodeId: string, prompt: string, dialogue: string) => void;
}) {
const [variantKey, setVariantKey] = useState("six");
const variant =
PROMPT_BUILDER_VARIANTS.find((v) => v.key === variantKey)??
PROMPT_BUILDER_VARIANTS[0]!;
const [values, setValues] = useState<Record<string, string>>({});
const [note, setNote] = useState<string | null>(null);
const get = (key: string) =>
key === "limits" && values[key] === undefined
? BUILDER_DEFAULT_LIMITS
: (values[key]?? "");
const composed = variant.sections
.map((s) => {
const v = get(s.key).trim();
return v? `${v}`: "";
})
.filter(Boolean)
.join("\n");
const dialogue = get("dialogue").trim();
const selectedVideo =
props.selectedNode?.type === "video"? props.selectedNode: null;
return (
<div>
<p className="text-sm leading-relaxed text-[var(--dim)]">
六段式电影级提示词搭建器：逐段填，拼出来的提示词结构完整、可复用。引用角色时写模板库的资产 ID（如 CHR-XXXXXX），形象由角色卡锁定，不用文字转述外貌。
</p>
<label className="mt-3 block text-sm font-medium" htmlFor="builder-variant">
模板
</label>
<select
id="builder-variant"
className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
value={variantKey}
onChange={(e) => setVariantKey(e.target.value)}
>
{PROMPT_BUILDER_VARIANTS.map((v) => (
<option key={v.key} value={v.key}>
{v.label}
</option>
))}
</select>
<p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">{variant.note}</p>
{variant.sections.map((s) => (
<div key={s.key}>
<label className="mt-3 block text-sm font-medium" htmlFor={`builder-${s.key}`}>
{s.label}
</label>
<textarea
id={`builder-${s.key}`}
className="mt-1.5 min-h-16 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
placeholder={s.placeholder}
value={get(s.key)}
rows={2}
onChange={(e) =>
setValues((prev) => ({...prev, [s.key]: e.target.value}))
}
/>
</div>
))}
<p className="mt-3 text-sm font-medium">拼好的提示词</p>
<div className="mt-1.5 max-h-56 overflow-y-auto rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5">
<p className="text-sm leading-relaxed whitespace-pre-wrap">
{composed || "（先填任意一段，这里会实时拼出完整提示词）"}
</p>
</div>
{note && (
<p className="pt-2 text-sm text-[var(--teal)]" role="status">
{note}
</p>
)}
<div className="flex flex-wrap gap-2 pt-3">
<button
type="button"
className="h-10 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
disabled={!composed}
onClick={() => {
props.onInsertText(composed, `提示词 · ${variant.label}`);
setNote("已放到画布成为提示词节点，连到视频节点即可生成。");
}}
>
放到画布（提示词节点）
</button>
<button
type="button"
className="h-10 rounded-md border border-[var(--accent)] px-3 text-sm text-[var(--accent)] disabled:opacity-45"
disabled={!composed ||!selectedVideo}
title={selectedVideo? "把提示词填进选中的视频节点，对白段同时填进台词栏": "先在画布上选中一个视频节点"}
onClick={() => {
if (!selectedVideo) return;
props.onFillVideoNode(selectedVideo.id, composed, dialogue);
setNote(`已填入视频节点「${selectedVideo.title}」${dialogue? "，对白已进台词栏": ""}。`);
}}
>
填入选中的视频节点
</button>
</div>
{!selectedVideo && (
<p className="pt-2 text-xs leading-relaxed text-[var(--dim)]">
在画布上点选一个视频节点后，可直接把拼好的提示词（和对白）填进它。
</p>
)}
</div>
);
}

function CrewSection(props: {
selectedNode: CanvasNode | null;
onInsertText: (text: string, title?: string) => void;
}) {
const [role, setRole] = useState<CrewRole>("director");
const [task, setTask] = useState("");
const [context, setContext] = useState("");
const [output, setOutput] = useState<{ text: string; roleUsed: string} | null>(null);
const [review, setReview] = useState<{ verdict: string; text: string} | null>(null);
const [rounds, setRounds] = useState(0);
const [failure, setFailure] = useState<string | null>(null);

const consult = useMutation({
mutationFn: (input: {
role: CrewRole;
mode: "create" | "review";
task: string;
context: string;
}) => api.crewConsult(input),
onError: (e) => setFailure(errText(e)),
});

const runCreate = () => {
if (task.trim().length < 2) {
setFailure("先写清要这位剧组成员做的事");
return;
}
setFailure(null);
setReview(null);
setRounds(0);
consult.mutate(
{ role, mode: "create", task: task.trim(), context: context.trim()},
{ onSuccess: (d) => setOutput({ text: d.text, roleUsed: d.roleUsed})},
);
};

const runReview = () => {
if (!output) return;
setFailure(null);
consult.mutate(
{ role: "director", mode: "review", task: output.text, context: task.trim()},
{
onSuccess: (d) => {
setReview({ verdict: d.verdict?? "revise", text: d.text});
setRounds((r) => r + 1);
},
},
);
};

const runRevise = () => {
if (!output ||!review) return;
setFailure(null);
consult.mutate(
{
role,
mode: "create",
task: task.trim(),
context: [context.trim(), `导演审核意见（必须逐条落实）：\n${review.text}`]
.filter(Boolean)
.join("\n\n"),
},
{
onSuccess: (d) => {
setOutput({ text: d.text, roleUsed: d.roleUsed});
setReview(null);
},
},
);
};

const roleMeta = CREW_ROLES.find((r) => r.key === role)?? CREW_ROLES[0]!;
return (
<div>
<p className="text-sm leading-relaxed text-[var(--dim)]">
六角色虚拟剧组是导演模式的扩展：每位成员有独立人设、按需调用；每个阶段的产出送导演审核，导演给通过/修改结论，每阶段至多 2 轮。
</p>
<div className="flex flex-wrap gap-1.5 pt-3" role="group" aria-label="选择剧组角色">
{CREW_ROLES.map((r) => (
<button
key={r.key}
type="button"
aria-pressed={role === r.key}
className={`h-9 rounded-full border px-3 text-sm ${role === r.key? "font-semibold": "text-[var(--dim)]"}`}
style={
role === r.key
? { borderColor: r.color, color: r.color}
: { borderColor: "var(--border)"}
}
onClick={() => setRole(r.key)}
>
{r.name}
</button>
))}
</div>
<p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">{roleMeta.blurb}</p>
<label className="mt-3 block text-sm font-medium" htmlFor="crew-task">
交给{roleMeta.name}的任务
</label>
<textarea
id="crew-task"
className="mt-1.5 min-h-24 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
placeholder="如：为这支 30 秒护手霜广告写三场节拍，主角是 CHR 资产的女主…"
value={task}
{...FIELDS.crewConsult.task}
rows={4}
onChange={(e) => setTask(e.target.value)}
/>
<label className="mt-3 block text-sm font-medium" htmlFor="crew-context">
背景（可选）
</label>
<textarea
id="crew-context"
className="mt-1.5 min-h-16 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
placeholder="产品信息、已定下的风格、上一阶段的产出…"
value={context}
{...FIELDS.crewConsult.context}
rows={3}
onChange={(e) => setContext(e.target.value)}
/>
{props.selectedNode && props.selectedNode.text.trim() && (
<button
type="button"
className="mt-2 h-8 rounded-md border border-[var(--border)] px-2.5 text-xs text-[var(--dim)]"
onClick={() => setContext(props.selectedNode!.text)}
>
用选中节点「{props.selectedNode.title}」的内容作背景
</button>
)}
{failure && <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>}
<button
type="button"
className="mt-3 h-10 w-full rounded-md bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
disabled={consult.isPending}
onClick={runCreate}
>
{consult.isPending &&!output? "剧组工作中…": `让${roleMeta.name}产出`}
</button>
{output && (
<div className="pt-4">
<p className="text-sm font-semibold">{output.roleUsed}的产出</p>
<div className="mt-1.5 max-h-72 overflow-y-auto rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5">
<p className="text-sm leading-relaxed whitespace-pre-wrap">{output.text}</p>
</div>
<div className="flex flex-wrap gap-2 pt-2.5">
<button
type="button"
className="h-9 rounded-md border border-[var(--accent)] px-3 text-sm text-[var(--accent)] disabled:opacity-45"
disabled={consult.isPending || rounds >= 2}
title={rounds >= 2? "本阶段已审核 2 轮（上限）": "把这份产出送给导演审核"}
onClick={runReview}
>
送导演审核{rounds > 0? `（已审 ${rounds}/2 轮）`: ""}
</button>
<button
type="button"
className="h-9 rounded-md border border-[var(--border)] px-3 text-sm"
onClick={() =>
props.onInsertText(output.text, `${output.roleUsed}产出`)
}
>
放到画布
</button>
</div>
{rounds >= 2 &&!review && (
<p className="pt-2 text-xs leading-relaxed text-[var(--dim)]">
本阶段已达 2 轮审核上限：按制片规则就此定稿，或改任务重新产出再审。
</p>
)}
{review && (
<div className="pt-3">
<p className="text-sm font-semibold">
导演审核：
<span className={review.verdict === "pass"? "text-[var(--teal)]": "text-[var(--danger)]"}>
{review.verdict === "pass"? "通过": "需要修改"}
</span>
<span className="pl-2 text-xs font-normal text-[var(--dim)]">
第 {rounds}/2 轮
</span>
</p>
<div className="mt-1.5 max-h-60 overflow-y-auto rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5">
<p className="text-sm leading-relaxed whitespace-pre-wrap">{review.text}</p>
</div>
{review.verdict!== "pass" && rounds < 2 && (
<button
type="button"
className="mt-2.5 h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
disabled={consult.isPending}
onClick={runRevise}
>
按导演意见让{roleMeta.name}修订
</button>
)}
{review.verdict!== "pass" && rounds >= 2 && (
<p className="pt-2 text-xs leading-relaxed text-[var(--dim)]">
已审满 2 轮仍未通过：按制片规则到此为止，请人工定夺或改任务重来，不再自动循环。
</p>
)}
</div>
)}
</div>
)}
</div>
);
}

function ShortFilmSection(props: {
projectId: string;
nodes: CanvasNode[];
onLayoutShortFilm: (film: ShortFilmPlan) => void;
onFilmAssembled: (film: {
blobKey: string;
url: string;
title: string;
clips: number;
durationSec: number | null;
}) => void;
}) {
const [idea, setIdea] = useState("");
const [sceneCount, setSceneCount] = useState(3);
const [aspect, setAspect] = useState<"portrait" | "landscape" | "square">("portrait");
const [styleTitle, setStyleTitle] = useState("");
const [film, setFilm] = useState<ShortFilmPlan | null>(null);
const [failure, setFailure] = useState<string | null>(null);
const [laidOut, setLaidOut] = useState(false);
const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

const plan = useMutation({
mutationFn: () => {
const style = SHORT_DRAMA_STYLES.find((s) => s.title === styleTitle);
return api.planShortFilm({
idea: idea.trim(),
sceneCount,
aspect,
styleText: style?.prompt?? "",
projectId: props.projectId,
});
},
onSuccess: (d) => {
setFailure(null);
setFilm(d.film);
setLaidOut(false);
},
onError: (e) => setFailure(errText(e)),
});

const copyText = async (text: string, idx: number) => {
try {
await navigator.clipboard.writeText(text);
setCopiedIdx(idx);
} catch {
setFailure("复制失败，请长按文本手动复制");
}
};

return (
<div>
<p className="text-sm leading-relaxed text-[var(--dim)]">
一条龙制片：故事圣经（logline、人物锁定、每场节拍）→ 关键帧 K1..K(N+1)（match-cut：每场尾帧即下场首帧）→ 每场一条 mega prompt → 视频 → 带时间戳旁白 VO → 成片组装。全程执行写实律与画幅锁；视频生成、配乐与拼接复用画布既有通道。
</p>
<label className="mt-3 block text-sm font-medium" htmlFor="film-idea">
短片创意 / 故事
</label>
<textarea
id="film-idea"
className="mt-1.5 min-h-28 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]"
placeholder="一句话或一小段故事：谁、在哪、发生了什么、想要的情绪落点…"
value={idea}
{...FIELDS.planShortFilm.idea}
rows={5}
onChange={(e) => setIdea(e.target.value)}
/>
<div className="flex gap-2 pt-3">
<div className="flex-1">
<label className="block text-sm font-medium" htmlFor="film-scenes">
场数
</label>
<select
id="film-scenes"
className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
value={sceneCount}
onChange={(e) => setSceneCount(Number(e.target.value))}
>
{[2, 3, 4, 5, 6].map((n) => (
<option key={n} value={n}>
{n} 场（{n + 1} 张关键帧）
</option>
))}
</select>
</div>
<div className="flex-1">
<label className="block text-sm font-medium" htmlFor="film-aspect">
画幅（全片锁死）
</label>
<select
id="film-aspect"
className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
value={aspect}
onChange={(e) => setAspect(e.target.value as typeof aspect)}
>
<option value="portrait">竖版 9:16</option>
<option value="landscape">横版 16:9</option>
<option value="square">方形 1:1</option>
</select>
</div>
</div>
<label className="mt-3 block text-sm font-medium" htmlFor="film-style">
全片统一风格（可选）
</label>
<select
id="film-style"
className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
value={styleTitle}
onChange={(e) => setStyleTitle(e.target.value)}
>
<option value="">不指定，按题材自动</option>
{SHORT_DRAMA_STYLES.map((s) => (
<option key={s.title} value={s.title}>
{s.title}
</option>
))}
</select>
{failure && <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>}
<button
type="button"
className="mt-3 h-10 w-full rounded-md bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
disabled={plan.isPending || idea.trim().length < 4}
onClick={() => plan.mutate()}
>
{plan.isPending? "制片方案生成中…": "生成制片方案"}
</button>

{film && (
<div className="pt-4">
<p className="text-base font-semibold">《{film.title}》</p>
<p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">
{film.logline}
</p>
<p className="pt-1 text-sm leading-relaxed">
<span className="text-[var(--dim)]">主题：</span>
{film.theme}
</p>
{film.characterLocks.length > 0 && (
<div className="pt-3">
<p className="text-sm font-semibold">故事圣经 · 人物锁定</p>
{film.characterLocks.map((c) => (
<p key={c.name} className="pt-1 text-sm leading-relaxed">
{c.name}
{c.assetId && (
<span className="font-mono-x ml-1.5 text-xs text-[var(--accent)]">
{c.assetId}
</span>
)}
<span className="text-[var(--dim)]">：{c.lockNote}</span>
</p>
))}
</div>
)}
{film.sceneBeats.length > 0 && (
<div className="pt-3">
<p className="text-sm font-semibold">每场节拍</p>
{film.sceneBeats.map((s, i) => (
<p key={i} className="pt-1 text-sm leading-relaxed">
第 {i + 1} 场 · {s.scene}
<span className="text-[var(--dim)]">：{s.beat}</span>
</p>
))}
</div>
)}
<div className="pt-3">
<p className="text-sm font-semibold">
关键帧 K1..K{film.keyframes.length}（match-cut 共享帧）
</p>
<div className="flex flex-col gap-1.5 pt-1.5">
{film.keyframes.map((k, i) => (
<p key={i} className="text-sm leading-relaxed">
<span className="font-medium">{k.label}</span>
<span className="text-[var(--dim)]">
{i === 0
? "（第 1 场首帧）"
: i === film.keyframes.length - 1
? "（末场尾帧）"
: `（第 ${i} 场尾帧 ＝ 第 ${i + 1} 场首帧）`}
</span>
</p>
))}
</div>
</div>
<div className="pt-3">
<p className="text-sm font-semibold">每场 mega prompt（可整段复制）</p>
<div className="flex flex-col gap-2 pt-1.5">
{film.scenes.map((s, i) => (
<div
key={i}
className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
>
<p className="text-sm font-medium">
第 {i + 1} 场 · 约 {s.durationSec} 秒
<span className="pl-2 text-xs font-normal text-[var(--dim)]">
K{s.startKeyframe + 1} → K{s.endKeyframe + 1}
</span>
</p>
<p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">{s.beat}</p>
<p className="pt-1.5 text-sm leading-relaxed whitespace-pre-wrap">{s.megaPrompt}</p>
{s.dialogue && (
<p className="pt-1 text-sm leading-relaxed">台词：{s.dialogue}</p>
)}
<button
type="button"
className="mt-2 h-8 rounded-md border border-[var(--border)] px-2.5 text-xs"
onClick={() => void copyText(s.megaPrompt, i)}
>
{copiedIdx === i? "已复制": "复制这条 mega prompt"}
</button>
</div>
))}
</div>
</div>
{film.voScript.length > 0 && (
<div className="pt-3">
<p className="text-sm font-semibold">旁白 VO（带时间戳）</p>
{film.voScript.map((v, i) => (
<p key={i} className="pt-1 text-sm leading-relaxed">
<span className="font-mono-x text-xs text-[var(--accent)]">
{v.atSec}s
</span>{" "}
{v.text}
</p>
))}
<p className="pt-1.5 text-xs leading-relaxed text-[var(--dim)]">
录好旁白后传成音频节点，在下方成片组装里选它，组装时会自动混进成片（原声压低）。
</p>
</div>
)}
{laidOut && (
<p className="pt-3 text-sm text-[var(--teal)]" role="status">
已铺到画布：圣经、关键帧链、每场视频与 VO 都成了节点。逐个生成关键帧图，再在视频节点点生成；全部出片后回到这里组装成片。
</p>
)}
<button
type="button"
className="mt-3 h-10 w-full rounded-md bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)]"
onClick={() => {
props.onLayoutShortFilm(film);
setLaidOut(true);
}}
>
把整条制片线铺到画布
</button>
</div>
)}

<FilmAssemblySection nodes={props.nodes} projectId={props.projectId} onFilmAssembled={props.onFilmAssembled} />
</div>
);
}

function FilmAssemblySection(props: {
projectId: string;
nodes: CanvasNode[];
onFilmAssembled: (film: {
blobKey: string;
url: string;
title: string;
clips: number;
durationSec: number | null;
}) => void;
}) {
const videos = props.nodes.filter(
(n) => n.type === "video" && n.mediaKind === "video" && n.blobKey,
);
const audios = props.nodes.filter(
(n) => n.type === "audio" && n.mediaKind === "audio" && n.blobKey,
);
const [picked, setPicked] = useState<string[]>([]);
const [voId, setVoId] = useState("");
const [title, setTitle] = useState("");
const [failure, setFailure] = useState<string | null>(null);
const [done, setDone] = useState<string | null>(null);

const assemble = useMutation({
mutationFn: () => {
const ordered = videos.filter((v) => picked.includes(v.id));
const vo = audios.find((a) => a.id === voId);
return api.assembleFilm({
projectId: props.projectId,
title: title.trim() || "短片成片",
videoBlobKeys: ordered.map((v) => v.blobKey!),
voBlobKey: vo?.blobKey?? null,
});
},
onSuccess: (d) => {
setFailure(null);
setDone(
`成片已组装：${d.clips} 段拼接${d.durationSec? `，总时长约 ${Math.round(d.durationSec)} 秒`: ""}，已放到画布。`,
);
props.onFilmAssembled({
blobKey: d.blobKey,
url: d.url,
title: title.trim() || "短片成片",
clips: d.clips,
durationSec: d.durationSec,
});
},
onError: (e) => setFailure(errText(e)),
});

return (
<div className="mt-6 border-t border-[var(--border)] pt-4">
<p className="text-sm font-semibold">成片组装（FFmpeg）</p>
<p className="pt-1 text-xs leading-relaxed text-[var(--dim)]">
勾选要拼接的视频（按勾选顺序播放），服务端统一归一化画幅与帧率后拼接成一个 MP4；选了旁白音频会混进成片、原声压低。最多 8 段。
</p>
{videos.length === 0? (
<p className="pt-2 text-sm leading-relaxed text-[var(--dim)]">
画布上还没有已生成的视频。先按制片线把各场视频生成出来，再回来组装。
</p>
): (
<>
<div className="flex flex-col gap-1.5 pt-2.5">
{videos.map((v) => {
const idx = picked.indexOf(v.id);
return (
<label
key={v.id}
className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1.5 text-sm"
>
<input
type="checkbox"
className="h-4 w-4 shrink-0"
checked={idx >= 0}
onChange={(e) => {
setDone(null);
setPicked((prev) =>
e.target.checked
? prev.length >= 8
? prev
: [...prev, v.id]
: prev.filter((id) => id!== v.id),
);
}}
/>
<span className="min-w-0 flex-1 truncate">{v.title}</span>
{idx >= 0 && (
<span className="font-mono-x text-xs text-[var(--accent)]">
第 {idx + 1} 段
</span>
)}
</label>
);
})}
</div>
<label className="mt-3 block text-sm font-medium" htmlFor="film-vo">
旁白 VO 音频（可选）
</label>
<select
id="film-vo"
className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-2 text-sm"
value={voId}
onChange={(e) => setVoId(e.target.value)}
>
<option value="">不混旁白</option>
{audios.map((a) => (
<option key={a.id} value={a.id}>
{a.title}
</option>
))}
</select>
<label className="mt-3 block text-sm font-medium" htmlFor="film-title">
成片名
</label>
<input
id="film-title"
className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
placeholder="如：归灵司 第一集成片"
value={title}
{...FIELDS.assembleFilm.title}
onChange={(e) => setTitle(e.target.value)}
/>
{failure && <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>}
{done && (
<p className="pt-2 text-sm text-[var(--teal)]" role="status">
{done}
</p>
)}
<button
type="button"
className="mt-3 h-10 w-full rounded-md bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
disabled={assemble.isPending || picked.length < 2}
onClick={() => assemble.mutate()}
>
{assemble.isPending
? "组装中（归一化 + 拼接 + 混音）…"
: picked.length < 2
? "至少勾选 2 段视频"
: `组装成片（${picked.length} 段）`}
</button>
</>
)}
</div>
);
}

/* ---------------- 案例库（38 案例技法库 + 实验案例卡） ---------------- */

type CaseCard = ApiResponse<typeof api, "listCaseCards">["cards"][number];

export function CasesPanel(props: {
projectId: string;
onInsertText: (text: string, title?: string) => void;
onClose: () => void;
}) {
const [tab, setTab] = useState<"technique" | "mine">("technique");
return (
<PanelShell title="案例库" onClose={props.onClose}>
<div className="flex gap-1 border-b border-[var(--border)] px-3 py-2" role="tablist" aria-label="案例库">
{(
[
["technique", "38 案例技法库"],
["mine", "我的实验案例"],
] as const
).map(([key, label]) => (
<button
key={key}
type="button"
role="tab"
aria-selected={tab === key}
className={`h-9 rounded-md px-3 text-sm ${tab === key? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]": "text-[var(--dim)] hover:bg-[var(--surface-alt)]"}`}
onClick={() => setTab(key)}
>
{label}
</button>
))}
</div>
<div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
{tab === "technique"? (
<TechniqueLibrary onInsertText={props.onInsertText} />
): (
<MyCases projectId={props.projectId} />
)}
</div>
<div className="border-t border-[var(--border)] px-4 py-2.5 pb-safe text-[11px] leading-relaxed text-[var(--dim)]">
技法库来自 muse-video-skill 的 38 案例（商业广告 25 / 电影 4 / LOGO 演绎 3 / 短片 2 / 其他 4），按叙事 / 镜头 / 色彩美术 / 特效 / 声音 / 创意六个维度交叉索引；实验案例来自你自己的每次生成——视频生成后自动抽帧核对、自动沉淀一张卡。
</div>
</PanelShell>
);
}

function TechniqueLibrary(props: {
onInsertText: (text: string, title?: string) => void;
}) {
const [query, setQuery] = useState("");
const [dim, setDim] = useState<TechniqueDim | "all">("all");
const [note, setNote] = useState<string | null>(null);
const q = query.trim().toLowerCase();
const hits = TECHNIQUE_CASES.filter((c) => {
if (dim!== "all" &&!c.dims[dim]) return false;
if (!q) return true;
const hay = [
c.title,
c.category,
c.summary,
...Object.values(c.dims),
]
.join("\n")
.toLowerCase();
return hay.includes(q);
});
const inject = (c: (typeof TECHNIQUE_CASES)[number]) => {
const lines = TECHNIQUE_DIMS.filter((d) => c.dims[d.key]).map(
(d) => `${d.label}：${c.dims[d.key]}`,
);
props.onInsertText(
[``, c.summary,...lines].join("\n"),
`技法 · ${c.title}`,
);
setNote(`已把《${c.title}》的技法放到画布，连到提示词/视频节点即可注入生成。`);
};
return (
<div>
<label className="block text-sm font-medium" htmlFor="tech-search">
检索案例（标题 / 技法关键词，如「Apple 1984」「慢镜」「色板」）
</label>
<input
id="tech-search"
className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
placeholder="搜索 38 个案例…"
value={query}
onChange={(e) => setQuery(e.target.value)}
/>
<div className="flex flex-wrap gap-1.5 pt-2.5" role="group" aria-label="按角色维度筛选">
<button
type="button"
aria-pressed={dim === "all"}
className={`h-8 rounded-full border px-2.5 text-xs ${dim === "all"? "border-[var(--accent)] font-semibold text-[var(--accent)]": "border-[var(--border)] text-[var(--dim)]"}`}
onClick={() => setDim("all")}
>
全部维度
</button>
{TECHNIQUE_DIMS.map((d) => (
<button
key={d.key}
type="button"
aria-pressed={dim === d.key}
className={`h-8 rounded-full border px-2.5 text-xs ${dim === d.key? "border-[var(--accent)] font-semibold text-[var(--accent)]": "border-[var(--border)] text-[var(--dim)]"}`}
onClick={() => setDim(d.key)}
>
{d.label}
</button>
))}
</div>
{note && (
<p className="pt-2 text-sm text-[var(--teal)]" role="status">
{note}
</p>
)}
<p className="pt-2 text-xs text-[var(--dim)]">
命中 {hits.length} / {TECHNIQUE_CASES.length} 条
</p>
<div className="flex flex-col gap-2 pt-2">
{hits.map((c) => (
<div
key={c.id}
className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
>
<p className="text-sm font-semibold">
{c.title}
<span className="pl-2 text-xs font-normal text-[var(--dim)]">
{c.category} · {c.year}
</span>
</p>
<p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">{c.summary}</p>
<div className="flex flex-col gap-1 pt-2">
{TECHNIQUE_DIMS.filter((d) => c.dims[d.key]).map((d) => (
<p key={d.key} className="text-xs leading-relaxed">
<span
className={`mr-1.5 rounded px-1 py-0.5 ${dim === d.key? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]": "bg-black/30 text-[var(--dim)]"}`}
>
{d.label}
</span>
{c.dims[d.key]}
</p>
))}
</div>
<button
type="button"
className="mt-2.5 h-8 rounded-md border border-[var(--accent)] px-2.5 text-xs text-[var(--accent)]"
onClick={() => inject(c)}
>
注入这条案例的技法
</button>
</div>
))}
{hits.length === 0 && (
<p className="pt-2 text-sm leading-relaxed text-[var(--dim)]">
没有命中的案例，换个关键词或维度再试。
</p>
)}
</div>
</div>
);
}

function MyCases(props: { projectId: string}) {
const queryClient = useQueryClient();
const [query, setQuery] = useState("");
const [failure, setFailure] = useState<string | null>(null);
const [editingId, setEditingId] = useState<string | null>(null);
const [form, setForm] = useState({
title: "",
promptPoints: "",
resultSummary: "",
drift: "",
lesson: "",
});
const cards = useQuery({
queryKey: ["caseCards", props.projectId, query],
queryFn: () => api.listCaseCards({ projectId: props.projectId, query}),
});
const invalidate = () =>
queryClient.invalidateQueries({ queryKey: ["caseCards", props.projectId]});
const save = useMutation({
mutationFn: () =>
api.saveCaseCard({
id: editingId?? undefined,
projectId: props.projectId,
title: form.title.trim(),
promptPoints: form.promptPoints,
resultSummary: form.resultSummary,
drift: form.drift,
lesson: form.lesson,
source: "manual",
}),
onSuccess: () => {
setFailure(null);
setEditingId(null);
setForm({ title: "", promptPoints: "", resultSummary: "", drift: "", lesson: ""});
invalidate();
},
onError: (e) => setFailure(errText(e)),
});
const remove = useMutation({
mutationFn: (id: string) => api.deleteCaseCard({ id}),
onSuccess: invalidate,
onError: (e) => setFailure(errText(e)),
});
const startEdit = (c: CaseCard) => {
setEditingId(c.id);
setForm({
title: c.title,
promptPoints: c.promptPoints,
resultSummary: c.resultSummary,
drift: c.drift,
lesson: c.lesson,
});
};
const fieldCls =
"mt-1.5 w-full resize-y rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed outline-none placeholder:text-[#6f6656]";
return (
<div>
<p className="text-sm leading-relaxed text-[var(--dim)]">
每次生成实验沉淀一张卡：提示词要点 / 结果 / 偏差 / 教训。视频生成完成后会自动抽帧核对并自动建卡（标「自动」），你可以在这里补教训、改内容，或手动记一张。
</p>
<label className="mt-3 block text-sm font-medium" htmlFor="case-search">
检索我的案例
</label>
<input
id="case-search"
className="mt-1.5 h-10 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] px-3 text-sm outline-none placeholder:text-[#6f6656]"
placeholder="按标题、提示词、偏差、教训搜索…"
value={query}
{...FIELDS.listCaseCards.query}
onChange={(e) => setQuery(e.target.value)}
/>
<div className="mt-4 rounded-[var(--radius)] border border-[var(--border)] p-3">
<p className="text-sm font-semibold">{editingId? "编辑案例卡": "手动记一张案例卡"}</p>
<label className="mt-2 block text-xs font-medium text-[var(--dim)]" htmlFor="case-title">
标题
</label>
<input
id="case-title"
className="mt-1 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 text-sm outline-none placeholder:text-[#6f6656]"
placeholder="如：示例角色 街道回头 · 竖版首帧锚点"
value={form.title}
{...FIELDS.saveCaseCard.title}
onChange={(e) => setForm((f) => ({...f, title: e.target.value}))}
/>
{(
[
["promptPoints", "提示词要点"],
["resultSummary", "结果"],
["drift", "偏差"],
["lesson", "教训"],
] as const
).map(([key, label]) => (
<div key={key}>
<label className="mt-2 block text-xs font-medium text-[var(--dim)]" htmlFor={`case-${key}`}>
{label}
</label>
<textarea
id={`case-${key}`}
className={fieldCls}
rows={2}
{...FIELDS.saveCaseCard[key]}
value={form[key]}
onChange={(e) => setForm((f) => ({...f, [key]: e.target.value}))}
/>
</div>
))}
{failure && <p className="pt-2 text-sm text-[var(--danger)]">{failure}</p>}
<div className="flex gap-2 pt-3">
<button
type="button"
className="h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-45"
disabled={save.isPending ||!form.title.trim()}
onClick={() => save.mutate()}
>
{editingId? "保存修改": "记下这张卡"}
</button>
{editingId && (
<button
type="button"
className="h-9 rounded-md border border-[var(--border)] px-3 text-sm"
onClick={() => {
setEditingId(null);
setForm({ title: "", promptPoints: "", resultSummary: "", drift: "", lesson: ""});
}}
>
取消编辑
</button>
)}
</div>
</div>
<div className="flex flex-col gap-2 pt-4">
{(cards.data?.cards?? []).map((c) => (
<div
key={c.id}
className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-alt)] p-3"
>
<p className="text-sm font-semibold">
{c.title}
<span
className={`ml-2 rounded-full border px-2 py-0.5 align-middle text-[11px] font-normal ${c.source === "auto"? "border-[var(--teal)] text-[var(--teal)]": "border-[var(--border)] text-[var(--dim)]"}`}
>
{c.source === "auto"? "自动核对沉淀": "手动记录"}
</span>
</p>
{c.promptPoints && (
<p className="pt-1.5 text-sm leading-relaxed">
<span className="text-[var(--dim)]">提示词要点：</span>
{c.promptPoints}
</p>
)}
{c.resultSummary && (
<p className="pt-1 text-sm leading-relaxed">
<span className="text-[var(--dim)]">结果：</span>
{c.resultSummary}
</p>
)}
{c.drift && (
<p className="pt-1 text-sm leading-relaxed">
<span className="text-[var(--dim)]">偏差：</span>
{c.drift}
</p>
)}
{c.lesson && (
<p className="pt-1 text-sm leading-relaxed">
<span className="text-[var(--dim)]">教训：</span>
{c.lesson}
</p>
)}
<p className="pt-1.5 text-xs text-[var(--dim)]">
{new Date(c.createdAt).toLocaleString()}
</p>
<div className="flex gap-2 pt-2">
<button
type="button"
className="h-8 rounded-md border border-[var(--border)] px-2.5 text-xs"
onClick={() => startEdit(c)}
>
编辑
</button>
<button
type="button"
className="h-8 rounded-md border border-[var(--border)] px-2.5 text-xs text-[var(--danger)]"
onClick={() => remove.mutate(c.id)}
>
删除
</button>
</div>
</div>
))}
{cards.data && cards.data.cards.length === 0 && (
<p className="pt-1 text-sm leading-relaxed text-[var(--dim)]">
还没有案例卡。生成一条视频后，自动核对会沉淀第一张；也可以在上面手动记一张。
</p>
)}
</div>
</div>
);
}
