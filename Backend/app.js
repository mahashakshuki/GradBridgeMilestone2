const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { installAuth } = require('./auth');
const { installResources } = require('./resources');
const { HttpError } = require('./validation');

function createApp({ db, secret, origins = [], staticDir, log = console }) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) {
    throw new Error('Set JWT_SECRET to a random value of at least 32 bytes.');
  }
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const started = process.hrtime.bigint();
    res.on('finish', () => log.info(JSON.stringify({
      method: req.method,
      route: req.route?.path || 'unmatched',
      status: res.statusCode,
      ms: Number(process.hrtime.bigint() - started) / 1e6,
    })));
    next();
  });
  app.use(cors((req, done) => {
    const origin = req.get('Origin');
    // Allow listed origins, and the site's own origin when the API also serves the frontend.
    let sameSite = false;
    if (staticDir && origin) {
      try { sameSite = new URL(origin).host === req.get('Host'); } catch { sameSite = false; }
    }
    if (origin && !sameSite && !origins.includes(origin)) return done(new HttpError(403, 'Origin is not allowed.'));
    done(null, {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    });
  }));
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', async (req, res) => {
    const result = await db.query('SELECT 1 FROM gradbridge.schema_migrations WHERE version = 6');
    if (!result.rowCount) throw new HttpError(503, 'Database migration required.');
    res.json({ status: 'ok' });
  });
  const authorize = installAuth(app, db, secret);
  installResources(app, db, authorize);
  if (staticDir) {
    // One service for everything: serve the built frontend and fall back to index.html for client routes.
    app.use(express.static(staticDir, {
      maxAge: '7d',
      setHeaders(res, file) { if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); },
    }));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }
  app.use((req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large.' });
    if (error.status === 415) return res.status(415).json({ error: 'Unsupported request encoding.' });
    log.error('Request failed', error.code || error.name);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });
  return app;
}

module.exports = { createApp };
