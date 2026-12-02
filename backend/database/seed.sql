-- ============================================================================
-- InstiSolve - Student Complaint Management System
-- Demo & Initial Seed Data (v2.0)
-- Compatible with MySQL Workbench import & GoDaddy/Aiven MySQL
--
-- Demo Credentials:
--   Super Admin : admin@instisolve.com        / Admin@123
--   Admin       : coordinator@instisolve.com  / Admin@123
--   Dept Head   : hod.academics@instisolve.com / Admin@123
--   Dept Head   : hod.it@instisolve.com       / Admin@123
--   Student 1   : hassan@student.edu          / Student@123
--   Student 2   : ayesha@student.edu          / Student@123
--   Student 3   : bilal@student.edu           / Student@123
--   Student 4   : zara@student.edu            / Student@123
--   Student 5   : usman@student.edu           / Student@123
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. ROLES
-- ----------------------------------------------------------------------------
INSERT INTO `roles` (`id`, `name`, `description`) VALUES
  (1, 'student', 'Registered student able to submit, track, reopen, and rate complaints'),
  (2, 'admin', 'Complaint administrator able to triage, assign, forward, and resolve complaints'),
  (3, 'super_admin', 'System owner with full access to admin accounts, departments, and audit logs'),
  (4, 'department_head', 'Department head handling complaints forwarded to their department')
ON DUPLICATE KEY UPDATE `description` = VALUES(`description`);

-- ----------------------------------------------------------------------------
-- 2. DEPARTMENTS
-- ----------------------------------------------------------------------------
INSERT INTO `departments` (`id`, `name`, `code`, `office_location`, `contact_email`, `head_name`, `is_active`) VALUES
  (1, 'Academic Affairs', 'ACAD', 'Block A, Room 101', 'academics@instisolve.edu', 'Dr. Tariq Mahmood', 1),
  (2, 'Examination', 'EXAM', 'Admin Wing, Room 204', 'exam@instisolve.edu', 'Prof. Nadia Qureshi', 1),
  (3, 'Accounts & Fee', 'ACCT', 'Finance Block, Ground Floor', 'accounts@instisolve.edu', 'Mr. Kamran Siddiqui', 1),
  (4, 'Hostel Management', 'HOST', 'Hostel Complex, Office 1', 'hostel@instisolve.edu', 'Mr. Zubair Ahmed', 1),
  (5, 'Library', 'LIBR', 'Central Library, 1st Floor', 'library@instisolve.edu', 'Ms. Saima Farooq', 1),
  (6, 'Transport', 'TRNS', 'Transport Yard, Gate 2', 'transport@instisolve.edu', 'Mr. Bilal Raza', 1),
  (7, 'IT & Network', 'IT', 'CS Block, Server Room 12', 'it@instisolve.edu', 'Engr. Hamza Khalid', 1),
  (8, 'Facilities & Maintenance', 'FACL', 'Maintenance Yard, Block D', 'facilities@instisolve.edu', 'Mr. Rashid Ali', 1),
  (9, 'Administration', 'ADMN', 'Main Secretariat, Room 100', 'admin@instisolve.edu', 'Dr. Farah Jabeen', 1)
ON DUPLICATE KEY UPDATE
  `office_location` = VALUES(`office_location`),
  `contact_email` = VALUES(`contact_email`),
  `head_name` = VALUES(`head_name`);

