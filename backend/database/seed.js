/**
 * Database Seed Runner
 *
 * Usage:
 *   node database/seed.js
 *
 * Applies `database/seed.sql` idempotently using environment variables from `.env`.
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();

async function run() {
  const required = ['DB_HOST', 'DB_USER', 'DB_NAME'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required database environment variables: ${missing.join(', ')}`);
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    multipleStatements: true,
    timezone: '+00:00',
  });

  try {
    console.log('🌱 Seeding database from database/seed.sql...');
    const seedSql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
    await conn.query(seedSql);
    console.log('✅ Seed complete! Demo accounts and 20 complaints are ready.');
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
