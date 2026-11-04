"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Float, OrbitControls, RoundedBox, Text } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";

const v = (n: string, f: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f;

type Seg = [string, string];
const W = "#e6ecff";
const KW = "#c792ea";
const FN = "#82aaff";
const STR = "#a5e075";
const NUM = "#f78c6c";
const CMT = "#546e7a";

const SNIPPET: Seg[][] = [
  [["import ", KW], ["{ ship } ", W], ["from ", KW], ["'vinayak'", STR]],
  [],
  [["const ", KW], ["dev ", FN], ["= {", W]],
  [["  role: ", W], ["'full-stack'", STR], [",", W]],
  [["  stack: ", W], ["['react','node','ai']", STR], [",", W]],
  [["  coffee: ", W], ["Infinity", NUM], [",", W]],
  [["};", W]],
  [],
  [["async function ", KW], ["build", FN], ["() {", W]],
  [["  await ", KW], ["ship", FN], ["(dev);", W]],
  [["  // let's code then", CMT]],
  [["}", W]],
  [],
];

const LINE_H = 30;

function useCodeTexture(accent: string) {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext("2d")!;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const total = SNIPPET.length * LINE_H;

    const draw = (t: number) => {
      ctx.fillStyle = "#060913";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // title bar
      ctx.fillStyle = "#0d1224";
      ctx.fillRect(0, 0, canvas.width, 34);
      ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(22 + i * 22, 17, 6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = "#8b94b3";
      ctx.font = "14px monospace";
      ctx.fillText("portfolio.ts", 300, 22);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 40, canvas.width, canvas.height - 40);
      ctx.clip();
      const off = (t * 22) % total;
      ctx.font = "22px monospace";
      for (let rep = 0; rep < 2; rep++) {
        SNIPPET.forEach((line, i) => {
          const y = 70 + i * LINE_H + rep * total - off;
          if (y < 30 || y > canvas.height + LINE_H) return;
          ctx.fillStyle = "#3a4468";
          ctx.fillText(String(i + 1).padStart(2, " "), 14, y);
          let x = 58;
          line.forEach(([s, c]) => {
            ctx.fillStyle = c;
            ctx.fillText(s, x, y);
            x += ctx.measureText(s).width;
          });
        });
      }
      ctx.restore();
      // scanline glow
      const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, accent + "22");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      tex.needsUpdate = true;
    };
    draw(0);
    return { tex, draw };
  }, [accent]);
}

function Laptop({ accent }: { accent: string }) {
  const { tex, draw } = useCodeTexture(accent);
  const tick = useRef(0);
  useFrame((state) => {
    // redraw ~30fps
    if (state.clock.elapsedTime - tick.current > 1 / 30) {
      tick.current = state.clock.elapsedTime;
      draw(state.clock.elapsedTime);
    }
  });

  return (
    <group scale={1.3} position={[0, 0.05, 0]}>
      {/* base */}
      <RoundedBox args={[2.4, 0.09, 1.6]} radius={0.04} position={[0, -0.6, 0.2]}>
        <meshStandardMaterial color="#222a44" metalness={0.85} roughness={0.3} />
      </RoundedBox>
      {/* keyboard */}
      <mesh position={[0, -0.552, 0.05]}>
        <boxGeometry args={[2.0, 0.01, 0.75]} />
        <meshStandardMaterial color="#0a0d18" emissive={accent} emissiveIntensity={0.25} />
      </mesh>
      {/* trackpad */}
      <mesh position={[0, -0.552, 0.78]}>
        <boxGeometry args={[0.8, 0.01, 0.4]} />
        <meshStandardMaterial color="#151b30" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* lid */}
      <group position={[0, -0.55, -0.55]} rotation={[-0.14, 0, 0]}>
        <RoundedBox args={[2.4, 1.55, 0.06]} radius={0.04} position={[0, 0.78, 0]}>
          <meshStandardMaterial color="#222a44" metalness={0.85} roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0.78, 0.034]}>
          <planeGeometry args={[2.22, 1.37]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        {/* glowing logo on the back so every angle looks good */}
        <group position={[0, 0.78, -0.035]} rotation={[0, Math.PI, 0]}>
          <mesh>
            <ringGeometry args={[0.22, 0.27, 48]} />
            <meshBasicMaterial color={accent} toneMapped={false} />
          </mesh>
          <Text fontSize={0.2} color={accent} anchorX="center" anchorY="middle" material-toneMapped={false}>
            {"</>"}
          </Text>
        </group>
      </group>
    </group>
  );
}

