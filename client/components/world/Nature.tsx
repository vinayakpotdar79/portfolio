"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { air, daylight, makeSkyMaterial, SEA_SHADER, updateAir } from "./atmosphere";
import { PROJECTS } from "./play/rules";
import { getSaved, STOPS, stopPos, world } from "./state";

/** Sky dome, lights, fog, and an environment map baked from the same sky. */
export function Sky({ low }: { low: boolean }) {
  const { gl, scene } = useThree();
  const b0 = useRef(false);
  const dome = useRef<THREE.Mesh>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const mat = useMemo(() => makeSkyMaterial(), []);
  const bake = useRef({ at: -1, clock: 0, target: null as THREE.WebGLRenderTarget | null });
  const studio = useMemo(() => {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), mat));
    return { scene: s, pmrem: new THREE.PMREMGenerator(gl) };
  }, [gl, mat]);

  useEffect(() => {
    const b = bake.current;
    return () => {
      b.target?.dispose();
      studio.pmrem.dispose();
    };
  }, [studio]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    world.time += dt;
    // a teleport flag lives for exactly one full frame
    if (b0.current) world.snap = false;
    b0.current = world.snap;
    updateAir(dt);
    dome.current?.position.copy(state.camera.position).setY(0);
    const d = air.uSunDir.value;
    const night = air.uNight.value;
    if (sun.current) {
      sun.current.position.set(world.pos.x + d.x * 60, Math.max(d.y, 0.12) * 60, world.pos.z + d.z * 60);
      sun.current.target.position.copy(world.pos);
      sun.current.target.updateMatrixWorld();
      sun.current.color.copy(air.uSun.value);
      sun.current.intensity = THREE.MathUtils.lerp(4.2, 1.6, night);
    }
    if (fill.current) {
      fill.current.position.copy(state.camera.position).add(new THREE.Vector3(-12, 16, 8));
      fill.current.target.position.copy(world.pos);
      fill.current.target.updateMatrixWorld();
      fill.current.color.copy(air.uMid.value).lerp(new THREE.Color("#ffffff"), 0.45);
      fill.current.intensity = 1.5 * daylight.fill;
    }
    if (hemi.current) {
      hemi.current.color.copy(air.uMid.value);
      hemi.current.groundColor.copy(air.uHorizon.value);
      hemi.current.intensity = 0.9 * daylight.fill;
    }
    (scene.fog as THREE.Fog | null)?.color.copy(air.uHorizon.value);

    const b = bake.current;
    b.clock += dt;
    if (b.at < 0 || (b.clock > (low ? 4 : 1.2) && Math.abs(b.at - daylight.p) > 0.035)) {
      const next = studio.pmrem.fromScene(studio.scene, 0, 0.1, 100);
      scene.environment = next.texture;
      b.target?.dispose();
      b.target = next;
      b.at = daylight.p;
      b.clock = 0;
    }
  }, -2);

  return (
    <>
      <fog attach="fog" args={["#ff9a55", 90, 420]} />
      <mesh ref={dome} renderOrder={1000} material={mat} frustumCulled={false}>
        <sphereGeometry args={[700, 48, 32]} />
      </mesh>
      <directionalLight ref={sun} />
      <directionalLight ref={fill} />
      <hemisphereLight ref={hemi} />
    </>
  );
}

export function Sea({ low }: { low: boolean }) {
  const { size } = useThree();
  const res = low ? 512 : 720;
  const aspect = size.width / size.height;
  const sea = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(1400, 1400), {
      textureWidth: Math.round(res * Math.min(1.8, Math.max(0.6, aspect))),
      textureHeight: res,
      clipBias: 0.002,
      multisample: 0,
      shader: SEA_SHADER,
    });
    const u = (r.material as THREE.ShaderMaterial).uniforms;
    Object.assign(u, air); // share, do not clone
    r.rotation.x = -Math.PI / 2;
    return r;
  }, [res, aspect]);
  useEffect(() => () => sea.dispose(), [sea]);
  useFrame((s) => void sea.position.set(s.camera.position.x, 0, s.camera.position.z));
  return <primitive object={sea} />;
}

