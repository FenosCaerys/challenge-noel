// Le vent et « Douce nuit » (Gruber, 1818), joués par le navigateur : aucun fichier audio.
let ctx, master, timer, windGain, on = false;
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
// [note, durée en temps] ; mesure à 3 temps
const TUNE = [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
  [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3],
  [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 3], [0, 3]];
const BASS = [48, 48, 48, 48, 43, 43, 48, 48, 53, 53, 48, 48, 53, 53, 48, 48, 43, 43, 48, 48, 48, 43, 48, 48];

function pluck(t, note, vol) { // lame de bois et calebasse : une attaque sèche, un corps rond
  const f = midi(note), g = ctx.createGain(); g.connect(master);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + 1.9);
  for (const [m, a, d] of [[1, 1, 1.9], [2.01, .22, .8], [3.96, .26, .28], [9.1, .06, .07]]) {
    const o = ctx.createOscillator(), k = ctx.createGain(); o.frequency.value = f * m; k.gain.setValueAtTime(a, t); k.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(k).connect(g); o.start(t); o.stop(t + d + .05);
  }
}
function setup() {
  ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0;
  const echo = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(); echo.delayTime.value = .38; fb.gain.value = .34; wet.gain.value = .3;
  master.connect(ctx.destination); master.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(ctx.destination);
  const len = ctx.sampleRate * 4, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l = l * .98 + (Math.random() * 2 - 1) * .02; d[i] = l * 9 * Math.min(1, i / 9000, (len - i) / 9000); }
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain(); n.buffer = b; n.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .7; lfo.frequency.value = .09; lg.gain.value = 190; lfo.connect(lg).connect(f.frequency);
  windGain = ctx.createGain(); windGain.gain.value = .12; n.connect(f).connect(windGain).connect(master); n.start(); lfo.start();
}
function play() {
  const beat = .62; let i = 0, t = ctx.currentTime + .6, pos = 0;
  const tick = () => { while (t < ctx.currentTime + 1.2) { const [n, d] = TUNE[i]; if (n) pluck(t, n, .2); const bar = Math.floor(pos / 3); if (pos % 3 === 0) { const b = BASS[bar % BASS.length]; pluck(t, b, .15); pluck(t + beat, b + 7, .06); pluck(t + 2 * beat, b + 12, .06); } pos = (pos + d) % 72; t += d * beat; i = (i + 1) % TUNE.length; if (!i) pos = 0; } };
  tick(); timer = setInterval(tick, 350);
}
export async function toggleSound() {
  if (!ctx) { setup(); play(); }
  on = !on; await ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(on ? .85 : 0, ctx.currentTime, .35); return on;
}
export const setWind = (g, quiet = 0) => { if (ctx && on) { windGain.gain.setTargetAtTime(.1 + g * .5, ctx.currentTime, .3); master.gain.setTargetAtTime(.85 * (1 - .6 * quiet), ctx.currentTime, .6); } };
export const chime = () => { if (ctx && on) { const t = ctx.currentTime; [72, 76, 79, 84].forEach((n, i) => pluck(t + i * .09, n, .14)); } };
// La cloche de l'église : trois coups pour appeler à la messe, douze à minuit.
export const toll = (n = 3) => {
  if (!ctx || !on) return;
  for (let i = 0; i < n; i++) { const t = ctx.currentTime + i * .9;
    for (const [m, v, d] of [[1, .11, 2.6], [2.0, .05, 1.8], [2.76, .045, 1.2], [5.4, .02, .5]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = midi(60) * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + .05); } }
};
// Ce qu'on entend en secouant un baluchon : deux petits coups sourds, différents pour chacun.
export const rattle = (i = 0) => { if (ctx && on) { const t = ctx.currentTime; pluck(t, 48 + i * 3, .12); pluck(t + .11, 55 + i * 3, .07); } };
// Le feu d'artifice : un coup sourd, puis des étincelles.
let noise;
export const boom = () => {
  if (!ctx || !on) return; const t = ctx.currentTime;
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  for (const [type, f, v, d] of [['lowpass', 170, .34, .7], ['highpass', 4200, .018, .95]]) { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; k.type = type; k.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(k).connect(g).connect(master); s.start(t); s.stop(t + d); }
};
