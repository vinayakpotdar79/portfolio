"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import Lenis from "lenis";
import { profile } from "@/data/profile";
import * as sfx from "@/lib/sfx";

/** Smooth scroll + scroll progress bar + custom cursor + accent persistence. */
export function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({ anchors: true, lerp: 0.1 });
    let raf = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const saved = localStorage.getItem("accent");
    if (saved) document.documentElement.dataset.accent = saved;
    const th = localStorage.getItem("theme");
    if (th) document.documentElement.dataset.theme = th;
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);
  return null;
}

export function ProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return (
    <motion.div
      style={{ scaleX }}
      className="fixed left-0 top-0 z-[60] h-[2px] w-full origin-left bg-gradient-to-r from-accent to-accent2"
    />
  );
}

export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.body.classList.add("has-cursor");
    let x = 0, y = 0, rx = 0, ry = 0, raf = 0, big = false;
    let target: HTMLElement | null = null;
    // Cheap work only in the event; layout reads are deferred to the frame loop.
    const move = (e: MouseEvent) => {
      x = e.clientX;
      y = e.clientY;
      target = e.target as HTMLElement;
    };
    const loop = () => {
      if (target) {
        big = !!target.closest?.("a,button,[data-hover]");
        const s = target.closest?.<HTMLElement>(".spot");
        if (s) {
          const r = s.getBoundingClientRect();
          s.style.setProperty("--mx", `${x - r.left}px`);
          s.style.setProperty("--my", `${y - r.top}px`);
        }
        target = null;
      }
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      if (dot.current) dot.current.style.transform = `translate(${x - 3}px,${y - 3}px)`;
      if (ring.current)
        ring.current.style.transform = `translate(${rx - 16}px,${ry - 16}px) scale(${big ? 1.8 : 1})`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("mousemove", move);
    raf = requestAnimationFrame(loop);
    return () => {
      document.body.classList.remove("has-cursor");
      window.removeEventListener("mousemove", move);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <>
      <div ref={dot} className="touch:hidden pointer-events-none fixed left-0 top-0 z-[100] h-1.5 w-1.5 rounded-full bg-accent" />
      <div
        ref={ring}
        className="touch:hidden pointer-events-none fixed left-0 top-0 z-[100] h-8 w-8 rounded-full border border-accent/60 transition-[scale] duration-200"
      />
    </>
  );
}

const LOG = [
  "[ ok ] mounting /dev/portfolio",
  "[ ok ] loading three.js renderer",
  "[ ok ] hydrating react@19",
  "[ ok ] compiling projects (5)",
  `[ ok ] welcome, visitor. booting ${profile.name.toLowerCase().replace(" ", "-")}-os`,
];

export function Boot() {
  const [show, setShow] = useState(false);
  const [n, setN] = useState(0);

  useEffect(() => {
    if (sessionStorage.getItem("booted")) return;
    setShow(true);
    const id = setInterval(() => setN((v) => v + 1), 260);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!show) return;
    if (n >= 1 && n <= LOG.length) sfx.blip(n);
    if (n < LOG.length + 2) return;
    sessionStorage.setItem("booted", "1");
    sfx.bootDone();
    setShow(false);
  }, [n, show]);

  const skip = () => {
    sessionStorage.setItem("booted", "1");
    sfx.bootDone();
    setShow(false);
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          onClick={skip}
          className="fixed inset-0 z-[90] flex flex-col justify-end bg-bg p-8 font-mono text-sm text-accent"
        >
          {LOG.slice(0, n).map((l) => (
            <div key={l}>{l}</div>
          ))}
          <div className="caret mt-2 text-muted">click to skip</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Global hover ticks / click sounds, plus audio unlock on first gesture. */
export function SoundFx() {
  useEffect(() => {
    const SEL = "a,button,[data-hover]";
    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const t = (e.target as HTMLElement)?.closest?.(SEL);
      const from = (e.relatedTarget as HTMLElement | null)?.closest?.(SEL);
      if (t && t !== from) sfx.tick();
    };
    const down = (e: PointerEvent) => {
      sfx.unlockAudio();
      if ((e.target as HTMLElement)?.closest?.(SEL)) sfx.click();
    };
    const key = () => sfx.unlockAudio();
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, []);
  return null;
}

function SoundToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(sfx.sfxEnabled());
  }, []);
  return (
    <button
      onClick={() => {
        sfx.setSfxEnabled(!on);
        setOn(!on);
      }}
      aria-label={on ? "Mute UI sounds" : "Enable UI sounds"}
      title={on ? "UI sounds on" : "UI sounds off"}
      className="ml-1 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-muted hover:text-fg"
    >
      <span className="flex h-3.5 items-end gap-[2px]">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`w-[2px] rounded-full bg-current ${on ? "eq-bar" : "h-[3px]"}`}
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </span>
    </button>
  );
}

