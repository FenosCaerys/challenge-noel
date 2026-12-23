// Cotonou, après minuit : une rue de quartier sans fin, où le Père Noël va de porte en porte.
// La rue se répète toutes les cinq maisons ; elle est posée loin de la plage, la brume cache le reste.
import * as THREE from 'three';
import * as T from './textures.js';
import { clamp, lerp, mergeGeos, tint } from './common.js';

export const RUE = 400;
const PAS = 7.2, N = 5, TOUR = PAS * N, S = 0.222;
const V = (...a) => new THREE.Vector3(...a);
const box = (w, h, d, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);

function piece(b64) { // voir tools/pere-noel.mjs pour le format
  const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), d = new DataView(u.buffer), nv = d.getUint32(0, true), ni = d.getUint32(4, true);
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), c = new Float32Array(nv * 3), ix = new Uint16Array(ni);
  for (let i = 0; i < nv * 3; i++) { p[i] = d.getInt16(8 + i * 2, true) / 3000; n[i] = d.getInt8(8 + nv * 6 + i) / 127; c[i] = lin[u[8 + nv * 9 + i]]; }
  for (let i = 0; i < ni; i++) ix[i] = d.getUint16(8 + nv * 12 + i * 2, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}

export function createSantaMan(data) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.6 }), geo = Object.fromEntries(Object.entries(data).filter(([k]) => !/danseur|tambour/.test(k)).map(([k, v]) => [k, piece(v)]));
  const group = new THREE.Group(), corps = new THREE.Group(), tete = new THREE.Group(); group.scale.setScalar(S);
  const pivot = (parent, g, y, x = 0, z = 0) => { const o = new THREE.Group(), m = new THREE.Mesh(g, mat); o.position.set(x, y, z); m.position.set(-x, -y, -z); o.add(m); parent.add(o); return o; };
  corps.add(new THREE.Mesh(geo.corps, mat)); group.add(corps);
  tete.position.set(0, 7.7, 0); const tm = new THREE.Mesh(geo.tete, mat); tm.position.set(0, -7.7, 0); tete.add(tm); corps.add(tete);
  const bras = pivot(corps, geo.bras, 7.15, 0.95);
  const jambe = (cote) => { const miroir = new THREE.Group(); miroir.scale.x = cote; group.add(miroir); const hanche = pivot(miroir, geo.cuisse, 4.45), genou = pivot(hanche, geo.botte, 2.45); genou.position.y = 2.45 - 4.45; return { hanche, genou, miroir }; };
  const g = jambe(1), d = jambe(-1); let phase = 0, amp = 0, main = 0;
  return {
    group, tete,
    // v : vitesse ; donne : 0 à 1, le bras qui dépose le cadeau ; salue : 0 à 1, le bras levé
    pose(time, dt, v, donne = 0, salue = 0, regard = 0) {
      phase += (v * Math.PI * dt) / 0.8; amp += ((v > 0.05 ? 1 : 0) - amp) * Math.min(1, dt * 7); main += (donne - main) * Math.min(1, dt * 5);
      const pas = (l, f) => { l.hanche.rotation.x = -Math.sin(f) * 0.4 * amp - 0.03; l.genou.rotation.x = 0.05 + (0.1 + 0.78 * Math.max(0, Math.cos(f))) * amp; };
      pas(g, phase); pas(d, phase + Math.PI);
      const creux = -0.3 * Math.abs(Math.sin(phase)) * amp; corps.position.y = creux + 0.025 * Math.sin(time * 1.7); g.miroir.position.y = d.miroir.position.y = creux;
      corps.rotation.set(0.05 * amp + main * 0.32, 0.07 * Math.sin(phase) * amp, 0.035 * Math.cos(phase) * amp);
      bras.rotation.set(Math.sin(phase) * 0.42 * amp * (1 - salue) - main * 1.05 - salue * 2.55, 0, salue * (0.42 + 0.2 * Math.sin(time * 6)));
      tete.rotation.set(0.03 * Math.sin(time * 1.1) + main * 0.15, regard + 0.05 * Math.sin(time * 0.6), 0.02 * Math.sin(time * 0.9));
    },
  };
}

