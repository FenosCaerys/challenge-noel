// Sculpte le Père Noël du chapitre Cotonou, aux proportions d'un homme, en pièces articulées et colorées.
//   node tools/pere-noel.mjs
import fs from 'node:fs';
import { mesh, visage } from './sculpt.mjs';
import { createNoise3D } from 'simplex-noise';
let s = 11; const noise = createNoise3D(() => ((s = (s * 16807) % 2147483647) / 2147483647));
const { min, max, abs, hypot } = Math, clamp = (x, a, b) => min(b, max(a, x));
const cone = (a, b, r1, r2 = r1) => { const d = b.map((v, i) => v - a[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]], h = clamp((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / l, 0, 1); return hypot(p[0] - d[0] * h, p[1] - d[1] * h, p[2] - d[2] * h) - (r1 + (r2 - r1) * h); }; };
const ell = (c, r) => (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], k = hypot(p[0] / r[0], p[1] / r[1], p[2] / r[2]), q = hypot(p[0] / r[0] ** 2, p[1] / r[1] ** 2, p[2] / r[2] ** 2); return q < 1e-6 ? -min(...r) : k * (k - 1) / q; };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const blend = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
const mir = (f) => (x, y, z) => f(abs(x), y, z), line = (k, p) => blend(k, ...p.slice(1).map((q, i) => cone(p[i].slice(0, 3), q.slice(0, 3), p[i][3], q[3])));
const near = (f, d, amp) => (x, y, z) => { const v = f(x, y, z); return v > d ? v : v + amp(x, y, z); };
const poil = (f, a = 0.045, k = 7) => near(f, 0.3, (x, y, z) => a * noise(x * k, y * k, z * k) + a * 0.5 * noise(x * k * 2.3, y * k * 2.3, z * k * 2.3)); // fourrure
const meche = (f, a = 0.05) => near(f, 0.3, (x, y, z) => a * noise(x * 8 + 1.2 * Math.sin(y * 3), y * 1.7, z * 8) + a * 0.55 * noise(x * 17, y * 3, z * 17)); // barbe
const drap = (f, a = 0.035) => near(f, 0.4, (x, y, z) => a * noise(x * 1.7, y * 1.1, z * 1.7) + a * 0.7 * Math.sin(y * 5 + 3 * noise(x, y * 0.6, z)));
const anneau = (c, u, R, r) => { const l = hypot(...u); u = u.map((v) => v / l); return (x, y, z) => { const e = [x - c[0], y - c[1], z - c[2]], h = e[0] * u[0] + e[1] * u[1] + e[2] * u[2], q = hypot(e[0] - u[0] * h, e[1] - u[1] * h, e[2] - u[2] * h); return hypot(q - R, h) - r; }; };

const ROUGE = [150, 14, 16], BLANC = [236, 228, 214], PEAU = [112, 66, 42], CUIR = [26, 19, 17], OR = [214, 158, 62], JUTE = [128, 88, 50], OEIL = [226, 218, 206], NOIR = [14, 9, 8];
const T = [0, 8.3, 0.12], K = 0.95, v = visage({ homme: true }), tete = (x, y, z) => v((x - T[0]) / K, (y - T[1]) / K, (z - T[2]) / K) * K;
const manteauNu = blend(0.45, ell([0, 6.65, 0], [0.98, 1.05, 0.74]), ell([0, 5.65, 0.2], [1.06, 1.05, 0.92]), mir(ell([0.78, 7.22, 0], [0.46, 0.36, 0.44])), cone([0, 5.2, 0.1], [0, 4, 0.08], 0.98, 1.14));
const manteau = (x, y, z) => { const p = Math.atan2(x, z); return max(drap(manteauNu)(x, y, z) - 0.05 * clamp((5.1 - y) / 1, 0, 1) * Math.sin(p * 11), 3.95 - y); };
const manche = (a, b, c) => drap(blend(0.12, cone(a, b, 0.4, 0.33), cone(b, c, 0.34, 0.27)), 0.045);
const gant = (c, d) => blend(0.06, ell(c, [0.17, 0.2, 0.2]), ...[-1, 0, 1, 2].map((i) => cone([c[0], c[1] + d[1] * 0.1, c[2] + i * 0.085 - 0.04], [c[0] + d[0] * 0.3, c[1] + d[1] * 0.3, c[2] + d[2] * 0.3 + i * 0.07 - 0.04], 0.062, 0.05)), cone([c[0], c[1], c[2] + 0.16], [c[0] - 0.08, c[1] - 0.18, c[2] + 0.26], 0.06, 0.05));
const barbe = meche(blend(0.16, ell([0, 7.55, 0.5], [0.46, 0.44, 0.27]), ell([0, 7.12, 0.62], [0.33, 0.5, 0.24]), mir(ell([0.4, 7.93, 0.28], [0.13, 0.42, 0.24])), mir(ell([0.24, 7.36, 0.52], [0.24, 0.46, 0.22]))), 0.034);

