/**
 * Authentication & Role-Based Access Control (RBAC) Middleware
 */
const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/jwt');
const User = require('../models/User');

/**
 * Verifies Bearer JWT access token and ensures the user account is active & unblocked.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return next(new AppError('Authentication required. Please sign in.', 401));
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      const msg = err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token';
      return next(new AppError(msg, 401));
    }

    if (decoded.type && decoded.type !== 'access') {
      return next(new AppError('Invalid token type', 401));
    }

    const user = await User.findById(decoded.userId);
    if (!user || user.deleted_at) {
      return next(new AppError('Account no longer exists', 401));
    }
    if (!user.is_active || user.is_blocked) {
      return next(new AppError('Your account is inactive or blocked. Contact administration.', 403));
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      departmentId: user.department_id,
      institute: user.institute,
      emailVerified: Boolean(user.email_verified),
    };
    req.userId = user.id;
    req.userType = user.role;

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Restricts route access to users whose role is included in `allowedRoles`.
 * @param  {...string} allowedRoles
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Access denied: insufficient permissions for this resource.', 403));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles,
  verifyToken: authenticate, // backwards-compatible alias
};
