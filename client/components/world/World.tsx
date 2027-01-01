"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { profile } from "@/data/profile";
import { setPlace, setWind, startMusic, stopMusic } from "@/lib/music";
import * as sfx from "@/lib/sfx";
import Compass from "./Compass";
import Guide from "./Guide";
import Panel from "./Panel";
import { act, CHAT, fx, PLAYS, PROJECTS, start, advance } from "./play/rules";
import Settings, { Sound } from "./Settings";
import { arrive, cameraName, cycleCamera, getGame, getView, jump, loadSaved, setGame, setSaved, setView, STOPS, stopIndex, travel, useGame, useSaved, useView, VOLUMES, world, type Stop } from "./state";

const Stage = dynamic(() => import("./Stage"), { ssr: false });

const never = () => () => {};
let gl: boolean | undefined;
const canDraw = () => {
  if (gl === undefined) {
    try {
      gl = !!document.createElement("canvas").getContext("webgl2");
    } catch {
      gl = false;
    }
  }
  return gl;
};
const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

function Joystick() {
  const knob = useRef<HTMLDivElement>(null);
  const set = (x: number, y: number) => {
    world.joy.x = x;
    world.joy.y = y;
    if (x || y) world.target = null;
    if (knob.current) knob.current.style.transform = `translate(${x * 34}px, ${-y * 34}px)`;
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = 0.5 - (e.clientY - r.top) / r.height;
    const l = Math.max(1, Math.hypot(x, y) * 2);
    set((x * 2) / l, (y * 2) / l);
  };
  return (
    <div
      aria-hidden
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={() => set(0, 0)}
      onPointerCancel={() => set(0, 0)}
      className="pointer-events-auto grid h-28 w-28 touch-none place-items-center rounded-full border-2 border-white/60 bg-[#10152b]/35"
    >
      <div ref={knob} className="h-12 w-12 rounded-full bg-white" />
    </div>
  );
}

function Places({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { near } = useView();
  const { done } = useSaved();
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} aria-label="Places" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} className="places">
      <div className="mx-auto flex min-h-full max-w-5xl flex-col justify-center px-6 py-20">
        <ul className="grid gap-x-12 md:grid-cols-2">
          {STOPS.map((s, i) => (
            <li key={s.id}>
              <button
                aria-current={near === i || undefined}
                onClick={() => {
                  onClose();
                  travel(i);
                }}
                className="group flex w-full items-baseline gap-4 py-2 text-left text-[clamp(1.7rem,4.2vw,3.1rem)] font-bold leading-tight tracking-[-0.03em] text-white/75 transition-colors hover:text-white aria-[current]:text-white"
              >
                <span className="h-3 w-3 shrink-0 self-center rounded-full transition-transform group-hover:scale-150" style={{ background: s.tint }} />
                {s.name}
                {done.includes(s.id) && <span className="text-base font-semibold tracking-normal text-[#9df2b0]">done</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-10 flex flex-wrap gap-x-8 gap-y-2 text-white">
          <button className="hud-link" onClick={onClose}>Close</button>
          <a className="hud-link" href="/">Back to the portfolio page</a>
        </p>
      </div>
    </dialog>
  );
}

const ease = [0.16, 1, 0.3, 1] as const;

/** A name that arrives one letter at a time. */
function Title({ text }: { text: string }) {
  return (
    <h2 aria-label={text} className="max-w-[12ch] text-[clamp(2.8rem,6.6vw,5.8rem)] font-bold leading-[0.94] tracking-[-0.045em]">
      {text.split(" ").map((word, w) => (
        <span key={w} aria-hidden className="mr-[0.22em] inline-block whitespace-nowrap">
          {word.split("").map((ch, i) => (
            <motion.span key={i} className="inline-block" initial={{ y: "0.5em", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.55, ease, delay: 0.05 + (w * 5 + i) * 0.028 }}>{ch}</motion.span>
          ))}
        </span>
      ))}
    </h2>
  );
}

/** A button that leans a little toward the cursor. */
function Pull({ children, className = "pill", ...rest }: React.ComponentProps<"button">) {
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <span
      ref={ref}
      className="pull"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        ref.current.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.14}px, ${(e.clientY - r.top - r.height / 2) * 0.24}px)`;
      }}
      onPointerLeave={() => ref.current && (ref.current.style.transform = "")}
    >
      <button className={className} {...rest}>{children}</button>
    </span>
  );
}

const Key = ({ children }: { children: string }) => <kbd className="ml-3 rounded-md bg-[#171a2b]/10 px-2 py-0.5 text-sm">{children}</kbd>;

function ScanBar() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const f = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${fx.scan})`;
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <div className="h-3 w-56 overflow-hidden rounded-full bg-white/25"><div ref={bar} className="h-full origin-left bg-[#9df2b0]" /></div>;
}

