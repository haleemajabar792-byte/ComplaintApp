/**
 * Feedback Routes (/api/v1/feedback)
 */
const express = require('express');
const { body, param } = require('express-validator');
const feedbackController = require('../controllers/feedbackController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.post(
  '/',
  authenticate,
  authorizeRoles('student'),
  [
    body('complaintId').isInt({ min: 1 }).withMessage('Valid complaint ID is required.'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5 stars.'),
    body('comments').optional().trim().isLength({ max: 2000 }),
  ],
  validate,
  feedbackController.submitFeedback
);

router.get(
  '/complaint/:id',
  authenticate,
  [param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.')],
  validate,
  feedbackController.getComplaintFeedback
);

router.get(
  '/stats',
  authenticate,
  authorizeRoles('admin', 'super_admin', 'department_head'),
  feedbackController.getStats
);

router.get(
  '/all',
  authenticate,
  authorizeRoles('admin', 'super_admin', 'department_head'),
  feedbackController.listAll
);

module.exports = router;
