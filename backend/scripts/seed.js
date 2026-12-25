/**
 * Idempotent Demo Seed Script (`npm run seed`)
 *
 * Accounts:
 *   Admin   : Umar Ali | username: umar | password: umar1122
 *   Student : Ali      | username: ali  | password: ali1122
 *   Student : Sara     | username: sara | password: sara1122
 *
 * Departments & matching Categories:
 *   Academics, Examination, Accounts, Hostel, Library, IT
 *
 * Complaints:
 *   Ali  -> 4 (Pending, In Progress, Forwarded, Resolved)
 *   Sara -> 2 (Pending, Rejected with reason)
 *   Result: ali sees 4, sara sees 2, umar sees 6.
 */
const bcrypt = require('bcryptjs');
const db = require('../config/db');

const DEPARTMENTS = [
  { name: 'Academics', code: 'ACAD', email: 'academics@campus.edu', location: 'Block A', head: 'Dr. Tariq Mahmood' },
  { name: 'Examination', code: 'EXAM', email: 'exam@campus.edu', location: 'Block B', head: 'Prof. Nadia Qureshi' },
  { name: 'Accounts', code: 'ACCT', email: 'accounts@campus.edu', location: 'Finance Wing', head: 'Mr. Kamran Siddiqui' },
  { name: 'Hostel', code: 'HOST', email: 'hostel@campus.edu', location: 'Hostel Complex', head: 'Mr. Zubair Ahmed' },
  { name: 'Library', code: 'LIBR', email: 'library@campus.edu', location: 'Central Library', head: 'Ms. Saima Farooq' },
  { name: 'IT', code: 'IT', email: 'it@campus.edu', location: 'CS Block', head: 'Engr. Hamza Khalid' },
];

