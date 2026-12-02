/**
 * Express-Validator Request Validation Middleware
 */
const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const formatted = result.array({ onlyFirstError: true }).map((err) => ({
    field: err.path || err.param,
    message: err.msg,
  }));

  return next(new AppError(formatted[0]?.message || 'Validation failed', 400, formatted));
}

module.exports = validate;
