/**
 * Public Metadata Routes (/api/v1/categories, /api/v1/departments)
 */
const express = require('express');
const metaController = require('../controllers/metaController');

const router = express.Router();

router.get('/categories', metaController.getCategories);
router.get('/departments', metaController.getDepartments);

module.exports = router;
