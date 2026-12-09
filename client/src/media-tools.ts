// Browser-side media toolkit for the four media plugins （视频配乐 / 音频
// 提取 / 视频抽帧 / 抽帧表逆推）. Everything here runs locally in the
// browser — decoding, seeking, compositing — with no model call and no
// server round-trip until the finished bytes are uploaded as an asset.

export interface LoadedVideo {
  video: HTMLVideoElement;
  duration: number;
  width: number;
  height: number;
  /** Detach the helper element and release the media resource. */
  dispose: () => void;
}

export async function loadVideo(url: string): Promise<LoadedVideo> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  // Keep the helper element in the document (parked far off-screen):
  // detached media elements seek and draw unreliably on some mobile
  // browsers, which silently stalls frame capture there.
  video.style.cssText =
    "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
  document.body.appendChild(video);
  const dispose = () => {
    try {
      video.pause();
    } catch {
      /* element already gone */
    }
    video.removeAttribute("src");
    video.load();
    video.remove();
  };
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        video.removeEventListener("loadedmetadata", onMeta);
        video.removeEventListener("error", onError);
      };
      const onMeta = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error("视频加载失败，换一段视频再试"));
      };
      video.addEventListener("loadedmetadata", onMeta);
      video.addEventListener("error", onError);
    });
    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      // MediaRecorder-produced WebM (this app's own 推镜 / 配乐 outputs)
      // reports duration = Infinity in Chromium until the playhead has
      // been to the end once. Seek far past the end, wait for the real
      // duration to surface, then rewind — instead of giving up on a
      // perfectly usable video.
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => {
          cleanup();
          resolve();
        }, 6000);
        const cleanup = () => {
          window.clearTimeout(timer);
          video.removeEventListener("durationchange", onChange);
        };
        const onChange = () => {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            cleanup();
            resolve();
          }
        };
        video.addEventListener("durationchange", onChange);
        try {
          video.currentTime = Number.MAX_SAFE_INTEGER;
        } catch {
          cleanup();
          resolve();
        }
      });
      if (Number.isFinite(video.duration) && video.duration > 0) {
        await seekTo(video, 0).catch(() => undefined);
      }
    }
    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error("读不到这段视频的时长");
    }
  } catch (e) {
    dispose();
    throw e;
  }
  return {
    video,
    duration: video.duration,
    width: video.videoWidth,
    height: video.videoHeight,
    dispose,
  };
}

function seekTo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve, reject) => {
    // A seek that never lands (stalled decoder, exotic container) must
    // fail loudly instead of leaving the node on "正在抽帧…" forever.
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("视频定位超时，换一段视频再试"));
    }, 20000);
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("视频定位失败"));
    };
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);
    video.currentTime = Math.max(
      0,
      Math.min(timeSec, Math.max(0, video.duration - 0.03)),
    );
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("画面导出失败，请重试")),
      type,
      quality,
    );
  });
}

/** Capture one frame of the video at `timeSec` as a JPEG blob. */
export async function captureFrameBlob(
  loaded: LoadedVideo,
  timeSec: number,
  maxEdge = 1600,
): Promise<Blob> {
  const { video, width, height } = loaded;
  await seekTo(video, timeSec);
  const scale = Math.min(1, maxEdge / Math.max(width, height, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("浏览器不支持画面处理");
  ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas, "image/jpeg", 0.9);
}

export function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec)) return "0.0";
  return (Math.round(sec * 10) / 10).toFixed(1);
}

export interface FrameSheetResult {
  blob: Blob;
  frames: number;
  duration: number;
  /** Seconds of video each cell covers — always ≤ 1 by construction. */
  stepSec: number;
}

/** Build a contact sheet （抽帧表）: the video is cut into ceil(duration)
 *  equal segments (each ≤ 1 second), one frame is taken at the centre of
 *  every segment, and all frames are laid out in one labelled grid image
 *  so the whole video's progression reads at a glance. */
export async function buildFrameSheet(url: string): Promise<FrameSheetResult> {
  const loaded = await loadVideo(url);
  try {
    return await buildFrameSheetFrom(loaded);
  } finally {
    loaded.dispose();
  }
}

