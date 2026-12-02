/**
 * MySQL Connection Pool Configuration (mysql2/promise)
 * Compatible with GoDaddy cPanel MySQL, Local MySQL Workbench, and Aiven SSL MySQL.
 */
const mysql = require('mysql2/promise');
const config = require('./env');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  queueLimit: 0,
  timezone: '+00:00',
  charset: 'utf8mb4',
});

/**
 * Verifies database reachability without altering schema at runtime.
 * @returns {Promise<boolean>}
 */
async function checkConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

module.exports = pool;
module.exports.pool = pool;
module.exports.checkConnection = checkConnection;

module.exports.pool = pool;
module.exports.checkConnection = checkConnection;