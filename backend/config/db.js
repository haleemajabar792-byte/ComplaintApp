/**
 * MySQL Connection Pool Configuration (mysql2 callback pool + native Promise wrapper)
 * Avoids mysql2/promise `RangeError: Maximum call stack size exceeded` on Node 24
 * when connections reject, while preserving the exact `[rows, fields]` promise API.
 */
const mysql = require('mysql2');
const config = require('./env');

const rawPool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  queueLimit: 0,
  connectTimeout: 8000,
  timezone: '+00:00',
  charset: 'utf8mb4',
});

function wrapConnection(conn) {
  return {
    query(sql, params) {
      return new Promise((resolve, reject) => {
        const cb = (err, rows, fields) => (err ? reject(err) : resolve([rows, fields]));
        if (params !== undefined) conn.query(sql, params, cb);
        else conn.query(sql, cb);
      });
    },
    execute(sql, params) {
      return new Promise((resolve, reject) => {
        const cb = (err, rows, fields) => (err ? reject(err) : resolve([rows, fields]));
        if (params !== undefined) conn.execute(sql, params, cb);
        else conn.execute(sql, cb);
      });
    },
    beginTransaction() {
      return new Promise((resolve, reject) => {
        conn.beginTransaction((err) => (err ? reject(err) : resolve()));
      });
    },
    commit() {
      return new Promise((resolve, reject) => {
        conn.commit((err) => (err ? reject(err) : resolve()));
      });
    },
    rollback() {
      return new Promise((resolve) => {
        conn.rollback(() => resolve());
      });
    },
    ping() {
      return new Promise((resolve, reject) => {
        conn.ping((err) => (err ? reject(err) : resolve()));
      });
    },
    release() {
      conn.release();
    },
  };
}

const pool = {
  query(sql, params) {
    return new Promise((resolve, reject) => {
      const cb = (err, rows, fields) => (err ? reject(err) : resolve([rows, fields]));
      if (params !== undefined) rawPool.query(sql, params, cb);
      else rawPool.query(sql, cb);
    });
  },
  execute(sql, params) {
    return new Promise((resolve, reject) => {
      const cb = (err, rows, fields) => (err ? reject(err) : resolve([rows, fields]));
      if (params !== undefined) rawPool.execute(sql, params, cb);
      else rawPool.execute(sql, cb);
    });
  },
  getConnection() {
    return new Promise((resolve, reject) => {
      rawPool.getConnection((err, conn) => {
        if (err) return reject(err);
        return resolve(wrapConnection(conn));
      });
    });
  },
  end() {
    return new Promise((resolve, reject) => {
      rawPool.end((err) => (err ? reject(err) : resolve()));
    });
  },
};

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