function Platform({ accent }: { accent: string }) {
  const ring = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.z += dt * 0.3;
    if (ring2.current) ring2.current.rotation.z -= dt * 0.5;
  });
  return (
    <group position={[0, -1.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <circleGeometry args={[3.1, 64]} />
        <meshStandardMaterial color="#0a0e1c" metalness={0.9} roughness={0.5} transparent opacity={0.85} />
      </mesh>
      <mesh ref={ring} position={[0, 0, 0.01]}>
        <ringGeometry args={[2.85, 2.92, 96, 1, 0, Math.PI * 1.4]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      <mesh ref={ring2} position={[0, 0, 0.01]}>
        <ringGeometry args={[2.4, 2.43, 96, 1, 0, Math.PI * 0.8]} />
        <meshBasicMaterial color={v("--accent2", "#c4a8ff")} toneMapped={false} />
      </mesh>
    </group>
  );
}

const TOKENS = ["</>", "{ }", "=>", "git", "npm", "API", "SQL", "async", "[ ]", "01"];

/** Faint code symbols drifting around the scene instead of solid cubes. */
function Tokens({ accent }: { accent: string }) {
  const items = useMemo(
    () =>
      TOKENS.map((t, i) => {
        const a = (i / TOKENS.length) * Math.PI * 2 + i;
        const r = 3.4 + (i % 3) * 0.7;
        return { t, pos: [Math.cos(a) * r, -0.6 + ((i * 53) % 24) / 10, Math.sin(a) * r] as const };
      }),
    []
  );
  return (
    <>
      {items.map(({ t, pos }, i) => (
        <Float key={t + i} speed={1 + (i % 3) * 0.4} floatIntensity={1.2} rotationIntensity={0}>
          <Billboard position={[pos[0], pos[1], pos[2]]}><Text fontSize={0.26} color={i % 2 ? accent : v("--accent2", "#c4a8ff")} fillOpacity={0.45}>
            {t}
          </Text></Billboard>
        </Float>
      ))}
    </>
  );
}

function Dust({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 4 + Math.random() * 10;
      const t = Math.random() * Math.PI * 2;
      const p = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(p) * Math.cos(t);
      arr[i * 3 + 1] = r * Math.sin(p) * Math.sin(t);
      arr[i * 3 + 2] = r * Math.cos(p);
    }
    return arr;
  }, [count]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.02;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.03} color="#8fb4ff" transparent opacity={0.6} sizeAttenuation />
    </points>
  );
}

function World({ accent, lowPower }: { accent: string; lowPower: boolean }) {
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const wide = size.width > 900;

  // The camera always looks at the laptop (so it orbits around its own center),
  // and the rendered image is shifted so the laptop lands on the right side on
  // desktop. On mobile it's lifted above the text instead.
  useEffect(() => {
    const { width: w, height: h } = size;
    if (wide) camera.setViewOffset(w, h, -w * 0.24, 0, w, h);
    else camera.setViewOffset(w, h, 0, h * 0.12, w, h);
    camera.updateProjectionMatrix();
    return () => {
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
  }, [camera, size, wide]);

  return (
    <>
      <group>
        <Float speed={1.4} floatIntensity={0.35} rotationIntensity={0}>
          <Laptop accent={accent} />
        </Float>
        <Platform accent={accent} />
        <Tokens accent={accent} />
      </group>
      <Dust count={lowPower ? 400 : 1200} />
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.07}
        autoRotate
        autoRotateSpeed={1.1}
        minPolarAngle={Math.PI / 3.2}
        maxPolarAngle={Math.PI / 1.85}
      />
    </>
  );
}

export default function HeroScene() {
  const accent =
    getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#8b9dff";
  const lowPower = navigator.hardwareConcurrency <= 4 || window.innerWidth < 768;

  // Stop rendering entirely while the hero is scrolled out of view.
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="h-full w-full">
    <Canvas
      frameloop={visible ? "always" : "never"}
      camera={{ position: [0, 1.6, 8.5], fov: 42 }}
      dpr={lowPower ? 1 : [1, 1.25]}
      gl={{ antialias: !lowPower, powerPreference: "high-performance" }}
    >
      <color attach="background" args={[v("--bg", "#0e1117")]} />
      <fog attach="fog" args={[v("--bg", "#0e1117"), 10, 22]} />
      <ambientLight intensity={0.6} />
      <pointLight position={[4, 5, 4]} intensity={50} color={accent} />
      <pointLight position={[-5, 2, -4]} intensity={40} color={v("--accent2", "#c4a8ff")} />
      <pointLight position={[0, -2, 5]} intensity={15} color="#ffffff" />
      <World accent={accent} lowPower={lowPower} />
      {!lowPower && (
        <EffectComposer>
          <Bloom intensity={0.8} luminanceThreshold={0.3} mipmapBlur />
        </EffectComposer>
      )}
    </Canvas>
    </div>
  );
}
