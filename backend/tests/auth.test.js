/**
 * Automated Auth & RBAC API Tests (Jest + Supertest)
 */
process.env.NODE_ENV = 'test';

const request = require('supertest');
const bcrypt = require('bcryptjs');

jest.mock('../config/db', () => ({
  query: jest.fn(),
  getConnection: jest.fn(),
  checkConnection: jest.fn().mockResolvedValue(true),
}));

jest.mock('../models/User');
jest.mock('../models/Token');
jest.mock('../models/AuditLog', () => ({ record: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../services/emailService', () => ({
  isSmtpConfigured: jest.fn().mockReturnValue(false),
  sendEmail: jest.fn().mockResolvedValue({ sent: false }),
  sendVerificationOtpEmail: jest.fn().mockResolvedValue({ sent: false }),
  sendPasswordResetOtpEmail: jest.fn().mockResolvedValue({ sent: false }),
}));

const app = require('../app');
const User = require('../models/User');
const Token = require('../models/Token');
const { signAccessToken, signRefreshToken } = require('../utils/jwt');

describe('Health & Auth API (/api/v1/auth)', () => {
  test('GET /api/v1/health returns 200 when DB is connected', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
  });

  test('POST /api/v1/auth/register validates mismatched confirmPassword', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Ali Raza',
      rollNumber: '2025-CS-101',
      email: 'ali.raza@student.edu',
      phone: '03001112233',
      institute: 'Institute of Technology (IoT)',
      password: 'Password123',
      confirmPassword: 'Password999',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/do not match/i);
  });

  test('POST /api/v1/auth/register creates student and returns access & refresh tokens', async () => {
    User.findByEmail.mockResolvedValueOnce(null);
    User.findByRollNumber.mockResolvedValueOnce(null);
    User.create.mockResolvedValueOnce({
      id: 10,
      name: 'Ali Raza',
      roll_number: '2025-CS-101',
      email: 'ali.raza@student.edu',
      phone: '03001112233',
      institute: 'Institute of Technology (IoT)',
      role: 'student',
      department_id: null,
      email_verified: 0,
      is_active: 1,
      is_blocked: 0,
    });
    Token.createOtp.mockResolvedValueOnce(1);
    Token.saveRefreshToken.mockResolvedValueOnce(undefined);

    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Ali Raza',
      rollNumber: '2025-CS-101',
      email: 'ali.raza@student.edu',
      phone: '03001112233',
      institute: 'Institute of Technology (IoT)',
      program: 'BS Computer Science',
      semester: '4th',
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.user.role).toBe('student');
  });

  test('POST /api/v1/auth/login rejects admin user on student login portal', async () => {
    const hash = await bcrypt.hash('Admin@123', 10);
    User.findByEmail.mockResolvedValueOnce({
      id: 1,
      email: 'admin@instisolve.com',
      password_hash: hash,
      role: 'super_admin',
      is_active: 1,
      is_blocked: 0,
      failed_login_attempts: 0,
      locked_until: null,
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@instisolve.com',
      password: 'Admin@123',
    });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/v1/auth/refresh rotates refresh token cleanly', async () => {
    const studentUser = {
      id: 5,
      email: 'hassan@student.edu',
      role: 'student',
      department_id: null,
      is_active: 1,
      is_blocked: 0,
    };
    const oldRefresh = signRefreshToken(studentUser);

    Token.findValidRefreshToken.mockResolvedValueOnce({ id: 1, user_id: 5 });
    User.findById.mockResolvedValueOnce(studentUser);
    Token.revokeRefreshToken.mockResolvedValueOnce(undefined);
    Token.saveRefreshToken.mockResolvedValueOnce(undefined);

    const res = await request(app).post('/api/v1/auth/refresh').send({
      refreshToken: oldRefresh,
    });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(Token.revokeRefreshToken).toHaveBeenCalledTimes(1);
  });

  test('RBAC: student token is forbidden (403) on /api/v1/admin/complaints', async () => {
    const studentUser = {
      id: 5,
      name: 'Hassan',
      email: 'hassan@student.edu',
      role: 'student',
      department_id: null,
      is_active: 1,
      is_blocked: 0,
      deleted_at: null,
    };
    User.findById.mockResolvedValueOnce(studentUser);
    const token = signAccessToken(studentUser);

    const res = await request(app)
      .get('/api/v1/admin/complaints')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });
});
