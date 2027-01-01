"use client";

import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { RoundedBox, Text } from "@react-three/drei";
import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { profile } from "@/data/profile";
import { air } from "./atmosphere";
import { Pads } from "./play/Pads";
import { CHAT, fx } from "./play/rules";
import { Scan } from "./play/Scan";
import { Threats } from "./play/Threats";
import { getView, ripple, stopAngle, STOPS, stopPos, useGame, useSaved, world, type StopId } from "./state";

/* ------------------------------ materials ------------------------------ */

const std = (color: string, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

/** Fine grain so large faces do not look like plastic. */
let grainTex: THREE.Texture | null = null;
function grain() {
  if (grainTex) return grainTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  const d = x.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) {
    const n = 150 + Math.random() * 80 + Math.sin((i % 256) * 0.2) * 8;
    d.data.set([n, n, n, 255], i * 4);
  }
  x.putImageData(d, 0, 0);
  grainTex = new THREE.CanvasTexture(c);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.repeat.set(0.35, 0.35);
  return grainTex;
}
const cache: Record<string, THREE.MeshStandardMaterial> = {};
const mat = (k: string, make: () => THREE.MeshStandardMaterial) => (cache[k] ??= make());
const M = {
  basalt: () => mat("basalt", () => std("#4a5272", 0.5, 0.1, { roughnessMap: grain() })),
  ink: () => mat("ink", () => std("#2b3768", 0.3, 0.25, { roughnessMap: grain() })),
  pale: () => mat("pale", () => std("#e9e1d8", 0.55, 0, { roughnessMap: grain() })),
  brass: () => mat("brass", () => std("#d8a45c", 0.26, 1, { roughnessMap: grain() })),
  copper: () => mat("copper", () => std("#e39a6c", 0.34, 0.8, { roughnessMap: grain() })),
  steel: () => mat("steel", () => std("#9aa6bd", 0.25, 1, { roughnessMap: grain() })),
};
const glowMat = (c: string, k = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false });

const rand = (i: number, k = 1) => Math.abs((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1);

/** Set by the landmark around it, so crowds can thin out when nobody is near. */
const Near = createContext<{ current: boolean }>({ current: true });

/** Instances from a list of transforms, set once. */
function Many({ geo, material, at, thin = 1 }: { thin?: number; geo: THREE.BufferGeometry; material: THREE.Material; at: { p: [number, number, number]; r?: [number, number, number]; s?: number | [number, number, number]; q?: THREE.Quaternion }[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const o = new THREE.Object3D();
    at.forEach((a, i) => {
      o.position.set(...a.p);
      if (a.q) o.quaternion.copy(a.q);
      else o.rotation.set(...(a.r ?? [0, 0, 0]));
      if (Array.isArray(a.s)) o.scale.set(...a.s);
      else o.scale.setScalar(a.s ?? 1);
      o.updateMatrix();
      ref.current?.setMatrixAt(i, o.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [at]);
  const near = useContext(Near);
  useFrame(() => {
    if (ref.current && thin < 1) ref.current.count = near.current ? at.length : Math.floor(at.length * thin);
  });
  return <instancedMesh ref={ref} args={[geo, material, at.length]} frustumCulled={false} />;
}

const rockGeo = () => {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + Math.sin(v.x * 3.1 + v.y * 2) * 0.12 + Math.sin(v.z * 4.3 + v.x) * 0.1 + Math.sin(v.y * 7 + v.z * 5) * 0.05;
    v.multiplyScalar(n);
    p.setXYZ(i, v.x, v.y * 0.6, v.z);
  }
  g.computeVertexNormals();
  return g;
};

function Rocks({ r, n = 14, seed = 1 }: { r: number; n?: number; seed?: number }) {
  const geo = useMemo(() => rockGeo(), []);
  const at = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + rand(i, seed) * 0.5;
        const d = r * (0.86 + rand(i, seed + 2) * 0.3);
        return { p: [Math.cos(a) * d, -0.12, Math.sin(a) * d] as [number, number, number], r: [0, rand(i, seed + 4) * 6, 0] as [number, number, number], s: 0.35 + rand(i, seed + 3) ** 2 * 1.3 };
      }),
    [n, r, seed],
  );
  return <Many geo={geo} material={M.basalt()} at={at} />;
}

/* ------------------------------ surfacing ------------------------------ */

const ahead = new THREE.Vector3();

/** Lifts a landmark out of the water once the walk begins, and skips drawing it when it is out of view. */
function Surface({ id, children }: { id: StopId; children: React.ReactNode }) {
  const i = STOPS.findIndex((s) => s.id === id);
  const stop = STOPS[i];
  const pos = useMemo(() => stopPos(i), [i]);
  const ref = useRef<THREE.Group>(null);
  const near = useRef(true);
  const sunk = -stop.height * 1.25 - 1;
  const s = useRef({ y: sunk, v: 0, wake: 0, fresh: true });
  // the ones in front come up first
  const delay = 0.5 + Math.min(i, STOPS.length - i) * 0.22;
  useFrame((state, delta) => {
    const g = ref.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const st = s.current;
    const d = Math.hypot(world.pos.x - pos.x, world.pos.z - pos.z);
    const goal = world.started && world.time - world.startedAt > delay ? 0 : sunk;
    near.current = d < 34;
    const direct = (st.fresh || world.snap) && world.started;
    st.fresh = false;
    if (direct || world.calm) {
      st.y = world.started ? 0 : sunk;
      st.v = 0;
    } else {
      // a heavy, slightly underdamped lift
      st.v += ((goal - st.y) * 1.5 - st.v * 2.1) * dt;
      st.y += st.v * dt;
      st.wake += dt;
      if (Math.abs(st.v) > 1.2 && st.wake > 0.5) {
        st.wake = 0;
        const a = world.time * 2.4;
        const r = stop.radius || 8;
        ripple(pos.x + Math.cos(a) * r * 0.7, pos.z + Math.sin(a) * r * 0.7, 2.4);
      }
    }
    g.position.y = st.y;

    // is any of it inside the view? the sea mirrors the same slice, so one test serves both
    const cam = state.camera as THREE.PerspectiveCamera;
    cam.getWorldDirection(ahead);
    const dx = pos.x - cam.position.x;
    const dz = pos.z - cam.position.z;
    const far = Math.hypot(dx, dz);
    const wide = id === "skills" ? 46 : stop.radius + 9;
    const off = Math.abs(THREE.MathUtils.euclideanModulo(Math.atan2(dx, -dz) - Math.atan2(ahead.x, -ahead.z) + Math.PI, Math.PI * 2) - Math.PI);
    const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect);
    g.visible = st.y > sunk * 0.96 && (far < wide || off < half + Math.asin(Math.min(1, wide / far)));
  });
  return (
    <Near.Provider value={near}>
      <group ref={ref} position={[pos.x, -100, pos.z]} rotation={[0, -stopAngle(i), 0]}>
        {children}
      </group>
    </Near.Provider>
  );
}

