/**
 * Safe, repeatable schema updates.
 * Adds `username` and the simplified status enum without dropping rows.
 */
const pool = require('../config/db');

async function columnExists(table, column) {
  const [rows] = await pool.query(
    `SELECT COLUMN_NAME
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows.length > 0;
}

async function indexExists(table, indexName) {
  const [rows] = await pool.query(
    `SELECT INDEX_NAME
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [table, indexName]
  );
  return rows.length > 0;
}

async function tableExists(table) {
  const [rows] = await pool.query(
    `SELECT TABLE_NAME FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table]
  );
  return rows.length > 0;
}

async function ensureUsernameColumn() {
  if (!(await tableExists('users'))) return;

  if (!(await columnExists('users', 'username'))) {
    await pool.query(
      'ALTER TABLE users ADD COLUMN username VARCHAR(50) NULL AFTER name'
    );
    console.log('Added users.username');
  }

  await pool.query(`
    UPDATE users
    SET username = LOWER(SUBSTRING_INDEX(email, '@', 1))
    WHERE (username IS NULL OR username = '')
      AND email IS NOT NULL
      AND email <> ''
  `);

  const [dupes] = await pool.query(`
    SELECT username
    FROM users
    WHERE username IS NOT NULL AND username <> ''
    GROUP BY username
    HAVING COUNT(*) > 1
  `);

  for (const row of dupes) {
    const [owners] = await pool.query(
      'SELECT id FROM users WHERE username = ? ORDER BY id ASC',
      [row.username]
    );
    for (let i = 1; i < owners.length; i += 1) {
      const id = owners[i].id;
      let candidate = `${row.username}${id}`.slice(0, 50);
      const [taken] = await pool.query(
        'SELECT id FROM users WHERE username = ? AND id <> ? LIMIT 1',
        [candidate, id]
      );
      if (taken.length) candidate = `user${id}`;
      await pool.query('UPDATE users SET username = ? WHERE id = ?', [candidate, id]);
    }
  }

  if (!(await indexExists('users', 'uq_users_username'))) {
    await pool.query('ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)');
    console.log('Added unique index uq_users_username');
  }

  const [emailCol] = await pool.query(
    `SELECT IS_NULLABLE FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'email'`
  );
  if (emailCol[0] && emailCol[0].IS_NULLABLE === 'NO') {
    await pool.query('ALTER TABLE users MODIFY email VARCHAR(150) NULL');
    console.log('Made users.email nullable (existing emails kept)');
  }
}

async function ensureStatusEnum() {
  if (!(await tableExists('complaints'))) return;

  await pool.query(`
    ALTER TABLE complaints
    MODIFY status ENUM(
      'Submitted',
      'Pending',
      'In Progress',
      'Forwarded to Department',
      'Forwarded',
      'Resolved',
      'Closed',
      'Rejected',
      'Reopened'
    ) NOT NULL DEFAULT 'Pending'
  `);

  await pool.query("UPDATE complaints SET status = 'Pending' WHERE status = 'Submitted'");
  await pool.query("UPDATE complaints SET status = 'Forwarded' WHERE status = 'Forwarded to Department'");

  await pool.query(`
    ALTER TABLE complaints
    MODIFY status ENUM(
      'Pending',
      'In Progress',
      'Forwarded',
      'Resolved',
      'Closed',
      'Rejected',
      'Reopened'
    ) NOT NULL DEFAULT 'Pending'
  `);
}

async function ensureWorkflowSchema() {
  await ensureUsernameColumn();
  await ensureStatusEnum();
}

module.exports = { ensureWorkflowSchema };
