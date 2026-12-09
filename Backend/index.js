const { createPool } = require('./config/db');
const path = require('node:path');
const { createApp } = require('./app');

let db;
async function start() {
  db = createPool();
  const app = createApp({
    db,
    secret: process.env.JWT_SECRET,
    origins: [
      ...(process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173').split(',').map((origin) => origin.trim()),
      // Render sets RENDER_EXTERNAL_URL to the service's own address.
      ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL] : []),
    ],
    staticDir: process.env.STATIC_DIR && path.resolve(__dirname, process.env.STATIC_DIR),
  });
  const result = await db.query('SELECT 1 FROM gradbridge.schema_migrations WHERE version = 6');
  if (!result.rowCount) throw new Error('Run the database migration before starting the API.');
  const port = Number(process.env.PORT || 3001);
  // Hosting platforms set HOST=0.0.0.0 so the API accepts outside traffic.
  const host = process.env.HOST || '127.0.0.1';
  const server = app.listen(port, host, () => console.info(`GradBridge API listening on http://${host}:${port}`));
  server.on('error', (error) => {
    console.error('API listen failed', error.code);
    process.exitCode = 1;
    void db.end();
  });
  function stop() {
    server.close(() => void db.end());
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

start().catch(async (error) => {
  console.error(error.code ? `API startup failed (${error.code}). Check database settings and run the migration.` : error.message);
  await db?.end();
  process.exitCode = 1;
});
