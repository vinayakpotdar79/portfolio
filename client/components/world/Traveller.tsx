"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import * as sfx from "@/lib/sfx";
import { getView, reachOf, ripple, SPAWN, stopPos, STOPS, useSaved, world } from "./state";

const MODEL = "/world/traveller.glb"; // "Adventurer" by Quaternius, CC0
useGLTF.preload(MODEL);

const spots = STOPS.map((_, i) => stopPos(i));

/* Wardrobe: the original olive outfit, re-dyed for this light. */
const DYE: Record<string, [string, number]> = {
  Green: ["#26365c", 0.8],
  LightGreen: ["#e9e2d6", 0.85],
  Brown: ["#2c2f3d", 0.85],
  Brown2: ["#8a5a38", 0.6],
  Grey: ["#3b4052", 0.7],
  Black: ["#14161d", 0.55],
  Skin: ["#a86f4c", 0.65],
  Hair: ["#0f0d10", 0.5],
  Eyebrows: ["#0f0d10", 0.7],
};

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export function Traveller() {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(MODEL);
  const { actions } = useAnimations(animations, group);
  const mix = useRef({ stride: 0, lean: 0, air: 0, flip: 0, idle: 0, near: -1, gaze: 0 });

  const { neck, head } = useMemo(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false;
      const mat = m.material as THREE.MeshStandardMaterial;
      const dye = DYE[mat.name];
      if (dye) {
        mat.color.set(dye[0]);
        mat.roughness = dye[1];
        mat.metalness = 0;
      }
    });
    return { neck: scene.getObjectByName("Neck") ?? scene, head: scene.getObjectByName("Head") ?? null };
  }, [scene]);

  useEffect(() => {
    for (const k of ["Idle", "Walk", "Run"]) actions[k]?.reset().play().setEffectiveWeight(k === "Idle" ? 1 : 0);
    for (const k of ["Wave", "Roll", "Interact"]) actions[k]?.setLoop(THREE.LoopOnce, 1);
  }, [actions]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const s = mix.current;
    const speed = world.vel.length();
    const airborne = world.jumps > 0;
    const view = getView();

    g.position.copy(world.pos);
    g.position.y += 0.07;
    const turn = ((world.heading - g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    g.rotation.y += world.snap ? turn : turn * (1 - Math.exp(-dt * 11));
    // lean into turns and into a sprint
    s.lean = THREE.MathUtils.damp(s.lean, world.calm ? 0 : THREE.MathUtils.clamp(turn * speed * 0.05, -0.3, 0.3), 8, dt);
    g.rotation.z = -s.lean;
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, world.calm ? 0 : airborne ? -world.vy * 0.014 : world.sprint ? 0.13 : 0, 9, dt);
    // knees give on landing, body stretches on the way up
    const since = world.time - world.landed;
    const bend = since < 0.4 && !world.calm ? Math.sin(Math.min(1, since / 0.4) * Math.PI) * 0.13 : 0;
    const tall = airborne && !world.calm ? THREE.MathUtils.clamp(world.vy * 0.008, -0.03, 0.06) : 0;
    g.scale.set(1 + bend * 0.5 - tall * 0.5, 1 - bend + tall, 1 + bend * 0.5 - tall * 0.5);

    const flipping = world.time - world.flipped < 0.62 && airborne;
    if (flipping && !s.flip) actions.Roll?.reset().setEffectiveTimeScale(1.9).play();
    s.flip = flipping ? 1 : 0;
    s.air = THREE.MathUtils.damp(s.air, airborne ? 1 : 0, 16, dt);
    actions.Roll?.setEffectiveWeight(THREE.MathUtils.damp(actions.Roll.getEffectiveWeight(), s.flip, 18, dt));

    const run = THREE.MathUtils.smoothstep(speed, 3, 7.5);
    const move = THREE.MathUtils.smoothstep(speed, 0.2, 1.6);
    const ground = (1 - s.air) * (1 - s.flip);
    actions.Idle?.setEffectiveWeight((1 - move) * ground + 0.001);
    actions.Walk?.setEffectiveWeight(move * (1 - run) * ground).setEffectiveTimeScale(Math.max(0.6, speed / 2.2));
    const r = actions.Run;
    if (r) {
      // in the air, hold the stride at its widest
      r.setEffectiveWeight(Math.max(move * run * ground, s.air * (1 - s.flip))).setEffectiveTimeScale(airborne ? 0.12 : THREE.MathUtils.clamp(speed / 8.5, 0.8, 1.7));
      if (airborne && world.jumps === 1 && s.air < 0.2) r.time = r.getClip().duration * 0.34;
    }

    // wave on arriving somewhere, fidget when left alone
    if (view.near !== s.near) {
      s.near = view.near;
      if (view.near >= 0) s.idle = -1.2;
    }
    s.idle = speed > 0.3 || airborne || !view.started ? Math.min(s.idle, 0) : s.idle + dt;
    if (speed > 0.3) s.idle = Math.min(0, s.idle);
    const w = actions.Wave;
    const it = actions.Interact;
    if (!world.calm && s.idle < 0 && speed < 0.3 && view.near >= 0 && !w?.isRunning()) {
      w?.reset().setEffectiveWeight(1).fadeIn(0.2).play();
      s.idle = 0.01;
    } else if (!world.calm && s.idle > 14) {
      (Math.random() < 0.5 ? w : it)?.reset().setEffectiveWeight(1).fadeIn(0.25).play();
      s.idle = 0.01;
    }
    if (speed > 0.6) {
      w?.stop();
      it?.stop();
    }

    // each footfall rings the water
    s.stride += airborne ? 0 : speed * dt;
    if (s.stride > (world.sprint ? 3.1 : 2.3)) {
      s.stride = 0;
      const side = (world.nextRipple % 2 ? 1 : -1) * 0.2;
      ripple(world.pos.x + Math.cos(world.heading) * side, world.pos.z - Math.sin(world.heading) * side, world.sprint ? 1.05 : 0.75);
      sfx.drop();
    } else if (speed < 0.1 && !world.calm && Math.random() < dt * 0.35) ripple(world.pos.x, world.pos.z, 0.3);
  });

  // after the clips have posed the body, the head turns to what is near
  useFrame((_, delta) => {
    const s = mix.current;
    const { near } = getView();
    let yaw = 0;
    if (near >= 0 && !world.calm && !world.jumps) {
      const a = Math.atan2(spots[near].x - world.pos.x, spots[near].z - world.pos.z) - world.heading;
      const t = ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(t) < 2.1 && Math.hypot(spots[near].x - world.pos.x, spots[near].z - world.pos.z) < reachOf(near)) yaw = THREE.MathUtils.clamp(t, -1, 1);
    }
    s.gaze = THREE.MathUtils.damp(s.gaze, yaw, 5, Math.min(delta, 0.05));
    head?.rotateY(s.gaze);
  });

  return (
    <>
      <group ref={group}>
        <primitive object={scene} scale={1} />
      </group>
      <Scarf anchor={neck} />
      <Stones />
    </>
  );
}

