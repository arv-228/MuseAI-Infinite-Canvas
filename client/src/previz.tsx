// 3D Previz Stage (DramaClaw 接入 v4): block the scene in 3D before
// generating — place mannequins and props on a ground plane, pick a
// camera, capture a frame and drop it onto the canvas as a composition
// reference for image/video generation. three.js via the npm package
// (server-backed build per the web3d playbook).

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

interface PrevizObject {
  id: string;
  kind: "char" | "prop";
  label: string;
  build: string;
  propKind: string;
  color: string;
  x: number;
  z: number;
  rotY: number;
}

const BUILDS: { key: string; label: string; h: number; w: number }[] = [
  { key: "standard", label: "标准", h: 1.75, w: 1 },
  { key: "tall", label: "高挑", h: 1.92, w: 0.88 },
  { key: "broad", label: "壮硕", h: 1.78, w: 1.3 },
  { key: "petite", label: "娇小", h: 1.55, w: 0.9 },
  { key: "child", label: "儿童", h: 1.2, w: 0.82 },
];

const PROP_KINDS: { key: string; label: string }[] = [
  { key: "table", label: "桌子" },
  { key: "box", label: "箱子" },
  { key: "pillar", label: "圆柱" },
  { key: "wall", label: "墙面" },
];

const CHAR_COLORS = ["#c96f4a", "#5b84ae", "#7fae5b", "#a05bae", "#c9a44a"];

let seq = 0;
function nextId(): string {
  seq += 1;
  return `pv-${Date.now().toString(36)}-${seq}`;
}

function buildMannequin(buildKey: string, colorHex: string): THREE.Group {
  const spec = BUILDS.find((b) => b.key === buildKey) ?? BUILDS[0]!;
  const h = spec.h;
  const w = spec.w;
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.65,
    metalness: 0,
  });
  const joint = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex).multiplyScalar(0.75),
    roughness: 0.7,
    metalness: 0,
  });
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  const legH = h * 0.48;
  const torsoH = h * 0.3;
  const headR = h * 0.068;
  // legs
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.055 * w, 0.045 * w, legH, 10), mat, s * 0.1 * w, legH / 2, 0);
    add(new THREE.SphereGeometry(0.06 * w, 10, 8), joint, s * 0.1 * w, legH, 0);
  }
  // pelvis + torso (capsule reads as a clothed trunk, not a slab)
  add(new THREE.SphereGeometry(0.16 * w, 14, 10), mat, 0, legH + 0.02, 0).scale.set(1, 0.62, 0.72);
  const torso = add(
    new THREE.CapsuleGeometry(0.155 * w, torsoH * 0.55, 6, 12),
    mat,
    0,
    legH + torsoH / 2 + 0.04,
    0,
  );
  torso.scale.set(1.15, 1, 0.78);
  // arms: shoulder → upper arm angled down, forearm
  for (const s of [-1, 1]) {
    const shoulderY = legH + torsoH - 0.02;
    add(new THREE.SphereGeometry(0.062 * w, 10, 8), joint, s * 0.21 * w, shoulderY, 0);
    const upper = add(
      new THREE.CylinderGeometry(0.045 * w, 0.04 * w, h * 0.17, 10),
      mat,
      s * 0.25 * w,
      shoulderY - h * 0.08,
      0,
    );
    upper.rotation.z = s * 0.16;
    const fore = add(
      new THREE.CylinderGeometry(0.038 * w, 0.034 * w, h * 0.16, 10),
      mat,
      s * 0.28 * w,
      shoulderY - h * 0.24,
      0.02,
    );
    fore.rotation.z = s * 0.08;
  }
  // neck + head
  add(new THREE.CylinderGeometry(0.045 * w, 0.05 * w, 0.06, 10), joint, 0, legH + torsoH + 0.06, 0);
  add(new THREE.SphereGeometry(headR, 18, 14), mat, 0, legH + torsoH + 0.09 + headR, 0).scale.set(
    0.88,
    1.08,
    0.94,
  );
  // facing marker: a small nose-side cap so rotation reads on camera
  const nose = add(
    new THREE.SphereGeometry(headR * 0.28, 8, 8),
    joint,
    0,
    legH + torsoH + 0.09 + headR,
    headR * 0.92,
  );
  nose.castShadow = false;
  return g;
}

