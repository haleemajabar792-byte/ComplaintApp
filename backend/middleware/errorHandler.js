/**
 * Centralized 404 and Error Handling Middleware
 */
const multer = require('multer');
const config = require('../config/env');
const logger = require('../utils/logger');
const AppError = require('../utils/AppError');
const { sendError } = require('../utils/response');

function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || null;

  // Handle Multer upload errors cleanly
  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = `File exceeds maximum allowed size (${Math.round(config.upload.maxSizeBytes / (1024 * 1024))}MB).`;
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Too many files attached (maximum 5 files allowed).';
    } else {
      message = err.message;
    }
  } else if (
    ['ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'EHOSTUNREACH', 'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR'].includes(err.code)
  ) {
    statusCode = 503;
    message = 'Database service is unavailable. Verify MySQL is running and backend/.env credentials are valid.';
  } else if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'A record with these unique details already exists.';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    statusCode = 400;
    message = 'Referenced record does not exist.';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON request body.';
  }

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      path: req.originalUrl,
      method: req.method,
      error: err.message,
      stack: config.isProduction ? undefined : err.stack,
    });
    if (config.isProduction && !(err instanceof AppError)) {
      message = 'An unexpected server error occurred. Please try again later.';
    }
  } else {
    logger.warn('Client/operational error', {
      path: req.originalUrl,
      method: req.method,
      statusCode,
      message,
    });
  }

  return sendError(res, { statusCode, message, errors });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
