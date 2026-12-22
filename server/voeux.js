import { getPool } from './db.js';

const LIMIT = 160;

const asWish = (row) => ({
  id: Number(row.id),
  nom: row.nom,
  texte: row.texte,
  cree_le: row.cree_le,
  numero: Number(row.id),
});

export function clientIp(headers = {}, fallback = '') {
  const h = (name) => {
    const v = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(v) ? v[0] : v;
  };
  const raw = h('cf-connecting-ip') || h('x-real-ip') || String(h('x-forwarded-for') || '').split(',')[0] || fallback;
  return String(raw || 'inconnue').trim() || 'inconnue';
}

export async function handleVoeux({ method, body, ip }) {
  const pool = getPool();
  if (!pool) return { status: 503, json: { message: 'Base indisponible.' } };

  if (method === 'GET') {
    const list = await pool.query(
      'select id, nom, texte, cree_le from public.voeux where not masque order by id desc limit $1',
      [LIMIT],
    );
    const count = await pool.query('select count(*)::int as n from public.voeux where not masque');
    return { status: 200, json: { voeux: list.rows.reverse().map(asWish), total: count.rows[0].n } };
  }

  if (method === 'POST') {
    try {
      const { rows } = await pool.query(
        'select id, nom, texte, cree_le from public.accrocher_voeu($1, $2, $3, $4)',
        [body?.nom ?? '', body?.texte ?? '', body?.piege ?? '', ip || 'inconnue'],
      );
      return { status: 200, json: asWish(rows[0]) };
    } catch (err) {
      if (err?.code === 'P0001') return { status: 400, json: { message: err.message } };
      throw err;
    }
  }

  return { status: 405, json: { message: 'Méthode refusée.' } };
}
