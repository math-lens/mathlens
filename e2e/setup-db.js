/* eslint-disable @typescript-eslint/no-require-imports */
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const ADMIN_DATABASE_URL =
  process.env.ADMIN_DATABASE_URL ||
  'postgresql://mathlens:mathlens@localhost:5432/postgres';

const TEST_DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://mathlens:mathlens@localhost:5432/mathlens_e2e';

async function setupDatabase() {
  console.log('[setup-db] Initializing mathlens_e2e database...');

  // 1. Connect to default postgres DB to drop/recreate mathlens_e2e
  const adminClient = new Client({ connectionString: ADMIN_DATABASE_URL });
  await adminClient.connect();
  try {
    // Terminate existing connections to mathlens_e2e if any
    await adminClient.query(`
      SELECT pg_terminate_backend(pg_stat_activity.pid)
      FROM pg_stat_activity
      WHERE pg_stat_activity.datname = 'mathlens_e2e'
        AND pid <> pg_backend_pid();
    `);
  } catch {
    // Ignore error if database does not exist yet
  }
  await adminClient.query('DROP DATABASE IF EXISTS mathlens_e2e;');
  await adminClient.query('CREATE DATABASE mathlens_e2e;');
  await adminClient.end();
  console.log('[setup-db] Recreated database mathlens_e2e.');

  // 2. Connect to mathlens_e2e and apply schema.sql
  const testClient = new Client({ connectionString: TEST_DATABASE_URL });
  await testClient.connect();

  const schemaPath = path.resolve(__dirname, '../schema.sql');
  console.log(`[setup-db] Applying ${schemaPath}...`);
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await testClient.query(schemaSql);

  // 3. Apply all migrations in order
  const migrationsDir = path.resolve(__dirname, '../migrations');
  if (fs.existsSync(migrationsDir)) {
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of migrationFiles) {
      const filePath = path.join(migrationsDir, file);
      console.log(`[setup-db] Applying migration ${file}...`);
      const migrationSql = fs.readFileSync(filePath, 'utf-8');
      await testClient.query(migrationSql);
    }
  }

  await testClient.end();
  console.log('[setup-db] mathlens_e2e setup complete.');
}

if (require.main === module) {
  setupDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[setup-db] Failed to setup database:', err);
      process.exit(1);
    });
}

module.exports = { setupDatabase };
