"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useMotionValue, useScroll, useSpring, useTransform, useVelocity } from "framer-motion";

const GLYPHS = "!<>-_\\/[]{}=+*^?#01";

/** Text that scrambles into place the first time it scrolls into view. */
export function Scramble({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [out, setOut] = useState(text);

  useEffect(() => {
    if (!inView) return;
    const start = performance.now();
    const dur = 700;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min((now - start) / dur, 1);
      setOut(
        text
          .split("")
          .map((c, i) => (c === " " || i < p * text.length ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join("")
      );
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [inView, text]);

  return (
    <span ref={ref} className={className} aria-label={text}>
      {inView ? out : text.replace(/\S/g, " ")}
    </span>
  );
}

/** Pulls its child toward the cursor. */
export function Magnetic({ children, strength = 0.35 }: { children: React.ReactNode; strength?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 });
  return (
    <motion.div
      ref={ref}
      style={{ x, y }}
      className="inline-block"
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

export function CountUp({ to, suffix = "", decimals = 0 }: { to: number; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration: 1.4, ease: "easeOut", onUpdate: (n) => setV(Number(n.toFixed(decimals))) });
    return () => c.stop();
  }, [inView, to]);
  return (
    <span ref={ref}>
      {v.toFixed(decimals)}
      {suffix}
    </span>
  );
}

export function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  // leans with the speed of the scroll
  const { scrollY } = useScroll();
  const skewX = useSpring(useTransform(useVelocity(scrollY), [-2500, 2500], [14, -14]), { stiffness: 180, damping: 24 });
  return (
    <div className="relative overflow-hidden border-y border-white/5 py-4 [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
      <motion.div style={{ skewX }}>
      <div className="marquee flex w-max gap-10 font-mono text-sm text-muted">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-10 whitespace-nowrap">
            {t}
            <span className="text-accent">◆</span>
          </span>
        ))}
      </div>
      </motion.div>
    </div>
  );
}

/** Splits text into letters that lift on hover. */
export function HoverLetters({ text, className, gradient = false }: { text: string; className?: string; gradient?: boolean }) {
  return (
    <span className={className} aria-label={text}>
      {text.split("").map((c, i) => (
        <motion.span
          key={i}
          aria-hidden
          data-letter
          // one colour per letter: clipped gradient text vanishes while it moves
          style={gradient ? { color: `color-mix(in srgb, var(--accent2) ${Math.round((i / Math.max(1, text.length - 1)) * 100)}%, var(--accent))` } : undefined}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3 + i * 0.05, type: "spring", damping: 16 }}
          whileHover={{ y: -10, scale: 1.12, transition: { type: "spring", stiffness: 400, damping: 12 } }}
          className="inline-block"
        >
          {c}
        </motion.span>
      ))}
    </span>
  );
}