function tole(w, d, c) { // tôle ondulée
  const n = Math.round(w * 9), g = new THREE.PlaneGeometry(w, d, n * 2, 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.035 * Math.sin(p.getX(i) * 28)); g.computeVertexNormals(); return tint(g, c);
}
function affiche(txt, fond, encre, w = 512, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = fond; g.fillRect(0, 0, w, h); g.strokeStyle = encre; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = encre; g.textAlign = 'center'; g.textBaseline = 'middle';
  txt.forEach((t, i) => { g.font = `800 ${txt.length > 1 ? (i ? 40 : 62) : 84}px "Big Shoulders Stencil Variable", sans-serif`; g.fillText(t, w / 2, txt.length > 1 ? 46 + i * 50 : h / 2 + 5); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
}
function cocotier(h, lean) {
  const pts = [V(0, 0, 0), V(lean * 0.25, h * 0.4, 0), V(lean, h, 0)], parts = [tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.13, 7), '#5a4331')], P = [];
  for (let k = 0; k < 13; k++) { const a = k * 2.4, el = 0.75 - (k % 4) * 0.42, L = 2.5, u = [Math.cos(a), Math.sin(a)]; let A = V(lean, h, 0);
    for (let i = 1; i <= 12; i++) { const t = i / 12, B = V(lean + u[0] * L * t, h + Math.sin(el) * L * t - 1.5 * t * t, u[1] * L * t), len = 0.75 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) + 0.12;
      for (const s of [-1, 1]) { const E = B.clone().add(V(-u[1] * s * len + u[0] * 0.28, -0.42 * len, u[0] * s * len + u[1] * 0.28)); P.push(...A.toArray(), ...B.toArray(), ...E.toArray()); } A = B; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); parts.push(tint(g, '#2f5a2c')); return mergeGeos(parts);
}

