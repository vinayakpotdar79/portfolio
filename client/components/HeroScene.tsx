"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Billboard,
  Float,
  OrbitControls,
  RoundedBox,
  Text,
} from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";

const v = (n: string, f: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f;

/** Push a colour past 1.0 so it crosses the bloom threshold and glows. */
const glow = (c: string, k = 2.2) => new THREE.Color(c).multiplyScalar(k);

/** Small seeded PRNG so the scene looks the same on every load. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Screen: a small code editor that types real-looking code and runs it */
/* ------------------------------------------------------------------ */

// Tokyo Night (moon) palette
const C = {
  bg: "#222436",
  side: "#1e2030",
  chrome: "#191a2a",
  line: "#2f334d",
  text: "#c8d3f5",
  muted: "#636da6",
  gutter: "#3b4261",
  kw: "#c099ff",
  fn: "#82aaff",
  str: "#c3e88d",
  num: "#ff966c",
  type: "#65bcff",
  key: "#4fd6be",
  attr: "#ffc777",
  tag: "#ff757f",
  punc: "#89ddff",
  green: "#c3e88d",
};

type FileSpec = {
  name: string;
  crumbs: string[];
  lang: string;
  dir: string;
  code: string;
  run: string;
  out: [string, string][];
};

const FILES: FileSpec[] = [
  {
    name: "payments.ts",
    crumbs: ["server", "routes", "payments.ts"],
    lang: "TypeScript",
    dir: "server",
    code: `import { Router } from "express";
import { prisma } from "../lib/prisma";
import { razorpay } from "../lib/razorpay";
import { rateLimit } from "../middleware/rateLimit";

const router = Router();

router.post("/orders", rateLimit({ max: 20 }), async (req, res) => {
  const { courseId } = req.body;
  const course = await prisma.course.findUnique({
    where: { id: courseId },
  });
  if (!course) return res.status(404).json({ error: "Not found" });

  const order = await razorpay.orders.create({
    amount: course.price * 100,
    currency: "INR",
  });
  res.json({ orderId: order.id });
});

export default router;`,
    run: "curl -X POST localhost:5000/api/orders",
    out: [
      ["200 OK", C.green],
      ['{ "orderId": "order_Nx82kQ1fZ" }  43ms', C.text],
    ],
  },
  {
    name: "page.tsx",
    crumbs: ["client", "app", "dashboard", "page.tsx"],
    lang: "TypeScript JSX",
    dir: "client",
    code: `import { getSession } from "@/lib/auth";
import { getEnrolled } from "@/lib/courses";
import CourseCard from "@/components/CourseCard";

export default async function Dashboard() {
  const user = await getSession();
  const courses = await getEnrolled(user.id);

  return (
    <main className="grid gap-6 p-8">
      <h1 className="text-3xl">Welcome back, {user.name}</h1>
      {courses.map((course) => (
        <CourseCard key={course.id} course={course} />
      ))}
    </main>
  );
}`,
    run: "npm run build",
    out: [
      ["✓ Compiled successfully in 4.2s", C.green],
      ["✓ Generating static pages (12/12)", C.green],
    ],
  },
  {
    name: "chat.ts",
    crumbs: ["server", "lib", "chat.ts"],
    lang: "TypeScript",
    dir: "server",
    code: `import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { model } from "./model";

const prompt = ChatPromptTemplate.fromMessages([
  ["system", "You are a helpful course assistant."],
  ["human", "{question}"],
]);

const chain = prompt.pipe(model).pipe(new StringOutputParser());

export async function ask(question: string) {
  return chain.invoke({ question });
}`,
    run: 'npx tsx ask.ts "what is a JOIN?"',
    out: [
      ["› A JOIN combines rows from two tables", C.text],
      ["  using a column they share…", C.text],
    ],
  },
];

const KEYWORDS = new Set([
  "import",
  "from",
  "export",
  "default",
  "const",
  "let",
  "async",
  "await",
  "function",
  "return",
  "if",
  "else",
  "new",
  "type",
  "as",
]);
const LITERALS = new Set(["true", "false", "null", "undefined"]);

type Tok = [string, string];
const TOKEN_RE =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|(<\/?[A-Za-z][\w.]*)|([A-Za-z_$][\w$]*)|(\s+)|(.)/g;

function tokenize(line: string): Tok[] {
  const out: Tok[] = [];
  for (const m of line.matchAll(TOKEN_RE)) {
    const [s, cmt, str, num, tag, id] = m;
    if (cmt) out.push([s, C.muted]);
    else if (str) out.push([s, C.str]);
    else if (num) out.push([s, C.num]);
    else if (tag)
      out.push(
        [s[0] === "<" && s[1] === "/" ? "</" : "<", C.punc],
        [s.replace(/^<\/?/, ""), /^<\/?[A-Z]/.test(s) ? C.type : C.tag],
      );
    else if (id) {
      const end = m.index! + s.length;
      const next = line[end];
      const prev = line[m.index! - 1];
      if (KEYWORDS.has(s)) out.push([s, C.kw]);
      else if (LITERALS.has(s)) out.push([s, C.num]);
      else if (next === "(") out.push([s, C.fn]);
      else if (next === "=" && line[end + 1] !== "=" && line[end + 1] !== ">")
        out.push([s, C.attr]);
      else if (next === ":" && prev !== "?") out.push([s, C.key]);
      else if (/^[A-Z]/.test(s)) out.push([s, C.type]);
      else if (prev === ".") out.push([s, C.text]);
      else out.push([s, C.text]);
    } else if (/^\s+$/.test(s)) out.push([s, C.text]);
    else out.push([s, /[{}()[\]]/.test(s) ? C.text : C.punc]);
  }
  return out;
}

type Prepared = FileSpec & {
  lines: Tok[][];
  lineStart: number[];
  times: number[]; // reveal time of each char (\n counted)
  typeDur: number;
  total: number;
};

const RUN_DUR = 2.2;
const HOLD_DUR = 3.2;

function prepare(): { files: Prepared[]; cycle: number } {
  const r = rng(7);
  let cycle = 0;
  const files = FILES.map((f) => {
    const raw = f.code.split("\n");
    const lines = raw.map(tokenize);
    const lineStart: number[] = [];
    let acc = 0;
    raw.forEach((l) => {
      lineStart.push(acc);
      acc += l.length + 1;
    });
    const times: number[] = [];
    let t = 0.4;
    let lineHead = true;
    for (const ch of f.code) {
      if (ch === "\n") {
        t += 0.09;
        lineHead = true;
      } else if (lineHead && ch === " ") {
        // auto-indent: appears instantly
      } else {
        lineHead = false;
        t += 0.012 + r() * 0.022 + (/[;{(,]/.test(ch) ? 0.05 : 0);
      }
      times.push(t);
    }
    const total = t + RUN_DUR + HOLD_DUR;
    cycle += total;
    return { ...f, lines, lineStart, times, typeDur: t, total };
  });
  return { files, cycle };
}

// Layout is done in 1296x800 units; the canvas behind it is 2048px wide so
// the text stays sharp on the 3D screen.
const TW = 1296;
const TH = 800;
const RES = 2048 / TW;

function useEditorTexture(accent: string) {
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(TW * RES);
    canvas.height = Math.round(TH * RES);
    const ctx = canvas.getContext("2d")!;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    const { files, cycle } = prepare();
    const mono =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--font-geist-mono")
        .trim() || "ui-monospace, SFMono-Regular, Menlo, monospace";
    const font = (px: number, weight = 400) =>
      `${weight} ${px}px ${mono}, ui-monospace, monospace`;

    const TITLE = 34,
      ACT = 46,
      SIDE = 196,
      TABS = 38,
      CRUMB = 26,
      STATUS = 26,
      TERM = 132;
    const EX = ACT + SIDE; // editor left
    const CODE_TOP = TITLE + TABS + CRUMB + 6;
    const CODE_BOTTOM = TH - STATUS - TERM;
    const FS = 24,
      LH = 34;
    const GUTTER = 56;
    const MINIMAP = 64;

    const tree: [number, string, number | null, string][] = [
      [0, "PORTFOLIO", null, "root"],
      [1, "client", null, "dir"],
      [2, "app", null, "dir"],
      [3, "dashboard", null, "dir"],
      [4, "page.tsx", 1, "tsx"],
      [3, "layout.tsx", null, "tsx"],
      [2, "components", null, "dirc"],
      [1, "server", null, "dir"],
      [2, "lib", null, "dir"],
      [3, "chat.ts", 2, "ts"],
      [3, "prisma.ts", null, "ts"],
      [2, "routes", null, "dir"],
      [3, "payments.ts", 0, "ts"],
      [3, "auth.ts", null, "ts"],
      [2, "index.ts", null, "ts"],
      [1, "package.json", null, "json"],
      [1, "README.md", null, "md"],
    ];

    const badge = (x: number, y: number, kind: string) => {
      const col =
        kind === "tsx"
          ? "#4fd6be"
          : kind === "ts"
            ? "#65bcff"
            : kind === "json"
              ? "#ffc777"
              : "#82aaff";
      const label =
        kind === "tsx"
          ? "TSX"
          : kind === "ts"
            ? "TS"
            : kind === "json"
              ? "{}"
              : "M↓";
      ctx.fillStyle = col;
      ctx.font = font(10, 700);
      ctx.fillText(label, x, y);
    };

    const draw = (time: number) => {
      // which file / phase
      let local = time % cycle;
      let fi = 0;
      while (local > files[fi].total) {
        local -= files[fi].total;
        fi++;
      }
      const f = files[fi];
      // chars revealed
      let shown = 0;
      while (shown < f.times.length && f.times[shown] <= local) shown++;
      const runT = local - f.typeDur;
      const blink = Math.floor(time * 2) % 2 === 0;

      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      ctx.textBaseline = "alphabetic";
      // base
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, TW, TH);

      // title bar
      ctx.fillStyle = C.chrome;
      ctx.fillRect(0, 0, TW, TITLE);
      ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(20 + i * 20, TITLE / 2, 6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = C.muted;
      ctx.font = font(13);
      ctx.textAlign = "center";
      ctx.fillText(`${f.name} — portfolio`, TW / 2, 22);
      ctx.textAlign = "left";

      // activity bar
      ctx.fillStyle = C.chrome;
      ctx.fillRect(0, TITLE, ACT, TH - TITLE - STATUS);
      ctx.fillStyle = accent;
      ctx.fillRect(0, TITLE + 10, 2, 30);
      ctx.save();
      ctx.translate(-3, 0);
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = i === 0 ? C.text : C.gutter;
        ctx.lineWidth = 2;
        const y = TITLE + 16 + i * 48;
        if (i === 0) {
          ctx.strokeRect(17, y, 14, 18);
          ctx.strokeRect(21, y - 4, 14, 18);
        } else if (i === 1) {
          ctx.beginPath();
          ctx.arc(24, y + 8, 7, 0, Math.PI * 2);
          ctx.moveTo(29, y + 13);
          ctx.lineTo(35, y + 19);
          ctx.stroke();
        } else if (i === 2) {
          ctx.beginPath();
          ctx.arc(20, y + 2, 3, 0, Math.PI * 2);
          ctx.arc(20, y + 18, 3, 0, Math.PI * 2);
          ctx.moveTo(20, y + 5);
          ctx.lineTo(20, y + 15);
          ctx.moveTo(32, y + 5);
          ctx.quadraticCurveTo(32, y + 12, 20, y + 13);
          ctx.stroke();
        } else {
          ctx.strokeRect(16, y + 2, 8, 8);
          ctx.strokeRect(27, y + 2, 8, 8);
          ctx.strokeRect(16, y + 13, 8, 8);
          ctx.strokeRect(27, y + 13, 8, 8);
        }
      }
      ctx.restore();

      // explorer
      ctx.fillStyle = C.side;
      ctx.fillRect(ACT, TITLE, SIDE, TH - TITLE - STATUS);
      ctx.fillStyle = C.muted;
      ctx.font = font(11, 600);
      ctx.fillText("EXPLORER", ACT + 18, TITLE + 24);
      tree.forEach(([depth, label, id, kind], i) => {
        const y = TITLE + 52 + i * 25;
        const x = ACT + 12 + depth * 12;
        if (id === fi) {
          ctx.fillStyle = "#2f334d";
          ctx.fillRect(ACT, y - 17, SIDE, 24);
          ctx.fillStyle = accent;
          ctx.fillRect(ACT, y - 17, 2, 24);
        }
        ctx.font = font(13, kind === "root" ? 700 : 400);
        if (kind === "root" || kind.startsWith("dir")) {
          ctx.fillStyle = C.muted;
          ctx.fillText(
            kind === "dirc" ? "›" : "⌄",
            x,
            y - (kind === "dirc" ? 0 : 3),
          );
          ctx.fillStyle = kind === "root" ? C.text : "#a9b8e8";
          ctx.fillText(label, x + 16, y);
        } else {
          badge(x + 16 - 12, y - 1, kind);
          ctx.fillStyle = id === fi ? "#ffffff" : "#a9b8e8";
          ctx.font = font(13);
          ctx.fillText(label, x + 22, y);
        }
      });

      // tabs
      ctx.fillStyle = C.side;
      ctx.fillRect(EX, TITLE, TW - EX, TABS);
      let tx = EX;
      files.forEach((file, i) => {
        ctx.font = font(13);
        const w = ctx.measureText(file.name).width + 56;
        if (i === fi) {
          ctx.fillStyle = C.bg;
          ctx.fillRect(tx, TITLE, w, TABS);
          ctx.fillStyle = accent;
          ctx.fillRect(tx, TITLE, w, 2);
        }
        badge(tx + 12, TITLE + 24, file.name.endsWith("tsx") ? "tsx" : "ts");
        ctx.fillStyle = i === fi ? C.text : C.muted;
        ctx.font = font(13);
        ctx.fillText(file.name, tx + 38, TITLE + 24);
        ctx.strokeStyle = C.chrome;
        ctx.beginPath();
        ctx.moveTo(tx + w, TITLE);
        ctx.lineTo(tx + w, TITLE + TABS);
        ctx.stroke();
        tx += w;
      });

      // breadcrumbs
      ctx.font = font(12);
      ctx.fillStyle = C.muted;
      ctx.fillText(f.crumbs.join("  ›  "), EX + 18, TITLE + TABS + 18);

      // code
      ctx.font = font(FS);
      const cw = ctx.measureText("M").width;
      const visible = Math.floor((CODE_BOTTOM - CODE_TOP) / LH);
      let curLine = 0;
      for (let i = 0; i < f.lines.length; i++)
        if (f.lineStart[i] <= shown) curLine = i;
      const curCol = Math.min(
        shown - f.lineStart[curLine],
        f.code.split("\n")[curLine].length,
      );
      const scroll = Math.max(0, curLine - visible + 3);

      ctx.save();
      ctx.beginPath();
      ctx.rect(EX, CODE_TOP - 4, TW - EX, CODE_BOTTOM - CODE_TOP + 4);
      ctx.clip();
      for (
        let i = scroll;
        i < Math.min(f.lines.length, scroll + visible + 1);
        i++
      ) {
        const y = CODE_TOP + (i - scroll) * LH + 21;
        const n = shown - f.lineStart[i];
        if (i === curLine) {
          ctx.fillStyle = "rgba(47, 51, 77, 0.55)";
          ctx.fillRect(EX, y - 21, TW - EX - MINIMAP, LH);
        }
        ctx.font = font(FS);
        ctx.textAlign = "right";
        ctx.fillStyle = i === curLine ? C.text : C.gutter;
        ctx.fillText(String(i + 1), EX + GUTTER - 10, y);
        ctx.textAlign = "left";
        if (n <= 0) continue;
        // indent guides
        const indent = f.code.split("\n")[i].match(/^ */)![0].length;
        ctx.fillStyle = C.line;
        for (let g = 0; g < indent; g += 2)
          ctx.fillRect(EX + GUTTER + 10 + g * cw, y - 21, 1, LH);
        let x = EX + GUTTER + 10;
        let left = n;
        for (const [s, c] of f.lines[i]) {
          if (left <= 0) break;
          const piece = s.slice(0, left);
          ctx.fillStyle = c;
          ctx.font = c === C.muted ? `italic ${font(FS, 500)}` : font(FS, 500);
          ctx.fillText(piece, x, y);
          x += piece.length * cw;
          left -= s.length;
        }
      }
      // caret
      const typing = shown < f.times.length;
      if (typing || blink) {
        ctx.fillStyle = accent;
        ctx.fillRect(
          EX + GUTTER + 10 + curCol * cw,
          CODE_TOP + (curLine - scroll) * LH + 2,
          2,
          LH - 4,
        );
      }
      ctx.restore();

      // minimap
      const mx = TW - MINIMAP + 12;
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.fillRect(TW - MINIMAP, CODE_TOP - 6, MINIMAP, (visible + 1) * 4 + 8);
      f.lines.forEach((toks, i) => {
        let x = mx;
        let left = shown - f.lineStart[i];
        for (const [s, c] of toks) {
          if (left <= 0) break;
          const len = Math.min(s.length, left);
          if (s.trim()) {
            ctx.fillStyle = c;
            ctx.globalAlpha = 0.55;
            ctx.fillRect(x, CODE_TOP + i * 4, len * 1.1, 2);
          }
          x += len * 1.1;
          left -= s.length;
        }
      });
      ctx.globalAlpha = 1;

      // terminal panel
      const ty = TH - STATUS - TERM;
      ctx.fillStyle = C.side;
      ctx.fillRect(EX, ty, TW - EX, TERM);
      ctx.fillStyle = C.line;
      ctx.fillRect(EX, ty, TW - EX, 1);
      ctx.font = font(12, 600);
      ["PROBLEMS", "OUTPUT", "TERMINAL"].forEach((t, i) => {
        const x = EX + 20 + i * 104;
        ctx.fillStyle = i === 2 ? C.text : C.muted;
        ctx.fillText(t, x, ty + 26);
        if (i === 2) {
          ctx.fillStyle = accent;
          ctx.fillRect(x, ty + 33, ctx.measureText(t).width, 2);
        }
      });
      ctx.font = font(17, 500);
      const prompt = (y: number, cmd: string, caret: boolean) => {
        let x = EX + 20;
        const parts: Tok[] = [
          ["➜  ", C.green],
          [f.dir + " ", C.type],
          ["git:(", C.kw],
          ["main", C.tag],
          [") ", C.kw],
        ];
        for (const [s, c] of parts) {
          ctx.fillStyle = c;
          ctx.fillText(s, x, y);
          x += ctx.measureText(s).width;
        }
        ctx.fillStyle = C.text;
        ctx.fillText(cmd, x, y);
        x += ctx.measureText(cmd).width;
        if (caret) {
          ctx.fillStyle = C.text;
          ctx.fillRect(x + 2, y - 15, 10, 19);
        }
      };
      const tl = ty + 62;
      if (runT < 0) {
        prompt(tl, "", blink);
      } else {
        const cmdChars = Math.min(f.run.length, Math.floor(runT / 0.025));
        const done = cmdChars >= f.run.length;
        prompt(tl, f.run.slice(0, cmdChars), !done || blink);
        const afterCmd = runT - f.run.length * 0.025 - 0.25;
        f.out.forEach(([line, col], i) => {
          if (afterCmd > i * 0.35) {
            ctx.fillStyle = col;
            ctx.fillText(line, EX + 20, tl + 24 * (i + 1));
          }
        });
        if (afterCmd > f.out.length * 0.35)
          prompt(tl + 24 * (f.out.length + 1), "", blink);
      }

      // status bar
      ctx.fillStyle = accent;
      ctx.fillRect(0, TH - STATUS, TW, STATUS);
      ctx.fillStyle = "#14151f";
      ctx.font = font(13, 600);
      ctx.fillText("⎇ main    ⊗ 0  ⚠ 0", 14, TH - 8);
      ctx.textAlign = "right";
      ctx.fillText(
        `Ln ${curLine + 1}, Col ${curCol + 1}    Spaces: 2    UTF-8    ${f.lang}    ✓ Prettier`,
        TW - 14,
        TH - 8,
      );
      ctx.textAlign = "left";

      tex.needsUpdate = true;
    };
    draw(0);
    return { tex, draw };
  }, [accent, anisotropy]);
}