/* ------------------------------ the name ------------------------------ */

export function Name() {
  const font = useLoader(FontLoader, "/world/name.json");
  const aspect = useThree((s) => s.size.width / s.size.height);
  const scale = THREE.MathUtils.clamp(aspect / 1.5, 0.4, 1);
  const letters = useMemo(() => {
    const size = 5.6;
    return ["VINAYAK", "POTDAR"].flatMap((word, row) => {
      let x = 0;
      const out = word.split("").map((ch, i) => {
        const geo = new TextGeometry(ch, { font, size, depth: 1.5, curveSegments: 14, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.1, bevelSegments: 4 });
        const g = font.data.glyphs[ch];
        const w = ((g?.ha ?? 1000) / 1000) * size;
        const l = { geo, x, row, i };
        x += w * 0.985;
        return l;
      });
      return out.map((l) => ({ ...l, x: l.x - x / 2 }));
    });
  }, [font]);
  const material = useMemo(() => std("#232c78", 0.24, 0.35, { roughnessMap: grain(), fog: false, emissiveIntensity: 0 } as THREE.MeshStandardMaterialParameters), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const ys = useRef<number[]>([]);
  const born = useRef(-1);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (born.current < 0) born.current = world.time;
    const age = world.time - born.current;
    // letters dive when the walk begins, and come back for the finale
    const finale = getView().finale;
    const close = world.started && !finale;
    // lit from inside for the night finale
    material.emissive.set("#a78bff");
    material.emissiveIntensity = THREE.MathUtils.damp(material.emissiveIntensity, finale ? 0.75 : 0, 1.4, dt);
    letters.forEach((l, k) => {
      const m = refs.current[k];
      if (!m) return;
      const home = (1 - l.row) * 6.3 + 0.15;
      const order = l.row * 4 + Math.abs(l.i - 3);
      const up = age > 0.25 + order * 0.11 && !(close && world.time - world.startedAt > order * 0.07);
      const goal = up ? home + (world.calm ? 0 : Math.sin(world.time * 0.9 + k * 0.7) * 0.07) : -9 + home * 0.2;
      const y = ys.current[k] ?? -9;
      const n = world.calm || world.snap ? goal : THREE.MathUtils.damp(y, goal, up ? 2.1 : 2.8, dt);
      if (y < 0 !== n < 0) ripple(l.x * scale, -14, 2);
      ys.current[k] = n;
      m.position.y = n;
      m.rotation.x = world.calm ? 0 : (goal - n) * 0.035;
      m.visible = n > -8.5;
    });
  });
  return (
    <group position={[0, 0, -14]} scale={scale}>
      {letters.map((l, k) => (
        <mesh key={k} ref={(m) => void (refs.current[k] = m)} geometry={l.geo} material={material} position={[l.x, -20, 0]} />
      ))}
    </group>
  );
}

/* ------------------------------ landmarks ------------------------------ */

/** Half a ring. The water completes the circle. */
function Gate() {
  const light = useMemo(() => glowMat("#ffcf96", 2.6), []);
  const spark = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const a = Math.PI * (0.5 + 0.5 * Math.sin(world.time * 0.5));
    spark.current?.position.set(Math.cos(a) * 8.05, Math.sin(a) * 8.05, 0);
  });
  return (
    <>
      <mesh material={M.ink()}>
        <torusGeometry args={[8.6, 0.55, 24, 120]} />
      </mesh>
      <mesh material={light}>
        <torusGeometry args={[8.05, 0.045, 10, 160]} />
      </mesh>
      <mesh material={M.brass()}>
        <torusGeometry args={[9.15, 0.07, 10, 160]} />
      </mesh>
      <mesh ref={spark} material={light}>
        <sphereGeometry args={[0.2, 20, 20]} />
      </mesh>
      <group position={[-8.6, 0, 0]}><Rocks r={1.5} n={8} seed={3} /></group>
      <group position={[8.6, 0, 0]}><Rocks r={1.5} n={8} seed={5} /></group>
    </>
  );
}

