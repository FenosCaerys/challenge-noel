// Poutre d'Euler-Bernoulli encastrée en pied, de section circulaire variable, en éléments finis (2 degrés de liberté par nœud :
// déplacement et rotation, fonctions de forme cubiques d'Hermite). Unités SI partout. Aucun import : testable avec `npm test`.

const G = [[-Math.sqrt(3 / 5), 5 / 9], [0, 8 / 9], [Math.sqrt(3 / 5), 5 / 9]]; // Gauss à 3 points sur [-1, 1]

export const zeros = (n) => new Float64Array(n);
export const mult = (A, n, x, out = zeros(n)) => { for (let i = 0; i < n; i++) { let s = 0; for (let j = Math.max(0, i - 3), e = Math.min(n, i + 4); j < e; j++) s += A[i * n + j] * x[j]; out[i] = s; } return out; };

// Cholesky en bande (largeur 3) : null si la matrice n'est pas définie positive, donc si la structure est instable.
export function cholesky(A, n) {
  const L = zeros(n * n);
  for (let i = 0; i < n; i++) for (let j = Math.max(0, i - 3); j <= i; j++) {
    let s = A[i * n + j]; for (let k = Math.max(0, i - 3); k < j; k++) s -= L[i * n + k] * L[j * n + k];
    if (i === j) { if (!(s > 0)) return null; L[i * n + i] = Math.sqrt(s); } else L[i * n + j] = s / L[j * n + j];
  }
  return L;
}
export function resoudre(L, n, b, x = zeros(n)) {
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = Math.max(0, i - 3); k < i; k++) s -= L[i * n + k] * x[k]; x[i] = s / L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let k = i + 1; k < Math.min(n, i + 4); k++) s -= L[k * n + i] * x[k]; x[i] = s / L[i * n + i]; }
  return x;
}

const formes = (t, h) => ({
  N: [1 - 3 * t * t + 2 * t ** 3, h * (t - 2 * t * t + t ** 3), 3 * t * t - 2 * t ** 3, h * (t ** 3 - t * t)],
  D: [(6 * t * t - 6 * t) / h, 1 - 4 * t + 3 * t * t, (6 * t - 6 * t * t) / h, 3 * t * t - 2 * t],
  B: [(12 * t - 6) / h ** 2, (6 * t - 4) / h, (6 - 12 * t) / h ** 2, (6 * t - 2) / h],
});

/**
 * @param L longueur, ne nombre d'éléments, E module d'Young, rayon(z) rayon, masse(z) masse par mètre,
 *        poids(z) effort normal de compression à la cote z (0 pour l'ignorer)
 */
