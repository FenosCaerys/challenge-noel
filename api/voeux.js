import { clientIp, handleVoeux } from '../server/voeux.js';

const readBody = (req) => {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body) {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
};

export default async function handler(req, res) {
  try {
    const out = await handleVoeux({
      method: req.method,
      body: readBody(req),
      ip: clientIp(req.headers, req.socket?.remoteAddress),
    });
    res.status(out.status).json(out.json);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Le vœu n’est pas passé. Réessaie dans un instant.' });
  }
}
