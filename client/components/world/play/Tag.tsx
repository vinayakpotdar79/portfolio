"use client";

import { useMemo, useRef } from "react";
import { Billboard, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const at = new THREE.Vector3();

/** A short label on its own dark plate. Faces the viewer and never grows huge up close. */
export function Tag({ children, size = 0.5, color = "#1d1a4a" }: { children: string; size?: number; color?: string }) {
  const plate = useMemo(() => {
    const w = (children.length * 0.56 + 1.3) * size;
    const h = size * 1.9;
    const r = h / 2;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -r);
    s.lineTo(w / 2 - r, -r);
    s.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(-w / 2 + r, r);
    s.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    return new THREE.ShapeGeometry(s, 16);
  }, [children, size]);
  const ref = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    const g = ref.current;
    if (!g) return;
    const d = g.parent!.getWorldPosition(at).distanceTo(camera.position);
    g.visible = d > 2.5;
    g.scale.setScalar(THREE.MathUtils.clamp(d / 13, 0.2, 1.5));
  });
  return (
    <Billboard>
      <group ref={ref}>
      <mesh geometry={plate}><meshBasicMaterial color={color} side={THREE.DoubleSide} fog={false} /></mesh>
      <Text font="/world/label.ttf" fontSize={size} position={[0, 0, 0.03]} color="#ffffff" material-fog={false} material-toneMapped={false}>{children}</Text>
      </group>
    </Billboard>
  );
}