-- ----------------------------------------------------------------------------
-- 3. USERS (1 Super Admin, 1 Admin, 2 Dept Heads, 5 Demo Students)
-- ----------------------------------------------------------------------------
INSERT INTO `users` (
  `id`, `role_id`, `department_id`, `name`, `roll_number`, `email`, `phone`,
  `institute`, `program`, `semester`, `password_hash`,
  `email_verified`, `email_verified_at`, `is_active`, `is_blocked`
) VALUES
  (1, 3, NULL, 'System Super Admin', NULL, 'admin@instisolve.com', '03000000001',
   'All Institutes', NULL, NULL, '$2b$10$Ay7vyL3ba1Bi0/LpKpPsL.JTrKdlPpafWMdPpi0AIAJMHGNzIn0nC',
   1, '2026-10-01 09:00:00', 1, 0),
  (2, 2, NULL, 'Campus Coordinator', NULL, 'coordinator@instisolve.com', '03000000002',
   'All Institutes', NULL, NULL, '$2b$10$Ay7vyL3ba1Bi0/LpKpPsL.JTrKdlPpafWMdPpi0AIAJMHGNzIn0nC',
   1, '2026-10-01 09:00:00', 1, 0),
  (3, 4, 1, 'Dr. Tariq Mahmood', NULL, 'hod.academics@instisolve.com', '03000000003',
   'Institute of Technology (IoT)', NULL, NULL, '$2b$10$Ay7vyL3ba1Bi0/LpKpPsL.JTrKdlPpafWMdPpi0AIAJMHGNzIn0nC',
   1, '2026-10-01 09:00:00', 1, 0),
  (4, 4, 7, 'Engr. Hamza Khalid', NULL, 'hod.it@instisolve.com', '03000000004',
   'Institute of Technology (IoT)', NULL, NULL, '$2b$10$Ay7vyL3ba1Bi0/LpKpPsL.JTrKdlPpafWMdPpi0AIAJMHGNzIn0nC',
   1, '2026-10-01 09:00:00', 1, 0),
  (5, 1, NULL, 'Hassan Ali', '2024-SE-001', 'hassan@student.edu', '03001234567',
   'Institute of Technology (IoT)', 'BS Software Engineering', '5th Semester', '$2b$10$c.NYuiESBvPqishGO3wxUOHNmzONnPSeB6vmMLcoy33niUJCYDwJe',
   1, '2026-10-02 10:00:00', 1, 0),
  (6, 1, NULL, 'Ayesha Khan', '2024-CS-014', 'ayesha@student.edu', '03012345678',
   'Institute of Technology (IoT)', 'BS Computer Science', '4th Semester', '$2b$10$c.NYuiESBvPqishGO3wxUOHNmzONnPSeB6vmMLcoy33niUJCYDwJe',
   1, '2026-10-02 10:15:00', 1, 0),
  (7, 1, NULL, 'Bilal Ahmed', '2023-BBA-022', 'bilal@student.edu', '03023456789',
   'Business School (IBS)', 'BBA', '6th Semester', '$2b$10$c.NYuiESBvPqishGO3wxUOHNmzONnPSeB6vmMLcoy33niUJCYDwJe',
   1, '2026-10-02 10:30:00', 1, 0),
  (8, 1, NULL, 'Zara Tariq', '2024-IT-031', 'zara@student.edu', '03034567890',
   'Institute of Technology (IoT)', 'BS Information Technology', '3rd Semester', '$2b$10$c.NYuiESBvPqishGO3wxUOHNmzONnPSeB6vmMLcoy33niUJCYDwJe',
   1, '2026-10-02 10:45:00', 1, 0),
  (9, 1, NULL, 'Usman Farooq', '2025-EE-009', 'usman@student.edu', '03045678901',
   'Science Academy (ISA)', 'BS Electrical Engineering', '2nd Semester', '$2b$10$c.NYuiESBvPqishGO3wxUOHNmzONnPSeB6vmMLcoy33niUJCYDwJe',
   1, '2026-10-02 11:00:00', 1, 0)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

UPDATE `departments` SET `head_user_id` = 3 WHERE `id` = 1;
UPDATE `departments` SET `head_user_id` = 4 WHERE `id` = 7;

