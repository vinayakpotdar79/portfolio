import * as sfx from "@/lib/sfx";
import { getGame, getSaved, getView, localTo, setGame, setSaved, setView, stopIndex, STOPS, world, type StopId } from "../state";
import * as THREE from "three";

export type Play = {
  /** Button that starts it. */
  cta: string;
  /** What to do, for keyboard and for touch. */
  how: string;
  touch?: string;
  /** Label for the on-screen action button, when the game needs one. */
  button?: string;
  total: number;
  /** Said at the end. Results are samples, and say so. */
  won: string;
};

export const PLAYS: Partial<Record<StopId, Play>> = {
  kavachx: { cta: "Raise the shield", how: "Press E when a threat is close to the shield", touch: "Tap Block when a threat is close to the shield", button: "Block", total: 4, won: "All four stopped. The real KavachX checks emails, media and links for you." },
  fixmate: { cta: "Fix the gears", how: "Jump on the three loose bolts", total: 3, won: "Reported, assigned, fixed. That is how a repair moves through FixMate." },
  "plant-care-ai": { cta: "Scan the tree", how: "Hold E to scan", touch: "Hold the button to scan", button: "Hold to scan", total: 1, won: "Demo result: thirsty roots. Water it, and it comes back." },
  "kheti-buddy": { cta: "Plant a crop", how: "Run over the three plots", total: 3, won: "Crop planted. Kheti Buddy predicts what suits the soil and what it will sell for." },
  chitchat: { cta: "Send a message", how: "Pick something to say", total: 1, won: "Delivered. ChitChat does this live, between real people." },
  colab: { cta: "Switch on the towers", how: "Step on the five lights", total: 5, won: "All five are lit. The platforms I work on serve 700+ users." },
  contact: { cta: "Light the lamp", how: "", total: 1, won: "The light is on." },
};
export const PROJECTS: StopId[] = ["kavachx", "fixmate", "plant-care-ai", "kheti-buddy", "chitchat"];

export const CHAT = [
  ["Hi Vinayak!", "Hey! Glad you\nwalked over."],
  ["What do you build?", "Full-stack web\napps, end to end."],
  ["Open to work?", "Yes! Find me at\nthe lighthouse."],
] as const;

/** Eased values the landmarks read every frame. 0 is asleep, 1 is awake. */
export const fx = {
  shield: -9,
  scan: 0,
  tree: 0,
  gears: 0,
  lamp: 0,
  towers: [0, 0, 0, 0, 0],
  plots: [0, 0, 0],
  /** Raised by the action key, read once by the running game. */
  pressed: 0,
};

export const isDone = (id: StopId) => getSaved().done.includes(id);

export function start(id: StopId) {
  setGame({ id, step: 0, won: null, pick: -1 });
  if (id === "plant-care-ai") fx.scan = fx.tree = 0;
  if (id === "fixmate") fx.gears = 0;
  if (id === "contact") advance(id);
  else sfx.chime();
}

export function advance(id: StopId) {
  const g = getGame();
  const total = PLAYS[id]?.total ?? 1;
  if (g.id !== id) return;
  const step = g.step + 1;
  sfx.note(step);
  if (step < total) return setGame({ step });
  setGame({ id: null, step: total, won: id });
  const done = getSaved().done;
  if (!done.includes(id)) setSaved({ done: [...done, id] });
  setTimeout(sfx.win, 180);
  if (id === "contact")
    setTimeout(() => {
      const v = getView();
      if (STOPS[v.near]?.id === "contact") setView({ open: v.near });
    }, 1900);
}

/** The one action key: start, act, or open the details. */
export function act() {
  const v = getView();
  if (!v.started || v.near < 0 || v.open >= 0 || v.travelling) return;
  const { id } = STOPS[v.near];
  const g = getGame();
  if (g.id) fx.pressed++;
  else if (PLAYS[id] && !isDone(id)) start(id);
  else setView({ open: v.near });
}

const at = new THREE.Vector3();
/** Distance from the traveller to a spot in a landmark's own space. */
export function distanceTo(id: StopId, x: number, z: number) {
  localTo(stopIndex(id), at);
  return Math.hypot(at.x - x, at.z - z);
}
export const isGrounded = () => world.jumps === 0;
