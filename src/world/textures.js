import * as THREE from 'three';
import { rand } from './common.js';

// Toutes les textures sont dessinées ici, à la main, sur une toile 2D.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, { repeat, srgb = true } = {}) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(...repeat);
  t.anisotropy = 4;
  return t;
};
const poly = (x, pts) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.fill(); };
const speckle = (x, w, h, n, cols) => { for (let i = 0; i < n; i++) { x.globalAlpha = 0.05 + rand() * 0.14; x.fillStyle = cols[(rand() * cols.length) | 0]; x.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3); } x.globalAlpha = 1; };

// Calebasse pyrogravée : bandes de triangles, losanges et points brûlés au fer.
export function gourd(base = '#a9622a') {
  const W = 1024, H = 512, [c, x] = canvas(W, H);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#6d3512'); g.addColorStop(0.35, base); g.addColorStop(0.7, base); g.addColorStop(1, '#5d2c10');
  x.fillStyle = g; x.fillRect(0, 0, W, H); speckle(x, W, H, 2600, ['#3b1a08', '#e0a15a']);
  const burnt = '#26100a', cream = '#f0cf95';
  const line = (y, w, col) => { x.fillStyle = col; x.fillRect(0, y, W, w); };
  const tri = (y, h, n, up, col) => { x.fillStyle = col; const s = W / n; for (let i = 0; i < n; i++) poly(x, up ? [[i * s, y + h], [(i + 1) * s, y + h], [(i + 0.5) * s, y]] : [[i * s, y], [(i + 1) * s, y], [(i + 0.5) * s, y + h]]); };
  tri(96, 44, 24, true, burnt); line(142, 8, cream); line(154, 4, burnt);
  const n = 12, s = W / n, cy = 236, hh = 62;
  for (let i = 0; i < n; i++) {
    const mx = (i + 0.5) * s;
    x.fillStyle = burnt; poly(x, [[mx - s * 0.48, cy], [mx, cy - hh], [mx + s * 0.48, cy], [mx, cy + hh]]);
    x.fillStyle = i % 2 ? '#c8752f' : cream; poly(x, [[mx - s * 0.28, cy], [mx, cy - hh * 0.6], [mx + s * 0.28, cy], [mx, cy + hh * 0.6]]);
    x.fillStyle = burnt; x.beginPath(); x.arc(mx, cy, 9, 0, 7); x.fill();
    for (const d of [-1, 1]) for (let k = 0; k < 3; k++) { x.fillStyle = cream; x.beginPath(); x.arc(i * s + (k - 1) * 11, cy + d * (44 - Math.abs(k - 1) * 13), 3.4, 0, 7); x.fill(); }
  }
  line(314, 4, burnt); line(322, 8, cream); tri(332, 40, 24, false, burnt);
  for (let i = 0; i < 48; i++) { x.fillStyle = burnt; x.beginPath(); x.arc((i + 0.5) * W / 48, 400, 5, 0, 7); x.fill(); }
  return tex(c);
}

// Cauri : moitié gauche = face fendue et ses dents, moitié droite = dos bombé.
export function cauri() {
  const S = 256, [c, x] = canvas(S * 2, S);
  const g = x.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S * 0.56);
  g.addColorStop(0, '#f6e6cb'); g.addColorStop(0.55, '#fff6e4'); g.addColorStop(1, '#e8c48e');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const m = x.createRadialGradient(S * 1.5, S / 2, 8, S * 1.5, S / 2, S * 0.55);
  m.addColorStop(0, '#fffaf0'); m.addColorStop(0.7, '#f7e3bf'); m.addColorStop(1, '#dcae72');
  x.fillStyle = m; x.fillRect(S, 0, S, S);
  const slit = (w) => { x.beginPath(); x.moveTo(S * 0.5, S * 0.1); x.bezierCurveTo(S * (0.5 + w), S * 0.3, S * (0.47 + w), S * 0.7, S * 0.52, S * 0.9); x.bezierCurveTo(S * (0.47 - w), S * 0.7, S * (0.5 - w), S * 0.3, S * 0.5, S * 0.1); };
  x.fillStyle = '#b98149'; slit(0.12); x.fill();
  x.fillStyle = '#3a1a0c'; slit(0.07); x.fill();
  x.lineCap = 'round';
  for (let i = 0; i < 13; i++) {
    const y = S * (0.19 + i * 0.052), w = S * 0.05 * Math.sin(((i + 1.5) / 15) * Math.PI) + 3;
    x.strokeStyle = '#fff3dc'; x.lineWidth = 6;
    for (const d of [-1, 1]) { x.beginPath(); x.moveTo(S * 0.5 + d * w * 0.55, y); x.lineTo(S * 0.5 + d * (w + 13), y - 2); x.stroke(); }
  }
  return tex(c);
}