-- ----------------------------------------------------------------------------
-- 4. CATEGORIES
-- ----------------------------------------------------------------------------
INSERT INTO `categories` (`id`, `name`, `description`, `default_department_id`, `is_active`) VALUES
  (1, 'Academics', 'Course registration, timetable clashes, faculty & lecture concerns', 1, 1),
  (2, 'Examination', 'Exam schedule, grade review, admit card, and transcript issues', 2, 1),
  (3, 'Accounts & Fee', 'Fee vouchers, scholarship adjustments, and refund delays', 3, 1),
  (4, 'Hostel', 'Hostel rooms, mess quality, water, and electricity issues', 4, 1),
  (5, 'Library', 'Book availability, reading room seating, and digital library access', 5, 1),
  (6, 'Transport', 'University shuttle routes, bus timing, and pass renewals', 6, 1),
  (7, 'IT & Wi-Fi', 'Campus Wi-Fi, LMS portal, lab PCs, and student email login', 7, 1),
  (8, 'Facilities', 'Classrooms, AC, fans, drinking water, washrooms, and parking', 8, 1),
  (9, 'Administration', 'ID cards, NOC letters, security, and general office procedures', 9, 1)
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`),
  `default_department_id` = VALUES(`default_department_id`);

-- ----------------------------------------------------------------------------
-- 5. COMPLAINTS (20 demo complaints across varied statuses & priorities)
-- ----------------------------------------------------------------------------
INSERT INTO `complaints` (
  `id`, `ticket_number`, `student_id`, `category_id`, `department_id`, `assigned_to`,
  `title`, `description`, `institute`, `priority`, `status`, `is_anonymous`,
  `deadline_at`, `resolution_summary`, `rejection_reason`, `closed_reason`,
  `submitted_at`, `resolved_at`, `closed_at`
) VALUES
  (1, 'CMP-2026-0001', 5, 8, 8, 2,
   'Classroom AC broken in Room 301',
   'The split AC unit in Room 301 has not been cooling for 3 days during afternoon lectures. Please send technicians urgently.',
   'Institute of Technology (IoT)', 'High', 'Resolved', 0,
   '2026-11-05 17:00:00', 'Compressor capacitor replaced and cooling verified at 21C.', NULL, NULL,
   '2026-11-01 09:15:00', '2026-11-03 14:30:00', NULL),

  (2, 'CMP-2026-0002', 6, 7, 7, 4,
   'Campus Wi-Fi dropping in CS Lab 2',
   'Wi-Fi disconnects every 10 minutes during practical lab sessions in CS Lab 2, interrupting git pushes and online quizzes.',
   'Institute of Technology (IoT)', 'Urgent', 'Forwarded to Department', 0,
   '2026-12-05 17:00:00', NULL, NULL, NULL,
   '2026-11-18 10:20:00', NULL, NULL),

  (3, 'CMP-2026-0003', 7, 3, 3, 2,
   'Duplicate semester fee voucher generated',
   'My portal shows two active challans for Fall 2026 tuition fee after a partial scholarship update.',
   'Business School (IBS)', 'High', 'In Progress', 0,
   '2026-12-06 17:00:00', NULL, NULL, NULL,
   '2026-11-20 11:00:00', NULL, NULL),

  (4, 'CMP-2026-0004', 8, 4, 4, 2,
   'Hot water geyser not working in Hostel Wing B',
   'The central geyser on the 2nd floor of Girls Hostel Wing B has stopped working since Monday morning.',
   'Institute of Technology (IoT)', 'High', 'Pending', 0,
   NULL, NULL, NULL, NULL,
   '2026-11-25 08:40:00', NULL, NULL),

  (5, 'CMP-2026-0005', 9, 6, 6, 2,
   'Route 4 bus arrives 25 minutes late daily',
   'Morning shuttle on Route 4 reaches Main Chowk at 8:25 AM instead of 8:00 AM, causing students to miss first-period labs.',
   'Science Academy (ISA)', 'Medium', 'In Progress', 0,
   '2026-12-08 17:00:00', NULL, NULL, NULL,
   '2026-11-22 08:50:00', NULL, NULL),

  (6, 'CMP-2026-0006', 5, 2, 2, 1,
   'Midterm marks discrepancy in Database Systems',
   'My marked answer script shows 24/30, whereas the LMS gradebook lists 14/30 for CS-304.',
   'Institute of Technology (IoT)', 'Urgent', 'Closed', 0,
   '2026-11-15 17:00:00', 'Verified physical script and corrected LMS gradebook to 24/30.', NULL, 'Student confirmed corrected marks on portal.',
   '2026-11-08 13:10:00', '2026-11-10 16:00:00', '2026-11-12 09:00:00'),

  (7, 'CMP-2026-0007', 6, 5, 5, 2,
   'Shortage of Software Engineering reference books',
   'Only 2 copies of Sommerville Software Engineering 10th Ed are available for 140 students in the reserve section.',
   'Institute of Technology (IoT)', 'Low', 'Submitted', 0,
   NULL, NULL, NULL, NULL,
   '2026-12-01 14:25:00', NULL, NULL),

  (8, 'CMP-2026-0008', 7, 1, 1, 3,
   'Timetable clash between Marketing and Accounting',
   'BUS-302 and ACC-305 are scheduled in the exact same slot (Tue/Thu 11:00 AM) for Section B.',
   'Business School (IBS)', 'High', 'Forwarded to Department', 0,
   '2026-12-04 17:00:00', NULL, NULL, NULL,
   '2026-11-26 09:30:00', NULL, NULL),

  (9, 'CMP-2026-0009', 8, 8, 8, 2,
   'Drinking water cooler filter needs replacement',
   'Water cooler near Gate 6 dispenses cloudy water with an odd taste; filter indicator light is red.',
   'Institute of Technology (IoT)', 'Urgent', 'Resolved', 0,
   '2026-11-19 17:00:00', 'RO cartridge and UV lamp replaced; TDS tested at 95 ppm.', NULL, NULL,
   '2026-11-14 10:05:00', '2026-11-16 12:15:00', NULL),

  (10, 'CMP-2026-0010', 9, 9, 9, 2,
   'Delay in replacement student ID card issuance',
   'Applied and paid replacement fee 3 weeks ago at Window 2, still no SMS/email to collect card.',
   'Science Academy (ISA)', 'Medium', 'Pending', 0,
   NULL, NULL, NULL, NULL,
   '2026-11-28 11:45:00', NULL, NULL),

  (11, 'CMP-2026-0011', 5, 7, 7, 4,
   'LMS password reset emails not arriving',
   'Forgot-password emails on the university LMS take over 2 hours or bounce on @student.edu addresses.',
   'Institute of Technology (IoT)', 'High', 'Reopened', 0,
   '2026-12-07 17:00:00', 'Updated SMTP relay SPF record.', NULL, NULL,
   '2026-11-10 15:00:00', '2026-11-13 11:00:00', NULL),

  (12, 'CMP-2026-0012', 6, 8, 8, NULL,
   'Insufficient ceiling fans in Lecture Hall 10',
   'Lecture Hall 10 seats 90 students but only 2 out of 6 ceiling fans are operational.',
   'Institute of Technology (IoT)', 'Medium', 'Pending', 1,
   NULL, NULL, NULL, NULL,
   '2026-11-29 13:15:00', NULL, NULL),

  (13, 'CMP-2026-0013', 7, 3, 3, 2,
   'Request for off-campus summer internship stipend',
   'Requesting university funds to pay personal travel expenses for a private external internship.',
   'Business School (IBS)', 'Low', 'Rejected', 0,
   NULL, NULL, 'External private internship travel stipends are outside university fee/financial aid policy.', NULL,
   '2026-11-05 16:40:00', NULL, '2026-11-07 10:00:00'),

  (14, 'CMP-2026-0014', 8, 5, 5, 2,
   'IEEE Xplore remote VPN access failing',
   'Off-campus proxy authentication returns 403 Forbidden for Fall 2026 enrolled IT students.',
   'Institute of Technology (IoT)', 'Medium', 'Resolved', 0,
   '2026-11-24 17:00:00', 'Synced Fall 2026 batch credentials with EZproxy server.', NULL, NULL,
   '2026-11-19 12:30:00', '2026-11-21 15:45:00', NULL),

  (15, 'CMP-2026-0015', 9, 4, 4, 2,
   'Pest control needed in Hostel Block C',
   'Mosquito and ant infestation reported on the ground floor rooms of Hostel Block C.',
   'Science Academy (ISA)', 'High', 'Closed', 0,
   '2026-11-18 17:00:00', 'Fumigation completed across Block C ground & first floors.', NULL, 'Verified clean during warden inspection.',
   '2026-11-12 09:00:00', '2026-11-15 17:30:00', '2026-11-17 10:00:00'),

  (16, 'CMP-2026-0016', 5, 6, 6, 2,
   'Damaged seatbelts on Route 2 coaster',
   'Front three rows of Route 2 university coaster have broken seatbelts.',
   'Institute of Technology (IoT)', 'High', 'Pending', 0,
   NULL, NULL, NULL, NULL,
   '2026-11-30 08:10:00', NULL, NULL),

  (17, 'CMP-2026-0017', 6, 1, 1, 3,
   'Lab manual not uploaded for Operating Systems',
   'Week 6 and Week 7 OS lab manuals are missing from the department portal.',
   'Institute of Technology (IoT)', 'Low', 'Closed', 0,
   '2026-11-21 17:00:00', 'Instructor uploaded Weeks 6-8 lab manuals to LMS.', NULL, 'Confirmed available by class representative.',
   '2026-11-16 11:20:00', '2026-11-18 10:00:00', '2026-11-19 14:00:00'),

  (18, 'CMP-2026-0018', 7, 9, NULL, NULL,
   'Parking area floodlights out near Business Block',
   'Two LED floodlights near the evening student parking lot have been off all week, creating safety concerns after 6 PM.',
   'Business School (IBS)', 'Urgent', 'Submitted', 1,
   NULL, NULL, NULL, NULL,
   '2026-12-02 18:05:00', NULL, NULL),

  (19, 'CMP-2026-0019', 8, 2, 2, 2,
   'Admit card photo mismatch',
   'My printed final exam admit card displays another student photo despite correct roll number.',
   'Institute of Technology (IoT)', 'Urgent', 'In Progress', 0,
   '2026-12-04 12:00:00', NULL, NULL, NULL,
   '2026-12-01 09:50:00', NULL, NULL),

  (20, 'CMP-2026-0020', 9, 7, 7, 4,
   'Projector HDMI port loose in Lab 4',
   'Multimedia projector in EE Lab 4 flickers unless the HDMI cable is held manually.',
   'Science Academy (ISA)', 'Medium', 'Submitted', 0,
   NULL, NULL, NULL, NULL,
   '2026-12-02 10:30:00', NULL, NULL)
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

-- ----------------------------------------------------------------------------
-- 6. COMPLAINT HISTORY (Sample audit trail records)
-- ----------------------------------------------------------------------------
INSERT INTO `complaint_history` (`id`, `complaint_id`, `actor_id`, `actor_role`, `action`, `from_status`, `to_status`, `department_id`, `remarks`, `created_at`) VALUES
  (1, 1, 5, 'student', 'CREATED', NULL, 'Pending', 8, 'Complaint submitted by student.', '2026-11-01 09:15:00'),
  (2, 1, 2, 'admin', 'STATUS_CHANGED', 'Pending', 'In Progress', 8, 'Technician team dispatched to Room 301.', '2026-11-01 13:00:00'),
  (3, 1, 2, 'admin', 'STATUS_CHANGED', 'In Progress', 'Resolved', 8, 'Compressor capacitor replaced and cooling verified at 21C.', '2026-11-03 14:30:00'),
  (4, 2, 6, 'student', 'CREATED', NULL, 'Pending', 7, 'Complaint submitted by student.', '2026-11-18 10:20:00'),
  (5, 2, 2, 'admin', 'FORWARDED_TO_DEPARTMENT', 'Pending', 'Forwarded to Department', 7, 'Forwarded to IT & Network for AP diagnostics.', '2026-11-18 12:10:00'),
  (6, 6, 5, 'student', 'CREATED', NULL, 'Pending', 2, 'Complaint submitted by student.', '2026-11-08 13:10:00'),
  (7, 6, 1, 'super_admin', 'STATUS_CHANGED', 'Pending', 'Resolved', 2, 'Verified physical script and corrected LMS gradebook to 24/30.', '2026-11-10 16:00:00'),
  (8, 6, 1, 'super_admin', 'STATUS_CHANGED', 'Resolved', 'Closed', 2, 'Student confirmed corrected marks on portal.', '2026-11-12 09:00:00'),
  (9, 11, 5, 'student', 'CREATED', NULL, 'Pending', 7, 'Complaint submitted by student.', '2026-11-10 15:00:00'),
  (10, 11, 4, 'department_head', 'STATUS_CHANGED', 'Pending', 'Resolved', 7, 'Updated SMTP relay SPF record.', '2026-11-13 11:00:00'),
  (11, 11, 5, 'student', 'REOPENED', 'Resolved', 'Reopened', 7, 'Still experiencing 30-minute delays on student domain.', '2026-11-15 09:00:00'),
  (12, 13, 7, 'student', 'CREATED', NULL, 'Pending', 3, 'Complaint submitted by student.', '2026-11-05 16:40:00'),
  (13, 13, 2, 'admin', 'STATUS_CHANGED', 'Pending', 'Rejected', 3, 'Outside university financial aid policy.', '2026-11-07 10:00:00')
ON DUPLICATE KEY UPDATE `remarks` = VALUES(`remarks`);

-- ----------------------------------------------------------------------------
-- 7. COMPLAINT RESPONSES
-- ----------------------------------------------------------------------------
INSERT INTO `complaint_responses` (`id`, `complaint_id`, `user_id`, `responder_role`, `message`, `is_internal`, `created_at`) VALUES
  (1, 1, 2, 'admin', 'Maintenance team inspected Room 301 and replaced the faulty capacitor. Please confirm if cooling is normal now.', 0, '2026-11-03 14:31:00'),
  (2, 2, 4, 'department_head', 'We noticed interference on channel 6 in CS Lab 2. Replacing the ceiling access point tomorrow at 8:30 AM.', 0, '2026-11-19 10:05:00'),
  (3, 6, 1, 'super_admin', 'Your CS-304 midterm sheet was re-checked with the course instructor and updated to 24/30 on LMS.', 0, '2026-11-10 16:02:00'),
  (4, 11, 5, 'student', 'Thank you for updating SPF, however reset links still arrive after 30 minutes on Outlook student mail.', 0, '2026-11-15 09:02:00')
ON DUPLICATE KEY UPDATE `message` = VALUES(`message`);

-- ----------------------------------------------------------------------------
-- 8. FEEDBACK (For Resolved / Closed complaints)
-- ----------------------------------------------------------------------------
INSERT INTO `feedback` (`id`, `complaint_id`, `student_id`, `rating`, `comments`, `created_at`) VALUES
  (1, 1, 5, 5, 'Fixed within 48 hours! Room 301 is comfortable again.', '2026-11-04 09:00:00'),
  (2, 6, 5, 5, 'Very fast verification by the exam office.', '2026-11-12 09:30:00'),
  (3, 9, 8, 4, 'Water tastes clean now; took two days to replace the filter.', '2026-11-17 11:00:00'),
  (4, 14, 8, 5, 'IEEE Xplore remote login works smoothly now.', '2026-11-22 10:15:00'),
  (5, 15, 9, 4, 'Hostel fumigation was thorough.', '2026-11-17 12:00:00')
ON DUPLICATE KEY UPDATE `rating` = VALUES(`rating`), `comments` = VALUES(`comments`);

-- ----------------------------------------------------------------------------
-- 9. NOTIFICATIONS
-- ----------------------------------------------------------------------------
INSERT INTO `notifications` (`id`, `user_id`, `complaint_id`, `type`, `title`, `message`, `is_read`, `channel`, `created_at`) VALUES
  (1, 5, 1, 'COMPLAINT_RESOLVED', 'Complaint CMP-2026-0001 Resolved', 'Your complaint "Classroom AC broken in Room 301" has been marked Resolved.', 1, 'in_app', '2026-11-03 14:30:00'),
  (2, 6, 2, 'DEPARTMENT_FORWARDED', 'Complaint CMP-2026-0002 Forwarded', 'Your complaint was forwarded to IT & Network.', 0, 'in_app', '2026-11-18 12:10:00'),
  (3, 4, 2, 'DEPARTMENT_ASSIGNED', 'New Forwarded Ticket CMP-2026-0002', 'Campus Coordinator forwarded "Campus Wi-Fi dropping in CS Lab 2" to IT & Network.', 0, 'in_app', '2026-11-18 12:10:00'),
  (4, 8, 19, 'STATUS_UPDATED', 'Complaint CMP-2026-0019 In Progress', 'Examination office is actively processing your admit card correction.', 0, 'in_app', '2026-12-01 11:00:00')
ON DUPLICATE KEY UPDATE `message` = VALUES(`message`);

-- Record baseline migration in schema_migrations
INSERT INTO `schema_migrations` (`version`, `description`) VALUES
  ('001_initial_v2_schema', 'Normalized InstiSolve v2.0 schema with 15 tables'),
  ('002_seed_demo_data', 'Seeded roles, departments, categories, demo users, and 20 complaints')
ON DUPLICATE KEY UPDATE `description` = VALUES(`description`);

SET FOREIGN_KEY_CHECKS = 1;
