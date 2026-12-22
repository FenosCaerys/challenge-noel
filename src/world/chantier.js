import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { U, TREE, FLOORS, LIFT, NICHES, lerp, clamp, smooth, radiusAt, pose, mergeGeos, tint, GLSL_NOISE } from './common.js';
import * as T from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Q = new THREE.Quaternion();
const beam = (a, b, w, c, t = w) => { const l = a.distanceTo(b), g = new THREE.BoxGeometry(w, l, t).translate(0, l / 2, 0); g.applyQuaternion(Q.setFromUnitVectors(UP, b.clone().sub(a).normalize())).translate(a.x, a.y, a.z); return tint(g, c); };
const block = (w, h, d, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);

// ---------- la grue ----------
// Une grue à tour qui se hisse avec l'ouvrage : mât en treillis, flèche, contrepoids, cabine éclairée.
export function createCrane(glow) {
  const O = '#e3a21a', D = '#b97b10', N = '#2a2320', g = new THREE.Group(), H = 18, W = 0.34;
  const paint = new THREE.MeshStandardMaterial({ map: T.paint(), vertexColors: true, roughness: 0.52, metalness: 0.35, envMapIntensity: 1 });
  const mast = [], corner = [[-W, -W], [W, -W], [W, W], [-W, W]];
  for (const [x, z] of corner) mast.push(beam(V(x, -H, z), V(x, 0, z), 0.085, O));
  for (let i = 0; i < 20; i++) { const y = -H + i * 0.9; for (let k = 0; k < 4; k++) { const a = corner[k], b = corner[(k + 1) % 4], up = (i + k) % 2; mast.push(beam(V(a[0], y, a[1]), V(b[0], y, b[1]), 0.045, D), beam(V(up ? a[0] : b[0], y, up ? a[1] : b[1]), V(up ? b[0] : a[0], y + 0.9, up ? b[1] : a[1]), 0.036, O)); } if (i % 2) mast.push(beam(V(-0.12, y, W + 0.03), V(0.12, y, W + 0.03), 0.02, '#8d8478')); }
  // cage de hissage, couronne, cabine
  for (const [x, z] of corner) mast.push(beam(V(x * 1.45, -2.4, z * 1.45), V(x * 1.45, -0.5, z * 1.45), 0.06, N));
  for (const y of [-2.4, -1.45, -0.5]) corner.forEach((a, k) => { const b = corner[(k + 1) % 4]; mast.push(beam(V(a[0] * 1.45, y, a[1] * 1.45), V(b[0] * 1.45, y, b[1] * 1.45), 0.05, N)); });
  mast.push(tint(new THREE.CylinderGeometry(0.52, 0.52, 0.16, 24).translate(0, 0.06, 0), N));
  g.add(new THREE.Mesh(mergeGeos(mast), paint));
  const top = new THREE.Group(); g.add(top);
  const J = 8.9, P = [], tri = (x) => [V(x, 0.3, -0.26), V(x, 0.3, 0.26), V(x, 0.82, 0)]; // flèche à section triangulaire, le long de +x
  for (let k = 0; k < 3; k++) { const a = tri(0.3)[k], b = tri(J)[k]; P.push(beam(a, b, 0.062, O)); }
  for (let i = 0; i < 16; i++) { const x = 0.3 + i * (J - 0.3) / 16, a = tri(x), b = tri(x + (J - 0.3) / 16), m = tri(x + (J - 0.3) / 32); P.push(beam(a[0], a[1], 0.034, D), beam(a[0], m[2], 0.032, O), beam(m[2], b[0], 0.032, O), beam(a[1], m[2], 0.032, O), beam(m[2], b[1], 0.032, O), beam(i % 2 ? a[0] : a[1], i % 2 ? b[1] : b[0], 0.028, D)); }
  P.push(beam(V(-0.3, 0.34, -0.3), V(-3.3, 0.34, -0.3), 0.07, O), beam(V(-0.3, 0.34, 0.3), V(-3.3, 0.34, 0.3), 0.07, O)); for (let i = 0; i < 7; i++) P.push(beam(V(-0.4 - i * 0.45, 0.34, -0.3), V(-0.4 - i * 0.45, 0.34, 0.3), 0.03, D));
  for (let i = 0; i < 3; i++) P.push(block(0.3, 0.95, 0.62, -2.35 - i * 0.36, 0.02, 0, ['#9b9184', '#8a8175', '#a49a8c'][i]));
  P.push(block(0.7, 0.36, 0.44, -1.35, 0.56, 0, N));
  const A = V(-0.05, 2.1, 0); for (const z of [-0.26, 0.26]) P.push(beam(V(0.25, 0.3, z), A, 0.06, O), beam(V(-0.3, 0.34, z), A, 0.06, O));
  P.push(beam(A, V(5.4, 0.84, 0), 0.026, N), beam(A, V(8.2, 0.84, 0), 0.022, N), beam(A, V(-3.1, 0.38, 0.28), 0.024, N), beam(A, V(-3.1, 0.38, -0.28), 0.024, N));
  P.push(block(0.5, 0.06, 0.46, 0.42, -0.72, 0.56, N), block(0.5, 0.05, 0.5, 0.42, 0.03, 0.56, O), block(0.05, 0.75, 0.46, 0.19, -0.35, 0.56, O)); for (const [x, z] of [[0.66, 0.34], [0.66, 0.78], [0.19, 0.78]]) P.push(beam(V(x, -0.72, z), V(x, 0.03, z), 0.035, O));
  top.add(new THREE.Mesh(mergeGeos(P), paint));
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.7, 0.42), new THREE.MeshStandardMaterial({ color: '#33404a', emissive: '#ffb45e', emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.72 })); cab.position.set(0.42, -0.35, 0.56); top.add(cab);
  // guirlande de Noël le long de la flèche, feu rouge au bout
  const nb = 34, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), nb), M = new THREE.Matrix4(), hues = ['#ffb14d', '#2fc27a', '#ff5a3c', '#ffe08a'], wire = [];
  for (let i = 0; i < nb; i++) { const u = i / (nb - 1), x = 0.4 + u * (J - 0.5), sag = 0.2 * Math.sin(((u * 6) % 1) * Math.PI), z = 0.3; bulbs.setMatrixAt(i, M.makeTranslation(x, 0.22 - sag, z)); bulbs.setColorAt(i, new THREE.Color(hues[i % 4]).multiplyScalar(2.1)); wire.push(V(x, 0.27 - sag, z)); }
  top.add(bulbs, new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: '#1c1512' })));
  const halo = (x, y, z, c, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.scale.setScalar(s); top.add(m); return m; };
  const red = halo(J, 0.95, 0, '#ff3a22', 0.9), warm = halo(0.55, -0.35, 0.8, '#ffb060', 1.5);
  // chariot, câbles, moufle, crochet
  const dark = new THREE.MeshStandardMaterial({ color: '#211b18', roughness: 0.5, metalness: 0.6 });
  const trolley = new THREE.Mesh(mergeGeos([block(0.5, 0.1, 0.66, 0, 0.2, 0, '#fff'), ...[-0.18, 0.18].flatMap((x) => [-0.3, 0.3].map((z) => tint(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14).rotateX(Math.PI / 2).translate(x, 0.27, z), '#fff')))]), dark);
  const hookPts = []; for (let i = 0; i <= 14; i++) { const a = -1.9 + (i / 14) * 4.3; hookPts.push(V(Math.sin(a) * 0.13, -0.42 - Math.cos(a) * 0.13, 0)); } hookPts.unshift(V(0, -0.2, 0));
  const hook = new THREE.Mesh(mergeGeos([block(0.3, 0.26, 0.16, 0, 0, 0, '#e3a21a'), block(0.31, 0.05, 0.17, 0, 0.04, 0, '#2a2320'), tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hookPts), 26, 0.032, 8), '#77706a')]), paint);
  const rope = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0), ropes = Array.from({ length: 8 }, () => new THREE.Mesh(rope, dark)), pull = (m, a, b, r) => { const l = a.distanceTo(b); m.position.copy(a); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(UP, V(b.x - a.x, b.y - a.y, b.z - a.z).normalize()); };
  const all = new THREE.Group(); all.add(g, trolley, hook, ...ropes);
  const base = V(5.75, 0, -6.5), away = Math.hypot(base.x, base.z), yaw = Math.atan2(base.z, -base.x); g.position.copy(base); top.rotation.y = yaw; trolley.rotation.y = yaw;
  // le massif en béton : deux gradins, quatre ancrages, une bande de sécurité
  const foot = [block(2, 0.34, 2, 0, 0.1, 0, '#a99c8b'), block(1.36, 0.26, 1.36, 0, 0.38, 0, '#b8ab99')]; for (const [x, z] of corner) foot.push(block(0.26, 0.05, 0.26, x, 0.53, z, N), beam(V(x - 0.08, 0.5, z + 0.08), V(x - 0.08, 0.66, z + 0.08), 0.03, '#8d8478'), beam(V(x + 0.08, 0.5, z + 0.08), V(x + 0.08, 0.66, z + 0.08), 0.03, '#8d8478')); for (let i = 0; i < 8; i++) foot.push(block(0.125, 0.09, 0.012, -0.875 + i * 0.25, 0.21, 1.004, i % 2 ? N : O), block(0.125, 0.09, 0.012, -0.75 + i * 0.25, 0.21, 1.004, i % 2 ? O : N));
  const footing = new THREE.Mesh(mergeGeos(foot), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })); footing.position.copy(base); all.add(footing);
  // feuille de levage : une couronne d'acier porte chaque étage
  const crown = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 48).rotateX(Math.PI / 2), dark); all.add(crown);

  let shownY = 8, turn = 0;
  const update = (stage, time, dt, star, night) => {
    const i = clamp(Math.floor(stage - 1e-4), 0, 4), t = clamp(stage - i), lifting = t > 0.001 && t < 0.97 && stage < 5, topY = FLOORS[i + 1] > 11 ? 10.2 : FLOORS[i + 1];
    const goal = topY + LIFT + 2.2; shownY += (goal - shownY) * Math.min(1, dt * 2.2); if (Math.abs(goal - shownY) > 6) shownY = goal; g.position.y = shownY;
    const rest = star > 0.01 && star < 1, [, sx, off] = pose((FLOORS[i] + topY) / 2, stage, time);
    const load = rest || (star >= 1 && stage >= 5) ? 10.9 + (1 - smooth(0, 0.85, star)) * 2.6 : lifting ? Math.min(topY, 10.1) + off : shownY - 1.9;
    turn += ((lifting || rest ? 0 : 0.42) - turn) * Math.min(1, dt * 1.4); top.rotation.y = yaw + turn; trolley.rotation.y = top.rotation.y;
    const c = Math.cos(top.rotation.y), s = Math.sin(top.rotation.y), cx = base.x + c * away, cz = base.z - s * away, sway = lifting || rest ? sx : Math.sin(time * 0.9) * 0.05;
    trolley.position.set(cx, shownY + 0.02, cz); const hy = load + (lifting ? 0.95 : 0.55); hook.position.set(cx + sway, hy, cz); hook.rotation.y = Math.sin(time * 0.4) * 0.3;
    [-0.07, 0.07].forEach((d, k) => pull(ropes[k], V(cx + sway + d, hy + 0.12, cz), V(cx + d, shownY + 0.18, cz), 0.014));
    const r = Math.max(0.3, radiusAt(topY) * 0.92); crown.visible = lifting; crown.position.set(sway, load - 0.12, 0); crown.scale.set(r, 1, r);
    for (let k = 0; k < 6; k++) { const m = ropes[k + 2]; m.visible = lifting; if (lifting) { const a = k * Math.PI / 3 + 0.3; pull(m, V(sway + Math.sin(a) * r, load - 0.12, Math.cos(a) * r), V(cx + sway, hy - 0.5, cz), 0.012); } }
    red.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(time * 2.1)) ** 3; warm.material.opacity = 0.35 + 0.35 * night;
  };
  all.traverse((o) => { o.frustumCulled = false; });
  return { group: all, update };
}