// Trois pagnes originaux pour les cadeaux et les boules.
export function pagne(kind) {
  const S = 512, [c, x] = canvas(S, S);
  if (kind === 0) { // indigo, coquillages blancs
    x.fillStyle = '#1d2f66'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const X = i * 128 + 64, Y = j * 128 + 64; x.save(); x.translate(X, Y); x.rotate((i + j) % 2 ? 0.8 : -0.8);
      x.fillStyle = '#e9b13b'; x.beginPath(); x.ellipse(0, 0, 50, 38, 0, 0, 7); x.fill();
      x.fillStyle = '#f8ecd2'; x.beginPath(); x.ellipse(0, 0, 38, 27, 0, 0, 7); x.fill();
      x.fillStyle = '#1d2f66'; x.beginPath(); x.ellipse(0, 0, 31, 5, 0, 0, 7); x.fill();
      for (let k = -3; k < 4; k++) x.fillRect(k * 8 - 1.5, -11, 3, 22);
      x.restore();
      x.fillStyle = '#d6402c'; x.beginPath(); x.arc(i * 128, j * 128, 9, 0, 7); x.fill();
    }
  } else if (kind === 1) { // rouge latérite, éventails jaunes
    x.fillStyle = '#b3261e'; x.fillRect(0, 0, S, S);
    for (let j = 0; j < 5; j++) for (let i = -1; i < 5; i++) {
      const X = i * 128 + (j % 2 ? 64 : 0) + 64, Y = j * 102 + 96;
      [['#f4c430', 62], ['#7c1410', 50], ['#f3e3bd', 38], ['#0f6b45', 26], ['#f4c430', 12]].forEach(([col, r]) => { x.fillStyle = col; x.beginPath(); x.arc(X, Y, r, Math.PI, 0); x.fill(); });
    }
  } else { // vert profond, chevrons
    x.fillStyle = '#0c5a3c'; x.fillRect(0, 0, S, S);
    for (let j = -1; j < 9; j++) { x.strokeStyle = ['#f4c430', '#f3e3bd', '#d6402c'][(j + 3) % 3]; x.lineWidth = 12; x.beginPath(); for (let i = 0; i <= 8; i++) x.lineTo(i * 64, j * 64 + (i % 2 ? 40 : 0)); x.stroke(); }
    for (let i = 0; i < 64; i++) { x.fillStyle = '#f3e3bd'; x.beginPath(); x.arc((i % 8) * 64 + 32, ((i / 8) | 0) * 64 + 52, 4, 0, 7); x.fill(); }
  }
  return tex(c);
}

