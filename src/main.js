import '@fontsource/mountains-of-christmas/700.css';
import '@fontsource-variable/big-shoulders-stencil/wght.css';
import '@fontsource-variable/host-grotesk/wght.css';
import '@fontsource-variable/martian-mono/wght.css';
import 'lenis/dist/lenis.css';
import './style.css';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { storyAt, SHOTS } from './world/story.js';
import * as wishes from './wishes/store.js';
import { drawTicket, toFile, save } from './wishes/image.js';
import { toggleSound, setWind, chime, toll, rattle, boom } from './audio.js';
import { createSanta } from './pere-noel.js';
import { creerPanneau } from './banc-essai.js';

gsap.registerPlugin(SplitText);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const body = document.body, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');
if (import.meta.env.DEV) {
  new FontFace('Snowhouse', 'url(/__prive/snowhouse.otf)').load().then((face) => {
    document.fonts.add(face);
    document.documentElement.classList.add('police-privee');
  }).catch(() => {});
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sections = $$('.chapitre'), portrait = () => innerWidth / innerHeight < 0.86;
let admiring = false, snap = null;
let world, p = 0, centers = [];

// ---------- défilement ----------
const lenis = reduced ? null : new Lenis({ lerp: 0.095, wheelMultiplier: 0.9, anchors: false });
const goTo = (id) => {
  const i = sections.findIndex((s) => s.id === id); if (i < 0) return;
  const y = centers[i];
  if (lenis) lenis.scrollTo(y, { duration: clamp(Math.abs(y - scrollY) / innerHeight * 0.75, 1.2, 4.5) }); else scrollTo(0, y);
};
function measure() {
  const vh = innerHeight; centers = sections.map((s, i) => { const t = s.getBoundingClientRect().top + scrollY; return i === 0 ? 0 : s.classList.contains('fin') ? t : t + (s.offsetHeight - vh) / 2; }); const c = town.getBoundingClientRect().top + scrollY + (town.offsetHeight - vh) / 2; townAt = [c - vh * 0.95, c + vh * 0.95];
}
// La rue de Cotonou s'ouvre entre minuit et les vœux : l'histoire du sapin s'arrête à 7,4 le temps de la visite.
const town = $('#cotonou'), passage = $('#passage'); let inTown = false, townAt = [0, 0];
function visit() {
  const y = scrollY, k = innerHeight * 0.32, [a, b] = townAt, on = !admiring && !!world && y > a && y < b;
  passage.style.opacity = admiring || !world ? 0 : clamp(1.25 * (1 - Math.min(Math.abs(y - a), Math.abs(y - b)) / k)).toFixed(3);
  if (on !== inTown) { inTown = on; world.street(on); body.classList.toggle('en-ville', on); }
}
function progress() {
  const y = scrollY; if (y > centers[7] && y < centers[8]) { const [a, b] = townAt; return y < a ? 7 + 0.4 * (y - centers[7]) / (a - centers[7]) : y < b ? 7.4 : 7.4 + 0.6 * (y - b) / (centers[8] - b); }
   let i = 0; while (i < centers.length - 2 && y > centers[i + 1]) i++;
  return clamp(i + (y - centers[i]) / (centers[i + 1] - centers[i] || 1), 0, centers.length - 1);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return; const id = a.getAttribute('href').slice(1); if (!sections.some((s) => s.id === id)) return;
  e.preventDefault(); goTo(id);
});

// ---------- la veillée ----------
const santa = createSanta({ reduced, onGifts: () => world?.gifts.hop() });
const placeSanta = () => santa.show(Math.round(p), admiring || inTown || body.classList.contains('ecrit') || body.classList.contains('accroche') || (p > 2.45 && p < 3.55) || Math.abs(p - Math.round(p)) > 0.3 || (portrait() && !$('#invite').hidden));
$('#guirlande').innerHTML = Array.from({ length: Math.round(clamp(innerWidth / 90, 6, 18)) }, (_, i) => `<i style="--c:${['#ffb14d', '#2fc27a', '#ff5a3c', '#ffe08a'][i % 4]};--d:-${(i * 0.7) % 2.8}s"></i>`).join('');

// ---------- le compte à rebours : la vraie heure du Bénin (UTC+1 toute l'année), seconde par seconde ----------
function countdown() {
  const now = Date.now(), local = new Date(now + 36e5), year = local.getUTCFullYear(), noel = (y) => Date.UTC(y, 11, 25) - 36e5;
  const today = local.getUTCMonth() === 11 && local.getUTCDate() === 25, left = Math.max(0, Math.ceil(((now < noel(year) ? noel(year) : noel(year + 1)) - now) / 1000)), two = (n) => String(n).padStart(2, '0');
  const d = Math.floor(left / 86400), h = Math.floor(left / 3600) % 24, m = Math.floor(left / 60) % 60;
  $('#heure').textContent = today ? 'Joyeux Noël !' : `${d ? `${d} j ` : ''}${innerWidth < 760 ? `${two(h)}:${two(m)}:${two(left % 60)}` : `${two(h)} h ${two(m)} min ${two(left % 60)} s`}`;
  $('#attente-noel').textContent = today ? 'C’est le 25 décembre au Bénin' : 'avant Noël au Bénin';
  setTimeout(countdown, 1000 - (now % 1000) + 5);
}
countdown();

