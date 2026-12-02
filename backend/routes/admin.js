/**
 * Admin & Department Head Routes (/api/v1/admin)
 * Strict RBAC enforced on every endpoint below /login.
 */
const express = require('express');
const { body, param } = require('express-validator');
const authController = require('../controllers/authController');
const adminController = require('../controllers/adminController');
const metaController = require('../controllers/metaController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { COMPLAINT_STATUSES } = require('../utils/statusMachine');

const router = express.Router();

// Public admin portal login
router.post(
  '/login',
  authLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validate,
  authController.loginAdmin
);

// All subsequent routes require authenticated staff (admin, super_admin, department_head)
router.use(authenticate, authorizeRoles('admin', 'super_admin', 'department_head'));

router.get('/stats', adminController.getDashboardStats);
router.get('/dashboard/stats', adminController.getDashboardStats);

router.get('/complaints', adminController.listComplaints);

router.patch(
  '/complaints/:id/status',
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.'),
    body('status')
      .isIn(COMPLAINT_STATUSES)
      .withMessage(`Status must be one of: ${COMPLAINT_STATUSES.join(', ')}`),
    body('remarks').optional().trim().isLength({ max: 2000 }),
    body('note').optional().trim().isLength({ max: 2000 }),
    body('reason').optional().trim().isLength({ max: 2000 }),
  ],
  validate,
  adminController.updateStatus
);

const forwardValidators = [
  param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.'),
  body().custom((val) => {
    if (!val.departmentId && !val.department) {
      throw new Error('Department ID or department name is required.');
    }
    return true;
  }),
  body('remarks').optional().trim().isLength({ max: 2000 }),
];

router.put('/complaints/:id/assign', authorizeRoles('admin', 'super_admin'), forwardValidators, validate, adminController.forwardComplaint);
router.patch('/complaints/:id/assign', authorizeRoles('admin', 'super_admin'), forwardValidators, validate, adminController.forwardComplaint);
router.post('/complaints/:id/forward', authorizeRoles('admin', 'super_admin'), forwardValidators, validate, adminController.forwardComplaint);

router.patch(
  '/complaints/:id/deadline',
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.'),
    body('deadlineAt').isISO8601().withMessage('Valid ISO-8601 deadline date is required.'),
  ],
  validate,
  adminController.setDeadline
);

// Department & Category management (Admin & Super Admin)
router.post(
  '/departments',
  authorizeRoles('admin', 'super_admin'),
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Department name is required.'),
    body('code').trim().isLength({ min: 2, max: 20 }).withMessage('Department code is required.'),
    body('contactEmail').trim().isEmail().withMessage('Valid contact email is required.').normalizeEmail(),
  ],
  validate,
  metaController.createDepartment
);

router.put(
  '/departments/:id',
  authorizeRoles('admin', 'super_admin'),
  [param('id').isInt({ min: 1 }).withMessage('Invalid department ID.')],
  validate,
  metaController.updateDepartment
);

router.post(
  '/categories',
  authorizeRoles('admin', 'super_admin'),
  [body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Category name is required.')],
  validate,
  metaController.createCategory
);

// User, Staff & Audit management
router.get('/users', authorizeRoles('admin', 'super_admin'), adminController.listUsers);

router.post(
  '/users',
  authorizeRoles('super_admin'),
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name is required.'),
    body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Staff password must be at least 8 characters.'),
    body('role').isIn(['admin', 'department_head']).withMessage('Role must be admin or department_head.'),
  ],
  validate,
  adminController.createStaffUser
);

router.patch(
  '/users/:id',
  authorizeRoles('admin', 'super_admin'),
  [param('id').isInt({ min: 1 }).withMessage('Invalid user ID.')],
  validate,
  adminController.updateUserStatus
);

router.post(
  '/invites',
  authorizeRoles('super_admin'),
  [body('role').optional().isIn(['admin', 'department_head'])],
  validate,
  adminController.createInvite
);

router.get('/audit-logs', authorizeRoles('admin', 'super_admin'), adminController.listAuditLogs);

module.exports = router;
