import { lerp, smooth, clamp, NICHES, FLOORS } from './math.js';

// La nuit du 24 décembre, de 18 h 45 à minuit. Chaque chapitre est un plan.
// az, el : angle de la caméra · t : point visé · h, w : taille à cadrer
// D / M : zone de l'écran réservée au sujet (cx, cy, largeur, hauteur) en paysage et en portrait
const niche = (i, h) => ({ az: NICHES[i].az, t: null, niche: i, h, w: h });
const R = { D: [0.715, 0.5, 0.52, 0.84], M: [0.5, 0.345, 0.94, 0.56] };
export const SHOTS = [
  { id: 'noel', stage: 5, h: 11.6, w: 8.6, az: 0.12, el: -0.03, t: [0, 5.55, 0], D: [0.7, 0.5, 0.56, 0.9], M: [0.5, 0.355, 0.98, 0.6], grow: 12, gust: 0, lights: 1, night: 0.34, star: 1, time: 18.75 },
  { id: 'harmattan', stage: 0, h: 12.5, w: 11, az: -0.1, el: -0.04, t: [1.2, 5.4, 0], D: [0.62, 0.5, 0.7, 0.86], M: [0.5, 0.38, 1.0, 0.66], grow: -0.6, gust: 1, lights: 0.4, night: 0.26, star: 0, time: 19 },
  { id: 'peches', stage: 1, h: 6.2, w: 12.8, az: -0.04, el: 0.165, t: [2.3, 1.6, -3.5], tM: [2.1, 1.7, -4], wM: 9.8, D: [0.775, 0.55, 0.6, 0.8], M: [0.5, 0.41, 1, 0.6], grow: 2.75, gust: 0.12, lights: 1, night: 0.46, star: 0, time: 19.5 },
  { id: 'porte', stage: 1, h: 8.4, w: 13, az: -0.1, el: 0.0, t: [-38, 3.7, -9], D: [0.735, 0.5, 0.49, 0.86], M: [0.5, 0.36, 1.0, 0.6], grow: 2.75, gust: 0.05, lights: 0.0, night: 0.62, star: 0, time: 20.25 },
  { id: 'abomey', stage: 2, ...niche(0, 2.45), el: 0.1, ...R, grow: 5.0, gust: 0.12, lights: 1, night: 0.72, star: 0, time: 21 },
  { id: 'guera', stage: 3, ...niche(1, 2.2), el: 0.06, ...R, grow: 6.9, gust: 0.12, lights: 1, night: 0.82, star: 0, time: 22 },
  { id: 'amazone', stage: 4, ...niche(2, 1.95), el: 0.02, ...R, grow: 8.6, gust: 0.12, lights: 1, night: 0.9, star: 0, time: 23 },
  { id: 'minuit', stage: 5, h: 4.6, w: 4.2, az: 0.18, el: -0.1, t: [0, 9.75, 0], D: [0.68, 0.52, 0.56, 0.86], M: [0.5, 0.36, 1, 0.6], grow: 12, gust: 0.25, lights: 1.25, night: 1, star: 1, time: 24 },
  { id: 'voeux', stage: 5, h: 12.8, w: 9.8, az: 0.5, el: 0.05, t: [0, 4.85, 0], D: [0.28, 0.42, 0.54, 0.76], M: [0.5, 0.26, 0.98, 0.44], grow: 12, gust: 0.05, lights: 1.35, night: 1, star: 1, time: 24 },
];
for (const s of SHOTS) if (s.niche !== undefined) { const n = NICHES[s.niche]; const r = 0; s.t = [Math.sin(n.az), n.y, Math.cos(n.az)]; s.onNiche = r; }

const KEYS = ['h', 'w', 'az', 'el', 'grow', 'gust', 'lights', 'night', 'star', 'time', 'stage'];
export function storyAt(p, portrait) {
  p = clamp(p, 0, SHOTS.length - 1);
  const i = Math.min(SHOTS.length - 2, Math.floor(p)), a = SHOTS[i], b = SHOTS[i + 1], f = p - i;
  const k = smooth(0.2, 0.86, f), o = { index: Math.round(p), p };
  for (const key of KEYS) o[key] = lerp(a[key], b[key], k);
  if (portrait) o.w = lerp(a.wM || a.w, b.wM || b.w, k);
  const ta = (portrait && a.tM) || a.t, tb = (portrait && b.tM) || b.t; o.t = ta.map((v, j) => lerp(v, tb[j], k));
  const A = portrait ? a.M : a.D, B = portrait ? b.M : b.D; o.region = A.map((v, j) => lerp(v, B[j], k));
  if (i === 0) { o.gust = Math.sin(clamp((f - 0.8) / 0.2) * Math.PI * 0.62) ** 1.4 * 1.05; o.grow = lerp(12, -0.9, smooth(0.86, 0.99, f)); o.star = 1 - smooth(0.82, 0.92, f); o.lights = lerp(1, 0.4, smooth(0.86, 1, f)); }
  if (i === 1) { o.grow = lerp(-0.9, 2.75, smooth(0.42, 0.95, f)); o.gust = lerp(0.97, 0.12, smooth(0.1, 0.6, f)); o.lights = lerp(0.4, 1, smooth(0.5, 0.95, f)); }
  if (i === 2) o.lights = 1 - smooth(0.15, 0.55, f); // le sapin baisse ses lumières
  if (i === 3) { o.lights = smooth(0.4, 0.85, f); o.grow = lerp(2.75, 5, smooth(0.45, 0.9, f)); }
  // le chantier : quand la grue travaille, la caméra recule pour montrer la pose
  const pose = [null, [0.4, 0.9], null, [0.52, 0.97], [0.2, 0.74], [0.2, 0.74], [0.1, 0.5]][i];
  o.build = p >= 1 ? 1 : 0; o.stage = pose ? lerp(a.stage, b.stage, clamp((f - pose[0]) / (pose[1] - pose[0]))) : i === 0 ? 5 : b.stage; o.recul = 0;
  if (i >= 4 && i <= 6) {
    const r = (o.recul = smooth(0.04, 0.3, f) * (1 - smooth(0.66, 0.96, f))), top = Math.min(8.1, FLOORS[a.stage + 1]);
    o.h = lerp(o.h, 9.6, r); o.w = lerp(o.w, portrait ? 6.4 : 8.4, r); o.t = [lerp(o.t[0], 0.5, r), lerp(o.t[1], top + 0.9, r), lerp(o.t[2], 0, r)]; o.el = lerp(o.el, 0.02, r); o.az = lerp(o.az, 0.2, r);
    const R2 = portrait ? [0.5, 0.33, 0.98, 0.62] : [0.72, 0.5, 0.56, 0.94]; o.region = o.region.map((v, j) => lerp(v, R2[j], r));
  }
  if (i === 6) { o.grow = lerp(8.6, 12, smooth(0.1, 0.6, f)); o.star = smooth(0.62, 0.92, f); }
  return o;
}
