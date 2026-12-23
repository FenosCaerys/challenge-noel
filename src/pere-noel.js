// Le Père Noël posé par-dessus la scène : des vues du modèle 3D de tools/pere-noel.mjs, et ce qu'il sait faire.
// Il salue, saute et lance des cadeaux. Devant la Porte du Non-Retour, il ne paraît pas.
import { chime } from './audio.js';

const src = (n) => `./pere-noel/${n}.webp`;
// par chapitre : [image, ce qu'il dit, ce qu'il fait en arrivant]
const SCENES = [
  ['coucou', 'Ho ho ho ! La veillée commence.', 'saluer'],
  null, // le vent se lève
  ['salut', 'Pas si vite, les enfants : il n’est pas encore minuit.', 'saluer'],
  null, // la Porte du Non-Retour
  ['coucou', 'Chut… je repère les maisons.', 'sauter'],
  ['salut', 'Les cloches sonnent. J’arrive bientôt !', 'saluer'],
  null, // les enfants guettent le ciel
  ['cadeaux', 'Joyeux Noël !', 'lancer'],
  ['salut', 'Accroche ton vœu, je le lirai.', 'saluer'],
];
const SKY = []; // chapitres où le traîneau traverse (aucun : l'image était un dessin animé)

export function createSanta({ reduced, onGifts }) {
  const layer = document.createElement('div'); layer.className = 'noel-calque';
  const make = (cls, label) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.hidden = true; b.setAttribute('aria-label', label);
    const i = document.createElement('img'); i.alt = ''; i.draggable = false; b.append(i); layer.append(b); return [b, i];
  };
  const [santa, face] = make('santa', 'Le Père Noël : touche-le');
  const [sleigh, ride] = make('traineau', 'Le traîneau du Père Noël : touche-le');
  const bubble = document.createElement('p'); bubble.className = 'santa-mot verre'; bubble.hidden = true; bubble.setAttribute('role', 'status'); layer.append(bubble);
  if (SKY.length) ride.src = src('traineau');
  for (const [n] of SCENES.filter(Boolean)) new Image().src = src(n);
  document.body.append(layer);

  const moves = {
    saluer: [[{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '8deg' }, { rotate: '-6deg' }, { rotate: '0deg' }], 1100],
    sauter: [[{ translate: '0 0', scale: '1 1' }, { translate: '0 8px', scale: '1.08 .9' }, { translate: '0 -60px', scale: '.95 1.07' }, { translate: '0 0', scale: '1.05 .94' }, { translate: '0 0', scale: '1 1' }], 900],
    lancer: [[{ scale: '1 1' }, { scale: '1.1 .9' }, { scale: '.93 1.09' }, { scale: '1 1' }], 700],
  };
  let cloth = []; // les mêmes pagnes que les baluchons du pied du sapin
  const gifts = (from, n) => { // des baluchons jaillissent et retombent, ceux du sapin sursautent
    onGifts?.();
    if (reduced) return;
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * 0.35;
    for (let i = 0; i < n; i++) {
      const g = document.createElement('i'), dx = (Math.random() - 0.5) * 360, up = 70 + Math.random() * 130;
      g.className = 'paquet'; g.style.cssText = `left:${x}px;top:${y}px;--c:${['#c8321f', '#1c7a4f', '#1f5d8c'][i % 3]};--p:${cloth[i % 3] || 'none'}`; layer.append(g);
      g.animate([{ transform: 'translate(0,0) rotate(0) scale(.4)' }, { transform: `translate(${dx * 0.5}px,${-up}px) rotate(${dx / 2}deg) scale(1)`, offset: 0.35 }, { transform: `translate(${dx}px,${innerHeight - y + 40}px) rotate(${dx * 2}deg) scale(1)` }],
        { duration: 1500 + Math.random() * 900, delay: i * 45, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'backwards' }).onfinish = () => g.remove();
    }
  };
  const act = (name) => { if (!reduced) santa.animate(...moves[name]); if (name === 'lancer') gifts(santa, 16); };

  let quiet = 0;
  const say = (text, near) => {
    clearTimeout(quiet); bubble.textContent = text; bubble.hidden = false;
    const r = near.getBoundingClientRect(), w = bubble.offsetWidth, h = bubble.offsetHeight;
    bubble.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
    bubble.style.top = (r.top - h - 8 > 70 ? r.top - h - 8 : r.bottom + 8) + 'px';
    quiet = setTimeout(() => { bubble.hidden = true; }, 3600);
  };

  let scene = -1, turn = 0, flight = null, away = false;
  santa.addEventListener('click', () => { const s = SCENES[scene]; if (!s) return; const name = ['sauter', 'lancer', 'saluer'][turn++ % 3]; act(name); chime(); say(name === 'lancer' ? 'Tiens, des cadeaux !' : name === 'sauter' ? 'Ho ho ho !' : s[1], santa); });
  sleigh.addEventListener('click', () => { gifts(sleigh, 12); chime(); say('Ho ho ho ! Je repasse à minuit.', sleigh); });

  const fly = (on) => {
    flight?.cancel(); flight = null; sleigh.hidden = !on; if (!on || reduced) return;
    const w = sleigh.offsetWidth; // le traîneau regarde vers la gauche : il entre par la droite
    flight = sleigh.animate([{ transform: `translate(${innerWidth}px,30px) rotate(3deg)` }, { transform: `translate(${innerWidth * 0.55}px,-10px) rotate(-4deg)`, offset: 0.35 }, { transform: `translate(${innerWidth * 0.28}px,24px) rotate(3deg)`, offset: 0.65 }, { transform: `translate(${-w - 20}px,-30px) rotate(-6deg)` }], { duration: 11000, iterations: Infinity });
  };

  return {
    setCloth(urls) { cloth = urls.map((u) => `url(${u})`); },
    // i : chapitre affiché ; hide : un panneau, la Porte ou une fenêtre occupe la place
    show(i, hide) {
      if (i === scene && hide === away) return;
      const changed = i !== scene; scene = i; away = hide; bubble.hidden = true;
      const s = !hide && SCENES[i];
      santa.hidden = !s; fly(!hide && SKY.includes(i));
      if (!s) return;
      santa.dataset.chapitre = i; face.src = src(s[0]);
      if (changed) { turn = 0; if (!reduced) santa.animate([{ translate: '0 115%', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,.9,.3,1.25)' }).finished.then(() => { if (scene === i && !santa.hidden) act(s[2]); }).catch(() => {}); }
    },
  };
}