// ---------- fil de cauris ----------
$('#fil').innerHTML = sections.map((s) => `<li><a href="#${s.id}"><span>${s.dataset.nom}</span><svg viewBox="0 0 44 20" aria-hidden="true"><ellipse cx="22" cy="10" rx="9.5" ry="6.6" fill="#f7e6c6"/><path d="M14 10c4-1.8 12-1.8 16 0-4 1.8-12 1.8-16 0z" fill="#4a1f0e"/><path d="M17 7.6v4.8M20 7v6M23 7v6M26 7.4v5" stroke="#f7e6c6" stroke-width="1.1"/></svg></a></li>`).join('');
const beads = $$('#fil a');

// ---------- textes portés par le vent ----------
const acts = sections.map((s, i) => {
  const box = $('.texte', s); if (s.classList.contains('fin')) return null;
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } }), h = $('h1,h2', box), rest = [...box.children].filter((c) => c !== h);
  if (reduced) { tl.fromTo(box, { opacity: i ? 0 : 1 }, { opacity: 1, duration: 0.1 }, 0.2).to(box, { opacity: 0, duration: 0.1 }, 0.7).set({}, {}, 1); return { box, tl }; }
  const sp = new SplitText(h, { type: 'words,chars', charsClass: 'lettre' }), n = sp.chars.length;
  if (i) { // les lettres descendent comme des charges de grue, le vent les emporte en sortie
    tl.fromTo(sp.chars, { y: (k) => -110 - (k % 3) * 26, rotation: (k) => (k % 2 ? 7 : -7), opacity: 0 }, { y: 0, rotation: 0, opacity: 1, ease: 'back.out(1.25)', duration: 0.1, stagger: 0.085 / n }, 0.17)
      .fromTo(rest, { y: 26, opacity: 0 }, { y: 0, opacity: 1, ease: 'power2.out', duration: 0.08, stagger: 0.02 }, 0.27);
  }
  tl.to(rest, { x: 50, opacity: 0, ease: 'power2.in', duration: 0.07, stagger: 0.01 }, i ? 0.66 : 0.52)
    .to(sp.chars, { x: () => gsap.utils.random(120, 340), y: () => gsap.utils.random(-120, 30), rotation: () => gsap.utils.random(10, 80), opacity: 0, ease: 'power2.in', duration: 0.1, stagger: { amount: 0.05, from: 'end' } }, i ? 0.67 : 0.53).set({}, {}, 1);
  return { box, tl };
});
if (!reduced) { // première entrée : les lettres tombent une à une
  const c = $$('#noel .lettre'); gsap.set('#noel .texte > :not(h1)', { opacity: 0 });
  gsap.fromTo(c, { y: -60, opacity: 0 }, { y: 0, opacity: 1, ease: 'back.out(1.2)', duration: 0.8, stagger: 0.035, delay: 0.1, onComplete: () => { opened = true; } });
  gsap.fromTo('#noel .texte > :not(h1)', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, delay: 1.1, stagger: 0.12 });
}
let opened = reduced, current = -1, line = null, typing = 0;
const status = $('#etat'), code = $('#etat-code'), tail = $('#etat-suite');
function drawStatus(i) { // une ligne d'état par étage, écrite comme au terminal ; silence devant la Porte du Non-Retour
  if (line === i) return; line = i; const d = sections[i].dataset, me = ++typing; status.classList.toggle('vide-etat', !d.etat); if (!d.etat) return;
  status.classList.toggle('prod', i >= 7); tail.textContent = ''; const end = () => { code.textContent = d.etat; tail.textContent = '✓ ' + d.suite; }; if (reduced) return end();
  let k = 0; const step = () => { if (me !== typing) return; k += 2; if (k >= d.etat.length) return end(); code.textContent = d.etat.slice(0, k) + '▌'; setTimeout(step, 26); }; step();
}
function drawText() {
  acts.forEach((a, i) => {
    if (!a) return; const local = p - i + 0.5, on = i ? local > 0.16 && local < 0.86 : p < 0.84;
    if (on !== a.on) { a.on = on; a.box.classList.toggle('visible', on); }
    if (on && (i || opened || p > 0.02)) { if (!i && !opened) { opened = true; gsap.killTweensOf('#noel .lettre, #noel .texte > *'); gsap.set('#noel .lettre, #noel .texte > *', { clearProps: 'all' }); } a.tl.progress(i ? clamp(local) : clamp((p - 0.62) / 0.22)); }
  });
  const s = storyAt(p, portrait());
  body.classList.toggle('recueilli', p > 2.45 && p < 3.55);
  body.classList.toggle('fin-nuit', p >= 7.55);
  const idx = Math.round(p); if (idx !== current) { if (current >= 0 && idx === 5) toll(3); if (current >= 0 && current < 7 && idx === 7) toll(12); current = idx; beads.forEach((b, i) => (i === idx ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); if (body.classList.contains('sans-3d')) poster(idx); }
  drawStatus(Math.round(p)); // le voile s'efface quand un panneau passe
  const end = clamp((p - 7.45) / 0.4), near = 1 - clamp((Math.abs(p - Math.round(p)) - 0.24) / 0.12), sheet = body.classList.contains('ecrit') ? 1 : 0;
  body.style.setProperty('--vg', (p > 7.2 ? 1 - end : Math.max(near, sheet * 0.6)).toFixed(3)); body.style.setProperty('--vd', end.toFixed(3)); offer();
  setWind(s.gust, p > 2.5 && p < 3.6 ? 1 : 0);
}
const poster = (i) => { $('#affiche').style.backgroundImage = `url(./affiches/${portrait() ? 'm' : 'd'}-${clamp(i, 0, 8)}.webp)`; };
function no3D() { world = null; $('#sapins').hidden = true; $('#appel-cadeau').hidden = true; body.classList.remove('attente'); body.classList.add('sans-3d'); poster(Math.round(p)); [...waiting].forEach(land); }

// ---------- vœux ----------
const form = $('#formulaire'), out = $('#retour'), bubble = $('#bulle'), book = $('#carnet'), desk = $('#atelier'), ticket = $('#ticket'), invite = $('#invite');
let all = [], total = 0, pending = false, waiting = [], mine = null, asked = 0, hung = false;
const fr = (n) => n.toLocaleString('fr-FR'), say = (t, k = '') => { out.textContent = t; out.className = 'retour ' + k; };
function drawCount() { $('#total').textContent = fr(total); $('#total-mot').textContent = total > 1 ? 'vœux sur le sapin' : total ? 'vœu sur le sapin' : 'vœu pour le moment. Le premier cauri sera le tien.'; body.classList.toggle('vide', !total); }
async function refresh() { try { const r = await wishes.list(); if (pending) return; const wait = new Set(waiting.map((v) => v.id)); all = r.voeux.filter((v) => !wait.has(v.id)); total = r.total; world?.setWishCount(all.length); drawCount(); if (book.open) drawBook(); } catch { if (!all.length) $('#total-mot').textContent = 'vœu affiché : la liste ne charge pas pour le moment.'; } }
function drawBook() {
  const ul = $('#liste'), l = [...all, ...waiting]; ul.replaceChildren(...(l.length ? l.reverse().map((v) => { const li = document.createElement('li'), s = document.createElement('span'); li.textContent = v.texte; s.textContent = `${v.nom}, cauri n° ${fr(v.numero)}`; li.append(s); return li; }) : [Object.assign(document.createElement('li'), { textContent: 'Aucun vœu pour le moment. Le premier cauri sera le tien.' })]));
}

// L'atelier s'ouvre sur place, à n'importe quel moment du défilement.
let opener = null;
function openDesk(from) {
  opener = from || null; invite.hidden = true; desk.hidden = false; desk.classList.toggle('droite', p > 7.3); body.classList.add('ecrit'); $$('[data-voeu]').forEach((b) => b.setAttribute('aria-expanded', 'true')); hide(); line = null; drawText();
  if (!ticket.hidden && form.hidden === false) ticket.hidden = true; if (!matchMedia('(pointer: coarse)').matches) (form.hidden ? $('#partager') : $('#texte')).focus({ preventScroll: true });
}
function closeDesk() { if (desk.hidden) return; desk.hidden = true; body.classList.remove('ecrit'); $$('[data-voeu]').forEach((b) => b.setAttribute('aria-expanded', 'false')); if (mine && waiting.includes(mine)) say(''); opener?.focus?.({ preventScroll: true }); opener = null; drawText(); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-voeu]'); if (b) { if (desk.hidden) { showForm(); openDesk(b); } else closeDesk(); } if (e.target.closest('[data-fermer-atelier]')) closeDesk(); if (e.target.closest('[data-plus-tard]')) { invite.hidden = true; } });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('#note').open) return; if (admiring) return leaveShow(); closeDesk(); invite.hidden = true; } });
function showForm() { form.hidden = false; ticket.hidden = true; say(''); }
function offer() { // l'invitation : deux fois au plus, jamais devant la Porte
  const quiet = p > 2.3 && p < 3.7; if (!invite.hidden && (quiet || p > 7.2)) invite.hidden = true; if (mine || !desk.hidden || quiet) return;
  const ask = asked === 0 && p > 1.86 && p < 2.25 ? 'Le premier étage est posé. Quel vœu on y accroche ?' : asked === 1 && p > 4.84 && p < 5.3 ? 'La grue a encore de la place pour ton cauri.' : asked === 0 && p > 4.84 && p < 5.3 ? 'Trois étages sont posés. Quel vœu on y accroche ?' : '';
  if (!ask) return; asked = p > 4 ? 2 : 1; $('#invite-mot').textContent = ask; invite.hidden = false; setTimeout(() => { if (!invite.contains(document.activeElement)) invite.hidden = true; }, 14000);
}
wishes.ready.then(() => { if (!wishes.shared) $('#visibilite').textContent = 'Aperçu : ton vœu reste sur cet appareil.'; });
$('#texte').addEventListener('input', (e) => { $('#reste').textContent = 140 - e.target.value.length; });
$('#lire').addEventListener('click', () => { drawBook(); book.showModal(); lenis?.stop(); });
book.addEventListener('close', () => lenis?.start());
book.addEventListener('click', (e) => { if (e.target === book || e.target.closest('[data-fermer]')) book.close(); });
$('#liste').setAttribute('data-lenis-prevent', ''); desk.setAttribute('data-lenis-prevent', '');
const complete = () => p > 7.55 || p < 0.12;
form.addEventListener('submit', async (e) => {
  e.preventDefault(); if (pending) return; const b = $('#envoyer'), from = b.getBoundingClientRect(); pending = true; b.disabled = true; say('On enregistre ton cauri…');
  try {
    const v = await wishes.add({ nom: form.elements.nom.value, texte: form.elements.texte.value, piege: form.elements.site.value });
    total++; drawCount(); mine = v; hung = false; form.reset(); $('#reste').textContent = '140'; document.activeElement?.blur?.(); pending = false; b.disabled = false;
    $('#acces').textContent = `Cauri n° ${fr(v.numero)}`; await showTicket(v);
    if (world && complete()) { closeDesk(); fly(v, from.left + from.width / 2, clamp(from.top, 60, innerHeight - 40)); } else { waiting.push(v); say('C’est enregistré.', 'ok'); if (!world) land(v); }
  } catch (err) { clearStage(); say(err instanceof wishes.WishError ? err.message : 'Le vœu n’est pas passé. Réessaie dans un instant.', 'erreur'); pending = false; b.disabled = false; $('#texte').focus({ preventScroll: true }); }
});
async function showTicket(v) {
  form.hidden = true; ticket.hidden = false; $('#numero').textContent = fr(v.numero); $('#sort').textContent = world && !complete() ? 'La grue l’accroche à minuit, quand l’étoile s’allume. Continue à défiler.' : 'Il est accroché au sapin.';
  const url = /^https?:/.test(location.protocol) ? location.origin + location.pathname : ''; $('#whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(`Mon cauri porte le n° ${fr(v.numero)} sur le sapin de Noël du Bénin. « ${v.texte} » Accroche le tien : ${url}`);
  try { await drawTicket($('#image'), { numero: v.numero, texte: v.texte, nom: v.nom, lieu: wishes.shared ? location.host : '' }); } catch (err) { console.warn('image', err); $('#image').hidden = true; }
}
$('#partager').addEventListener('click', async () => { try { const f = await toFile($('#image'), mine.numero), data = { files: [f], title: 'Noël sous l’harmattan', text: `Mon cauri porte le n° ${fr(mine.numero)} sur le sapin de Noël du Bénin.` }; if (navigator.canShare?.(data)) await navigator.share(data); else { save(f); say('Image enregistrée. Tu peux la partager où tu veux.', 'ok'); } } catch (err) { if (err?.name !== 'AbortError') say('Le partage n’a pas marché. Essaie « Enregistrer l’image ».', 'erreur'); } });
$('#garder').addEventListener('click', async () => { try { save(await toFile($('#image'), mine.numero)); say('Image enregistrée.', 'ok'); } catch { say('L’image n’a pas pu être créée sur cet appareil.', 'erreur'); } });
function land(v) { waiting = waiting.filter((w) => w !== v); if (!all.includes(v)) all = [...all, v].slice(-160); world?.setWishCount(all.length); if (v === mine) { hung = true; $('#sort').textContent = 'Il est accroché au sapin.'; } }
function fly(v, x, y) { // le cauri vole jusqu'à sa branche ; le compteur, lui, n'attend pas la 3D
  let done = false; const spot = all.length, room = spot < 160, after = () => { if (done) return; done = true; land(v); chime(); if (room && world) { show(spot, 4600); setTimeout(clearStage, 4400); setTimeout(() => { if (v === mine && p > 7 && desk.hidden && !body.classList.contains('accroche')) { form.hidden = true; ticket.hidden = false; openDesk(null); say('Accroché ! Ton vœu brille sur le sapin.', 'ok'); } }, 5000); } else clearStage(); };
  if (!room) return after(); body.classList.add('accroche'); world.focus(true); world.hang(spot, x, y, after); setTimeout(after, 6000);
}
function deliver() { if (!waiting.length || !world || p < 7.72 || body.classList.contains('accroche') || pending) return; closeDesk(); fly(waiting[0], innerWidth * 0.5, innerHeight * 0.86); }
function clearStage() { body.classList.remove('accroche'); world?.focus(false); }
let shown = -1, hideAt = 0;
function show(i, ms = 0) { shown = i; world.setHover(i); hideAt = ms ? performance.now() + ms : Infinity; const v = all[i]; if (!v) return hide(); $('p', bubble).textContent = v.texte; $('span', bubble).textContent = `${v.nom}, n° ${fr(v.numero)}`; bubble.hidden = false; moveBubble(); }
function hide() { shown = -1; world?.setHover(-1); bubble.hidden = true; }
function moveBubble() { const s = world.screenOf(shown), w = bubble.offsetWidth, h = bubble.offsetHeight; bubble.style.transform = `translate(${Math.round(clamp(s.x - 14, 16, innerWidth - w - 16))}px,${Math.round(s.y - h - 22 < 70 ? s.y + 26 : s.y - h - 22)}px)`; }

// ---------- d'un sapin à l'autre ----------
let chosen = 'plage', shownTree = 'plage', swapping = false;
const curtain = $('#rideau');
function changeTree() { // le choix ne vaut qu'au dernier chapitre ; en remontant la nuit, on retrouve le chantier
  const want = world && p >= 7.6 ? chosen : 'plage'; if (!world || swapping || want === shownTree) return;
  swapping = true; drop(); hide();
  const swap = () => { shownTree = want; world.setTree(want); };
  if (reduced) { swap(); swapping = false; return; }
  curtain.classList.add('tire');
  setTimeout(() => { swap(); setTimeout(() => { curtain.classList.remove('tire'); swapping = false; }, 120); }, 470);
}
$$('#sapins button').forEach((b) => b.addEventListener('click', () => { chosen = b.dataset.sapin; learned.ganvie = true; $$('#sapins button').forEach((o) => o.setAttribute('aria-pressed', o === b)); chime(); }));

// ---------- les baluchons du pied du sapin ----------
const found = $('#trouvaille'), keys = $('#baluchons'), appel = $('#appel-cadeau'), rives = $('#sapins');
let held = -1, heldUntil = 0, pressed = null, circles = [];
const reachable = () => world && !admiring && desk.hidden && !book.open && !body.classList.contains('accroche') && ((p > 0.85 && p < 2.35) || p >= 7.6);
function placeGifts() {
  const on = reachable(); keys.hidden = !on;
  if (!on) { appel.hidden = true; return; }
  // un baluchon caché derrière un texte ne se touche pas
  const covers = $$('.texte, footer').map((e) => e.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < innerHeight && r.width);
  const behind = (a) => covers.some((r) => a.x > r.left - 8 && a.x < r.right + 8 && a.y > r.top - 6 && a.y < r.bottom);
  let opened = 0; const shown = [];
  $$('button', keys).forEach((b, i) => {
    const a = world.gifts.spot(i), done = world.gifts.opened(i);
    if (done) opened++;
    b.hidden = !a || done || behind(a);
    if (!b.hidden) shown.push({ i, b, x: a.x, y: a.y, s: Math.round(Math.max(44, Math.min(72, a.r * 1.7))) });
  });
  // les cercles ne se marchent pas dessus : on les écarte de côté
  shown.sort((u, v) => u.x - v.x);
  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < shown.length; i++) for (let k = i + 1; k < shown.length; k++) {
    const u = shown[i], v = shown[k], gap = 46 - (v.x - u.x); if (gap > 0 && Math.abs(v.y - u.y) < 44) { u.x -= gap / 2; v.x += gap / 2; }
  }
  const column = covers.find((r) => r.left > innerWidth * 0.3), over = column ? Math.max(0, ...shown.map((it) => it.x + 24 - column.left)) : 0;
  for (const it of shown) it.x -= over;
  circles = shown;
  for (const it of shown) { it.x = clamp(it.x, 26, innerWidth - 26); it.b.style.width = it.b.style.height = `${it.s}px`; it.b.style.transform = `translate(${Math.round(it.x)}px, ${Math.round(it.y)}px) translate(-50%, -50%)`; }
  const lake = chosen === 'ganvie' && p >= 7.6;
  appel.textContent = !world.gifts.midnight ? (lake ? 'Touche un baluchon dans une pirogue' : 'Touche un baluchon pour écouter') : opened === 6 ? '' : 'Touche un baluchon pour l’ouvrir';
  appel.hidden = !appel.textContent || !shown.length || held >= 0;
  appel.style.top = appel.style.bottom = appel.style.left = '';
  if (!appel.hidden && (portrait() || innerWidth < 950)) { // sur petit écran, le mot se pose au-dessus des baluchons
    const half = appel.offsetWidth / 2, mid = shown.reduce((t, it) => t + it.x, 0) / shown.length;
    const floor = hint.hidden ? 76 : hint.getBoundingClientRect().bottom + 8, top = Math.min(...shown.map((it) => it.y - it.s / 2)) - appel.offsetHeight - 10;
    if (top < floor) appel.hidden = true;
    else {
      let x = clamp(mid, half + 8, innerWidth - half - 8);
      for (const r of covers) if (top + appel.offsetHeight > r.top && top < r.bottom && x + half > r.left && x - half < r.right) {
        if (r.left >= half * 2 + 16) x = r.left - half - 8; else if (innerWidth - r.right >= half * 2 + 16) x = r.right + half + 8; else appel.hidden = true;
      }
      appel.style.left = `${x}px`; appel.style.top = `${top}px`; appel.style.bottom = 'auto';
    }
  }
}
const drop = () => { held = -1; found.hidden = true; };
function follow() { // le mot suit son baluchon, ou l'objet qui en est sorti
  if (held < 0) return; const a = reachable() && world.gifts.anchor(held); if (!a || performance.now() > heldUntil) return drop();
  const w = found.offsetWidth, h = found.offsetHeight, y = a.top - h - 12 > 74 ? a.top - h - 12 : a.bottom + 10;
  found.style.transform = `translate(${Math.round(clamp(a.x - w / 2, 12, innerWidth - w - 12))}px,${Math.round(clamp(y, 74, innerHeight - h - 8))}px)`;
}
function unwrap(i) {
  if (!reachable()) return;
  const r = world.gifts.tap(i); learned.cadeau = true; hide(); held = i; heldUntil = performance.now() + (r.opened ? 7000 : 3200);
  $('strong', found).textContent = r.titre; $('span', found).textContent = r.count === 6 ? `${r.mot} Les six sont ouverts, joyeux Noël !` : r.mot; found.hidden = false; follow();
  if (r.opened) { chime(); if (r.count === 6) world.gifts.hop(); } else rattle(i);
}
keys.innerHTML = Array.from({ length: 6 }, (_, i) => `<button type="button">Toucher le baluchon ${i + 1}</button>`).join('');
$$('button', keys).forEach((b, i) => b.addEventListener('click', () => unwrap(i)));
// Le doigt suit les cercles affichés (ils sont écartés de leur baluchon) ; ailleurs, on vise le baluchon lui-même.
function giftAt(x, y) {
  let best = -1, near = 1;
  if (!keys.hidden) for (const c of circles) { const d = Math.hypot(c.x - x, c.y - y) / (c.s / 2); if (d <= near) { near = d; best = c.i; } }
  return best >= 0 ? best : world.gifts.pick(x, y);
}
addEventListener('pointerdown', (e) => { pressed = { x: e.clientX, y: e.clientY, gift: reachable() ? giftAt(e.clientX, e.clientY) : -1 }; });
addEventListener('pointerup', (e) => {
  if (!reachable() || !pressed || Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 10 || inUI(e.target)) return;
  const i = pressed.gift; if (i >= 0) unwrap(i);
});

// ---------- gestes : tourner l'arbre ou une statue, lire un cauri ----------
let drag = null; const learned = { defile: false, statue: false, sapin: false, cauri: false, cadeau: false, ganvie: false }, hint = $('#indice');
const statue = () => (Math.abs(p - 5) < 0.24 ? 'guera' : Math.abs(p - 6) < 0.24 ? 'amazone' : Math.abs(p - 4) < 0.24 ? 'abomey' : null);
const free = () => p > 7.6 || p < 0.25, inUI = (t) => t.closest?.('a,button,input,textarea,label,dialog,footer,details,.atelier,.invite');
const rotate = (dx) => { const k = statue(); if (k) { world.turnStatue(k, dx * 0.0085); if (k !== 'abomey') learned.statue = true; } else if (free()) { world.turn(-dx * 0.0062); if (p > 7) { learned.sapin = true; world.cue.dismiss(); } } };
addEventListener('pointerdown', (e) => { if (world && (free() || statue()) && !inUI(e.target)) drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId }; });
addEventListener('pointermove', (e) => {
  if (!world) return; if (e.pointerType === 'mouse') { world.parallax((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); if (!drag && !inUI(e.target)) { let c = free() || statue() ? 'grab' : ''; if (p > 7.6) { const i = world.pick(e.clientX, e.clientY); if (i !== shown) i >= 0 ? show(i) : hideAt === Infinity && hide(); if (i >= 0) { c = 'pointer'; learned.cauri = true; } } const g = reachable() && !drag && !inUI(e.target) ? giftAt(e.clientX, e.clientY) : -1; world.gifts.setHover(g); if (g >= 0) c = 'pointer'; body.style.cursor = c; } }
  if (drag && drag.id === e.pointerId) { const dx = e.clientX - drag.x; drag.x = e.clientX; drag.moved += Math.abs(dx); if (drag.moved > 5) { rotate(dx); if (e.pointerType === 'mouse') body.style.cursor = 'grabbing'; } }
});
const up = (e) => { if (!drag || drag.id !== e.pointerId) return; const tap = drag.moved < 8 && Math.abs(e.clientY - drag.y) < 10; drag = null; body.style.cursor = ''; if (tap && p > 7.6 && e.type === 'pointerup' && !(reachable() && pressed?.gift >= 0)) { const i = world.pick(e.clientX, e.clientY); i >= 0 ? (show(i, 6000), (learned.cauri = true)) : hide(); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('keydown', (e) => { if (!world || !/^Arrow(Left|Right)$/.test(e.key) || /INPUT|TEXTAREA/.test(document.activeElement?.tagName) || book.open) return; if (free() || statue()) { e.preventDefault(); rotate(e.key === 'ArrowLeft' ? -46 : 46); } });
$('#scene').style.touchAction = 'pan-y'; $('main').style.touchAction = 'pan-y pinch-zoom';

// Un indice discret au moment où un geste devient utile. Il disparaît dès que le geste est fait, et ne revient pas.
const mouse = matchMedia('(pointer: fine)').matches, words = {
  defile: ['defile', mouse ? 'Fais défiler pour bâtir le sapin' : 'Glisse vers le haut pour bâtir', 0.7, 0.93], statue: ['glisse', mouse ? 'Fais tourner la statue : glisse, ou ← →' : 'Glisse pour faire tourner la statue', 0.715, 0.93],
  sapin: ['glisse', mouse ? 'Attrape le sapin et fais-le tourner, ou ← →' : 'Glisse de côté pour tourner le sapin', 0.5, 0.12], cauri: ['touche', mouse ? 'Survole un grand cauri pour lire son vœu' : 'Touche un grand cauri pour lire son vœu', 0.5, 0.12], cadeau: ['touche', 'Un baluchon frémit : touche-le', 0.5, 0.9], ganvie: ['touche', 'Tu peux aussi voir le sapin à Ganvié, sur le lac', 0.5, 0.16] };
let hinted = '', since = 0;
const turnable = () => world && !admiring && p > 7.85 && desk.hidden && !book.open && !body.classList.contains('accroche');
function guide(now) {
  world?.cue.set(!!turnable() && !learned.sapin);
  if (p > 0.08) learned.defile = true; const calm = !drag && desk.hidden && invite.hidden && !book.open && !body.classList.contains('accroche');
  const w = !calm || admiring ? '' : p < 0.12 && !learned.defile ? 'defile' : !world ? '' : turnable() && !learned.sapin && (now - since < 9000 || hinted !== 'sapin') ? 'sapin' : (statue() === 'guera' || statue() === 'amazone') && Math.abs(p - Math.round(p)) < 0.16 && !learned.statue ? 'statue' : p > 7.8 && !learned.sapin ? 'sapin' : p > 7.8 && all.length && !learned.cauri ? 'cauri' : '';
  if (w !== hinted) { hinted = w; since = now; hint.hidden = true; } if (!w || !hint.hidden || now - since < (w === 'defile' ? 1100 : 1500)) return;
  let [g, t, x, y] = words[w], m = portrait();
  if (w === 'defile' && !m && innerHeight < 500) x = 0.56;
  if (w === 'sapin' && !m) { const a = world.cueAnchor(); x = clamp(a.x / innerWidth, 0.15, 0.42); y = clamp((a.y - 36) / innerHeight, 0.14, 0.48); } hint.dataset.geste = g; $('span', hint).textContent = t; hint.style.setProperty('--ix', (m ? 50 : x * 100) + '%'); hint.style.setProperty('--iy', m ? `max(${w === 'defile' ? '15%, 92px' : '14%, 104px'})` : y * 100 + '%'); hint.hidden = false;
  if (!m) { const half = hint.offsetWidth / 2 + 10; hint.style.setProperty('--ix', clamp(x * innerWidth, half, innerWidth - half) + 'px'); } // jamais coupé au bord
}

$('#son').addEventListener('click', async (e) => { const b = e.currentTarget; try { const on = await toggleSound(); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Couper le son' : 'Activer le son : le vent et Douce nuit'); } catch { b.hidden = true; } });

// ---------- admirer le sapin : plus de texte, juste l'arbre, ses couleurs et le ciel ----------
const show3D = $('#scenette'); let backTo = null, showOpener = null, moving = false, testing = false;
const bench = creerPanneau({ monde: () => world, sortir: () => leaveShow() });
const under = (fn) => { if (moving) return; moving = true; curtain.classList.add('tire'); setTimeout(() => { fn(); setTimeout(() => { curtain.classList.remove('tire'); moving = false; }, 850); }, reduced ? 0 : 460); };
const jump = (y) => { if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); };
const setShow = (on) => { admiring = on; body.classList.toggle('admire', on); for (const e of [$('main'), $('.barre'), $('.fil')]) e.inert = on; show3D.hidden = !on || testing; bench.ouvrir(on && testing); body.classList.toggle('essai', on && testing); world?.essayer(on && testing); world?.admire(on); if (on) lenis?.stop(); else lenis?.start(); hide(); drop(); };
function enterShow(from, test = false) {
  if (!world || admiring || moving) return; testing = test; showOpener = from; closeDesk(); const y = centers.at(-1), far = p < 7.6; backTo = far ? scrollY : null;
  const go = () => { if (test && chosen === 'ganvie') $('[data-sapin]:not([data-sapin=ganvie])')?.click(); if (far) jump(y); setShow(true); if (test) return $('#b-vent').focus({ preventScroll: true }); $('.ambiances').hidden = chosen === 'ganvie'; $('#scenette-mot').hidden = false; setTimeout(() => { $('#scenette-mot').hidden = true; }, 7000); $('[data-ambiance]').focus({ preventScroll: true }); };
  far ? under(go) : go();
}
function leaveShow() { if (!admiring || moving) return; const go = () => { setShow(false); if (backTo !== null) jump(backTo); backTo = null; showOpener?.focus?.({ preventScroll: true }); }; backTo !== null ? under(go) : go(); }
$$('[data-admirer]').forEach((b) => b.addEventListener('click', () => enterShow(b)));
$$('[data-essai]').forEach((b) => b.addEventListener('click', () => enterShow(b, true)));
$('[data-ville]').addEventListener('click', () => { if (world) under(() => jump((townAt[0] + townAt[1]) / 2)); });
$('#quitter').addEventListener('click', leaveShow);
$$('[data-ambiance]').forEach((b) => b.addEventListener('click', () => { world?.palette(+b.dataset.ambiance); $$('[data-ambiance]').forEach((o) => o.setAttribute('aria-pressed', o === b)); chime(); }));
addEventListener('wheel', (e) => { if (admiring && !e.target.closest?.('.banc, .note')) world?.zoom(Math.exp(e.deltaY * 0.0009)); }, { passive: true });
let tapAt = null;
addEventListener('pointerdown', (e) => { tapAt = admiring && !e.target.closest('.scenette-barre, .banc, .note') ? { x: e.clientX, y: e.clientY } : null; if (tapAt) world.hold(true); });
addEventListener('pointerup', (e) => { if (!tapAt) return; world.hold(false); if (admiring && !testing && Math.hypot(e.clientX - tapAt.x, e.clientY - tapAt.y) < 8 && world.pick(e.clientX, e.clientY) < 0) world.burst(e.clientX, Math.min(e.clientY, innerHeight * 0.55)); tapAt = null; });
addEventListener('pointercancel', () => { tapAt = null; world?.hold(false); });
$('#photo').addEventListener('click', async () => {
  if (!snap) return; const src = snap(), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = src.width; c.height = src.height; g.drawImage(src, 0, 0);
  const u = Math.min(c.width, c.height) / 100; g.textAlign = 'center'; g.shadowColor = '#10060a'; g.shadowBlur = u * 2; g.fillStyle = '#ffb648'; g.font = `700 ${u * 6}px "Mountains of Christmas"`; g.fillText('Noël sous l’harmattan', c.width / 2, c.height - u * 7);
  g.fillStyle = '#fbeed6'; g.font = `560 ${u * 2.3}px "Host Grotesk Variable"`; g.fillText('Joyeux Noël du Bénin', c.width / 2, c.height - u * 3);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92)); if (!blob) return; const f = new File([blob], 'sapin-harmattan.jpg', { type: 'image/jpeg' });
  try { if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else save(f); } catch { /* partage annulé */ }
});

// ---------- scène ----------
function pickQuality(gl) {
  const ask = new URLSearchParams(location.search).get('q'); if (['high', 'mid', 'low'].includes(ask)) return ask;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'soft';
  const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
  if (touch || innerWidth < 760) return cores <= 4 || mem <= 3 || /mali-(4|t|g3|g5[0-2])|adreno.*\b[2-5]\d\d\b|powervr/i.test(gpu) ? 'low' : 'mid';
  return cores <= 4 || /intel.*(hd|uhd) graphics/i.test(gpu) ? 'mid' : 'high';
}
async function start() {
  const canvas = $('#scene'), gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
  if (!gl) return no3D(); const quality = pickQuality(gl); if (quality === 'soft') return no3D();
  await Promise.all(['700 40px "Mountains of Christmas"', '800 40px "Big Shoulders Stencil Variable"', '600 40px "Host Grotesk Variable"', '500 40px "Martian Mono Variable"'].map((f) => document.fonts?.load(f, 'Bénin').catch(() => {}))); // les panneaux sont peints avec ces polices
  const [THREE, { createWorld, QUALITY }, { parseModel }, { pagne }, ...files] = await Promise.all([import('three'), import('./world/world.js'), import('./world/sites.js'), import('./world/textures.js'), ...['amazone', 'guera', 'captif', 'pecheur'].map((n) => fetch(`./models/${n}.json`).then((r) => { if (!r.ok) throw new Error(n); return r.json(); }).then((j) => Uint8Array.from(atob(j.forme), (c) => c.charCodeAt(0)).buffer))]);
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true }), q = QUALITY[quality];
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const noel = await fetch('./models/pere-noel.json').then((r) => { if (!r.ok) throw new Error('pere-noel'); return r.json(); });
  const models = { noel, amazone: parseModel(files[0]), guera: parseModel(files[1]), captif: parseModel(files[2]), pecheur: parseModel(files[3]) };
  const w = createWorld({ renderer, quality, models, reduced, onBurst: boom }); let post = null, dpr = Math.min(devicePixelRatio || 1, q.dpr), W = 0, H = 0;
  if (q.post) try { const { createPost } = await import('./world/post.js'); renderer.toneMapping = THREE.NoToneMapping; post = createPost(renderer, w.scene, w.camera); } catch { post = null; renderer.autoClear = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; }
  const size = () => { W = canvas.clientWidth; H = canvas.clientHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); post?.setSize(W, H, false); w.resize(W, H, dpr); };
  size();
  w.street(true); w.update(7.4, 0, 0); post ? post.render(0) : renderer.render(w.scene, w.camera); w.street(false);
  for (const k of [3, 1.5, 0.5, 4, 4.5, 5.5, 6.5, 7, 0]) { w.update(k, 0, 0); post ? post.render(0) : renderer.render(w.scene, w.camera); await new Promise((r) => setTimeout(r)); } // chauffe : tout est compilé avant le lever de rideau
  let lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => { const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName); if (innerWidth === lastW && (typing || Math.abs(innerHeight - lastH) < 160)) return; lastW = innerWidth; lastH = innerHeight; size(); measure(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); no3D(); });
  snap = () => { post ? post.render(0) : renderer.render(w.scene, w.camera); return canvas; };
  $$('[data-admirer], [data-ville], [data-essai]').forEach((b) => { b.hidden = false; });
  world = w; w.setWishCount(all.length); santa.setCloth([0, 1, 2].map((k) => pagne(k).image.toDataURL('image/jpeg', 0.8))); let t = 0, prev = performance.now(), slow = 0, n = 0, sum = 0, eased = p;
  const frame = (now) => {
    if (world !== w) return; requestAnimationFrame(frame); if (document.hidden) { prev = now; return; }
    const raw = now - prev, dt = Math.min(0.12, raw / 1000); prev = now; t += dt;
    eased = reduced ? Math.round(p) : eased + (p - eased) * Math.min(1, dt * 9);
    w.relax(dt, !free() && !drag && !body.classList.contains('accroche')); w.restStatues(dt, statue()); w.update(eased, t, dt); post ? post.render(dt) : renderer.render(w.scene, w.camera);
    if (shown >= 0) { if (now > hideAt || p < 7.5) hide(); else moveBubble(); }
    if (raw < 250) { sum += raw; n++; } if (n === 50) { // résolution adaptée à la machine
      const avg = sum / n; n = sum = 0;
      if (avg > 25 && ++slow > 1) { slow = 0; if (dpr > 0.8) { dpr = Math.max(0.75, dpr * 0.82); size(); } else if (post) { post.dispose(); post = null; renderer.autoClear = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; w.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); size(); } } else if (avg < 25) slow = 0;
    }
  };
  requestAnimationFrame((x) => { frame(x); requestAnimationFrame(() => body.classList.remove('attente')); });
}

