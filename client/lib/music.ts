import { noiseSource, output } from "./sfx";

/*
 * Soft generated music: slow chords with a few plucked notes over them.
 * Each place has its own root, so walking around changes the colour of it.
 */

const CHORDS = [
  [0, 7, 12, 16],
  [-3, 4, 9, 12],
  [-5, 2, 7, 14],
  [-7, 5, 9, 12],
];
const SCALE = [12, 14, 16, 19, 21, 24];
const BAR = 6.4;
const hz = (semis: number) => 196 * 2 ** (semis / 12);

let timer: ReturnType<typeof setInterval> | null = null;
let next = 0;
let bar = 0;
let root = 0;
let wind: GainNode | null = null;
let windOn: AudioContext | null = null;

function voice(c: AudioContext, out: AudioNode, f: number, at: number, len: number, vol: number, attack: number, type: OscillatorType) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = Math.random() * 10 - 5;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.05);
}

function write() {
  const o = output();
  if (!o) return;
  const { c, out } = o;
  if (next < c.currentTime) next = c.currentTime + 0.1;
  if (next > c.currentTime + 1.5) return;
  const soft = c.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.setValueAtTime(700, next);
  soft.frequency.linearRampToValueAtTime(2000, next + BAR * 0.5);
  soft.frequency.linearRampToValueAtTime(700, next + BAR * 1.3);
  soft.connect(out);
  const chord = CHORDS[bar % CHORDS.length];
  chord.forEach((n) => voice(c, soft, hz(n + root), next, BAR * 1.35, 0.045, BAR * 0.4, "triangle"));
  voice(c, out, hz(chord[0] + root - 12), next, BAR * 1.2, 0.05, BAR * 0.3, "sine");
  for (let i = 0; i < 4; i++)
    if (Math.random() < 0.62) voice(c, out, hz(SCALE[Math.floor(Math.random() * SCALE.length)] + root), next + (i + Math.random() * 0.1) * (BAR / 4), 1.9, 0.026, 0.01, "sine");
  next += BAR;
  bar++;
}

export function startMusic() {
  if (!timer) timer = setInterval(write, 400);
}
export function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
  wind?.gain.setTargetAtTime(0, windOn?.currentTime ?? 0, 0.1);
}

/** -1 is the open water. */
export const setPlace = (i: number) => void (root = i < 0 ? 0 : [0, 5, -2, 3, 7, 2, -4, 9, 4, 0][i % 10]);

/** 0 is still, 1 is a full sprint. */
export function setWind(level: number) {
  const o = output();
  if (!o) return;
  if (!wind || windOn !== o.c) {
    const n = noiseSource(o.c, 3);
    n.loop = true;
    const f = o.c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 520;
    f.Q.value = 0.6;
    wind = o.c.createGain();
    wind.gain.value = 0;
    windOn = o.c;
    n.connect(f).connect(wind).connect(o.out);
    n.start();
  }
  wind.gain.setTargetAtTime(level * 0.05, o.c.currentTime, 0.25);
}
