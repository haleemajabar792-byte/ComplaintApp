/**
 * Auth routes (/api/v1/auth)
 * Student registration and username login. Admins are seeded, not registered here.
 */
const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2–100 characters.'),
    body('rollNumber')
      .trim()
      .isLength({ min: 3, max: 50 })
      .withMessage('Roll number must be 3–50 characters.'),
    body('username')
      .trim()
      .matches(/^[a-zA-Z0-9_]{3,30}$/)
      .withMessage('Username must be 3–30 characters (letters, numbers, underscore).'),
    body('password').isLength({ min: 6, max: 100 }).withMessage('Password must be at least 6 characters.'),
    body('confirmPassword')
      .custom((val, { req }) => val === req.body.password)
      .withMessage('Passwords do not match.'),
  ],
  validate,
  authController.registerStudent
);

router.post(
  '/login',
  authLimiter,
  [
    body('username')
      .trim()
      .isLength({ min: 3, max: 30 })
      .withMessage('Username is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
    body('portal').optional().isIn(['student', 'admin']).withMessage('Invalid portal.'),
  ],
  validate,
  authController.login
);

router.post('/logout', authController.logout);

router.post(
  '/change-password',
  authenticate,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required.'),
    body('newPassword').isLength({ min: 6, max: 100 }).withMessage('New password must be at least 6 characters.'),
    body('confirmPassword')
      .optional()
      .custom((val, { req }) => val === req.body.newPassword)
      .withMessage('Passwords do not match.'),
  ],
  validate,
  authController.changePassword
);

router.get('/profile', authenticate, authController.getProfile);

router.put(
  '/profile',
  authenticate,
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters.'),
    body('phone').optional({ checkFalsy: true }).trim().isLength({ min: 7, max: 20 }),
    body('program').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
    body('semester').optional({ checkFalsy: true }).trim().isLength({ max: 30 }),
  ],
  validate,
  authController.updateProfile
);

module.exports = router;