// ---------- le plan coté ----------
// Le sapin au trait, avec ses axes, ses cotes et ses repères. Les traits se tracent dans l'ordre où on dessine un plan.
export function createPlan(q) {
  const S = [], C = [], chalk = [1, 0.94, 0.82], soft = [0.62, 0.72, 0.95], gold = [1, 0.72, 0.3];
  const seg = (a, b, c = chalk) => { S.push(a[0], a[1], 0, b[0], b[1], 0); C.push(...c, ...c); };
  const path = (p, c) => { for (let i = 1; i < p.length; i++) seg(p[i - 1], p[i], c); };
  const dash = (a, b, on, off, c) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (let s = 0; s < L; s += on + off) { const e = Math.min(L, s + on); seg([a[0] + u[0] * s, a[1] + u[1] * s], [a[0] + u[0] * e, a[1] + u[1] * e], c); } };
  const circle = (x, y, r, n, c, a0 = 0, a1 = 6.2832) => path(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), c);
  // 1. axes et niveaux
  for (let y = -0.5; y < 11.9; y += 0.62) { seg([0, y], [0, Math.min(11.9, y + 0.42)], soft); seg([0, y + 0.5], [0, y + 0.54], soft); }
  const lv = [0, 2.75, 5, 6.9, 8.6, 10.42]; seg([-5.1, 0], [5.3, 0]); for (let x = -5; x < 5.2; x += 0.34) seg([x, 0], [x - 0.2, -0.2], soft);
  lv.slice(1).forEach((y) => dash([-radiusAt(y) - 0.7, y], [4.75, y], 0.2, 0.13, soft));
  // 2. la silhouette, étage par étage : arêtes puis rameaux
  for (let k = 0; k < 6; k++) for (const d of [-1, 1]) {
    const T0 = k / 6.2, T1 = Math.min(1, (k + 1) / 6.2), y0 = lerp(TREE.base, TREE.top, T0), y1 = lerp(TREE.base, TREE.top, T1), r0 = radiusAt(y0 + 0.01), r1 = radiusAt(Math.min(TREE.top, y1 - 0.02)) * 0.98, p = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([d * (lerp(r0, r1, t) + (i % 2 ? 0.07 : -0.05) * (1 - t * 0.6)), lerp(y0 - 0.1, y1, t) + (i % 2 ? -0.05 : 0.03)]); } path(p);
    const rN = radiusAt(Math.min(TREE.top, y1 + 0.02)); if (k < 5) path([p.at(-1), [d * lerp(r1, rN, 0.5), y1 - 0.16], [d * rN, y1 - 0.1]]);
    for (let i = 0; i < 7; i++) { const t = i / 7, y = lerp(y0, y1, t + 0.06), r = lerp(r0, r1, t); path([[d * 0.06, y + 0.24], [d * r * 0.5, y + 0.1], [d * r * 0.9, y - 0.08]], i % 2 ? soft : chalk); for (const u of [0.34, 0.55, 0.76]) { const X = d * r * u, Y = lerp(y + 0.24, y - 0.05, u); seg([X, Y], [X + d * 0.16, Y - 0.17], soft); } }
  }
  // 3. la calebasse du pied, les lieux, l'étoile
  const bowl = [[0.35, 0], [0.8, 0.05], [1.12, 0.3], [1.24, 0.62], [1.2, 0.86]]; path(bowl.map(([x, y]) => [-x, y]).reverse().concat(bowl)); seg([-1.2, 0.86], [1.2, 0.86]); for (let i = 0; i < 9; i++) seg([-1.1 + i * 0.27, 0.5], [-0.97 + i * 0.27, 0.66], gold); for (const x of [-0.14, 0.14]) seg([x, 0.86], [x * 0.9, 1.5]);
  for (const n of NICHES) { const x = Math.sin(n.az) * radiusAt(n.y) * 0.9; circle(x, n.y, n.r, 40, gold); circle(x, n.y, n.r * 0.92, 40, gold); dash([x - n.r * 1.25, n.y], [x + n.r * 1.25, n.y], 0.14, 0.08, gold); dash([x, n.y - n.r * 1.25], [x, n.y + n.r * 1.25], 0.14, 0.08, gold); }
  circle(0, 10.42, 0.92, 44, soft); circle(0, 10.42, 0.5, 30, soft); const st = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.2832 + Math.PI / 2, r = i % 2 ? 0.25 : i % 4 ? 0.5 : 0.92; st.push([Math.cos(a) * r, 10.42 + Math.sin(a) * r]); } path(st, gold); circle(0, 10.42, 0.16, 18, gold);
  // 4. les cotes
  const tick = (x, y) => seg([x - 0.1, y - 0.1], [x + 0.1, y + 0.1]); seg([4.5, 0], [4.5, 10.42]); lv.forEach((y) => tick(4.5, y)); seg([5.15, 0], [5.15, 11.34]); tick(5.15, 0); tick(5.15, 11.34); dash([0.95, 11.34], [5.3, 11.34], 0.2, 0.13, soft);
  const R = radiusAt(TREE.base + 0.02); seg([-R, -0.72], [R, -0.72]); tick(-R, -0.72); tick(R, -0.72); for (const d of [-1, 1]) dash([d * R, 1.2], [d * R, -0.86], 0.14, 0.1, soft);

  const geo = new LineSegmentsGeometry(); geo.setPositions(S); geo.setColors(C); const count = S.length / 6;
  const mat = new LineMaterial({ vertexColors: true, linewidth: q.post ? 1.7 : 1.5, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  mat.uniforms.uFromY = { value: -9 }; mat.uniforms.uCutPx = { value: 0 };
  mat.vertexShader = mat.vertexShader.replace('void main() {', 'varying float vWy;\nvoid main() {\nvWy=position.y<.5?instanceStart.y:instanceEnd.y;');
  mat.fragmentShader = mat.fragmentShader.replace('void main() {', 'varying float vWy;uniform float uFromY,uCutPx;\nvoid main() {\nif(gl_FragCoord.y<uCutPx||vWy<uFromY)discard;');
  const lines = new LineSegments2(geo, mat); lines.frustumCulled = false; lines.renderOrder = 902;
  const group = new THREE.Group(); group.add(lines);
  const tags = []; const label = (txt, x, y, h, rot = 0, at = 0.8) => { const { map, ratio } = T.label(txt), m = new THREE.Mesh(new THREE.PlaneGeometry(h * ratio, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 })); m.position.set(x, y, 0); m.rotation.z = rot; m.renderOrder = 903; m.userData.at = at; m.userData.y = y; group.add(m); tags.push(m); };
  ['± 0,00', '+ 2,75', '+ 5,00', '+ 6,90', '+ 8,60'].forEach((t, i) => label(t, 3.92, lv[i] + 0.2, 0.27, 0, 0.72 + i * 0.03)); label('11,34', 5.36, 5.6, 0.3, Math.PI / 2, 0.92); label('Ø 7,60', 0, -0.98, 0.3, 0, 0.95);
  ['A', 'B', 'C'].forEach((t, i) => { const n = NICHES[i], d = Math.sign(n.az); label(t, Math.sin(n.az) * radiusAt(n.y) * 0.9 + d * n.r * 1.5, n.y, 0.34, 0, 0.6); });

  // le papier : un pagne indigo quadrillé
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uCut: { value: 0 }, uA: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: U.uTime }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vP;void main(){vP=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: /* glsl */ `varying vec2 vP;uniform vec2 uRes;uniform float uCut,uA,uTime;${GLSL_NOISE}
      void main(){vec2 p=gl_FragCoord.xy;float u=max(26.,uRes.y/34.);vec2 g=abs(fract(p/u)-.5),G=abs(fract(p/(u*5.))-.5);
      float l=smoothstep(.5-1.1/u,.5,max(g.x,g.y))*.05+smoothstep(.5-1.4/(u*5.),.5,max(G.x,G.y))*.11;
      float w=.5+.5*sin(p.x*1.6)*sin(p.y*1.6),n=fbm(vec3(vP*vec2(uRes.x/uRes.y,1.)*3.,2.));
      vec3 c=mix(vec3(.010,.022,.085),vec3(.022,.048,.165),n)*(.86+.14*w)+vec3(.42,.56,1.)*l*.42;
      c*=1.-.55*pow(length(vP-.5)*1.25,2.4);
      float edge=uCut+(fbm(vec3(vP.x*7.,uTime*.5,4.))-.5)*.09*step(.001,uCut);float a=smoothstep(edge-.002,edge+.012,vP.y);
      float seam=exp(-pow((vP.y-edge)*38.,2.))*step(.001,uCut)*step(uCut,1.12);
      gl_FragColor=vec4(mix(c,vec3(1.6,.78,.26),seam),max(a,seam*.9)*uA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); paper.frustumCulled = false; paper.renderOrder = 900;

  // t : 0 à 1 le tracé, 1 à 2 le plan devient réel. ghost : la partie du sapin qui reste à construire, au trait.
  const update = ({ t, ghost, fromY, res, cam, tan }) => {
    const intro = t < 2; paper.visible = intro; group.visible = intro || ghost > 0.01; if (!group.visible) return;
    const draw = smooth(0, 1, t), cut = intro ? smooth(1, 2, t) * 1.2 : 0; geo.instanceCount = intro ? Math.ceil(draw * count) : count;
    paper.material.uniforms.uCut.value = cut; paper.material.uniforms.uRes.value.copy(res); mat.resolution.copy(res); mat.linewidth = Math.max(1.2, res.y / 620);
    mat.uniforms.uCutPx.value = intro ? cut * res.y : 0; mat.uniforms.uFromY.value = intro ? -9 : fromY; mat.opacity = intro ? 1 : ghost;
    group.rotation.y = Math.atan2(cam.position.x - group.position.x, cam.position.z - group.position.z);
    for (const m of tags) m.material.opacity = intro ? clamp((draw - m.userData.at) * 14) * (1 - smooth(1, 1.5, t)) : m.userData.y > fromY ? ghost : 0;
  };
  return { group, paper, update };
}
