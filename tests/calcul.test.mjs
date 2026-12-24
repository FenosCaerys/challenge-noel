import test from 'node:test';
import assert from 'node:assert/strict';
import { creerPoutre, cholesky } from '../src/calcul/poutre.js';
import { controles, creerSapin, verifier, dimensionner, creerEssai, SURFACE, HYP, RAFALE_50 } from '../src/calcul/sapin.js';

const alea = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

test('le code retrouve les solutions exactes de la résistance des matériaux', () => {
  for (const c of controles()) assert.ok(c.ecart < 0.002, `${c.nom} : écart ${(c.ecart * 100).toFixed(4)} %`);
});

test('raffiner le maillage fait converger le tronc conique', () => {
  const L = 8, E = 1e10, r = (z) => 0.12 - 0.01125 * z, I0 = (Math.PI * 0.12 ** 4) / 4, exact = ((500 * L ** 3) / (3 * E * I0)) * 4;
  const e = [4, 8, 16, 32].map((ne) => { const p = creerPoutre({ L, ne, E, rayon: r, masse: () => 40 }), f = new Float64Array(p.n); f[p.n - 2] = 500; return Math.abs(p.statique(f)[p.n - 2] / exact - 1); });
  for (let i = 1; i < e.length; i++) assert.ok(e[i] < e[i - 1] / 4, e.join(' '));
});

test('le moment au pied équilibre le vent', () => {
  const p = creerPoutre({ L: 8, ne: 16, E: 1e10, rayon: () => 0.12, masse: () => 40 }), U = p.statique(p.charge(() => 300));
  assert.ok(Math.abs(p.moment(U, 0) / ((300 * 64) / 2) - 1) < 0.01);
});

test('une poutre trop comprimée est déclarée instable', () => {
  const Pcr = (Math.PI ** 2 * 1e10 * (Math.PI * 0.05 ** 4) / 4) / (4 * 64), avec = (k) => creerPoutre({ L: 8, ne: 16, E: 1e10, rayon: () => 0.05, masse: () => 10, poids: () => k * Pcr }).stable;
  assert.equal(avec(0.99), true); assert.equal(avec(1.01), false); assert.equal(cholesky(Float64Array.from([-1]), 1), null);
});

test('le dimensionnement tient ses promesses, et rien de plus petit ne les tient', () => {
  for (const vent of [40, 80, RAFALE_50, 160]) {
    const d = dimensionner(vent), r = verifier({ vent, ...d }); assert.ok(r.sRupture >= HYP.masseX && r.sRenverse >= HYP.masseX, JSON.stringify([vent, d, r.sRupture, r.sRenverse]));
    if (d.diametre > 12) assert.ok(verifier({ vent, diametre: d.diametre - 0.5, lest: d.lest }).sRupture < HYP.masseX);
    if (d.lest > 0) assert.ok(verifier({ vent, diametre: d.diametre, lest: d.lest - 50 }).sRenverse < HYP.masseX);
  }
});

test('sous turbulence et rafales, le sapin dimensionné ne dépasse jamais la résistance du bois', () => {
  const d = dimensionner(RAFALE_50), e = creerEssai({ vent: RAFALE_50, ...d }, alea()); let pire = 0;
  for (let i = 0; i < 60 * 60; i++) { if (i % 600 === 0) e.rafale(); e.avancer(1 / 60); pire = Math.max(pire, e.sigma); }
  console.log('surface', SURFACE.toFixed(1), 'm²', d, 'statique', (verifier({ vent: RAFALE_50, ...d }).sigma / 1e6).toFixed(1), 'MPa, pic simulé', (pire / 1e6).toFixed(1), 'MPa, f1', creerSapin(d).f1.toFixed(2), 'Hz', 'fleche', verifier({ vent: RAFALE_50, ...d }).fleche.toFixed(2));
  assert.ok(pire > 0 && pire < HYP.rupture);
});
