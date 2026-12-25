/**
 * User Model (Unified Students, Admins, Super Admins, and Department Heads)
 */
const pool = require('../config/db');

const USER_PUBLIC_COLUMNS = `
  u.id, u.role_id, r.name AS role, u.department_id, d.name AS department_name,
  u.name, u.username, u.roll_number, u.email, u.phone, u.institute, u.program, u.semester,
  u.email_verified, u.email_verified_at, u.is_active, u.is_blocked,
  u.notify_push, u.notify_email, u.last_login_at, u.created_at, u.updated_at, u.deleted_at
`;

class User {
  static async findByUsername(username) {
    const normalized = String(username || '').trim().toLowerCase();
    if (!normalized) return null;
    const [rows] = await pool.query(
      `SELECT ${USER_PUBLIC_COLUMNS}, u.password_hash, u.failed_login_attempts, u.locked_until, u.push_token
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.username = ? AND u.deleted_at IS NULL
       LIMIT 1`,
      [normalized]
    );
    return rows[0] || null;
  }

  static async findByEmail(email) {
    const normalized = String(email || '').toLowerCase().trim();
    const [rows] = await pool.query(
      `SELECT ${USER_PUBLIC_COLUMNS}, u.password_hash, u.failed_login_attempts, u.locked_until, u.push_token
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.email = ? AND u.deleted_at IS NULL
       LIMIT 1`,
      [normalized]
    );
    return rows[0] || null;
  }

  static async findById(id) {
    const [rows] = await pool.query(
      `SELECT ${USER_PUBLIC_COLUMNS}, u.push_token
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ? AND u.deleted_at IS NULL
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async findByIdWithPassword(id) {
    const [rows] = await pool.query(
      `SELECT ${USER_PUBLIC_COLUMNS}, u.password_hash
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ? AND u.deleted_at IS NULL
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  static async findByRollNumber(rollNumber) {
    if (!rollNumber) return null;
    const [rows] = await pool.query(
      'SELECT id, email, roll_number FROM users WHERE roll_number = ? AND deleted_at IS NULL LIMIT 1',
      [String(rollNumber).trim()]
    );
    return rows[0] || null;
  }

  static async getRoleId(roleName) {
    const [rows] = await pool.query('SELECT id FROM roles WHERE name = ? LIMIT 1', [roleName]);
    return rows[0]?.id || null;
  }

  static async create({
    roleName = 'student',
    departmentId = null,
    name,
    username,
    rollNumber = null,
    email = null,
    phone = null,
    institute = null,
    program = null,
    semester = null,
    passwordHash,
    emailVerified = 1,
  }) {
    const roleId = await this.getRoleId(roleName);
    if (!roleId) {
      throw new Error(`Invalid role: ${roleName}`);
    }
    if (!username) {
      throw new Error('Username is required');
    }

    const [result] = await pool.query(
      `INSERT INTO users (
         role_id, department_id, name, username, roll_number, email, phone, institute,
         program, semester, password_hash, email_verified, email_verified_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        roleId,
        departmentId || null,
        name,
        String(username).trim().toLowerCase(),
        rollNumber || null,
        email ? String(email).toLowerCase().trim() : null,
        phone || null,
        institute || null,
        program || null,
        semester || null,
        passwordHash,
        emailVerified ? 1 : 0,
        emailVerified ? new Date() : null,
      ]
    );
    return this.findById(result.insertId);
  }

  static async recordFailedLogin(userId, maxAttempts, lockMinutes) {
    await pool.query(
      `UPDATE users
       SET failed_login_attempts = failed_login_attempts + 1,
           locked_until = CASE
             WHEN failed_login_attempts + 1 >= ? THEN DATE_ADD(NOW(), INTERVAL ? MINUTE)
             ELSE locked_until
           END
       WHERE id = ?`,
      [maxAttempts, lockMinutes, userId]
    );
  }

  static async resetLoginAttempts(userId) {
    await pool.query(
      `UPDATE users
       SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW()
       WHERE id = ?`,
      [userId]
    );
  }

  static async markEmailVerified(userId) {
    await pool.query(
      'UPDATE users SET email_verified = 1, email_verified_at = NOW() WHERE id = ?',
      [userId]
    );
  }

  static async updatePassword(userId, passwordHash) {
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
  }

  static async updateProfile(userId, fields) {
    const allowed = {
      name: 'name',
      phone: 'phone',
      institute: 'institute',
      program: 'program',
      semester: 'semester',
      notifyPush: 'notify_push',
      notifyEmail: 'notify_email',
      pushToken: 'push_token',
    };

    const sets = [];
    const values = [];
    for (const [key, col] of Object.entries(allowed)) {
      if (fields[key] !== undefined) {
        sets.push(`${col} = ?`);
        values.push(fields[key]);
      }
    }

    if (sets.length === 0) return this.findById(userId);

    values.push(userId);
    await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, values);
    return this.findById(userId);
  }

  static async updateAdminStatus(userId, { isActive, isBlocked, roleName, departmentId }) {
    const sets = [];
    const values = [];

    if (isActive !== undefined) {
      sets.push('is_active = ?');
      values.push(isActive ? 1 : 0);
    }
    if (isBlocked !== undefined) {
      sets.push('is_blocked = ?');
      values.push(isBlocked ? 1 : 0);
    }
    if (roleName !== undefined) {
      const roleId = await this.getRoleId(roleName);
      if (roleId) {
        sets.push('role_id = ?');
        values.push(roleId);
      }
    }
    if (departmentId !== undefined) {
      sets.push('department_id = ?');
      values.push(departmentId || null);
    }

    if (sets.length === 0) return this.findById(userId);
    values.push(userId);
    await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, values);
    return this.findById(userId);
  }

  static async listPaginated({ role, search, page = 1, limit = 20 }) {
    const where = ['u.deleted_at IS NULL'];
    const params = [];

    if (role) {
      where.push('r.name = ?');
      params.push(role);
    }
    if (search) {
      where.push('(u.name LIKE ? OR u.email LIKE ? OR u.roll_number LIKE ?)');
      const q = `%${search}%`;
      params.push(q, q, q);
    }

    const whereSql = where.join(' AND ');
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM users u INNER JOIN roles r ON u.role_id = r.id WHERE ${whereSql}`,
      params
    );

    const offset = (page - 1) * limit;
    const [rows] = await pool.query(
      `SELECT ${USER_PUBLIC_COLUMNS}
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE ${whereSql}
       ORDER BY u.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return { rows, total };
  }

  static async findAdminsAndDeptHeads(departmentId = null) {
    const params = [];
    let sql = `
      SELECT ${USER_PUBLIC_COLUMNS}, u.push_token
      FROM users u
      INNER JOIN roles r ON u.role_id = r.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.deleted_at IS NULL AND u.is_active = 1 AND u.is_blocked = 0
        AND (r.name IN ('admin', 'super_admin')
    `;
    if (departmentId) {
      sql += ` OR (r.name = 'department_head' AND u.department_id = ?)`;
      params.push(departmentId);
    }
    sql += ')';
    const [rows] = await pool.query(sql, params);
    return rows;
  }
}

module.exports = User;
