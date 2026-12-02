/**
 * Category Model (Lowercase `categories` table)
 */
const pool = require('../config/db');

class Category {
  static async getAll({ includeInactive = false } = {}) {
    const where = includeInactive ? '' : 'WHERE cat.is_active = 1';
    const [rows] = await pool.query(
      `SELECT cat.id, cat.name, cat.description, cat.default_department_id,
              d.name AS default_department_name, cat.is_active, cat.created_at
       FROM categories cat
       LEFT JOIN departments d ON cat.default_department_id = d.id
       ${where}
       ORDER BY cat.name ASC`
    );
    return rows;
  }

  static async findById(id) {
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  }

  static async create({ name, description, defaultDepartmentId }) {
    const [res] = await pool.query(
      `INSERT INTO categories (name, description, default_department_id, is_active)
       VALUES (?, ?, ?, 1)`,
      [name.trim(), description || null, defaultDepartmentId || null]
    );
    return this.findById(res.insertId);
  }
}

module.exports = Category;