const STYLES = [
  { mur: '#b98548', bas: '#8a4f2a', volet: '#1f5d8c', porte: '#5a2f18', toit: '#8c5a3c', etage: 0 },
  { mur: '#cf8f7e', bas: '#8e4c44', volet: '#f0e2c4', porte: '#1c5a43', toit: null, etage: 1 },
  { mur: '#3f8f74', bas: '#24594a', volet: '#f4c430', porte: '#a5301c', toit: '#77808a', etage: 0, boutique: true },
  { mur: '#d8c39a', bas: '#a5402a', volet: '#1c7a4f', porte: '#3b2314', toit: '#9a4a30', etage: 0, veranda: true },
  { mur: '#7fa9b8', bas: '#3c6274', volet: '#fbf0d8', porte: '#6e2417', toit: null, etage: 1 },
];
function maison(st, i, solid, lueur) {
  const g = new THREE.Group(), W = 5.7, D = 4.6, H = 3.05, f = [], glow = [], top = H * (st.etage + 1);
  f.push(box(W, top, D, 0, top / 2, -D / 2, st.mur), box(W + 0.06, 0.55, 0.06, 0, 0.27, 0.02, st.bas), box(1.7, 0.16, 0.85, 0, 0.08, 0.42, '#a08a74'));
  f.push(box(1.24, 2.34, 0.09, 0, 1.25, 0.03, '#e6d8bd')); // le cadre de la porte
  const fen = (x, y, w = 1, h = 1.05) => { f.push(box(w + 0.2, h + 0.2, 0.08, x, y, 0.03, '#e6d8bd')); glow.push(new THREE.PlaneGeometry(w, h).translate(x, y, 0.08)); for (let k = 1; k < 4; k++) f.push(box(0.035, h, 0.04, x - w / 2 + (w * k) / 4, y, 0.11, '#2a2422')); f.push(box(w, 0.035, 0.04, x, y, 0.11, '#2a2422')); for (const s of [-1, 1]) f.push(box(0.44, h + 0.1, 0.05, x + s * (w / 2 + 0.36), y, 0.1, st.volet)); };
  if (st.boutique) { f.push(box(1.7, 1.35, 0.1, 1.85, 1.6, 0.03, '#2a2422')); glow.push(new THREE.PlaneGeometry(1.5, 1.15).translate(1.85, 1.65, 0.09)); f.push(box(1.8, 0.1, 0.5, 1.85, 0.95, 0.25, '#8a5a34'));
    for (let k = 0; k < 7; k++) f.push(tint(new THREE.BoxGeometry(0.28, 0.03, 1.05).rotateX(0.42).translate(1.01 + k * 0.28, 2.42, 0.5), k % 2 ? '#f3e8cf' : '#c8321f'));
    for (let k = 0; k < 9; k++) f.push(tint(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 8).translate(1.25 + k * 0.15, 1.13, 0.3), ['#d8a23a', '#2f7a4a', '#b3382a'][k % 3]));
    const e = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.6), affiche(['CHEZ TANTIE'], '#f4c430', '#3a1410', 512, 118)); e.position.set(-1.6, 2.62, 0.06); g.add(e); fen(-1.75, 1.5, 0.85, 0.95);
  } else { fen(-1.85, 1.62); fen(1.85, 1.62); }
  for (let k = 0; k < 6; k++) for (let r = 0; r < 2; r++) f.push(box(0.17, 0.17, 0.05, -0.55 + k * 0.22, 2.62 + r * 0.22 - (st.toit ? 0.03 : 0), 0.02, '#1f1512')); // claustras
  if (st.etage) { for (const x of [-1.85, 0, 1.85]) fen(x, H + 1.45, 0.9, 1.2); f.push(box(W + 0.2, 0.16, 1.15, 0, H + 0.02, 0.5, '#d9cdb6'), box(W + 0.2, 0.06, 0.06, 0, H + 0.95, 1.03, '#e6d8bd')); for (let k = 0; k < 22; k++) f.push(box(0.05, 0.85, 0.05, -W / 2 + (k * W) / 21, H + 0.5, 1.03, '#e6d8bd'));
    f.push(box(W + 0.24, 0.3, D + 0.2, 0, top + 0.1, -D / 2, '#cabda5')); for (const x of [-2.5, 0, 2.5]) { f.push(box(0.3, 0.55, 0.3, x, top + 0.45, -0.5, '#8f887c')); for (const s of [-0.08, 0.08]) f.push(box(0.025, 0.7, 0.025, x + s, top + 1, -0.5 + s, '#4a2f22')); } }
  if (st.toit) { f.push(tole(W + 0.9, D + 1.5, st.toit).rotateX(0.13).translate(0, H + 0.3, -D / 2 + 0.35)); f.push(box(W, 0.55, 0.1, 0, H + 0.1, -0.05, st.mur), box(W + 0.9, 0.13, 0.06, 0, H + 0.24, 1.02, '#5a3a26')); }
  if (st.veranda) { for (const x of [-2.7, -0.95, 0.95, 2.7]) f.push(tint(new THREE.CylinderGeometry(0.08, 0.1, 2.72, 10).translate(x, 1.36, 1.0), '#efe2c8')); f.push(box(W + 0.1, 0.12, 0.12, 0, 2.74, 1.0, '#efe2c8')); }
  g.add(new THREE.Mesh(mergeGeos(f), solid), new THREE.Mesh(mergeGeos(glow), lueur));
  const pivot = new THREE.Group(), dedans = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 2.12).translate(0, 1.22, 0.081), new THREE.MeshBasicMaterial({ color: '#ffb45e' })); pivot.position.set(-0.51, 0, 0.1);
  pivot.add(new THREE.Mesh(mergeGeos([box(1.02, 2.12, 0.05, 0.51, 1.22, 0, st.porte), box(0.78, 0.8, 0.02, 0.51, 1.75, 0.03, st.bas), box(0.78, 0.7, 0.02, 0.51, 0.75, 0.03, st.bas), box(0.05, 0.16, 0.06, 0.92, 1.2, 0.04, '#d8a23a')]), solid)); g.add(dedans, pivot);
  const cadeau = new THREE.Mesh(mergeGeos([box(0.42, 0.34, 0.36, 0, 0.17, 0, ['#c8321f', '#1c7a4f', '#1f5d8c'][i % 3]), box(0.08, 0.35, 0.37, 0, 0.175, 0, '#f0bf55'), box(0.43, 0.35, 0.07, 0, 0.175, 0, '#f0bf55'), tint(new THREE.TorusGeometry(0.075, 0.025, 6, 12).translate(-0.07, 0.41, 0), '#f0bf55'), tint(new THREE.TorusGeometry(0.075, 0.025, 6, 12).translate(0.07, 0.41, 0), '#f0bf55')]), solid); cadeau.position.set(0.5, 0.16, 0.55); cadeau.visible = false; g.add(cadeau);
  return { g, pivot, cadeau, dedans, ouvert: 0, x: i * PAS };
}

