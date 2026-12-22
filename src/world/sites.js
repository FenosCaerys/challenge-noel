import * as THREE from 'three';
import { NICHES, nicheCenter, mergeGeos, tint, lerp } from './common.js';
import * as T from './textures.js';
import { cauriGeometry, cauriMaterial } from './ornaments.js';

export function parseModel(buf) { // voir tools/sculpt.mjs pour le format
  const d = new DataView(buf), nv = d.getUint32(0, true), ni = d.getUint32(4, true), p = new Float32Array(nv * 3), nm = new Float32Array(nv * 3), c = new Float32Array(nv * 3), ix = new Uint16Array(ni), at = 8 + nv * 9 + (nv & 1);
  for (let i = 0; i < nv * 3; i++) p[i] = d.getInt16(8 + i * 2, true) / 2500;
  for (let i = 0; i < ni; i++) ix[i] = d.getUint16(at + i * 2, true);
  for (let i = 0; i < nv; i++) {
    let x = d.getInt8(8 + nv * 6 + i * 2) / 127, y = d.getInt8(9 + nv * 6 + i * 2) / 127; const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    const l = Math.hypot(x, y, z) || 1; nm[i * 3] = x / l; nm[i * 3 + 1] = y / l; nm[i * 3 + 2] = z / l;
    const a = (d.getUint8(8 + nv * 8 + i) / 255) ** 1.5; c[i * 3] = a; c[i * 3 + 1] = a * (0.9 + 0.1 * a); c[i * 3 + 2] = a * (0.8 + 0.2 * a);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nm, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}

const box = (w, h, d, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

function palace() { // case des palais d'Abomey : mur de terre, bas-reliefs, toit de paille
  const g = new THREE.Group(), wall = new THREE.MeshStandardMaterial({ map: T.earth(), roughness: 1, vertexColors: true });
  const parts = [box(1.5, 0.56, 0.42, 0, 0.28, 0, '#fff'), box(1.62, 0.05, 0.56, 0, 0.025, 0.02, '#e9c9a0')];
  for (const x of [-0.62, -0.31, 0, 0.31, 0.62]) parts.push(box(0.18, 0.56, 0.07, x, 0.28, 0.235, '#ffe9cf'));
  for (const x of [-0.465, -0.155, 0.155, 0.465]) parts.push(box(0.11, 0.36, 0.02, x, 0.2, 0.213, '#1a0a06'));
  g.add(new THREE.Mesh(mergeGeos(parts), wall));
  ['lion', 'cauri', 'buffle', 'cauri', 'requin'].forEach((n, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.012), new THREE.MeshStandardMaterial({ map: T.relief(n, ['#7a1f13', '#1f4d3a', '#c98a2b', '#1f4d3a', '#7a1f13'][i]), roughness: 0.9 }));
    m.position.set(-0.62 + i * 0.31, 0.32, 0.276); g.add(m);
  });
  const roof = new THREE.CylinderGeometry(0.42, 1.0, 0.5, 4, 5, true).rotateY(Math.PI / 4), p = roof.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.25, s = y / 0.5; p.setXYZ(i, p.getX(i) * (1.36 - 0.05 * s), 0.5 + y * 0.86 - 0.05 * Math.sin(s * 3.1), p.getZ(i) * (0.56 - 0.38 * s)); }
  roof.computeVertexNormals();
  const straw = new THREE.MeshStandardMaterial({ map: T.thatch(), roughness: 1, side: THREE.DoubleSide }); g.add(new THREE.Mesh(roof, straw));
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.86, 8).rotateZ(Math.PI / 2).translate(0, 0.94, 0), straw); g.add(ridge);
  return g;
}

