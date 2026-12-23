// Le feu d'artifice de minuit : tout le mouvement est calculé par la carte graphique, chaque fusée n'est
// qu'un point de départ, une couleur et une taille.
import * as THREE from 'three';
import { U } from './common.js';

const MAX = 9, RISE = 1.05, LIFE = 3.4;
const COLORS = ['#ffb648', '#2fd07f', '#ffd84a', '#ff4a36', '#fff0cf', '#5fb4ff'];

export function createFireworks({ quality, onBurst }) {
  const per = { high: 260, mid: 170, low: 110 }[quality] || 110, n = MAX * per;
  const dir = new Float32Array(n * 3), rnd = new Float32Array(n * 3), idx = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (((i % per) + 0.5) / per), r = Math.sqrt(1 - y * y), a = (i % per) * 2.39996;
    dir.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); rnd.set([Math.random(), Math.random(), Math.random()], i * 3); idx[i] = Math.floor(i / per);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(dir, 3)); geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 3)); geo.setAttribute('aB', new THREE.BufferAttribute(idx, 1));
  const at = Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 0, -99)), a = Array.from({ length: MAX }, () => new THREE.Vector4(1, 1, 1, 4)), b = Array.from({ length: MAX }, () => new THREE.Vector3(1, 1, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uPx: { value: 1 }, uAt: { value: at }, uA: { value: a }, uB: { value: b } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec3 aR;attribute float aB;uniform float uTime,uPx;uniform vec4 uAt[${MAX}];uniform vec4 uA[${MAX}];uniform vec3 uB[${MAX}];varying vec4 vC;
      void main(){int i=int(aB+.5);vec4 o=uAt[i],k=uA[i];float t=uTime-o.w;vec3 p=o.xyz;vC=vec4(0.);float s=0.;
      if(t>0.&&t<${RISE}&&aR.x<.16){ // la fusée monte, avec sa traîne
        float u=clamp((t-aR.y*.22)/${RISE},0.,1.);p.y-=9.*(1.-u)*(1.-u);p.x+=sin(u*9.+o.w)*.12*(1.-u);vC=vec4(1.,.72,.34,(1.-aR.y)*.9*step(.001,u));s=.13;}
      else if(t>=${RISE}&&t<${RISE + LIFE}){float e=t-${RISE},l=${LIFE}*(.55+.45*aR.y);
        p+=position*k.w*(1.-exp(-2.3*e))*(.8+.2*aR.x);p.y-=.34*e*e;
        float f=1.-smoothstep(l*.35,l,e);f*=mix(1.,.45+.55*sin(uTime*22.+aR.z*60.),smoothstep(.7,1.6,e));
        vec3 c=aR.z<.3?uB[i]:k.rgb;vC=vec4(mix(vec3(1.5),c,smoothstep(0.,.3,e)),f);s=.2;f*=mix(.12,1.,smoothstep(0.,.22,e));}
      vec4 m=viewMatrix*vec4(p,1.);gl_Position=vC.a<=.002?vec4(2.,2.,2.,1.):projectionMatrix*m;gl_PointSize=max(1.5,uPx*s/-m.z);}`,
    fragmentShader: `varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC.rgb*vC.a*(exp(-d*d*9.)*1.3+exp(-d*d*2.5)*.35)*smoothstep(1.,.7,d),1.);
      #include <colorspace_fragment>
      }` });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; points.visible = false;
  let next = 0, last = -99, wait = 0, since = 0, pending = [];
  const c = new THREE.Color();
  const launch = (pos, time, size) => {
    const i = next++ % MAX, pick = (Math.random() * COLORS.length) | 0; at[i].set(pos.x, pos.y, pos.z, time); c.set(COLORS[pick]); a[i].set(c.r, c.g, c.b, size); c.set(COLORS[(pick + 1 + ((Math.random() * 4) | 0)) % COLORS.length]); b[i].set(c.r, c.g, c.b);
    last = time; pending.push(time + RISE);
  };
  return {
    points, launch,
    // on : c'est minuit. aim(x, y) rend un point du ciel derrière le sapin.
    update(time, dt, on, lively, px, aim) {
      mat.uniforms.uPx.value = px; points.visible = time - last < RISE + LIFE;
      pending = pending.filter((t) => { if (time < t) return true; onBurst?.(); return false; });
      if (!on) { since = 0; wait = 0.5; return; }
      since += dt; wait -= dt; if (wait > 0) return;
      const full = since < 10; wait = full ? 0.35 + Math.random() * 0.75 : lively ? 1 + Math.random() * 1.3 : 2.6 + Math.random() * 2.4;
      launch(aim((Math.random() * 2 - 1) * 0.9, 0.3 + Math.random() * 0.55), time, 3.2 + Math.random() * 3.2);
    },
  };
}
