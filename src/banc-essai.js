// Panneau du banc d'essai : réglages, mesures en direct, courbe de flèche et note de calcul.
import { verifier, dimensionner, controles, creerSapin, HYP, RAFALE_50, SURFACE } from './calcul/sapin.js';

const $ = (s, r = document) => r.querySelector(s), nb = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '∞');
const longueur = (f) => (f > 5 ? '> 5 m' : f >= 1 ? nb(f, 2) + ' m' : nb(f * 100, 1) + ' cm'), coef = (s) => (s > 99 ? '> 99' : nb(Math.floor(s * 100) / 100, 2)), DUREE = 14;

export function creerPanneau({ monde, sortir }) {
  const el = $('#banc'), toile = $('#banc-courbe'), g = toile.getContext('2d'), entrees = { vent: $('#b-vent'), diametre: $('#b-diametre'), lest: $('#b-lest') }, verdict = $('#banc-verdict'), note = $('#note'), rayons = $('#b-rayons');
  let trace = [], dernier = 0, ouvert = false, echelle = 0.2;
  const etat = () => monde()?.banc.essai;
  const lire = () => Object.fromEntries(Object.entries(entrees).map(([k, e]) => [k, +e.value]));
  const juger = (b) => {
    const [ton, mot] = !b.stable ? ['non', 'Le tronc flambe sous son propre poids.'] : b.sRupture < 1 ? ['non', 'Le tronc casse sous cette rafale.'] : b.sRenverse < 1 ? ['non', 'Le sapin se renverse : il manque du lest.'] : Math.min(b.sRupture, b.sRenverse) < HYP.masseX ? ['juste', `Il tient, mais sous la marge de ${nb(HYP.masseX, 1)}.`] : ['oui', 'Il tient, avec la marge de sécurité.'];
    if (verdict.textContent !== mot) verdict.textContent = mot; el.dataset.verdict = ton;
    $('#m-fleche').textContent = longueur(b.fleche); $('#m-sigma').textContent = nb(b.sigma / 1e6, 1) + ' MPa';
    $('#m-rupture').textContent = coef(b.sRupture); $('#m-renverse').textContent = coef(b.sRenverse); $('#m-freq').textContent = nb(b.f1, 2) + ' Hz'; $('#m-masse').textContent = nb(b.masseTotale / 1000, 2) + ' t';
    $('#m-rupture').parentElement.dataset.ton = b.sRupture < 1 ? 'non' : b.sRupture < HYP.masseX ? 'juste' : 'oui'; $('#m-renverse').parentElement.dataset.ton = b.sRenverse < 1 ? 'non' : b.sRenverse < HYP.masseX ? 'juste' : 'oui';
  };
  const appliquer = () => {
    const r = lire(); $('#o-vent').textContent = nb(r.vent) + ' km/h'; $('#o-diametre').textContent = nb(r.diametre, r.diametre % 1 ? 1 : 0) + ' cm'; $('#o-lest').textContent = nb(r.lest) + ' kg';
    const b = etat()?.regler(r); if (b) juger(b);
  };
  const poser = (r) => { for (const k in r) entrees[k].value = r[k]; appliquer(); };
  Object.values(entrees).forEach((e) => e.addEventListener('input', appliquer));
  $('#b-dimensionner').addEventListener('click', () => { const d = dimensionner(+entrees.vent.value); if (d) poser(d); });
  $('#b-rafale').addEventListener('click', () => etat()?.rafale());
  $('#b-50').addEventListener('click', () => poser({ vent: Math.round(RAFALE_50) }));
  rayons.addEventListener('click', () => { const on = rayons.getAttribute('aria-pressed') !== 'true'; rayons.setAttribute('aria-pressed', on); el.classList.toggle('rayons', on); monde()?.banc.rayons(on); });
  $('#banc-quitter').addEventListener('click', sortir);

  const dessiner = () => {
    if (!ouvert) return; requestAnimationFrame(dessiner); const e = etat(); if (!e) return; const t = e.temps, f = e.fleche;
    if (t - dernier > 1 / 40) { dernier = t; trace.push([t, f]); while (trace.length && trace[0][0] < t - DUREE) trace.shift(); }
    const d = Math.min(2, devicePixelRatio || 1), W = toile.clientWidth, H = toile.clientHeight; if (!W) return; if (toile.width !== Math.round(W * d) || toile.height !== Math.round(H * d)) { toile.width = Math.round(W * d); toile.height = Math.round(H * d); }
    const b = e.bilan, haut = Math.max(0.02, b.stable ? Math.min(b.fleche, 6) : 6, ...trace.map((p) => Math.abs(p[1]))) * 1.2; echelle += (haut - echelle) * 0.08;
    const X = (x) => W - ((t - x) / DUREE) * W, Y = (v) => H - 6 - (v / echelle) * (H - 12);
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineWidth = 1; g.strokeStyle = 'rgb(251 238 214 / .22)'; g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); g.stroke();
    if (b.stable && b.fleche < 6) { g.setLineDash([5, 5]); g.strokeStyle = 'rgb(251 238 214 / .6)'; g.beginPath(); g.moveTo(0, Y(b.fleche)); g.lineTo(W, Y(b.fleche)); g.stroke(); g.setLineDash([]); }
    g.lineWidth = 2; g.lineJoin = 'round'; g.strokeStyle = '#ffb648'; g.beginPath(); trace.forEach(([x, v], i) => (i ? g.lineTo(X(x), Y(v)) : g.moveTo(X(x), Y(v)))); g.stroke();
    $('#m-souffle').textContent = nb(e.souffle) + ' km/h'; $('#m-direct').textContent = nb(Math.abs(f) * 100, 1) + ' cm';
  };

  // --- note de calcul : tout est recalculé à l'ouverture, avec les réglages du moment ---
  const ligne = (...c) => `<tr>${c.map((x, i) => (i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`)).join('')}</tr>`, sci = (v) => (Math.abs(v) >= 0.01 ? nb(v, 4) : v.toExponential(3).replace('.', ',')), pour = (v) => (v < 1e-6 ? '< 0,0001 %' : nb(v * 100, 4) + ' %');
  const rediger = () => {
    const r = lire(), b = verifier(r, creerSapin(r)); $('#note-cas').textContent = `Rafale ${nb(r.vent)} km/h, tronc ${nb(r.diametre, r.diametre % 1 ? 1 : 0)} cm au pied, lest ${nb(r.lest)} kg.`;
    $('#note-resultats').innerHTML = b.stable ? [['Surface exposée au vent', nb(SURFACE, 1) + ' m²'], ['Poussée totale du vent', nb(b.force / 1000, 2) + ' kN'], ['Moment de renversement', nb(b.renverse / 1000, 1) + ' kN·m'], ['Moment stabilisant', nb(b.stabilise / 1000, 1) + ' kN·m'], ['Contrainte maximale', `${nb(b.sigma / 1e6, 1)} MPa, à ${nb(b.ou + HYP.sol, 1)} m du sol`], ['Résistance prise pour le bois', nb(HYP.rupture / 1e6) + ' MPa'], ['Flèche au sommet', longueur(b.fleche)], ['Première fréquence propre', nb(b.f1, 2) + ' Hz']].map((l) => ligne(...l)).join('') : ligne('Stabilité', 'Le tronc flambe : aucun équilibre possible.');
    $('#note-controles').innerHTML = controles().map((c) => ligne(`${c.nom}<small>${c.formule}</small>`, `${sci(c.exact)} ${c.unite}`, `${sci(c.calcul)} ${c.unite}`, pour(c.ecart))).join('');
  };
  $('#b-note').addEventListener('click', () => { rediger(); note.showModal(); note.scrollTop = 0; });
  $('#note-fermer').addEventListener('click', () => note.close());

  return { ouvrir: (on) => { ouvert = on; el.hidden = !on; if (on) { trace = []; dernier = 0; rayons.setAttribute('aria-pressed', false); el.classList.remove('rayons'); appliquer(); requestAnimationFrame(dessiner); } else if (note.open) note.close(); } };
}
