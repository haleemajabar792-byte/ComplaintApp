/**
 * Notification Model (`notifications` table)
 */
const pool = require('../config/db');

class Notification {
  static async create({
    userId,
    complaintId = null,
    type,
    title,
    message,
    channel = 'in_app',
    sentEmail = false,
    sentPush = false,
  }) {
    const [res] = await pool.query(
      `INSERT INTO notifications (
         user_id, complaint_id, type, title, message, channel, sent_email, sent_push
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, complaintId, type, title, message, channel, sentEmail ? 1 : 0, sentPush ? 1 : 0]
    );
    return res.insertId;
  }

  static async listForUser({ userId, unreadOnly = false, page = 1, limit = 20 }) {
    const where = ['n.user_id = ?'];
    const params = [userId];
    if (unreadOnly) {
      where.push('n.is_read = 0');
    }

    const whereSql = where.join(' AND ');
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM notifications n WHERE ${whereSql}`,
      params
    );
    const [[{ unreadCount }]] = await pool.query(
      'SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0',
      [userId]
    );

    const offset = (page - 1) * limit;
    const [rows] = await pool.query(
      `SELECT n.*, c.ticket_number
       FROM notifications n
       LEFT JOIN complaints c ON n.complaint_id = c.id
       WHERE ${whereSql}
       ORDER BY n.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return { rows, total: Number(total), unreadCount: Number(unreadCount) };
  }

  static async markAsRead(id, userId) {
    const [res] = await pool.query(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    return res.affectedRows > 0;
  }

  static async markAllAsRead(userId) {
    const [res] = await pool.query(
      'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ? AND is_read = 0',
      [userId]
    );
    return res.affectedRows;
  }
}

module.exports = Notification;
