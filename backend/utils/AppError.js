/**
 * Operational Application Error with HTTP status code and optional details.
 */
class AppError extends Error {
  /**
   * @param {string} message - User-safe error description
   * @param {number} [statusCode=500] - HTTP status code
   * @param {Array|Object|null} [errors=null] - Validation or field errors
   */
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
