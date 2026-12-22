import * as THREE from 'three';
import { U, rand, lerp, radiusAt, onTree, inNiche, growPatch, mergeGeos, tint } from './common.js';
import * as T from './textures.js';

// Coquille de cauri : œuf aplati, face fendue tournée vers +z.
export function cauriGeometry(seg = 14, rings = 10) {
  const g = new THREE.SphereGeometry(1, seg, rings), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const front = z > 0, X = x;
    uv.setXY(i, (front ? 0 : 0.5) + (X * 0.47 + 0.5) * 0.5, y * 0.47 + 0.5);
    x *= 0.66 * (1 + 0.14 * y); y *= 0.98; z *= front ? 0.34 : 0.5;
    if (front) z -= 0.2 * Math.exp(-Math.pow(X / 0.16, 2)) * Math.max(0, 1 - Math.pow(y / 0.92, 4));
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}
export const cauriMaterial = (map, o = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 1.1, emissive: '#ffcf9a', emissiveIntensity: 0.1, emissiveMap: map, ...o });

const outward = (p, q = new THREE.Quaternion()) => q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(p.x, p.z));

export function createOrnaments(q, keepOut) {
  const group = new THREE.Group(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
  const map = T.cauri();

  // --- guirlandes de cauris, en festons ---
  const spots = [];
  [[1.75, 10], [3.15, 9], [4.55, 8], [5.95, 6], [7.2, 5], [8.35, 4]].forEach(([y, n], row) => {
    for (let i = 0; i < n; i++) {
      const a0 = ((i + row * 0.37) / n) * Math.PI * 2, a1 = ((i + 1 + row * 0.37) / n) * Math.PI * 2, r = radiusAt(y) + 0.1;
      const len = r * (a1 - a0) * 1.08, m = Math.max(5, Math.round(len / q.cauriStep));
      for (let k = 0; k < m; k++) {
        const t = k / m, az = lerp(a0, a1, t), yy = y - Math.sin(t * Math.PI) * 0.36, p = onTree(yy, az, 0.12);
        if (inNiche(p, 0.06)) continue;
        const slope = Math.cos(t * Math.PI) * -0.9; spots.push([p.clone(), slope]);
      }
    }
  });
  const gc = cauriGeometry(q.cauriSeg, Math.round(q.cauriSeg * 0.7));
  const string = new THREE.InstancedMesh(gc, growPatch(cauriMaterial(map), { instanced: true }), spots.length);
  spots.forEach(([p, slope], i) => {
    outward(p, Q); Q.multiply(new THREE.Quaternion().setFromEuler(E.set((rand() - 0.5) * 0.3, (rand() - 0.5) * 0.5, Math.PI / 2 + slope * 0.45)));
    const s = 0.088 + rand() * 0.014; string.setMatrixAt(i, M.compose(p, Q, S.set(s, s, s)));
  });
  string.frustumCulled = false; group.add(string);

  // --- petites calebasses et boules de pagne ---
  const cap = tint(new THREE.CylinderGeometry(0.16, 0.24, 0.2, 10).translate(0, 1.05, 0), '#d9a441');
  const prof = [[0, -1], [0.45, -0.93], [0.82, -0.62], [0.98, -0.2], [0.93, 0.15], [0.66, 0.5], [0.36, 0.78], [0.26, 1.02], [0, 1.06]].map((p) => new THREE.Vector2(...p));
  const gourd = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(18), q.round);
  const ball = mergeGeos([tint(new THREE.SphereGeometry(1, q.round, Math.round(q.round * 0.7)), '#fff'), cap]);
  const kinds = [
    [gourd, { map: T.gourd(), roughness: 0.42, clearcoat: 0.5 }, 26, 0.2],
    [ball, { map: T.pagne(0), roughness: 0.62, vertexColors: true, sheen: 0.4 }, 13, 0.18],
    [ball, { map: T.pagne(1), roughness: 0.62, vertexColors: true, sheen: 0.4 }, 13, 0.18],
    [ball, { color: '#e2a238', roughness: 0.2, metalness: 0.9, vertexColors: true }, 14, 0.15],
  ];
  let idx = 0; const total = kinds.reduce((a, k) => a + k[2], 0), slots = [];
  for (let i = 0; slots.length < total && i < 900; i++) {
    const y = lerp(1.25, 8.9, Math.pow((slots.length + 0.5) / total, 1.2)) + (rand() - 0.5) * 0.3, az = i * 2.39996 + rand() * 0.4;
    if (keepOut.some((k) => Math.abs(k.y - y) < k.r + 0.45 && Math.abs(((az - k.az + 9 * Math.PI) % (2 * Math.PI)) - Math.PI) * radiusAt(y) < k.r + 0.5)) continue;
    slots.push([y, az]);
  }
  const order = slots.map((s, i) => [s, (i * 7) % slots.length]).sort((a, b) => a[1] - b[1]).map((s) => s[0]);
  for (const [geo, mat, n, size] of kinds) {
    const m = new THREE.InstancedMesh(geo, growPatch(new THREE.MeshPhysicalMaterial({ envMapIntensity: 1, ...mat }), { instanced: true }), n);
    for (let i = 0; i < n; i++) {
      const [y, az] = order[idx++ % order.length], s = size * lerp(1.12, 0.72, y / 10) * (0.9 + rand() * 0.25), p = onTree(y, az, 0.06);
      outward(p, Q); Q.multiply(new THREE.Quaternion().setFromEuler(E.set((rand() - 0.5) * 0.25, rand() * 6, (rand() - 0.5) * 0.25)));
      m.setMatrixAt(i, M.compose(p, Q, S.set(s, s, s)));
    }
    m.frustumCulled = false; group.add(m);
  }

  // --- étoile : huit branches de laiton facettées et un cauri au cœur ---
  const star = new THREE.Group(); star.position.set(0, 10.42, 0);
  const sp = [], sc = [], shade = [new THREE.Color('#ffdf9a'), new THREE.Color('#a85a14')]; let face = 0;
  const tri = (...v) => { sp.push(...v.flat()); const c = shade[face++ % 2]; for (let i = 0; i < 3; i++) sc.push(c.r, c.g, c.b); };
  const N = 8, depth = 0.17;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.PI / 2, L = i % 2 ? 0.5 : 0.92, h = Math.PI / N;
    const P = [Math.cos(a) * L, Math.sin(a) * L, 0], A = [Math.cos(a - h) * 0.25, Math.sin(a - h) * 0.25, 0], B = [Math.cos(a + h) * 0.25, Math.sin(a + h) * 0.25, 0];
    tri([0, 0, depth], A, P); tri([0, 0, depth], P, B); tri([0, 0, -depth], P, A); tri([0, 0, -depth], B, P);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); sg.computeVertexNormals();
  const starMat = new THREE.MeshStandardMaterial({ color: '#ffd089', vertexColors: true, metalness: 0.7, roughness: 0.3, emissive: '#d9771c', emissiveIntensity: 0.6, flatShading: true });
  star.add(new THREE.Mesh(sg, starMat));
  const heart = new THREE.Mesh(cauriGeometry(28, 20), cauriMaterial(map, { emissiveIntensity: 0.5 })); heart.scale.setScalar(0.23); heart.position.z = 0.15; star.add(heart);
  const back = heart.clone(); back.position.z = -0.15; back.rotation.y = Math.PI; star.add(back);
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glowSprite(), color: '#ffb861', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
  flare.scale.setScalar(4.4); star.add(flare); group.add(star);

  // --- la grande calebasse qui porte le sapin, et les cadeaux en pagne ---
  const foot = new THREE.Group();
  const bowl = [[0.35, 0], [0.8, 0.05], [1.12, 0.3], [1.24, 0.62], [1.2, 0.86], [1.1, 0.88], [1.1, 0.8]].map((p) => new THREE.Vector2(...p));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(bowl).getPoints(24), q.round * 2), new THREE.MeshPhysicalMaterial({ map: T.gourd('#b56a2e'), roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide }));
  foot.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(1.12, 28).rotateX(-Math.PI / 2).translate(0, 0.78, 0), new THREE.MeshStandardMaterial({ color: '#5b2f1c', roughness: 1 })); foot.add(soil);
  const pag = [0, 1, 2].map((k) => new THREE.MeshPhysicalMaterial({ map: T.pagne(k), roughness: 0.85, sheen: 0.5, sheenRoughness: 0.6 }));
  // baluchon : un cube de tissu adouci, noué sur le dessus
  const bundle = (() => {
    const b = new THREE.BoxGeometry(1, 0.8, 1, 10, 8, 10), p = b.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const r = v.clone().normalize().multiplyScalar(0.62); v.lerp(r, 0.42);
      const top = Math.max(0, v.y / 0.4); const a = Math.atan2(v.x, v.z); v.y += top * 0.12 * Math.exp(-(v.x ** 2 + v.z ** 2) * 9); const f = 1 + 0.045 * top * Math.sin(a * 11); v.x *= f; v.z *= f;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    b.computeVertexNormals();
    const ears = [];
    for (const [a, l] of [[0.5, 0.34], [2.2, 0.3], [3.7, 0.36], [5.3, 0.3]]) {
      const e = new THREE.ConeGeometry(0.13, l, 6, 1).translate(0, -l / 2, 0).rotateX(Math.PI).scale(1, 1, 0.45).rotateX(1.0).rotateY(a).translate(Math.sin(a) * 0.02, 0.5, Math.cos(a) * 0.02); ears.push(e);
    }
    return mergeGeos([b, new THREE.TorusGeometry(0.075, 0.04, 6, 12).rotateX(Math.PI / 2).translate(0, 0.51, 0), ...ears]);
  })();
  [[-1.95, 1.35, 0.85, 0.3, 0], [-1.15, 2.2, 0.62, 1.1, 1], [1.75, 1.7, 0.95, -0.4, 1], [2.65, 0.95, 0.6, 0.7, 2], [0.95, 2.45, 0.55, 0.1, 0], [-2.75, 0.35, 0.6, 0.6, 2]].forEach(([x, z, s, r, k]) => {
    const g = new THREE.Mesh(bundle, pag[k]); g.position.set(x, 0.36 * s, z); g.scale.setScalar(s); g.rotation.y = r; foot.add(g);
  });
  group.add(foot);

  return { group, star, starMat, flare, heart, cauriMap: map };
}
