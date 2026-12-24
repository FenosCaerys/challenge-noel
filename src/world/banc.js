// Le banc d'essai : la déformée calculée dans src/calcul est envoyée à la carte graphique, qui plie tout le sapin.
import { U, lerp, clamp, smooth, NOEUDS, PAS_NOEUD } from './common.js';
import { creerEssai } from '../calcul/sapin.js';

export function creerBanc() {
  const essai = creerEssai({ vent: 60, diametre: 20, lest: 2000 }), fil = U.uBend.value; // par nœud : décalage, pente, taux de contrainte, affaissement
  let actif = false, k = 0, rayons = false, chute = 0, casse = 0, tient = 0, tombe = 0;
  const plier = (x, y, out) => { // le même calcul que plie() dans common.js, pour les objets placés depuis JavaScript
    const s = clamp(y / PAS_NOEUD, 0, NOEUDS - 1), i = Math.min(NOEUDS - 2, Math.floor(s)), t = s - i, a = fil[i], b = fil[i + 1], h = PAS_NOEUD, t2 = t * t, t3 = t2 * t;
    const u = (1 - 3 * t2 + 2 * t3) * a.x + h * (t - 2 * t2 + t3) * a.y + (3 * t2 - 2 * t3) * b.x + h * (t3 - t2) * b.y, r = Math.atan(lerp(a.y, b.y, t)), plus = Math.max(0, y - (NOEUDS - 1) * h);
    out.x = u + Math.sin(r) * plus + x * Math.cos(r); out.y = y - lerp(a.w, b.w, t) - x * Math.sin(r) - plus * (1 - Math.cos(r)); return -r;
  };
  const update = (dt) => {
    k += ((actif ? 1 : 0) - k) * Math.min(1, dt * 3); if (!actif && k < 0.002) k = 0; U.uXray.value += ((actif && rayons ? 1 : 0) - U.uXray.value) * Math.min(1, dt * 5);
    if (!actif && !k) { if (chute || casse || fil[NOEUDS - 1].x) { chute = casse = 0; for (const f of fil) f.set(0, 0, 0, 0); } return; }
    if (actif) essai.avancer(dt);
    // l'arbre lâche si la vérification échoue, et se relève dès que les réglages sont bons
    const b = essai.bilan, vrai = b.sRupture < 1, bascule = !vrai && b.sRenverse < 1; tient = vrai ? tient + dt : 0; tombe = bascule ? tombe + dt : 0;
    casse += ((vrai ? smooth(0.5, 1.6, tient) * 1.05 : 0) - casse) * Math.min(1, dt * 7); chute += ((bascule ? smooth(0.6, 2.4, tombe) * 0.34 : 0) - chute) * Math.min(1, dt * 6);
    const zc = 0.8 + (b.ou || 0) + 0.35, borne = vrai ? 0.25 : 1; let u = 0, w = 0, pente = 0;
    for (let i = 0; i < NOEUDS; i++) {
      const y = i * PAS_NOEUD, [eu, er] = essai.forme(y), pli = casse * smooth(zc - 0.3, zc + 0.5, y), r = Math.tan(clamp(Math.atan(er * borne) + pli + chute, -1.35, 1.35));
      if (i) { const m = Math.atan((pente + r) / 2); u += casse > 0.002 || chute > 0.002 ? Math.sin(m) * PAS_NOEUD : 0; w += (1 - Math.cos(m)) * PAS_NOEUD; }
      fil[i].set((casse > 0.002 || chute > 0.002 ? u : eu) * k, r * k, Math.min(1.5, essai.taux(y)), w * k); pente = r;
    }
  };
  return { update, plier, essai, activer: (on) => { actif = on; if (on) { essai.remettre(); tient = tombe = 0; } else rayons = false; }, rayons: (on) => { rayons = on; }, get actif() { return actif; }, get k() { return k; }, get chute() { return chute * k; }, get souffle() { return essai.souffle; } };
}
