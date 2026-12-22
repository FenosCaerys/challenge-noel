// Les vœux : base Neon via /api/voeux si elle répond, sinon cet appareil.
export const LIMITS = { nom: 24, texte: 140, affiches: 160 };
export let shared = false;
const LOCAL = 'noel-harmattan:voeux:v1';
const API = '/api/voeux';
let cached = null;

export const clean = (s, max) => String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export class WishError extends Error {}
export function check({ nom, texte }) {
  const w = { nom: clean(nom, LIMITS.nom) || 'Anonyme', texte: clean(texte, LIMITS.texte) };
  if (w.texte.length < 3) throw new WishError('Écris au moins trois caractères.');
  if (/(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|bj|io|ru|xyz|app|dev)\b)/i.test(w.texte + ' ' + w.nom)) throw new WishError('Les liens ne sont pas acceptés, juste des mots.');
  return w;
}

const call = async (init = {}) => {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
  try { return await fetch(API, { ...init, signal: ctl.signal, headers: { 'Content-Type': 'application/json', ...init.headers } }); } finally { clearTimeout(to); }
};
const localList = () => { try { const l = JSON.parse(localStorage.getItem(LOCAL)); return Array.isArray(l) ? l : []; } catch { return []; } };

export const ready = (async () => {
  try {
    const r = await call();
    if (!r.ok) return;
    cached = await r.json();
    shared = Array.isArray(cached?.voeux);
  } catch { shared = false; }
})();

// Renvoie { voeux: du plus ancien au plus récent, total }. Le numéro d'un cauri est son identifiant dans la base : unique, et il ne change jamais.
export async function list() {
  await ready;
  if (!shared) { const l = localList(); return { voeux: l.map((v, i) => ({ ...v, numero: i + 1 })).slice(-LIMITS.affiches), total: l.length }; }
  if (cached) { const r = cached; cached = null; return r; }
  const r = await call();
  if (!r.ok) throw new Error('lecture ' + r.status);
  return r.json();
}

export async function add(input) {
  await ready;
  const w = check(input);
  if (!shared) {
    const l = localList(), last = l[l.length - 1];
    if (last && last.texte === w.texte && last.nom === w.nom) throw new WishError('Ce vœu est déjà sur le sapin.');
    const v = { id: Date.now(), ...w, cree_le: new Date().toISOString() };
    try { localStorage.setItem(LOCAL, JSON.stringify([...l, v].slice(-300))); } catch { /* navigation privée : le vœu reste le temps de la visite */ }
    return { ...v, numero: l.length + 1 };
  }
  let r;
  try { r = await call({ method: 'POST', body: JSON.stringify({ nom: w.nom, texte: w.texte, piege: input.piege || '' }) }); } catch { throw new WishError('Le réseau ne répond pas. Ton vœu est encore dans le formulaire, réessaie.'); }
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new WishError(body?.message || 'Le vœu n’est pas passé. Réessaie dans un instant.');
  return { ...body, numero: body.numero ?? body.id };
}