export function createSites(q, models) {
  const niches = new THREE.Group(), out = {};
  const outer = T.gourd('#b8692c');
  const looks = {
    abomey: [T.backdrop('#3c1a1f', '#a8492a', '#f0a04a', [196, 104, 20, '#ffd48c']), '#b06a3c', '#ffb066'],
    guera: [T.backdrop('#1b2a35', '#6d7a55', '#e7b660', [48, 92, 20, '#fbe3a8']), '#a98848', '#ffd08a'],
    amazone: [T.backdrop('#14203f', '#6f4a6a', '#f2a25a', [204, 92, 20, '#ffdca0']), '#c49a66', '#ffc48a'],
  };
  const shellMat = cauriMaterial(T.cauri());
  const bronze = new THREE.MeshStandardMaterial({ color: '#b58a55', vertexColors: true, metalness: 0.62, roughness: 0.43, envMapIntensity: 1.15 });
  for (const n of NICHES) {
    const g = new THREE.Group(), [bg, sand, light] = looks[n.key];
    // demi-calebasse ouverte vers l'avant
    const prof = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * (Math.PI * 0.56); prof.push(new THREE.Vector2(Math.sin(a) * 1.0, -Math.cos(a))); }
    const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, q.round * 2).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: outer, roughness: 0.42, clearcoat: 0.5, side: THREE.FrontSide }));
    const inner = new THREE.SphereGeometry(0.965, q.round * 2, q.round, 0, Math.PI, 0, Math.PI).rotateY(0), ip = inner.attributes.position, iu = inner.attributes.uv;
    for (let i = 0; i < ip.count; i++) { iu.setXY(i, ip.getX(i) / 2 + 0.5, ip.getY(i) / 2 + 0.5); ip.setZ(i, -Math.abs(ip.getZ(i)) + 0.02); }
    const inMat = new THREE.MeshBasicMaterial({ map: bg, side: THREE.DoubleSide, color: '#cfc0b0' });
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.985, 0.035, 8, q.round * 3), new THREE.MeshStandardMaterial({ color: '#e7bd7c', roughness: 0.6 }));
    lip.position.z = 0.17; g.add(shell, new THREE.Mesh(inner, inMat), lip);
    // sol de sable, puis le devant de la calebasse cousu de cauris
    const fl = -0.5, fr = Math.sqrt(0.93 - fl * fl), fg = new THREE.PlaneGeometry(2, 1, 24, 12).rotateX(-Math.PI / 2), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) { const z = lerp(-fr * 0.98, 0.15, fp.getZ(i) + 0.5), x = fp.getX(i) * (z < 0 ? Math.sqrt(Math.max(0, fr * fr - z * z)) : fr); fp.setXYZ(i, x, fl + 0.012 * Math.sin(x * 9 + z * 14), z); }
    fg.computeVertexNormals();
    g.add(new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: T.earth(sand), roughness: 1 })));
    const chord = Math.asin(-fl / 0.97), seg = new THREE.Shape(), front = new THREE.Mesh((seg.absarc(0, 0, 0.97, Math.PI + chord, Math.PI * 2 - chord, false), new THREE.ShapeGeometry(seg, 28)), new THREE.MeshPhysicalMaterial({ map: T.earth('#4a1f0e'), roughness: 0.5, clearcoat: 0.4 })); front.position.z = 0.152; g.add(front);
    const shells = new THREE.InstancedMesh(cauriGeometry(14, 10), shellMat, 17), mt = new THREE.Matrix4();
    for (let i = 0; i < 17; i++) { const k = i < 11 ? [((i - 5) / 5.6) * fr, fl - 0.085, 0] : [((i - 13.5) / 3) * 0.42, fl - 0.24 , 0]; mt.compose(new THREE.Vector3(k[0], k[1], 0.175), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), i < 11 ? 0 : Math.PI / 2), new THREE.Vector3(0.062, 0.062, 0.062)); shells.setMatrixAt(i, mt); }
    g.add(shells);
    let subject;
    if (n.key === 'abomey') { subject = palace(); subject.scale.setScalar(0.92); subject.position.set(0, fl, -0.1); }
    else {
      const m = new THREE.Mesh(models[n.key], bronze), s = n.key === 'amazone' ? 0.139 : 0.124; m.scale.set(s * (n.key === 'amazone' ? 1.05 : 1), s, s * (n.key === 'amazone' ? 1.05 : 1)); m.rotation.y = n.key === 'amazone' ? -0.62 : -0.42;
      subject = new THREE.Group(); subject.add(m); m.position.y = 0.09;
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(n.key === 'amazone' ? 0.46 : 0.5, n.key === 'amazone' ? 0.5 : 0.54, 0.1, 64), new THREE.MeshStandardMaterial({ color: '#d9c7ab', roughness: 0.8 })); plinth.position.y = 0.05; subject.add(plinth);
      subject.position.set(n.key === 'guera' ? 0.05 : 0, fl - 0.01, n.key === 'guera' ? -0.12 : -0.05);
      if (n.key === 'guera') m.position.x = 0.06;
    }
    g.add(subject);
    const rope = new THREE.Mesh(mergeGeos([-1, 1].map((d) => { const a = new THREE.Vector3(d * 0.62, 0.78, 0.17), b = new THREE.Vector3(0, 1.75, -0.25), l = a.distanceTo(b); return new THREE.CylinderGeometry(0.014, 0.014, l, 5).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate(a.x, a.y, a.z); })), new THREE.MeshStandardMaterial({ color: '#d8b27a', roughness: 1 })); g.add(rope);
    nicheCenter(n, g.position); g.rotation.set(0, n.az, 0); g.rotation.order = 'YXZ'; g.rotation.x = -0.06;
    niches.add(g); g.updateMatrixWorld(); g.userData.lamp = new THREE.Vector3(0.35, 0.72, 0.75).multiplyScalar(n.r).applyEuler(g.rotation).add(g.position);
    out[n.key] = { group: g, light, inMat, subject, r: n.r, y: n.y, az: n.az };
  }
  return { niches, items: out };
}

