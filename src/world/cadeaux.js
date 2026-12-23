// Les six baluchons du pied du sapin. Ils frémissent, on les devine avant minuit, on les ouvre après :
// le nœud se défait, le pagne tombe à plat, et ce qu'il gardait s'élève. Tout est dessiné en code.
import * as THREE from 'three';
import { clamp, lerp, smooth, mergeGeos } from './common.js';
import * as T from './textures.js';
import { createPirogue } from './sites.js';

export const MIDNIGHT = 7.6; // à partir de ce chapitre, on peut ouvrir
// avant minuit on tend l'oreille ; après, on découvre
export const FINDS = [
  { nom: 'Une voiture en fil de fer', mot: 'Capsules pour les phares, et un long volant pour la conduire debout.', indice: 'Ça cliquette, comme du métal et des capsules.' },
  { nom: 'Un tam-tam à ta taille', mot: 'Peau tendue, cordes serrées. La maison va l’entendre jusqu’au matin.', indice: 'Toc. Ça résonne creux.' },
  { nom: 'Un adji et ses graines', mot: 'Douze trous, des graines, et un grand-parent qui ne te laissera pas gagner.', indice: 'Des graines roulent dans du bois.' },
  { nom: 'Un cerf-volant en pagne', mot: 'L’harmattan souffle encore : demain, il montera très haut.', indice: 'C’est léger, et ça froisse.' },
  { nom: 'Une petite pirogue', mot: 'Peinte comme celles de la Route des Pêches, avec ses trois couleurs.', indice: 'Long, lisse, avec une odeur de peinture.' },
  { nom: 'Un masque de Kaléta', mot: 'Pour aller chanter et danser de porte en porte pendant les fêtes.', indice: 'Ça bruisse comme du raphia.' },
];
// x, z, taille, orientation, pagne
const PLACES = [[-1.95, 1.35, 0.85, 0.3, 0], [-1.15, 2.2, 0.62, 1.1, 1], [1.75, 1.7, 0.95, -0.4, 1], [2.65, 0.95, 0.6, 0.7, 2], [0.95, 2.45, 0.55, 0.1, 0], [-2.75, 0.35, 0.6, 0.6, 2]];

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.16, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tube = (pts, r, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed, 'catmullrom', 0.05), pts.length * 10, r, 8, closed);
const rod = (a, b, r) => { const A = V(...a), d = V(...b).sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 8).translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate(A.x, A.y, A.z); };

