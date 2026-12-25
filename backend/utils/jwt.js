/**
 * JWT access tokens. One token, 7-day expiry. No refresh tokens or OTPs.
 */
const jwt = require('jsonwebtoken');
const config = require('../config/env');

function signAccessToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username || null,
      role: user.role,
      departmentId: user.department_id || null,
      type: 'access',
    },
    config.jwt.accessSecret,
    { expiresIn: config.jwt.accessExpiresIn }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwt.accessSecret);
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
};
