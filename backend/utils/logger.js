/**
 * Structured Winston Logger with Sensitive Field Redaction
 */
const winston = require('winston');
const config = require('../config/env');

const REDACT_KEYS = ['password', 'password_hash', 'token', 'refreshToken', 'accessToken', 'secret', 'otp', 'authorization'];

function redactObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(redactObject);
  const copy = {};
  for (const [k, v] of Object.entries(obj)) {
    if (REDACT_KEYS.some((rk) => k.toLowerCase().includes(rk.toLowerCase()))) {
      copy[k] = '[REDACTED]';
    } else if (typeof v === 'object' && v !== null) {
      copy[k] = redactObject(v);
    } else {
      copy[k] = v;
    }
  }
  return copy;
}

const redactFormat = winston.format((info) => {
  const cleaned = { ...info };
  for (const key of Object.keys(cleaned)) {
    if (key !== 'level' && key !== 'message' && key !== 'timestamp') {
      if (REDACT_KEYS.some((rk) => key.toLowerCase().includes(rk.toLowerCase()))) {
        cleaned[key] = '[REDACTED]';
      } else if (typeof cleaned[key] === 'object' && cleaned[key] !== null) {
        cleaned[key] = redactObject(cleaned[key]);
      }
    }
  }
  return cleaned;
});

const logger = winston.createLogger({
  level: config.isProduction ? 'info' : 'debug',
  silent: config.isTest,
  format: winston.format.combine(
    winston.format.timestamp(),
    redactFormat(),
    winston.format.errors({ stack: true }),
    config.isProduction
      ? winston.format.json()
      : winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const rest = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
          return `${timestamp} [${level.toUpperCase()}]: ${message}${rest}`;
        })
  ),
  transports: [new winston.transports.Console()],
});

module.exports = logger;
