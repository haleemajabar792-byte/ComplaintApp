/**
 * Complaint Model (Normalized `complaints`, `complaint_history`, `complaint_responses`, `attachments`)
 */
const crypto = require('crypto');
const pool = require('../config/db');

class Complaint {
  /**
   * Formats complaint row; masks student PII when `is_anonymous` is set for non-owner viewers.
   */
  static formatRow(row, { maskAnonymous = false } = {}) {
    if (!row) return null;
    const isAnon = Boolean(row.is_anonymous);
    const hideIdentity = maskAnonymous && isAnon;

    return {
      id: row.id,
      ticketNumber: row.ticket_number,
      title: row.title,
      description: row.description,
      institute: row.institute,
      priority: row.priority,
      status: row.status,
      isAnonymous: isAnon,
      categoryId: row.category_id,
      categoryName: row.category_name,
      departmentId: row.department_id,
      departmentName: row.department_name,
      assignedTo: row.assigned_to,
      assignedToName: row.assigned_to_name || null,
      studentId: hideIdentity ? null : row.student_id,
      studentName: hideIdentity ? 'Anonymous Student' : row.student_name,
      studentEmail: hideIdentity ? null : row.student_email,
      studentPhone: hideIdentity ? null : row.student_phone,
      studentRollNumber: hideIdentity ? null : row.student_roll_number,
      deadlineAt: row.deadline_at,
      resolutionSummary: row.resolution_summary,
      rejectionReason: row.rejection_reason,
      closedReason: row.closed_reason,
      submittedAt: row.submitted_at,
      resolvedAt: row.resolved_at,
      closedAt: row.closed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      attachmentCount: row.attachment_count !== undefined ? Number(row.attachment_count) : undefined,
      responseCount: row.response_count !== undefined ? Number(row.response_count) : undefined,
    };
  }

