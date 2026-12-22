// Petits outils et positions, sans dépendance à three.js.
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Le chantier : cinq étages, posés l'un après l'autre par la grue.
export const FLOORS = [0, 2.75, 5.0, 6.9, 8.6, 12], LIFT = 3.4;
export const floorOf = (y) => { let s = 0; while (s < 4 && y >= FLOORS[s + 1]) s++; return s; };
// Où se trouve un élément du sapin (hauteur y) quand « stage » étages sont posés : [échelle, balancement, hauteur restante]
export function pose(y, stage, time = 0) {
  const t = clamp(stage - floorOf(y)), a = smooth(0, 0.07, t), d = clamp((t - 0.14) / 0.76), e = 1 - d * d * (3 - 2 * d);
  return [a, Math.sin(time * 1.2) * 0.1 * e, e * LIFT];
}

// Les trois calebasses-lieux accrochées au sapin, et le vide à garder autour d'elles.
export const NICHES = [
  { key: 'abomey', y: 3.45, az: -0.62, r: 0.95 },
  { key: 'guera', y: 5.45, az: 0.55, r: 0.82 },
  { key: 'amazone', y: 7.15, az: -0.35, r: 0.72 },
];