function windows(seed: number) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 128, 512);
  for (let r = 0; r < 42; r++)
    for (let k = 0; k < 8; k++) {
      const n = rand(r * 8 + k, seed);
      if (n < 0.4) continue;
      x.fillStyle = `rgba(255,${190 + n * 40},${120 + n * 70},${0.25 + n * 0.75})`;
      x.fillRect(5 + k * 15.4, 8 + r * 12, 10, 6);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** One tower per platform, joined by lit bridges. */
function Towers() {
  const faces = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const { id, step } = useGame();
  const done = useSaved().done.includes("colab");
  useFrame((_, delta) => {
    // dim until switched on, one tower per light
    for (let i = 0; i < 5; i++) {
      const on = id === "colab" ? step > i : done;
      fx.towers[i] = THREE.MathUtils.damp(fx.towers[i], on ? 1 : 0, 3.5, Math.min(delta, 0.05));
      for (let f = 0; f < 4; f++) {
        const m = faces.current[i * 4 + f];
        if (m) m.emissiveIntensity = 0.3 + fx.towers[i] * 1.7;
      }
    }
  });
  const list = useMemo(
    () =>
      ([
        [-6.6, 10.2, -1, 2.7],
        [-3.4, 15, 1.6, 3.1],
        [1.3, 11.5, 3.2, 3.3],
        [4.9, 13.4, -1.2, 2.8],
        [-0.6, 8.2, -3.9, 3.4],
      ] as const).map(([x, h, z, w], i) => ({ x, h, z, w, map: windows(i + 2) })),
    [],
  );
  const bridge = useMemo(() => glowMat("#ffd08a", 1.8), []);
  return (
    <>
      {list.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} rotation={[0, 0.25, 0]}>
          <RoundedBox args={[t.w, t.h + 2, t.w]} radius={0.16} smoothness={4} position={[0, t.h / 2 - 1, 0]} material={M.ink()} />
          {[0, 1, 2, 3].map((f) => (
            <group key={f} rotation={[0, (f * Math.PI) / 2, 0]}>
              <mesh position={[0, t.h / 2, t.w / 2 + 0.012]}>
                <planeGeometry args={[t.w * 0.84, t.h * 0.9]} />
                <meshStandardMaterial ref={(m) => void (faces.current[i * 4 + f] = m)} color="#0c1224" roughness={0.32} metalness={0.7} emissive="#ffffff" emissiveMap={t.map} emissiveIntensity={1.5} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, t.h + 0.03, 0]} material={M.brass()}>
            <boxGeometry args={[t.w * 0.7, 0.07, t.w * 0.7]} />
          </mesh>
        </group>
      ))}
      <mesh position={[-1, 7.3, 2.4]} rotation={[0, -0.33, 0]} material={bridge}><boxGeometry args={[3.4, 0.07, 0.35]} /></mesh>
      <mesh position={[3.1, 9.2, 1]} rotation={[0, 0.88, 0]} material={bridge}><boxGeometry args={[3.6, 0.07, 0.35]} /></mesh>
      <Rocks r={7.4} n={20} seed={7} />
    </>
  );
}

const shieldShape = (k: number) => {
  const s = new THREE.Shape();
  s.moveTo(0, 6.2 * k);
  s.quadraticCurveTo(2.4 * k, 5.1 * k, 4.9 * k, 5 * k);
  s.bezierCurveTo(5.1 * k, 0.2 * k, 3.6 * k, -3.8 * k, 0, -6 * k);
  s.bezierCurveTo(-3.6 * k, -3.8 * k, -5.1 * k, 0.2 * k, -4.9 * k, 5 * k);
  s.quadraticCurveTo(-2.4 * k, 5.1 * k, 0, 6.2 * k);
  return s;
};
const extrude = (s: THREE.Shape, depth: number, bevel: number) => {
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 40 });
  g.translate(0, 0, -depth / 2);
  return g;
};

/** Hostile shards fly in and die on the shield. */
function Shield() {
  const plates = useMemo(() => [extrude(shieldShape(1), 0.8, 0.18), extrude(shieldShape(0.8), 0.3, 0.1), extrude(shieldShape(0.5), 0.25, 0.08)], []);
  const edge = useMemo(() => {
    const pts = shieldShape(0.9).getPoints(60).map((p) => new THREE.Vector3(p.x, p.y, 0.62));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, 0.05, 8, true);
  }, []);
  const blue = useMemo(() => glowMat("#6fd0ff", 2.6), []);
  const red = useMemo(() => glowMat("#ff3d2e", 2.4), []);
  const N = 9;
  const shards = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const scan = useRef<THREE.Mesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  const geo = useMemo(() => new THREE.OctahedronGeometry(0.2, 0).scale(0.6, 0.6, 2.4), []);
  const pulse = useRef([0, 0, 0].map(() => ({ t: 9, x: 0, y: 0 })));
  const last = useRef<number[]>([]);
  const wave = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    const hit = world.time - fx.shield;
    if (wave.current) {
      wave.current.visible = hit < 0.7;
      wave.current.scale.setScalar(0.6 + hit * 2.4);
      (wave.current.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - hit / 0.7);
    }
    for (let i = 0; i < N; i++) {
      const t = (world.time * 0.22 + i / N) % 1;
      const hx = (rand(i, 3) - 0.5) * 6;
      const hy = (rand(i, 5) - 0.4) * 6;
      const sx = hx + (rand(i, 7) - 0.5) * 18;
      const sy = hy + 4 + rand(i, 9) * 7;
      const e = t * t;
      o.position.set(THREE.MathUtils.lerp(sx, hx, e), THREE.MathUtils.lerp(sy, hy, e), THREE.MathUtils.lerp(13, 0.9, e));
      o.lookAt(hx, hy, 0.5);
      o.scale.setScalar(Math.min(1, t * 6));
      o.updateMatrix();
      shards.current?.setMatrixAt(i, o.matrix);
      if ((last.current[i] ?? 0) > t) {
        const p = pulse.current.reduce((a, b) => (a.t > b.t ? a : b));
        p.t = 0;
        p.x = hx;
        p.y = hy;
      }
      last.current[i] = t;
    }
    if (shards.current) shards.current.instanceMatrix.needsUpdate = true;
    pulse.current.forEach((p, i) => {
      p.t += dt;
      const r = rings.current[i];
      if (!r) return;
      r.visible = p.t < 0.9;
      r.position.set(p.x, p.y, 0.85);
      r.scale.setScalar(0.3 + p.t * 2.6);
      (r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p.t / 0.9);
    });
    if (scan.current) scan.current.rotation.z = -world.time * 0.6;
  });
  return (
    <group>
      <group position={[0, 6.1, 0]} rotation={[-0.05, 0, 0]}>
        <mesh geometry={plates[0]} material={M.ink()} />
        <mesh geometry={plates[1]} material={M.steel()} position={[0, 0, 0.55]} />
        <mesh geometry={plates[2]} material={M.ink()} position={[0, 0, 0.85]} />
        <mesh geometry={edge} material={blue} />
        <mesh position={[0, 0.5, 1.12]} material={blue}><torusGeometry args={[1.25, 0.05, 10, 80]} /></mesh>
        <mesh ref={scan} position={[0, 0.5, 1.12]} material={blue}><torusGeometry args={[1.6, 0.035, 8, 60, Math.PI * 0.7]} /></mesh>
        <mesh position={[0, 0.5, 1.1]} material={blue}><sphereGeometry args={[0.42, 32, 32]} /></mesh>
        <mesh ref={wave} position={[0, 0, 1.3]} visible={false}>
          <ringGeometry args={[4.6, 5, 80]} />
          <meshBasicMaterial color={new THREE.Color("#8fe0ff").multiplyScalar(2.4)} transparent toneMapped={false} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
        </mesh>
        <instancedMesh ref={shards} args={[geo, red, N]} frustumCulled={false} />
        {[0, 1, 2].map((i) => (
          <mesh key={i} ref={(m) => void (rings.current[i] = m)} visible={false}>
            <ringGeometry args={[0.8, 0.9, 48]} />
            <meshBasicMaterial color={new THREE.Color("#8fe0ff").multiplyScalar(2)} transparent toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        ))}
      </group>
      <Rocks r={4.2} n={16} seed={11} />
    </group>
  );
}

