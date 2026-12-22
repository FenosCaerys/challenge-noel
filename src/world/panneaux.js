import * as THREE from 'three';
import { rand, clamp, smooth, mergeGeos, tint } from './common.js';
import * as T from './textures.js';

// Les panneaux du chantier. Chacun porte une seule information et la forme de vrai panneau qui lui va :
// planches peintes, flèches routières, afficheur à diodes, plaque émaillée, bâche à œillets.
const STENCIL = '"Big Shoulders Stencil Variable", Impact, sans-serif', WIDE = '"Mountains of Christmas", cursive', MONO = '"Martian Mono Variable", monospace', TEXT = '"Host Grotesk Variable", sans-serif';
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.textBaseline = 'alphabetic'; return [c, x]; };
const map = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const fit = (x, txt, weight, size, fam, max) => { let s = size; do { x.font = `${weight} ${s}px ${fam}`; s -= 2; } while (x.measureText(txt).width > max && s > 12); return s + 2; };
const put = (x, txt, X, Y, weight, size, fam, col, max = 9999, align = 'left') => { const s = fit(x, txt, weight, size, fam, max); x.fillStyle = col; x.textAlign = align; x.fillText(txt, X, Y); return s; };
const wear = (x, w, h, n, dust = '#a4572b') => { // poussière, éclats et coulures
  for (let i = 0; i < n; i++) { x.globalAlpha = 0.04 + rand() * 0.12; x.fillStyle = [dust, '#3a1c0e', '#e9cfa6'][(rand() * 3) | 0]; x.beginPath(); x.ellipse(rand() * w, rand() * h, 1 + rand() * 7, 1 + rand() * 3, rand() * 3, 0, 7); x.fill(); }
  const g = x.createLinearGradient(0, h * 0.62, 0, h); g.addColorStop(0, 'rgba(150,72,34,0)'); g.addColorStop(1, 'rgba(150,72,34,.42)'); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, w, h);
};
const bolt = (x, X, Y, r = 13) => { const g = x.createRadialGradient(X - r * 0.3, Y - r * 0.3, 1, X, Y, r); g.addColorStop(0, '#f3efe8'); g.addColorStop(0.7, '#8d867d'); g.addColorStop(1, '#3c3733'); x.fillStyle = 'rgba(40,20,10,.35)'; x.beginPath(); x.arc(X + 3, Y + 4, r + 2, 0, 7); x.fill(); x.fillStyle = g; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.strokeStyle = '#3c3733'; x.lineWidth = 3; x.beginPath(); x.moveTo(X - r * 0.55, Y - r * 0.2); x.lineTo(X + r * 0.55, Y + r * 0.2); x.stroke(); x.fillStyle = 'rgba(120,58,24,.4)'; x.fillRect(X - 2, Y + r, 4, 26 + rand() * 22); };
const star = (x, X, Y, r, col, n = 8) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, k = i % 2 ? r * 0.42 : i % 4 ? r * 0.72 : r; x.lineTo(X + Math.cos(a) * k, Y + Math.sin(a) * k); } x.closePath(); x.fill(); };