// ---------- départ ----------
measure(); drawCount();
const foot = $('footer'), loop = (now) => { lenis?.raf(now); const q = progress(); if (Math.abs(q - p) > 1e-5 || current < 0) { p = q; drawText(); } visit(); placeSanta(); deliver(); guide(now); follow(); changeTree(); placeGifts(); rives.hidden = !(world && p >= 7.6); body.classList.toggle('au-pied', foot.getBoundingClientRect().top < innerHeight - 40); requestAnimationFrame(loop); };
requestAnimationFrame(loop); addEventListener('load', measure); document.fonts?.ready.then(measure);
addEventListener('resize', () => { if (!world) { measure(); if (body.classList.contains('sans-3d')) poster(Math.round(p)); } });
wishes.ready.then(() => { refresh(); if (wishes.shared) setInterval(() => { if (!document.hidden && p > 6) refresh(); }, 30000); });
start().catch((e) => { console.error(e); no3D(); });
if (location.hash === '#voeux') requestAnimationFrame(() => goTo('voeux'));
console.log('%cNoël sous l’harmattan%c\nUn sapin, cinq étages, une grue, et tes vœux dans des cauris.\nTout est dessiné en code : three.js, GSAP, et des calculs de distance pour les statues.\nJoyeux Noël à toi qui ouvres la console.', 'font:900 26px sans-serif;color:#ffb648;background:#060d33;padding:6px 14px;border-radius:8px', 'font:13px monospace;line-height:1.7');