async function upsertUser({ roleName, name, username, password, rollNumber = null, email = null }) {
  const [[role]] = await db.query('SELECT id FROM roles WHERE name = ? LIMIT 1', [roleName]);
  const passwordHash = await bcrypt.hash(password, 10);

  const [existing] = await db.query('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
  if (existing.length > 0) {
    await db.query(
      'UPDATE users SET role_id = ?, name = ?, roll_number = ?, password_hash = ?, is_active = 1, is_blocked = 0, failed_login_attempts = 0, locked_until = NULL, deleted_at = NULL WHERE id = ?',
      [role.id, name, rollNumber, passwordHash, existing[0].id]
    );
    return existing[0].id;
  }

  const [res] = await db.query(
    `INSERT INTO users (role_id, name, username, roll_number, email, password_hash, email_verified, is_active, is_blocked)
     VALUES (?, ?, ?, ?, ?, ?, 1, 1, 0)`,
    [role.id, name, username, rollNumber, email, passwordHash]
  );
  return res.insertId;
}

async function seed() {
  console.log('Seeding InstiSolve demo data...');

  // 1. Ensure roles
  await db.query(`
    INSERT IGNORE INTO roles (name, description) VALUES
      ('student', 'Student role'),
      ('admin', 'Administrator role'),
      ('super_admin', 'Super administrator role'),
      ('department_head', 'Department head role')
  `);

  // 2. Ensure departments & matching categories
  const deptIds = {};
  const catIds = {};
  for (const d of DEPARTMENTS) {
    const [existingDept] = await db.query('SELECT id FROM departments WHERE code = ? OR name = ? LIMIT 1', [d.code, d.name]);
    if (existingDept.length > 0) {
      deptIds[d.name] = existingDept[0].id;
    } else {
      const [res] = await db.query(
        'INSERT INTO departments (name, code, office_location, contact_email, head_name, is_active) VALUES (?, ?, ?, ?, ?, 1)',
        [d.name, d.code, d.location, d.email, d.head]
      );
      deptIds[d.name] = res.insertId;
    }

    const [existingCat] = await db.query('SELECT id FROM categories WHERE name = ? LIMIT 1', [d.name]);
    if (existingCat.length > 0) {
      catIds[d.name] = existingCat[0].id;
    } else {
      const [res] = await db.query(
        'INSERT INTO categories (name, description, default_department_id, is_active) VALUES (?, ?, ?, 1)',
        [d.name, `${d.name} complaints`, deptIds[d.name]]
      );
      catIds[d.name] = res.insertId;
    }
  }

  // 3. Upsert demo users
  const umarId = await upsertUser({ roleName: 'admin', name: 'Umar Ali', username: 'umar', password: 'umar1122', email: 'umar@campus.edu' });
  const aliId = await upsertUser({ roleName: 'student', name: 'Ali', username: 'ali', password: 'ali1122', rollNumber: 'DEMO-SE-001', email: 'ali@campus.edu' });
  const saraId = await upsertUser({ roleName: 'student', name: 'Sara', username: 'sara', password: 'sara1122', rollNumber: 'DEMO-CS-002', email: 'sara@campus.edu' });

  // Soft-delete non-seed demo tickets so umar sees exactly 6 active demo complaints (no rows dropped!)
  await db.query(
    "UPDATE complaints SET deleted_at = NOW() WHERE deleted_at IS NULL AND ticket_number NOT LIKE 'CMP-2026-000%'"
  );
  await db.query(
    "UPDATE complaints SET deleted_at = NOW() WHERE deleted_at IS NULL AND student_id NOT IN (?, ?)",
    [aliId, saraId]
  );

  // 4. Define the 6 demo complaints
  const tickets = [
    {
      ticket: 'CMP-2026-0001',
      studentId: aliId,
      dept: 'IT',
      title: 'Wi-Fi keeps disconnecting in CS Lab 2',
      description: 'Lab computers and laptops lose Wi-Fi every 10 minutes during practical sessions.',
      priority: 'High',
      status: 'Pending',
      history: [{ actorId: aliId, role: 'student', action: 'CREATED', from: null, to: 'Pending', remarks: 'Complaint submitted by Ali.' }],
      responses: [{ userId: umarId, role: 'admin', message: 'Received. IT technician will inspect CS Lab 2 shortly.' }],
    },
    {
      ticket: 'CMP-2026-0002',
      studentId: aliId,
      dept: 'Hostel',
      title: 'Water cooler not working in Hostel Block B',
      description: 'The drinking water cooler on the 2nd floor has stopped cooling since Tuesday.',
      priority: 'Medium',
      status: 'In Progress',
      history: [
        { actorId: aliId, role: 'student', action: 'CREATED', from: null, to: 'Pending', remarks: 'Complaint submitted by Ali.' },
        { actorId: umarId, role: 'admin', action: 'STATUS_CHANGED', from: 'Pending', to: 'In Progress', remarks: 'Maintenance team assigned.' },
      ],
      responses: [
        { userId: umarId, role: 'admin', message: 'Plumbing & cooling team has been notified.' },
        { userId: umarId, role: 'admin', message: 'Spare thermostat ordered and expected tomorrow.' },
      ],
    },
    {
      ticket: 'CMP-2026-0003',
      studentId: aliId,
      dept: 'Examination',
      title: 'Midterm marks mismatch on LMS portal',
      description: 'Marked paper shows 22/30 while LMS displays 12/30 for Database Systems.',
      priority: 'Urgent',
      status: 'Forwarded',
      history: [
        { actorId: aliId, role: 'student', action: 'CREATED', from: null, to: 'Pending', remarks: 'Complaint submitted by Ali.' },
        { actorId: umarId, role: 'admin', action: 'FORWARDED_TO_DEPARTMENT', from: 'Pending', to: 'Forwarded', remarks: 'Forwarded to Examination office for script verification.' },
      ],
      responses: [{ userId: umarId, role: 'admin', message: 'Forwarded to Examination controller for urgent re-check.' }],
    },
    {
      ticket: 'CMP-2026-0004',
      studentId: aliId,
      dept: 'Library',
      title: 'Software Engineering reference books out of stock',
      description: 'Only 1 copy of Sommerville 10th edition is available for the whole section.',
      priority: 'Low',
      status: 'Resolved',
      resolutionSummary: 'Added 5 new copies to the central library reserve shelf.',
      history: [
        { actorId: aliId, role: 'student', action: 'CREATED', from: null, to: 'Pending', remarks: 'Complaint submitted by Ali.' },
        { actorId: umarId, role: 'admin', action: 'STATUS_CHANGED', from: 'Pending', to: 'In Progress', remarks: 'Checking inventory with librarian.' },
        { actorId: umarId, role: 'admin', action: 'STATUS_CHANGED', from: 'In Progress', to: 'Resolved', remarks: 'Added 5 new copies to the central library reserve shelf.' },
      ],
      responses: [{ userId: umarId, role: 'admin', message: 'Five extra copies are now available at the reserve desk.' }],
    },
    {
      ticket: 'CMP-2026-0005',
      studentId: saraId,
      dept: 'Academics',
      title: 'Timetable clash between SE-301 and CS-304',
      description: 'Both courses are scheduled on Monday 10:00 AM for Section B.',
      priority: 'High',
      status: 'Pending',
      history: [{ actorId: saraId, role: 'student', action: 'CREATED', from: null, to: 'Pending', remarks: 'Complaint submitted by Sara.' }],
      responses: [{ userId: umarId, role: 'admin', message: 'Under review with the Academics coordinator.' }],
    },
    {
      ticket: 'CMP-2026-0006',
      studentId: saraId,
      dept: 'Accounts',
      title: 'Request for external travel stipend',
      description: 'Requesting reimbursement for private off-campus conference travel.',
      priority: 'Low',
      status: 'Rejected',
      rejectionReason: 'Private external travel expenses are not covered under university fee policy.',
      history: [
        { actorId: saraId, role: 'student', action: 'CREATED', from: null, to: 'Pending', remarks: 'Complaint submitted by Sara.' },
        { actorId: umarId, role: 'admin', action: 'STATUS_CHANGED', from: 'Pending', to: 'Rejected', remarks: 'Private external travel expenses are not covered under university fee policy.' },
      ],
      responses: [{ userId: umarId, role: 'admin', message: 'Rejected: external travel is outside Accounts policy.' }],
    },
  ];

  for (const t of tickets) {
    const [existing] = await db.query('SELECT id FROM complaints WHERE ticket_number = ? LIMIT 1', [t.ticket]);
    let compId;
    if (existing.length > 0) {
      compId = existing[0].id;
      await db.query(
        `UPDATE complaints
         SET student_id = ?, category_id = ?, department_id = ?, assigned_to = ?,
             title = ?, description = ?, priority = ?, status = ?,
             resolution_summary = ?, rejection_reason = ?,
             resolved_at = ?, closed_at = ?, deleted_at = NULL
         WHERE id = ?`,
        [
          t.studentId,
          catIds[t.dept],
          deptIds[t.dept],
          umarId,
          t.title,
          t.description,
          t.priority,
          t.status,
          t.resolutionSummary || null,
          t.rejectionReason || null,
          t.status === 'Resolved' ? new Date() : null,
          t.status === 'Rejected' ? new Date() : null,
          compId,
        ]
      );
      await db.query('DELETE FROM complaint_history WHERE complaint_id = ?', [compId]);
      await db.query('DELETE FROM complaint_responses WHERE complaint_id = ?', [compId]);
    } else {
      const [res] = await db.query(
        `INSERT INTO complaints (
           ticket_number, student_id, category_id, department_id, assigned_to,
           title, description, priority, status, resolution_summary, rejection_reason,
           resolved_at, closed_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          t.ticket,
          t.studentId,
          catIds[t.dept],
          deptIds[t.dept],
          umarId,
          t.title,
          t.description,
          t.priority,
          t.status,
          t.resolutionSummary || null,
          t.rejectionReason || null,
          t.status === 'Resolved' ? new Date() : null,
          t.status === 'Rejected' ? new Date() : null,
        ]
      );
      compId = res.insertId;
    }

    for (const h of t.history) {
      await db.query(
        `INSERT INTO complaint_history (complaint_id, actor_id, actor_role, action, from_status, to_status, department_id, remarks)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [compId, h.actorId, h.role, h.action, h.from, h.to, deptIds[t.dept], h.remarks]
      );
    }

    for (const r of t.responses) {
      await db.query(
        `INSERT INTO complaint_responses (complaint_id, user_id, responder_role, message, is_internal)
         VALUES (?, ?, ?, ?, 0)`,
        [compId, r.userId, r.role, r.message]
      );
    }
  }

  // Sync ticket sequence to at least 6 for current year
  await db.query(
    'INSERT INTO ticket_sequences (year, last_seq) VALUES (?, 6) ON DUPLICATE KEY UPDATE last_seq = GREATEST(last_seq, 6)',
    [new Date().getUTCFullYear()]
  );

  const [[{ aliCnt }]] = await db.query('SELECT COUNT(*) AS aliCnt FROM complaints WHERE student_id = ? AND deleted_at IS NULL', [aliId]);
  const [[{ saraCnt }]] = await db.query('SELECT COUNT(*) AS saraCnt FROM complaints WHERE student_id = ? AND deleted_at IS NULL', [saraId]);
  const [[{ totalCnt }]] = await db.query('SELECT COUNT(*) AS totalCnt FROM complaints WHERE deleted_at IS NULL');

  console.log(`Seed complete! Ali: ${aliCnt}, Sara: ${saraCnt}, Admin (Umar) total: ${totalCnt}`);
  console.log('Credentials: umar/umar1122 (admin) | ali/ali1122 (student) | sara/sara1122 (student)');
}

seed()
  .then(async () => { await db.end(); process.exit(0); })
  .catch(async (err) => {
    console.error('Seed failed:', err.message);
    await db.end();
    process.exit(1);
  });
