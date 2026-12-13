const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { createPool } = require('./config/db');

async function migrate(pool, { inspectOnly = false, log = console } = {}) {
  const client = await pool.connect();
  try {
    await client.query(inspectOnly ? 'BEGIN READ ONLY' : 'BEGIN');
    if (!inspectOnly) await client.query('SELECT pg_advisory_xact_lock(142360501)');
    const { rows } = await client.query(`
      SELECT table_schema, table_name, column_name, data_type
      FROM information_schema.columns
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
        AND table_schema NOT LIKE 'pg_%'
      ORDER BY table_schema, table_name, ordinal_position
    `);
    log.table(rows);
    if (!inspectOnly) {
      const { rows: [state] } = await client.query(`
        SELECT to_regclass('gradbridge.schema_migrations') AS migrations,
          EXISTS (SELECT FROM pg_namespace WHERE nspname = 'gradbridge') AS schema_exists
      `);
      if (state.schema_exists && !state.migrations) {
        throw new Error('Existing gradbridge schema requires review before migration.');
      }
      if (!state.migrations) {
        const sql = await readFile(path.join(__dirname, 'migrations/001-initial.sql'), 'utf8');
        await client.query(sql);
        await client.query(`
          CREATE TABLE gradbridge.schema_migrations (version integer PRIMARY KEY);
          INSERT INTO gradbridge.schema_migrations VALUES (1);
        `);
      } else {
        const { rowCount } = await client.query('SELECT 1 FROM gradbridge.schema_migrations WHERE version = 1');
        if (!rowCount) throw new Error('Unrecognized migration history. Review the schema before migrating.');
      }
      for (const [version, filename] of [
        [2, '002-readiness.sql'],
        [3, '003-application-tasks.sql'],
        [4, '004-school-photos.sql'],
        [5, '005-university-catalog.sql'],
        [6, '006-demo-catalog.sql'],
        [7, '007-autonomous-agent.sql'],
      ]) {
        const { rowCount } = await client.query('SELECT 1 FROM gradbridge.schema_migrations WHERE version = $1', [version]);
        if (!rowCount) {
          await client.query(await readFile(path.join(__dirname, 'migrations', filename), 'utf8'));
          await client.query('INSERT INTO gradbridge.schema_migrations VALUES ($1)', [version]);
        }
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  let pool;
  Promise.resolve().then(async () => {
    pool = createPool();
    await migrate(pool, { inspectOnly: process.argv.includes('--inspect') });
  }).catch((error) => {
    console.error(error.code ? `Database inspection or migration failed (${error.code}).` : error.message);
    process.exitCode = 1;
  }).finally(() => pool?.end());
}

module.exports = { migrate };