/** What you can do where you are standing. */
function PlaceCard({ stop, index, touch }: { stop: Stop; index: number; touch: boolean }) {
  const game = useGame();
  const { done } = useSaved();
  const play = PLAYS[stop.id];
  const playing = game.id === stop.id;
  const won = game.won === stop.id;
  const details = <button onClick={() => setView({ open: index })} className="hud-link pointer-events-auto underline underline-offset-4">Read the details</button>;
  const over = won || done.includes(stop.id);

  if (playing && play)
    return (
      <div className="pointer-events-auto flex flex-wrap gap-2">
        {play.button && (
          <button
            className="pill touch-none select-none"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); world.acting = true; act(); }}
            onPointerUp={() => void (world.acting = false)}
            onPointerCancel={() => void (world.acting = false)}
            onContextMenu={(e) => e.preventDefault()}
          >
            {play.button}{!touch && <Key>E</Key>}
          </button>
        )}
        {stop.id === "chitchat" && game.pick < 0 && CHAT.map(([say], i) => (
          <Pull key={say} onClick={() => { setGame({ pick: i }); sfx.note(1); setTimeout(() => advance("chitchat"), 3000); }}>{say}</Pull>
        ))}
      </div>
    );

  return (
    <div>
      <Title text={stop.name} />
      <motion.p key={won ? "won" : "line"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.5 }} className="mt-3 max-w-[38ch] text-lg font-medium leading-snug md:text-xl">
        {won && (
          <svg viewBox="0 0 24 24" aria-hidden className="mr-2 inline h-6 w-6 align-[-0.2em]" fill="none" stroke="#9df2b0" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            <motion.path d="M4 13l5 5L20 6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.35, duration: 0.45 }} />
          </svg>
        )}
        {won && play ? play.won : stop.line}
      </motion.p>
      <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        {play && !over ? (
          <>
            <Pull onClick={() => start(stop.id)}>{play.cta}{!touch && <Key>E</Key>}</Pull>
            {details}
          </>
        ) : (
          <>
            <Pull onClick={() => setView({ open: index })}>{stop.id === "contact" ? "Write to me" : "Read the details"}{!touch && <Key>E</Key>}</Pull>
            {play && stop.id !== "contact" && <button className="hud-link underline underline-offset-4" onClick={() => start(stop.id)}>Play again</button>}
          </>
        )}
      </div>
    </div>
  );
}

/** What to do, and how far along it is. Stays at the top, clear of the action. */
function Playing({ touch }: { touch: boolean }) {
  const { id, step } = useGame();
  const play = id ? PLAYS[id] : null;
  if (!play) return null;
  return (
    <motion.section aria-label="Game" initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -24 }} transition={{ duration: 0.35, ease }} className="guide md:ml-6 md:!w-[26rem] md:self-start">
      <p className="text-xl font-bold leading-snug" aria-live="polite">{(touch && play.touch) || play.how}</p>
      <div className="mt-2 flex min-h-11 items-center justify-between gap-5">
        {id === "plant-care-ai" ? <ScanBar /> : (
          <div className="flex gap-2" role="img" aria-label={`${step} of ${play.total}`}>
            {play.total > 1 && Array.from({ length: play.total }, (_, i) => <span key={i} className={`h-3 w-10 rounded-full transition-all duration-300 ${i < step ? "scale-y-125 bg-[#9df2b0]" : "bg-white/30"}`} />)}
          </div>
        )}
        <button className="hud-link underline underline-offset-4" onClick={() => setGame({ id: null, step: 0 })}>Stop</button>
      </div>
      {id !== "contact" && <p className="text-base text-white/80">A small demo, not the real app.</p>}
    </motion.section>
  );
}