// Porte du Non-Retour, sur le sable, face à la mer. Un mémorial : aucun décor de fête.
export function createGate(captif) {
  const g = new THREE.Group(), red = '#8a3a24', cream = '#cdb795', och = '#a96a35';
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true });
  const P = [box(13, 0.28, 6, 0, 0.14, 0, cream), box(11.4, 0.28, 4.6, 0, 0.42, 0, '#bda37d'), box(10, 0.26, 3.4, 0, 0.69, 0, cream)];
  const Y = 0.82;
  for (const d of [-1, 1]) {
    P.push(box(1.0, 4.1, 1.15, d * 2.15, Y + 2.05, 0, red), box(0.36, 4.1, 1.3, d * 1.62, Y + 2.05, 0, cream), box(0.3, 4.1, 1.3, d * 2.72, Y + 2.05, 0, cream), box(1.7, 0.34, 1.5, d * 2.15, Y + 0.17, 0, cream), box(1.7, 0.22, 1.5, d * 2.15, Y + 3.95, 0, och));
    P.push(box(2.0, 0.6, 0.7, d * 4.1, Y + 0.3, 0, cream), box(2.0, 0.1, 0.8, d * 4.1, Y + 0.64, 0, red));
  }
  P.push(box(6.7, 0.26, 1.7, 0, Y + 4.18, 0, cream), box(6.3, 1.25, 1.4, 0, Y + 4.92, 0, red), box(6.9, 0.24, 1.75, 0, Y + 5.66, 0, cream), box(6.2, 0.16, 1.4, 0, Y + 5.86, 0, och));
  for (let i = 0; i < 6; i++) for (const d of [-1, 1]) P.push(box(0.26, 1.0, 0.26, d * (3.3 + i * 0.25), 0.5, 5.2 + i * 2.5, '#d2c0a2'), box(0.34, 0.1, 0.34, d * (3.3 + i * 0.25), 1.03, 5.2 + i * 2.5, red));
  g.add(new THREE.Mesh(mergeGeos(P), mat));
  const fr = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 1.12), new THREE.MeshStandardMaterial({ map: T.frieze(), roughness: 1 })); fr.position.set(0, Y + 4.92, 0.712); g.add(fr);
  // silhouettes de bronze, de part et d'autre
  const bronze = new THREE.MeshStandardMaterial({ color: '#5a3820', vertexColors: true, metalness: 0.6, roughness: 0.5 }), n = 10, figs = new THREE.InstancedMesh(captif, bronze, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1, k = (i / 2) | 0; o.position.set(d * (3.42 + k * 0.36), Y + 0.69, (k % 2) * 0.24 - 0.12); o.rotation.y = d * 0.5 + (k % 3) * 0.14; o.scale.setScalar(0.168 + (k % 3) * 0.009); o.updateMatrix(); figs.setMatrixAt(i, o.matrix); }
  g.add(figs);
  g.traverse((m) => { if (m.isMesh) m.frustumCulled = true; });
  return g;
}

