"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, useSaved, world, type StopId } from "../state";
import { Tag } from "./Tag";
import { advance, distanceTo, isGrounded } from "./rules";

/**
 * Lit discs on the water. Walk over one, or land on it from a jump.
 * Any order works: each one simply counts.
 */
export function Pads({ id, at, labels, tint, jump = false, onHit }: { id: StopId; at: [number, number][]; labels: string[]; tint: string; jump?: boolean; onHit: (pad: number) => void }) {
  const playing = useGame().id === id;
  const done = useSaved().done.includes(id);
  const hit = useRef<number[]>([]);
  const order = useRef(0);
  const was = useRef(false);
  const landings = useRef(0);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const texts = useRef<(THREE.Object3D | null)[]>([]);
  const glow = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(2), fog: false }), [tint]);
  const soft = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(tint), transparent: true, opacity: 0.28, depthWrite: false, fog: false }), [tint]);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (playing && !was.current) {
      hit.current = [];
      order.current = 0;
      landings.current = world.landings;
    }
    was.current = playing;
    const landed = landings.current !== world.landings;
    landings.current = world.landings;
    at.forEach(([x, z], i) => {
      const g = groups.current[i];
      if (!g) return;
      const taken = hit.current.includes(i);
      if (playing && !taken && isGrounded() && (!jump || landed) && distanceTo(id, x, z) < 2) {
        hit.current.push(i);
        order.current++;
        onHit(i);
        advance(id);
      }
      const up = playing && !taken;
      const pulse = world.calm ? 0 : Math.sin(world.time * 4 + i) * 0.05;
      const k = THREE.MathUtils.damp(g.scale.x, up ? 1 + pulse : 0.001, up ? 7 : 10, dt);
      g.scale.setScalar(k);
      g.visible = k > 0.01;
      const t = texts.current[i];
      if (t) {
        const show = (playing && taken) || (!playing && done && hit.current.length > 0);
        t.scale.setScalar(THREE.MathUtils.damp(t.scale.x, show ? 1 : 0.001, 6, dt));
        t.visible = t.scale.x > 0.01;
      }
    });
  });
  return (
    <>
      {at.map(([x, z], i) => (
        <group key={i} position={[x, 0.1, z]}>
          <group ref={(m) => void (groups.current[i] = m)} scale={0.001}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} material={glow}><torusGeometry args={[1.35, 0.06, 10, 60]} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} material={soft}><circleGeometry args={[1.3, 40]} /></mesh>
            {jump && (
              <group position={[0, 0.5, 0]}>
                <mesh material={glow}><cylinderGeometry args={[0.42, 0.42, 0.26, 6]} /></mesh>
                <mesh position={[0, -0.35, 0]}><cylinderGeometry args={[0.18, 0.18, 0.6, 16]} /><meshStandardMaterial color="#8b93ab" metalness={0.9} roughness={0.35} /></mesh>
              </group>
            )}
          </group>
          <group ref={(m) => void (texts.current[i] = m)} scale={0.001} position={[0, 2.7, 0]}>
            <Tag size={0.42}>{labels[i]}</Tag>
          </group>
        </group>
      ))}
    </>
  );
}
