/**
 * Authentication & Profile Controller
 */
const authService = require('../services/authService');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');
const { sanitizeText } = require('../utils/sanitize');

function reqMeta(req) {
  return {
    ip: req.ip,
    userAgent: req.headers['user-agent'] || '',
  };
}

async function registerStudent(req, res, next) {
  try {
    const result = await authService.registerStudent(
      {
        name: sanitizeText(req.body.name),
        rollNumber: sanitizeText(req.body.rollNumber),
        username: req.body.username,
        password: req.body.password,
      },
      reqMeta(req)
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account created. You are signed in.',
      data: result,
      extra: {
        token: result.accessToken,
        accessToken: result.accessToken,
        student: result.user,
        user: result.user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(
      {
        username: req.body.username,
        password: req.body.password,
        portal: req.body.portal || null,
      },
      reqMeta(req)
    );

    return sendSuccess(res, {
      message: 'Login successful',
      data: result,
      extra: {
        token: result.accessToken,
        accessToken: result.accessToken,
        user: result.user,
        student: result.user.role === 'student' ? result.user : undefined,
        admin: result.user.role !== 'student' ? result.user : undefined,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    return sendSuccess(res, { message: 'Logged out successfully' });
  } catch (err) {
    return next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    await authService.changePassword(req.user.id, {
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
    });
    return sendSuccess(res, { message: 'Password updated successfully' });
  } catch (err) {
    return next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) throw new AppError('Account not found.', 404);
    return sendSuccess(res, {
      message: 'Profile retrieved',
      extra: { user: authService.formatUser(user) },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const updated = await User.updateProfile(req.user.id, {
      name: req.body.name !== undefined ? sanitizeText(req.body.name) : undefined,
      phone: req.body.phone !== undefined ? sanitizeText(req.body.phone) : undefined,
      program: req.body.program !== undefined ? sanitizeText(req.body.program) : undefined,
      semester: req.body.semester !== undefined ? sanitizeText(req.body.semester) : undefined,
    });
    return sendSuccess(res, {
      message: 'Profile updated',
      extra: { user: authService.formatUser(updated) },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  registerStudent,
  login,
  loginStudent: login,
  loginAdmin: (req, res, next) => {
    req.body.portal = 'admin';
    return login(req, res, next);
  },
  logout,
  changePassword,
  getProfile,
  updateProfile,
};
