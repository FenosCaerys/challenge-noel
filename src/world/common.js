import * as THREE from 'three';
import { NICHES, radiusAt } from './math.js';

// La déformée du sapin au banc d'essai : 17 nœuds régulièrement espacés le long du tronc.
export const NOEUDS = 17, PAS_NOEUD = 0.65;

// Uniformes partagés par tous les matériaux de la scène.
export const U = {
  uTime: { value: 0 },
  uGrow: { value: 12 }, // hauteur (en unités du monde) jusqu'où le sapin existe
  uGust: { value: 0 }, // force de la rafale, 0 à 1
  uLights: { value: 1 }, // guirlandes, 0 à 1
  uNight: { value: 0 }, // 0 = tombée du jour, 1 = minuit
  uStar: { value: 1 },
  uBuild: { value: 0 }, // 1 = le chantier : les étages descendent de la grue
  uStage: { value: 5 }, // nombre d'étages posés
  uFog: { value: new THREE.Color() },
  uFogD: { value: 0.014 },
  uMoonDir: { value: new THREE.Vector3(0.05, 0.13, -1).normalize() },
  uMoonCol: { value: new THREE.Color() },
  uPal: { value: 0 }, // couleur des guirlandes : 0 braise, 1 drapeau, 2 arc-en-ciel, 3 givre
  uPalK: { value: 0 },
  uBend: { value: Array.from({ length: NOEUDS }, () => new THREE.Vector4()) }, // décalage, pente, taux de contrainte, affaissement
  uXray: { value: 0 }, // 1 = le feuillage s'efface et montre le tronc
  uSkyCol: { value: new THREE.Color() },
  uGroundCol: { value: new THREE.Color() },
};

let seed = 24122026;
export const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export { TREE, radiusAt, lerp, clamp, smooth, NICHES, FLOORS, LIFT, floorOf, pose } from './math.js';

export const nicheCenter = (n, out = new THREE.Vector3()) => { const r = radiusAt(n.y) + n.r * 0.52; return out.set(Math.sin(n.az) * r, n.y, Math.cos(n.az) * r); };
export function inNiche(p, pad = 0) {
  for (const n of NICHES) {
    const c = nicheCenter(n), sx = Math.sin(n.az), cx = Math.cos(n.az), dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
    const depth = dx * sx + dz * cx, lat = Math.hypot(dx * cx - dz * sx, dy);
    if (depth > -n.r * 1.02 && lat < n.r * 1.04 + pad) return true;
  }
  return false;
}
export const onTree = (y, az, off = 0, out = new THREE.Vector3()) => {
  const r = radiusAt(y) + off;
  return out.set(Math.sin(az) * r, y, Math.cos(az) * r);
};

export const GLSL_NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.55+n3(p*2.03)*.28+n3(p*4.1)*.17;}`;

export const GLSL_FOG = /* glsl */ `
uniform vec3 uFog;uniform float uFogD;
vec3 haze(vec3 c,float d){float f=1.-exp(-pow(d*uFogD,1.35));return mix(c,uFog,clamp(f,0.,1.));}`;

// La couleur d'une ampoule, et de la lueur qu'elle pose sur les aiguilles, selon l'ambiance choisie.
export const GLSL_PAL = /* glsl */ `
uniform float uPal,uPalK;
vec3 ambiance(vec3 c,vec3 p,float tm){if(uPalK<.001)return c;float l=max(c.r,max(c.g,c.b));vec3 k;
 if(uPal<1.5)k=p.y>6.4?vec3(.05,1.,.30):p.y>3.7?vec3(1.,.72,.06):vec3(1.,.07,.05);
 else if(uPal<2.5)k=clamp(abs(mod(p.y*.62+atan(p.x,p.z)*.955-tm*.55+vec3(0.,4.,2.),6.)-3.)-1.,0.02,1.);
 else k=mix(vec3(.32,.62,1.),vec3(.95,.97,1.),step(.5,fract(p.x*7.3+p.y*3.1)));
 return mix(c,k*l,uPalK);}