// Chaque modèle rend { o, anim(temps) }. Ils sont ensuite ramenés à la même taille.
const BUILD = [
  () => { // voiture en fil de fer
    const o = new THREE.Group(), wire = mat('#c9c2b4', { metalness: 0.7, roughness: 0.35 }), red = mat('#d63a26', { metalness: 0.4 }), black = mat('#2a211d');
    for (const z of [-0.26, 0.26]) o.add(mesh(tube([[-0.6, 0, z], [0.6, 0, z], [0.6, 0.18, z], [0.34, 0.2, z], [0.18, 0.44, z], [-0.26, 0.44, z], [-0.36, 0.2, z], [-0.6, 0.18, z]], 0.034, true), wire));
    for (const [x, y] of [[-0.6, 0], [0.6, 0], [0.6, 0.18], [0.34, 0.2], [0.18, 0.44], [-0.26, 0.44], [-0.36, 0.2], [-0.6, 0.18]]) o.add(mesh(rod([x, y, -0.26], [x, y, 0.26], 0.027), wire));
    const wheels = [];
    for (const x of [-0.4, 0.4]) for (const z of [-0.34, 0.34]) { const w = new THREE.Group(); w.position.set(x, -0.02, z); w.add(mesh(new THREE.TorusGeometry(0.17, 0.038, 8, 22), black), mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12).rotateX(Math.PI / 2), red)); for (let i = 0; i < 6; i++) w.add(mesh(rod([0, 0, 0], [Math.cos(i * 1.047) * 0.16, Math.sin(i * 1.047) * 0.16, 0], 0.018), wire)); wheels.push(w); o.add(w); }
    for (const z of [-0.17, 0.17]) o.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 14).rotateZ(Math.PI / 2), mat('#f4c430', { metalness: 0.6 }), 0.63, 0.1, z));
    const wheel = mesh(new THREE.TorusGeometry(0.15, 0.038, 8, 24), red, -0.95, 0.95, 0); wheel.rotation.set(0, Math.PI / 2, 0); wheel.rotateX(-0.6);
    o.add(mesh(rod([-0.45, 0.2, 0], [-0.95, 0.95, 0], 0.03), wire), wheel);
    return { o, anim: (t) => wheels.forEach((w) => { w.rotation.z = -t * 3; }) };
  },
  () => { // tam-tam
    const o = new THREE.Group(), prof = [[0, -0.6], [0.26, -0.58], [0.2, -0.34], [0.15, -0.12], [0.2, 0.04], [0.42, 0.3], [0.45, 0.52], [0, 0.52]].map((p) => new THREE.Vector2(...p));
    o.add(mesh(new THREE.LatheGeometry(prof, 36), mat('#9a5426', { map: T.wood('#9a5426'), emissiveIntensity: 0.1, side: THREE.DoubleSide })), mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.06, 36), mat('#ead6ae'), 0, 0.54, 0));
    for (const y of [0.5, 0.06]) o.add(mesh(new THREE.TorusGeometry(y > 0.3 ? 0.465 : 0.215, 0.024, 8, 40).rotateX(Math.PI / 2), mat('#2a1a10'), 0, y, 0));
    const cord = mat('#f3e3bd'); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, b = (i + 0.5) / 14 * 6.283, c = (i + 1) / 14 * 6.283, up = (u) => [Math.cos(u) * 0.47, 0.5, Math.sin(u) * 0.47], down = [Math.cos(b) * 0.22, 0.06, Math.sin(b) * 0.22]; o.add(mesh(rod(up(a), down, 0.009), cord), mesh(rod(down, up(c), 0.009), cord)); }
    return { o, anim: (t) => { const k = Math.abs(Math.sin(t * 5)) ** 6; o.children[1].scale.y = 1 - k * 0.6; o.rotation.z = Math.sin(t * 2.5) * 0.06; } };
  },
  () => { // adji
    const o = new THREE.Group(), wood = mat('#8a4a22', { map: T.wood('#8a4a22'), emissiveIntensity: 0.1 }), hole = mat('#3a1d0e'), seed = ['#cfc7ae', '#9fa58a', '#e3dcc2'].map((c) => mat(c, { roughness: 0.35 })), sg = new THREE.SphereGeometry(0.036, 10, 8);
    o.add(mesh(new THREE.BoxGeometry(1.5, 0.14, 0.56), wood));
    for (let i = 0; i < 12; i++) { const x = (i % 6 - 2.5) * 0.235, z = i < 6 ? -0.13 : 0.13; o.add(mesh(new THREE.CircleGeometry(0.095, 24).rotateX(-Math.PI / 2), hole, x, 0.072, z), mesh(new THREE.TorusGeometry(0.097, 0.018, 8, 26).rotateX(Math.PI / 2), wood, x, 0.075, z)); for (let k = 0; k < 2 + (i * 5) % 3; k++) o.add(mesh(sg, seed[(i + k) % 3], x + Math.cos(k * 2.4 + i) * 0.042, 0.1 + (k > 2 ? 0.04 : 0), z + Math.sin(k * 2.4 + i) * 0.042)); }
    const tilt = new THREE.Group(); tilt.add(o); o.rotation.x = 0.75; return { o: tilt, anim: (t) => { tilt.rotation.y = Math.sin(t * 0.9) * 0.45; } };
  },
  () => { // cerf-volant
    const o = new THREE.Group(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.62, 0, -0.45, 0.16, 0, 0, -0.55, 0, 0.45, 0.16, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 0, 0.6, 0.5, 0, 1, 0.6], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    const cloth = T.pagne(1); o.add(mesh(g, mat('#ffffff', { map: cloth, emissiveMap: cloth, emissiveIntensity: 0.25, side: THREE.DoubleSide })), mesh(rod([0, 0.64, 0.01], [0, -0.57, 0.01], 0.014), mat('#c99a5a')), mesh(rod([-0.47, 0.16, 0.01], [0.47, 0.16, 0.01], 0.014), mat('#c99a5a')));
    const bows = [], bg = mergeGeos([-1, 1].map((d) => new THREE.ConeGeometry(0.06, 0.13, 3).rotateZ(d * Math.PI / 2).translate(d * 0.06, 0, 0))), string = mat('#f3e3bd');
    for (let i = 0; i < 5; i++) { const b = mesh(bg, mat(['#f4c430', '#2fc27a', '#ff5a3c'][i % 3])); bows.push(b); o.add(b); }
    const tail = mesh(new THREE.BufferGeometry(), string); o.add(tail);
    return { o, anim: (t) => { const at = (u) => [Math.sin(u * 7 - t * 4) * 0.16 * u, -0.55 - u * 0.8, 0]; bows.forEach((b, i) => b.position.set(...at((i + 1) / 5))); tail.geometry.dispose(); tail.geometry = tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.008); o.rotation.z = -0.25 + Math.sin(t * 1.7) * 0.12; } };
  },
  () => { // pirogue
    const o = createPirogue(['#1f5d8c', '#f4c430', '#c8321f'], 6); const g = new THREE.Group(); g.add(o);
    return { o: g, anim: (t) => { g.rotation.set(0.22 + Math.sin(t * 2) * 0.07, Math.sin(t * 0.8) * 0.5, Math.sin(t * 1.6) * 0.06); } };
  },
  () => { // masque de Kaléta
    const o = new THREE.Group(), c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d');
    x.fillStyle = '#f1e2c2'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#c8321f'; x.fillRect(0, 0, 512, 130);
    for (let i = 0; i < 12; i++) { x.fillStyle = ['#f4c430', '#0f6b45'][i % 2]; x.beginPath(); x.moveTo(i * 44, 130); x.lineTo(i * 44 + 22, 70); x.lineTo(i * 44 + 44, 130); x.fill(); }
    for (const X of [190, 322]) { x.fillStyle = '#1d2f66'; x.beginPath(); x.ellipse(X, 225, 44, 34, 0, 0, 7); x.fill(); x.fillStyle = '#f8ecd2'; x.beginPath(); x.ellipse(X, 225, 26, 18, 0, 0, 7); x.fill(); x.fillStyle = '#170c08'; x.beginPath(); x.arc(X, 225, 11, 0, 7); x.fill(); x.fillStyle = '#e2a238'; for (let k = 0; k < 3; k++) x.fillRect(X - 30 + k * 26, 290, 9, 46); }
    x.fillStyle = '#8c2f16'; x.fillRect(248, 215, 16, 110); x.fillStyle = '#c8321f'; x.beginPath(); x.ellipse(256, 385, 62, 30, 0, 0, 7); x.fill(); x.fillStyle = '#f8ecd2'; for (let k = 0; k < 6; k++) x.fillRect(208 + k * 17, 378, 10, 14);
    const face = new THREE.CanvasTexture(c); face.colorSpace = THREE.SRGBColorSpace;
    o.add(mesh(new THREE.SphereGeometry(0.45, 36, 28, 0, Math.PI, 0, Math.PI).rotateY(0).scale(1, 1.25, 0.55), mat('#ffffff', { map: face, emissiveMap: face, emissiveIntensity: 0.22, side: THREE.DoubleSide })));
    o.add(mesh(new THREE.TorusGeometry(0.45, 0.035, 8, 48).scale(1, 1.25, 1), mat('#e2a238', { metalness: 0.5 })));
    const raffia = ['#e8c470', '#c8321f', '#0f6b45', '#f4c430'].map((k) => mat(k)), strands = [];
    for (let i = 0; i < 70; i++) { const a = -0.55 + (i / 69) * (Math.PI + 1.1), l = 0.22 + ((i * 7) % 5) * 0.035, pivot = new THREE.Group(); pivot.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.57, -0.02); pivot.rotation.z = a - Math.PI / 2; pivot.add(mesh(new THREE.CylinderGeometry(0.004, 0.013, l, 5).translate(0, l / 2, 0), raffia[i % 4])); strands.push(pivot); o.add(pivot); }
    return { o, anim: (t) => { o.rotation.y = Math.sin(t * 1.3) * 0.35; strands.forEach((s, i) => { s.rotation.x = Math.sin(t * 6 + i) * 0.14; }); } };
  },
];