export function Ambient() {
  return (
    <>
      <div className="blob blob-a" />
      <div className="blob blob-b" />
    </>
  );
}

const LINKS = ["about", "experience", "skills", "projects", "awards", "contact"];

export function Nav() {
  const [active, setActive] = useState("");
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" }
    );
    LINKS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4">
      {/* Desktop / tablet */}
      <nav className="glass hidden items-center gap-1 rounded-full px-2 py-1.5 font-mono text-xs md:flex">
        <a href="/world" className="rounded-full bg-accent px-3 py-1.5 font-medium text-black">Enter the 3D world</a>
        {LINKS.map((l) => (
          <a
            key={l}
            href={`#${l}`}
            className={`relative rounded-full px-3 py-1.5 transition-colors ${
              active === l ? "text-accent" : "text-muted hover:text-fg"
            }`}
          >
            {active === l && (
              <motion.span
                layoutId="nav-pill"
                className="absolute inset-0 rounded-full bg-accent/15"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative">{l}</span>
          </a>
        ))}
        <button
          onClick={() => window.dispatchEvent(new Event("toggle-terminal"))}
          aria-label="Open terminal"
          title="Open terminal ( ` )"
          className="ml-1 rounded-full border border-white/10 px-3 py-1.5 text-muted transition hover:border-accent/50 hover:text-accent"
        >
          &gt;_
        </button>
        <button
          onClick={() => window.dispatchEvent(new Event("open-palette"))}
          className="hidden rounded-full border border-white/10 px-3 py-1.5 text-muted hover:text-fg lg:block"
        >
          Ctrl K
        </button>
        <SoundToggle />
      </nav>

      {/* Mobile */}
      <nav className="glass flex w-full items-center justify-between rounded-full px-2 py-1.5 font-mono text-xs md:hidden">
        <a href="/world" className="rounded-full bg-accent px-3 py-1.5 font-medium text-black">3D world</a>
        <div className="flex items-center gap-1">
          <button
            onClick={() => window.dispatchEvent(new Event("toggle-terminal"))}
            aria-label="Open terminal"
            className="rounded-full border border-white/10 px-3 py-1.5 text-muted"
          >
            &gt;_
          </button>
          <SoundToggle />
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="ml-1 flex h-8 w-8 flex-col items-center justify-center gap-[5px] rounded-full border border-white/10"
          >
            <span className={`h-[2px] w-4 bg-current transition ${open ? "translate-y-[7px] rotate-45" : ""}`} />
            <span className={`h-[2px] w-4 bg-current transition ${open ? "opacity-0" : ""}`} />
            <span className={`h-[2px] w-4 bg-current transition ${open ? "-translate-y-[7px] -rotate-45" : ""}`} />
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="glass absolute inset-x-4 top-[4.5rem] flex flex-col rounded-3xl p-3 font-mono text-sm md:hidden"
          >
            {LINKS.map((l) => (
              <a
                key={l}
                href={`#${l}`}
                onClick={() => setOpen(false)}
                className={`rounded-2xl px-4 py-3 ${
                  active === l ? "bg-accent/15 text-accent" : "text-muted"
                }`}
              >
                {l}
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
