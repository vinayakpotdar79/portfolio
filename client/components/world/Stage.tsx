"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { Landmarks, Name } from "./Landmarks";
import { Beacon, Birds, Motes, Sea, Sky } from "./Nature";
import { FollowCamera } from "./Camera";
import { Controls } from "./controls";
import { SeaLife } from "./SeaLife";
import { Secrets } from "./Secrets";
import { getView, setView } from "./state";
import { Traveller } from "./Traveller";

/** Reports ready after two real frames, once every asset above it has loaded. */
function Ready() {
  const [n] = useState({ frames: 0 });
  useFrame(() => {
    if (!getView().ready && ++n.frames > 2) setView({ ready: true });
  });
  return null;
}

/**
 * Two slow seconds in a row cost one level of quality, one very slow second does too.
 * If that bought no speed (battery savers lock phones to 30 fps) the level comes back for good.
 */
function Governor({ onSlow, onBack }: { onSlow: () => void; onBack: () => void }) {
  const s = useRef({ t: 0, n: 0, slow: 0, wait: 1, before: 0, done: false });
  useFrame((_, dt) => {
    const c = s.current;
    if (dt > 0.3) return void (c.t = c.n = c.slow = 0); // came back from another tab
    c.t += dt;
    c.n++;
    if (c.t < 1) return;
    const fps = c.n / c.t;
    c.t = c.n = 0;
    if (c.done || c.wait-- > 0 || !getView().ready) return;
    if (c.before && fps < c.before * 1.08 && fps > 26) {
      c.done = true;
      onBack();
      return;
    }
    c.before = 0;
    c.slow = fps < 47 ? c.slow + (fps < 36 ? 2 : 1) : 0;
    if (c.slow < 2) return;
    c.slow = 0;
    c.wait = 1;
    c.before = fps;
    onSlow();
  });
  return null;
}

/** Pixel density on phones, by level. Below 1.5 a phone screen looks blurry. */
const PHONE = [1.5, 2, 2.5];

export default function Stage() {
  const phone = window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches;
  const low = phone || navigator.hardwareConcurrency <= 4;
  // 3 = everything, 2 = glow without smoothing, 1 = no glow, 0 = no glow and fewer pixels
  // phones never glow; their three levels only change how sharp the picture is
  const [tier, setTier] = useState(phone ? 2 : low ? 1 : 3);
  const top = useRef(tier);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const f = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  return (
    <Canvas
      frameloop={paused ? "never" : "always"}
      camera={{ fov: 44, near: 0.1, far: 1200, position: [1.5, 1.55, 29] }}
      dpr={phone ? [1, PHONE[tier]] : tier === 0 ? 0.75 : tier < 3 ? 1 : [1, 1.35]}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <Governor onSlow={() => setTier((t) => Math.max(0, t - 1))} onBack={() => setTier((t) => Math.min(top.current, t + 1))} />
      <Suspense fallback={null}>
        <Sky low={low} />
        <Controls />
        <FollowCamera />
        <Name />
        <Traveller />
        <Landmarks low={low} />
        <Secrets />
        <Ready />
      </Suspense>
      <Sea res={phone ? [640, 800, 1000][tier] : tier < 2 ? 512 : 720} />
      <Motes count={low ? 140 : 320} />
      <Birds />
      <SeaLife low={low} />
      <Beacon />
      {!phone && tier >= 2 && (
        <EffectComposer key={tier} multisampling={tier === 3 ? 2 : 0}>
          <Bloom mipmapBlur intensity={0.75} luminanceThreshold={1} luminanceSmoothing={0.25} />
          <Vignette offset={0.25} darkness={0.5} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
