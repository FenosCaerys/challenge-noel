// L'image à partager : dessinée sur l'appareil du visiteur, rien n'est envoyé.
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const wrap = (x, txt, max) => { const out = []; let l = ''; for (let w of txt.split(' ')) { while (x.measureText(w).width > max) { let k = w.length; while (x.measureText(w.slice(0, k)).width > max) k--; if (l) { out.push(l); l = ''; } out.push(w.slice(0, k)); w = w.slice(k); } const t = l ? l + ' ' + w : w; if (x.measureText(t).width > max) { out.push(l); l = w; } else l = t; } if (l) out.push(l); return out; };

export async function drawTicket(canvas, { numero, texte, nom, lieu }) {
  const W = 1080, H = 1350, x = canvas.getContext('2d'), bg = await load('./carte.webp'); try { await document.fonts.load('700 100px "Mountains of Christmas"'); if (document.documentElement.classList.contains('police-privee')) await document.fonts.load('400 72px Snowhouse'); } catch { /* police de secours */ }
  x.textAlign = 'left'; x.fillStyle = '#1a0b10'; x.fillRect(0, 0, W, H); if (bg) { const k = W / bg.width; x.drawImage(bg, 0, 0, W, bg.height * k); }
  let g = x.createLinearGradient(0, 620, 0, H); g.addColorStop(0, 'rgba(16,6,10,0)'); g.addColorStop(0.45, 'rgba(16,6,10,.72)'); g.addColorStop(1, 'rgba(16,6,10,.96)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const privee = document.documentElement.classList.contains('police-privee') && document.fonts.check('400 48px Snowhouse');
  let size = privee ? 70 : 62, lines; do { size -= 2; x.font = privee ? `400 ${size}px Snowhouse, cursive` : `640 ${size}px "Host Grotesk Variable", sans-serif`; lines = wrap(x, texte, 820); } while (lines.length > 5 && size > 34);
  const lh = size * 1.24, ch = 210 + lines.length * lh + 84, cy = H - 116 - ch, X = 64, w = W - 128, R = 44;
  const box = () => { x.beginPath(); x.roundRect(X, cy, w, ch, R); };
  x.save(); box(); x.clip(); if (bg) { x.filter = 'blur(26px) saturate(1.5)'; const k = W / bg.width; x.drawImage(bg, 0, 0, W, bg.height * k); x.filter = 'none'; } g = x.createLinearGradient(X, cy, X + w, cy + ch); g.addColorStop(0, 'rgba(120,74,56,.62)'); g.addColorStop(0.5, 'rgba(44,18,24,.74)'); g.addColorStop(1, 'rgba(26,10,16,.84)'); x.fillStyle = g; x.fillRect(X, cy, w, ch); x.restore();
  box(); x.lineWidth = 2; x.strokeStyle = 'rgba(255,236,206,.42)'; x.stroke();
  // le cauri
  x.save(); x.translate(X + 104, cy + 104); x.rotate(-0.12); x.fillStyle = '#fbe9c9'; x.beginPath(); x.ellipse(0, 0, 38, 54, 0, 0, 7); x.fill(); x.fillStyle = '#4a1f0e'; x.beginPath(); x.ellipse(0, 0, 9, 45, 0, 0, 7); x.fill(); x.strokeStyle = '#fbe9c9'; x.lineWidth = 5; for (let i = -5; i <= 5; i++) { x.beginPath(); x.moveTo(-13, i * 7.4); x.lineTo(13, i * 7.4); x.stroke(); } x.restore();
  x.fillStyle = '#e7cda4'; x.font = '500 27px "Martian Mono Variable", monospace'; x.fillText('Cauri n°', X + 178, cy + 72); x.fillStyle = '#ffb648'; let s = 92; do { x.font = `800 ${s}px "Host Grotesk Variable", sans-serif`; s -= 4; } while (x.measureText(numero.toLocaleString('fr-FR')).width > w - 230); x.fillText(numero.toLocaleString('fr-FR'), X + 174, cy + 154);
  x.fillStyle = '#fff4df'; x.font = privee ? `400 ${size}px Snowhouse, cursive` : `640 ${size}px "Host Grotesk Variable", sans-serif`; lines.forEach((l, i) => x.fillText(l, X + 58, cy + 214 + size * 0.7 + i * lh)); x.fillStyle = '#ffb648'; x.font = privee ? '400 36px Snowhouse, cursive' : '500 28px "Martian Mono Variable", monospace'; x.fillText(nom, X + 58, cy + ch - 40);
  x.fillStyle = '#fbeed6'; x.font = '700 44px "Mountains of Christmas", cursive'; x.fillText('Noël sous l’harmattan', X + 6, H - 52); x.textAlign = 'right'; x.font = '440 23px "Martian Mono Variable", monospace'; x.fillStyle = '#e7cda4'; if (lieu) x.fillText(lieu, W - X - 6, H - 54, 400);
  return canvas;
}
export const toFile = (canvas, numero) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(new File([b], `cauri-${numero}.png`, { type: 'image/png' })) : no(new Error('image'))), 'image/png'));
export function save(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