/** Glowing dust by night, drifting pollen by day. Wraps around the traveller. */
export function Motes({ count }: { count: number }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...air, uCenter: { value: world.pos }, uDpr: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float seed; uniform vec3 uCenter; uniform float uTime, uNight, uDpr; varying float vA;
          void main(){
            vec3 p=position;
            p.x+=sin(uTime*.3+seed*40.)*1.6; p.z+=cos(uTime*.23+seed*31.)*1.6; p.y+=sin(uTime*.5+seed*17.)*.6;
            p.xz=mod(p.xz-uCenter.xz+30.,60.)-30.+uCenter.xz;
            vec4 mv=viewMatrix*vec4(p,1.);
            float d=-mv.z;
            vA=(.35+.65*sin(uTime*(1.+seed*2.)+seed*60.))*smoothstep(34.,16.,d)*smoothstep(1.,4.,d)*mix(.35,1.,uNight);
            gl_PointSize=uDpr*mix(22.,60.,uNight)*(.5+seed)/d;
            gl_Position=projectionMatrix*mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uSun; uniform float uNight; varying float vA;
          void main(){
            float r=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,r); a*=a;
            gl_FragColor=vec4(mix(uSun,vec3(.55,1.3,1.1),uNight)*1.6,a*max(vA,0.));
          }`,
      }),
    [],
  );
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = (k: number) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1;
      p.set([r(1) * 30, 0.4 + Math.abs(r(2)) * 7, r(3) * 30], i * 3);
      s[i] = Math.abs(r(4));
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(s, 1));
    return g;
  }, [count]);
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/** A flock circling ahead of the traveller. Wings flap in the vertex shader. */
export function Birds() {
  const N = 22;
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.35, 1.3, 0, 0.1, 0, 0, 0.3, 0, 0, -0.35, 0, 0, 0.3, -1.3, 0, 0.1], 3));
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: air,
        vertexShader: /* glsl */ `
          uniform float uTime; varying float vD;
          void main(){
            vec3 p=position; float id=float(gl_InstanceID);
            p.y+=abs(p.x)*sin(uTime*(6.+mod(id,5.)*.5)+id*1.7)*.55;
            vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.); vD=-mv.z;
            gl_Position=projectionMatrix*mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uZenith,uHorizon; uniform float uNight; varying float vD;
          void main(){ gl_FragColor=vec4(mix(uZenith*.35,uHorizon,smoothstep(40.,240.,vD)),1.-uNight);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }`,
      }),
    [],
  );
  const m = useMemo(() => new THREE.Object3D(), []);
  const c = useRef(new THREE.Vector3(0, 0, -40));
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = air.uNight.value < 0.95;
    if (!mesh.visible) return;
    c.current.x = THREE.MathUtils.damp(c.current.x, world.pos.x, 0.4, dt);
    c.current.z = THREE.MathUtils.damp(c.current.z, world.pos.z * 0.5 - 30, 0.4, dt);
    for (let i = 0; i < N; i++) {
      const t = world.time * 0.16 + i * 0.085 + (i % 3) * 0.1;
      const r = 30 + (i % 5) * 2.6;
      m.position.set(c.current.x + Math.cos(t) * r, 19 + Math.sin(t * 2.3 + i) * 1.6 + (i % 4) * 1.3, c.current.z + Math.sin(t) * r * 0.55);
      m.rotation.set(0, -t + Math.PI, 0.25);
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} />;
}

/** A thread of light standing on the water at the nearest project left to play. */
export function Beacon() {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color() }, uA: { value: 0 }, uTime: air.uTime },
        vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec2 vU; uniform vec3 uColor; uniform float uA,uTime;
          void main(){ float x=abs(vU.x-.5)*2.; float a=exp(-x*x*90.)+exp(-x*x*5.)*.16;
          gl_FragColor=vec4(uColor*1.05,a*(1.-vU.y)*(1.-vU.y)*.6*uA*(.85+.15*sin(uTime*2.))); }`,
      }),
    [],
  );
  const spots = useMemo(() => STOPS.map((_, i) => stopPos(i)), []);
  const tint = useMemo(() => STOPS.map((s) => new THREE.Color(s.tint)), []);
  useFrame((s, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    // the closest project nobody has played yet
    const done = getSaved().done;
    let i = -1;
    let best = 1e9;
    spots.forEach((p, k) => {
      if (!PROJECTS.includes(STOPS[k].id) || done.includes(STOPS[k].id)) return;
      const d = Math.hypot(p.x - world.pos.x, p.z - world.pos.z) + (mesh.userData.i === k ? -6 : 0);
      if (d < best) {
        best = d;
        i = k;
      }
    });
    const on = i >= 0 && world.started && best > 20;
    if (on && mesh.userData.i !== i && mat.uniforms.uA.value < 0.03) {
      mesh.userData.i = i;
      mesh.position.copy(spots[i]);
      mat.uniforms.uColor.value.copy(tint[i]);
    }
    mat.uniforms.uA.value = THREE.MathUtils.damp(mat.uniforms.uA.value, on && mesh.userData.i === i ? 1 : 0, 4, dt);
    mesh.rotation.y = Math.atan2(s.camera.position.x - mesh.position.x, s.camera.position.z - mesh.position.z);
  });
  return (
    <mesh ref={ref} material={mat} frustumCulled={false}>
      <planeGeometry args={[5, 90]} onUpdate={(g) => { if (!g.userData.up) { g.userData.up = true; g.translate(0, 45, 0); } }} />
    </mesh>
  );
}
