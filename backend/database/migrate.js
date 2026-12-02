/**
 * Non-Destructive Database Migration Runner (v2.0)
 *
 * Usage:
 *   node database/migrate.js
 *
 * Behavior:
 *   1. Reads DB connection config exclusively from environment variables (.env).
 *   2. Detects colliding legacy tables (`users`, `feedback`, `notification`) and
 *      safely renames them to `legacy_*` without deleting any rows.
 *   3. Applies `database/schema.sql` (`CREATE TABLE IF NOT EXISTS ...`).
 *   4. Migrates any existing legacy rows (`admin`, `student`, `legacy_users`,
 *      `department`, `category`, `complaint`, `legacy_feedback`, `legacy_notification`)
 *      into the new normalized schema inside a transaction.
 *   5. Records applied versions in `schema_migrations` for idempotency.
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();

function validateEnv() {
  const required = ['DB_HOST', 'DB_USER', 'DB_NAME'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required database environment variables: ${missing.join(', ')}`);
  }
}

async function getColumns(conn, tableName) {
  const [rows] = await conn.query(`SHOW COLUMNS FROM \`${tableName}\``);
  return rows.map((r) => r.Field);
}

async function tableExists(conn, tableName) {
  const [rows] = await conn.query('SHOW TABLES LIKE ?', [tableName]);
  return rows.length > 0;
}

async function renameLegacyCollisions(conn) {
  // Legacy `users` had no `role_id` column
  if (await tableExists(conn, 'users')) {
    const cols = await getColumns(conn, 'users');
    if (!cols.includes('role_id') && !(await tableExists(conn, 'legacy_users'))) {
      await conn.query('RENAME TABLE `users` TO `legacy_users`');
      console.log('ℹ️  Renamed legacy `users` -> `legacy_users`');
    }
  }

  // Legacy `feedback` used PascalCase `FeedbackID`
  if (await tableExists(conn, 'feedback')) {
    const cols = await getColumns(conn, 'feedback');
    if (cols.includes('FeedbackID') && !(await tableExists(conn, 'legacy_feedback'))) {
      await conn.query('RENAME TABLE `feedback` TO `legacy_feedback`');
      console.log('ℹ️  Renamed legacy `feedback` -> `legacy_feedback`');
    }
  }

  // Legacy `notification` used `NotificationID`
  if (await tableExists(conn, 'notification')) {
    const cols = await getColumns(conn, 'notification');
    if (cols.includes('NotificationID') && !(await tableExists(conn, 'legacy_notification'))) {
      await conn.query('RENAME TABLE `notification` TO `legacy_notification`');
      console.log('ℹ️  Renamed legacy `notification` -> `legacy_notification`');
    }
  }
}

async function ensureRoles(conn) {
  await conn.query(`
    INSERT IGNORE INTO roles (id, name, description) VALUES
      (1, 'student', 'Registered student able to submit, track, reopen, and rate complaints'),
      (2, 'admin', 'Complaint administrator able to triage, assign, forward, and resolve complaints'),
      (3, 'super_admin', 'System owner with full access to admin accounts, departments, and audit logs'),
      (4, 'department_head', 'Department head handling complaints forwarded to their department')
  `);
}

function makeDeptCode(name, id) {
  const clean = String(name || 'DEPT')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 4);
  return `${clean || 'DEPT'}${id}`;
}

async function migrateLegacyData(conn) {
  const [applied] = await conn.query(
    'SELECT version FROM schema_migrations WHERE version = ?',
    ['002_legacy_data_migration']
  );
  if (applied.length > 0) {
    console.log('✓ Legacy data migration already applied; skipping.');
    return;
  }

  const hasAnyLegacy =
    (await tableExists(conn, 'student')) ||
    (await tableExists(conn, 'admin')) ||
    (await tableExists(conn, 'complaint'));

  if (!hasAnyLegacy) {
    await conn.query(
      'INSERT IGNORE INTO schema_migrations (version, description) VALUES (?, ?)',
      ['002_legacy_data_migration', 'No legacy tables present; marked complete']
    );
    return;
  }

  await conn.beginTransaction();
  try {
    const deptIdMap = new Map();
    const catIdMap = new Map();
    const studentIdMap = new Map();
    const complaintIdMap = new Map();

    // 1. Departments
    if (await tableExists(conn, 'department')) {
      const [depts] = await conn.query('SELECT * FROM `department`');
      for (const d of depts) {
        const [existing] = await conn.query('SELECT id FROM departments WHERE name = ?', [d.DepartmentName]);
        if (existing.length > 0) {
          deptIdMap.set(d.DepartmentID, existing[0].id);
        } else {
          const email = (d.ContactEmail && d.ContactEmail.trim()) || `dept${d.DepartmentID}@instisolve.edu`;
          const [res] = await conn.query(
            `INSERT INTO departments (name, code, office_location, contact_email, is_active)
             VALUES (?, ?, ?, ?, 1)`,
            [d.DepartmentName, makeDeptCode(d.DepartmentName, d.DepartmentID), d.OfficeLocation || null, email]
          );
          deptIdMap.set(d.DepartmentID, res.insertId);
        }
      }
      console.log(`✓ Migrated ${depts.length} department(s).`);
    }

    // 2. Categories
    if (await tableExists(conn, 'category')) {
      const [cats] = await conn.query('SELECT * FROM `category`');
      for (const c of cats) {
        const [existing] = await conn.query('SELECT id FROM categories WHERE name = ?', [c.CategoryName]);
        if (existing.length > 0) {
          catIdMap.set(c.CategoryID, existing[0].id);
        } else {
          const [res] = await conn.query(
            'INSERT INTO categories (name, description, is_active) VALUES (?, ?, 1)',
            [c.CategoryName, c.Description || null]
          );
          catIdMap.set(c.CategoryID, res.insertId);
        }
      }
      console.log(`✓ Migrated ${cats.length} categor(ies).`);
    }

    // 3. Admins
    if (await tableExists(conn, 'admin')) {
      const [admins] = await conn.query('SELECT * FROM `admin`');
      for (const a of admins) {
        const email = String(a.Email || '').toLowerCase().trim();
        if (!email) continue;
        const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length === 0) {
          const roleId = a.Role === 'super_admin' ? 3 : 2;
          const mappedDeptId = a.DepartmentID ? (deptIdMap.get(a.DepartmentID) || null) : null;
          await conn.query(
            `INSERT INTO users (role_id, department_id, name, email, password_hash, email_verified, is_active)
             VALUES (?, ?, ?, ?, ?, 1, 1)`,
            [roleId, mappedDeptId, a.Name, email, a.Password]
          );
        }
      }
      console.log(`✓ Migrated ${admins.length} admin account(s).`);
    }

    // 4. Students
    if (await tableExists(conn, 'student')) {
      const [students] = await conn.query('SELECT * FROM `student`');
      for (const s of students) {
        const email = String(s.Email || '').toLowerCase().trim();
        if (!email) continue;
        const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
          studentIdMap.set(s.StudentID, existing[0].id);
          continue;
        }
        // Legacy RegistrationNo often stored institute name instead of roll number
        const regVal = s.RegistrationNo ? String(s.RegistrationNo).trim() : '';
        const looksLikeRoll = /^[A-Z0-9-]{4,25}$/i.test(regVal) && !regVal.includes(' ');
        const rollNumber = looksLikeRoll ? regVal : null;
        const institute = looksLikeRoll ? null : (regVal || null);

        const [res] = await conn.query(
          `INSERT INTO users (
             role_id, name, roll_number, email, phone, institute, password_hash,
             email_verified, is_active, created_at
           ) VALUES (1, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
          [
            s.Name,
            rollNumber,
            email,
            s.ContactNo || null,
            institute,
            s.Password,
            s.CreatedAt || new Date(),
          ]
        );
        studentIdMap.set(s.StudentID, res.insertId);
      }
      console.log(`✓ Migrated ${students.length} student account(s).`);
    }

    // 5. Legacy `users` fallback
    if (await tableExists(conn, 'legacy_users')) {
      const [legacyUsers] = await conn.query('SELECT * FROM `legacy_users`');
      for (const u of legacyUsers) {
        const email = String(u.email || '').toLowerCase().trim();
        if (!email) continue;
        const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length === 0) {
          const roleId = u.role === 'admin' ? 2 : 1;
          await conn.query(
            `INSERT INTO users (role_id, name, email, phone, institute, password_hash, email_verified, is_active, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?)`,
            [roleId, u.name, email, u.phone || null, u.institute || null, u.password_hash, u.created_at || new Date()]
          );
        }
      }
      console.log(`✓ Checked ${legacyUsers.length} legacy_users row(s).`);
    }

    // 6. Complaints
    if (await tableExists(conn, 'complaint')) {
      const [complaints] = await conn.query('SELECT * FROM `complaint` ORDER BY ComplaintID ASC');
      for (const c of complaints) {
        const newStudentId = studentIdMap.get(c.StudentID);
        const newCategoryId = catIdMap.get(c.CategoryID);
        if (!newStudentId || !newCategoryId) continue;

        const newDeptId = c.DepartmentID ? (deptIdMap.get(c.DepartmentID) || null) : null;
        const year = c.DateSubmitted ? new Date(c.DateSubmitted).getFullYear() : new Date().getFullYear();
        const ticketNumber = `CMP-${year}-${String(c.ComplaintID).padStart(4, '0')}`;

        const [existingTicket] = await conn.query(
          'SELECT id FROM complaints WHERE ticket_number = ?',
          [ticketNumber]
        );
        if (existingTicket.length > 0) {
          complaintIdMap.set(c.ComplaintID, existingTicket[0].id);
          continue;
        }

        const [res] = await conn.query(
          `INSERT INTO complaints (
             ticket_number, student_id, category_id, department_id, title, description,
             priority, status, submitted_at, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, 'Medium', ?, ?, ?)`,
          [
            ticketNumber,
            newStudentId,
            newCategoryId,
            newDeptId,
            c.Title,
            c.Description,
            c.Status || 'Pending',
            c.DateSubmitted || new Date(),
            c.DateSubmitted || new Date(),
          ]
        );
        complaintIdMap.set(c.ComplaintID, res.insertId);

        await conn.query(
          `INSERT INTO complaint_history (complaint_id, actor_id, actor_role, action, to_status, department_id, remarks, created_at)
           VALUES (?, ?, 'student', 'MIGRATED_RECORD', ?, ?, 'Migrated from legacy complaint table.', ?)`,
          [res.insertId, newStudentId, c.Status || 'Pending', newDeptId, c.DateSubmitted || new Date()]
        );
      }
      console.log(`✓ Migrated ${complaints.length} complaint(s).`);
    }

    // 7. Legacy feedback
    if (await tableExists(conn, 'legacy_feedback')) {
      const [fbs] = await conn.query('SELECT * FROM `legacy_feedback`');
      for (const f of fbs) {
        const newCompId = complaintIdMap.get(f.ComplaintID);
        const newStudentId = studentIdMap.get(f.StudentID);
        if (!newCompId || !newStudentId) continue;
        await conn.query(
          `INSERT IGNORE INTO feedback (complaint_id, student_id, rating, comments, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          [newCompId, newStudentId, f.Rating || 5, f.Comments || null, f.FeedbackDate || new Date()]
        );
      }
      console.log(`✓ Migrated ${fbs.length} feedback row(s).`);
    }

    // 8. Legacy notifications
    if (await tableExists(conn, 'legacy_notification')) {
      const [notifs] = await conn.query('SELECT * FROM `legacy_notification`');
      for (const n of notifs) {
        const newCompId = complaintIdMap.get(n.ComplaintID) || null;
        const newUserId = studentIdMap.get(n.RecipientID);
        if (!newUserId) continue;
        await conn.query(
          `INSERT INTO notifications (user_id, complaint_id, type, title, message, is_read, channel, created_at)
           VALUES (?, ?, 'LEGACY_NOTICE', 'Notification', ?, ?, 'in_app', ?)`,
          [newUserId, newCompId, n.Message, n.Status === 'Read' ? 1 : 0, n.DateSent || new Date()]
        );
      }
      console.log(`✓ Migrated ${notifs.length} notification row(s).`);
    }

    await conn.query(
      'INSERT INTO schema_migrations (version, description) VALUES (?, ?)',
      ['002_legacy_data_migration', 'Non-destructive migration of legacy tables into v2 schema']
    );

    await conn.commit();
    console.log('✅ Legacy data migration committed safely.');
  } catch (err) {
    await conn.rollback();
    throw err;
  }
}

async function run() {
  validateEnv();
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    multipleStatements: true,
    timezone: '+00:00',
  });

  try {
    console.log('🔄 Starting database migration...');
    await renameLegacyCollisions(conn);

    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await conn.query(schemaSql);
    console.log('✓ Normalized v2.0 schema ensured.');

    await ensureRoles(conn);

    await conn.query(
      'INSERT IGNORE INTO schema_migrations (version, description) VALUES (?, ?)',
      ['001_initial_v2_schema', 'Normalized InstiSolve v2.0 schema with 15 tables']
    );

    await migrateLegacyData(conn);
    console.log('🎉 All migrations complete!');
  } finally {
    await conn.end();
  }
}

run().catch((err) => {
  console.error('❌ Migration failed:', err.message);
  process.exit(1);
});