// baluchon : un cube de tissu adouci ; le nœud est à part pour pouvoir se défaire
function clothGeos() {
  const b = new THREE.BoxGeometry(1, 0.8, 1, 10, 8, 10), p = b.attributes.position, v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const r = v.clone().normalize().multiplyScalar(0.62); v.lerp(r, 0.42);
    const top = Math.max(0, v.y / 0.4), a = Math.atan2(v.x, v.z); v.y += top * 0.12 * Math.exp(-(v.x ** 2 + v.z ** 2) * 9); const f = 1 + 0.045 * top * Math.sin(a * 11); v.x *= f; v.z *= f;
    p.setXYZ(i, v.x, v.y + 0.4, v.z); // posé sur sa base
  }
  b.computeVertexNormals();
  const ears = [[0.5, 0.34], [2.2, 0.3], [3.7, 0.36], [5.3, 0.3]].map(([a, l]) => new THREE.ConeGeometry(0.13, l, 6, 1).translate(0, -l / 2, 0).rotateX(Math.PI).scale(1, 1, 0.45).rotateX(1.0).rotateY(a).translate(Math.sin(a) * 0.02, -0.01, Math.cos(a) * 0.02));
  const knot = mergeGeos([new THREE.TorusGeometry(0.075, 0.04, 6, 12).rotateX(Math.PI / 2), ...ears]);
  // un pan du pagne : large à la charnière, en pointe au bout
  const flap = new THREE.PlaneGeometry(0.9, 0.82, 8, 8).translate(0, 0.41, 0), q = flap.attributes.position;
  for (let i = 0; i < q.count; i++) { const u = q.getY(i) / 0.82; q.setXYZ(i, q.getX(i) * (1 - u * u * 0.9), q.getY(i), 0.025 * Math.sin(q.getX(i) * 14) * u); }
  flap.computeVertexNormals();
  return { b, knot, flap };
}