const PIECES = {
  tete: { lo: [-0.95, 6.5, -1], hi: [1.05, 9.85, 1.1], h: 0.03, n: 26000, f: [
    [tete, PEAU], [barbe, BLANC],
    [meche(mir(line(0.05, [[0.03, 8.1, 0.67, 0.055], [0.17, 8.05, 0.66, 0.085], [0.34, 7.94, 0.55, 0.075], [0.46, 7.86, 0.42, 0.03]])), 0.03), BLANC],
    [meche(mir(line(0.03, [[0.07, 8.5, 0.57, 0.02], [0.17, 8.5, 0.55, 0.034], [0.31, 8.4, 0.44, 0.022]])), 0.018), BLANC],
    [meche(blend(0.15, mir(ell([0.42, 8.34, -0.02], [0.1, 0.34, 0.24])), ell([0, 8.15, -0.36], [0.42, 0.5, 0.2])), 0.05), BLANC],
    [poil(ell([0, 8.71, 0.06], [0.58, 0.15, 0.62]), 0.05), BLANC],
    [drap(line(0.2, [[0, 8.78, 0.02, 0.46], [0.02, 9.12, -0.08, 0.37], [0.16, 9.38, -0.26, 0.25], [0.4, 9.32, -0.44, 0.15], [0.6, 9.04, -0.5, 0.09]]), 0.04), ROUGE],
    [poil(ell([0.66, 8.86, -0.5], [0.16, 0.16, 0.16]), 0.04, 9), BLANC]] },
  corps: { lo: [-1.9, 3.7, -2.5], hi: [1.6, 7.95, 1.5], h: 0.055, n: 30000, f: [
    [manteau, ROUGE], [poil((x, y, z) => max(manteauNu(x, y, z) - 0.1, abs(x) - 0.15, -z, 3.95 - y), 0.03), BLANC],
    [poil(anneau([0, 4, 0.08], [0, 1, 0], 1.17, 0.17), 0.05), BLANC], [poil(ell([0, 7.55, 0.02], [0.66, 0.19, 0.6]), 0.05), BLANC],
    [(x, y, z) => max(manteauNu(x, y, z) - 0.13, abs(y - 5.3) - 0.17), CUIR],
    [(x, y, z) => max(abs(z - 1.22) - 0.08, abs(max(abs(x) - 0.27, abs(y - 5.3) - 0.24)) - 0.05), OR],
    [near(blend(0.3, ell([-0.3, 6.15, -1.35], [1.02, 1.25, 0.86]), cone([-0.5, 7.1, -1.05], [-0.68, 7.62, -0.25], 0.42, 0.17), cone([-0.68, 7.62, -0.25], [-0.72, 7.4, 0.55], 0.15, 0.12)), 0.4, (x, y, z) => 0.05 * noise(x * 1.8, y * 1.8, z * 1.8) + 0.035 * Math.sin(Math.atan2(x + 0.4, z + 1.2) * 9) * clamp((y - 6) / 1.4, 0, 1)), JUTE],
    [manche([-0.95, 7.15, 0], [-1.38, 6.22, 0.5], [-0.92, 7.0, 0.74]), ROUGE], [poil(anneau([-0.88, 7.08, 0.75], [0.45, 0.8, 0.2], 0.22, 0.13), 0.04), BLANC],
    [gant([-0.75, 7.34, 0.68], [0.5, 0.3, -0.2]), CUIR]] },
  bras: { lo: [0.4, 4.1, -0.6], hi: [1.8, 7.7, 0.9], h: 0.05, n: 9000, f: [
    [manche([0.95, 7.15, 0], [1.24, 6, -0.06], [1.27, 5.05, 0.26]), ROUGE], [poil(anneau([1.27, 5.02, 0.27], [0.03, -0.95, 0.3], 0.21, 0.13), 0.04), BLANC], [gant([1.26, 4.68, 0.36], [-0.1, -1, 0.1]), CUIR]] },
  cuisse: { lo: [-0.2, 1.9, -0.7], hi: [1.15, 4.9, 0.8], h: 0.055, n: 4000, f: [[drap(cone([0.45, 4.4, 0], [0.47, 2.5, 0.05], 0.5, 0.4), 0.05), ROUGE]] },
  botte: { lo: [-0.15, -0.1, -0.7], hi: [1.15, 2.95, 1.15], h: 0.045, n: 9000, f: [
    [near(blend(0.16, cone([0.47, 2.35, 0.05], [0.47, 0.6, -0.04], 0.38, 0.27), cone([0.47, 0.34, -0.12], [0.5, 0.27, 0.62], 0.27, 0.23)), 0.3, (x, y, z) => 0.022 * Math.sin(y * 9 + 2 * noise(x * 2, y, z * 2)) * clamp((1.5 - y) / 0.6, 0, 1)), CUIR],
    [(x, y, z) => max(cone([0.47, 0.1, -0.14], [0.5, 0.1, 0.64], 0.33, 0.3)(x, 0.1, z), abs(y - 0.09) - 0.08), NOIR], [poil(anneau([0.47, 2.45, 0.05], [0, 1, 0], 0.36, 0.16), 0.05), BLANC]] },
};
// Les Kaléta : à Noël, des enfants masqués dansent dans les rues, avec un tambour.
const enfant = (chemise, jupe, { tambour = false, m = 1 } = {}) => {
  const bras = (a, b, c) => blend(0.08, cone(a, b, 0.2, 0.15), cone(b, c, 0.15, 0.11), ell(c, [0.14, 0.15, 0.14])), g = (p) => [p[0] * m, p[1], p[2]];
  const L = tambour ? [[-0.55, 4.2, 0], [-0.95, 3.3, 0.3], [-0.45, 3.25, 0.95]] : [[-0.55, 4.25, 0], [-1.3, 4.6, 0.15], [-1.35, 5.55, 0.3]], R = tambour ? [[0.55, 4.2, 0], [0.95, 3.35, 0.35], [0.4, 3.6, 1.0]] : [[0.55, 4.25, 0], [1.25, 3.8, 0.2], [1.75, 4.3, 0.45]];
  const jambes = tambour ? [[[-0.28, 2.5, 0], [-0.32, 1.3, 0.05], [-0.34, 0.2, -0.05]], [[0.28, 2.5, 0], [0.34, 1.3, 0.1], [0.38, 0.2, 0]]] : [[[-0.28, 2.5, 0], [-0.5, 1.35, 0.35], [-0.45, 0.2, -0.05]], [[0.28, 2.5, 0], [0.75, 1.75, 0.6], [0.7, 0.75, 0.05]]];
  const f = [
    [blend(0.12, ell([0, 5.25, -0.03], [0.42, 0.5, 0.42]), cone([0, 4.3, 0], [0, 4.9, 0], 0.17, 0.17)), PEAU],
    [blend(0.03, ell([0, 5.27, 0.27], [0.46, 0.58, 0.25]), ell([0, 5.22, 0.55], [0.08, 0.14, 0.1])), [238, 214, 190]],
    [mir(ell([0.17, 5.38, 0.49], [0.1, 0.06, 0.06])), NOIR], [mir(cone([0.07, 5.53, 0.5], [0.29, 5.57, 0.42], 0.03)), NOIR], [ell([0, 4.98, 0.5], [0.17, 0.06, 0.06]), [190, 20, 24]], [mir(ell([0.29, 5.15, 0.43], [0.09, 0.08, 0.05])), [214, 74, 66]],
    [poil(blend(0.1, ell([0, 5.72, -0.02], [0.46, 0.2, 0.48]), ell([0, 5.3, -0.36], [0.4, 0.48, 0.16])), 0.05, 5), jupe],
    [drap(blend(0.25, ell([0, 3.95, 0], [0.54, 0.5, 0.36]), ell([0, 3.2, 0], [0.45, 0.6, 0.34]), mir(cone([0.45, 4.25, 0], [0.75, 4.0, 0.08], 0.22, 0.2))), 0.03), chemise],
    [(x, y, z) => max(cone([0, 2.75, 0], [0, 1.75, 0], 0.5, 0.85)(x, y, z) + 0.07 * Math.sin(Math.atan2(x, z) * 22) + 0.03 * noise(x * 6, y, z * 6), 1.72 + 0.12 * Math.sin(Math.atan2(x, z) * 15) - y), [196, 150, 78]],
    ...[L, R].map((p) => [bras(...p.map(g)), PEAU]), ...jambes.map(([a, b, c]) => [blend(0.06, cone(a, b, 0.24, 0.17), cone(b, c, 0.17, 0.11), cone([c[0], c[1] - 0.06, c[2] - 0.05], [c[0], c[1] - 0.1, c[2] + 0.38], 0.12, 0.09)), PEAU])];
  if (tambour) f.push([(x, y, z) => max(hypot(x, z - 0.95) - 0.46, abs(y - 2.75) - 0.42), [176, 40, 28]], [(x, y, z) => max(hypot(x, z - 0.95) - 0.5, abs(y - 3.17) - 0.06), [238, 222, 186]], [cone([0.4, 3.6, 1.0], [0.05, 3.25, 1.05], 0.045), JUTE], [cone([-0.45, 3.3, 0.95], [-0.05, 3.24, 1.0], 0.045), JUTE]);
  return { lo: [-2, -0.15, -1], hi: [2, 6.2, 1.7], h: 0.05, n: 9000, f };
};
Object.assign(PIECES, { danseur1: enfant([24, 104, 72], [208, 60, 34]), danseur2: enfant([222, 160, 36], [34, 70, 150], { m: -1 }), tambour: enfant([42, 84, 160], [226, 170, 44], { tambour: true }) });
const out = {}; let sommets = 0, octets = 0;
for (const [nom, { lo, hi, h, n, f }] of Object.entries(PIECES)) {
  const tout = (x, y, z) => { let d = 9; for (const [g] of f) d = min(d, g(x, y, z)); return d; }, m = mesh(tout, lo, hi, h, -9, n), nv = m.P.length / 3, b = Buffer.alloc(8 + nv * 12 + m.I.length * 2 + 2);
  b.writeUInt32LE(nv, 0); b.writeUInt32LE(m.I.length, 4);
  for (let i = 0; i < nv; i++) {
    const [x, y, z] = m.P.subarray(i * 3, i * 3 + 3); let d = 9, c = ROUGE; for (const [g, k] of f) { const e = g(x, y, z); if (e < d) { d = e; c = k; } }
    if (c === PEAU) { const q = [abs(x) / K, (y - T[1]) / K, (z - T[2]) / K]; if (hypot(q[0] - 0.165, q[1] - 0.036, q[2] - 0.45) < 0.04) c = NOIR; else if (hypot(q[0] - 0.168, q[1] - 0.028, q[2] - 0.368) < 0.083) c = OEIL; else if (q[1] < -0.265 && q[1] > -0.375 && q[0] < 0.13 && q[2] > 0.44) c = [122, 58, 46]; }
    const ao = (c === BLANC ? 0.62 : 0.32) + (c === BLANC ? 0.38 : 0.68) * (m.A[i] / 255), g = c === JUTE || c === ROUGE ? 1 + 0.12 * noise(x * 6, y * 6, z * 6) : 1;
    for (let j = 0; j < 3; j++) { b.writeInt16LE(Math.round(m.P[i * 3 + j] * 3000), 8 + (i * 3 + j) * 2); b.writeInt8(Math.round(m.N[i * 3 + j] * 127), 8 + nv * 6 + i * 3 + j); b[8 + nv * 9 + i * 3 + j] = clamp(Math.round(c[j] * ao * g), 0, 255); }
  }
  const at = 8 + nv * 12; m.I.forEach((q, i) => b.writeUInt16LE(q, at + i * 2)); out[nom] = b.toString('base64'); sommets += nv; octets += b.length; console.log(nom, nv, m.I.length / 3);
}
fs.writeFileSync(new URL('../public/models/pere-noel.json', import.meta.url), JSON.stringify(out)); console.log(sommets, 'sommets', octets / 1024 | 0, 'Ko');
