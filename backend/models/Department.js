/**
 * Department Model (Lowercase `departments` table)
 */
const pool = require('../config/db');

class Department {
  static async getAll({ includeInactive = false } = {}) {
    const where = includeInactive ? '' : 'WHERE d.is_active = 1';
    const [rows] = await pool.query(
      `SELECT d.id, d.name, d.code, d.office_location, d.contact_email, d.head_name,
              d.head_user_id, d.is_active, d.created_at, d.updated_at,
              COUNT(c.id) AS complaint_count
       FROM departments d
       LEFT JOIN complaints c ON c.department_id = d.id AND c.deleted_at IS NULL
       ${where}
       GROUP BY d.id
       ORDER BY d.name ASC`
    );
    return rows;
  }

  static async findById(id) {
    const [rows] = await pool.query('SELECT * FROM departments WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  }

  static async findByNameOrId(idOrName) {
    const parsed = parseInt(idOrName, 10);
    if (!Number.isNaN(parsed) && String(parsed) === String(idOrName).trim()) {
      return this.findById(parsed);
    }
    const clean = String(idOrName || '').trim().toLowerCase();
    const [rows] = await pool.query('SELECT * FROM departments WHERE is_active = 1');
    return (
      rows.find(
        (d) =>
          d.name.toLowerCase() === clean ||
          d.code.toLowerCase() === clean ||
          d.name.toLowerCase().includes(clean)
      ) || null
    );
  }

  static async create({ name, code, officeLocation, contactEmail, headName, headUserId }) {
    const [res] = await pool.query(
      `INSERT INTO departments (name, code, office_location, contact_email, head_name, head_user_id, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        name.trim(),
        code.trim().toUpperCase(),
        officeLocation || null,
        contactEmail.trim().toLowerCase(),
        headName || null,
        headUserId || null,
      ]
    );
    return this.findById(res.insertId);
  }

  static async update(id, fields) {
    const map = {
      name: 'name',
      code: 'code',
      officeLocation: 'office_location',
      contactEmail: 'contact_email',
      headName: 'head_name',
      headUserId: 'head_user_id',
      isActive: 'is_active',
    };
    const sets = [];
    const values = [];
    for (const [k, col] of Object.entries(map)) {
      if (fields[k] !== undefined) {
        sets.push(`${col} = ?`);
        values.push(k === 'code' ? String(fields[k]).toUpperCase() : fields[k]);
      }
    }
    if (sets.length === 0) return this.findById(id);
    values.push(id);
    await pool.query(`UPDATE departments SET ${sets.join(', ')} WHERE id = ?`, values);
    return this.findById(id);
  }
}

module.exports = Department;
