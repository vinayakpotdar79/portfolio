"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import * as sfx from "@/lib/sfx";
import { air } from "./atmosphere";
import { getSaved, getView, ripple, setSaved, toast, useSaved, useView, world } from "./state";

const rand = (i: number, k = 1) => Math.abs((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1);

/** Angle around the ring and distance out. Each hides behind or between places. */
export const BOATS = ([[0.5, 53], [2.5, 30], [4.5, 57], [6.5, 54], [8.5, 31]] as const).map(([k, r]) => {
  const a = (k / 10) * Math.PI * 2;
  return new THREE.Vector3(Math.sin(a) * r, 0, -Math.cos(a) * r);
});

/** Folded paper boats. All five turn the scarf to gold. */
function Boats() {
  const found = useSaved().boats;
  const refs = useRef<(THREE.Group | null)[]>([]);
  const gone = useRef<Record<number, number>>({});
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const P = { bow: [0, 0.42, 0.95], stern: [0, 0.42, -0.95], l: [-0.34, 0.3, 0], r: [0.34, 0.3, 0], keelF: [0, 0, 0.42], keelB: [0, 0, -0.42], top: [0, 0.85, 0], sf: [0, 0.22, 0.44], sb: [0, 0.22, -0.44] };
    const t: (keyof typeof P)[] = ["bow", "l", "keelF", "bow", "keelF", "r", "stern", "keelB", "l", "stern", "r", "keelB", "l", "keelB", "keelF", "r", "keelF", "keelB", "top", "sf", "sb"];
    g.setAttribute("position", new THREE.Float32BufferAttribute(t.flatMap((k) => P[k]), 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#fff7ea", roughness: 0.9, side: THREE.DoubleSide, emissive: new THREE.Color("#ffb06a"), emissiveIntensity: 0.55, flatShading: true }), []);
  useFrame(() => {
    BOATS.forEach((p, i) => {
      const g = refs.current[i];
      if (!g) return;
      const has = found.includes(i);
      const since = world.time - (gone.current[i] ?? -99);
      g.visible = !has || since < 1.4;
      if (!g.visible) return;
      g.position.set(p.x, Math.sin(world.time * 1.3 + i) * 0.05 + (has ? since * since * 2.4 : 0), p.z);
      g.rotation.set(Math.sin(world.time + i) * 0.08, i * 1.7 + (has ? since * 7 : Math.sin(world.time * 0.3 + i) * 0.4), Math.cos(world.time * 1.1 + i) * 0.1);
      g.scale.setScalar(has ? Math.max(0.01, 1 - since / 1.4) : 1);
      if (!has && world.started && Math.hypot(world.pos.x - p.x, world.pos.z - p.z) < 1.9) {
        gone.current[i] = world.time;
        const boats = [...getSaved().boats, i];
        setSaved({ boats });
        sfx.note(Math.min(4, boats.length));
        ripple(p.x, p.z, 2);
        toast(boats.length === 5 ? "All five paper boats. Your scarf is gold now." : `Paper boat ${boats.length} of 5`);
      }
    });
  });
  return (
    <>
      {BOATS.map((_, i) => (
        <group key={i} ref={(m) => void (refs.current[i] = m)}><mesh geometry={geo} material={mat} /></group>
      ))}
    </>
  );
}

/** Bursts over the name once every project has been played. */
function Fireworks() {
  const { finale } = useView();
  const ref = useRef<THREE.Points>(null);
  const SHELLS = 14;
  const PER = 110;
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(SHELLS * PER * 3);
    const c = new Float32Array(SHELLS * PER * 3);
    const s = new Float32Array(SHELLS * PER);
    const tints = ["#ffd27d", "#c4a8ff", "#ff8fb0", "#8fe0ff", "#9dffb8"].map((k) => new THREE.Color(k));
    for (let i = 0; i < SHELLS * PER; i++) {
      const u = rand(i, 1) * 2 - 1;
      const a = rand(i, 2) * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const v = 0.82 + rand(i, 3) * 0.3;
      p.set([Math.cos(a) * r * v, u * v, Math.sin(a) * r * v], i * 3);
      const shell = Math.floor(i / PER);
      s[i] = shell;
      tints[shell % tints.length].toArray(c, i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("tint", new THREE.BufferAttribute(c, 3));
    g.setAttribute("shell", new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: air.uTime, uFrom: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 tint; attribute float shell; uniform float uTime, uFrom; varying vec3 vC; varying float vA;
        float h(float n){ return fract(sin(n*91.7)*4375.5); }
        void main(){
          float t=(uTime-uFrom)*.42-fract(shell*.618)-.6;
          float n=floor(t), f=fract(t);
          float k=1.-pow(1.-f,3.);
          vec3 at=vec3((h(shell+n*7.)-.5)*76., 15.+h(shell*3.+n)*12., -30.-h(shell*5.+n)*22.);
          vec3 p=at+position*k*11.; p.y-=f*f*6.;
          vec4 mv=viewMatrix*vec4(p,1.);
          vC=tint; vA=step(0.,t)*clamp(1.-f*1.15,0.,1.)*(.7+.3*sin(f*60.+position.x*40.));
          gl_PointSize=380./max(1.,-mv.z)*(1.-f*.5);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vA;
        void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*2.6,smoothstep(.5,.05,r)*max(vA,0.)); }`,
    });
    return { geo: g, mat: m };
  }, []);
  const was = useRef(false);
  useFrame(() => {
    if (finale && !was.current) mat.uniforms.uFrom.value = world.time;
    was.current = finale;
    if (ref.current) ref.current.visible = finale && !world.calm;
    if (finale && !world.calm && getView().ready && Math.random() < 0.012) sfx.splash();
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} visible={false} />;
}

export function Secrets() {
  return (
    <>
      <Boats />
      <Fireworks />
    </>
  );
}