function Laptop({ accent, lowPower }: { accent: string; lowPower: boolean }) {
  const { tex, draw } = useEditorTexture(accent);
  const tick = useRef(-1);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (t - tick.current > (lowPower ? 1 / 20 : 1 / 30)) {
      tick.current = t;
      draw(t);
    }
  });

  return (
    <group scale={1.3} position={[0, 0.05, 0]}>
      {/* base */}
      <RoundedBox
        args={[2.4, 0.09, 1.6]}
        radius={0.04}
        position={[0, -0.6, 0.2]}
      >
        <meshStandardMaterial
          color="#222a44"
          metalness={0.85}
          roughness={0.3}
        />
      </RoundedBox>
      {/* keyboard */}
      <mesh position={[0, -0.552, 0.05]}>
        <boxGeometry args={[2.0, 0.01, 0.75]} />
        <meshStandardMaterial
          color="#0a0d18"
          emissive={accent}
          emissiveIntensity={0.25}
        />
      </mesh>
      {/* trackpad */}
      <mesh position={[0, -0.552, 0.78]}>
        <boxGeometry args={[0.8, 0.01, 0.4]} />
        <meshStandardMaterial color="#151b30" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* lid */}
      <group position={[0, -0.55, -0.55]} rotation={[-0.14, 0, 0]}>
        <RoundedBox
          args={[2.4, 1.55, 0.06]}
          radius={0.04}
          position={[0, 0.78, 0]}
        >
          <meshStandardMaterial
            color="#222a44"
            metalness={0.85}
            roughness={0.3}
          />
        </RoundedBox>
        <mesh position={[0, 0.78, 0.034]}>
          <planeGeometry args={[2.22, 1.37]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        {/* glowing logo on the back so every angle looks good */}
        <group position={[0, 0.78, -0.035]} rotation={[0, Math.PI, 0]}>
          <mesh>
            <ringGeometry args={[0.22, 0.27, 48]} />
            <meshBasicMaterial color={glow(accent)} toneMapped={false} />
          </mesh>
          <Text
            fontSize={0.2}
            color={glow(accent)}
            anchorX="center"
            anchorY="middle"
            material-toneMapped={false}
          >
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
        <meshStandardMaterial
          color="#0a0e1c"
          metalness={0.9}
          roughness={0.5}
          transparent
          opacity={0.85}
        />
      </mesh>
      <mesh ref={ring} position={[0, 0, 0.01]}>
        <ringGeometry args={[2.85, 2.92, 96, 1, 0, Math.PI * 1.4]} />
        <meshBasicMaterial color={glow(accent)} toneMapped={false} />
      </mesh>
      <mesh ref={ring2} position={[0, 0, 0.01]}>
        <ringGeometry args={[2.4, 2.43, 96, 1, 0, Math.PI * 0.8]} />
        <meshBasicMaterial
          color={glow(v("--accent2", "#c4a8ff"))}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Particles                                                           */
/* ------------------------------------------------------------------ */

const TOKENS = [
  "</>",
  "{ }",
  "=>",
  "git",
  "npm",
  "API",
  "SQL",
  "async",
  "[ ]",
  "01",
];

/** Faint code symbols drifting around the scene instead of solid cubes. */
function Tokens({ accent }: { accent: string }) {
  const items = useMemo(
    () =>
      TOKENS.map((t, i) => {
        const a = (i / TOKENS.length) * Math.PI * 2 + i;
        const r = 3.4 + (i % 3) * 0.7;
        return {
          t,
          pos: [
            Math.cos(a) * r,
            -0.6 + ((i * 53) % 24) / 10,
            Math.sin(a) * r,
          ] as const,
        };
      }),
    [],
  );
  return (
    <>
      {items.map(({ t, pos }, i) => (
        <Float
          key={t + i}
          speed={1 + (i % 3) * 0.4}
          floatIntensity={1.2}
          rotationIntensity={0}
        >
          <Billboard position={[pos[0], pos[1], pos[2]]}>
            <Text
              fontSize={0.26}
              color={i % 2 ? accent : v("--accent2", "#c4a8ff")}
              fillOpacity={0.45}
            >
              {t}
            </Text>
          </Billboard>
        </Float>
      ))}
    </>
  );
}

/** Round, soft-edged sprite so dust reads as glowing specks, not squares. */
function useDotTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

function Dust({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const dot = useDotTexture();
  const positions = useMemo(() => {
    const r = rng(42);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const rad = 6 + r() * 10;
      const t = r() * Math.PI * 2;
      const p = Math.acos(2 * r() - 1);
      arr[i * 3] = rad * Math.sin(p) * Math.cos(t);
      arr[i * 3 + 1] = rad * Math.sin(p) * Math.sin(t);
      arr[i * 3 + 2] = rad * Math.cos(p);
    }
    return arr;
  }, [count]);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.015;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.06}
        map={dot}
        color="#9fb2ff"
        transparent
        opacity={0.45}
        depthWrite={false}
        sizeAttenuation
      />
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
          <Laptop accent={accent} lowPower={lowPower} />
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
    getComputedStyle(document.documentElement)
      .getPropertyValue("--accent")
      .trim() || "#8b9dff";
  const isMobile = window.innerWidth < 768;
  const lowPower = navigator.hardwareConcurrency <= 4 || isMobile;

  // Stop rendering entirely while the hero is scrolled out of view.
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="h-full w-full">
      <Canvas
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 1.6, 8.5], fov: 42 }}
        dpr={isMobile ? [1.5, 2] : lowPower ? 1 : [1, 1.5]}
        gl={{ antialias: !lowPower || isMobile, powerPreference: "high-performance" }}
      >
        <color attach="background" args={[v("--bg", "#0e1117")]} />
        <fog attach="fog" args={[v("--bg", "#0e1117"), 10, 22]} />
        <ambientLight intensity={0.6} />
        <pointLight position={[4, 5, 4]} intensity={50} color={accent} />
        <pointLight
          position={[-5, 2, -4]}
          intensity={40}
          color={v("--accent2", "#c4a8ff")}
        />
        <pointLight position={[0, -2, 5]} intensity={15} color="#ffffff" />
        <World accent={accent} lowPower={lowPower} />
        {!lowPower && (
          <EffectComposer>
            {/* threshold 1: only colours boosted past 1 (rings, logo) glow; the screen stays crisp */}
            <Bloom
              intensity={0.8}
              luminanceThreshold={1}
              luminanceSmoothing={0.1}
              mipmapBlur
            />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
