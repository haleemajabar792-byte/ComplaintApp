/**
 * Complaint Routes (/api/v1/complaints)
 */
const express = require('express');
const { body, param } = require('express-validator');
const complaintController = require('../controllers/complaintController');
const metaController = require('../controllers/metaController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const validate = require('../middleware/validate');
const { COMPLAINT_PRIORITIES } = require('../utils/statusMachine');

const router = express.Router();

// Static routes MUST be registered before /:id
router.get('/categories', metaController.getCategories);
router.get('/departments', metaController.getDepartments);

router.get(
  '/my-complaints',
  authenticate,
  authorizeRoles('student'),
  complaintController.listMine
);

router.post(
  '/',
  authenticate,
  authorizeRoles('student'),
  upload.array('attachments', 5),
  [
    body('title').trim().isLength({ min: 5, max: 200 }).withMessage('Title must be 5–200 characters.'),
    body('description').trim().isLength({ min: 10, max: 5000 }).withMessage('Description must be at least 10 characters.'),
    body('categoryId').isInt({ min: 1 }).withMessage('Valid category is required.'),
    body('departmentId').optional({ checkFalsy: true }).isInt({ min: 1 }).withMessage('Invalid department ID.'),
    body('priority')
      .optional({ checkFalsy: true })
      .isIn(COMPLAINT_PRIORITIES)
      .withMessage(`Priority must be one of: ${COMPLAINT_PRIORITIES.join(', ')}`),
  ],
  validate,
  complaintController.create
);

router.get(
  '/:id',
  authenticate,
  [param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.')],
  validate,
  complaintController.getById
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('student'),
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.'),
    body('title').optional().trim().isLength({ min: 5, max: 200 }).withMessage('Title must be 5–200 characters.'),
    body('description').optional().trim().isLength({ min: 10, max: 5000 }).withMessage('Description must be at least 10 characters.'),
    body('categoryId').optional().isInt({ min: 1 }),
    body('departmentId').optional({ nullable: true }).isInt({ min: 1 }),
    body('priority').optional().isIn(COMPLAINT_PRIORITIES),
  ],
  validate,
  complaintController.update
);

router.delete(
  '/:id',
  authenticate,
  [param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.')],
  validate,
  complaintController.withdraw
);

router.post(
  '/:id/reopen',
  authenticate,
  authorizeRoles('student'),
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.'),
    body('reason').trim().isLength({ min: 5, max: 1000 }).withMessage('Please provide a reason (min 5 characters) to reopen.'),
  ],
  validate,
  complaintController.reopen
);

router.post(
  '/:id/responses',
  authenticate,
  upload.array('attachments', 5),
  [
    param('id').isInt({ min: 1 }).withMessage('Invalid complaint ID.'),
    body('message').trim().isLength({ min: 2, max: 3000 }).withMessage('Response message cannot be empty.'),
  ],
  validate,
  complaintController.addResponse
);

module.exports = router;
