/**
 * Auth & Profile Routes (/api/v1/auth)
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
      .optional({ checkFalsy: true })
      .trim()
      .isLength({ min: 3, max: 50 })
      .withMessage('Roll / Registration number must be 3–50 characters.'),
    body('email').trim().isEmail().withMessage('Please enter a valid email address.').normalizeEmail(),
    body('phone').trim().isLength({ min: 7, max: 20 }).withMessage('Please enter a valid phone number.'),
    body('institute').trim().notEmpty().withMessage('Institute / campus is required.'),
    body('program').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
    body('semester').optional({ checkFalsy: true }).trim().isLength({ max: 30 }),
    body('password').isLength({ min: 6, max: 100 }).withMessage('Password must be at least 6 characters.'),
    body('confirmPassword')
      .optional()
      .custom((val, { req }) => val === req.body.password)
      .withMessage('Passwords do not match.'),
  ],
  validate,
  authController.registerStudent
);

router.post(
  '/register-invite',
  authLimiter,
  [
    body('inviteCode').trim().notEmpty().withMessage('Invite code is required.'),
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required.'),
    body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
    body('password').isLength({ min: 8, max: 100 }).withMessage('Admin password must be at least 8 characters.'),
  ],
  validate,
  authController.registerWithInvite
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validate,
  authController.loginStudent
);

router.post(
  '/refresh',
  [body('refreshToken').notEmpty().withMessage('Refresh token is required.')],
  validate,
  authController.refreshToken
);

router.post('/logout', authController.logout);

router.post(
  '/verify-email',
  authLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
    body('otp').trim().isLength({ min: 6, max: 6 }).withMessage('Enter the 6-digit verification code.'),
  ],
  validate,
  authController.verifyEmail
);

router.post(
  '/resend-verification',
  authLimiter,
  [body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail()],
  validate,
  authController.resendVerification
);

router.post(
  '/forgot-password',
  authLimiter,
  [body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail()],
  validate,
  authController.forgotPassword
);

router.post(
  '/reset-password',
  authLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email is required.').normalizeEmail(),
    body('otp').trim().isLength({ min: 6, max: 6 }).withMessage('Enter the 6-digit reset code.'),
    body('newPassword').isLength({ min: 6, max: 100 }).withMessage('New password must be at least 6 characters.'),
    body('confirmPassword')
      .optional()
      .custom((val, { req }) => val === req.body.newPassword)
      .withMessage('Passwords do not match.'),
  ],
  validate,
  authController.resetPassword
);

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
    body('phone').optional().trim().isLength({ min: 7, max: 20 }).withMessage('Enter a valid phone number.'),
    body('program').optional().trim().isLength({ max: 100 }),
    body('semester').optional().trim().isLength({ max: 30 }),
    body('notifyPush').optional().isBoolean(),
    body('notifyEmail').optional().isBoolean(),
  ],
  validate,
  authController.updateProfile
);

router.get('/test', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Auth routes are operational',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