export function creerPoutre({ L, ne = 16, E, rayon, masse, poids = () => 0 }) {
  const n = ne * 2, h = L / ne, K = zeros(n * n), Kel = zeros(n * n), M = zeros(n * n), inertie = (z) => (Math.PI * rayon(z) ** 4) / 4;
  const parGauss = (e, fn) => { for (const [g, w] of G) { const t = (g + 1) / 2; fn(formes(t, h), (e + t) * h, (w * h) / 2); } };
  for (let e = 0; e < ne; e++) parGauss(e, ({ N, D, B }, z, w) => {
    const EI = E * inertie(z), m = masse(z), P = poids(z);
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const i = e * 2 + a - 2, j = e * 2 + b - 2; if (i < 0 || j < 0) continue; // nœud 0 encastré
      Kel[i * n + j] += EI * B[a] * B[b] * w; K[i * n + j] += (EI * B[a] * B[b] - P * D[a] * D[b]) * w; M[i * n + j] += m * N[a] * N[b] * w;
    }
  });
  // charge répartie q(z) en N/m -> forces nodales
  const charge = (q, out = zeros(n)) => { out.fill(0); for (let e = 0; e < ne; e++) parGauss(e, ({ N }, z, w) => { const f = q(z) * w; for (let a = 0; a < 4; a++) { const i = e * 2 + a - 2; if (i >= 0) out[i] += f * N[a]; } }); return out; };
  const en = (U, z) => { const s = Math.min(ne - 1e-9, Math.max(0, z / h)), e = Math.floor(s), { N, D } = formes(s - e, h); let u = 0, r = 0; for (let a = 0; a < 4; a++) { const i = e * 2 + a - 2; if (i >= 0) { u += N[a] * U[i]; r += D[a] * U[i]; } } return [u, r]; };
  const vitesse = (V, z) => en(V, z)[0];
  // moment fléchissant à la cote z, EI·u'' : évalué aux points de Gauss à 2 points de l'élément (superconvergents) puis prolongé
  const moment = (U, z) => { const s = Math.min(ne - 1e-9, Math.max(0, z / h)), e = Math.floor(s), at = (t) => { const { B } = formes(t, h); let k = 0; for (let a = 0; a < 4; a++) { const i = e * 2 + a - 2; if (i >= 0) k += B[a] * U[i]; } return k * E * inertie((e + t) * h); }, g = 0.5 / Math.sqrt(3), A = at(0.5 - g), Bm = at(0.5 + g); return A + ((Bm - A) * (s - e - 0.5 + g)) / (2 * g); };
  const LK = cholesky(K, n);
  // première fréquence propre par itération inverse (quotient de Rayleigh)
  const frequence = () => { if (!LK) return 0; let x = zeros(n).fill(1), w2 = 0; for (let k = 0; k < 40; k++) { const y = resoudre(LK, n, mult(M, n, x)), My = mult(M, n, y), Ky = mult(K, n, y); let a = 0, b = 0; for (let i = 0; i < n; i++) { a += y[i] * Ky[i]; b += y[i] * My[i]; } const w = a / b, s = 1 / Math.sqrt(b); x = y.map((v) => v * s); if (Math.abs(w - w2) < 1e-10 * w) { w2 = w; break; } w2 = w; } return Math.sqrt(w2) / (2 * Math.PI); };
  return { n, ne, h, L, K, M, stable: !!LK, charge, en, vitesse, moment, frequence, statique: (F) => (LK ? resoudre(LK, n, F) : null) };
}

// Intégration temporelle de Newmark (accélération moyenne, inconditionnellement stable), amortissement de Rayleigh calé sur la première fréquence.
export function creerNewmark(p, { dt, amortissement = 0, f1 = p.frequence() }) {
  const { n, K, M } = p, w = 2 * Math.PI * f1, a0 = amortissement * w, a1 = amortissement / w, C = zeros(n * n), Ke = zeros(n * n);
  for (let i = 0; i < n * n; i++) { C[i] = a0 * M[i] + a1 * K[i]; Ke[i] = K[i] + (2 / dt) * C[i] + (4 / dt ** 2) * M[i]; }
  const Lk = cholesky(Ke, n), u = zeros(n), v = zeros(n), a = zeros(n), r = zeros(n), t1 = zeros(n), t2 = zeros(n), un = zeros(n);
  const pas = (F) => {
    for (let i = 0; i < n; i++) { r[i] = (4 / dt ** 2) * u[i] + (4 / dt) * v[i] + a[i]; t2[i] = (2 / dt) * u[i] + v[i]; }
    mult(M, n, r, t1); const c = mult(C, n, t2, r); for (let i = 0; i < n; i++) t1[i] += F[i] + c[i];
    resoudre(Lk, n, t1, un);
    for (let i = 0; i < n; i++) { const vn = (2 / dt) * (un[i] - u[i]) - v[i], an = (4 / dt ** 2) * (un[i] - u[i]) - (4 / dt) * v[i] - a[i]; u[i] = un[i]; v[i] = vn; a[i] = an; }
  };
  const energie = () => { const Ku = mult(K, n, u), Mv = mult(M, n, v); let e = 0; for (let i = 0; i < n; i++) e += 0.5 * (u[i] * Ku[i] + v[i] * Mv[i]); return e; };
  return { u, v, a, pas, energie };
}