export function createGifts(glowMap, { reduced = false } = {}) {
  const group = new THREE.Group(), items = new THREE.Group(), geo = clothGeos();
  const glow = () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: '#ffc46a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  const veil = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.55, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const list = PLACES.map(([x, z, s, r, k], i) => {
    const map = T.pagne(k), cloth = new THREE.MeshPhysicalMaterial({ map, roughness: 0.85, sheen: 0.5, sheenRoughness: 0.6, emissive: '#ffb050', emissiveIntensity: 0, side: THREE.DoubleSide });
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = r;
    const body = new THREE.Mesh(geo.b, cloth), knot = new THREE.Mesh(geo.knot, cloth); knot.position.y = 0.91;
    const flaps = [0, 1, 2, 3].map((n) => { const side = new THREE.Group(); side.rotation.y = n * Math.PI / 2; const m = new THREE.Mesh(geo.flap, cloth); m.position.set(0, 0.03 + n * 0.003, 0.44); m.visible = false; side.add(m); g.add(side); return m; });
    const light = glow(); light.position.y = 0.55; g.add(body, knot, light); group.add(g);
    return { i, g, s, x, y: 0, z, home: { x, y: 0, z, s, r }, body, knot, flaps, light, cloth, open: 0, wanted: false, show: 0, until: 0, shake: -9, item: null, halo: null };
  });

  const P = V(0, 0, 0), D = V(0, 0, 0);
  let now = 0, midnight = false, cam = null, W = 1, H = 1, next = 2.5, hover = -1, restless = -1, wave = false, seat = null;
  const shake = (i, delay = 0) => { list[i].shake = now + delay; };
  const build = (it) => {
    const m = BUILD[it.i](), box = new THREE.Box3().setFromObject(m.o), size = box.getSize(V(0, 0, 0)), c = box.getCenter(V(0, 0, 0)), k = 1 / Math.max(size.x, size.y, size.z);
    const holder = new THREE.Group(), inner = new THREE.Group(); inner.scale.setScalar(k); m.o.position.sub(c); inner.add(m.o); it.halo = glow(); it.halo.scale.setScalar(2.4); it.halo.position.z = -0.6;
    it.shade = new THREE.Sprite(new THREE.SpriteMaterial({ map: veil, color: '#190a0e', transparent: true, depthWrite: false, opacity: 0 })); it.shade.scale.setScalar(2); it.shade.position.z = -0.55; // un fond sombre, pour détacher l'objet des branches
    holder.add(it.halo, it.shade, inner); it.item = holder; it.inner = inner; it.anim = m.anim; items.add(holder);
  };
  const project = (v) => { P.copy(v).project(cam); return { x: (P.x * 0.5 + 0.5) * W, y: (-P.y * 0.5 + 0.5) * H, z: P.z }; };
  // position à l'écran et rayon tactile d'un baluchon ; null s'il est hors champ ou derrière la calebasse
  const spot = (i) => {
    if (!cam) return null; const it = list[i];
    // derrière la calebasse seulement : ceux des côtés restent à portée
    if ((it.x * cam.position.x + it.z * cam.position.z) / (Math.hypot(it.x, it.z) * Math.hypot(cam.position.x, cam.position.z)) < -0.65) return null;
    D.set(it.x, it.y + it.s * 0.4, it.z); const d = D.distanceTo(cam.position), a = project(D);
    if (a.z > 1 || a.x < 8 || a.x > W - 8 || a.y < 70 || a.y > H - 4) return null;
    return { x: a.x, y: a.y, r: Math.max(24, (it.s * 0.62 / (d * Math.tan(cam.fov * Math.PI / 360))) * H * 0.5) };
  };

  return {
    group, items,
    update(p, time, dt, camera, w, h) {
      now = time; cam = camera; W = w; H = h; const was = midnight; midnight = p >= MIDNIGHT;
      if (p < 7) list.forEach((it) => { it.wanted = false; it.until = 0; }); // on remonte la nuit : tout se renoue
      if (midnight && !was && !wave) { wave = true; [5, 0, 1, 4, 2, 3].forEach((i, k) => shake(i, 0.4 + k * 0.16)); } if (p < 7) wave = false;
      if (!reduced && time > next) { next = time + 2.4 + Math.random() * 1.6; const c = list.filter((it) => !it.wanted && spot(it.i)); if (c.length) { restless = c[(Math.random() * c.length) | 0].i; shake(restless); } }
      for (const it of list) {
        const at = seat ? seat(it.i) : it.home; it.x = at.x; it.y = at.y; it.z = at.z; it.s = at.s; it.g.position.set(it.x, it.y, it.z); it.g.scale.setScalar(it.s);
        const age = time - it.shake, k = age > 0 && age < 0.9 && !reduced ? Math.sin(age / 0.9 * Math.PI) : 0;
        it.open += ((it.wanted ? 1 : 0) - it.open) * Math.min(1, dt * (reduced ? 60 : 3.2));
        const o = it.open, e = smooth(0.15, 0.9, o);
        it.g.position.y = it.y + k * 0.16 * Math.abs(Math.sin(age * 13));
        it.g.rotation.z = k * 0.14 * Math.sin(age * 34);
        const swell = 1 + k * 0.05 + (hover === it.i && !it.wanted ? 0.07 : 0);
        it.body.scale.set(swell * lerp(1, 0.86, e), swell * lerp(1, 0.07, e), swell * lerp(1, 0.86, e));
        it.flaps.forEach((f) => { f.visible = o > 0.05; f.rotation.x = lerp(-0.12, 1.55, e); });
        it.knot.position.y = 0.91 * swell + k * 0.08 + smooth(0, 0.4, o) * 0.7; it.knot.rotation.set(o * 3, o * 9 + k * Math.sin(age * 20) * 0.3, 0); it.knot.scale.setScalar(Math.max(0.001, 1 - smooth(0.2, 0.55, o)));
        const idle = !it.wanted ? (midnight ? 0.28 + (reduced ? 0 : 0.1 * Math.sin(time * 2.2 + it.i)) : 0.12) : 0;
        const leak = Math.max(k, hover === it.i ? 0.55 : 0, idle);
        it.cloth.emissiveIntensity = leak * 0.16;
        it.light.material.opacity = leak * 0.55 * (1 - o) + Math.sin(Math.PI * clamp(o)) * 0.9 + e * 0.22;
        it.light.scale.setScalar(1.3 + leak * 0.7 + Math.sin(Math.PI * clamp(o)) * 2.6);
        // ce qu'il contenait : il monte se montrer, puis revient se poser sur son pagne
        if (!it.item) continue;
        it.show += ((it.until > time ? 1 : 0) - it.show) * Math.min(1, dt * (reduced ? 60 : 3));
        const u = smooth(0, 1, it.show), there = smooth(0.35, 1, o);
        it.item.visible = there > 0.01; if (!it.item.visible) continue;
        const d = cam.position.distanceTo(it.g.position), big = d * Math.tan(cam.fov * Math.PI / 360) * (W < H ? 0.36 : 0.46);
        D.set(it.x, it.y + it.s * 0.38, it.z); P.copy(D); P.y += it.s * 0.6 + big * 0.85; P.lerp(cam.position, 0.55 * u); // au premier plan, même taille à l'écran
        it.item.position.lerpVectors(D, P, u); it.item.scale.setScalar(Math.max(0.001, lerp(it.s * 0.8, big * 0.45, u) * there));
        it.item.quaternion.copy(cam.quaternion); it.halo.material.opacity = 0.3 * u; it.shade.material.opacity = 0.82 * u; it.anim(reduced ? 0 : time);
      }
    },
    spot,
    pick(x, y) { let best = -1, bd = 1; list.forEach((_, i) => { const a = spot(i); if (!a) return; const d = Math.hypot(a.x - x, a.y - y) / a.r; if (d < bd) { bd = d; best = i; } }); return best; },
    // Un toucher : avant minuit on devine, après on ouvre.
    tap(i) {
      const it = list[i]; shake(i);
      if (!midnight) return { opened: false, titre: 'Pas avant minuit', mot: FINDS[i].indice };
      list.forEach((o) => { o.until = 0; }); if (!it.item) build(it); it.wanted = true; it.until = now + 7;
      return { opened: true, titre: FINDS[i].nom, mot: FINDS[i].mot, count: list.filter((o) => o.wanted).length };
    },
    // où poser le mot : au-dessus de l'objet montré, sinon du baluchon
    anchor(i) { const it = list[i]; if (it.item?.visible && it.until > now) { const a = project(it.item.position); const r = (it.item.scale.x * 0.55 / (cam.position.distanceTo(it.item.position) * Math.tan(cam.fov * Math.PI / 360))) * H * 0.5; return { x: a.x, top: a.y - r, bottom: a.y + r }; } const a = spot(i); return a && { x: a.x, top: a.y - a.r, bottom: a.y + a.r }; },
    setHover(i) { hover = i; },
    // ailleurs qu'au pied du sapin (les pirogues de Ganvié)
    seat(fn) { seat = fn; list.forEach((it) => { it.until = 0; it.show = 0; }); },
    hop() { list.forEach((_, i) => shake(i, i * 0.09)); },
    // le baluchon à montrer pour faire comprendre le geste
    get restless() { if (restless >= 0 && spot(restless) && !list[restless].wanted) return restless; return list.findIndex((it) => !it.wanted && spot(it.i)); },
    get midnight() { return midnight; },
    opened(i) { return !!list[i]?.wanted; },
  };
}
