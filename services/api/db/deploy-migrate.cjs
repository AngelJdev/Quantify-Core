const { Pool } = require('pg');
const { migrate } = require('./migrate.cjs');

(async () => {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error('DATABASE_URL is required');
  }
  const parsed = new URL(rawUrl);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('Invalid PostgreSQL URL');
  }

  const pool = new Pool({
    connectionString: rawUrl,
    connectionTimeoutMillis: 10000,
  });
  try {
    await pool.query('CREATE SCHEMA IF NOT EXISTS keycloak');
    const applied = await migrate(pool);
    console.log('Cloud database ready: keycloak schema ensured; new migrations applied:', applied.length);
  } finally {
    await pool.end();
  }
})().catch(() => {
  console.error('Cloud migration failed; inspect database connectivity and schema without logging credentials.');
  process.exitCode = 1;
});
