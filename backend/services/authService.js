/**
 * Username + password authentication. One access token, no email or OTP.
 */
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const { signAccessToken } = require('../utils/jwt');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

const USERNAME_RE = /^[a-zA-Z0-9_]{3,30}$/;

function formatUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    rollNumber: user.roll_number,
    email: user.email,
    phone: user.phone,
    institute: user.institute,
    program: user.program,
    semester: user.semester,
    role: user.role,
    departmentId: user.department_id,
    departmentName: user.department_name || null,
    isActive: Boolean(user.is_active),
    isBlocked: Boolean(user.is_blocked),
    createdAt: user.created_at,
  };
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

async function registerStudent(payload, meta = {}) {
  const username = normalizeUsername(payload.username);
  if (!USERNAME_RE.test(username)) {
    throw new AppError('Username must be 3–30 characters and use only letters, numbers, or underscore.', 400);
  }
  if (!payload.rollNumber || String(payload.rollNumber).trim().length < 3) {
    throw new AppError('Roll number is required.', 400);
  }

  const existingName = await User.findByUsername(username);
  if (existingName) {
    throw new AppError('Username is already taken. Choose another one.', 409);
  }

  const existingRoll = await User.findByRollNumber(payload.rollNumber);
  if (existingRoll) {
    throw new AppError('Roll number is already registered.', 409);
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);
  const user = await User.create({
    roleName: 'student',
    name: payload.name,
    username,
    rollNumber: String(payload.rollNumber).trim(),
    passwordHash,
  });

  const accessToken = signAccessToken(user);

  await AuditLog.record({
    actorId: user.id,
    actorRole: 'student',
    action: 'STUDENT_REGISTERED',
    entityType: 'user',
    entityId: user.id,
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return { user: formatUser(user), accessToken };
}

async function login({ username, password, portal = null }, meta = {}) {
  const normalized = normalizeUsername(username);
  const user = await User.findByUsername(normalized);

  if (!user) {
    throw new AppError('Invalid username or password.', 401);
  }

  if (!user.is_active || user.is_blocked) {
    throw new AppError('Account is inactive or blocked. Contact administrator.', 403);
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    const minsLeft = Math.ceil((new Date(user.locked_until) - Date.now()) / 60000);
    throw new AppError(
      `Account temporarily locked due to repeated failed logins. Try again in ${minsLeft} minute(s).`,
      423
    );
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    await User.recordFailedLogin(user.id, config.security.maxFailedLogins, config.security.lockTimeMinutes);
    await AuditLog.record({
      actorId: user.id,
      actorRole: user.role,
      action: 'LOGIN_FAILED',
      entityType: 'user',
      entityId: user.id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new AppError('Invalid username or password.', 401);
  }

  if (portal === 'student' && user.role !== 'student') {
    throw new AppError('Please use the Admin sign-in for this account.', 403);
  }
  if (portal === 'admin' && user.role === 'student') {
    throw new AppError('This portal is restricted to administrators.', 403);
  }

  await User.resetLoginAttempts(user.id);
  const accessToken = signAccessToken(user);

  await AuditLog.record({
    actorId: user.id,
    actorRole: user.role,
    action: 'LOGIN_SUCCESS',
    entityType: 'user',
    entityId: user.id,
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return { user: formatUser(user), accessToken };
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findByIdWithPassword(userId);
  if (!user) throw new AppError('Account not found.', 404);

  const valid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!valid) throw new AppError('Current password is incorrect.', 400);

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await User.updatePassword(userId, passwordHash);
}

module.exports = {
  formatUser,
  registerStudent,
  login,
  changePassword,
};
