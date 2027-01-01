import * as THREE from "three";
import { getSaved, getView, SKIES, world } from "./state";

/** One set of uniforms shared by sky, sea, fog and lamps, so they can never disagree. */
export const air = {
  uTime: { value: 0 },
  uZenith: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() },
  uDeep: { value: new THREE.Color() },
  uSun: { value: new THREE.Color() },
  uSunDir: { value: new THREE.Vector3(0, 0.1, -1) },
  uNight: { value: 0 },
  uRipples: { value: world.ripples },
};

type Key = { at: number; zenith: string; mid: string; horizon: string; deep: string; sun: string; y: number; x: number; night: number; fill: number };
// sunset, afterglow, lavender, blue hour, deep night, first light, sunrise
const KEYS: Key[] = [
  { at: 0, zenith: "#1f3f94", mid: "#e0566f", horizon: "#ff9a55", deep: "#2c1f4e", sun: "#ffc27a", y: 0.075, x: 0.14, night: 0, fill: 1 },
  { at: 0.16, zenith: "#25336e", mid: "#b0577f", horizon: "#ff9d72", deep: "#2a2148", sun: "#ff9e62", y: 0.03, x: 0.15, night: 0.1, fill: 0.95 },
  // the hour that matches the portfolio page
  { at: 0.3, zenith: "#2c2f80", mid: "#8b6bc9", horizon: "#eeb0d6", deep: "#231f58", sun: "#ffdcec", y: 0.085, x: 0.14, night: 0.3, fill: 1 },
  { at: 0.42, zenith: "#101c49", mid: "#3d3f86", horizon: "#9a6fa8", deep: "#121736", sun: "#e8b8e8", y: 0.2, x: -0.1, night: 0.7, fill: 0.72 },
  { at: 0.58, zenith: "#040a20", mid: "#0c2148", horizon: "#25567a", deep: "#04101f", sun: "#cfe2ff", y: 0.34, x: -0.35, night: 1, fill: 0.62 },
  { at: 0.8, zenith: "#060e2b", mid: "#173262", horizon: "#4f6f9e", deep: "#071428", sun: "#dfe8ff", y: 0.26, x: -0.45, night: 0.92, fill: 0.7 },
  { at: 0.9, zenith: "#152a66", mid: "#6a5fa0", horizon: "#f08f86", deep: "#1a1c48", sun: "#ffb48a", y: -0.06, x: 0.2, night: 0.35, fill: 0.8 },
  { at: 1, zenith: "#2b66c4", mid: "#ee9aa0", horizon: "#ffc57a", deep: "#24406e", sun: "#ffdf9c", y: 0.07, x: 0.16, night: 0, fill: 1.05 },
];
const C = KEYS.map((k) => ({
  zenith: new THREE.Color(k.zenith),
  mid: new THREE.Color(k.mid),
  horizon: new THREE.Color(k.horizon),
  deep: new THREE.Color(k.deep),
  sun: new THREE.Color(k.sun),
  dir: new THREE.Vector3(k.x, k.y, -1).normalize(),
}));

export const daylight = { p: 0.3, fill: 1 };

export function updateAir(dt: number) {
  const want = (getView().finale ? SKIES.night : SKIES[getSaved().sky]);
  // changing the sky passes through every hour in between
  daylight.p = world.snap ? want : THREE.MathUtils.damp(daylight.p, want, 1.3, dt);
  const p = daylight.p;
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1].at) i++;
  const t = THREE.MathUtils.smoothstep(p, KEYS[i].at, KEYS[i + 1].at);
  const a = C[i];
  const b = C[i + 1];
  air.uTime.value = world.time;
  air.uZenith.value.lerpColors(a.zenith, b.zenith, t);
  air.uMid.value.lerpColors(a.mid, b.mid, t);
  air.uHorizon.value.lerpColors(a.horizon, b.horizon, t);
  air.uDeep.value.lerpColors(a.deep, b.deep, t);
  air.uSun.value.lerpColors(a.sun, b.sun, t);
  air.uSunDir.value.lerpVectors(a.dir, b.dir, t).normalize();
  air.uNight.value = THREE.MathUtils.lerp(KEYS[i].night, KEYS[i + 1].night, t);
  daylight.fill = THREE.MathUtils.lerp(KEYS[i].fill, KEYS[i + 1].fill, t);
}

const NOISE = /* glsl */ `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }
`;

const AIR = /* glsl */ `
uniform float uTime, uNight;
uniform vec3 uZenith, uMid, uHorizon, uDeep, uSun, uSunDir;
`;

