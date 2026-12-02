/**
 * Standardized JSON Response Helpers
 * Ensures consistent API payloads across all endpoints.
 */

function sendSuccess(res, { statusCode = 200, message = 'Success', data = null, meta = null, extra = {} } = {}) {
  const payload = {
    success: true,
    message,
    ...extra,
  };
  if (data !== null) payload.data = data;
  if (meta !== null) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

function sendError(res, { statusCode = 500, message = 'Internal server error', errors = null } = {}) {
  const payload = {
    success: false,
    message,
  };
  if (errors) payload.errors = errors;
  return res.status(statusCode).json(payload);
}

module.exports = { sendSuccess, sendError };
