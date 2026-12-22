import pg from 'pg';

const { Pool } = pg;
let pool;

export function getPool() {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) return null;
  if (!pool) {
    pool = new Pool({ connectionString: url, max: 5 });
    pool.on('error', (err) => console.error('neon', err));
  }
  return pool;
}
