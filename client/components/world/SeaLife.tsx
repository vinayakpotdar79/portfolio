"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { air } from "./atmosphere";
import { RING, ripple, world } from "./state";

const rand = (i: number, k = 1) => Math.abs((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1);
const glow = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false });

/** A shoal of light that keeps the traveller company. */
function Fish() {
  const N = 18;
  const ref = useRef<THREE.InstancedMesh>(null);
  const [o] = useState(() => new THREE.Object3D());
  const camera = useThree((s) => s.camera);
  // on their own layer, so the sea does not mirror something that swims in it
  useEffect(() => {
    camera.layers.enable(1);
    ref.current?.layers.set(1);
  }, [camera]);
  const at = useRef(new THREE.Vector3());
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.42);
    s.quadraticCurveTo(0.15, 0.16, 0.02, -0.24);
    s.lineTo(0.14, -0.46);
    s.lineTo(-0.14, -0.46);
    s.lineTo(-0.02, -0.24);
    s.quadraticCurveTo(-0.15, 0.16, 0, 0.42);
    return new THREE.ShapeGeometry(s, 5).rotateX(Math.PI / 2);
  }, []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#a9f5ff").multiplyScalar(1.3), transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    at.current.lerp(world.pos, world.snap ? 1 : 1 - Math.exp(-dt * 1.6));
    const fast = world.vel.length() / 16;
    for (let i = 0; i < N; i++) {
      const way = i % 2 ? 1 : -1;
      const a = way * world.time * (0.35 + rand(i, 2) * 0.35) + i * 2.4;
      const r = 2.2 + rand(i, 3) * 5 + fast * 1.5;
      o.position.set(at.current.x + Math.cos(a) * r, 0.035, at.current.z + Math.sin(a) * r);
      o.rotation.y = -a + (way > 0 ? 0 : Math.PI) + Math.sin(world.time * 7 + i) * 0.28;
      o.scale.setScalar(0.42 + rand(i, 5) * 0.4);
      o.updateMatrix();
      ref.current?.setMatrixAt(i, o.matrix);
    }
    if (ref.current) {
      ref.current.instanceMatrix.needsUpdate = true;
      ref.current.visible = world.started;
    }
    mat.opacity = 0.1 + air.uNight.value * 0.5;
  });
  return <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} />;
}

/** Paper lanterns beyond the ring. */
function Lanterns({ low }: { low: boolean }) {
  const N = low ? 14 : 26;
  const ref = useRef<THREE.InstancedMesh>(null);
  const [o] = useState(() => new THREE.Object3D());
  const geo = useMemo(() => new THREE.CylinderGeometry(0.34, 0.26, 0.7, 6).translate(0, 0.38, 0), []);
  const mat = useMemo(() => glow("#ff8f4a", 1.5), []);
  useFrame(() => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + world.time * 0.004 + rand(i, 1) * 0.3;
      const r = RING + 12 + rand(i, 2) * 34;
      o.position.set(Math.cos(a) * r, Math.sin(world.time * 0.9 + i) * 0.07 - 0.04, Math.sin(a) * r);
      o.rotation.set(Math.sin(world.time * 0.7 + i) * 0.08, i, Math.cos(world.time * 0.8 + i) * 0.08);
      o.scale.setScalar(0.7 + rand(i, 3) * 0.7);
      o.updateMatrix();
      ref.current?.setMatrixAt(i, o.matrix);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} />;
}

