/**
 * Centralized Environment Configuration
 * Validates critical runtime settings without hardcoding secrets or IPs.
 */
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

function getRequiredSecret(primaryKey, legacyKey) {
  const val = process.env[primaryKey] || (legacyKey ? process.env[legacyKey] : undefined);
  if (val && val.trim().length >= 16) {
    return val.trim();
  }
  if (isProduction) {
    throw new Error(`CRITICAL: Environment variable ${primaryKey} must be set (min 16 chars) in production.`);
  }
  if (isTest) {
    return `test-only-ephemeral-${primaryKey}-secret-value`;
  }
  // Ephemeral random per-process secret in local development if .env omits it
  const crypto = require('crypto');
  const fallback = crypto.randomBytes(32).toString('hex');
  console.warn(`⚠️  ${primaryKey} not set in .env; generated ephemeral dev secret for this process.`);
  return fallback;
}

const config = {
  env: process.env.NODE_ENV || 'development',
  isProduction,
  isTest,
  port: parseInt(process.env.PORT || '5000', 10),
  trustProxy: process.env.TRUST_PROXY ? parseInt(process.env.TRUST_PROXY, 10) : 1,
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  enforceHttps: process.env.ENFORCE_HTTPS === 'true',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3307', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'complaint_db',
    ssl: process.env.DB_SSL === 'true',
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
  },

  jwt: {
    accessSecret: getRequiredSecret('JWT_ACCESS_SECRET', 'JWT_SECRET'),
    refreshSecret: getRequiredSecret('JWT_REFRESH_SECRET', 'JWT_SECRET'),
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),

  security: {
    maxFailedLogins: parseInt(process.env.MAX_FAILED_LOGINS || '5', 10),
    lockTimeMinutes: parseInt(process.env.LOCK_TIME_MINUTES || '15', 10),
    otpExpiresMinutes: parseInt(process.env.OTP_EXPIRES_MINUTES || '15', 10),
  },

  upload: {
    dir: path.resolve(__dirname, '..', process.env.UPLOAD_DIR || 'uploads'),
    maxSizeBytes: (parseInt(process.env.UPLOAD_MAX_SIZE_MB || '5', 10)) * 1024 * 1024,
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'InstiSolve Support <no-reply@instisolve.edu>',
  },
};

module.exports = config;
