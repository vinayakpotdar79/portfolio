// Tiny synthesized UI sounds (Web Audio, no asset files).
// Browsers keep the AudioContext suspended until the first user gesture, so
// sounds before that are silently skipped.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let loudness = 1;
let lastTick = 0;

try {
  if (typeof window !== "undefined")
    enabled = localStorage.getItem("sfx") !== "off";
} catch {}

function ac(): AudioContext | null {
  if (typeof window === "undefined" || !enabled) return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = loudness;
    // catches the peaks when many sounds land together
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -6;
    limit.knee.value = 4;
    limit.ratio.value = 16;
    limit.attack.value = 0.003;
    limit.release.value = 0.2;
    master.connect(limit).connect(ctx.destination);
  }
  return ctx.state === "running" ? ctx : null;
}

/** Call from a user gesture to unlock audio. */
export function unlockAudio() {
  if (!enabled || typeof window === "undefined") return;
  if (!ctx) ac();
  ctx?.resume();
}

/** Overall level. The portfolio page stays at 1, the 3D world asks for more. */
export function setLoudness(k: number) {
  loudness = k;
  if (ctx && master) master.gain.setTargetAtTime(k, ctx.currentTime, 0.08);
}

export const sfxEnabled = () => enabled;

export function setSfxEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem("sfx", on ? "on" : "off");
  } catch {}
  if (on) {
    unlockAudio();
    setTimeout(blip, 60);
  } else ctx?.suspend(); // also silences anything still ringing, and the music
}

function tone(
  c: AudioContext,
  {
    f,
    to,
    dur,
    type = "sine",
    vol = 0.2,
    at = 0,
  }: {
    f: number;
    to?: number;
    dur: number;
    type?: OscillatorType;
    vol?: number;
    at?: number;
  },
) {
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(c: AudioContext, dur: number) {
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = buf;
  return s;
}

/** Soft key-click for hovering interactive elements. */
export function tick() {
  const now = performance.now();
  if (now - lastTick < 60) return;
  lastTick = now;
  const c = ac();
  if (!c) return;
  tone(c, {
    f: 1800 + Math.random() * 300,
    to: 900,
    dur: 0.035,
    type: "square",
    vol: 0.12,
  });
}

/** Slightly firmer click for presses. */
export function click() {
  const c = ac();
  if (!c) return;
  tone(c, { f: 700, to: 300, dur: 0.07, type: "triangle", vol: 0.35 });
}

/** Short boot blip (one per boot-log line). */
export function blip(step = 0) {
  const c = ac();
  if (!c) return;
  tone(c, { f: 520 + step * 90, dur: 0.09, type: "square", vol: 0.2 });
}

/** Rising arpeggio when boot finishes. */
export function bootDone() {
  const c = ac();
  if (!c) return;
  [440, 660, 880, 1320].forEach((f, i) =>
    tone(c, { f, dur: 0.16, type: "triangle", vol: 0.3, at: i * 0.07 }),
  );
}

/** Filtered-noise sweep. up = opening, down = closing. */
export function whoosh(up = true) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const dur = 0.38;
  const n = noise(c, dur);
  const f = c.createBiquadFilter();
  const g = c.createGain();
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(up ? 300 : 3000, t);
  f.frequency.exponentialRampToValueAtTime(up ? 3000 : 300, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.7, t + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(master!);
  n.start(t);
}

let lastDrop = 0;
/** A footstep on still water: short, pitched, slightly different every time. */
export function drop() {
  const now = performance.now();
  if (now - lastDrop < 120) return;
  lastDrop = now;
  const c = ac();
  if (!c) return;
  const f = [523, 587, 659, 784, 880][Math.floor(Math.random() * 5)];
  tone(c, { f: f * 0.5, to: f, dur: 0.16, vol: 0.05 });
  tone(c, { f: f * 2, dur: 0.5, vol: 0.016, at: 0.03 });
}

/** Soft chord when a place comes into view. */
export function chime() {
  const c = ac();
  if (!c) return;
  [392, 494, 587, 880].forEach((f, i) => tone(c, { f, dur: 1.4, vol: 0.045, at: i * 0.09 }));
}

/** For longer-running sound such as music. Null until audio is allowed. */
export const output = () => {
  const c = ac();
  return c && master ? { c, out: master } : null;
};
export const noiseSource = noise;

/** Landing in the water. */
export function splash(big = false) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const dur = big ? 0.55 : 0.34;
  const n = noise(c, dur);
  const f = c.createBiquadFilter();
  const g = c.createGain();
  f.type = "lowpass";
  f.frequency.setValueAtTime(big ? 2600 : 1900, t);
  f.frequency.exponentialRampToValueAtTime(260, t + dur);
  g.gain.setValueAtTime(big ? 0.16 : 0.1, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(master!);
  n.start(t);
  tone(c, { f: 180, to: 70, dur: 0.18, vol: 0.12 });
}

export function leap(twice = false) {
  const c = ac();
  if (c) tone(c, { f: twice ? 440 : 300, to: twice ? 990 : 620, dur: 0.18, vol: 0.06 });
}

/** One step further in a game: each is higher than the last. */
export function note(step: number) {
  const c = ac();
  if (!c) return;
  const f = [523, 659, 784, 1047][Math.min(step, 4) - 1] ?? 523;
  tone(c, { f, dur: 0.5, type: "triangle", vol: 0.13 });
  tone(c, { f: f * 2, dur: 0.7, vol: 0.04, at: 0.04 });
}

export function win() {
  const c = ac();
  if (!c) return;
  [523, 659, 784, 1047, 1319].forEach((f, i) => tone(c, { f, dur: 1.1, type: "triangle", vol: 0.09, at: i * 0.08 }));
}

export function zap() {
  const c = ac();
  if (!c) return;
  tone(c, { f: 1400, to: 180, dur: 0.24, type: "sawtooth", vol: 0.06 });
  tone(c, { f: 90, to: 50, dur: 0.3, vol: 0.2 });
}