export function createPirogue(cols, len = 7) {
  const nu = 40, nv = 12, P = [], UV = [], I = [];
  const sect = (u) => { const s = u * 2 - 1, a = Math.abs(s); return { w: 0.62 * Math.pow(Math.max(0, 1 - Math.pow(a, 2.4)), 0.7) + 0.03, y0: 0.95 * Math.pow(a, 3.2), y1: 0.78 + 0.75 * Math.pow(a, 2.6) }; };
  for (const side of [1, 0.88]) for (let i = 0; i <= nu; i++) { const u = i / nu, c = sect(u); for (let j = 0; j <= nv; j++) { const t = (j / nv) * 2 - 1, k = Math.abs(t); const y = c.y0 + (side < 1 ? 0.07 : 0) + (c.y1 - c.y0) * Math.pow(k, 1.9); P.push((u - 0.5) * len * (1 + 0.02 * k), y, Math.sign(t) * c.w * Math.pow(k, 0.62) * side); UV.push(u, side < 1 ? 0.02 : 1 - (1 - k) * 1.1); } }
  const R = nv + 1, O = (nu + 1) * R;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * R + j, b = a + R; I.push(a, b, a + 1, b, b + 1, a + 1); const c = O + a, d = O + b; I.push(c, c + 1, d, d, c + 1, d + 1); }
  for (let i = 0; i < nu; i++) for (const j of [0, nv]) { const a = i * R + j, b = a + R, c = O + a, d = O + b; j ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
  const grp = new THREE.Group(); grp.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.hull(...cols), roughness: 0.75, side: THREE.DoubleSide })));
  const wood = new THREE.MeshStandardMaterial({ color: '#7a4a28', roughness: 1 });
  for (const x of [-1.6, -0.4, 0.9, 2.0]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 1.14), wood); b.position.set(x, 0.74, 0); grp.add(b); }
  return grp;
}