const EVERY = 34;
/** Far out, something very large comes up to breathe. */
function Whale() {
  const ref = useRef<THREE.Group>(null);
  const s = useRef({ n: -1, a: 0, splash: 0 });
  const body = useMemo(() => {
    const pts = [[0, -9], [0.5, -8.4], [0.8, -6], [1.7, -2], [2.3, 2], [2.2, 5], [1.4, 7.6], [0, 8.8]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(36).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 28).rotateX(Math.PI / 2);
  }, []);
  const fluke = useMemo(() => {
    const f = new THREE.Shape();
    f.moveTo(0, 0);
    f.quadraticCurveTo(2, 0.4, 3.6, -1.6);
    f.quadraticCurveTo(1.6, -1.5, 0, -0.9);
    f.quadraticCurveTo(-1.6, -1.5, -3.6, -1.6);
    f.quadraticCurveTo(-2, 0.4, 0, 0);
    return new THREE.ShapeGeometry(f, 10).rotateX(Math.PI / 2);
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a3358", roughness: 0.3, side: THREE.DoubleSide }), []);
  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    const n = Math.floor(world.time / EVERY);
    const t = (world.time % EVERY) / 6.5;
    g.visible = world.started && !world.calm && n > 0 && t < 1;
    if (!g.visible) return;
    if (s.current.n !== n) {
      // somewhere ahead of whoever is watching
      s.current = { n, a: Math.atan2(world.pos.x - state.camera.position.x, -(world.pos.z - state.camera.position.z)) + (rand(n) - 0.5) * 0.9, splash: 0 };
    }
    const { a } = s.current;
    const r = 112;
    const along = (t - 0.5) * 34;
    g.position.set(Math.sin(a) * r + Math.cos(a) * along, Math.sin(t * Math.PI) * 9 - 4.5, -Math.cos(a) * r + Math.sin(a) * along);
    g.rotation.set(0, -a + Math.PI / 2, 0, "YXZ");
    g.rotateX(-Math.cos(t * Math.PI) * 0.75);
    if ((s.current.splash === 0 && t > 0.1) || (s.current.splash === 1 && t > 0.82)) {
      s.current.splash++;
      ripple(g.position.x, g.position.z, 7);
    }
  });
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={body} material={mat} />
      <mesh geometry={fluke} material={mat} position={[0, 0, -8.6]} />
      {[-1, 1].map((k) => (
        <mesh key={k} material={mat} position={[k * 2.6, -0.6, 2.6]} rotation={[0.2, k * 0.5, k * -0.5]} scale={[2.1, 0.16, 0.75]}><sphereGeometry args={[1, 16, 10]} /></mesh>
      ))}
    </group>
  );
}

const FLOCKS: [number, number][] = [[14, 14], [-20, 8], [6, -24]];
/** Birds resting on the water. Run at them and they go. */
function Resting() {
  const PER = 7;
  const N = FLOCKS.length * PER;
  const ref = useRef<THREE.InstancedMesh>(null);
  const [o] = useState(() => new THREE.Object3D());
  const since = useRef(FLOCKS.map(() => 99));
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    // a folded body with two wings; the wings lift with the vertical scale
    const v = [0, 0.1, 0.3, 0.85, 0.5, -0.1, 0, 0.1, -0.22, 0, 0.1, 0.3, 0, 0.1, -0.22, -0.85, 0.5, -0.1, 0, 0.16, 0.42, 0.1, 0, 0, -0.1, 0, 0, 0, 0.1, -0.45, -0.1, 0, 0, 0.1, 0, 0];
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#f5f1ff", side: THREE.DoubleSide }), []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    FLOCKS.forEach(([x, z], f) => {
      since.current[f] += dt;
      const t = since.current[f];
      if (t > 11 && Math.hypot(world.pos.x - x, world.pos.z - z) < 7.5 && world.vel.length() > 3) {
        since.current[f] = 0;
        ripple(x, z, 2);
      }
      const air = t < 9 ? Math.sin(Math.min(1, t / 9) * Math.PI) : 0;
      for (let i = 0; i < PER; i++) {
        const k = f * PER + i;
        const a = rand(k, 1) * 6.28;
        const spin = a + t * 0.7 * (i % 2 ? 1 : 0.8);
        const r = 0.8 + rand(k, 2) * 2.2 + air * (7 + rand(k, 3) * 7);
        const swim = air ? spin : a + Math.sin(world.time * 0.15 + k) * 0.5;
        o.position.set(x + Math.cos(swim) * r, 0.03 + air * (7 + rand(k, 4) * 5), z + Math.sin(swim) * r);
        o.rotation.set(0, -swim, 0);
        const flap = air ? 0.5 + Math.sin(world.time * 15 + k) * 1.1 : 0.16;
        o.scale.set(air ? 0.85 : 0.3, flap, 0.85);
        o.updateMatrix();
        ref.current?.setMatrixAt(k, o.matrix);
      }
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} />;
}

export function SeaLife({ low }: { low: boolean }) {
  return (
    <>
      <Fish />
      <Lanterns low={low} />
      <Whale />
      <Resting />
    </>
  );
}