`;

// Même calcul que pose() dans math.js, côté carte graphique.
export const GLSL_POSE = /* glsl */ `
uniform float uStage,uBuild;
vec4 pose(float y,float tm){float s=y<2.75?0.:y<5.?1.:y<6.9?2.:y<8.6?3.:4.;float t=clamp(uStage-s,0.,1.);
 float d=clamp((t-.14)/.76,0.,1.),e=1.-d*d*(3.-2.*d);return vec4(sin(tm*1.2)*.1*e,e*3.4,0.,smoothstep(0.,.07,t));}
`;

// Plie un point du sapin : ligne moyenne en cubiques d'Hermite, sections qui restent droites.
export const GLSL_PLIE = /* glsl */ `
uniform vec4 uBend[${NOEUDS}];
vec3 plie(vec3 p){float h=${PAS_NOEUD.toFixed(3)},s=clamp(p.y/h,0.,${(NOEUDS - 1).toFixed(1)});int i=int(min(floor(s),${(NOEUDS - 2).toFixed(1)}));float t=s-float(i),q=t*t,c=q*t;
 vec4 a=uBend[i],b=uBend[i+1];float u=(1.-3.*q+2.*c)*a.x+h*(t-2.*q+c)*a.y+(3.*q-2.*c)*b.x+h*(c-q)*b.y,r=atan(mix(a.y,b.y,t)),m=max(0.,p.y-${((NOEUDS - 1) * PAS_NOEUD).toFixed(3)});
 return vec3(u+sin(r)*m+p.x*cos(r),p.y-mix(a.w,b.w,t)-p.x*sin(r)-m*(1.-cos(r)),p.z);}
float taux(float y){float s=clamp(y/${PAS_NOEUD.toFixed(3)},0.,${(NOEUDS - 1).toFixed(1)});int i=int(min(floor(s),${(NOEUDS - 2).toFixed(1)}));return mix(uBend[i].z,uBend[i+1].z,s-float(i));}
`;

// Fait apparaître un objet accroché au sapin quand la pousse atteint sa hauteur.
export function growPatch(mat, { instanced = false, y = 0, extra = '' } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrow = U.uGrow;
    s.uniforms.uTime = U.uTime;
    s.uniforms.uPal = U.uPal; s.uniforms.uPalK = U.uPalK; s.uniforms.uStage = U.uStage; s.uniforms.uBuild = U.uBuild; s.uniforms.uBend = U.uBend; s.uniforms.uXray = U.uXray;
    s.vertexShader = 'uniform float uGrow,uTime,uXray;\nvec3 poseOff;\n' + GLSL_POSE + GLSL_PAL + GLSL_PLIE + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float gy=${instanced ? '(instanceMatrix*vec4(0.,0.,0.,1.)).y' : y.toFixed(3)};
      float gk=clamp((uGrow-gy)/.7,0.,1.);
      float gm=gk-1.;gk=gk<=0.?0.:1.+2.2*gm*gm*gm+1.2*gm*gm;
      vec4 ps=pose(gy,uTime);poseOff=ps.xyz*uBuild;gk=mix(gk,ps.w,uBuild)*(1.-uXray);
      transformed*=gk;${extra}`).replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      mvPosition=instanceMatrix*mvPosition;
      #endif
      mvPosition.xyz=plie(mvPosition.xyz+poseOff);mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
  };
  mat.customProgramCacheKey = () => `grow${instanced}${y}${extra}`;
  return mat;
}

export function mergeGeos(list) {
  // fusion minimale : position, normale, uv, couleur
  let nv = 0, ni = 0;
  list = list.map((g) => (g.index ? g : g.clone().setIndex([...Array(g.attributes.position.count).keys()])));
  list.forEach((g) => { nv += g.attributes.position.count; ni += g.index.count; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), C = new Float32Array(nv * 3).fill(1), I = new Uint32Array(ni);
  let v = 0, k = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array.subarray(0, c * 3), v * 3);
    N.set(g.attributes.normal.array.subarray(0, c * 3), v * 3);
    if (g.attributes.uv) T.set(g.attributes.uv.array.subarray(0, c * 2), v * 2);
    if (g.attributes.color) C.set(g.attributes.color.array.subarray(0, c * 3), v * 3);
    for (let i = 0; i < g.index.count; i++) I[k++] = g.index.getX(i) + v;
    v += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  return out;
}
export const tint = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
