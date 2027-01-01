"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import * as sfx from "@/lib/sfx";
import { useGame, world } from "../state";
import { Tag } from "./Tag";
import { advance, fx } from "./rules";

const KINDS = ["Phishing link", "Deepfake", "Scam call", "Fake login page"];
const FLIGHT = 2.9;
const from = new THREE.Vector3();
const to = new THREE.Vector3(0, 6.2, 1.6);

/** One threat at a time. Miss it and the shield holds anyway, and it comes round again. */
export function Threats() {
  const { id, step } = useGame();
  const playing = id === "kavachx";
  const ref = useRef<THREE.Group>(null);
  const shard = useRef<THREE.Mesh>(null);
  const bits = useRef<THREE.InstancedMesh>(null);
  const s = useRef({ t: 0, pressed: 0, round: 0, burst: 9 });
  const [o] = useState(() => new THREE.Object3D());
  const geo = useMemo(() => new THREE.OctahedronGeometry(0.62, 0).scale(0.75, 0.75, 1.9), []);
  const red = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff2418").multiplyScalar(1.5), fog: false }), []);
  const bitGeo = useMemo(() => new THREE.TetrahedronGeometry(0.2), []);
  const where = useRef(new THREE.Vector3());

  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const c = s.current;
    g.visible = playing;
    if (!playing) {
      c.t = -0.25;
      c.pressed = fx.pressed;
    } else {
      c.t += dt / FLIGHT;
      const side = c.round % 2 ? 1 : -1;
      from.set(side * (11 + (c.round % 3)), 5.5 + (c.round % 2) * 1.5, 9);
      const t = THREE.MathUtils.clamp(c.t, 0, 1);
      g.position.lerpVectors(from, to, t * (0.45 + 0.55 * t));
      g.scale.setScalar(Math.min(1, Math.max(0.001, c.t * 7)));
      shard.current?.lookAt(shard.current.parent!.parent!.localToWorld(to.clone()));
      shard.current?.rotateZ(world.time * 5);
      if (fx.pressed !== c.pressed) {
        c.pressed = fx.pressed;
        fx.shield = world.time;
        if (c.t > 0.42) {
          where.current.copy(g.position);
          c.burst = 0;
          c.t = -0.2;
          c.round++;
          sfx.zap();
          advance("kavachx");
        }
      } else if (c.t >= 1) {
        fx.shield = world.time;
        c.t = -0.2;
        c.round++;
      }
    }
    // the broken pieces
    c.burst += dt;
    const b = bits.current;
    if (!b) return;
    b.visible = c.burst < 0.9;
    if (!b.visible) return;
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4;
      const r = c.burst * (3 + (i % 5));
      o.position.set(where.current.x + Math.cos(a) * r, where.current.y + Math.sin(a * 1.7) * r - c.burst * c.burst * 6, where.current.z + Math.sin(a) * r);
      o.rotation.set(a, c.burst * 9, a);
      o.scale.setScalar(Math.max(0.001, 1 - c.burst / 0.9));
      o.updateMatrix();
      b.setMatrixAt(i, o.matrix);
    }
    b.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group ref={ref} visible={false}>
        <mesh ref={shard} geometry={geo} material={red} />
        <group position={[0, 1.6, 0]}><Tag size={0.62} color="#8d1420">{KINDS[Math.min(step, 3)]}</Tag></group>
      </group>
      <instancedMesh ref={bits} args={[bitGeo, red, 18]} visible={false} frustumCulled={false} />
    </>
  );
}
