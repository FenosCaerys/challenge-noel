// Le sapin comme ouvrage : tronc fléchi par le vent, vibrations sous turbulence, renversement du pied lesté.
import { creerPoutre, creerNewmark, zeros } from './poutre.js';
import { TREE as F, radiusAt } from '../world/math.js';

export const HYP = {
  E: 10e9, // module d'Young, bois frais (mesures sur épicéa : 5,7 à 18 GPa)
  rupture: 40e6, // résistance en flexion, bois frais (mesures : 23 à 90 MPa)
  rho: 800, // masse volumique du bois vert, kg/m³
  air: 1.17, // air à 28 °C, kg/m³
  houppier: 6, // branches et décorations, kg par m² de surface exposée
  amorti: 0.05, // amortissement interne ; l'amortissement de l'air vient de la vitesse relative
  sol: 0.8, // cote du dessus de la calebasse, où le tronc est encastré
  rayonPied: 1.0, // demi-largeur de l'assise, m
  masseX: 1.5, // coefficient de sécurité visé
  g: 9.81, dt: 1 / 120, Iu: 0.2, pic: 2.5,
};
export const LIMITES = { vent: [0, 160], diametre: [12, 60], lest: [0, 6000] };
export const RAFALE_50 = 32.1 * 3.6; // rafale de période de retour 50 ans à Cotonou, km/h (Gbaguidi et al.)

const L = F.top - HYP.sol, NE = 16;
const profil = (y) => Math.pow(Math.max(y, 0.5) / 10, 0.12); // vitesse selon la hauteur, bord de mer
// Le houppier se profile quand le vent monte : traînée 0,5 par vent faible, environ 0,29 à 20 m/s (surface et Cx réduits), plancher 0,25.
export const trainee = (v) => Math.max(0.25, 0.5 - 0.0105 * Math.abs(v));
const large = (z) => (z + HYP.sol < F.base ? 0 : 2 * radiusAt(z + HYP.sol));
const simpson = (f, a, b, n = 200) => { const h = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2); return (s * h) / 3; };
export const SURFACE = simpson(large, 0, L);

export function creerSapin({ diametre }) {
  const r0 = diametre / 200, rayon = (z) => r0 * (1 - 0.8 * (z / L)), bois = (z) => HYP.rho * Math.PI * rayon(z) ** 2, masse = (z) => bois(z) + HYP.houppier * large(z);
  const cumul = zeros(201); for (let i = 199; i >= 0; i--) cumul[i] = cumul[i + 1] + masse(((i + 0.5) * L) / 200) * (L / 200) * HYP.g;
  const poids = (z) => { const s = Math.min(199.999, (z / L) * 200), i = Math.floor(s); return cumul[i] + (cumul[i + 1] - cumul[i]) * (s - i); };
  const p = creerPoutre({ L, ne: NE, E: HYP.E, rayon, masse, poids }), total = cumul[0] / HYP.g, f1 = p.frequence();
  // pression du vent, vitesse relative à l'arbre en mouvement comprise
  const vent = (v, V = null) => (z) => { const y = z + HYP.sol, rel = v * profil(y) - (V ? p.vitesse(V, z) : 0); return 0.5 * HYP.air * rel * Math.abs(rel) * trainee(rel) * large(z); };
  const contrainte = (U, z) => (4 * Math.abs(p.moment(U, z))) / (Math.PI * rayon(z) ** 3) + poids(z) / (Math.PI * rayon(z) ** 2);
  const pireContrainte = (U) => { let s = 0, ou = 0; for (let i = 0; i < NE; i++) { const c = contrainte(U, i * p.h); if (c > s) { s = c; ou = i * p.h; } } return [s, ou]; };
  return { p, f1, total, vent, contrainte, pireContrainte, rayon };
}

// Calcul statique sous la rafale : ce que l'ouvrage doit supporter.
export function verifier({ vent, diametre, lest }, sapin = creerSapin({ diametre })) {
  const v = vent / 3.6, q = sapin.vent(v), masseTotale = sapin.total + lest;
  if (!sapin.p.stable) return { stable: false, fleche: Infinity, sigma: Infinity, ou: 0, sRupture: 0, sRenverse: 0, f1: 0, masseTotale };
  const U = sapin.p.statique(sapin.p.charge(q)), [sigma, ou] = sapin.pireContrainte(U), fleche = sapin.p.en(U, L)[0];
  const force = simpson(q, 0, L), renverse = simpson((z) => q(z) * (z + HYP.sol), 0, L), stabilise = masseTotale * HYP.g * HYP.rayonPied;
  return { stable: true, U, fleche, sigma, ou, force, renverse, stabilise, f1: sapin.f1, masseTotale, sRupture: HYP.rupture / sigma, sRenverse: renverse > 1 ? stabilise / renverse : Infinity };
}

// Le plus petit tronc (au demi-centimètre) et le plus petit lest (aux 50 kg) qui gardent le coefficient visé.
export function dimensionner(vent, vise = HYP.masseX) {
  let a = LIMITES.diametre[0] * 2, b = LIMITES.diametre[1] * 2; const ok = (d) => verifier({ vent, diametre: d / 2, lest: 0 }).sRupture >= vise;
  if (!ok(b)) return null; while (a < b) { const m = (a + b) >> 1; if (ok(m)) b = m; else a = m + 1; }
  const diametre = b / 2, r = verifier({ vent, diametre, lest: 0 }), manque = (vise * (r.renverse || 0)) / (HYP.g * HYP.rayonPied) - r.masseTotale;
  return { diametre, lest: Math.max(0, Math.ceil(manque / 50) * 50) };
}

