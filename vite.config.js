import { createReadStream, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import { clientIp, handleVoeux } from './server/voeux.js';

const readBody = (req) => new Promise((resolve, reject) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    if (!chunks.length) return resolve({});
    try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { resolve({}); }
  });
  req.on('error', reject);
});

function voeuxApi() {
  const attach = (server) => {
    server.middlewares.use(async (req, res, next) => {
      const path = req.url?.split('?')[0];
      if (path !== '/api/voeux') return next();
      try {
        const body = req.method === 'POST' ? await readBody(req) : {};
        const out = await handleVoeux({
          method: req.method,
          body,
          ip: clientIp(req.headers, req.socket?.remoteAddress),
        });
        res.statusCode = out.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(out.json));
      } catch (err) {
        console.error(err);
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ message: 'Le vœu n’est pas passé. Réessaie dans un instant.' }));
      }
    });
  };
  return { name: 'voeux-api', configureServer: attach, configurePreviewServer: attach };
}

function policePrivee() {
  const file = resolve('local/typo/Snowhouse_demo.otf');
  return {
    name: 'police-privee',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/__prive/snowhouse.otf') return next();
        if (!existsSync(file)) { res.statusCode = 404; return res.end(); }
        res.setHeader('Content-Type', 'font/otf');
        res.setHeader('Cache-Control', 'no-store');
        createReadStream(file).pipe(res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (env.DATABASE_URL && !process.env.DATABASE_URL) process.env.DATABASE_URL = env.DATABASE_URL;
  return {
    base: './',
    plugins: [voeuxApi(), policePrivee()],
    build: { target: 'es2022', chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
  };
});
