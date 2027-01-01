import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import * as sfx from "@/lib/sfx";
import { act } from "./play/rules";
import { cycleCamera, getSaved, getView, jump, reachOf, RING, ripple, setSaved, setView, STOPS, stopPos, world } from "./state";

const RUN = 9;
const SPRINT = 16;
const GRAVITY = 21;
const spots = STOPS.map((_, i) => stopPos(i));

const KEYS: Record<string, [number, number]> = {
  w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1],
  a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0],
};
const ARROWS: Record<string, "w" | "a" | "s" | "d"> = { arrowup: "w", arrowleft: "a", arrowdown: "s", arrowright: "d" };

const want = new THREE.Vector3();
const aim = new THREE.Vector3();
const wrap = (a: number) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

export const tryJump = () => {
  if (getView().open >= 0 || !world.started) return;
  if (jump()) sfx.leap(world.jumps === 2);
};

/** Keyboard, mouse and touch. */
function useInput(held: React.RefObject<Set<string>>) {
  const { gl, camera } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const keys = held.current;
    const busy = () => !world.started || getView().open >= 0 || !!document.querySelector("dialog[open]");
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const tag = (e.target as HTMLElement).tagName;
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(tag) || busy()) return;
      if (k === "shift") keys.add(k);
      else if (KEYS[k]) {
        e.preventDefault();
        keys.add(k);
        world.did[ARROWS[k] ?? (k as "w")] = true;
        world.target = null;
      } else if (k === " " && tag !== "BUTTON") {
        e.preventDefault();
        if (!e.repeat) tryJump();
      } else if (k === "c" && !e.repeat) cycleCamera();
      else if (k === "e") {
        if (!e.repeat) act();
        world.acting = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.delete(k);
      if (k === "e") world.acting = false;
    };
    const clear = () => {
      keys.clear();
      world.acting = false;
    };
    const zoom = (by: number) => {
      setSaved({ zoom: THREE.MathUtils.clamp(getSaved().zoom * by, 3.6, 15) });
      world.did.zoom = true;
    };
    const wheel = (e: WheelEvent) => {
      if (busy()) return;
      e.preventDefault();
      zoom(Math.exp(THREE.MathUtils.clamp(e.deltaY, -120, 120) * 0.0012));
    };

    // one finger or the mouse looks around, two fingers zoom, a tap walks there
    const fingers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let gap = 0;
    const spread = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const pd = (e: PointerEvent) => {
      if (busy()) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (fingers.size === 1) moved = 0;
      if (fingers.size === 2) {
        gap = spread();
        moved = 99;
      }
    };
    const pm = (e: PointerEvent) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      const dx = e.clientX - f.x;
      const dy = e.clientY - f.y;
      f.x = e.clientX;
      f.y = e.clientY;
      if (fingers.size === 2) {
        const g = spread();
        if (Math.abs(g - gap) > 2) {
          zoom(gap / Math.max(g, 1));
          gap = g;
        }
        return;
      }
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6) {
        world.yaw -= dx * 0.005;
        world.pitch = THREE.MathUtils.clamp(world.pitch + dy * 0.003, -0.25, 0.7);
        if (moved > 60) world.did.look = true;
      }
    };
    const ray = new THREE.Raycaster();
    const sea = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pu = (e: PointerEvent) => {
      if (fingers.size === 1 && fingers.has(e.pointerId) && moved <= 6) {
        const r = el.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
        const hit = ray.ray.intersectPlane(sea, new THREE.Vector3());
        if (hit) {
          const d = hit.sub(world.pos).setY(0).clampLength(0, 45);
          world.target = world.pos.clone().add(d).setY(0);
          ripple(world.target.x, world.target.z, 1.2);
        }
      }
      fingers.delete(e.pointerId);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", pd);
    el.addEventListener("pointermove", pm);
    el.addEventListener("pointerup", pu);
    el.addEventListener("pointercancel", pu);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", pd);
      el.removeEventListener("pointermove", pm);
      el.removeEventListener("pointerup", pu);
      el.removeEventListener("pointercancel", pu);
    };
  }, [gl, camera, held]);
}

export function Controls() {
  const held = useRef(new Set<string>());
  useInput(held);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const view = getView();
    const keys = held.current;

    /* on the water */
    let ix = world.joy.x;
    let iy = world.joy.y;
    const stick = Math.hypot(ix, iy);
    keys.forEach((k) => {
      if (!KEYS[k]) return;
      ix += KEYS[k][0];
      iy += KEYS[k][1];
    });
    if (!view.started || view.open >= 0 || view.travelling) {
      keys.clear();
      ix = iy = 0;
    }
    const push = Math.hypot(ix, iy);
    world.sprint = push > 0.08 && (keys.has("shift") || stick > 0.96);
    want.set(0, 0, 0);
    if (push > 0.08) {
      const n = Math.min(1, push) / push;
      const s = Math.sin(world.yaw);
      const c = Math.cos(world.yaw);
      want.set((-s * iy + c * ix) * n, 0, (-c * iy - s * ix) * n).multiplyScalar(world.sprint ? SPRINT : RUN);
      world.yaw -= ix * dt * 1.1;
      if (world.sprint) world.did.sprint = true;
    } else if (world.target && view.started && view.open < 0) {
      aim.copy(world.target).sub(world.pos).setY(0);
      const d = aim.length();
      if (d < 0.6) world.target = null;
      else {
        want.copy(aim).multiplyScalar(((d > 16 ? SPRINT : RUN) * Math.min(1, d / 4 + 0.15)) / d);
        world.yaw += wrap(Math.atan2(-aim.x, -aim.z) - world.yaw) * dt * 0.9;
      }
    }
    const air = world.pos.y > 0.01;
    world.vel.lerp(want, 1 - Math.exp(-dt * (air ? 2.5 : want.lengthSq() ? 6 : 8.5)));
    if (world.vel.lengthSq() < 0.002) world.vel.set(0, 0, 0);
    world.pos.x += world.vel.x * dt;
    world.pos.z += world.vel.z * dt;
    const far = Math.hypot(world.pos.x, world.pos.z);
    if (far > RING + 24) {
      world.pos.x *= (RING + 24) / far;
      world.pos.z *= (RING + 24) / far;
    }
    if (world.vel.lengthSq() > 0.2) world.heading = Math.atan2(world.vel.x, world.vel.z);

    /* above it */
    if (world.jumps) {
      world.vy -= GRAVITY * dt;
      world.pos.y += world.vy * dt;
      if (world.pos.y <= 0) {
        world.pos.y = 0;
        world.vy = 0;
        const hard = world.jumps;
        world.jumps = 0;
        world.landed = world.time;
        world.landings++;
        ripple(world.pos.x, world.pos.z, 1.6 + hard * 0.6);
        sfx.splash(hard > 1);
      }
    }

    /* places */
    let near = -1;
    let best = 1;
    spots.forEach((p, i) => {
      const r = STOPS[i].radius;
      const d = Math.hypot(world.pos.x - p.x, world.pos.z - p.z);
      if (r && d < r + 0.8) {
        const k = (r + 0.8) / Math.max(d, 0.01);
        world.pos.x = p.x + (world.pos.x - p.x) * k;
        world.pos.z = p.z + (world.pos.z - p.z) * k;
      }
      const share = d / reachOf(i);
      if (share < best) {
        best = share;
        near = i;
      }
    });
    if (near !== view.near && view.started) setView({ near });
  }, -2);

  return null;
}
