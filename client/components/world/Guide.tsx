"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import * as sfx from "@/lib/sfx";
import { getView, setSaved, world } from "./state";

type Did = typeof world.did;
type Step = { keys: { label: string; on?: (d: Did) => boolean; wide?: boolean }[]; text: string; done: (d: Did, moved: number) => boolean };

const KEYBOARD: Step[] = [
  { keys: [{ label: "W", on: (d) => d.w }, { label: "A", on: (d) => d.a }, { label: "S", on: (d) => d.s }, { label: "D", on: (d) => d.d }], text: "Walk", done: (d, m) => [d.w, d.a, d.s, d.d].filter(Boolean).length >= 3 || m > 14 },
  { keys: [{ label: "Drag", wide: true, on: (d) => d.look }], text: "Look around with the mouse", done: (d) => d.look },
  { keys: [{ label: "Shift", wide: true, on: (d) => d.sprint }, { label: "W" }], text: "Hold both to sprint", done: (d) => d.sprint },
  { keys: [{ label: "Space", wide: true, on: (d) => d.jump }], text: "Jump. Press it twice for a flip", done: (d) => d.jump },
  { keys: [{ label: "C", on: (d) => d.zoom }], text: "Change the camera distance. Scrolling works too", done: (d) => d.zoom },
  { keys: [{ label: "E" }], text: "Run to any place on the ring, then press E to play", done: () => getView().near >= 0 },
];
const TOUCH: Step[] = [
  { keys: [{ label: "Stick", wide: true }], text: "Walk. Push it all the way to sprint", done: (_, m) => m > 7 },
  { keys: [{ label: "Drag", wide: true, on: (d) => d.look }], text: "Look around", done: (d) => d.look },
  { keys: [{ label: "Jump", wide: true, on: (d) => d.jump }], text: "Tap it twice for a flip", done: (d) => d.jump },
  { keys: [{ label: "Pinch", wide: true, on: (d) => d.zoom }], text: "Bring the camera closer or further", done: (d) => d.zoom },
  { keys: [{ label: "Play", wide: true }], text: "Run to any place on the ring and tap its button", done: () => getView().near >= 0 },
];

/** Practice, not a wall of text: every key lights up when it is used. */
export default function Guide({ touch }: { touch: boolean }) {
  const steps = touch ? TOUCH : KEYBOARD;
  const [i, setI] = useState(0);
  const [lit, setLit] = useState<boolean[]>([]);
  const [ticked, setTicked] = useState(false);
  const finish = () => setSaved({ guided: true });

  useEffect(() => {
    // start every practice fresh, also when it is replayed
    (Object.keys(world.did) as (keyof Did)[]).forEach((k) => (world.did[k] = false));
  }, []);

  useEffect(() => {
    const step = steps[i];
    const from = world.pos.clone();
    let moved = 0;
    let next: ReturnType<typeof setTimeout> | undefined;
    const id = setInterval(() => {
      moved += from.distanceTo(world.pos);
      from.copy(world.pos);
      setLit(step.keys.map((k) => !!k.on?.(world.did)));
      if (next || !step.done(world.did, moved)) return;
      setTicked(true);
      sfx.note(Math.min(4, i + 1));
      next = setTimeout(() => {
        setTicked(false);
        if (i + 1 < steps.length) setI(i + 1);
        else finish();
      }, 750);
    }, 80);
    return () => {
      clearInterval(id);
      clearTimeout(next);
    };
  }, [i, steps]);

  const step = steps[i];
  return (
    <motion.section aria-label="How to move" initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -24 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="guide">
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25 }} className="flex items-center gap-x-5">
          <span className="flex gap-1.5">
            {step.keys.map((k, n) => (
              <kbd key={k.label} data-on={lit[n] || ticked || undefined} className={`keycap ${k.wide ? "px-4" : "w-11"}`}>{k.label}</kbd>
            ))}
          </span>
          <span className="text-lg font-semibold leading-snug" aria-live="polite">{step.text}</span>
          <svg viewBox="0 0 24 24" aria-hidden className="ml-auto h-7 w-7 shrink-0" fill="none" stroke="#9df2b0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <motion.path d="M4 13l5 5L20 6" initial={false} animate={{ pathLength: ticked ? 1 : 0, opacity: ticked ? 1 : 0 }} transition={{ duration: 0.3 }} />
          </svg>
        </motion.div>
      </AnimatePresence>
      <div className="mt-3 flex items-center justify-between gap-4">
        <span className="flex gap-1.5" aria-label={`Step ${i + 1} of ${steps.length}`}>
          {steps.map((s, n) => <span key={s.text} className={`h-1.5 rounded-full transition-all duration-300 ${n < i ? "w-5 bg-[#9df2b0]" : n === i ? "w-9 bg-white" : "w-5 bg-white/30"}`} />)}
        </span>
        <button className="hud-link" onClick={finish}>Skip</button>
      </div>
    </motion.section>
  );
}