// Emblèmes à la manière des bas-reliefs d'Abomey : lion, buffle, requin, cauri.
const ICONS = {
  lion(x) { x.fillStyle = '#e8a92f'; x.beginPath(); x.ellipse(54, 66, 30, 15, 0, 0, 7); x.fill(); for (const p of [30, 42, 66, 78]) x.fillRect(p - 4, 72, 9, 26); x.beginPath(); x.arc(88, 48, 19, 0, 7); x.fill(); x.fillStyle = '#8c2f16'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; x.beginPath(); x.arc(88 + Math.cos(a) * 19, 48 + Math.sin(a) * 19, 5, 0, 7); x.fill(); } x.fillStyle = '#1c0d08'; x.fillRect(82, 42, 5, 5); x.fillRect(93, 42, 5, 5); x.fillRect(82, 54, 15, 4); x.strokeStyle = '#e8a92f'; x.lineWidth = 6; x.beginPath(); x.moveTo(26, 60); x.quadraticCurveTo(6, 44, 16, 24); x.stroke(); },
  buffle(x) { x.fillStyle = '#2b2320'; x.beginPath(); x.ellipse(52, 62, 34, 21, 0, 0, 7); x.fill(); for (const p of [28, 40, 64, 76]) x.fillRect(p - 5, 74, 10, 26); x.beginPath(); x.ellipse(92, 60, 15, 18, 0.3, 0, 7); x.fill(); x.strokeStyle = '#f3e3bd'; x.lineWidth = 7; x.beginPath(); x.moveTo(82, 46); x.quadraticCurveTo(70, 22, 92, 18); x.moveTo(100, 46); x.quadraticCurveTo(118, 28, 104, 14); x.stroke(); x.fillStyle = '#d6402c'; x.fillRect(92, 54, 6, 6); },
  requin(x) { x.fillStyle = '#35618c'; x.beginPath(); x.moveTo(10, 62); x.quadraticCurveTo(56, 22, 116, 58); x.quadraticCurveTo(60, 92, 10, 62); x.fill(); poly(x, [[56, 40], [70, 14], [80, 44]]); poly(x, [[18, 62], [0, 36], [6, 62], [0, 88]]); poly(x, [[62, 76], [54, 102], [80, 74]]); x.fillStyle = '#f3e3bd'; x.beginPath(); x.arc(98, 54, 5, 0, 7); x.fill(); poly(x, [[112, 62], [92, 66], [96, 72]]); },
  cauri(x) { x.fillStyle = '#f7e9cd'; x.beginPath(); x.ellipse(60, 60, 30, 42, 0, 0, 7); x.fill(); x.fillStyle = '#5a2410'; x.beginPath(); x.ellipse(60, 60, 6, 34, 0, 0, 7); x.fill(); for (let k = -5; k < 6; k++) x.fillRect(48, 60 + k * 6 - 1, 24, 2.5); },
};
export function relief(name, bg = '#6f1d12') {
  const [c, x] = canvas(128, 128);
  x.fillStyle = '#d99a52'; x.fillRect(0, 0, 128, 128); x.fillStyle = bg; x.fillRect(9, 9, 110, 110);
  x.save(); x.translate(4, 6); ICONS[name](x); x.restore(); return tex(c);
}

export function thatch() {
  const [c, x] = canvas(256, 256); x.fillStyle = '#7a5427'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { x.strokeStyle = ['#c79a50', '#5a3916', '#a97c39', '#3e260e'][(rand() * 4) | 0]; x.globalAlpha = 0.6; x.lineWidth = 1 + rand(); const X = rand() * 256, Y = rand() * 256; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + rand() * 6 - 3, Y + 18 + rand() * 22); x.stroke(); }
  x.globalAlpha = 0.35; x.fillStyle = '#24140a'; for (let i = 0; i < 5; i++) x.fillRect(0, i * 52 + 44, 256, 8); x.globalAlpha = 1;
  return tex(c, { repeat: [2, 1] });
}

export function earth(col = '#a0482a') {
  const [c, x] = canvas(256, 256); x.fillStyle = col; x.fillRect(0, 0, 256, 256); speckle(x, 256, 256, 3000, ['#5e2413', '#d88a57', '#7d3219']); return tex(c);
}

// Frise de la Porte du Non-Retour : deux files de silhouettes, sobres, sans visage.
export function frieze() {
  const W = 1024, H = 256, [c, x] = canvas(W, H);
  x.fillStyle = '#84402a'; x.fillRect(0, 0, W, H); speckle(x, W, H, 5000, ['#6d2c18', '#c37a50']);
  const man = (X, Y, s, d) => {
    x.save(); x.translate(X, Y); x.scale(d * s, s); x.fillStyle = '#b57e54';
    x.beginPath(); x.arc(4, -66, 9, 0, 7); x.fill();
    x.beginPath(); x.moveTo(-9, -54); x.quadraticCurveTo(2, -60, 11, -52); x.lineTo(8, -24); x.lineTo(-8, -24); x.fill();
    x.lineWidth = 7; x.lineCap = 'round'; x.strokeStyle = '#b57e54';
    x.beginPath(); x.moveTo(-4, -26); x.lineTo(-12, 0); x.moveTo(4, -26); x.lineTo(12, -2); x.moveTo(4, -48); x.lineTo(20, -38); x.stroke(); x.restore();
  };
  for (let i = 0; i < 11; i++) { man(40 + i * 42, 196, 1.25, 1); man(W - 40 - i * 42, 196, 1.25, -1); }
  x.strokeStyle = '#4a1d10'; x.lineWidth = 4; for (const [a, b] of [[60, 486], [540, 964]]) { x.beginPath(); for (let X = a; X < b; X += 42) { x.moveTo(X, 150); x.quadraticCurveTo(X + 21, 162, X + 42, 150); } x.stroke(); }
  x.fillStyle = '#e8c79a'; x.fillRect(0, 222, W, 6); x.fillRect(0, 24, W, 6);
  return tex(c);
}