  static async create({
    studentId,
    categoryId,
    departmentId = null,
    title,
    description,
    institute = null,
    priority = 'Medium',
    isAnonymous = false,
    attachments = [],
  }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const year = new Date().getUTCFullYear();
      await conn.query(
        `INSERT INTO ticket_sequences (year, last_seq) VALUES (?, 1)
         ON DUPLICATE KEY UPDATE last_seq = last_seq + 1`,
        [year]
      );
      const [[seqRow]] = await conn.query(
        'SELECT last_seq FROM ticket_sequences WHERE year = ? FOR UPDATE',
        [year]
      );
      const ticketNumber = `CMP-${year}-${String(seqRow.last_seq).padStart(4, '0')}`;

      const [res] = await conn.query(
        `INSERT INTO complaints (
           ticket_number, student_id, category_id, department_id, title, description,
           institute, priority, status, is_anonymous
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`,
        [
          ticketNumber,
          studentId,
          categoryId,
          departmentId || null,
          title,
          description,
          institute || null,
          priority,
          isAnonymous ? 1 : 0,
        ]
      );

      const complaintId = res.insertId;

      await conn.query(
        `INSERT INTO complaint_history (
           complaint_id, actor_id, actor_role, action, from_status, to_status, department_id, remarks
         ) VALUES (?, ?, 'student', 'CREATED', NULL, 'Pending', ?, ?)`,
        [complaintId, studentId, departmentId || null, 'Complaint submitted by student.']
      );

      for (const file of attachments) {
        await conn.query(
          `INSERT INTO attachments (
             complaint_id, uploaded_by, original_name, stored_name, file_path, mime_type, file_size
           ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            complaintId,
            studentId,
            file.originalname,
            file.filename,
            `/uploads/${file.filename}`,
            file.mimetype,
            file.size,
          ]
        );
      }

      await conn.commit();
      return this.findById(complaintId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async findById(id, { includeInternalResponses = false, maskAnonymous = false } = {}) {
    const [rows] = await pool.query(
      `SELECT c.*,
              cat.name AS category_name,
              d.name AS department_name,
              u.name AS student_name, u.email AS student_email, u.phone AS student_phone, u.roll_number AS student_roll_number,
              a.name AS assigned_to_name
       FROM complaints c
       INNER JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       INNER JOIN users u ON c.student_id = u.id
       LEFT JOIN users a ON c.assigned_to = a.id
       WHERE c.id = ? AND c.deleted_at IS NULL
       LIMIT 1`,
      [id]
    );

    if (rows.length === 0) return null;
    const raw = rows[0];
    const formatted = this.formatRow(raw, { maskAnonymous });
    formatted.rawStudentId = raw.student_id;

    const [attachments] = await pool.query(
      `SELECT id, response_id, original_name, stored_name, file_path, mime_type, file_size, created_at
       FROM attachments WHERE complaint_id = ? ORDER BY created_at ASC`,
      [id]
    );

    const responseFilter = includeInternalResponses ? '' : 'AND cr.is_internal = 0';
    const [responses] = await pool.query(
      `SELECT cr.id, cr.complaint_id, cr.user_id, cr.responder_role, cr.message, cr.is_internal, cr.created_at,
              u.name AS responder_name
       FROM complaint_responses cr
       LEFT JOIN users u ON cr.user_id = u.id
       WHERE cr.complaint_id = ? ${responseFilter}
       ORDER BY cr.created_at ASC`,
      [id]
    );

    const [history] = await pool.query(
      `SELECT ch.id, ch.complaint_id, ch.actor_id, ch.actor_role, ch.action,
              ch.from_status, ch.to_status, ch.department_id, ch.remarks, ch.created_at,
              CASE
                WHEN ? = 1 AND ch.actor_role = 'student' THEN 'Anonymous Student'
                ELSE COALESCE(u.name, 'System')
              END AS actor_name,
              d.name AS department_name
       FROM complaint_history ch
       LEFT JOIN users u ON ch.actor_id = u.id
       LEFT JOIN departments d ON ch.department_id = d.id
       WHERE ch.complaint_id = ?
       ORDER BY ch.created_at ASC, ch.id ASC`,
      [maskAnonymous && raw.is_anonymous ? 1 : 0, id]
    );

    formatted.attachments = attachments;
    formatted.responses = responses;
    formatted.history = history;
    return formatted;
  }

  static async listPaginated({
    studentId = null,
    departmentId = null,
    categoryId = null,
    status = null,
    priority = null,
    search = null,
    dateFrom = null,
    dateTo = null,
    sort = 'newest',
    page = 1,
    limit = 15,
    maskAnonymous = false,
  }) {
    const where = ['c.deleted_at IS NULL'];
    const params = [];

    if (studentId) {
      where.push('c.student_id = ?');
      params.push(studentId);
    }
    if (departmentId) {
      where.push('c.department_id = ?');
      params.push(departmentId);
    }
    if (categoryId) {
      where.push('c.category_id = ?');
      params.push(categoryId);
    }
    if (priority) {
      where.push('c.priority = ?');
      params.push(priority);
    }
    if (status && status !== 'All') {
      if (status === 'history') {
        where.push("c.status IN ('Resolved', 'Closed', 'Rejected')");
      } else if (status === 'unassigned') {
        where.push('c.department_id IS NULL');
      } else if (status.includes(',')) {
        const list = status.split(',').map((s) => s.trim()).filter(Boolean);
        if (list.length > 0) {
          where.push(`c.status IN (${list.map(() => '?').join(',')})`);
          params.push(...list);
        }
      } else {
        where.push('c.status = ?');
        params.push(status);
      }
    }
    if (dateFrom) {
      where.push('c.submitted_at >= ?');
      params.push(`${dateFrom} 00:00:00`);
    }
    if (dateTo) {
      where.push('c.submitted_at <= ?');
      params.push(`${dateTo} 23:59:59`);
    }
    if (search) {
      const q = `%${search.trim()}%`;
      where.push(
        '(c.ticket_number LIKE ? OR c.title LIKE ? OR c.description LIKE ? OR u.name LIKE ? OR u.roll_number LIKE ?)'
      );
      params.push(q, q, q, q, q);
    }

    const whereSql = where.join(' AND ');

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM complaints c
       INNER JOIN users u ON c.student_id = u.id
       WHERE ${whereSql}`,
      params
    );

    let orderSql = 'c.submitted_at DESC';
    if (sort === 'queue') {
      orderSql = `
        FIELD(c.status, 'Reopened', 'Pending', 'In Progress', 'Forwarded', 'Resolved', 'Closed', 'Rejected'),
        FIELD(c.priority, 'Urgent', 'High', 'Medium', 'Low'),
        c.submitted_at ASC
      `;
    } else if (sort === 'oldest') {
      orderSql = 'c.submitted_at ASC';
    } else if (sort === 'priority') {
      orderSql = `FIELD(c.priority, 'Urgent', 'High', 'Medium', 'Low'), c.submitted_at ASC`;
    }

    const offset = (page - 1) * limit;
    const [rows] = await pool.query(
      `SELECT c.*,
              cat.name AS category_name,
              d.name AS department_name,
              u.name AS student_name, u.email AS student_email, u.phone AS student_phone, u.roll_number AS student_roll_number,
              a.name AS assigned_to_name,
              (SELECT COUNT(*) FROM attachments att WHERE att.complaint_id = c.id) AS attachment_count,
              (SELECT COUNT(*) FROM complaint_responses cr WHERE cr.complaint_id = c.id AND cr.is_internal = 0) AS response_count
       FROM complaints c
       INNER JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       INNER JOIN users u ON c.student_id = u.id
       LEFT JOIN users a ON c.assigned_to = a.id
       WHERE ${whereSql}
       ORDER BY ${orderSql}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return {
      rows: rows.map((r) => this.formatRow(r, { maskAnonymous })),
      total,
    };
  }

  static async updateByStudent(id, { title, description, categoryId, departmentId, priority, actorId }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `UPDATE complaints
         SET title = COALESCE(?, title),
             description = COALESCE(?, description),
             category_id = COALESCE(?, category_id),
             department_id = ?,
             priority = COALESCE(?, priority)
         WHERE id = ? AND deleted_at IS NULL`,
        [title || null, description || null, categoryId || null, departmentId || null, priority || null, id]
      );

      await conn.query(
        `INSERT INTO complaint_history (complaint_id, actor_id, actor_role, action, remarks)
         VALUES (?, ?, 'student', 'EDITED', 'Student updated complaint details while pending.')`,
        [id, actorId]
      );
      await conn.commit();
      return this.findById(id);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async softDelete(id, { actorId, actorRole, reason = 'Withdrawn by student' }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [res] = await conn.query(
        'UPDATE complaints SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL',
        [id]
      );
      if (res.affectedRows === 0) {
        await conn.rollback();
        return false;
      }
      await conn.query(
        `INSERT INTO complaint_history (complaint_id, actor_id, actor_role, action, remarks)
         VALUES (?, ?, ?, 'WITHDRAWN', ?)`,
        [id, actorId, actorRole, reason]
      );
      await conn.commit();
      return true;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async updateStatus({
    complaintId,
    fromStatus,
    toStatus,
    actorId,
    actorRole,
    remarks = null,
    reason = null,
    deadlineAt = null,
    assignedTo = undefined,
  }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const sets = ['status = ?'];
      const params = [toStatus];

      if (toStatus === 'Resolved') {
        sets.push('resolved_at = NOW()');
        if (remarks || reason) {
          sets.push('resolution_summary = ?');
          params.push(remarks || reason);
        }
      } else if (toStatus === 'Rejected') {
        sets.push('closed_at = NOW()', 'rejection_reason = ?');
        params.push(reason || remarks || 'Rejected by administration');
      } else if (toStatus === 'Closed') {
        sets.push('closed_at = NOW()', 'closed_reason = ?');
        params.push(reason || remarks || 'Closed by administration');
      } else if (toStatus === 'Reopened') {
        sets.push('resolved_at = NULL', 'closed_at = NULL');
      }

      if (deadlineAt !== null && deadlineAt !== undefined) {
        sets.push('deadline_at = ?');
        params.push(deadlineAt || null);
      }

      if (assignedTo !== undefined) {
        sets.push('assigned_to = ?');
        params.push(assignedTo);
      }

      params.push(complaintId);
      await conn.query(`UPDATE complaints SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`, params);

      await conn.query(
        `INSERT INTO complaint_history (
           complaint_id, actor_id, actor_role, action, from_status, to_status, remarks
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          complaintId,
          actorId,
          actorRole,
          toStatus === 'Reopened' ? 'REOPENED' : 'STATUS_CHANGED',
          fromStatus,
          toStatus,
          remarks || reason || `Status updated from ${fromStatus} to ${toStatus}.`,
        ]
      );

      await conn.commit();
      return this.findById(complaintId, { includeInternalResponses: true });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async forwardToDepartment({
    complaintId,
    fromStatus,
    departmentId,
    departmentName,
    assignedTo = null,
    deadlineAt = null,
    remarks = null,
    actorId,
    actorRole,
    setStatusForwarded = true,
  }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const nextStatus =
        setStatusForwarded && !['Resolved', 'Closed', 'Rejected'].includes(fromStatus)
          ? 'Forwarded'
          : fromStatus;

      const sets = ['department_id = ?', 'status = ?'];
      const params = [departmentId, nextStatus];

      if (assignedTo !== undefined && assignedTo !== null) {
        sets.push('assigned_to = ?');
        params.push(assignedTo);
      }
      if (deadlineAt !== undefined && deadlineAt !== null) {
        sets.push('deadline_at = ?');
        params.push(deadlineAt);
      }
      params.push(complaintId);

      await conn.query(`UPDATE complaints SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`, params);

      await conn.query(
        `INSERT INTO complaint_history (
           complaint_id, actor_id, actor_role, action, from_status, to_status, department_id, remarks
         ) VALUES (?, ?, ?, 'FORWARDED_TO_DEPARTMENT', ?, ?, ?, ?)`,
        [
          complaintId,
          actorId,
          actorRole,
          fromStatus,
          nextStatus,
          departmentId,
          remarks || `Forwarded to ${departmentName}.`,
        ]
      );

      await conn.commit();
      return this.findById(complaintId, { includeInternalResponses: true });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async setDeadline({ complaintId, deadlineAt, actorId, actorRole, remarks }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE complaints SET deadline_at = ? WHERE id = ? AND deleted_at IS NULL', [
        deadlineAt,
        complaintId,
      ]);
      await conn.query(
        `INSERT INTO complaint_history (complaint_id, actor_id, actor_role, action, remarks)
         VALUES (?, ?, ?, 'DEADLINE_SET', ?)`,
        [complaintId, actorId, actorRole, remarks || `Resolution deadline set to ${deadlineAt}.`]
      );
      await conn.commit();
      return this.findById(complaintId, { includeInternalResponses: true });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async addResponse({ complaintId, userId, responderRole, message, isInternal = false, attachments = [] }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [res] = await conn.query(
        `INSERT INTO complaint_responses (complaint_id, user_id, responder_role, message, is_internal)
         VALUES (?, ?, ?, ?, ?)`,
        [complaintId, userId, responderRole, message, isInternal ? 1 : 0]
      );
      const responseId = res.insertId;

      for (const file of attachments) {
        await conn.query(
          `INSERT INTO attachments (
             complaint_id, response_id, uploaded_by, original_name, stored_name, file_path, mime_type, file_size
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            complaintId,
            responseId,
            userId,
            file.originalname,
            file.filename,
            `/uploads/${file.filename}`,
            file.mimetype,
            file.size,
          ]
        );
      }

      await conn.query(
        `INSERT INTO complaint_history (complaint_id, actor_id, actor_role, action, remarks)
         VALUES (?, ?, ?, ?, ?)`,
        [
          complaintId,
          userId,
          responderRole,
          isInternal ? 'INTERNAL_NOTE_ADDED' : 'RESPONSE_ADDED',
          isInternal ? 'Internal staff note recorded.' : message.slice(0, 200),
        ]
      );

      await conn.commit();

      const [rows] = await pool.query(
        `SELECT cr.*, u.name AS responder_name
         FROM complaint_responses cr
         LEFT JOIN users u ON cr.user_id = u.id
         WHERE cr.id = ? LIMIT 1`,
        [responseId]
      );
      return rows[0];
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async getDashboardStats({ departmentId = null } = {}) {
    const deptFilter = departmentId ? 'AND c.department_id = ?' : '';
    const params = departmentId ? [departmentId] : [];

    const [[summary]] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         COALESCE(SUM(c.status = 'Pending'), 0) AS pending,
         COALESCE(SUM(c.status = 'In Progress'), 0) AS inProgress,
         COALESCE(SUM(c.status = 'Forwarded'), 0) AS forwarded,
         COALESCE(SUM(c.status = 'Resolved'), 0) AS resolved,
         COALESCE(SUM(c.status = 'Closed'), 0) AS closed,
         COALESCE(SUM(c.status = 'Rejected'), 0) AS rejected,
         COALESCE(SUM(c.status = 'Reopened'), 0) AS reopened,
         COALESCE(ROUND(AVG(
           CASE WHEN c.resolved_at IS NOT NULL
             THEN TIMESTAMPDIFF(HOUR, c.submitted_at, c.resolved_at)
             ELSE NULL END
         ), 1), 0) AS avgResolutionHours
       FROM complaints c
       WHERE c.deleted_at IS NULL ${deptFilter}`,
      params
    );

    const [byCategory] = await pool.query(
      `SELECT cat.id AS categoryId, cat.name AS categoryName, COUNT(c.id) AS count
       FROM categories cat
       LEFT JOIN complaints c ON c.category_id = cat.id AND c.deleted_at IS NULL ${deptFilter}
       WHERE cat.is_active = 1
       GROUP BY cat.id
       ORDER BY count DESC, cat.name ASC`,
      params
    );

    const [byDepartment] = await pool.query(
      `SELECT d.id AS departmentId, d.name AS departmentName, d.code, COUNT(c.id) AS count
       FROM departments d
       LEFT JOIN complaints c ON c.department_id = d.id AND c.deleted_at IS NULL
       WHERE d.is_active = 1 ${departmentId ? 'AND d.id = ?' : ''}
       GROUP BY d.id
       ORDER BY count DESC, d.name ASC`,
      params
    );

    const [byPriority] = await pool.query(
      `SELECT c.priority, COUNT(*) AS count
       FROM complaints c
       WHERE c.deleted_at IS NULL ${deptFilter}
       GROUP BY c.priority`,
      params
    );

    const [monthlyTrend] = await pool.query(
      `SELECT
         DATE_FORMAT(c.submitted_at, '%Y-%m') AS month,
         COUNT(*) AS submitted,
         COALESCE(SUM(c.status IN ('Resolved', 'Closed')), 0) AS resolved
       FROM complaints c
       WHERE c.deleted_at IS NULL
         AND c.submitted_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
         ${deptFilter}
       GROUP BY DATE_FORMAT(c.submitted_at, '%Y-%m')
       ORDER BY month ASC`,
      params
    );

    const total = Number(summary.total || 0);
    const completed = Number(summary.resolved || 0) + Number(summary.closed || 0);
    const resolutionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      submitted: Number(summary.submitted || 0),
      pending: Number(summary.pending || 0),
      inProgress: Number(summary.inProgress || 0),
      forwarded: Number(summary.forwarded || 0),
      resolved: Number(summary.resolved || 0),
      closed: Number(summary.closed || 0),
      rejected: Number(summary.rejected || 0),
      reopened: Number(summary.reopened || 0),
      resolutionRate,
      avgResolutionHours: Number(summary.avgResolutionHours || 0),
      categories: byCategory,
      departments: byDepartment,
      priorities: byPriority,
      monthlyTrend,
    };
  }
}

module.exports = Complaint;
