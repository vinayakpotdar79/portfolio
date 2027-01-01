"use client";

import { useSyncExternalStore } from "react";
import * as sfx from "./sfx";

/** Small things hidden on the portfolio page. */
export const SECRETS = [
  { id: "wave", found: "High five!", hint: "Someone is waving at you. Be polite." },
  { id: "window", found: "You broke the window. It healed.", hint: "Those red, yellow and green dots look real. Are they?" },
  { id: "card", found: "You looked behind the photo.", hint: "Every photo has a back." },
  { id: "name", found: "The name waves back.", hint: "Type my first name anywhere, or tap the big one five times." },
  { id: "boat", found: "The paper boat set sail.", hint: "Something is floating at the very bottom." },
  { id: "sail", found: "A whole fleet!", hint: "Open the terminal. What would a boat do?" },
] as const;
export type SecretId = (typeof SECRETS)[number]["id"];

const KEY = "page-secrets";
const NONE: SecretId[] = [];
let found: SecretId[] | null = null;
const subs = new Set<() => void>();

const read = () => {
  if (found) return found;
  found = [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(saved)) found = SECRETS.map((s) => s.id).filter((id) => saved.includes(id));
  } catch {}
  return found;
};
const sub = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const useSecrets = () => useSyncExternalStore(sub, read, () => NONE);

export function find(id: SecretId) {
  const have = read();
  if (have.includes(id)) return;
  found = [...have, id];
  try {
    localStorage.setItem(KEY, JSON.stringify(found));
  } catch {}
  subs.forEach((f) => f());
  const all = found.length === SECRETS.length;
  if (all) {
    sfx.win();
    sail(9);
  } else sfx.note(Math.min(4, found.length));
  window.dispatchEvent(new CustomEvent("secret-found", { detail: id }));
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A few sparks where something was pressed. */
export function sparks(x: number, y: number, n = 7, reach = 26) {
  if (calm()) return;
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.className = "spark";
    s.style.left = `${x}px`;
    s.style.top = `${y}px`;
    document.body.append(s);
    const a = (i / n) * 360 + Math.random() * 20;
    s.animate(
      [
        { transform: `rotate(${a}deg) translateX(8px) scaleX(1)`, opacity: 1 },
        { transform: `rotate(${a}deg) translateX(${reach}px) scaleX(0.1)`, opacity: 0 },
      ],
      { duration: 460, easing: "cubic-bezier(0.16,1,0.3,1)" },
    ).onfinish = () => s.remove();
  }
}

export const BOAT = '<svg viewBox="0 0 64 44" width="100%" height="100%" aria-hidden="true"><path d="M32 2 46 26H18z" fill="#fff"/><path d="M32 2v24H18z" fill="#d9d0f2"/><path d="M4 22l14 4h28l14-4-10 19H14z" fill="#f4efff"/><path d="M4 22l14 4 14 15H14z" fill="#c9bcec"/></svg>';

/** Paper boats cross the bottom of the screen. */
export function sail(n = 1) {
  if (calm()) return;
  for (let i = 0; i < n; i++) {
    const b = document.createElement("span");
    const w = 46 + Math.random() * 44;
    b.className = "fleet";
    b.innerHTML = BOAT;
    b.style.width = `${w}px`;
    b.style.bottom = `${8 + Math.random() * (n > 1 ? 150 : 20)}px`;
    document.body.append(b);
    const far = window.innerWidth + w * 2;
    b.animate(
      Array.from({ length: 9 }, (_, k) => ({ transform: `translate(${(far * k) / 8}px, ${k % 2 ? -7 : 5}px) rotate(${k % 2 ? -5 : 5}deg)` })),
      { duration: 5200 + Math.random() * 2600, delay: i * 260, easing: "linear", fill: "backwards" },
    ).onfinish = () => b.remove();
  }
}

/** The letters of the big name jump one after another. */
export function waveName() {
  if (calm()) return;
  document.querySelectorAll("#top [data-letter]").forEach((el, i) =>
    el.animate(
      [
        { transform: "none" },
        { transform: "translateY(-14%) rotate(-7deg) scale(1.08)", offset: 0.4 },
        { transform: "translateY(3%) rotate(2deg)", offset: 0.75 },
        { transform: "none" },
      ],
      { duration: 620, delay: i * 55, easing: "ease-out" },
    ),
  );
}

