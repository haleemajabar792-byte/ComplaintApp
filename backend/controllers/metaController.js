/**
 * Categories & Departments Metadata Controller
 */
const Category = require('../models/Category');
const Department = require('../models/Department');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');
const { sanitizeText } = require('../utils/sanitize');

async function getCategories(req, res, next) {
  try {
    const categories = await Category.getAll({
      includeInactive: req.query.includeInactive === 'true',
    });
    return sendSuccess(res, {
      message: 'Categories retrieved successfully',
      data: categories,
      extra: { categories },
    });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const category = await Category.create({
      name: sanitizeText(req.body.name),
      description: sanitizeText(req.body.description),
      defaultDepartmentId: req.body.defaultDepartmentId ? parseInt(req.body.defaultDepartmentId, 10) : null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Category created',
      data: category,
      extra: { category },
    });
  } catch (err) {
    return next(err);
  }
}

async function getDepartments(req, res, next) {
  try {
    const departments = await Department.getAll({
      includeInactive: req.query.includeInactive === 'true',
    });
    return sendSuccess(res, {
      message: 'Departments retrieved successfully',
      data: departments,
      extra: { departments },
    });
  } catch (err) {
    return next(err);
  }
}

async function createDepartment(req, res, next) {
  try {
    const dept = await Department.create({
      name: sanitizeText(req.body.name),
      code: sanitizeText(req.body.code),
      officeLocation: sanitizeText(req.body.officeLocation),
      contactEmail: req.body.contactEmail,
      headName: sanitizeText(req.body.headName),
      headUserId: req.body.headUserId ? parseInt(req.body.headUserId, 10) : null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Department created',
      data: dept,
      extra: { department: dept },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateDepartment(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await Department.findById(id);
    if (!existing) throw new AppError('Department not found', 404);

    const updated = await Department.update(id, {
      name: req.body.name !== undefined ? sanitizeText(req.body.name) : undefined,
      code: req.body.code !== undefined ? sanitizeText(req.body.code) : undefined,
      officeLocation: req.body.officeLocation !== undefined ? sanitizeText(req.body.officeLocation) : undefined,
      contactEmail: req.body.contactEmail,
      headName: req.body.headName !== undefined ? sanitizeText(req.body.headName) : undefined,
      headUserId: req.body.headUserId,
      isActive: req.body.isActive,
    });

    return sendSuccess(res, {
      message: 'Department updated',
      data: updated,
      extra: { department: updated },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCategories,
  createCategory,
  getDepartments,
  createDepartment,
  updateDepartment,
};
