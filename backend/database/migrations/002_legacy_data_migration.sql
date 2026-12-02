-- ============================================================================
-- Migration 002: Non-Destructive Legacy Data Migration Reference SQL
-- Run via `node database/migrate.js` (handles table collision detection & ID maps)
--
-- Precondition (handled automatically by migrate.js):
--   1. Legacy `users`    renamed to `legacy_users`
--   2. Legacy `feedback` renamed to `legacy_feedback`
--   3. Legacy `notification` renamed to `legacy_notification`
--   4. New v2 tables created from `schema.sql`
-- ============================================================================

INSERT IGNORE INTO `roles` (`id`, `name`, `description`) VALUES
  (1, 'student', 'Registered student'),
  (2, 'admin', 'Complaint administrator'),
  (3, 'super_admin', 'System super administrator'),
  (4, 'department_head', 'Department head');

-- Example SQL mapping for `department` -> `departments`:
INSERT IGNORE INTO `departments` (`id`, `name`, `code`, `office_location`, `contact_email`, `is_active`)
SELECT
  d.`DepartmentID`,
  d.`DepartmentName`,
  CONCAT('DEPT-', d.`DepartmentID`),
  d.`OfficeLocation`,
  COALESCE(NULLIF(TRIM(d.`ContactEmail`), ''), CONCAT('dept', d.`DepartmentID`, '@instisolve.edu')),
  1
FROM `department` d;

-- Example SQL mapping for `category` -> `categories`:
INSERT IGNORE INTO `categories` (`id`, `name`, `description`, `is_active`)
SELECT
  c.`CategoryID`,
  c.`CategoryName`,
  c.`Description`,
  1
FROM `category` c;

-- Note: Users, complaints (with ticket_number CMP-YYYY-NNNN & studentIdMap),
-- complaint_history, feedback, and notifications are migrated transactionally
-- by `backend/database/migrate.js` to avoid ID collisions across legacy `admin`,
-- `student`, and `legacy_users`.
