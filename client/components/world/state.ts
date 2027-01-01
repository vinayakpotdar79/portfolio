import { useSyncExternalStore } from "react";
import * as THREE from "three";

/* ---------- places around the ring ---------- */

export type StopId = "about" | "colab" | "kavachx" | "fixmate" | "plant-care-ai" | "kheti-buddy" | "chitchat" | "skills" | "awards" | "contact";
export type Stop = {
  id: StopId;
  name: string;
  line: string;
  /** Solid radius and height, for collision and framing. 0 means you can walk through it. */
  radius: number;
  height: number;
  tint: string;
};

/** Clockwise from north, where the sun is. */
export const STOPS: Stop[] = [
  { id: "about", name: "About me", line: "Final-year IT student in Mumbai, building for the web.", radius: 0, height: 9, tint: "#ffd9a8" },
  { id: "kavachx", name: "KavachX", line: "A shield against phishing, deepfakes and scams.", radius: 5, height: 13, tint: "#7fd4ff" },
  { id: "fixmate", name: "FixMate", line: "Campus repairs that actually get finished.", radius: 7, height: 10, tint: "#ffb36b" },
  { id: "plant-care-ai", name: "Flora", line: "Photograph a plant. Find out what is wrong with it.", radius: 8.5, height: 9, tint: "#9df2b0" },
  { id: "kheti-buddy", name: "Kheti Buddy", line: "What to plant, and what it will sell for.", radius: 9, height: 8, tint: "#ffe08a" },
  { id: "chitchat", name: "ChitChat", line: "Real-time messages between two people.", radius: 7, height: 10, tint: "#c5b8ff" },
  { id: "colab", name: "Internship", line: "Full Stack Developer Intern at Colab Platforms.", radius: 8, height: 15, tint: "#ffcf8a" },
  { id: "skills", name: "My stack", line: "Look up. Every star is something I build with.", radius: 0, height: 24, tint: "#cfe6ff" },
  { id: "awards", name: "Awards", line: "First place, runner-up, and a national top 10.", radius: 6, height: 13, tint: "#ffdf9e" },
  { id: "contact", name: "Say hello", line: "The light is on. Come and talk.", radius: 6, height: 19, tint: "#fff1cf" },
];

export const RING = 44;
/** Clockwise angle from north (-z). */
export const stopAngle = (i: number) => (i / STOPS.length) * Math.PI * 2;
export const stopPos = (i: number) => new THREE.Vector3(Math.sin(stopAngle(i)) * RING, 0, -Math.cos(stopAngle(i)) * RING);
export const stopIndex = (id: StopId) => STOPS.findIndex((s) => s.id === id);
/** How close counts as being at a place. */
export const reachOf = (i: number) => STOPS[i].radius + 16;

/** The traveller in a landmark's own space: +z points to the middle of the ring. */
export function localTo(i: number, out: THREE.Vector3) {
  const a = stopAngle(i);
  const dx = world.pos.x - Math.sin(a) * RING;
  const dz = world.pos.z + Math.cos(a) * RING;
  return out.set(dx * Math.cos(a) + dz * Math.sin(a), world.pos.y, -dx * Math.sin(a) + dz * Math.cos(a));
}

/* ---------- per-frame state, mutated in the render loop ---------- */

export const SPAWN = 14;
export const MAX_RIPPLES = 20;

export const world = {
  pos: new THREE.Vector3(0, 0, SPAWN),
  vel: new THREE.Vector3(),
  /** Vertical speed, jumps used since the ground, and when the last landing and flip happened. */
  vy: 0,
  jumps: 0,
  landed: -9,
  landings: 0,
  flipped: -9,
  sprint: false,
  heading: Math.PI,
  yaw: 0,
  pitch: 0,
  /** Auto-walk target from tapping the water. */
  target: null as THREE.Vector3 | null,
  joy: { x: 0, y: 0 },
  /** The play button is held down. */
  acting: false,
  time: 0,
  /** x, z, start time, strength */
  ripples: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0)),
  nextRipple: 0,
  snap: false,
  started: false,
  startedAt: 0,
  calm: false,
  /** What the visitor has tried, for the guide. */
  did: { w: false, a: false, s: false, d: false, look: false, sprint: false, jump: false, zoom: false },
};

export function ripple(x: number, z: number, strength = 1) {
  world.ripples[world.nextRipple].set(x, z, world.time, strength);
  world.nextRipple = (world.nextRipple + 1) % MAX_RIPPLES;
}

export function jump() {
  if (world.jumps >= 2) return false;
  world.jumps++;
  world.did.jump = true;
  world.vy = world.jumps === 1 ? 8.4 : 7.6;
  if (world.jumps === 2) world.flipped = world.time;
  else ripple(world.pos.x, world.pos.z, 1.3);
  return true;
}