function buildProp(propKind: string): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6b48, roughness: 0.8, metalness: 0 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.85, metalness: 0 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  if (propKind === "table") {
    add(new THREE.BoxGeometry(1.4, 0.06, 0.8), wood, 0, 0.74, 0);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        add(new THREE.BoxGeometry(0.06, 0.72, 0.06), wood, sx * 0.62, 0.36, sz * 0.32);
  } else if (propKind === "box") {
    add(new THREE.BoxGeometry(0.6, 0.6, 0.6), wood, 0, 0.3, 0);
  } else if (propKind === "pillar") {
    add(new THREE.CylinderGeometry(0.22, 0.26, 2.4, 18), stone, 0, 1.2, 0);
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 18), stone, 0, 0.06, 0);
  } else {
    add(new THREE.BoxGeometry(2.6, 2.4, 0.15), stone, 0, 1.2, 0);
  }
  return g;
}

export function PrevizOverlay(props: {
  onCapture: (jpegBase64: string) => void;
  onClose: () => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    groups: Map<string, THREE.Group>;
  } | null>(null);
  const [objects, setObjects] = useState<PrevizObject[]>([
    { id: nextId(), kind: "char", label: "角色 A", build: "standard", propKind: "", color: CHAR_COLORS[0]!, x: -0.7, z: 0.2, rotY: 0.5 },
    { id: nextId(), kind: "char", label: "角色 B", build: "petite", propKind: "", color: CHAR_COLORS[1]!, x: 0.8, z: -0.2, rotY: -2.4 },
    { id: nextId(), kind: "prop", label: "桌子", build: "", propKind: "table", color: "", x: 0, z: 0.9, rotY: 0 },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [captured, setCaptured] = useState(false);

  /* ---- three.js scene lifecycle ---- */
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let disposed = false;
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x171410);
      scene.fog = new THREE.Fog(0x171410, 14, 30);

      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camera.position.set(3.6, 2.4, 4.6);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 0.9, 0);
      controls.enableDamping = true;
      controls.maxPolarAngle = Math.PI * 0.52;
      controls.minDistance = 1.2;
      controls.maxDistance = 16;

      // ground: big soft disc + subtle grid so the floor edge never shows
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(16, 48),
        new THREE.MeshStandardMaterial({ color: 0x2b251d, roughness: 0.95, metalness: 0 }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);
      const grid = new THREE.GridHelper(12, 24, 0x554a38, 0x3a332a);
      grid.position.y = 0.005;
      scene.add(grid);
      // back wall silhouette for depth
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(14, 4.2, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x241f18, roughness: 1 }),
      );
      wall.position.set(0, 2.1, -4.2);
      wall.receiveShadow = true;
      scene.add(wall);

      const hemi = new THREE.HemisphereLight(0xf3e2c2, 0x241c12, 0.55);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xffd9a0, 1.6);
      key.position.set(4, 6, 3);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -6;
      key.shadow.camera.right = 6;
      key.shadow.camera.top = 6;
      key.shadow.camera.bottom = -6;
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x9db8ff, 0.7);
      rim.position.set(-5, 3.5, -4);
      scene.add(rim);

      threeRef.current = { renderer, scene, camera, controls, groups: new Map() };

      const resize = () => {
        const w = mount.clientWidth || 1;
        const h = mount.clientHeight || 1;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(mount);

      let raf = 0;
      const loop = () => {
        if (disposed) return;
        try {
          controls.update();
          renderer.render(scene, camera);
        } catch {
          // a single bad frame must not kill the stage
        } finally {
          raf = requestAnimationFrame(loop);
        }
      };
      raf = requestAnimationFrame(loop);

      return () => {
        disposed = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
        controls.dispose();
        renderer.dispose();
        mount.removeChild(renderer.domElement);
        threeRef.current = null;
      };
    } catch (e) {
      setError(`3D 预演台启动失败：${e instanceof Error ? e.message : "WebGL 不可用"}`);
      return undefined;
    }
  }, []);

  /* ---- sync React object list into the scene ---- */
  useEffect(() => {
    const t = threeRef.current;
    if (!t) return;
    const wanted = new Set(objects.map((o) => o.id));
    for (const [id, group] of t.groups) {
      if (!wanted.has(id)) {
        t.scene.remove(group);
        t.groups.delete(id);
      }
    }
    for (const o of objects) {
      let group = t.groups.get(o.id);
      if (!group) {
        group =
          o.kind === "char" ? buildMannequin(o.build, o.color) : buildProp(o.propKind);
        t.groups.set(o.id, group);
        t.scene.add(group);
      }
      group.position.set(o.x, 0, o.z);
      group.rotation.y = o.rotY;
      const isSel = o.id === selectedId;
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mat = child.material as THREE.MeshStandardMaterial;
          if (mat && "emissive" in mat) {
            mat.emissive = new THREE.Color(isSel ? 0x3a2808 : 0x000000);
          }
        }
      });
    }
  }, [objects, selectedId]);

  const selected = objects.find((o) => o.id === selectedId) ?? null;

  const patchSelected = (partial: Partial<PrevizObject>) => {
    if (!selected) return;
    setObjects((cur) =>
      cur.map((o) => (o.id === selected.id ? { ...o, ...partial } : o)),
    );
  };

  const moveSelected = (dx: number, dz: number) => {
    if (!selected) return;
    const t = threeRef.current;
    let fdx = dx;
    let fdz = dz;
    if (t) {
      // move relative to where the camera is looking, so 前 always
      // pushes the object away from the viewer
      const angle = Math.atan2(
        t.camera.position.x - t.controls.target.x,
        t.camera.position.z - t.controls.target.z,
      );
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      fdx = dx * cos - dz * sin;
      fdz = -dx * sin - dz * cos;
    }
    patchSelected({
      x: Math.max(-5, Math.min(5, selected.x + fdx * 0.25)),
      z: Math.max(-3.6, Math.min(5, selected.z + fdz * 0.25)),
    });
  };

  const setCamera = (preset: "wide" | "mid" | "close" | "top" | "over") => {
    const t = threeRef.current;
    if (!t) return;
    const target = selected
      ? new THREE.Vector3(selected.x, 1, selected.z)
      : new THREE.Vector3(0, 0.9, 0);
    const views: Record<string, [number, number, number]> = {
      wide: [4.2, 2.6, 5.4],
      mid: [2.2, 1.7, 2.9],
      close: [0.9, 1.45, 1.25],
      top: [0.01, 7.5, 0.01],
      over: [-1.4, 1.8, -1.6],
    };
    const v = views[preset]!;
    t.camera.position.set(target.x + v[0], v[1], target.z + v[2]);
    t.controls.target.copy(target);
    t.controls.update();
  };

  const addChar = (build: string) => {
    const idx = objects.filter((o) => o.kind === "char").length;
    const obj: PrevizObject = {
      id: nextId(),
      kind: "char",
      label: `角色 ${String.fromCharCode(65 + idx)}`,
      build,
      propKind: "",
      color: CHAR_COLORS[idx % CHAR_COLORS.length]!,
      x: (idx % 3) - 1,
      z: 0.4,
      rotY: 0,
    };
    setObjects((cur) => [...cur, obj]);
    setSelectedId(obj.id);
  };

  const addProp = (propKind: string) => {
    const label = PROP_KINDS.find((p) => p.key === propKind)?.label ?? "道具";
    const obj: PrevizObject = {
      id: nextId(),
      kind: "prop",
      label,
      build: "",
      propKind,
      color: "",
      x: 0.5,
      z: 0.5,
      rotY: 0,
    };
    setObjects((cur) => [...cur, obj]);
    setSelectedId(obj.id);
  };

  const capture = () => {
    const t = threeRef.current;
    if (!t) return;
    t.renderer.render(t.scene, t.camera);
    const dataUrl = t.renderer.domElement.toDataURL("image/jpeg", 0.85);
    props.onCapture(dataUrl.split(",")[1] ?? "");
    setCaptured(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#12100c] text-[var(--text)]">
      <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 pt-safe">
        <h2 className="text-base font-semibold">3D 预演台</h2>
        <span className="hidden text-xs text-[var(--dim)] min-[560px]:inline">
          先摆好站位和机位，拍一帧回画布当构图参考
        </span>
        <button
          type="button"
          className="ml-auto h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)]"
          onClick={capture}
        >
          拍一帧到画布
        </button>
        <button
          type="button"
          aria-label="关闭预演台"
          className="h-10 w-10 rounded-md border border-[var(--border)] text-lg"
          onClick={props.onClose}
        >
          ✕
        </button>
      </div>

      <div ref={mountRef} className="relative min-h-0 flex-1 touch-none">
        {error && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-[#f0c9b8]">
            {error}
          </div>
        )}
        {captured && (
          <p
            className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-[var(--teal)] bg-[#16211c] px-4 py-1.5 text-sm text-[var(--teal)]"
            role="status"
          >
            已拍到画布上（图片节点），关掉预演台就能用它当参考图生成
          </p>
        )}
      </div>

      <div className="border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 pb-safe">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-[var(--dim)]">角色</span>
          {BUILDS.map((b) => (
            <button
              key={b.key}
              type="button"
              className="h-9 rounded-full border border-[var(--border)] px-3 text-sm"
              onClick={() => addChar(b.key)}
            >
              + {b.label}
            </button>
          ))}
          <span className="ml-2 text-xs text-[var(--dim)]">道具</span>
          {PROP_KINDS.map((p) => (
            <button
              key={p.key}
              type="button"
              className="h-9 rounded-full border border-[var(--border)] px-3 text-sm"
              onClick={() => addProp(p.key)}
            >
              + {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pt-2">
          <span className="text-xs text-[var(--dim)]">对象</span>
          {objects.map((o) => (
            <button
              key={o.id}
              type="button"
              className={`h-9 rounded-full px-3 text-sm ${o.id === selectedId ? "bg-[var(--accent)] font-semibold text-[var(--accent-ink)]" : "border border-[var(--border)]"}`}
              onClick={() => setSelectedId(o.id === selectedId ? null : o.id)}
            >
              {o.kind === "char" && (
                <span
                  className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full"
                  style={{ background: o.color }}
                />
              )}
              {o.label}
            </button>
          ))}
          {selected && (
            <button
              type="button"
              className="h-9 rounded-full border border-[var(--border)] px-3 text-sm text-[var(--dim)] hover:text-[var(--danger)]"
              onClick={() => {
                setObjects((cur) => cur.filter((o) => o.id !== selected.id));
                setSelectedId(null);
              }}
            >
              删除{selected.label}
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pt-2">
          <span className="text-xs text-[var(--dim)]">机位</span>
          {(
            [
              ["wide", "全景"],
              ["mid", "中景"],
              ["close", "特写"],
              ["over", "过肩"],
              ["top", "俯瞰"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="h-9 rounded-full border border-[var(--border)] px-3 text-sm"
              onClick={() => setCamera(key)}
            >
              {label}
            </button>
          ))}
          <span className="ml-2 text-xs text-[var(--dim)]">移动选中</span>
          <button type="button" aria-label="向前移动" className="h-9 w-9 rounded-md border border-[var(--border)] text-base disabled:opacity-40" disabled={!selected} onClick={() => moveSelected(0, -1)}>↑</button>
          <button type="button" aria-label="向后移动" className="h-9 w-9 rounded-md border border-[var(--border)] text-base disabled:opacity-40" disabled={!selected} onClick={() => moveSelected(0, 1)}>↓</button>
          <button type="button" aria-label="向左移动" className="h-9 w-9 rounded-md border border-[var(--border)] text-base disabled:opacity-40" disabled={!selected} onClick={() => moveSelected(-1, 0)}>←</button>
          <button type="button" aria-label="向右移动" className="h-9 w-9 rounded-md border border-[var(--border)] text-base disabled:opacity-40" disabled={!selected} onClick={() => moveSelected(1, 0)}>→</button>
          <button type="button" aria-label="左转" className="h-9 w-9 rounded-md border border-[var(--border)] text-base disabled:opacity-40" disabled={!selected} onClick={() => selected && patchSelected({ rotY: selected.rotY + Math.PI / 12 })}>⟲</button>
          <button type="button" aria-label="右转" className="h-9 w-9 rounded-md border border-[var(--border)] text-base disabled:opacity-40" disabled={!selected} onClick={() => selected && patchSelected({ rotY: selected.rotY - Math.PI / 12 })}>⟳</button>
        </div>
        <p className="pt-1.5 text-[11px] text-[var(--dim)]">
          拖动画面可旋转视角，滚轮 / 双指缩放；先点选对象，再用方向键摆位。
        </p>
      </div>
    </div>
  );
}
