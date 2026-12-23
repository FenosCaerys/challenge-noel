// La parure béninoise du sapin : festons de pagne, petites tentures à la manière des appliqués d'Abomey, tam-tams.
import * as THREE from 'three';
import { onTree, inNiche, growPatch, mergeGeos, tint } from './common.js';
import * as T from './textures.js';

const RANGS = [[2.42, 9], [3.88, 8], [5.3, 7], [6.62, 6], [7.85, 5]];
export function createParure(q) {
  const group = new THREE.Group(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  const cloth = [0, 1, 2].map((k) => { const m = T.pagne(k); m.wrapS = m.wrapT = THREE.RepeatWrapping; return m; }), noeuds = [], creux = [];
  RANGS.forEach(([y, n], r) => {
    const pos = [], uv = [], ix = [], seg = q.name === 'low' ? 10 : 16, w = 0.42 - r * 0.032;
    for (let i = 0; i < n; i++) {
      const a0 = ((i + r * 0.31) / n) * Math.PI * 2, a1 = ((i + 1 + r * 0.31) / n) * Math.PI * 2; noeuds.push([y + 0.02, a0]); creux.push([y - 0.5, (a0 + a1) / 2]);
      let prev = -1;
      for (let k = 0; k <= seg; k++) {
        const t = k / seg, az = a0 + (a1 - a0) * t, s = Math.sin(t * Math.PI), yy = y - s * 0.34, h = w * (0.45 + 0.55 * s), pli = 0.03 * Math.sin(t * 23 + r);
        if (inNiche(onTree(yy, az, 0.2, P), 0.16)) { prev = -1; continue; }
        const at = pos.length / 3; onTree(yy, az, 0.2 + pli, P); pos.push(P.x, yy + h * 0.4, P.z); onTree(yy - h, az, 0.24 - pli, P); pos.push(P.x, yy - h * 0.6, P.z); uv.push(t * 1.5 + i * 0.37, 0.42, t * 1.5 + i * 0.37, 0.1);
        if (prev >= 0) ix.push(prev, prev + 1, at, at, prev + 1, at + 1); prev = at;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, growPatch(new THREE.MeshStandardMaterial({ map: cloth[(r + 1) % 3], roughness: 0.85, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: cloth[(r + 1) % 3], emissiveIntensity: 0.1 }), { y })); m.frustumCulled = false; group.add(m);
  });
  // tentures : lion, buffle, requin, cousues sur fond de couleur
  const f = new THREE.Shape(); f.moveTo(-0.5, 0.5); f.lineTo(0.5, 0.5); f.lineTo(0.5, -0.42); f.lineTo(0.25, -0.62); f.lineTo(0, -0.42); f.lineTo(-0.25, -0.62); f.lineTo(-0.5, -0.42); f.closePath();
  const fg = new THREE.ShapeGeometry(f), fu = fg.attributes.uv; for (let i = 0; i < fu.count; i++) fu.setXY(i, fu.getX(i) + 0.5, Math.max(0.02, fu.getY(i) + 0.5));
  const libres = noeuds.filter(([y, a]) => !inNiche(onTree(y - 0.25, a, 0.25, P), 0.34)), sets = [['lion', '#8a1c14'], ['requin', '#e0a92e'], ['buffle', '#0f6b45']];
  sets.forEach(([nom, fond], k) => {
    const map = T.relief(nom, fond), mine = libres.filter((_, i) => i % 3 === k), m = new THREE.InstancedMesh(fg, growPatch(new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.14 }), { instanced: true }), mine.length);
    mine.forEach(([y, a], i) => { const s = 0.72 - y * 0.036; Q.setFromAxisAngle(Y, a); m.setMatrixAt(i, M.compose(onTree(y - 0.24, a, 0.3, P), Q, S.set(s, s, s))); }); m.frustumCulled = false; group.add(m);
  });
  // tam-tams
  const prof = [[0.02, -1], [0.42, -1], [0.3, -0.55], [0.34, -0.2], [0.62, 0.3], [0.66, 0.78]].map((p) => new THREE.Vector2(...p));
  const tam = mergeGeos([tint(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(12), 14), '#6e3517'), tint(new THREE.CylinderGeometry(0.69, 0.67, 0.13, 14).translate(0, 0.76, 0), '#ead7ac'), tint(new THREE.TorusGeometry(0.67, 0.05, 6, 16).rotateX(Math.PI / 2).translate(0, 0.62, 0), '#c8321f'), tint(new THREE.TorusGeometry(0.4, 0.045, 6, 14).rotateX(Math.PI / 2).translate(0, -0.05, 0), '#e2a238')]);
  const spots = creux.filter(([y, a], i) => i % 2 === 0 && !inNiche(onTree(y, a, 0.2, P), 0.2)), tm = new THREE.InstancedMesh(tam, growPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), { instanced: true }), spots.length), E = new THREE.Euler();
  spots.forEach(([y, a], i) => { Q.setFromEuler(E.set(0.15, a, i % 2 ? 0.25 : -0.25)); m4(tm, i, y - 0.12, a, 0.27); }); function m4(mesh, i, y, a, s) { mesh.setMatrixAt(i, M.compose(onTree(y, a, 0.2, P), Q, S.set(s, s, s))); }
  tm.frustumCulled = false; group.add(tm);
  return group;
}
