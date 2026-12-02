/**
 * Automated Complaint Workflow, RBAC & State Machine Tests (Jest + Supertest)
 */
process.env.NODE_ENV = 'test';

const request = require('supertest');

jest.mock('../config/db', () => ({
  query: jest.fn(),
  getConnection: jest.fn(),
  checkConnection: jest.fn().mockResolvedValue(true),
}));

jest.mock('../models/User');
jest.mock('../models/Complaint');
jest.mock('../models/Category');
jest.mock('../models/Department');
jest.mock('../models/Feedback');
jest.mock('../models/AuditLog', () => ({ record: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../services/notificationService', () => ({
  notifyOnComplaintCreated: jest.fn().mockResolvedValue(undefined),
  notifyOnStatusChanged: jest.fn().mockResolvedValue(undefined),
  notifyOnDepartmentForwarded: jest.fn().mockResolvedValue(undefined),
  dispatchToUser: jest.fn().mockResolvedValue(undefined),
}));

const app = require('../app');
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const Category = require('../models/Category');
const Department = require('../models/Department');
const Feedback = require('../models/Feedback');
const { signAccessToken } = require('../utils/jwt');

const studentUser = {
  id: 5,
  name: 'Hassan Ali',
  email: 'hassan@student.edu',
  role: 'student',
  department_id: null,
  institute: 'Institute of Technology (IoT)',
  is_active: 1,
  is_blocked: 0,
  deleted_at: null,
};

const adminUser = {
  id: 1,
  name: 'System Admin',
  email: 'admin@instisolve.com',
  role: 'super_admin',
  department_id: null,
  is_active: 1,
  is_blocked: 0,
  deleted_at: null,
};

describe('Complaint Lifecycle & Security (/api/v1/complaints & /api/v1/admin)', () => {
  test('POST /api/v1/complaints creates ticket for authenticated student', async () => {
    User.findById.mockResolvedValue(studentUser);
    Category.findById.mockResolvedValueOnce({ id: 7, name: 'IT & Wi-Fi', default_department_id: 7, is_active: 1 });
    Department.findById.mockResolvedValueOnce({ id: 7, name: 'IT & Network', is_active: 1 });
    Complaint.create.mockResolvedValueOnce({
      id: 21,
      ticketNumber: 'CMP-2026-0021',
      title: 'Wi-Fi broken in Lab 3',
      status: 'Submitted',
      priority: 'High',
      categoryName: 'IT & Wi-Fi',
      departmentId: 7,
    });

    const token = signAccessToken(studentUser);
    const res = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Wi-Fi broken in Lab 3',
        description: 'Cannot connect to campus Wi-Fi since morning in Lab 3.',
        categoryId: 7,
        priority: 'High',
      });

    expect(res.status).toBe(201);
    expect(res.body.complaint.ticketNumber).toBe('CMP-2026-0021');
    expect(res.body.complaint.status).toBe('Submitted');
  });

  test('GET /api/v1/complaints/:id blocks student from reading another student complaint (IDOR guard)', async () => {
    User.findById.mockResolvedValueOnce(studentUser);
    Complaint.findById.mockResolvedValueOnce({
      id: 99,
      rawStudentId: 6,
      studentId: 6,
      title: 'Private Hostel Issue',
      status: 'Pending',
    });

    const token = signAccessToken(studentUser);
    const res = await request(app)
      .get('/api/v1/complaints/99')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('PATCH /api/v1/admin/complaints/:id/status rejects Closed -> Pending without Reopen', async () => {
    User.findById.mockResolvedValueOnce(adminUser);
    Complaint.findById.mockResolvedValueOnce({
      id: 6,
      ticketNumber: 'CMP-2026-0006',
      status: 'Closed',
      rawStudentId: 5,
    });

    const adminToken = signAccessToken(adminUser);
    const res = await request(app)
      .patch('/api/v1/admin/complaints/6/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Pending', remarks: 'Trying illegal jump' });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Invalid status transition/i);
  });

  test('POST /api/v1/complaints/:id/reopen allows student owner to reopen Closed complaint', async () => {
    User.findById.mockResolvedValueOnce(studentUser);
    Complaint.findById.mockResolvedValueOnce({
      id: 6,
      ticketNumber: 'CMP-2026-0006',
      status: 'Closed',
      rawStudentId: 5,
    });
    Complaint.updateStatus.mockResolvedValueOnce({
      id: 6,
      ticketNumber: 'CMP-2026-0006',
      title: 'LMS issue',
      status: 'Reopened',
      departmentId: 7,
    });
    User.findAdminsAndDeptHeads.mockResolvedValueOnce([adminUser]);

    const token = signAccessToken(studentUser);
    const res = await request(app)
      .post('/api/v1/complaints/6/reopen')
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'The issue started occurring again today.' });

    expect(res.status).toBe(200);
    expect(res.body.complaint.status).toBe('Reopened');
  });

  test('POST /api/v1/feedback blocks submitting feedback on another student complaint', async () => {
    User.findById.mockResolvedValueOnce(studentUser);
    Complaint.findById.mockResolvedValueOnce({
      id: 14,
      rawStudentId: 8,
      status: 'Resolved',
    });

    const token = signAccessToken(studentUser);
    const res = await request(app)
      .post('/api/v1/feedback')
      .set('Authorization', `Bearer ${token}`)
      .send({ complaintId: 14, rating: 5, comments: 'Great' });

    expect(res.status).toBe(403);
    expect(Feedback.upsert).not.toHaveBeenCalled();
  });
});
