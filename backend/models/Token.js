/**
 * Token, OTP & Admin Invite Persistence Model
 */
const pool = require('../config/db');

class Token {
  // ---- Refresh Tokens ----
  static async saveRefreshToken({ userId, tokenHash, deviceInfo, expiresAt }) {
    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, device_info, expires_at)
       VALUES (?, ?, ?, ?)`,
      [userId, tokenHash, deviceInfo || null, expiresAt]
    );
  }

  static async findValidRefreshToken(tokenHash) {
    const [rows] = await pool.query(
      `SELECT * FROM refresh_tokens
       WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );
    return rows[0] || null;
  }

  static async revokeRefreshToken(tokenHash) {
    await pool.query(
      'UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL',
      [tokenHash]
    );
  }

  static async revokeAllForUser(userId) {
    await pool.query(
      'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL',
      [userId]
    );
  }

  // ---- Password Resets & Email Verification OTPs ----
  static async createOtp({ userId, email, otpHash, purpose, expiresAt }) {
    // Invalidate prior unused OTPs for the same user/purpose
    await pool.query(
      `UPDATE password_resets SET used_at = NOW()
       WHERE user_id = ? AND purpose = ? AND used_at IS NULL`,
      [userId, purpose]
    );

    const [res] = await pool.query(
      `INSERT INTO password_resets (user_id, email, otp_hash, purpose, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, email.toLowerCase().trim(), otpHash, purpose, expiresAt]
    );
    return res.insertId;
  }

  static async findLatestActiveOtp(email, purpose) {
    const [rows] = await pool.query(
      `SELECT * FROM password_resets
       WHERE email = ? AND purpose = ? AND used_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`,
      [email.toLowerCase().trim(), purpose]
    );
    return rows[0] || null;
  }

  static async incrementOtpAttempts(id) {
    await pool.query('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?', [id]);
  }

  static async markOtpUsed(id) {
    await pool.query('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [id]);
  }

  // ---- Admin Invites ----
  static async createAdminInvite({ codeHash, roleId, departmentId, createdBy, expiresAt }) {
    const [res] = await pool.query(
      `INSERT INTO admin_invites (code_hash, role_id, department_id, created_by, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [codeHash, roleId, departmentId || null, createdBy || null, expiresAt]
    );
    return res.insertId;
  }

  static async findValidAdminInvite(codeHash) {
    const [rows] = await pool.query(
      `SELECT ai.*, r.name AS role_name
       FROM admin_invites ai
       INNER JOIN roles r ON ai.role_id = r.id
       WHERE ai.code_hash = ? AND ai.used_at IS NULL AND ai.expires_at > NOW()
       LIMIT 1`,
      [codeHash]
    );
    return rows[0] || null;
  }

  static async markInviteUsed(inviteId, userId) {
    await pool.query(
      'UPDATE admin_invites SET used_by = ?, used_at = NOW() WHERE id = ?',
      [userId, inviteId]
    );
  }
}

module.exports = Token;