/** Verlet ribbon pinned at the neck. Two strands, always catching some wind. */
function Scarf({ anchor }: { anchor: THREE.Object3D }) {
  const gold = useSaved().boats.length === 5;
  const N = 16;
  const SEG = 0.125;
  const W = 0.085;
  const { geo, pts, prev } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    const mk = () => Array.from({ length: N }, (_, i) => new THREE.Vector3(0, 1.45, SPAWN + i * SEG));
    return { geo: g, pts: mk(), prev: mk() };
  }, []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.033);
    anchor.getWorldPosition(tmp);
    tmp.y += 0.04;
    const back = tmp2.set(-Math.sin(world.heading), 0, -Math.cos(world.heading));
    tmp.addScaledVector(back, 0.13);
    if (world.snap || pts[0].distanceTo(tmp) > 4)
      pts.forEach((p, i) => {
        p.copy(tmp).addScaledVector(back, i * SEG);
        prev[i].copy(p);
      });
    const t = world.time;
    for (let i = 1; i < N; i++) {
      const p = pts[i];
      const q = prev[i];
      const vx = (p.x - q.x) * 0.94;
      const vy = (p.y - q.y) * 0.94;
      const vz = (p.z - q.z) * 0.94;
      q.copy(p);
      const gust = 0.6 + 0.4 * Math.sin(t * 1.3);
      p.x += vx + (back.x * 2.6 + Math.sin(t * 3.1 + i * 0.55) * 2.8 + 1.1) * gust * dt * dt;
      p.y += vy + (-2.3 + Math.sin(t * 4.3 + i * 0.7) * 2.4) * dt * dt;
      p.z += vz + (back.z * 2.6 + Math.cos(t * 2.7 + i * 0.5) * 2) * gust * dt * dt;
    }
    for (let k = 0; k < 5; k++) {
      pts[0].copy(tmp);
      for (let i = 1; i < N; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const d = Math.max(a.distanceTo(b), 1e-4);
        const c = (d - SEG) / d;
        b.x -= (b.x - a.x) * c;
        b.y = Math.max(0.12, b.y - (b.y - a.y) * c);
        b.z -= (b.z - a.z) * c;
      }
    }
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const w = W * (0.55 + (0.45 * i) / N);
      const r = Math.sin(t * 2 + i * 0.45) * 0.5;
      const sx = Math.cos(world.heading) * w * Math.cos(r);
      const sz = -Math.sin(world.heading) * w * Math.cos(r);
      const sy = Math.sin(r) * w;
      const p = pts[i];
      pos.setXYZ(i * 2, p.x - sx, p.y - sy, p.z - sz);
      pos.setXYZ(i * 2 + 1, p.x + sx, p.y + sy, p.z + sz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return (
    <mesh geometry={geo} frustumCulled={false}>
      <meshStandardMaterial color={gold ? "#ffc545" : "#f0543f"} emissive={gold ? "#d98a12" : "#c22b1c"} emissiveIntensity={gold ? 0.9 : 0.55} roughness={gold ? 0.35 : 0.75} side={THREE.DoubleSide} />
    </mesh>
  );
}