function gearGeo(teeth: number, r: number, depth: number) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const th = (r * step) / 2;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const P = (ang: number, rad: number) => [Math.cos(ang) * rad, Math.sin(ang) * rad] as const;
    const pts = [P(a - step * 0.27, r - th * 0.62), P(a - step * 0.16, r + th * 0.5), P(a + step * 0.16, r + th * 0.5), P(a + step * 0.27, r - th * 0.62)];
    pts.forEach(([x, y], k) => (i === 0 && k === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  }
  s.closePath();
  // spokes
  const n = r > 4 ? 6 : 5;
  const inner = r * 0.27;
  const outer = r * 0.74;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + 0.13;
    const a1 = ((i + 1) / n) * Math.PI * 2 - 0.13;
    const h = new THREE.Path();
    h.absarc(0, 0, outer, a0, a1, false);
    h.absarc(0, 0, inner, a1 - 0.14, a0 + 0.14, true);
    h.closePath();
    s.holes.push(h);
  }
  return extrude(s, depth, 0.08);
}

function Hub({ r, light }: { r: number; light: THREE.Material }) {
  return (
    <>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={M.ink()}><cylinderGeometry args={[r, r, 1.5, 40]} /></mesh>
      <mesh position={[0, 0, 0.77]} material={light}><torusGeometry args={[r * 0.66, 0.045, 10, 60]} /></mesh>
    </>
  );
}

/** Meshing gears, half drowned. They only turn because every tooth does its job. */
function Gears() {
  const g = useMemo(() => [gearGeo(24, 6, 1), gearGeo(14, 3.5, 1), gearGeo(10, 2.5, 1)], []);
  const hub = useMemo(() => glowMat("#ffb36b", 2.3), []);
  const a = useRef<THREE.Group>(null);
  const b = useRef<THREE.Group>(null);
  const c = useRef<THREE.Group>(null);
  const turn = useRef(0);
  const { id, step } = useGame();
  const done = useSaved().done.includes("fixmate");
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    // jammed until the bolts are in: it strains, slips back, and strains again
    fx.gears = THREE.MathUtils.damp(fx.gears, id === "fixmate" ? step * 0.12 : done ? 1 : 0, 1.6, dt);
    turn.current += dt * 0.3 * fx.gears;
    const strain = world.calm ? 0 : (1 - fx.gears) * Math.max(0, Math.sin(world.time * 2.1)) ** 6 * Math.sin(world.time * 34) * 0.012;
    const t = turn.current + strain;
    if (a.current) a.current.rotation.z = t;
    if (b.current) b.current.rotation.z = -t * (24 / 14) + 0.12;
    if (c.current) c.current.rotation.z = t * (24 / 10) + 0.2;
  });
  return (
    <group>
      <group ref={a} position={[-1.2, 2.6, 0]}><mesh geometry={g[0]} material={M.copper()} /><Hub r={1.1} light={hub} /></group>
      <group ref={b} position={[6.1, 8.55, 0]}><mesh geometry={g[1]} material={M.steel()} /><Hub r={0.7} light={hub} /></group>
      <group ref={c} position={[7.25, 2.63, 0]}><mesh geometry={g[2]} material={M.brass()} /><Hub r={0.5} light={hub} /></group>
      <mesh position={[6.1, 3.6, -1]} material={M.basalt()}><boxGeometry args={[0.7, 9.6, 0.6]} /></mesh>
      <Rocks r={6.6} n={18} seed={17} />
    </group>
  );
}

