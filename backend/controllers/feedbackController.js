/**
 * Feedback & Satisfaction Ratings Controller
 */
const Feedback = require('../models/Feedback');
const Complaint = require('../models/Complaint');
const AppError = require('../utils/AppError');
const { FEEDBACK_ALLOWED_STATUSES } = require('../utils/statusMachine');
const { sendSuccess } = require('../utils/response');
const { sanitizeText, parsePagination, buildPaginationMeta } = require('../utils/sanitize');

async function submitFeedback(req, res, next) {
  try {
    const complaintId = parseInt(req.body.complaintId, 10);
    const rating = parseInt(req.body.rating, 10);
    const complaint = await Complaint.findById(complaintId);

    if (!complaint) throw new AppError('Complaint not found', 404);
    if (complaint.rawStudentId !== req.user.id) {
      throw new AppError('You can only submit feedback for your own complaints.', 403);
    }
    if (!FEEDBACK_ALLOWED_STATUSES.includes(complaint.status)) {
      throw new AppError('Feedback can only be submitted for Resolved or Closed complaints.', 400);
    }

    const feedback = await Feedback.upsert({
      complaintId,
      studentId: req.user.id,
      rating,
      comments: sanitizeText(req.body.comments),
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Thank you for your feedback!',
      data: feedback,
      extra: { feedback },
    });
  } catch (err) {
    return next(err);
  }
}

async function getComplaintFeedback(req, res, next) {
  try {
    const complaintId = parseInt(req.params.id, 10);
    const complaint = await Complaint.findById(complaintId);
    if (!complaint) throw new AppError('Complaint not found', 404);

    if (req.user.role === 'student' && complaint.rawStudentId !== req.user.id) {
      throw new AppError('Access denied', 403);
    }

    const feedback = await Feedback.findByComplaintId(complaintId);
    return sendSuccess(res, {
      message: 'Feedback retrieved',
      data: feedback,
      extra: { feedback },
    });
  } catch (err) {
    return next(err);
  }
}

async function getStats(req, res, next) {
  try {
    const stats = await Feedback.getStats();
    return sendSuccess(res, {
      message: 'Feedback stats retrieved',
      data: stats,
      extra: { stats },
    });
  } catch (err) {
    return next(err);
  }
}

async function listAll(req, res, next) {
  try {
    const { page, limit } = parsePagination(req.query, 20, 100);
    const { rows, total } = await Feedback.listPaginated({ page, limit });
    return sendSuccess(res, {
      message: 'All feedbacks retrieved',
      data: rows,
      meta: buildPaginationMeta(total, page, limit),
      extra: { feedbacks: rows, count: rows.length },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  submitFeedback,
  getComplaintFeedback,
  getStats,
  listAll,
};