export function createCotonou(q, data, glowMap, { reduced = false } = {}) {
  const group = new THREE.Group(); group.position.set(RUE, 0, 0);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), vie = [], lueur = new THREE.MeshBasicMaterial({ color: '#d9792a', side: THREE.DoubleSide });
  // murs patinés : enduit inégal, coulures sous le toit, latérite qui remonte du sol
  solid.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vLoc;\nvoid main() {\nvLoc=position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vLoc;
      float hh(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x);}
      float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
      {vec2 w=vec2(vLoc.x+vLoc.z*.7,vLoc.y);float a=nn(w*2.3)*.5+nn(w*7.)*.3+nn(w*31.)*.2;float coul=smoothstep(.55,.9,nn(vec2(w.x*9.,w.y*.7)))*smoothstep(.8,3.,w.y);
      diffuseColor.rgb*=.74+.42*a;diffuseColor.rgb*=1.-.34*coul;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.085,.035),(1.-smoothstep(.05,1.05,w.y+(a-.5)*.9))*.6);}`);
  };
  // le sol de latérite, qui se répète comme les maisons
  const c = document.createElement('canvas'); c.width = c.height = 256; const g2 = c.getContext('2d'); g2.fillStyle = '#8a5030'; g2.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g2.fillStyle = ['rgba(60,28,14,.22)', 'rgba(196,122,72,.2)', 'rgba(230,170,110,.13)'][i % 3]; const r = Math.random() * 3 + 0.6; g2.fillRect(Math.random() * 256, Math.random() * 256, r * 2, r); }
  const sol = new THREE.CanvasTexture(c); sol.colorSpace = THREE.SRGBColorSpace; sol.wrapS = sol.wrapT = THREE.RepeatWrapping; sol.repeat.set(200 / 3.6, 14); sol.anisotropy = 4;
  const terre = new THREE.Mesh(new THREE.PlaneGeometry(200, 50).rotateX(-Math.PI / 2).translate(0, 0, 5), new THREE.MeshStandardMaterial({ map: sol, roughness: 1 })); group.add(terre);
  const rue = STYLES.map((st, i) => { const m = maison(st, i, solid, lueur); group.add(m.g); return m; });
  // ce qui se répète une fois par tour : palmiers, poteaux, câbles, panneau, immeubles au loin
  const deco = [], garde = (o, x) => { group.add(o); deco.push({ o, x }); };
  const palmes = [cocotier(6.6, 0.9), cocotier(7.6, -0.8)];
  for (let i = 0; i < N; i++) {
    const a = new THREE.Mesh(palmes[i % 2], solid); a.position.set(0, 0, i % 2 ? -5.4 : -1.4); a.rotation.y = i; garde(a, (i + 0.5) * PAS);
    const fils = [], lum = [], C = ['#ff5a3c', '#ffd24a', '#2fd07f', '#5fb4ff'];
    fils.push(box(0.16, 6, 0.16, 0, 3, 1.35, '#8d8478'), box(0.9, 0.09, 0.09, 0, 5.7, 1.35, '#5a4a3c'));
    for (const [y, dx] of [[5.75, -0.38], [5.75, 0.38]]) fils.push(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => V((k / 8) * PAS, y - 0.42 * Math.sin((k / 8) * Math.PI), 1.35 + dx * 0.3))), 16, 0.014, 4), '#14100f'));
    for (let k = 1; k < 20; k++) { const t = k / 20; lum.push(tint(new THREE.SphereGeometry(0.06, 8, 6).translate(t * PAS, 4.15 - 0.75 * Math.sin(t * Math.PI), 1.35), C[k % 4])); }
    lum.push(tint(new THREE.SphereGeometry(0.13, 10, 8).translate(0, 4.6, 1.75), '#ffd9a0')); fils.push(box(0.05, 0.05, 0.5, 0, 4.75, 1.55, '#3a332c'));
    const o = new THREE.Group(); o.add(new THREE.Mesh(mergeGeos(fils), solid), new THREE.Mesh(mergeGeos(lum), new THREE.MeshBasicMaterial({ vertexColors: true })));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: '#ffa552', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 })); h.scale.setScalar(2.6); h.position.set(0, 4.6, 1.8); o.add(h); garde(o, (i + 0.5) * PAS);
    const b = [], w = [], haut = [11, 8, 14, 9.5, 12][i]; b.push(box(5.2, haut, 4, 0, haut / 2, -15, '#2a1f28')); for (let r = 1; r < haut / 1.3 - 1; r++) for (let k = 0; k < 6; k++) if ((r * 7 + k * 5 + i * 3) % 4 < 2) w.push(new THREE.PlaneGeometry(0.42, 0.55).translate(-2.1 + k * 0.84, r * 1.3 + 0.4, -12.98)); const im = new THREE.Group(); im.add(new THREE.Mesh(mergeGeos(b), solid), new THREE.Mesh(mergeGeos(w), new THREE.MeshBasicMaterial({ color: '#8f5a2c' }))); garde(im, (i + 0.35) * PAS);
  }
  // fanions de pagne d'un poteau à l'autre
  const tissus = [0, 1, 2].map((k) => new THREE.MeshStandardMaterial({ map: T.pagne(k), side: THREE.DoubleSide, roughness: 0.9, emissive: '#ffffff', emissiveMap: T.pagne(k), emissiveIntensity: 0.08 }));
  for (let i = 0; i < N; i++) { const o = new THREE.Group(); tissus.forEach((mat, k) => { const p = [], u = []; for (let j = k; j < 18; j += 3) { const t = (j + 0.5) / 18, x = t * PAS, y = 3.62 - 0.55 * Math.sin(t * Math.PI), a = 0.16; p.push(x - a, y, 1.35, x + a, y, 1.35, x, y - 0.42, 1.4); u.push(0, 0.5, 0.5, 0.5, 0.25, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); o.add(new THREE.Mesh(g, mat)); }); garde(o, (i + 0.5) * PAS); }
  // des ampoules au bord des toits
  const vive = new THREE.MeshBasicMaterial({ vertexColors: true }), halo = (c, s, x, y, z, o = 0.5) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o })); h.scale.setScalar(s); h.position.set(x, y, z); return h; };
  STYLES.forEach((st, i) => { const l = [], y = st.toit ? 3.12 : 3.0, z = st.toit ? 1.1 : 1.12; for (let k = 0; k <= 30; k++) l.push(tint(new THREE.SphereGeometry(0.035, 6, 5).translate(-3 + k * 0.2, y - 0.05 * Math.abs(Math.sin(k * 0.8)), z), ['#ffd27a', '#ff5a3c', '#2fd07f'][(k + i) % 3])); rue[i].g.add(new THREE.Mesh(mergeGeos(l), vive)); });
  // les Kaléta : deux masques qui dansent, un tambour
  const chair = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), kaleta = new THREE.Group();
  [['danseur1', -0.95, 0.35, 0.3], ['tambour', 0.1, -0.35, -0.1], ['danseur2', 1.1, 0.25, -0.45]].forEach(([nom, x, z, ry], k) => { const o = new THREE.Group(); o.add(new THREE.Mesh(piece(data[nom]), chair)); o.scale.setScalar(S * 0.98); o.position.set(x, 0, z); o.rotation.y = ry; kaleta.add(o);
    vie.push((t) => { const b = t * 5.4 + (k === 2 ? Math.PI / 2 : 0); if (k === 1) { o.rotation.z = 0.05 * Math.sin(b); o.position.y = 0.02 * Math.abs(Math.sin(b * 2)); } else { o.position.y = 0.2 * Math.abs(Math.sin(b)); o.rotation.y = ry + 0.55 * Math.sin(b * 0.5); o.rotation.z = 0.13 * Math.sin(b); } }); });
  kaleta.position.z = 1.9; garde(kaleta, 3.0);
  // la crèche de quartier : un abri de paille, des santons, une étoile, et un petit sapin de rue
  const creche = new THREE.Group(), paille = new THREE.MeshStandardMaterial({ map: T.thatch(), side: THREE.DoubleSide, roughness: 1 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.1), paille); p.position.set(s * 0.43, 1.12, 0); p.rotation.set(0, Math.PI / 2, 0); p.rotation.order = 'ZYX'; p.rotation.z = s * 0.72; creche.add(p); }
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.95), paille); fond.position.set(0, 0.5, -0.45); creche.add(fond);
  const sant = (x, z, h, robe, tete = '#5a3420') => [tint(new THREE.ConeGeometry(h * 0.27, h * 0.8, 12).translate(x, h * 0.4, z), robe), tint(new THREE.SphereGeometry(h * 0.13, 10, 8).translate(x, h * 0.86, z), tete), tint(new THREE.SphereGeometry(h * 0.145, 10, 6, 0, 6.3, 0, 1.6).translate(x, h * 0.88, z - 0.01), robe)];
  creche.add(new THREE.Mesh(mergeGeos([...[-0.6, 0.6].flatMap((x) => [-0.45, 0.45].map((z) => box(0.06, 0.85, 0.06, x, 0.42, z, '#5b3a20'))), ...sant(-0.27, 0, 0.62, '#2f6fb0'), ...sant(0.27, -0.02, 0.72, '#8a4a22'), ...sant(0.68, 0.55, 0.6, '#c8321f'), ...sant(-0.7, 0.55, 0.6, '#1c7a4f'), ...sant(-0.98, 0.4, 0.58, '#e0a92e'), box(0.34, 0.12, 0.2, 0, 0.09, 0.22, '#a5773c'), tint(new THREE.SphereGeometry(0.075, 10, 8).scale(1.5, 0.8, 0.8).translate(0, 0.2, 0.22), '#f3e8cf')]), chair));
  creche.add(new THREE.Mesh(tint(new THREE.OctahedronGeometry(0.15).scale(1, 1.4, 0.5).translate(0, 1.78, 0.1), '#ffe6a6'), vive), halo('#ffc56a', 1.6, 0, 1.78, 0.15, 0.7), halo('#ffa04a', 1.7, 0, 0.45, 0.35, 0.45)); creche.position.z = 2.0; garde(creche, PAS + 1.95);
  const arbre = () => { const o = new THREE.Group(), g = [tint(new THREE.CylinderGeometry(0.05, 0.07, 0.6, 8).translate(0, 0.3, 0), '#5b3a20'), tint(new THREE.CylinderGeometry(0.26, 0.2, 0.3, 14).translate(0, 0.15, 0), '#a9622a')], l = [];
    for (let k = 0; k < 5; k++) { const r = 0.68 - k * 0.12, y = 0.7 + k * 0.33, c = new THREE.ConeGeometry(r, 0.55, 26, 1, true), p = c.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const w = i % 2 ? 1 : 0.8; p.setXYZ(i, p.getX(i) * w, p.getY(i) + (i % 2 ? -0.05 : 0.04), p.getZ(i) * w); } c.computeVertexNormals(); g.push(tint(c.translate(0, y, 0), k % 2 ? '#1c5a34' : '#174a2c')); for (let i = 0; i < 9; i++) { const a = i * 0.7 + k; l.push(tint(new THREE.SphereGeometry(0.035, 6, 5).translate(Math.sin(a) * r * 0.86, y - 0.2, Math.cos(a) * r * 0.86), ['#ffd27a', '#ff5a3c', '#5fb4ff', '#2fd07f'][(i + k) % 4])); } }
    l.push(tint(new THREE.OctahedronGeometry(0.12).scale(1, 1.4, 0.5).translate(0, 2.45, 0), '#ffe6a6')); o.add(new THREE.Mesh(mergeGeos(g), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })), new THREE.Mesh(mergeGeos(l), vive), halo('#ffb45e', 1.5, 0, 1.3, 0.3, 0.35)); return o; };
  for (const x of [-1.95, 2 * PAS - 1.25, 4 * PAS + 1.4]) { const a = arbre(); a.position.z = 1.65; garde(a, (x + TOUR) % TOUR); }
  // l'étal de fruits devant la véranda
  const etal = [box(1.5, 0.07, 0.65, 0, 0.72, 0, '#8a5a34'), ...[-0.65, 0.65].flatMap((x) => [-0.25, 0.25].map((z) => box(0.06, 0.7, 0.06, x, 0.35, z, '#5b3a20')))];
  for (let i = 0; i < 14; i++) etal.push(tint(new THREE.SphereGeometry(0.075, 10, 8).translate(-0.58 + (i % 5) * 0.14, 0.83 + (i > 9 ? 0.12 : 0), -0.12 + ((i / 5) | 0) * 0.14 - (i > 9 ? 0.2 : 0)), i % 3 ? '#e8892e' : '#c9b03a'));
  for (let i = 0; i < 4; i++) { const x = 0.2 + i * 0.16; etal.push(tint(new THREE.SphereGeometry(0.085, 10, 8).scale(1, 1.45, 1).translate(x, 0.88, 0), '#b9762c')); for (let k = 0; k < 5; k++) etal.push(tint(new THREE.ConeGeometry(0.022, 0.2, 4).rotateZ((k - 2) * 0.35).translate(x + (2 - k) * 0.03, 1.07, 0), '#2f7a3a')); }
  const table = new THREE.Group(); table.add(new THREE.Mesh(mergeGeos(etal), chair), halo('#ffb45e', 1.3, 0.62, 1.05, 0.1, 0.55)); table.position.z = 2.0; garde(table, 3 * PAS + 1.95);
  // un zémidjan passe : la moto-taxi et son conducteur en chemise jaune
  const zem = new THREE.Group(), tige = (a, b, r, c) => { const A = V(...a), B = V(...b), l = A.distanceTo(B); return tint(new THREE.CapsuleGeometry(r, l, 4, 10).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize())).translate(...a), c); };
  const Jn = '#e9b51c', Pn = '#22283a', Pe = '#5a3420', zg = [tige([-0.3, 0.58, 0], [0.35, 0.62, 0], 0.13, '#8e1a16'), tint(new THREE.SphereGeometry(0.2, 14, 10).scale(1.3, 0.75, 0.7).translate(0.22, 0.86, 0), '#a51f18'), tige([-0.72, 0.9, 0], [0, 0.88, 0], 0.09, '#16110f'), tige([0.68, 0.33, 0], [0.42, 1.12, 0], 0.035, '#b9b4aa'), tige([0.42, 1.12, -0.3], [0.42, 1.12, 0.3], 0.022, '#2a2422'), tige([-0.7, 0.36, 0.14], [0.05, 0.36, 0.14], 0.045, '#b9b4aa'), tint(new THREE.SphereGeometry(0.1, 12, 8).translate(0.58, 0.98, 0), '#fff2c8'),
    tige([-0.25, 1.05, 0], [-0.12, 1.5, 0], 0.17, Jn), ...[-1, 1].flatMap((s) => [tige([-0.1, 1.55, s * 0.19], [0.12, 1.28, s * 0.27], 0.065, Jn), tige([0.12, 1.28, s * 0.27], [0.4, 1.16, s * 0.27], 0.045, Pe), tige([-0.25, 1.0, s * 0.12], [0.18, 0.86, s * 0.19], 0.085, Pn), tige([0.18, 0.86, s * 0.19], [0.02, 0.42, s * 0.19], 0.065, Pn), tige([0.0, 0.36, s * 0.19], [0.14, 0.35, s * 0.19], 0.045, '#1a1210')]), tint(new THREE.SphereGeometry(0.12, 14, 10).scale(0.95, 1.15, 0.9).translate(-0.04, 1.84, 0), Pe), tint(new THREE.SphereGeometry(0.155, 16, 10, 0, 6.3, 0, 1.75).translate(-0.05, 1.88, 0), Jn)];
  zem.add(new THREE.Mesh(mergeGeos(zg), chair)); const roues = [-0.68, 0.7].map((x) => { const g = [tint(new THREE.TorusGeometry(0.27, 0.055, 8, 24), '#15110f')]; for (let k = 0; k < 4; k++) g.push(tint(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 4).rotateZ((k * Math.PI) / 4), '#b9b4aa')); const m = new THREE.Mesh(mergeGeos(g), chair); m.position.set(x, 0.32, 0); zem.add(m); return m; });
  zem.add(halo('#ffe2a0', 1.5, 0.72, 0.98, 0, 0.75), halo('#ff3a22', 0.4, -0.82, 0.86, 0, 0.7)); zem.position.set(0, 0, 4.7); group.add(zem);
  const pan = new THREE.Group(), plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.62), affiche(['COTONOU', 'Fidjrossè'], '#12406e', '#ffffff', 512, 168)); plaque.position.set(0, 2.5, 1.66); pan.add(plaque, new THREE.Mesh(mergeGeos([box(0.07, 2.4, 0.07, -0.7, 1.2, 1.6, '#8d8478'), box(0.07, 2.4, 0.07, 0.7, 1.2, 1.6, '#8d8478')]), solid)); garde(pan, 0.5 * PAS + 1.15);

  const homme = createSantaMan(data); group.add(homme.group);
  const ombre = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowMap, color: '#000', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.NormalBlending })); ombre.position.y = 0.012; 
  { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); ombre.material.map = new THREE.CanvasTexture(k); } group.add(ombre);

  const LANE = 3.1, SEUIL = 1.45; const pos = V(-3.2, 0, LANE); let cible = 0, etape = 0, attente = 0, cap = Math.PI / 2, camX = pos.x, v = 0, donne = 0, regard = 0;
  const tourner = (vers, dt, k = 4.5) => { let e = ((vers - cap + Math.PI * 3) % (Math.PI * 2)) - Math.PI; cap += e * Math.min(1, dt * k); return Math.abs(e); };
  const vers = (x, z, dt) => { const dx = x - pos.x, dz = z - pos.z, l = Math.hypot(dx, dz), e = tourner(Math.atan2(dx, dz), dt), w = 1.05 * clamp(1.25 - e) * clamp(l * 3 + 0.25); v += (w - v) * Math.min(1, dt * 6); if (l < 0.04) return true; const s = Math.min(l, v * dt); pos.x += (dx / l) * s; pos.z += (dz / l) * s; return false; };
  return {
    group, pos, get camX() { return camX; },
    porte: V(0, 0, 0),
    update(time, dt) {
      const m = rue[((cible % N) + N) % N], X = cible * PAS + 0.12;
      if (reduced) { pos.set(0.2, 0, 2.2); cap = 0.25; homme.pose(time, 0, 0); m.ouvert = 1; m.cadeau.visible = true; }
      else {
        if (etape === 0 && vers(X, LANE, dt)) etape = 1;
        else if (etape === 1 && vers(X, SEUIL, dt)) { etape = 2; attente = 0; }
        else if (etape === 2) { v = 0; tourner(Math.PI, dt); attente += dt; donne = attente > 0.5 && attente < 1.9 ? 1 : 0; if (attente > 1.25) m.cadeau.visible = true; if (attente > 1.5) m.cible = 1; if (attente > 2.6) etape = 3; }
        else if (etape === 3 && vers(X + 0.15, LANE, dt)) { etape = 4; attente = 0; }
        else if (etape === 4) { v = 0; attente += dt; tourner(0.15, dt, 3); if (attente > 2.2) { etape = 0; cible++; } }
        const salue = etape === 4 && attente > 0.25 && attente < 1.9 ? 1 : 0; regard += (salue - regard) * Math.min(1, dt * 5);
        homme.pose(time, dt, v, donne, regard, 0);
        if (pos.x > TOUR && etape === 0) { pos.x -= TOUR; camX -= TOUR; cible -= N; }
      }
      camX += (pos.x + 0.35 - camX) * Math.min(1, dt * 1.8);
      homme.group.position.copy(pos); homme.group.rotation.y = cap; ombre.position.x = pos.x; ombre.position.z = pos.z;
      const pli = (x) => x + Math.round((camX - x) / TOUR) * TOUR;
      for (const h of rue) { const x = pli(h.x); if (x !== h.g.position.x) { if (Math.abs(x - camX) > TOUR * 0.4) { h.cible = 0; h.ouvert = 0; h.cadeau.visible = false; } h.g.position.x = x; } h.ouvert += ((h.cible || (reduced && h === m) ? 1 : 0) - h.ouvert) * Math.min(1, dt * 2.5); h.pivot.rotation.y = -h.ouvert * 1.25; h.dedans.material.color.setRGB(lerp(0.5, 1.0, h.ouvert), lerp(0.22, 0.5, h.ouvert), lerp(0.06, 0.16, h.ouvert)); }
      for (const d of deco) d.o.position.x = pli(d.x);
      if (!reduced) { for (const f of vie) f(time); const c = (time * 3.4) % 46; zem.position.x = camX - 11 + c; zem.position.y = 0.012 * Math.sin(time * 19); zem.visible = c < 22; roues.forEach((r) => { r.rotation.z = -time * 12; }); } else zem.visible = false; terre.position.x = Math.round(camX / 3.6) * 3.6;
      this.porte.set(m.g.position.x, 1.5, 1.2);
    },
  };
}