export const makeSkyMaterial = () =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: air,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize((modelMatrix * vec4(position, 0.)).xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position.z = gl_Position.w * .999999; // far plane, so it only fills pixels nothing else covers
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${AIR}${NOISE}
      float star(vec2 uv, float density){
        vec2 c=floor(uv), f=fract(uv)-.5; float h=hash(c);
        vec2 o=(vec2(hash(c+3.1),hash(c+7.7))-.5)*.7;
        float tw=.65+.35*sin(uTime*(1.+h*3.)+h*40.);
        return step(1.-density,h)*smoothstep(.09,0.,length(f-o))*tw;
      }
      void main(){
        vec3 d=normalize(vDir);
        float y=max(d.y,0.);
        vec3 col=mix(uHorizon,uMid,smoothstep(0.,.2,y));
        col=mix(col,uZenith,smoothstep(.12,.62,y));
        float s=max(dot(d,uSunDir),0.);

        // warm bloom of light around the sun, pooled along the horizon
        col+=uSun*(pow(s,6.)*.12+pow(s,42.)*.3)*(1.-uNight*.75);

        // high, wind-combed cloud
        vec2 cp=d.xz/(y+.14);
        float c=fbm(vec2(cp.x*.55+uTime*.006,cp.y*1.5))*1.25-.38;
        c*=smoothstep(.02,.16,y)*(1.-smoothstep(.6,.95,y));
        c=clamp(c*(1.15-uNight*.8),0.,1.);
        vec3 lit=mix(uMid*1.12,uSun*1.15,pow(s,3.)*.85+.15);
        col=mix(col,lit,c*.72);

        if(uNight>.02){
          vec2 uv=vec2(atan(d.x,-d.z)*14.,d.y*26.);
          float st=star(uv*1.6,.07)+star(uv*3.1+9.,.05)*.6;
          float band=smoothstep(.34,0.,abs(d.y-.52-d.x*.42))*fbm(uv*.33);
          st+=star(uv*5.2,.16)*band*1.3;
          col+=(st*1.5+band*vec3(.1,.13,.22))*uNight*smoothstep(.02,.22,y);

          // aurora: two drifting curtains
          float a=0.;
          for(int k=0;k<2;k++){
            float fk=float(k);
            float az=atan(d.x,-d.z)*1.7+fk*.8;
            float ridge=.2+fk*.1+.07*sin(az*2.1+uTime*.07+fk*2.)+.05*noise(vec2(az*3.,uTime*.06));
            float rays=.45+.55*noise(vec2(az*26.+fk*9.,uTime*.22));
            float h=y-ridge;
            a+=smoothstep(0.,.025,h)*exp(-h*(6.5+fk*3.))*rays*(.75-.25*fk);
          }
          a*=smoothstep(1.9,.5,abs(atan(d.x,-d.z)));
          col+=mix(vec3(.08,.85,.55),vec3(.45,.3,.95),smoothstep(.22,.55,y))*a*.55*smoothstep(.55,1.,uNight);
        }

        // the disc itself: sun by day, moon by night
        float disc=smoothstep(mix(.99935,.9996,uNight),mix(.9996,.99972,uNight),dot(d,uSunDir));
        col+=uSun*disc*mix(5.,1.9,uNight);
        col+=uSun*pow(s,900.)*.9;

        col+=(hash(gl_FragCoord.xy+fract(uTime))-.5)/255.; // dither out the banding
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

/** Shader for three's Reflector: a mirror with breath, ripples and a sun path. */
export const SEA_SHADER = {
  name: "MirrorSea",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vW;
    void main(){
      vUv=textureMatrix*vec4(position,1.);
      vW=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform vec4 uRipples[20];
    varying vec4 vUv;
    varying vec3 vW;
    ${AIR}${NOISE}
    float swell(vec2 p){
      return noise(p*.22+uTime*vec2(.05,.11))*.9+noise(p*vec2(.7,1.5)-uTime*vec2(.16,.1))*.22+noise(p*3.1+uTime*.3)*.05;
    }
    void main(){
      vec3 toCam=cameraPosition-vW;
      float dist=length(toCam);
      vec3 V=toCam/dist;
      vec2 p=vW.xz;
      float near=1./(1.+dist*.035);

      float e=.12, h=swell(p);
      vec2 g=vec2(swell(p+vec2(e,0.))-h,swell(p+vec2(0.,e))-h)/e*.13;

      vec2 rg=vec2(0.);
      for(int i=0;i<20;i++){
        vec4 r=uRipples[i];
        float t=uTime-r.z;
        if(t<0.||t>5.) continue;
        vec2 d=p-r.xy;
        float l=length(d)+.001, w=l-t*2.4;
        if(abs(w)>1.8) continue;
        float env=exp(-w*w*2.2)*exp(-t*.95)*r.w*smoothstep(0.,.25,t);
        rg+=d/l*cos(w*7.)*env*.42;
      }
      g+=rg;

      vec3 N=normalize(vec3(-g.x,1.,-g.y));
      vec4 uv=vUv;
      vec2 off=vec2(g.x,g.y*1.6)*.16*near;
      off*=min(1.,.045/max(length(off),1e-4));
      uv.xy+=off*uv.w;
      vec3 refl=min(texture2DProj(tDiffuse,uv).rgb,vec3(20.));

      float F=.14+.86*pow(1.-clamp(dot(N,V),0.,1.),1.9);
      vec3 col=mix(uDeep,refl*.97,clamp(F,0.,1.));

      // sun path
      vec3 sd=normalize(vec3(uSunDir.x,max(uSunDir.y,.03),uSunDir.z));
      float gl=pow(max(dot(reflect(-V,N),sd),0.),260.);
      col+=uSun*gl*mix(1.1,.5,uNight);
      // crests of each ripple catch the light
      col+=uSun*pow(clamp(length(rg)*1.6,0.,1.),2.)*.28;

      col=mix(col,uHorizon,smoothstep(150.,520.,dist));
      col+=(hash(gl_FragCoord.xy)-.5)/255.;
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
