/**
 * Notification Routes (/api/v1/notifications)
 */
const express = require('express');
const { body, param } = require('express-validator');
const notificationController = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllRead);
router.patch(
  '/:id/read',
  [param('id').isInt({ min: 1 }).withMessage('Invalid notification ID.')],
  validate,
  notificationController.markRead
);
router.post(
  '/push-token',
  [body('pushToken').optional({ nullable: true }).isString()],
  validate,
  notificationController.savePushToken
);

module.exports = router;