// Filet : mailles nouées sur fond transparent.
export function net() {
  const S = 256, [c, x] = canvas(S, S); x.strokeStyle = '#e6cfa0'; x.lineWidth = 3.2;
  for (let i = -8; i <= 16; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + S, S); x.moveTo(i * 32, 0); x.lineTo(i * 32 - S, S); x.stroke(); }
  x.fillStyle = '#f6e6c2'; for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) if ((i + j) % 2 === 0) { x.beginPath(); x.arc(i * 16, j * 16, 3.4, 0, 7); x.fill(); }
  return tex(c, { repeat: [5, 2.5] });
}

// Flancs peints des pirogues.
export function hull(a, b, d) {
  const W = 1024, H = 128, [c, x] = canvas(W, H);
  x.fillStyle = a; x.fillRect(0, 0, W, H); x.fillStyle = b; x.fillRect(0, 0, W, 34); x.fillStyle = d; x.fillRect(0, 34, W, 8);
  for (let i = 0; i < 22; i++) { x.fillStyle = i % 2 ? d : '#f5ead2'; poly(x, [[i * 47, 74], [i * 47 + 23, 52], [i * 47 + 47, 74], [i * 47 + 23, 96]]); x.fillStyle = b; x.beginPath(); x.arc(i * 47 + 23, 74, 7, 0, 7); x.fill(); }
  speckle(x, W, H, 5000, ['#2a1712', '#d8b98c', '#000']); return tex(c);
}

export function backdrop(top, mid, low, disc) {
  const [c, x] = canvas(256, 256), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, low); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  if (disc) { const h = x.createRadialGradient(disc[0], disc[1], disc[2] * 0.6, disc[0], disc[1], disc[2] * 4); h.addColorStop(0, disc[3] + '88'); h.addColorStop(1, disc[3] + '00'); x.fillStyle = h; x.fillRect(0, 0, 256, 256); x.fillStyle = disc[3]; x.globalAlpha = 0.85; x.beginPath(); x.arc(disc[0], disc[1], disc[2], 0, 7); x.fill(); x.globalAlpha = 1; }
  return tex(c);
}

export function glowSprite() {
  const [c, x] = canvas(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,.75)'); g.addColorStop(0.35, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c);
}

// Peinture de chantier : fine, écaillée aux angles, tachée de latérite.
export function paint() {
  const S = 256, [c, x] = canvas(S, S); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) { x.globalAlpha = 0.05 + rand() * 0.16; x.fillStyle = ['#7a4a20', '#3a2414', '#c98a4a', '#d8d0c0'][(rand() * 4) | 0]; x.beginPath(); x.ellipse(rand() * S, rand() * S, 1 + rand() * 9, 1 + rand() * 3, rand() * 3, 0, 7); x.fill(); }
  for (let i = 0; i < 26; i++) { x.globalAlpha = 0.16; x.fillStyle = '#5b2d12'; const X = rand() * S; x.fillRect(X, rand() * S, 1 + rand() * 2, 20 + rand() * 60); } x.globalAlpha = 1; return tex(c);
}

// Cote de plan, écrite en chasse fixe.
export function label(txt) {
  const [c, x] = canvas(16, 16); const f = '500 60px "Martian Mono Variable", ui-monospace, monospace'; x.font = f; const w = Math.ceil(x.measureText(txt).width) + 16; c.width = w; c.height = 88; x.font = f; x.fillStyle = '#fff0d4'; x.textBaseline = 'middle'; x.fillText(txt, 8, 46);
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return { map: t, ratio: w / 88 };
}

export function wood(base = '#7b4e2b') {
  const S = 256, [c, x] = canvas(S, S); x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { x.globalAlpha = 0.1 + rand() * 0.2; x.strokeStyle = ['#3b2110', '#a8764a', '#55301a'][(rand() * 3) | 0]; x.lineWidth = 0.6 + rand() * 1.8; const X = rand() * S; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + rand() * 10 - 5, S * 0.3, X + rand() * 10 - 5, S * 0.7, X + rand() * 6 - 3, S); x.stroke(); }
  for (let i = 0; i < 3; i++) { const X = rand() * S, Y = rand() * S; for (let r = 11; r > 1; r -= 2.4) { x.globalAlpha = 0.35; x.strokeStyle = '#2c170b'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(X, Y, r * 0.6, r, 0, 0, 7); x.stroke(); } } x.globalAlpha = 1; return tex(c);
}
