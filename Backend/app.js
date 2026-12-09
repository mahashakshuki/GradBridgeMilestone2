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
  app.use(cors({
    origin(origin, done) {
      if (!origin || origins.includes(origin)) return done(null, true);
      done(new HttpError(403, 'Origin is not allowed.'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'ngrok-skip-browser-warning'],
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
    // Hosted single-service mode: serve the built React app, and send other
    // page paths to index.html so React Router can handle them.
    app.use(express.static(staticDir, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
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