/* ---------- tiny stores ---------- */

function store<T extends object>(initial: T, changed?: (v: T) => void) {
  let value = initial;
  const subs = new Set<() => void>();
  const subscribe = (f: () => void) => {
    subs.add(f);
    return () => void subs.delete(f);
  };
  const get = () => value;
  const set = (v: Partial<T>) => {
    value = { ...value, ...v };
    changed?.(value);
    subs.forEach((f) => f());
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get, () => initial) };
}

/** What the interface needs to re-render for. */
export type View = { ready: boolean; started: boolean; near: number; open: number; travelling: boolean; finale: boolean; toast: string };
const view = store<View>({ ready: false, started: false, near: -1, open: -1, travelling: false, finale: false, toast: "" }, (v) => {
  if (v.started && !world.started) world.startedAt = world.time;
  world.started = v.started;
});
export const setView = view.set;
export const getView = view.get;
export const useView = view.use;

let toastId = 0;
export function toast(text: string) {
  const id = ++toastId;
  setView({ toast: text });
  setTimeout(() => id === toastId && setView({ toast: "" }), 3600);
}

/** The mini game being played. `bar` runs 0 to 1 for games you hold down. */
export type Game = { id: StopId | null; step: number; won: StopId | null; pick: number };
const game = store<Game>({ id: null, step: 0, won: null, pick: -1 });
export const getGame = game.get;
export const setGame = game.set;
export const useGame = game.use;

/* ---------- remembered between visits ---------- */

export const CAMERAS = { close: 5.2, normal: 8, far: 12.5 } as const;
export type CameraName = keyof typeof CAMERAS;
export const SKIES = { sunset: 0, lavender: 0.3, night: 0.58, sunrise: 1 } as const;
export type SkyName = keyof typeof SKIES;

/** How far the quiet source sounds are lifted. */
export const VOLUMES = { low: 1.6, normal: 3.4, loud: 5.5 } as const;
export type VolumeName = keyof typeof VOLUMES;

export type Saved = { volume: VolumeName; zoom: number; sky: SkyName; guided: boolean; done: StopId[]; boats: number[]; finale: boolean };
const FRESH: Saved = { volume: "normal", zoom: CAMERAS.close, sky: "lavender", guided: false, done: [], boats: [], finale: false };
const KEY = "mirror-sea";
const saved = store<Saved>(FRESH, (v) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {}
});
export const getSaved = saved.get;
export const setSaved = saved.set;
export const useSaved = saved.use;

/** Call once in the browser, after hydration. */
export function loadSaved() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
    const ids = new Set(STOPS.map((s) => s.id));
    saved.set({
      volume: v.volume && v.volume in VOLUMES ? v.volume : FRESH.volume,
      zoom: typeof v.zoom === "number" ? THREE.MathUtils.clamp(v.zoom, 3.6, 15) : FRESH.zoom,
      sky: v.sky && v.sky in SKIES ? v.sky : FRESH.sky,
      guided: !!v.guided,
      done: Array.isArray(v.done) ? v.done.filter((d) => ids.has(d)) : [],
      boats: Array.isArray(v.boats) ? v.boats.filter((b) => b >= 0 && b < 5) : [],
      finale: !!v.finale,
    });
  } catch {}
}
export const resetProgress = () => saved.set({ done: [], boats: [], finale: false });

export const cameraName = (zoom: number): CameraName => (zoom < 6.6 ? "close" : zoom < 10.2 ? "normal" : "far");
export function cycleCamera() {
  const names = Object.keys(CAMERAS) as CameraName[];
  const next = names[(names.indexOf(cameraName(getSaved().zoom)) + 1) % names.length];
  setSaved({ zoom: CAMERAS[next] });
  world.did.zoom = true;
  return next;
}

/* ---------- getting around ---------- */

/** Put the traveller a few steps before a place, looking at it. -1 is the middle. */
export function arrive(i: number) {
  const a = i < 0 ? 0 : stopAngle(i);
  const r = i < 0 ? -SPAWN : RING - STOPS[i].radius - 11;
  world.pos.set(Math.sin(a) * r, 0, -Math.cos(a) * r);
  world.vel.set(0, 0, 0);
  world.vy = 0;
  world.jumps = 0;
  world.target = null;
  world.heading = Math.PI - a;
  world.yaw = -a;
  world.pitch = 0;
  world.snap = true;
}

/** Fade, move, fade back. */
export function travel(i: number) {
  setView({ travelling: true, open: -1, started: true });
  setGame({ id: null, step: 0 });
  setTimeout(() => {
    arrive(i);
    setTimeout(() => setView({ travelling: false }), 250);
  }, 420);
}
