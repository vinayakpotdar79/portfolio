"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getGame, getSaved, getView, reachOf, SPAWN, STOPS, stopPos, world } from "./state";

const spots = STOPS.map((_, i) => stopPos(i));
const want = new THREE.Vector3();
const aim = new THREE.Vector3();
const tmp = new THREE.Vector3();
const look = new THREE.Vector3(0, 5, -14);

/** Follows at the distance the visitor chose, and leans toward whatever they are standing at. */
export function FollowCamera() {
  const s = useRef({ near: 0, intro: 0, zoom: getSaved().zoom, kick: 0, landings: 0, play: 0 });
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const cam = state.camera as THREE.PerspectiveCamera;
    const view = getView();
    const f = s.current;
    const portrait = cam.aspect < 1;
    const { near } = view;
    const close = near < 0 ? 1 : Math.hypot(world.pos.x - spots[near].x, world.pos.z - spots[near].z) / reachOf(near);

    f.intro = THREE.MathUtils.damp(f.intro, view.started ? 1 : 0, world.snap ? 99 : 1.7, dt);
    f.near = THREE.MathUtils.damp(f.near, near >= 0 ? THREE.MathUtils.smoothstep(1 - close, 0, 0.35) : 0, 2.2, dt);
    // games that need running around get a slightly wider view
    f.play = THREE.MathUtils.damp(f.play, getGame().id ? 1 : 0, 2.5, dt);
    f.zoom = THREE.MathUtils.damp(f.zoom, Math.max(getSaved().zoom, getGame().id ? 7.2 : view.finale ? 12 : 0), 3.5, dt);
    if (f.landings !== world.landings) {
      f.landings = world.landings;
      f.kick = world.calm ? 0 : 0.16;
    }
    f.kick = THREE.MathUtils.damp(f.kick, 0, 9, dt);

    const reach = f.zoom * (1 + f.near * 0.55) * (portrait ? 1.3 : 1);
    const pitch = 0.17 + world.pitch;
    want.set(
      world.pos.x + Math.sin(world.yaw) * Math.cos(pitch) * reach,
      Math.max(0.6, 1.5 + Math.sin(pitch) * reach + world.pos.y * 0.45 - f.kick),
      world.pos.z + Math.cos(world.yaw) * Math.cos(pitch) * reach,
    );
    // never inside a landmark
    spots.forEach((p, i) => {
      const r = STOPS[i].radius + 1;
      const d = Math.hypot(want.x - p.x, want.z - p.z);
      if (STOPS[i].radius && d < r) {
        want.x = p.x + ((want.x - p.x) / Math.max(d, 0.01)) * r;
        want.z = p.z + ((want.z - p.z) / Math.max(d, 0.01)) * r;
      }
    });
    aim.set(world.pos.x - Math.sin(world.yaw) * 4, 1.9 + f.zoom * 0.05 + world.pos.y * 0.5, world.pos.z - Math.cos(world.yaw) * 4);
    if (near >= 0) {
      tmp.set(spots[near].x, STOPS[near].height * 0.42, spots[near].z);
      // look up at it, but only a little across, so the traveller stays in frame
      const up = aim.y + (tmp.y - aim.y) * f.near * 0.42;
      aim.lerp(tmp, f.near * 0.16).setY(up);
      if (!portrait) {
        // the words sit on the left, so the scene moves right
        tmp.set(-Math.cos(world.yaw), 0, Math.sin(world.yaw)).multiplyScalar(f.near * (1 - f.play) * (1.1 + f.zoom * 0.13));
        aim.add(tmp);
      }
      if (view.open >= 0 && !portrait) {
        // make room for the open panel on the right
        tmp.set(Math.cos(world.yaw), 0, -Math.sin(world.yaw)).multiplyScalar(2.2 + f.zoom * 0.7);
        aim.add(tmp);
      }
    }
    // opening shot: low over the water, the name ahead, the sun behind it
    const k = THREE.MathUtils.smootherstep(f.intro, 0, 1);
    if (k < 0.999) {
      const drift = world.calm ? 0 : Math.sin(world.time * 0.12) * 2.2;
      tmp.set(drift + (portrait ? 0.5 : 2.6), 1.5, SPAWN + 13);
      want.lerp(tmp, 1 - k);
      tmp.set(portrait ? 0 : 0.6, portrait ? 2.6 : 5.2, -18);
      aim.lerp(tmp, 1 - k);
    }
    cam.position.lerp(want, world.snap || k < 0.05 ? 1 : 1 - Math.exp(-dt * 6));
    look.lerp(aim, world.snap ? 1 : 1 - Math.exp(-dt * 6));
    cam.lookAt(look);
    const fov = (portrait ? 58 : 46) + Math.max(0, world.vel.length() - 6) * 0.9;
    if (Math.abs(cam.fov - fov) > 0.02) {
      cam.fov = THREE.MathUtils.damp(cam.fov, fov, 4, dt);
      cam.updateProjectionMatrix();
    }
  }, -1);
  return null;
}
