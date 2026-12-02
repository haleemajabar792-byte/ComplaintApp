/**
 * Audit Log Model (Security & Admin Activity History)
 */
const pool = require('../config/db');

class AuditLog {
  static async record({ actorId = null, actorRole = 'system', action, entityType, entityId = null, metadata = null, ipAddress = null, userAgent = null }) {
    try {
      const metaString = metadata ? JSON.stringify(metadata) : null;
      await pool.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [actorId, actorRole, action, entityType, entityId, metaString, ipAddress, userAgent ? String(userAgent).slice(0, 250) : null]
      );
    } catch {
      // Audit log failures should never crash primary business flows
    }
  }

  static async listPaginated({ actorId, entityType, page = 1, limit = 25 }) {
    const where = ['1=1'];
    const params = [];
    if (actorId) {
      where.push('al.actor_id = ?');
      params.push(actorId);
    }
    if (entityType) {
      where.push('al.entity_type = ?');
      params.push(entityType);
    }

    const whereSql = where.join(' AND ');
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM audit_logs al WHERE ${whereSql}`,
      params
    );

    const offset = (page - 1) * limit;
    const [rows] = await pool.query(
      `SELECT al.*, u.name AS actor_name, u.email AS actor_email
       FROM audit_logs al
       LEFT JOIN users u ON al.actor_id = u.id
       WHERE ${whereSql}
       ORDER BY al.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return { rows, total };
  }
}

module.exports = AuditLog;
