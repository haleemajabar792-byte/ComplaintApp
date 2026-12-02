/**
 * Input Sanitization & Pagination Helpers
 */

/**
 * Strips dangerous HTML/script tags and control characters to mitigate stored XSS.
 * @param {string} value
 * @returns {string}
 */
function sanitizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

/**
 * Parses safe page/limit pagination values.
 * @param {object} query
 * @param {number} [defaultLimit=15]
 * @param {number} [maxLimit=100]
 */
function parsePagination(query = {}, defaultLimit = 15, maxLimit = 100) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function buildPaginationMeta(total, page, limit) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    page,
    limit,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

module.exports = {
  sanitizeText,
  parsePagination,
  buildPaginationMeta,
};
