/**
 * Feedback Model (`feedback` table)
 */
const pool = require('../config/db');

class Feedback {
  static async upsert({ complaintId, studentId, rating, comments }) {
    const [existing] = await pool.query(
      'SELECT id FROM feedback WHERE complaint_id = ? AND student_id = ? LIMIT 1',
      [complaintId, studentId]
    );

    if (existing.length > 0) {
      await pool.query(
        'UPDATE feedback SET rating = ?, comments = ? WHERE id = ?',
        [rating, comments || null, existing[0].id]
      );
      return this.findByComplaintId(complaintId);
    }

    await pool.query(
      'INSERT INTO feedback (complaint_id, student_id, rating, comments) VALUES (?, ?, ?, ?)',
      [complaintId, studentId, rating, comments || null]
    );
    return this.findByComplaintId(complaintId);
  }

  static async findByComplaintId(complaintId) {
    const [rows] = await pool.query(
      `SELECT f.id, f.complaint_id, f.student_id, f.rating, f.comments, f.created_at, f.updated_at,
              u.name AS student_name
       FROM feedback f
       LEFT JOIN users u ON f.student_id = u.id
       WHERE f.complaint_id = ?
       ORDER BY f.created_at DESC
       LIMIT 1`,
      [complaintId]
    );
    return rows[0] || null;
  }

  static async listPaginated({ page = 1, limit = 20 }) {
    const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM feedback');
    const offset = (page - 1) * limit;
    const [rows] = await pool.query(
      `SELECT f.id, f.complaint_id, f.student_id, f.rating, f.comments, f.created_at,
              c.ticket_number, c.title AS complaint_title, c.status AS complaint_status,
              u.name AS student_name, u.email AS student_email
       FROM feedback f
       INNER JOIN complaints c ON f.complaint_id = c.id
       INNER JOIN users u ON f.student_id = u.id
       ORDER BY f.created_at DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    return { rows, total };
  }

  static async getStats() {
    const [rows] = await pool.query(
      `SELECT
         COUNT(*) AS totalFeedback,
         COALESCE(ROUND(AVG(rating), 1), 0) AS averageRating,
         COALESCE(SUM(rating = 5), 0) AS fiveStar,
         COALESCE(SUM(rating = 4), 0) AS fourStar,
         COALESCE(SUM(rating = 3), 0) AS threeStar,
         COALESCE(SUM(rating = 2), 0) AS twoStar,
         COALESCE(SUM(rating = 1), 0) AS oneStar
       FROM feedback`
    );
    const r = rows[0] || {};
    return {
      totalFeedback: Number(r.totalFeedback || 0),
      averageRating: Number(r.averageRating || 0),
      fiveStar: Number(r.fiveStar || 0),
      fourStar: Number(r.fourStar || 0),
      threeStar: Number(r.threeStar || 0),
      twoStar: Number(r.twoStar || 0),
      oneStar: Number(r.oneStar || 0),
    };
  }
}

module.exports = Feedback;