// La plage des pêcheurs : filet qui sèche, paillote éclairée, paniers, et la senne qu'on tire au bord de l'eau.
export function createFishers(figure, glow) {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#6b4326', roughness: 1 }), straw = new THREE.MeshStandardMaterial({ map: T.thatch(), roughness: 1, side: THREE.DoubleSide });
  const V = (...a) => new THREE.Vector3(...a), up = V(0, 1, 0);
  const rod = (a, b, r) => { const l = a.distanceTo(b); return new THREE.CylinderGeometry(r * 0.85, r, l, 7).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())).translate(a.x, a.y, a.z); };

  // filet sur trois perches
  const drying = new THREE.Group(), L = 4.6, sag = (u) => 0.34 * Math.sin(((u * 2) % 1) * Math.PI);
  const ng = new THREE.PlaneGeometry(L, 1, 40, 12), p = ng.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / L + 0.5, v = 0.5 - p.getY(i); p.setXYZ(i, (u - 0.5) * L, 2.0 - sag(u) - v * (1.5 - sag(u) * 0.5), 0.12 * Math.sin(u * 17 + v * 2) * v + 0.25 * v * v); }
  ng.computeVertexNormals();
  drying.add(new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ map: T.net(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, emissive: '#6b4a22', emissiveIntensity: 0.35 })));
  drying.add(new THREE.Mesh(mergeGeos([-1, 0, 1].map((k) => rod(V((k * L) / 2, -0.2, 0), V((k * L) / 2 + 0.06 * k, 2.25, 0), 0.055))), wood));
  const floats = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshStandardMaterial({ color: '#e8892e', roughness: 0.6 }), 17), M = new THREE.Matrix4();
  for (let i = 0; i < 17; i++) { const u = i / 16; floats.setMatrixAt(i, M.makeTranslation((u - 0.5) * L, 2.03 - sag(u), 0.02)); }
  drying.add(floats); drying.position.set(8.3, 0, -9.6); drying.rotation.y = -0.2; g.add(drying);

  // paillote et sa lampe
  const hut = new THREE.Group(), cone = new THREE.ConeGeometry(1.75, 1.05, 18, 4, true), cp = cone.attributes.position;
  for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); cp.setY(i, y - 0.12 * Math.sin((0.5 - y) * 3) + (y < -0.4 ? 0.05 * Math.sin(i * 2.7) : 0)); }
  cone.computeVertexNormals(); hut.add(new THREE.Mesh(cone.translate(0, 2.4, 0), straw));
  hut.add(new THREE.Mesh(mergeGeos([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => rod(V(x, -0.2, z), V(x * 0.95, 2.05, z * 0.95), 0.06))), wood));
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.5), wood); bench.position.set(0, 0.5, -0.4); hut.add(bench);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc277').multiplyScalar(1.8), toneMapped: false })); lamp.position.y = 1.62; hut.add(lamp);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ff9d4a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 })); halo.scale.setScalar(3.2); halo.position.y = 1.62; hut.add(halo);
  hut.position.set(12, 0, -14); g.add(hut);

  // paniers de poissons
  const bp = [[0.2, 0], [0.34, 0.06], [0.42, 0.26], [0.46, 0.34], [0.42, 0.34], [0.38, 0.24]].map((q) => new THREE.Vector2(...q)), basket = new THREE.LatheGeometry(bp, 18), fish = [], put = [];
  for (const [x, z, s] of [[4.9, -2.5, 1], [5.7, -2.2, 0.82], [8.4, -7.2, 0.95]]) {
    put.push(basket.clone().scale(s, s, s).translate(x, 0, z));
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.24 * s * Math.sqrt(i / 9); fish.push(mergeGeos([new THREE.SphereGeometry(1, 8, 6).scale(0.19, 0.055, 0.035), new THREE.ConeGeometry(0.06, 0.1, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.3).translate(-0.21, 0, 0)]).rotateX(0.5 * Math.sin(i)).rotateY(a * 1.7).scale(s, s, s).translate(x + Math.sin(a) * r, 0.33 * s + 0.02 * (i % 3), z + Math.cos(a) * r)); }
  }
  g.add(new THREE.Mesh(mergeGeos(put), straw), new THREE.Mesh(mergeGeos(fish), new THREE.MeshStandardMaterial({ color: '#c9d3d6', metalness: 0.65, roughness: 0.28 })));

  // la senne : six pêcheurs, une corde qui file dans les vagues
  const men = new THREE.InstancedMesh(figure, new THREE.MeshStandardMaterial({ color: '#5b3a26', vertexColors: true, roughness: 0.75 }), 6), cloth = ['#ffffff', '#ffd9a8', '#ffffff', '#ffc7a0', '#fff0d8', '#ffd9a8'], o = new THREE.Object3D();
  const A = V(-1.2, 0, -13.4), B = V(5.6, 0, -18.4), dir = B.clone().sub(A).normalize(), yaw = Math.atan2(-dir.z, dir.x), len = A.distanceTo(B);
  for (let i = 0; i < 6; i++) { const k = i / 5; o.position.copy(A).addScaledVector(dir, k * len * 0.84).add(V(dir.z, 0, -dir.x).multiplyScalar(i % 2 ? 0.16 : -0.16)); o.position.y = -0.03 - 0.1 * k; o.rotation.set(0, yaw + (i % 3 - 1) * 0.1, 0); o.scale.setScalar(0.178 + (i % 3) * 0.008); o.updateMatrix(); men.setMatrixAt(i, o.matrix); men.setColorAt(i, new THREE.Color(cloth[i])); }
  g.add(men);
  const rope = new THREE.CatmullRomCurve3([A.clone().addScaledVector(dir, -1.6).setY(0.12), A.clone().addScaledVector(dir, -0.6).setY(0.8), A.clone().setY(1.1), A.clone().addScaledVector(dir, len * 0.45).setY(1.02), A.clone().addScaledVector(dir, len * 0.9).setY(0.92), A.clone().addScaledVector(dir, len * 1.35).setY(0.28), A.clone().addScaledVector(dir, len * 1.8).setY(-0.2)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(rope, 48, 0.03, 5), new THREE.MeshStandardMaterial({ color: '#d9b98a', roughness: 1 })));
  return { group: g, men, halo };
}
