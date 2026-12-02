/**
 * Authentication & Profile Controller
 */
const bcrypt = require('bcryptjs');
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
        email: req.body.email,
        phone: sanitizeText(req.body.phone),
        institute: sanitizeText(req.body.institute),
        program: sanitizeText(req.body.program),
        semester: sanitizeText(req.body.semester),
        password: req.body.password,
      },
      reqMeta(req)
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account created! Please verify your email using the 6-digit code sent to you.',
      data: result,
      extra: {
        token: result.accessToken,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        student: result.user,
        user: result.user,
        devOtp: result.devOtp,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function registerWithInvite(req, res, next) {
  try {
    const result = await authService.registerWithInvite(
      {
        inviteCode: req.body.inviteCode,
        name: sanitizeText(req.body.name),
        email: req.body.email,
        phone: sanitizeText(req.body.phone),
        institute: sanitizeText(req.body.institute),
        password: req.body.password,
      },
      reqMeta(req)
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Staff account created successfully.',
      data: result,
      extra: {
        token: result.accessToken,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function loginStudent(req, res, next) {
  try {
    const result = await authService.login(
      {
        email: req.body.email,
        password: req.body.password,
        allowedRoles: ['student'],
      },
      reqMeta(req)
    );

    return sendSuccess(res, {
      message: 'Login successful',
      data: result,
      extra: {
        token: result.accessToken,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        student: result.user,
        user: result.user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function loginAdmin(req, res, next) {
  try {
    const result = await authService.login(
      {
        email: req.body.email,
        password: req.body.password,
        allowedRoles: ['admin', 'super_admin', 'department_head'],
      },
      reqMeta(req)
    );

    return sendSuccess(res, {
      message: 'Admin login successful',
      data: result,
      extra: {
        token: result.accessToken,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        admin: result.user,
        user: result.user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function refreshToken(req, res, next) {
  try {
    const result = await authService.refreshSession(req.body.refreshToken, reqMeta(req));
    return sendSuccess(res, {
      message: 'Session refreshed',
      data: result,
      extra: {
        token: result.accessToken,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        user: result.user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    await authService.logout(req.body?.refreshToken);
    return sendSuccess(res, { message: 'Logged out successfully' });
  } catch (err) {
    return next(err);
  }
}

async function verifyEmail(req, res, next) {
  try {
    const result = await authService.verifyEmail({
      email: req.body.email,
      otp: req.body.otp,
    });
    return sendSuccess(res, {
      message: result.alreadyVerified ? 'Email is already verified.' : 'Email verified successfully!',
      data: result,
      extra: { user: result.user },
    });
  } catch (err) {
    return next(err);
  }
}

async function resendVerification(req, res, next) {
  try {
    const info = await authService.resendVerificationOtp(req.body.email);
    return sendSuccess(res, {
      message: 'Verification code sent.',
      extra: { devOtp: info.devOtp },
    });
  } catch (err) {
    return next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const result = await authService.forgotPassword(req.body.email);
    return sendSuccess(res, {
      message: 'If an account matches that email, a 6-digit password reset code has been sent.',
      extra: { devOtp: result.devOtp },
    });
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword({
      email: req.body.email,
      otp: req.body.otp,
      newPassword: req.body.newPassword,
    });
    return sendSuccess(res, { message: 'Password has been reset successfully. You can now sign in.' });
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
    return sendSuccess(res, { message: 'Password updated successfully. Please sign in again.' });
  } catch (err) {
    return next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) throw new AppError('User not found', 404);
    const formatted = authService.formatUser(user);
    return sendSuccess(res, {
      message: 'Profile retrieved successfully',
      data: formatted,
      extra: { user: formatted, student: formatted },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const fields = {};
    if (req.body.name !== undefined) fields.name = sanitizeText(req.body.name);
    if (req.body.phone !== undefined) fields.phone = sanitizeText(req.body.phone);
    if (req.body.program !== undefined) fields.program = sanitizeText(req.body.program);
    if (req.body.semester !== undefined) fields.semester = sanitizeText(req.body.semester);
    if (req.body.notifyPush !== undefined) fields.notifyPush = req.body.notifyPush ? 1 : 0;
    if (req.body.notifyEmail !== undefined) fields.notifyEmail = req.body.notifyEmail ? 1 : 0;

    const updated = await User.updateProfile(req.user.id, fields);
    const formatted = authService.formatUser(updated);
    return sendSuccess(res, {
      message: 'Profile updated successfully',
      data: formatted,
      extra: { user: formatted, student: formatted },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  registerStudent,
  registerWithInvite,
  loginStudent,
  loginAdmin,
  refreshToken,
  logout,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  changePassword,
  getProfile,
  updateProfile,
};
