/**
 * Notifications Controller
 */
const Notification = require('../models/Notification');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');
const { parsePagination, buildPaginationMeta } = require('../utils/sanitize');

async function listNotifications(req, res, next) {
  try {
    const { page, limit } = parsePagination(req.query, 20, 100);
    const unreadOnly = req.query.unreadOnly === 'true';
    const { rows, total, unreadCount } = await Notification.listForUser({
      userId: req.user.id,
      unreadOnly,
      page,
      limit,
    });

    return sendSuccess(res, {
      message: 'Notifications retrieved',
      data: rows,
      meta: buildPaginationMeta(total, page, limit),
      extra: { notifications: rows, unreadCount },
    });
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const ok = await Notification.markAsRead(parseInt(req.params.id, 10), req.user.id);
    if (!ok) throw new AppError('Notification not found', 404);
    return sendSuccess(res, { message: 'Notification marked as read' });
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    const count = await Notification.markAllAsRead(req.user.id);
    return sendSuccess(res, {
      message: 'All notifications marked as read',
      extra: { updatedCount: count },
    });
  } catch (err) {
    return next(err);
  }
}

async function savePushToken(req, res, next) {
  try {
    await User.updateProfile(req.user.id, { pushToken: req.body.pushToken || null });
    return sendSuccess(res, { message: 'Push token updated' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
  savePushToken,
};