async function buildFrameSheetFrom(
  loaded: LoadedVideo,
): Promise<FrameSheetResult> {
  const { video, duration, width, height } = loaded;
  const frames = Math.max(1, Math.ceil(duration));
  const stepSec = duration / frames;
  // Cell size adapts to the frame count: one cell per ≤1s is the point
  // of the sheet, but a long video at full-size cells would exceed the
  // canvas pixel limits of mobile browsers and export nothing at all.
  let cellW = frames <= 48 ? 320 : frames <= 120 ? 240 : 160;
  let cellH = Math.max(
    96,
    Math.round((cellW * height) / Math.max(1, width)),
  );
  let cols = Math.min(
    8,
    Math.max(1, Math.ceil(Math.sqrt(frames * (cellW / cellH)))),
  );
  let rows = Math.ceil(frames / cols);
  while (
    (cols * cellW > 8000 || rows * cellH > 8000 || cols * rows * cellW * cellH > 12_000_000) &&
    cellW > 96
  ) {
    cellW = Math.max(96, Math.floor(cellW * 0.8));
    cellH = Math.max(
      96,
      Math.round((cellW * height) / Math.max(1, width)),
    );
    cols = Math.min(
      8,
      Math.max(1, Math.ceil(Math.sqrt(frames * (cellW / cellH)))),
    );
    rows = Math.ceil(frames / cols);
  }
  const canvas = document.createElement("canvas");
  canvas.width = cols * cellW;
  canvas.height = rows * cellH;
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("浏览器不支持画面处理");
  ctx2d.fillStyle = "#14120d";
  ctx2d.fillRect(0, 0, canvas.width, canvas.height);
  const srcAspect = width / Math.max(1, height);
  for (let i = 0; i < frames; i++) {
    await seekTo(video, (i + 0.5) * stepSec);
    const cx = (i % cols) * cellW;
    const cy = Math.floor(i / cols) * cellH;
    // Cover-fit the frame into its cell.
    const cellAspect = cellW / cellH;
    let sw = width;
    let sh = height;
    let sx = 0;
    let sy = 0;
    if (srcAspect > cellAspect) {
      sw = Math.round(height * cellAspect);
      sx = Math.round((width - sw) / 2);
    } else {
      sh = Math.round(width / cellAspect);
      sy = Math.round((height - sh) / 2);
    }
    ctx2d.drawImage(video, sx, sy, sw, sh, cx, cy, cellW, cellH);
    const label = `${formatSeconds(i * stepSec)}–${formatSeconds((i + 1) * stepSec)}s`;
    ctx2d.font = "600 15px system-ui, sans-serif";
    const tw = ctx2d.measureText(label).width;
    ctx2d.fillStyle = "rgba(0,0,0,0.65)";
    ctx2d.fillRect(cx + 6, cy + cellH - 28, tw + 12, 21);
    ctx2d.fillStyle = "#f2ead9";
    ctx2d.fillText(label, cx + 12, cy + cellH - 13);
  }
  const blob = await canvasToBlob(canvas, "image/jpeg", 0.88);
  return { blob, frames, duration, stepSec };
}

export interface TimelineChunk {
  frames: { dataBase64: string; mimeType: string }[];
  /** Seconds between consecutive frames — always ≤ 1 by construction. */
  intervalSec: number;
  durationSec: number;
  /** Video time (seconds) at which this chunk's first interval starts. */
  startSec: number;
}

/** Sample frames for the per-second timeline reverse-prompt: exactly
 *  one frame per second of video — the interval is NEVER widened for
 *  long videos (a wider interval could not produce the per-second
 *  timeline the feature promises). Frames are handed to `onChunk` in
 *  batches so each server call stays small; chunks arrive in order. */
export async function sampleTimelineFrames(
  url: string,
  chunkSize: number,
  onChunk: (chunk: TimelineChunk) => Promise<void>,
): Promise<{ totalFrames: number; durationSec: number }> {
  const loaded = await loadVideo(url);
  try {
    return await sampleTimelineFramesFrom(loaded, chunkSize, onChunk);
  } finally {
    loaded.dispose();
  }
}

