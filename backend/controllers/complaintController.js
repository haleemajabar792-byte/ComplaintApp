/**
 * Student & Shared Complaint Controller
 */
const complaintService = require('../services/complaintService');
const Complaint = require('../models/Complaint');
const { sendSuccess } = require('../utils/response');
const { sanitizeText, parsePagination, buildPaginationMeta } = require('../utils/sanitize');

function reqMeta(req) {
  return { ip: req.ip, userAgent: req.headers['user-agent'] || '' };
}

async function create(req, res, next) {
  try {
    const isAnonymous =
      req.body.isAnonymous === true || req.body.isAnonymous === 'true' || req.body.isAnonymous === '1';

    const complaint = await complaintService.createComplaint({
      studentId: req.user.id,
      payload: {
        title: sanitizeText(req.body.title),
        description: sanitizeText(req.body.description),
        categoryId: parseInt(req.body.categoryId, 10),
        departmentId: req.body.departmentId ? parseInt(req.body.departmentId, 10) : null,
        institute: sanitizeText(req.body.institute) || null,
        priority: req.body.priority || 'Medium',
        isAnonymous,
      },
      files: req.files || [],
      meta: reqMeta(req),
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: `Complaint ${complaint.ticketNumber} submitted successfully`,
      data: complaint,
      extra: { complaint },
    });
  } catch (err) {
    return next(err);
  }
}

async function listMine(req, res, next) {
  try {
    const { page, limit } = parsePagination(req.query, 15, 100);
    const { rows, total } = await Complaint.listPaginated({
      studentId: req.user.id,
      status: req.query.status,
      categoryId: req.query.categoryId ? parseInt(req.query.categoryId, 10) : null,
      priority: req.query.priority,
      search: req.query.search,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
      sort: req.query.sort || 'newest',
      page,
      limit,
      maskAnonymous: false,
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

async function getById(req, res, next) {
  try {
    const complaint = await complaintService.getComplaintForUser(
      parseInt(req.params.id, 10),
      req.user
    );
    return sendSuccess(res, {
      message: 'Complaint details retrieved successfully',
      data: complaint,
      extra: { complaint },
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const updated = await complaintService.editByStudent(
      parseInt(req.params.id, 10),
      req.user.id,
      {
        title: req.body.title !== undefined ? sanitizeText(req.body.title) : undefined,
        description: req.body.description !== undefined ? sanitizeText(req.body.description) : undefined,
        categoryId: req.body.categoryId ? parseInt(req.body.categoryId, 10) : undefined,
        departmentId: req.body.departmentId !== undefined ? (req.body.departmentId ? parseInt(req.body.departmentId, 10) : null) : undefined,
        priority: req.body.priority,
      }
    );

    return sendSuccess(res, {
      message: 'Complaint updated successfully',
      data: updated,
      extra: { complaint: updated },
    });
  } catch (err) {
    return next(err);
  }
}

async function withdraw(req, res, next) {
  try {
    await complaintService.withdrawByStudent(parseInt(req.params.id, 10), req.user);
    return sendSuccess(res, {
      message: 'Complaint withdrawn successfully',
      extra: { complaintId: parseInt(req.params.id, 10) },
    });
  } catch (err) {
    return next(err);
  }
}

async function close(req, res, next) {
  try {
    const updated = await complaintService.closeByStudent(
      parseInt(req.params.id, 10),
      req.user.id,
      sanitizeText(req.body.reason)
    );
    return sendSuccess(res, {
      message: 'Complaint closed successfully',
      data: updated,
      extra: { complaint: updated },
    });
  } catch (err) {
    return next(err);
  }
}
async function reopen(req, res, next) {
  try {
    const updated = await complaintService.reopenByStudent(
      parseInt(req.params.id, 10),
      req.user.id,
      sanitizeText(req.body.reason)
    );
    return sendSuccess(res, {
      message: 'Complaint reopened successfully',
      data: updated,
      extra: { complaint: updated },
    });
  } catch (err) {
    return next(err);
  }
}

async function addResponse(req, res, next) {
  try {
    const isInternal =
      req.user.role !== 'student' &&
      (req.body.isInternal === true || req.body.isInternal === 'true');

    const response = await complaintService.addResponse(
      parseInt(req.params.id, 10),
      req.user,
      {
        message: sanitizeText(req.body.message),
        isInternal,
        files: req.files || [],
      }
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Response added successfully',
      data: response,
      extra: { response },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  create,
  listMine,
  getById,
  update,
  withdraw,
  reopen,
  addResponse,
};