/** A glasshouse with one tree, being read by a slow ring of light. */
function Glasshouse() {
  const R = 7.6;
  const { struts, nodes, glass } = useMemo(() => {
    const ico = new THREE.IcosahedronGeometry(R, 2);
    const e = new THREE.EdgesGeometry(ico, 0.1).attributes.position;
    const struts: { p: [number, number, number]; q: THREE.Quaternion; s: [number, number, number] }[] = [];
    const seen = new Map<string, [number, number, number]>();
    const A = new THREE.Vector3();
    const B = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < e.count; i += 2) {
      A.fromBufferAttribute(e, i);
      B.fromBufferAttribute(e, i + 1);
      if (A.y < -0.8 || B.y < -0.8) continue;
      const len = A.distanceTo(B);
      const m = A.clone().add(B).multiplyScalar(0.5);
      struts.push({ p: [m.x, m.y, m.z], q: new THREE.Quaternion().setFromUnitVectors(Y, B.clone().sub(A).normalize()), s: [1, len, 1] });
      for (const v of [A, B]) seen.set(v.toArray().map((n) => n.toFixed(1)).join(), [v.x, v.y, v.z]);
    }
    return { struts, nodes: [...seen.values()].map((p) => ({ p })), glass: ico };
  }, []);
  const strut = useMemo(() => new THREE.CylinderGeometry(0.055, 0.055, 1, 8), []);
  const ball = useMemo(() => new THREE.SphereGeometry(0.13, 14, 14), []);
  const leaf = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.32, 0.35, 0, 1);
    s.quadraticCurveTo(-0.32, 0.35, 0, 0);
    return new THREE.ShapeGeometry(s, 6);
  }, []);
  const sick = useMemo(() => [new THREE.Color("#b9843c"), new THREE.Color("#4fae62"), new THREE.Color("#7a4a14"), new THREE.Color("#2f8f4a")], []);
  const green = useMemo(() => std("#4fae62", 0.6, 0, { side: THREE.DoubleSide, emissive: new THREE.Color("#2f8f4a"), emissiveIntensity: 0.55 }), []);
  const leaves = useMemo(() => {
    const out: { p: [number, number, number]; r: [number, number, number]; s: number }[] = [];
    const clumps: [number, number, number, number][] = [[0, 5.1, 0, 1.9], [1.7, 4.2, 0.6, 1.35], [-1.6, 4.4, -0.5, 1.4], [0.4, 4, -1.6, 1.25], [-0.5, 3.9, 1.6, 1.2]];
    clumps.forEach(([x, y, z, r], c) => {
      for (let i = 0; i < 150; i++) {
        const u = rand(i, c * 7 + 1) * 2 - 1;
        const a = rand(i, c * 7 + 2) * Math.PI * 2;
        const k = r * (0.72 + rand(i, c * 7 + 3) * 0.34);
        const q = Math.sqrt(1 - u * u);
        out.push({ p: [x + Math.cos(a) * q * k, y + u * k * 0.8, z + Math.sin(a) * q * k], r: [rand(i, 4) * 6, a, rand(i, 5) * 6], s: 0.45 + rand(i, 6) * 0.4 });
      }
    });
    // undergrowth
    for (let i = 0; i < 220; i++) {
      const a = rand(i, 21) * Math.PI * 2;
      const d = 1 + Math.sqrt(rand(i, 22)) * 5.3;
      out.push({ p: [Math.cos(a) * d, 0.45, Math.sin(a) * d], r: [(rand(i, 23) - 0.5) * 1.3, a, (rand(i, 24) - 0.5) * 1.3], s: 0.6 + rand(i, 25) * 0.9 });
    }
    return out;
  }, []);
  const trunk = useMemo(
    () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.25, 1.3, 0.1], [-0.1, 2.6, -0.1], [0.1, 4.2, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 30, 0.24, 10),
    [],
  );
  const ringMat = useMemo(() => glowMat("#9dffb8", 2.4), []);
  const ring = useRef<THREE.Mesh>(null);
  const scanning = useGame().id === "plant-care-ai";
  const pink = useMemo(() => glowMat("#ffb3d1", 1.3), []);
  const petals = useRef<THREE.Group>(null);
  useFrame(() => {
    green.color.lerpColors(sick[0], sick[1], fx.tree);
    green.emissive.lerpColors(sick[2], sick[3], fx.tree);
    petals.current?.children.forEach((c, i) => c.scale.setScalar(Math.max(0.001, THREE.MathUtils.smoothstep(fx.tree * 1.6 - i * 0.02, 0, 0.5))));
    const y = scanning ? 0.5 + fx.scan * 6 : 3.4 + Math.sin(world.time * 0.7) * 2.7;
    if (!ring.current) return;
    ring.current.position.y = y;
    ring.current.scale.setScalar(Math.sqrt(Math.max(0.1, (R - 0.35) ** 2 - y * y)));
  });
  return (
    <>
      <mesh position={[0, 0.06, 0]} material={M.basalt()}><cylinderGeometry args={[7.5, 7.8, 0.6, 64]} /></mesh>
      <Many geo={strut} material={M.brass()} at={struts} />
      <Many geo={ball} material={M.brass()} at={nodes} />
      {/* layer 1: seen by the camera, skipped by the reflection */}
      <mesh geometry={glass} renderOrder={2} layers={1}>
        <meshStandardMaterial color="#d6fff0" transparent opacity={0.13} roughness={0.04} metalness={0} envMapIntensity={2.4} depthWrite={false} flatShading />
      </mesh>
      <mesh geometry={trunk}><meshStandardMaterial color="#5b4030" roughness={0.9} /></mesh>
      <Many geo={leaf} material={green} at={leaves} thin={0.6} />
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]} material={ringMat}><torusGeometry args={[1, 0.006, 8, 120]} /></mesh>
      <group ref={petals}>
        {Array.from({ length: 26 }, (_, i) => {
          const a = rand(i, 61) * Math.PI * 2;
          const u = rand(i, 62) * 1.6 - 0.5;
          return <mesh key={i} position={[Math.cos(a) * 2.5, 4.7 + u * 1.5, Math.sin(a) * 2.5]} material={pink}><sphereGeometry args={[0.13, 10, 8]} /></mesh>;
        })}
      </group>
      <Rocks r={8.6} n={20} seed={23} />
    </>
  );
}