/** Flat stones that surface under each step and sink once you have moved on. */
function Stones() {
  const N = 18;
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.78, 0.66, 0.3, 28, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + Math.sin(a * 3 + 1) * 0.09 + Math.sin(a * 5) * 0.05;
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k * 0.84);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const items = useMemo(() => Array.from({ length: N }, () => ({ p: new THREE.Vector3(0, -1, 9999), r: 0, s: 1, y: -1 })), []);
  const st = useRef({ next: 0, last: new THREE.Vector3(0, 0, 9999) });
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = st.current;
    if (world.pos.y < 0.7 && world.vy <= 0 && s.last.distanceTo(world.pos) > 1.35) {
      s.last.copy(world.pos);
      const it = items[s.next];
      s.next = (s.next + 1) % N;
      const lead = Math.min(1.1, world.vel.length() * 0.14);
      it.p.set(world.pos.x + Math.sin(world.heading) * lead, 0, world.pos.z + Math.cos(world.heading) * lead);
      it.r = s.next * 2.4;
      it.s = 0.72 + ((s.next * 37) % 10) / 28;
      it.y = world.snap ? 0 : -0.5;
    }
    items.forEach((it, i) => {
      const d = it.p.distanceTo(world.pos);
      const want = d < 2.1 ? -0.1 : d < 6 ? -0.1 - (d - 2.1) * 0.14 : -0.9;
      it.y = THREE.MathUtils.damp(it.y, want, want > it.y ? 16 : 3, dt);
      o.position.set(it.p.x, it.y, it.p.z);
      o.rotation.set(0, it.r, 0);
      o.scale.setScalar(it.s);
      o.updateMatrix();
      ref.current?.setMatrixAt(i, o.matrix);
    });
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geo, undefined, N]} frustumCulled={false}>
      <meshStandardMaterial color="#555a6e" roughness={0.35} metalness={0.1} />
    </instancedMesh>
  );
}