// Simulation en temps réel : turbulence (processus d'Ornstein-Uhlenbeck) dont le pic vaut la vitesse demandée, plus une rafale à la demande.
export function creerEssai(reglages = { vent: 60, diametre: 24, lest: 2000 }, alea = Math.random) {
  let r = { ...reglages }, sapin, sim, bilan, x = 0, souffle = 0, t = 0, reste = 0, rafale = -1, sigma = 0, FN; const T = 2.5;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea());
  const bati = () => { const vieux = sim; sapin = creerSapin(r); FN = zeros(sapin.p.n); sim = sapin.p.stable ? creerNewmark(sapin.p, { dt: HYP.dt, amortissement: HYP.amorti, f1: sapin.f1 }) : null; if (vieux && sim) { sim.u.set(vieux.u); sim.v.set(vieux.v); } };
  const regler = (n) => { const d = r.diametre; r = { ...r, ...n }; if (!sapin || d !== r.diametre) bati(); bilan = verifier(r, sapin); return bilan; };
  regler({});
  const avancer = (dt) => {
    reste = Math.min(reste + dt, 0.12);
    while (reste >= HYP.dt) {
      reste -= HYP.dt; t += HYP.dt; x += (-x * HYP.dt) / T + Math.sqrt((2 * HYP.dt) / T) * gauss(); x = Math.max(-HYP.pic, Math.min(HYP.pic, x));
      const V = r.vent / 3.6, moyen = V / (1 + HYP.pic * HYP.Iu); let cible = moyen * (1 + HYP.Iu * x);
      if (rafale >= 0) { rafale += HYP.dt; cible += (V - cible) * 0.5 * (1 - Math.cos((2 * Math.PI * Math.min(rafale, 4)) / 4)); if (rafale >= 4) rafale = -1; }
      souffle += (cible - souffle) * Math.min(1, HYP.dt * 5); if (sim) sim.pas(sapin.p.charge(sapin.vent(souffle, sim.v), FN));
    }
    if (sim) sigma = sapin.pireContrainte(sim.u)[0];
  };
  const forme = (y) => (y <= HYP.sol || !sim ? [0, 0] : sapin.p.en(sim.u, Math.min(L, y - HYP.sol)));
  return { regler, avancer, forme, rafale: () => { rafale = 0; }, remettre: () => { if (sim) { sim.u.fill(0); sim.v.fill(0); sim.a.fill(0); } souffle = 0; x = 0; reste = 0; },
    taux: (y) => (sim && y > HYP.sol && y < F.top - 0.4 ? sapin.contrainte(sim.u, y - HYP.sol) / HYP.rupture : 0),
    get bilan() { return bilan; }, get reglages() { return r; }, get temps() { return t; }, get souffle() { return souffle * 3.6; }, get fleche() { return sim ? sapin.p.en(sim.u, L)[0] : 0; }, get sigma() { return sigma; }, get sapin() { return sapin; } };
}

// Les vérifications de la note de calcul : le code comparé à des solutions exactes connues.
export function controles() {
  const E = 1e10, Lg = 8, r = 0.12, I = (Math.PI * r ** 4) / 4, m = 40, P = 500, q = 300, base = { L: Lg, E, masse: () => m }, cyl = creerPoutre({ ...base, rayon: () => r });
  const pointe = (p) => { const f = zeros(p.n); f[p.n - 2] = P; return p.statique(f)[p.n - 2]; }, r1 = 0.03, cone = creerPoutre({ ...base, rayon: (z) => r + (r1 - r) * (z / Lg) });
  const sim = creerNewmark(cyl, { dt: 1 / 120 }), f = zeros(cyl.n), libre = zeros(cyl.n); f[cyl.n - 2] = P; sim.u.set(cyl.statique(f)); // on lâche le mât fléchi
  sim.pas(libre); const depart = sim.energie(); for (let i = 0; i < 1200; i++) sim.pas(libre);
  return [
    { nom: 'Flèche, force en tête', formule: 'P·L³ / 3EI', exact: (P * Lg ** 3) / (3 * E * I), calcul: pointe(cyl), unite: 'm' },
    { nom: 'Flèche, charge répartie', formule: 'q·L⁴ / 8EI', exact: (q * Lg ** 4) / (8 * E * I), calcul: cyl.en(cyl.statique(cyl.charge(() => q)), Lg)[0], unite: 'm' },
    { nom: 'Flèche, tronc conique', formule: '(P·L³ / 3EI₀)·(r₀/r₁)', exact: ((P * Lg ** 3) / (3 * E * I)) * (r / r1), calcul: pointe(cone), unite: 'm' },
    { nom: 'Première fréquence propre', formule: '1,8751²/2π · √(EI/mL⁴)', exact: (1.875104 ** 2 / (2 * Math.PI)) * Math.sqrt((E * I) / (m * Lg ** 4)), calcul: cyl.frequence(), unite: 'Hz' },
    { nom: 'Énergie après 10 s sans frottement', formule: 'constante', exact: depart, calcul: sim.energie(), unite: 'J' },
  ].map((c) => ({ ...c, ecart: Math.abs(c.calcul / c.exact - 1) }));
}