const startFinale = () => {
  setSaved({ finale: true });
  travel(-1);
  setTimeout(() => setView({ finale: true }), 700);
};

export default function World() {
  const view = useView();
  const saved = useSaved();
  const game = useGame();
  const ok = useSyncExternalStore<boolean | null>(never, canDraw, () => null);
  const touch = useSyncExternalStore(never, isTouch, () => false);
  const [menu, setMenu] = useState(false);
  const [settings, setSettings] = useState(false);
  const stop = view.near >= 0 ? STOPS[view.near] : null;
  const open = view.open >= 0;
  const live = view.started && !open && !view.travelling;
  const ready = PROJECTS.every((p) => saved.done.includes(p)) && !saved.finale && !game.id;

  useEffect(() => {
    loadSaved();
    world.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // /world#kavachx lands you in front of KavachX
    const fromHash = () => {
      const i = STOPS.findIndex((s) => `#${s.id}` === location.hash);
      if (i >= 0) {
        arrive(i);
        setView({ started: true, open: -1 });
      }
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    const unlock = () => sfx.unlockAudio();
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
      stopMusic();
    };
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const v = getView();
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/INPUT|TEXTAREA|BUTTON|A/.test((e.target as HTMLElement).tagName) || document.querySelector("dialog[open]")) return;
      const key = e.key.toLowerCase();
      if (key === "enter" && !v.started && v.ready) setView({ started: true });
      else if (key === "m") setMenu(true);
      else if (key === "h" && v.started) setSaved({ guided: false });
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  useEffect(() => sfx.setLoudness(VOLUMES[saved.volume]), [saved.volume]);

  useEffect(() => {
    if (!view.started) return;
    startMusic();
    const id = setInterval(() => setWind(world.sprint ? Math.min(1, world.vel.length() / 16) : 0), 150);
    return () => clearInterval(id);
  }, [view.started]);

  // walking away ends whatever was being played
  useEffect(() => {
    setPlace(view.near);
    const g = getGame();
    const here = view.near >= 0 ? STOPS[view.near].id : null;
    if (g.id && g.id !== here) setGame({ id: null, step: 0 });
    if (g.won && g.won !== here) setGame({ won: null, pick: -1 });
    if (view.near >= 0) {
      sfx.chime();
      if (getView().finale) setView({ finale: false });
    }
  }, [view.near]);

  // the lamp is lit: let the beam come round once, then offer the form
  useEffect(() => {
    if (game.won !== "contact") return;
    const t = setTimeout(() => getView().near === stopIndex("contact") && setView({ open: stopIndex("contact") }), 2200);
    return () => clearTimeout(t);
  }, [game.won]);

  return (
    // a button clicked with the mouse should not keep the space bar
    <div className="world" onClick={(e) => e.detail > 0 && (document.activeElement as HTMLElement | null)?.tagName === "BUTTON" && (document.activeElement as HTMLElement).blur()}>
      {ok && <div className="absolute inset-0"><Stage /></div>}

      {/* veil: first load and fast travel */}
      <div aria-hidden className={`world-veil ${view.ready && !view.travelling ? "opacity-0" : "opacity-100"}`} />

      {ok === false && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
          <div>
            <p className="mx-auto max-w-sm text-xl">This browser can&apos;t draw the 3D world. Everything is on the normal page.</p>
            <a href="/" className="pill mt-6">Open the normal page</a>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
        <header className="flex items-center justify-between gap-4 p-5 text-white md:px-10 md:py-7">
          <button onClick={() => travel(-1)} className={`hud-link whitespace-nowrap text-lg font-bold transition-opacity ${view.started ? "" : "invisible"}`}>Vinayak Potdar</button>
          <nav aria-label="Main" className="flex items-center gap-5 md:gap-8">
            {view.started && (
              <>
                <span className="hidden md:block"><button className="hud-link" onClick={() => cycleCamera()}>Camera: {cameraName(saved.zoom)}</button></span>
                <button className="hud-link" onClick={() => setSettings(true)}>Settings</button>
              </>
            )}
            <span className="hidden md:block"><Sound /></span>
            <a href="/" className="hud-link">Portfolio<span className="hidden sm:inline">&nbsp;page</span></a>
          </nav>
        </header>

        <div className="relative">
          <div aria-hidden className={`hud-shade transition-opacity duration-700 ${open || (view.started && !stop) ? "opacity-0" : "opacity-100"}`} />
          <AnimatePresence mode="wait">
            {ok !== false && !view.started && (
              <motion.div key="start" exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.5, ease }} className="relative px-5 pb-10 text-white md:px-10 md:pb-12">
                <p className="max-w-[28ch] text-xl font-medium leading-snug md:text-2xl">Full-stack developer. My projects are out here on the water, and you can play them.</p>
                <p className="mt-7">
                  <Pull disabled={!view.ready} onClick={() => setView({ started: true })} className="pill min-w-44 disabled:opacity-60">{view.ready ? "Start" : "Filling the sea"}</Pull>
                </p>
              </motion.div>
            )}
            {live && stop && (
              <motion.div key={stop.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: 16, transition: { duration: 0.2 } }} className={`relative w-fit px-5 text-white md:px-10 ${touch ? "pb-44" : "pb-12 md:max-w-[62vw]"}`}>
                <PlaceCard stop={stop} index={view.near} touch={touch} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-20 flex flex-col items-center gap-3 px-4 md:top-24">
        <AnimatePresence>
          {live && game.id && <Playing key="playing" touch={touch} />}
          {live && !saved.guided && !game.id && <Guide key="guide" touch={touch} />}
          {live && ready && (
            <motion.section key="finale" initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -24 }} className="guide flex flex-wrap items-center gap-x-6 gap-y-3">
              <span className="text-lg font-semibold">You have played every project.</span>
              <Pull onClick={startFinale}>Watch the sky</Pull>
            </motion.section>
          )}
          {live && view.toast && (
            <motion.p key={view.toast} role="status" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="guide !w-auto text-lg font-semibold">{view.toast}</motion.p>
          )}
        </AnimatePresence>
      </div>

      {live && (
        <div className={`pointer-events-none absolute ${touch ? "right-3 top-20" : "bottom-8 right-8"} ${touch && (!saved.guided || game.id || view.toast) ? "hidden" : ""}`}>
          <Compass onOpen={() => setMenu(true)} />
        </div>
      )}
      <div className={`pointer-events-none absolute inset-x-0 flex justify-center px-4 ${touch ? "bottom-44" : "bottom-10"}`}>
        <AnimatePresence>
          {live && view.finale && !stop && (
            <motion.section key="thanks" initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0, transition: { delay: 2.5 } }} exit={{ opacity: 0 }} className="guide flex flex-wrap items-center gap-x-6 gap-y-3">
              <span className="text-lg font-semibold">Thank you for playing. Want to build something together?</span>
              <Pull onClick={() => { setView({ finale: false }); travel(stopIndex("contact")); }}>Say hello</Pull>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
      {touch && live && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex items-end justify-between px-6">
          <Joystick />
          <button onPointerDown={() => { if (jump()) sfx.leap(world.jumps === 2); }} className="jump">Jump</button>
        </div>
      )}
      {menu && <Places onClose={() => setMenu(false)} />}
      {settings && <Settings onClose={() => setSettings(false)} />}
      <Panel index={view.open} onClose={() => setView({ open: -1 })} />
      <p className="sr-only" aria-live="polite">{stop ? `You are at ${stop.name}. ${stop.line}` : ""}</p>

      {/* the whole story for search engines and screen readers */}
      <div className="sr-only">
        <h1>{profile.name}, {profile.role}</h1>
        <p>{profile.about[0]}</p>
        <p><a href="/">Read the full portfolio as a normal page</a></p>
      </div>
    </div>
  );
}