function planches() { // panneau de chantier en planches
  const W = 1280, H = 960, [c, x] = sheet(W, H), cream = '#f1e4c8', ink = '#2a1510', red = '#a52a1a', n = 6, h = H / n;
  for (let i = 0; i < n; i++) { x.fillStyle = ['#efe0c0', '#e8d6b2', '#f3e6ca'][i % 3]; x.fillRect(0, i * h, W, h - 5); for (let k = 0; k < 60; k++) { x.globalAlpha = 0.07 + rand() * 0.1; x.strokeStyle = '#6b3d1c'; x.lineWidth = 1 + rand() * 2; const y = i * h + rand() * h; x.beginPath(); x.moveTo(rand() * W * 0.5, y); x.bezierCurveTo(W * 0.3, y + rand() * 12 - 6, W * 0.6, y + rand() * 12 - 6, W * (0.6 + rand() * 0.4), y); x.stroke(); } x.globalAlpha = 1; x.fillStyle = '#1e0f08'; x.fillRect(0, (i + 1) * h - 5, W, 5); }
  x.fillStyle = red; x.fillRect(0, 0, W, 208); put(x, 'CHANTIER OUVERT AU PUBLIC', W / 2, 150, 800, 132, STENCIL, cream, W - 120, 'center');
  put(x, 'UN SAPIN,', 74, 360, 800, 158, STENCIL, ink, 640); put(x, 'CINQ ÉTAGES', 74, 500, 800, 158, STENCIL, ink, 670);
  [['Ouvrage', 'Noël sous l’harmattan'], ['Codé par', 'Alan OROU N’GOBI'], ['Livraison', 'ce soir, à minuit']].forEach(([a, b], i) => { const y = 590 + i * 160 - (i ? 0 : 0); if (i) { x.fillStyle = 'rgba(42,21,16,.55)'; } put(x, a, 74, y, 500, 38, MONO, red); put(x, b, 366, y + 5, 700, 66, TEXT, ink, 850); });
  // deux pictogrammes : chute de poussière dorée, casque de fête
  x.lineJoin = 'round'; x.fillStyle = '#1c100b'; x.strokeStyle = '#1c100b'; x.lineWidth = 22; const tri = (X, Y, r) => { x.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.0944; x.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } x.closePath(); };
  tri(928, 430, 122); x.stroke(); x.fill(); x.fillStyle = '#f4b81f'; tri(928, 430, 104); x.fill(); star(x, 928, 424, 46, '#1c100b'); for (let i = 0; i < 9; i++) { x.fillStyle = '#1c100b'; x.beginPath(); x.arc(884 + (i % 5) * 22, 474 + ((i * 7) % 3) * 9, 3.6, 0, 7); x.fill(); }
  x.fillStyle = '#1d4f91'; x.beginPath(); x.arc(1128, 408, 98, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(1128, 432, 34, 0, 7); x.fill(); x.beginPath(); x.moveTo(1078, 416); x.quadraticCurveTo(1082, 348, 1132, 344); x.quadraticCurveTo(1180, 350, 1180, 416); x.closePath(); x.fill(); x.fillRect(1066, 410, 126, 13); x.beginPath(); x.moveTo(1112, 352); x.quadraticCurveTo(1150, 318, 1182, 356); x.lineTo(1160, 352); x.fill(); x.beginPath(); x.arc(1186, 362, 11, 0, 7); x.fill();
  wear(x, W, H, 900); for (const [X, Y] of [[36, 36], [W - 36, 36], [36, H - 44], [W - 36, H - 44], [36, H / 2], [W - 36, H / 2]]) bolt(x, X, Y); return c;
}
function fleche(lieu, nom, dates, bg, dir) { // lame de signalisation
  const W = 1280, H = 400, [c, x] = sheet(W, H), l = dir > 0 ? 66 : 208, room = W - 290; x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#f7eedc'; x.lineWidth = 12; x.lineJoin = 'round'; const e = 150, m = 26; x.beginPath(); const P = [[m, m], [W - e, m], [W - m * 1.4, H / 2], [W - e, H - m], [m, H - m]]; P.forEach(([a, b], i) => { const X = dir > 0 ? a : W - a; i ? x.lineTo(X, b) : x.moveTo(X, b); }); x.closePath(); x.stroke();
  put(x, lieu, l, 112, 500, 40, MONO, '#f7eedc', room); put(x, nom, l, 236, 700, 150, WIDE, '#fff8e8', room); put(x, dates, l, 326, 600, 62, TEXT, '#ffd98a', room); wear(x, W, H, 500); bolt(x, W / 2 - 60, 58, 11); bolt(x, W / 2 - 60, H - 58, 11); bolt(x, W / 2 + 60, 58, 11); bolt(x, W / 2 + 60, H - 58, 11); return c;
}
function diodes(lines) { // matrice de points : on dessine petit, on lit les pixels, on allume les diodes
  const w = 196, h = 88, [, s] = sheet(w, h), k = 7, [c, x] = sheet(w * k, h * k); s.fillStyle = '#000'; s.fillRect(0, 0, w, h);
  for (const [txt, y, size, col, weight] of lines) { put(s, txt, w / 2, y, weight, size, TEXT, col, w - 8, 'center'); }
  const d = s.getImageData(0, 0, w, h).data; x.fillStyle = '#0a0605'; x.fillRect(0, 0, c.width, c.height);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 4, a = Math.max(d[o], d[o + 1], d[o + 2]) / 255, on = a > 0.36; x.fillStyle = on ? `rgb(${d[o] / a | 0},${d[o + 1] / a | 0},${d[o + 2] / a | 0})` : '#1c100b'; x.beginPath(); x.arc((i + 0.5) * k, (j + 0.5) * k, on ? 3.3 : 2.2, 0, 7); x.fill(); }
  return c;
}
function plaque() { // petite plaque sous l'afficheur
  const [c, x] = sheet(1280, 190); x.fillStyle = '#f3e8d0'; x.fillRect(0, 0, 1280, 190); x.strokeStyle = '#2a1510'; x.lineWidth = 8; x.strokeRect(18, 18, 1244, 154); put(x, 'Services publics numériques', 640, 92, 750, 60, TEXT, '#2a1510', 1160, 'center'); put(x, 'New York, 21 septembre 2026', 640, 148, 500, 34, MONO, '#a52a1a', 1160, 'center'); wear(x, 1280, 190, 160); return c;
}
function email() { // médaillon émaillé
  const S = 1100, [c, x] = sheet(S, S), m = S / 2; const g = x.createRadialGradient(m - 160, m - 200, 60, m, m, m); g.addColorStop(0, '#1f6b4d'); g.addColorStop(1, '#0b3a2a'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  x.strokeStyle = '#f0c46a'; x.lineWidth = 9; x.beginPath(); x.arc(m, m, 486, 0, 7); x.stroke(); x.lineWidth = 4; x.beginPath(); x.arc(m, m, 372, 0, 7); x.stroke();
  const arc = (txt, r, a0, fam, size, weight, col, flip) => { x.font = `${weight} ${size}px ${fam}`; x.fillStyle = col; x.textAlign = 'center'; const gap = size * 0.07, ws = [...txt].map((k) => x.measureText(k).width + gap), tot = ws.reduce((a, b) => a + b, 0); let a = a0 - (flip ? -1 : 1) * tot / r / 2; [...txt].forEach((k, i) => { const h = ws[i] / r / 2; a += flip ? -h : h; x.save(); x.translate(m + Math.cos(a) * r, m + Math.sin(a) * r); x.rotate(a + (flip ? -1 : 1) * Math.PI / 2); x.fillText(k, 0, flip ? size * 0.35 : size * 0.35); x.restore(); a += flip ? -h : h; }); };
  arc('EXPO UNIVERSELLE OSAKA 2025', 430, -Math.PI / 2, STENCIL, 88, 800, '#ffe9bd', false); arc('PAVILLON DU BÉNIN', 430, Math.PI / 2, STENCIL, 80, 800, '#ffe9bd', true); star(x, m - 428, m + 60, 30, '#f0c46a'); star(x, m + 428, m + 60, 30, '#f0c46a');
  put(x, 'OR', m, m + 66, 700, 380, WIDE, '#ffd277', 560, 'center'); put(x, 'conception d’exposition', m, m + 152, 650, 54, TEXT, '#fff3da', 600, 'center'); put(x, 'pavillons partagés', m, m + 214, 500, 34, MONO, '#d9e7c9', 560, 'center'); put(x, '12 octobre 2025', m, m - 212, 500, 32, MONO, '#d9e7c9', 560, 'center');
  x.globalAlpha = 0.16; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(m - 150, m - 260, 330, 120, -0.5, 0, 7); x.fill(); x.globalAlpha = 1; for (const [X, Y, r] of [[m + 380, m + 330, 26], [m - 402, m + 300, 18], [m + 60, m + 492, 22]]) { x.fillStyle = '#2b1a12'; x.beginPath(); for (let i = 0; i < 9; i++) x.lineTo(X + Math.cos(i * 0.7) * r * (0.6 + rand() * 0.5), Y + Math.sin(i * 0.7) * r * (0.6 + rand() * 0.5)); x.fill(); } return c;
}
function bache() { // bâche tendue, bordée de pagne
  const W = 1280, H = 860, [c, x] = sheet(W, H); x.fillStyle = '#e9a21b'; x.fillRect(0, 0, W, H);
  const p = T.pagne(1).image; for (const y of [0, H - 104]) { x.save(); x.beginPath(); x.rect(0, y, W, 104); x.clip(); for (let i = 0; i < 6; i++) x.drawImage(p, i * 256, y - 20, 256, 256); x.restore(); x.fillStyle = '#2a1510'; x.fillRect(0, y ? y - 7 : 104, W, 7); }
  put(x, 'AFRICA TOURISM AWARDS 2026', W / 2, 176, 600, 42, MONO, '#5c1a0e', W - 160, 'center'); put(x, 'DESTINATION', W / 2, 366, 800, 196, STENCIL, '#2a1510', W - 150, 'center'); put(x, 'DE L’ANNÉE', W / 2, 540, 800, 196, STENCIL, '#a3200f', W - 150, 'center'); put(x, 'Bénin, prix du tourisme et de la culture', W / 2, 634, 700, 54, TEXT, '#2a1510', W - 170, 'center'); put(x, 'Londres, 1er novembre 2026', W / 2, 700, 500, 36, MONO, '#5c1a0e', W - 170, 'center');
  for (let i = 0; i < 40; i++) { x.globalAlpha = 0.05; x.fillStyle = i % 2 ? '#fff' : '#5c2a08'; x.beginPath(); const X = rand() * W; x.moveTo(X, 0); x.lineTo(X + 40 + rand() * 90, 0); x.lineTo(X + rand() * 200 - 60, H); x.lineTo(X - 50, H); x.fill(); } x.globalAlpha = 1; wear(x, W, H, 420); for (let i = 0; i < 6; i++) for (const y of [26, H - 26]) { const X = 30 + i * (W - 60) / 5; x.fillStyle = '#d9cfc0'; x.beginPath(); x.arc(X, y, 17, 0, 7); x.fill(); x.fillStyle = '#1a0d08'; x.beginPath(); x.arc(X, y, 8, 0, 7); x.fill(); } return c;
}

export const SIGNS = [{ p: 0.51, side: 1 }, { p: 1.5 }, { p: 4.5 }, { p: 5.5 }, { p: 6.45 }];

export function createSigns(q) {
  const group = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#8b8378', roughness: 0.42, metalness: 0.75 }), dark = new THREE.MeshStandardMaterial({ color: '#1b1513', roughness: 0.5, metalness: 0.4 }), wood = new THREE.MeshStandardMaterial({ map: T.wood(), roughness: 0.9 });
  const print = (c, o = {}) => { const t = map(c); return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.8, bumpMap: t, bumpScale: 0.6, ...o }); };
  const lights = (pts) => { // chaque panneau porte sa guirlande
    const n = pts.length, m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8).scale(1, 1.35, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), n), M = new THREE.Matrix4(), hue = ['#ffb14d', '#2fc27a', '#ff5a3c', '#ffe08a'], g = new THREE.Group();
    pts.forEach(([x, y, z], i) => { m.setMatrixAt(i, M.makeTranslation(x, y - 0.035, z)); m.setColorAt(i, new THREE.Color(hue[i % 4]).multiplyScalar(2)); });
    g.add(m, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n * 3, 0.006, 5), dark), new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.014, 0.026, 8), dark, n)); pts.forEach(([x, y, z], i) => g.children[2].setMatrixAt(i, M.makeTranslation(x, y - 0.008, z))); return g;
  };
  const feston = (x0, x1, y, z, arcs, sag) => { const p = [], n = arcs * 6; for (let i = 0; i <= n; i++) { const u = i / n; p.push([x0 + (x1 - x0) * u, y - sag * Math.sin(((u * arcs) % 1) * Math.PI), z]); } return p; };
  const cables = (xs, y) => { const l = 7; return new THREE.Mesh(mergeGeos(xs.flatMap((x) => [new THREE.CylinderGeometry(0.009, 0.009, l, 6).translate(x, y + l / 2, 0), new THREE.TorusGeometry(0.035, 0.009, 8, 16).translate(x, y + 0.02, 0), new THREE.CylinderGeometry(0.018, 0.018, 0.09, 8).translate(x, y + 0.11, 0)])), steel); };
  const plate = (w, h, d, mats) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);

  const list = SIGNS.map((s, i) => {
    const g = new THREE.Group(); let w = 2.2, h = 1.65;
    if (i === 0) { const m = print(planches(), { roughness: 0.85 }); g.add(plate(2.2, 1.65, 0.06, [wood, wood, wood, wood, m, wood])); for (const x of [-0.72, 0.72]) { const b = plate(0.12, 1.85, 0.06, wood); b.position.set(x, 0, -0.06); g.add(b); } g.add(lights(feston(-1.06, 1.06, 0.86, 0.06, 4, 0.1)), cables([-0.72, 0.72], 0.92)); }
    if (i === 1) {
      const mk = (c, dir) => { const W = 2.2, H = W * 0.3125, e = W * 150 / 1280, sh = new THREE.Shape(); [[-W / 2, -H / 2], [W / 2 - e, -H / 2], [W / 2, 0], [W / 2 - e, H / 2], [-W / 2, H / 2]].forEach(([a, b], k) => { a *= dir; k ? sh.lineTo(a, b) : sh.moveTo(a, b); }); const G = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), uv = G.attributes.uv, P = G.attributes.position; for (let k = 0; k < P.count; k++) uv.setXY(k, P.getX(k) / W + 0.5, P.getY(k) / H + 0.5); return new THREE.Mesh(G, [print(c, { roughness: 0.32, metalness: 0.2 }), steel]); };
      const a = mk(fleche('← COTONOU', 'WeLovEya', '26 et 27 décembre 2026', '#174a86', -1), -1), b = mk(fleche('OUIDAH →', 'Vodun Days', 'du 2 au 9 janvier 2027', '#6b3216', 1), 1); a.position.set(-0.06, 0.4, 0.05); a.rotation.y = 0.07; b.position.set(0.06, -0.4, 0.05); b.rotation.y = -0.07;
      const post = new THREE.Mesh(mergeGeos([new THREE.CylinderGeometry(0.05, 0.05, 2.3, 18), new THREE.SphereGeometry(0.066, 16, 12).translate(0, 1.16, 0), ...[0.4, -0.4].flatMap((y) => [0.2, -0.2].map((d) => new THREE.TorusGeometry(0.056, 0.014, 8, 20).rotateX(Math.PI / 2).translate(0, y + d, 0)))]), steel); g.add(a, b, post, lights(feston(-1.0, 1.0, 1.02, 0.1, 3, 0.14)), cables([0], 1.2)); h = 2;
    }
    if (i === 2) {
      const L = map(diodes([['50-IN-5', 35, 40, '#ffb52e', 800], ['IMPACT AWARD', 58, 23, '#ff7440', 800], ['BÉNIN 2026', 81, 22, '#4be08a', 800]])), scr = new THREE.MeshBasicMaterial({ map: L, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) }); g.userData.blink = scr;
      const box = plate(2.26, 1.1, 0.16, [dark, dark, dark, dark, dark, dark]); box.position.y = 0.24; const face = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.94), scr); face.position.set(0, 0.24, 0.083); const under = plate(2.05, 0.304, 0.03, [steel, steel, steel, steel, print(plaque()), steel]); under.position.set(0, -0.54, 0.02);
      const frame = new THREE.Mesh(mergeGeos([[2.3, 0.05, 0, 0.795], [2.3, 0.05, 0, -0.315], [0.05, 1.14, -1.13, 0.24], [0.05, 1.14, 1.13, 0.24]].map(([W, H, X, Y]) => new THREE.BoxGeometry(W, H, 0.2).translate(X, Y, 0.01)).concat([-0.8, 0.8].map((x) => new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8).translate(x, -0.36, 0.02)))), new THREE.MeshStandardMaterial({ color: '#e3a21a', roughness: 0.5, metalness: 0.3 })); g.add(box, face, under, frame, lights(feston(-1.1, 1.1, 0.86, 0.1, 4, 0.08)), cables([-0.9, 0.9], 0.83)); h = 1.65;
    }
    if (i === 3) { const m = print(email(), { roughness: 0.16, metalness: 0.1, bumpScale: 0.25, envMapIntensity: 1.3 }), G = new THREE.CircleGeometry(0.98, 72), rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 16, 90), new THREE.MeshStandardMaterial({ color: '#d59a3c', roughness: 0.28, metalness: 0.9 })), disc = new THREE.Mesh(G, m), back = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 60).rotateX(Math.PI / 2).translate(0, 0, -0.03), steel); const pts = []; for (let k = 0; k <= 34; k++) { const a = Math.PI * (1.12 - 1.24 * k / 34); pts.push([Math.cos(a) * 1.11, Math.sin(a) * 1.11, 0.03 + 0.02 * Math.sin(k * 1.3)]); } g.add(disc, rim, back, lights(pts), cables([-0.42, 0.42], 0.98)); w = 2.24; h = 2.24; }
    if (i === 4) { const G = new THREE.PlaneGeometry(2.3, 1.545, 40, 20), P = G.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k); P.setZ(k, 0.03 * Math.sin(x * 3.1 + y) * (1 - Math.abs(y) / 0.9) + 0.014 * Math.sin(x * 9 - y * 4) + 0.02 * Math.cos(y * 3)); } G.computeVertexNormals(); const m = print(bache(), { roughness: 0.6, side: THREE.DoubleSide, bumpScale: 0.2 }); const bar = (y) => new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.5, 14).rotateZ(Math.PI / 2).translate(0, y, 0), steel), laces = []; for (let k = 0; k < 6; k++) for (const s of [-1, 1]) laces.push(new THREE.TorusGeometry(0.05, 0.007, 6, 14).scale(1, 1.5, 1).rotateY(1.2).translate(-1.096 + k * 0.4384, s * 0.77, 0.01)); g.add(new THREE.Mesh(G, m), bar(0.82), bar(-0.82), new THREE.Mesh(mergeGeos(laces), dark), lights(feston(-1.15, 1.15, 0.94, 0.06, 5, 0.09)), cables([-1, 1], 0.84)); w = 2.4; h = 1.9; }
    g.visible = false; g.traverse((o) => { o.frustumCulled = false; o.renderOrder = 5; }); group.add(g); return { g, w, h, ...s };
  });
  if (!q.post) group.traverse((o) => { for (const m of [o.material].flat()) if (m?.bumpMap) m.bumpMap = null; });

  const N = new THREE.Vector3(), D = new THREE.Vector3(), qx = new THREE.Quaternion(), E = new THREE.Euler();
  const update = (p, cam, W, H, portrait, time, reduced) => {
    for (const s of list) {
      const t = (p - s.p) / 0.2, a = clamp(1 - (Math.abs(t) - 0.62) / 0.62); s.g.visible = a > 0.001; if (!s.g.visible) continue;
      const e = 1 - (1 - a) ** 3, y0 = portrait ? -0.36 : -0.04, x0 = portrait ? 0 : -0.46; // au même endroit que les textes, quand ils sont partis
      N.set(x0, y0 + (1 - e) * 2.4, 0.5).unproject(cam); D.copy(N).sub(cam.position).normalize(); const f = cam.getWorldDirection(new THREE.Vector3()), dist = 4 / D.dot(f), vh = 2 * Math.tan(cam.fov * Math.PI / 360) * 4, vw = vh * W / H;
      s.g.position.copy(cam.position).addScaledVector(D, dist); const k = Math.min(vw * (portrait ? 0.88 : 0.4) / s.w, vh * (portrait ? 0.4 : 0.62) / s.h); s.g.scale.setScalar(k);
      const sway = reduced ? 0 : 1; E.set(-0.03 * sway * Math.sin(time * 0.8), (portrait ? 0.05 : 0.2) + sway * 0.05 * Math.sin(time * 0.55 + s.p) + (1 - e) * 0.6 * Math.sign(t), sway * 0.022 * Math.sin(time * 1.1 + s.p * 3) + (1 - e) * 0.12); s.g.quaternion.copy(cam.quaternion).multiply(qx.setFromEuler(E));
      if (s.g.userData.blink) s.g.userData.blink.color.setScalar(1.35 + 0.15 * Math.sin(time * 9) * (reduced ? 0 : 1));
    }
  };
  return { group, list, update };
}
