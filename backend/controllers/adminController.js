/**
 * Admin & Department Head Controller
 */
const bcrypt = require('bcryptjs');
const Complaint = require('../models/Complaint');
const Feedback = require('../models/Feedback');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const complaintService = require('../services/complaintService');
const authService = require('../services/authService');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');
const { sanitizeText, parsePagination, buildPaginationMeta } = require('../utils/sanitize');

function reqMeta(req) {
  return { ip: req.ip, userAgent: req.headers['user-agent'] || '' };
}

async function getDashboardStats(req, res, next) {
  try {
    const deptScope = req.user.role === 'department_head' ? req.user.departmentId : null;
    const [complaintStats, feedbackStats] = await Promise.all([
      Complaint.getDashboardStats({ departmentId: deptScope }),
      Feedback.getStats(),
    ]);

    const stats = {
      ...complaintStats,
      averageRating: feedbackStats.averageRating,
      totalFeedback: feedbackStats.totalFeedback,
      feedback: feedbackStats,
    };

    return sendSuccess(res, {
      message: 'Dashboard statistics retrieved',
      data: stats,
      extra: { ...stats, stats },
    });
  } catch (err) {
    return next(err);
  }
}

async function listComplaints(req, res, next) {
  try {
    const { page, limit } = parsePagination(req.query, 20, 100);
    const deptScope =
      req.user.role === 'department_head'
        ? req.user.departmentId
        : req.query.departmentId
          ? parseInt(req.query.departmentId, 10)
          : null;

    const { rows, total } = await Complaint.listPaginated({
      departmentId: deptScope,
      categoryId: req.query.categoryId ? parseInt(req.query.categoryId, 10) : null,
      status: req.query.status,
      priority: req.query.priority,
      search: req.query.search,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
      sort: req.query.sort || 'queue',
      page,
      limit,
      maskAnonymous: true,
    });

    return sendSuccess(res, {
      message: 'Complaints retrieved successfully',
      data: rows,
      meta: buildPaginationMeta(total, page, limit),
      extra: { complaints: rows, count: rows.length },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const updated = await complaintService.changeStatus(
      parseInt(req.params.id, 10),
      req.user,
      {
        status: req.body.status,
        remarks: sanitizeText(req.body.remarks || req.body.note),
        reason: sanitizeText(req.body.reason),
        deadlineAt: req.body.deadlineAt,
        assignedTo: req.body.assignedTo ? parseInt(req.body.assignedTo, 10) : undefined,
      },
      reqMeta(req)
    );

    return sendSuccess(res, {
      message: `Complaint status updated to ${updated.status}`,
      data: updated,
      extra: {
        complaint: updated,
        complaintId: updated.id,
        newStatus: updated.status,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function forwardComplaint(req, res, next) {
  try {
    const updated = await complaintService.forwardComplaint(
      parseInt(req.params.id, 10),
      req.user,
      {
        departmentId: req.body.departmentId,
        department: req.body.department,
        remarks: sanitizeText(req.body.remarks || req.body.note),
        deadlineAt: req.body.deadlineAt || null,
        setStatusForwarded: req.body.setStatusForwarded !== false,
      },
      reqMeta(req)
    );

    return sendSuccess(res, {
      message: `Complaint forwarded to ${updated.departmentName}`,
      data: updated,
      extra: {
        complaint: updated,
        complaintId: updated.id,
        departmentId: updated.departmentId,
        departmentName: updated.departmentName,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function setDeadline(req, res, next) {
  try {
    const complaintId = parseInt(req.params.id, 10);
    const existing = await Complaint.findById(complaintId);
    if (!existing) throw new AppError('Complaint not found.', 404);

    const updated = await Complaint.setDeadline({
      complaintId,
      deadlineAt: req.body.deadlineAt,
      actorId: req.user.id,
      actorRole: req.user.role,
      remarks: sanitizeText(req.body.remarks),
    });

    await AuditLog.record({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'DEADLINE_SET',
      entityType: 'complaint',
      entityId: complaintId,
      metadata: { deadlineAt: req.body.deadlineAt },
      ...reqMeta(req),
    });

    return sendSuccess(res, {
      message: 'Resolution deadline updated',
      data: updated,
      extra: { complaint: updated },
    });
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const { page, limit } = parsePagination(req.query, 20, 100);
    const { rows, total } = await User.listPaginated({
      role: req.query.role,
      search: req.query.search,
      page,
      limit,
    });
    const users = rows.map(authService.formatUser);
    return sendSuccess(res, {
      message: 'Users retrieved',
      data: users,
      meta: buildPaginationMeta(total, page, limit),
      extra: { users },
    });
  } catch (err) {
    return next(err);
  }
}

async function createStaffUser(req, res, next) {
  try {
    const username = String(req.body.username || '').trim().toLowerCase();
    if (!username) throw new AppError('Username is required.', 400);
    const existing = await User.findByUsername(username);
    if (existing) throw new AppError('Username already exists.', 409);

    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const user = await User.create({
      roleName: req.body.role || 'admin',
      departmentId: req.body.departmentId ? parseInt(req.body.departmentId, 10) : null,
      name: sanitizeText(req.body.name),
      username,
      email: req.body.email || null,
      phone: sanitizeText(req.body.phone),
      institute: 'All Institutes',
      passwordHash,
      emailVerified: 1,
    });

    await AuditLog.record({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'STAFF_USER_CREATED',
      entityType: 'user',
      entityId: user.id,
      metadata: { role: user.role },
      ...reqMeta(req),
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Staff account created successfully',
      data: authService.formatUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (targetId === req.user.id && (req.body.isBlocked === true || req.body.isActive === false)) {
      throw new AppError('You cannot block or deactivate your own account.', 400);
    }
    const existing = await User.findById(targetId);
    if (!existing) throw new AppError('User not found.', 404);

    const updated = await User.updateAdminStatus(targetId, {
      isActive: req.body.isActive,
      isBlocked: req.body.isBlocked,
      roleName: req.body.role,
      departmentId: req.body.departmentId,
    });

    await AuditLog.record({
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'USER_STATUS_UPDATED',
      entityType: 'user',
      entityId: targetId,
      metadata: req.body,
      ...reqMeta(req),
    });

    return sendSuccess(res, {
      message: 'User updated successfully',
      data: authService.formatUser(updated),
    });
  } catch (err) {
    return next(err);
  }
}

async function createInvite(req, res, next) {
  try {
    const invite = await authService.createAdminInvite({
      roleName: req.body.role || 'admin',
      departmentId: req.body.departmentId ? parseInt(req.body.departmentId, 10) : null,
      createdBy: req.user.id,
      expiresInHours: parseInt(req.body.expiresInHours || '48', 10),
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Admin invite generated',
      data: invite,
    });
  } catch (err) {
    return next(err);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const { page, limit } = parsePagination(req.query, 25, 100);
    const actorId = req.query.actorId ? parseInt(req.query.actorId, 10) : null;
    const { rows, total } = await AuditLog.listPaginated({
      actorId,
      entityType: req.query.entityType,
      page,
      limit,
    });
    return sendSuccess(res, {
      message: 'Audit logs retrieved',
      data: rows,
      meta: buildPaginationMeta(total, page, limit),
      extra: { logs: rows },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboardStats,
  listComplaints,
  updateStatus,
  forwardComplaint,
  setDeadline,
  listUsers,
  createStaffUser,
  updateUserStatus,
  createInvite,
  listAuditLogs,
};
