/**
 * Authentication & Account Security Service
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  generateNumericOtp,
  parseDurationToMs,
} = require('../utils/jwt');
const User = require('../models/User');
const Token = require('../models/Token');
const AuditLog = require('../models/AuditLog');
const emailService = require('./emailService');

function formatUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    rollNumber: user.roll_number,
    email: user.email,
    phone: user.phone,
    institute: user.institute,
    program: user.program,
    semester: user.semester,
    role: user.role,
    departmentId: user.department_id,
    departmentName: user.department_name || null,
    emailVerified: Boolean(user.email_verified),
    isActive: Boolean(user.is_active),
    isBlocked: Boolean(user.is_blocked),
    notifyPush: Boolean(user.notify_push),
    notifyEmail: Boolean(user.notify_email),
    createdAt: user.created_at,
  };
}

async function issueTokenPair(user, deviceInfo = null) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const refreshMs = parseDurationToMs(config.jwt.refreshExpiresIn);
  const expiresAt = new Date(Date.now() + refreshMs);

  await Token.saveRefreshToken({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    deviceInfo,
    expiresAt,
  });

  return { accessToken, refreshToken };
}

async function createAndSendOtp({ user, purpose }) {
  const otp = generateNumericOtp(6);
  const expiresAt = new Date(Date.now() + config.security.otpExpiresMinutes * 60 * 1000);

  await Token.createOtp({
    userId: user.id,
    email: user.email,
    otpHash: hashToken(otp),
    purpose,
    expiresAt,
  });

  const emailResult =
    purpose === 'email_verification'
      ? await emailService.sendVerificationOtpEmail({ to: user.email, name: user.name, otp })
      : await emailService.sendPasswordResetOtpEmail({ to: user.email, name: user.name, otp });

  // Only include devOtp when NOT in production and SMTP isn't configured, to support local demos
  const devOtp = !config.isProduction && !config.isTest && !emailResult.sent ? otp : undefined;
  return { emailSent: emailResult.sent, devOtp };
}

async function registerStudent(payload, meta = {}) {
  const normalizedEmail = payload.email.toLowerCase().trim();
  const existingEmail = await User.findByEmail(normalizedEmail);
  if (existingEmail) {
    throw new AppError('Email is already registered. Please sign in instead.', 409);
  }

  if (payload.rollNumber) {
    const existingRoll = await User.findByRollNumber(payload.rollNumber);
    if (existingRoll) {
      throw new AppError('Roll / Registration number is already registered.', 409);
    }
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);
  const user = await User.create({
    roleName: 'student',
    name: payload.name,
    rollNumber: payload.rollNumber,
    email: normalizedEmail,
    phone: payload.phone,
    institute: payload.institute,
    program: payload.program,
    semester: payload.semester,
    passwordHash,
    emailVerified: 0,
  });

  const otpInfo = await createAndSendOtp({ user, purpose: 'email_verification' });
  const tokens = await issueTokenPair(user, meta.userAgent);

  await AuditLog.record({
    actorId: user.id,
    actorRole: 'student',
    action: 'STUDENT_REGISTERED',
    entityType: 'user',
    entityId: user.id,
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return {
    user: formatUser(user),
    ...tokens,
    emailVerificationSent: otpInfo.emailSent,
    devOtp: otpInfo.devOtp,
  };
}

async function registerWithInvite(payload, meta = {}) {
  const codeHash = hashToken(payload.inviteCode.trim());
  const invite = await Token.findValidAdminInvite(codeHash);
  if (!invite) {
    throw new AppError('Invalid or expired admin invite code.', 400);
  }

  const normalizedEmail = payload.email.toLowerCase().trim();
  const existing = await User.findByEmail(normalizedEmail);
  if (existing) {
    throw new AppError('Email is already registered.', 409);
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);
  const user = await User.create({
    roleName: invite.role_name,
    departmentId: invite.department_id,
    name: payload.name,
    email: normalizedEmail,
    phone: payload.phone || null,
    institute: payload.institute || 'All Institutes',
    passwordHash,
    emailVerified: 1,
  });

  await Token.markInviteUsed(invite.id, user.id);
  const tokens = await issueTokenPair(user, meta.userAgent);

  await AuditLog.record({
    actorId: user.id,
    actorRole: user.role,
    action: 'ADMIN_REGISTERED_BY_INVITE',
    entityType: 'user',
    entityId: user.id,
    metadata: { inviteId: invite.id },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return { user: formatUser(user), ...tokens };
}

async function login({ email, password, allowedRoles = null }, meta = {}) {
  const normalizedEmail = String(email || '').toLowerCase().trim();
  const user = await User.findByEmail(normalizedEmail);

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (!user.is_active || user.is_blocked) {
    throw new AppError('Account is inactive or blocked. Contact administrator.', 403);
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    const minsLeft = Math.ceil((new Date(user.locked_until) - Date.now()) / 60000);
    throw new AppError(`Account temporarily locked due to repeated failed logins. Try again in ${minsLeft} minute(s).`, 423);
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    await User.recordFailedLogin(
      user.id,
      config.security.maxFailedLogins,
      config.security.lockTimeMinutes
    );
    await AuditLog.record({
      actorId: user.id,
      actorRole: user.role,
      action: 'LOGIN_FAILED',
      entityType: 'user',
      entityId: user.id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new AppError('Invalid email or password.', 401);
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AppError(
      user.role === 'student'
        ? 'This portal is restricted to administrators and department heads.'
        : 'Please use the Admin Portal to sign in with an administrator account.',
      403
    );
  }

  await User.resetLoginAttempts(user.id);
  const tokens = await issueTokenPair(user, meta.userAgent);

  await AuditLog.record({
    actorId: user.id,
    actorRole: user.role,
    action: 'LOGIN_SUCCESS',
    entityType: 'user',
    entityId: user.id,
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return { user: formatUser(user), ...tokens };
}

async function refreshSession(refreshToken, meta = {}) {
  if (!refreshToken) {
    throw new AppError('Refresh token is required.', 400);
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Refresh token is invalid or expired. Please sign in again.', 401);
  }

  if (decoded.type !== 'refresh') {
    throw new AppError('Invalid token type.', 401);
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await Token.findValidRefreshToken(tokenHash);
  if (!stored) {
    throw new AppError('Refresh session revoked or expired. Please sign in again.', 401);
  }

  const user = await User.findById(decoded.userId);
  if (!user || !user.is_active || user.is_blocked) {
    await Token.revokeRefreshToken(tokenHash);
    throw new AppError('Account is inactive or blocked.', 403);
  }

  // Rotate refresh token
  await Token.revokeRefreshToken(tokenHash);
  const tokens = await issueTokenPair(user, meta.userAgent);

  return { user: formatUser(user), ...tokens };
}

async function logout(refreshToken) {
  if (refreshToken) {
    await Token.revokeRefreshToken(hashToken(refreshToken));
  }
}

async function verifyEmail({ email, otp }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findByEmail(normalizedEmail);
  if (!user) {
    throw new AppError('Account not found.', 404);
  }
  if (user.email_verified) {
    return { alreadyVerified: true, user: formatUser(user) };
  }

  const record = await Token.findLatestActiveOtp(normalizedEmail, 'email_verification');
  if (!record || record.attempts >= 5) {
    throw new AppError('Verification code is expired or exceeded attempts. Request a new code.', 400);
  }

  if (hashToken(otp.trim()) !== record.otp_hash) {
    await Token.incrementOtpAttempts(record.id);
    throw new AppError('Invalid verification code.', 400);
  }

  await Token.markOtpUsed(record.id);
  await User.markEmailVerified(user.id);
  const updated = await User.findById(user.id);
  return { alreadyVerified: false, user: formatUser(updated) };
}

async function resendVerificationOtp(email) {
  const user = await User.findByEmail(email);
  if (!user) {
    throw new AppError('Account not found.', 404);
  }
  if (user.email_verified) {
    throw new AppError('Email is already verified.', 400);
  }
  return createAndSendOtp({ user, purpose: 'email_verification' });
}

async function forgotPassword(email) {
  const user = await User.findByEmail(email);
  if (!user) {
    // Prevent email enumeration
    return { sent: true };
  }
  const otpInfo = await createAndSendOtp({ user, purpose: 'password_reset' });
  return { sent: true, devOtp: otpInfo.devOtp };
}

async function resetPassword({ email, otp, newPassword }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findByEmail(normalizedEmail);
  if (!user) {
    throw new AppError('Invalid reset code or email.', 400);
  }

  const record = await Token.findLatestActiveOtp(normalizedEmail, 'password_reset');
  if (!record || record.attempts >= 5) {
    throw new AppError('Reset code expired or too many invalid attempts. Request a new code.', 400);
  }

  if (hashToken(otp.trim()) !== record.otp_hash) {
    await Token.incrementOtpAttempts(record.id);
    throw new AppError('Invalid reset code.', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await User.updatePassword(user.id, passwordHash);
  await Token.markOtpUsed(record.id);
  await Token.revokeAllForUser(user.id);

  await AuditLog.record({
    actorId: user.id,
    actorRole: user.role,
    action: 'PASSWORD_RESET',
    entityType: 'user',
    entityId: user.id,
  });
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findByIdWithPassword(userId);
  if (!user) {
    throw new AppError('Account not found.', 404);
  }

  const valid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!valid) {
    throw new AppError('Current password is incorrect.', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await User.updatePassword(user.id, passwordHash);
  await Token.revokeAllForUser(user.id);

  await AuditLog.record({
    actorId: user.id,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    entityType: 'user',
    entityId: user.id,
  });
}

async function createAdminInvite({ roleName, departmentId, createdBy, expiresInHours = 48 }) {
  const roleId = await User.getRoleId(roleName);
  if (!roleId || !['admin', 'department_head'].includes(roleName)) {
    throw new AppError('Invite role must be admin or department_head.', 400);
  }
  const plainCode = `INV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const expiresAt = new Date(Date.now() + expiresInHours * 3600 * 1000);
  await Token.createAdminInvite({
    codeHash: hashToken(plainCode),
    roleId,
    departmentId: departmentId || null,
    createdBy,
    expiresAt,
  });
  return { inviteCode: plainCode, role: roleName, expiresAt };
}

module.exports = {
  formatUser,
  registerStudent,
  registerWithInvite,
  login,
  refreshSession,
  logout,
  verifyEmail,
  resendVerificationOtp,
  forgotPassword,
  resetPassword,
  changePassword,
  createAdminInvite,
};
