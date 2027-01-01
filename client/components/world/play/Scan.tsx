"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, useSaved, world } from "../state";
import { advance, fx } from "./rules";

/** Hold to read the tree. Letting go loses a little, never all of it. */
export function Scan() {
  const playing = useGame().id === "plant-care-ai";
  const done = useSaved().done.includes("plant-care-ai");
  const paid = useRef(false);
  useEffect(() => {
    paid.current = false;
  }, [playing]);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (playing) {
      fx.scan = THREE.MathUtils.clamp(fx.scan + (world.acting ? dt / 2.4 : -dt * 0.15), 0, 1);
      if (fx.scan >= 1 && !paid.current) {
        paid.current = true;
        advance("plant-care-ai");
      }
    } else if (!done) fx.scan = 0;
    fx.tree = THREE.MathUtils.damp(fx.tree, done && !playing ? 1 : 0, 1.3, dt);
  });
  return null;
}
