import fs from 'node:fs';
import pg from 'pg';

const env = Object.fromEntries(
  fs.readFileSync('.env', 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#') && l.includes('=')).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i), l.slice(i + 1)];
  }),
);
const pooled = (env.DATABASE_URL_UNPOOLED || env.DATABASE_URL || '').trim();
if (!pooled) {
  console.error('DATABASE_URL manquant dans .env');
  process.exit(1);
}
const url = pooled.replace('-pooler.', '.');
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(fs.readFileSync('db/schema.sql', 'utf8'));
await client.end();
console.log('Schéma des vœux appliqué.');
