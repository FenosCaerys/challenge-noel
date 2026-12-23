// Le signal qu'on peut tourner le sapin : il fait lui-même un quart de tour puis revient, pendant que deux
// flèches de laiton l'entourent sur les côtés. Au premier geste du visiteur, elles s'effacent.
import * as THREE from 'three';
import { smooth, clamp, mergeGeos } from './common.js';

const R = 4.45, Y = 2.05, FROM = 0.75, TO = 1.75, TURN = 3.4; // arcs sur les flancs : rien devant les cadeaux

export function createTurnCue({ reduced = false } = {}) {
  const at = (a) => new THREE.Vector3(Math.sin(a) * R, Y, Math.cos(a) * R);
  const arc = (side) => { // les deux flèches tournent dans le même sens
    const a0 = side * FROM, a1 = side * TO, lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    const parts = []; // tirets de plus en plus épais vers la pointe
    for (let i = 0; i < 7; i++) { const u = lo + (i / 7) * (hi - lo), v = u + (hi - lo) / 7 * 0.62; parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(u), at((u + v) / 2), at(v)]), 8, 0.028 + i * 0.011, 10)); }
    const tip = new THREE.ConeGeometry(0.28, 0.6, 18), dir = at(hi + 0.01).sub(at(hi)).normalize(), p = at(hi + 0.05);
    tip.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); tip.translate(p.x, p.y, p.z); parts.push(tip);
    return mergeGeos(parts);
  };
  const material = new THREE.MeshBasicMaterial({ color: '#fff1cf', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const group = new THREE.Group(); for (const s of [-1, 1]) group.add(new THREE.Mesh(arc(s), material)); group.visible = false;
  let on = false, t = -1, dismissed = false, shown = 0;
  const P = new THREE.Vector3();
  return {
    group,
    set(v) { if (v && !on) t = 0; on = v; },
    dismiss() { dismissed = true; },
    // rend le décalage de caméra du quart de tour ; base : azimut du plan, user : ce que le visiteur a déjà tourné
    update(time, dt, base, user) {
      const want = on && !dismissed ? 1 : 0; shown += (want - shown) * Math.min(1, dt * (reduced ? 60 : 4));
      group.visible = shown > 0.01; material.opacity = shown * (0.78 + (reduced ? 0 : 0.16 * Math.sin(time * 3)));
      group.rotation.y = base + user;
      if (reduced || t < 0) return 0;
      if (on && !dismissed) t += dt; else t += dt * 3; // un geste ou un départ : on revient vite
      const u = clamp((t - 0.6) / TURN); if (u >= 1) { t = -1; return 0; }
      return Math.sin(smooth(0, 1, u) * Math.PI) * 1.3 * (dismissed ? shown : 1);
    },
    // où poser le mot : sous la pointe de la flèche de gauche
    anchor(camera, W, H) { P.copy(at(-FROM)).applyAxisAngle(new THREE.Vector3(0, 1, 0), group.rotation.y).project(camera); return { x: (P.x * 0.5 + 0.5) * W, y: (-P.y * 0.5 + 0.5) * H }; },
  };
}
