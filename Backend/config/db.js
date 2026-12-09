const path = require('node:path');
const { Pool } = require('pg');

require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

function createPool() {
  // Hosted platforms such as Render provide one DATABASE_URL; local runs use the PG* variables.
  const url = process.env.DATABASE_URL;
  if (!url && !process.env.PGPASSWORD) throw new Error('Set PGPASSWORD in Backend/.env.');
  const pool = new Pool(url ? { connectionString: url, connectionTimeoutMillis: 5000 } : {
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT || 5433),
    database: process.env.PGDATABASE || 'gradbridge_db',
    user: process.env.PGUSER || 'postgres',
    connectionTimeoutMillis: 5000,
  });
  pool.on('error', (error) => console.error('PostgreSQL idle connection error', error.code || error.name));
  return pool;
}

module.exports = { createPool };