/** Terraces of wheat under a paper sun. */
function Terraces({ low }: { low: boolean }) {
  const blade = useMemo(() => {
    const g = new THREE.ConeGeometry(0.035, 1, 3, 2, true);
    g.translate(0, 0.5, 0);
    const ear = new THREE.SphereGeometry(0.08, 5, 4).scale(0.85, 2.1, 0.85).translate(0, 1.02, 0);
    const a = g.toNonIndexed();
    const b = ear.toNonIndexed();
    const m = new THREE.BufferGeometry();
    for (const k of ["position", "normal"] as const)
      m.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], 3));
    return m;
  }, []);
  const wheat = useMemo(() => {
    const m = std("#e6b04a", 0.75, 0, { emissive: new THREE.Color("#a8671a"), emissiveIntensity: 0.35 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = air.uTime;
      s.vertexShader = "uniform float uTime;\n" + s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 ro=instanceMatrix*vec4(0.,0.,0.,1.);
         float w=sin(uTime*1.5+ro.x*.55+ro.z*.35)+.4*sin(uTime*3.7+ro.x*1.9);
         transformed.x+=w*.16*position.y*position.y;
         transformed.z+=w*.07*position.y*position.y;`,
      );
    };
    return m;
  }, []);
  const tiers = [[8.4, 0.5], [6.4, 1.5], [4.4, 2.5], [2.5, 3.5]] as const;
  const crop = useMemo(() => {
    const out: { p: [number, number, number]; r: [number, number, number]; s: number }[] = [];
    const n = low ? 220 : 340;
    tiers.forEach(([r, y], t) => {
      const inner = tiers[t + 1]?.[0] ?? 0;
      for (let i = 0; i < n * (r / 8.4); i++) {
        const a = rand(i, t * 9 + 1) * Math.PI * 2;
        const d = inner + 0.2 + Math.sqrt(rand(i, t * 9 + 2)) * (r - inner - 0.5);
        out.push({ p: [Math.cos(a) * d, y, Math.sin(a) * d], r: [0, a * 3, 0], s: 0.75 + rand(i, t * 9 + 3) * 0.55 });
      }
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [low]);
  const sunMat = useMemo(() => glowMat("#ffc65c", 1.7), []);
  const halo = useRef<THREE.Group>(null);
  useFrame(() => {
    if (halo.current) halo.current.rotation.z = world.time * 0.07;
  });
  return (
    <>
      {tiers.map(([r, y], i) => (
        <group key={i}>
          <mesh position={[0, y - 0.8, 0]} material={M.pale()}><cylinderGeometry args={[r, r + 0.15, 1.6, 90]} /></mesh>
          <mesh position={[0, y + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[r - 0.12, 64]} />
            <meshStandardMaterial color="#5b3a22" roughness={1} />
          </mesh>
        </group>
      ))}
      <Many geo={blade} material={wheat} at={crop} thin={0.4} />
      <group position={[0, 8.4, -1]}>
        <mesh material={sunMat}><circleGeometry args={[1.7, 64]} /></mesh>
        <mesh material={sunMat} rotation={[0, Math.PI, 0]}><circleGeometry args={[1.7, 64]} /></mesh>
        <group ref={halo}>
          {Array.from({ length: 24 }, (_, i) => (
            <mesh key={i} rotation={[0, 0, (i / 24) * Math.PI * 2]} material={M.brass()}>
              <boxGeometry args={[0.05, i % 2 ? 5.2 : 6.1, 0.05]} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, -3, -0.15]} material={M.brass()}><cylinderGeometry args={[0.07, 0.07, 4.6, 12]} /></mesh>
      </group>
    </>
  );
}

const bubbleShape = (dir: 1 | -1) => {
  const w = 3.6;
  const h = 2.5;
  const r = 1.3;
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  if (dir === 1) {
    s.lineTo(-w + r, -h);
  }
  s.lineTo(dir === 1 ? w - 2.6 : -w + r, -h);
  if (dir === 1) {
    s.lineTo(w - 0.7, -h - 2);
    s.lineTo(w - r, -h);
  } else {
    s.lineTo(-w + 0.7, -h - 2);
    s.lineTo(-w + 2.6, -h);
    s.lineTo(w - r, -h);
  }
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
};

/** Two voices. Light crosses the gap each time one of them speaks. */
function Conversation() {
  const geo = useMemo(() => [extrude(bubbleShape(1), 0.8, 0.16), extrude(bubbleShape(-1), 0.8, 0.16)], []);
  const violet = useMemo(() => glowMat("#b9a6ff", 2.5), []);
  const dots = useRef<(THREE.Mesh | null)[]>([]);
  const N = 40;
  const stream = useRef<THREE.InstancedMesh>(null);
  const bead = useMemo(() => new THREE.SphereGeometry(0.085, 10, 10), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const { pick } = useGame();
  const said = pick >= 0 ? CHAT[pick] : null;
  const words = useRef<(THREE.Object3D | null)[]>([]);
  const sent = useRef({ pick: -1, at: 0 });
  useFrame((_, delta) => {
    const t = world.time;
    if (sent.current.pick !== pick) sent.current = { pick, at: t };
    const since = t - sent.current.at;
    words.current.forEach((w, k) => {
      if (!w) return;
      const show = said && since > (k ? 2.1 : 0);
      w.scale.setScalar(THREE.MathUtils.damp(w.scale.x, show ? 1 : 0.001, 9, Math.min(delta, 0.05)));
      w.visible = w.scale.x > 0.01;
    });
    const turn = said ? (since < 0.9 ? 0 : 1) : Math.floor(t / 2.6) % 2;
    dots.current.forEach((d, i) => {
      if (!d) return;
      const mine = (i < 3 ? 0 : 1) === turn;
      const k = mine ? Math.max(0, Math.sin(t * 7 - (i % 3) * 0.8)) : 0;
      d.position.y = k * 0.5;
      // dots give way to words
      const quiet = said && since > (i < 3 ? 0 : 2);
      d.scale.setScalar(quiet ? 0.001 : 0.85 + k * 0.35);
    });
    for (let i = 0; i < N; i++) {
      const u = (t * 0.38 + i / N) % 1;
      const k = turn ? 1 - u : u;
      const fade = Math.sin(u * Math.PI);
      o.position.set(THREE.MathUtils.lerp(-3.4, 3.4, k), 7.6 + Math.sin(k * Math.PI) * 2.4 + Math.sin(i * 2.1 + t) * 0.12, Math.sin(k * Math.PI * 2 + i) * 0.35);
      o.scale.setScalar(fade * (0.5 + rand(i, 2)));
      o.updateMatrix();
      stream.current?.setMatrixAt(i, o.matrix);
    }
    if (stream.current) stream.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      {[-1, 1].map((d, k) => (
        <group key={d} position={[d * 4.4, k ? 3.7 : 4.9, 0]} rotation={[0, -d * 0.32, 0]}>
          <mesh geometry={geo[k]} material={k ? M.pale() : M.ink()} />
          <group ref={(m) => void (words.current[k] = m)} position={[0, 0, 0.66]} scale={0.001}>
            <Text font="/world/label.ttf" fontSize={0.72} lineHeight={1.15} maxWidth={6.2} textAlign="center" color={k ? "#1a1c48" : "#ffffff"}>{said?.[k] ?? ""}</Text>
          </group>
          {[-1.3, 0, 1.3].map((x, i) => (
            <group key={x} position={[x, 0.1, 0.62]}>
              <mesh ref={(m) => void (dots.current[k * 3 + i] = m)} material={violet}><sphereGeometry args={[0.34, 28, 28]} /></mesh>
            </group>
          ))}
        </group>
      ))}
      <instancedMesh ref={stream} args={[bead, violet, N]} frustumCulled={false} />
      <group position={[-3.6, 0, 0]}><Rocks r={2.4} n={10} seed={29} /></group>
      <group position={[3.9, 0, 0]}><Rocks r={2.4} n={10} seed={31} /></group>
    </group>
  );
}

/** Skills as constellations. The sea shows them twice. */
function Constellations() {
  const portrait = useThree((s) => s.size.width < s.size.height);
  const groups = useMemo(() => {
    const names = Array.from(new Set(profile.skills.map((s) => s.group)));
    return names.map((name, g) => {
      const list = profile.skills.filter((s) => s.group === name);
      const spread = portrait ? 8.5 : 14;
      const cx = (g - (names.length - 1) / 2) * spread;
      const cy = 13 + (g % 2) * 7.5;
      const stars = list.map((s, i) => {
        const a = (i / list.length) * Math.PI * 2 + g * 0.7 + 0.3;
        const r = 2.9 + (i % 2) * 0.9;
        return { name: s.name, p: new THREE.Vector3(cx + Math.cos(a) * r * 1.45, cy + Math.sin(a) * r, -16 - Math.abs(cx) * 0.25 + rand(i, g) * 2) };
      });
      const line = new THREE.BufferGeometry().setFromPoints(stars.map((s) => s.p));
      return { name, stars, line };
    });
  }, [portrait]);
  const lineMat = useMemo(() => new THREE.LineBasicMaterial({ color: new THREE.Color("#8fc4ff"), transparent: true, opacity: 0.55, fog: false }), []);
  const star = useMemo(() => glowMat("#dcecff", 3), []);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((s) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.scale.setScalar(0.8 + 0.3 * Math.sin(world.time * 1.6 + i * 1.3));
      m.quaternion.copy(s.camera.quaternion);
    });
  });
  const starGeo = useMemo(() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 ? 0.1 : 0.42;
      if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.moveTo(r, 0);
    }
    return new THREE.ShapeGeometry(s);
  }, []);
  let n = 0;
  return (
    <>
      {groups.map((g) => (
        <group key={g.name}>
          <primitive object={new THREE.Line(g.line, lineMat)} />
          {g.stars.map((s) => {
            const k = n++;
            return (
              <group key={s.name} position={s.p}>
                <mesh ref={(m) => void (refs.current[k] = m)} geometry={starGeo} material={star} />
                <Text font="/world/label.ttf" fontSize={0.72} position={[0, -0.72, 0]} anchorY="top" color="#ffffff" outlineWidth={0.05} outlineBlur={0.16} outlineColor="#2a2470" outlineOpacity={0.9} material-fog={false}>
                  {s.name}
                </Text>
              </group>
            );
          })}
        </group>
      ))}
    </>
  );
}

/** Three monoliths, tallest for the win. */
function Monoliths() {
  const list = [
    { x: 0, h: 12.4, z: 0, label: "1", light: "#ffdf9e" },
    { x: -4.4, h: 8.6, z: 1.6, label: "2", light: "#cfe0ff" },
    { x: 4.2, h: 6.4, z: 1.9, label: "10", light: "#ffb48a" },
  ];
  const glow = useMemo(() => list.map((l) => glowMat(l.light, 2.2)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  const geo = useMemo(() => list.map((l) => {
    const g = new THREE.CylinderGeometry(1.15, 1.75, l.h + 2, 4, 1);
    g.rotateY(Math.PI / 4);
    return g.toNonIndexed();
  }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  useMemo(() => geo.forEach((g) => g.computeVertexNormals()), [geo]);
  const halo = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!halo.current) return;
    halo.current.rotation.y = world.time * 0.4;
    halo.current.position.y = 14 + Math.sin(world.time * 0.9) * 0.25;
  });
  return (
    <group rotation={[0, -0.2, 0]}>
      {list.map((l, i) => (
        <group key={l.label} position={[l.x, 0, l.z]}>
          <mesh geometry={geo[i]} material={M.ink()} position={[0, l.h / 2 - 1, 0]} />
          <mesh position={[0, l.h + 0.06, 0]} material={glow[i]}><boxGeometry args={[1.5, 0.08, 1.5]} /></mesh>
          <Text font="/world/label.ttf" fontSize={1.5} position={[0, l.h - 2, 1.0]} rotation={[-0.045, 0, 0]} color={l.light}>
            {l.label}
          </Text>
        </group>
      ))}
      <group ref={halo}>
        <mesh rotation={[1.25, 0, 0]} material={M.brass()}><torusGeometry args={[1.9, 0.07, 12, 100]} /></mesh>
        <mesh rotation={[1.9, 0.3, 0]} material={glow[0]}><torusGeometry args={[1.5, 0.03, 10, 100]} /></mesh>
      </group>
      <Rocks r={5.8} n={20} seed={37} />
    </group>
  );
}

function Lighthouse() {
  const tower = useMemo(
    () => new THREE.LatheGeometry([[2.7, -1], [2.5, 0.4], [1.95, 3], [1.6, 7], [1.4, 11.4], [1.4, 12], [2.1, 12.3], [2.1, 12.6], [0, 12.6]].map(([x, y]) => new THREE.Vector2(x, y)), 72),
    [],
  );
  const lamp = useMemo(() => glowMat("#fff0c2", 4), []);
  const beam = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: "varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: "uniform float uOn; varying vec2 vU; void main(){ float k=clamp(vU.y,0.,1.); /* MSAA can push uv below 0, and pow() of that is NaN */ gl_FragColor=vec4(vec3(1.,.9,.68)*1.3,pow(k,2.6)*.3*uOn); }",
        uniforms: { uOn: { value: 0 } },
      }),
    [],
  );
  const cone = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.25, 3.6, 42, 40, 1, true);
    g.translate(0, -21, 0);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  const spin = useRef<THREE.Group>(null);
  const warm = useMemo(() => new THREE.Color("#fff0c2"), []);
  const lit = useSaved().done.includes("contact");
  useFrame((_, delta) => {
    fx.lamp = THREE.MathUtils.damp(fx.lamp, lit ? 1 : 0, 2.2, Math.min(delta, 0.05));
    beam.uniforms.uOn.value = fx.lamp;
    lamp.color.copy(warm).multiplyScalar(0.25 + fx.lamp * 3.75);
    if (spin.current) spin.current.rotation.y = world.time * 0.45;
  });
  const windowMat = useMemo(() => glowMat("#ffd28a", 2), []);
  return (
    <>
      <mesh geometry={tower} material={M.pale()} />
      {[3.4, 7.2].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} material={M.copper()}><cylinderGeometry args={[i ? 1.62 : 1.93, i ? 1.68 : 2.02, 1.1, 72]} /></mesh>
      ))}
      {[5.3, 9.3].map((y) => (
        <mesh key={y} position={[0.55, y, 1.5]} rotation={[0, 0.35, 0]} material={windowMat}><boxGeometry args={[0.34, 0.75, 0.3]} /></mesh>
      ))}
      <group position={[0, 12.6, 0]}>
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return <mesh key={i} position={[Math.cos(a) * 1.05, 0.95, Math.sin(a) * 1.05]} material={M.ink()}><cylinderGeometry args={[0.045, 0.045, 1.9, 8]} /></mesh>;
        })}
        <mesh position={[0, 0.95, 0]} material={lamp}><sphereGeometry args={[0.55, 32, 32]} /></mesh>
        <mesh position={[0, 2.5, 0]} material={M.copper()}><coneGeometry args={[1.5, 1.3, 48]} /></mesh>
        <mesh position={[0, 3.35, 0]} material={M.brass()}><sphereGeometry args={[0.17, 20, 20]} /></mesh>
        <group ref={spin} position={[0, 0.95, 0]}>
          <mesh geometry={cone} material={beam} />
          <mesh geometry={cone} material={beam} rotation={[0, Math.PI, 0]} />
        </group>
      </group>
      {/* steps down to the water */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[2.4 + i * 0.62, 0.95 - i * 0.16, 1.5 + i * 0.5]} rotation={[0, -0.7, 0]} material={M.pale()}><boxGeometry args={[0.9, 0.2, 2]} /></mesh>
      ))}
      <Rocks r={4.3} n={26} seed={41} />
      <Rocks r={5.6} n={14} seed={43} />
    </>
  );
}

const PLOTS: [number, number][] = [[-6.5, 12.5], [0, 14.5], [6.5, 12.5]];
/** Three small fields that grow once you have run over them. */
function Plots() {
  const { id, step } = useGame();
  const done = useSaved().done.includes("kheti-buddy");
  const hit = useRef<number[]>([]);
  const grown = useRef<(THREE.Group | null)[]>([]);
  useEffect(() => {
    if (id === "kheti-buddy" && step === 0) hit.current = [];
  }, [id, step]);
  useFrame((_, delta) => {
    grown.current.forEach((g, i) => {
      if (!g) return;
      const on = id === "kheti-buddy" ? hit.current.includes(i) : done;
      fx.plots[i] = THREE.MathUtils.damp(fx.plots[i], on ? 1 : 0, 2.4, Math.min(delta, 0.05));
      g.scale.set(1, Math.max(0.001, fx.plots[i]), 1);
      g.visible = fx.plots[i] > 0.01;
      g.rotation.z = world.calm ? 0 : Math.sin(world.time * 1.4 + i) * 0.03;
    });
  });
  const gold = useMemo(() => std("#e6b04a", 0.7, 0, { emissive: new THREE.Color("#a8671a"), emissiveIntensity: 0.5 }), []);
  return (
    <>
      {PLOTS.map(([x, z], i) => (
        <group key={i} position={[x, 0.1, z]}>
          <mesh position={[0, -0.12, 0]} material={M.pale()}><cylinderGeometry args={[1.8, 1.9, 0.2, 48]} /></mesh>
          <mesh position={[0, -0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.7, 40]} /><meshStandardMaterial color="#5b3a22" roughness={1} /></mesh>
          <group ref={(m) => void (grown.current[i] = m)}>
            {Array.from({ length: 26 }, (_, k) => {
              const a = k * 2.4;
              const r = Math.sqrt(k / 26) * 1.55;
              return (
                <mesh key={k} material={gold} position={[Math.cos(a) * r, 0.55, Math.sin(a) * r]}>
                  <coneGeometry args={[0.09, 1.1 + rand(k, i) * 0.5, 5]} />
                </mesh>
              );
            })}
          </group>
        </group>
      ))}
      <Pads id="kheti-buddy" at={PLOTS} labels={["Soil checked", "Crop chosen", "Price predicted"]} tint="#ffe08a" onHit={(i) => void hit.current.push(i)} />
    </>
  );
}

const towerNames = profile.experience[0].projects.map((p) => p.name);

export function Landmarks({ low }: { low: boolean }) {
  return (
    <>
      <Surface id="about"><Gate /></Surface>
      <Surface id="colab">
        <Towers />
        <Pads id="colab" at={[[-8.4, 11], [-4.3, 12.6], [0, 13.2], [4.3, 12.6], [8.4, 11]]} labels={towerNames} tint="#ffcf8a" onHit={() => {}} />
      </Surface>
      <Surface id="kavachx"><Shield /><Threats /></Surface>
      <Surface id="fixmate">
        <Gears />
        <Pads id="fixmate" jump at={[[-5.5, 10.5], [0, 12.5], [5.5, 10.5]]} labels={["Reported", "Assigned", "Fixed"]} tint="#ffb36b" onHit={() => {}} />
      </Surface>
      <Surface id="plant-care-ai"><Glasshouse /><Scan /></Surface>
      <Surface id="kheti-buddy">
        <Terraces low={low} />
        <Plots />
      </Surface>
      <Surface id="chitchat"><Conversation /></Surface>
      <Surface id="skills"><Constellations /></Surface>
      <Surface id="awards"><Monoliths /></Surface>
      <Surface id="contact"><Lighthouse /></Surface>
    </>
  );
}