async function sampleTimelineFramesFrom(
  loaded: LoadedVideo,
  chunkSize: number,
  onChunk: (chunk: TimelineChunk) => Promise<void>,
): Promise<{ totalFrames: number; durationSec: number }> {
  const { video, duration, width, height } = loaded;
  const count = Math.max(1, Math.ceil(duration));
  const intervalSec = duration / count;
  const scale = Math.min(1, 512 / Math.max(width, height, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("浏览器不支持画面处理");
  const batch = Math.max(1, Math.floor(chunkSize));
  let frames: { dataBase64: string; mimeType: string }[] = [];
  let chunkStart = 0;
  for (let i = 0; i < count; i++) {
    await seekTo(video, (i + 0.5) * intervalSec);
    ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    frames.push({
      dataBase64: dataUrl.split(",")[1] ?? "",
      mimeType: "image/jpeg",
    });
    if (frames.length >= batch || i === count - 1) {
      await onChunk({
        frames,
        intervalSec,
        durationSec: duration,
        startSec: chunkStart * intervalSec,
      });
      frames = [];
      chunkStart = i + 1;
    }
  }
  return { totalFrames: count, durationSec: duration };
}

/* ---------------- audio extraction （纯浏览器解码，不走模型） ------------ */

function encodeWav(buffer: AudioBuffer): Blob {
  const channels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const frames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = frames * blockAlign;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);
  const channelData: Float32Array[] = [];
  for (let c = 0; c < channels; c++) channelData.push(buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const sample = Math.max(-1, Math.min(1, channelData[c]?.[i] ?? 0));
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true,
      );
      offset += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

/** Decode the video's audio track in the browser (Web Audio) and return
 *  it as a standalone WAV blob. No model, no server: the video bytes
 *  never leave the device for this. */
export async function extractAudioBlob(
  url: string,
): Promise<{ blob: Blob; durationSec: number }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("读取视频失败");
  const bytes = await res.arrayBuffer();
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AC) throw new Error("当前浏览器不支持音频解码");
  const ctx = new AC();
  try {
    await ctx.resume().catch(() => undefined);
    let audio: AudioBuffer;
    try {
      audio = await ctx.decodeAudioData(bytes.slice(0));
    } catch {
      throw new Error(
        "这段视频没有可提取的音轨（无声视频，或音轨格式浏览器解不开）",
      );
    }
    if (audio.duration <= 0 || audio.numberOfChannels === 0) {
      throw new Error("这段视频没有可提取的音轨（无声视频）");
    }
    // A raw 48 kHz stereo WAV runs ~2.6 MB of base64 per 10 seconds —
    // large enough for the action transport to drop the upload on
    // constrained connections, which surfaced as an unconfirmable
    // result and no node at all. Resample to 22.05 kHz (full voice
    // bandwidth, still stereo 16-bit PCM) before encoding: the payload
    // shrinks ~2.2× and the extracted track stays a faithful copy.
    const TARGET_RATE = 22050;
    if (audio.sampleRate > TARGET_RATE) {
      const offline = new OfflineAudioContext(
        Math.min(2, audio.numberOfChannels),
        Math.max(1, Math.ceil(audio.duration * TARGET_RATE)),
        TARGET_RATE,
      );
      const src = offline.createBufferSource();
      src.buffer = audio;
      src.connect(offline.destination);
      src.start();
      audio = await offline.startRendering();
    }
    return { blob: encodeWav(audio), durationSec: audio.duration };
  } finally {
    void ctx.close().catch(() => undefined);
  }
}

/* ---------------- 视频配乐：本地合成（画面 + 音乐 → 新视频） ------------ */

export interface MixOptions {
  videoUrl: string;
  musicUrl: string;
  /** 0..1 */
  musicVolume: number;
  keepOriginalAudio: boolean;
  /** 0..1 */
  originalVolume: number;
  onProgress?: (fraction: number) => void;
}

/** Score a video with a music track, entirely in the browser: the video
 *  is re-rendered frame by frame onto a canvas while the music (and,
 *  optionally, the video's own audio) is mixed through Web Audio into
 *  the recorder's audio track. The music loops if it is shorter than the
 *  video and is cut when the video ends. Output is a WebM blob. */
export async function mixVideoWithMusic(opts: MixOptions): Promise<Blob> {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function"
  ) {
    throw new Error("当前环境不支持把画面录成视频，换个浏览器或设备再试");
  }
  const loaded = await loadVideo(opts.videoUrl);
  try {
    return await mixLoadedVideo(loaded, opts);
  } finally {
    loaded.dispose();
  }
}

async function mixLoadedVideo(
  loaded: LoadedVideo,
  opts: MixOptions,
): Promise<Blob> {
  const { video, duration } = loaded;
  // The element's own audio only matters when the original track is
  // being kept (it reaches the mix through a MediaElementSource below;
  // the graph feeds only the recorder, never the speakers). Otherwise
  // keep the element muted: an unmuted element would blast the original
  // sound from the speakers during the whole real-time mix, and
  // browsers may refuse to start unmuted playback once the click's
  // transient activation has been spent on the loads above.
  video.muted = !opts.keepOriginalAudio;

  const music = document.createElement("audio");
  music.src = opts.musicUrl;
  music.loop = true;
  music.preload = "auto";
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("配乐音频加载超时，换一首再试"));
    }, 30000);
    const cleanup = () => {
      window.clearTimeout(timer);
      music.removeEventListener("canplaythrough", onReady);
      music.removeEventListener("canplay", onReady);
      music.removeEventListener("error", onError);
    };
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("配乐音频加载失败，换一首再试"));
    };
    // canplaythrough is not guaranteed to fire on every browser for
    // every format; canplay is enough to start a local file playing.
    music.addEventListener("canplaythrough", onReady);
    music.addEventListener("canplay", onReady);
    music.addEventListener("error", onError);
  });

  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AC) throw new Error("当前浏览器不支持音频合成");
  const actx = new AC();
  try {
    await actx.resume().catch(() => undefined);
    if (actx.state !== "running") {
      // A suspended context records pure silence while looking exactly
      // like success. Fail loudly instead of shipping a mute video.
      throw new Error(
        "浏览器还没放行声音播放，合成会没有声音——先点一下页面任意处，再重新点「合成配乐视频」",
      );
    }
    const dest = actx.createMediaStreamDestination();
    const musicSrc = actx.createMediaElementSource(music);
    const musicGain = actx.createGain();
    musicGain.gain.value = Math.max(0, Math.min(1, opts.musicVolume));
    musicSrc.connect(musicGain);
    musicGain.connect(dest);
    if (opts.keepOriginalAudio) {
      const videoSrc = actx.createMediaElementSource(video);
      const videoGain = actx.createGain();
      videoGain.gain.value = Math.max(0, Math.min(1, opts.originalVolume));
      videoSrc.connect(videoGain);
      videoGain.connect(dest);
    }

    const maxW = 1280;
    const scale = Math.min(1, maxW / Math.max(loaded.width, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(2, Math.round(loaded.width * scale));
    canvas.height = Math.max(2, Math.round(loaded.height * scale));
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) throw new Error("浏览器不支持画面处理");

    const stream = new MediaStream([
      ...canvas.captureStream(30).getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ]);
    // Pick the first container this browser can actually record:
    // WebM on Chrome/Android, MP4 on iOS Safari (which has no WebM
    // MediaRecorder at all — hard-coding WebM there made the whole
    // scoring plugin throw before it could record a single frame).
    const mimeType = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4",
    ].find((m) => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 4_000_000,
      audioBitsPerSecond: 128_000,
    });
    const chunks: Blob[] = [];
    let recordedBytes = 0;
    recorder.ondataavailable = (e) => {
      if (e.data.size <= 0) return;
      chunks.push(e.data);
      recordedBytes += e.data.size;
      // Same guard as the pan/zoom recorder: never outgrow the upload cap.
      if (recordedBytes > 45_000_000 && recorder.state !== "inactive") {
        recorder.stop();
      }
    };
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    let raf = 0;
    const drawLoop = () => {
      ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
      opts.onProgress?.(
        duration > 0 ? Math.min(1, video.currentTime / duration) : 0,
      );
      if (!video.ended) raf = requestAnimationFrame(drawLoop);
    };
    const ended = new Promise<void>((resolve) => {
      video.addEventListener("ended", () => resolve(), { once: true });
    });
    // Hard wall-clock cap, independent of playback stalls.
    const capTimer = window.setTimeout(
      () => {
        if (recorder.state !== "inactive") recorder.stop();
      },
      (duration + 10) * 1000,
    );

    recorder.start(250);
    drawLoop();
    try {
      await video.play();
    } catch {
      throw new Error(
        "视频没能开始播放，合成已取消——点一下页面后再重新点「合成配乐视频」",
      );
    }
    try {
      await music.play();
    } catch {
      // Never ship a "scored" video whose music silently never started.
      throw new Error("配乐没能开始播放，合成已取消——换一首音乐或重试");
    }
    await Promise.race([ended, stopped]);
    if (recorder.state !== "inactive") recorder.stop();
    await stopped;
    window.clearTimeout(capTimer);
    cancelAnimationFrame(raf);
    video.pause();
    music.pause();
    // The stored type must be the container actually recorded (a
    // bare "video/mp4" / "video/webm", no codec parameters) so the
    // upload allowlist accepts it and players pick the right decoder.
    const outType =
      (recorder.mimeType || mimeType || "video/webm").split(";")[0] ||
      "video/webm";
    const blob = new Blob(chunks, { type: outType });
    if (blob.size === 0) throw new Error("合成结果为空，请重试");
    return blob;
  } finally {
    void actx.close().catch(() => undefined);
  }
}
