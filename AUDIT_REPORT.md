# Codebase Audit Report — Student Complaint Management System (InstiSolve)

**Audit Date:** 2026-12-02  
**Scope:** Full-stack read-only audit (Frontend Expo app, Backend Node.js/Express API, MySQL database dump/config, and GoDaddy + Expo Go deployment readiness).  
**Status Legend:** `WORKING` | `PARTIAL` | `BROKEN` | `MISSING`

---

## Executive Summary

The repository contains a partially working Student Complaint Management System ("InstiSolve") with critical security vulnerabilities, duplicated/dead template code at the repository root, an inconsistent MySQL schema (including a duplicate legacy `users` table alongside `student` and `admin`), missing core workflow features (history/audit trail, responses, attachments, notifications, password reset, email/push alerts), and serious deployment blockers for **GoDaddy cPanel + Remote MySQL** and **Expo Go**.

Most notably:
1. **Critical RBAC bypass:** Every `/api/admin/*` route only checks JWT validity (`verifyToken`) and never checks whether the caller is an admin, allowing any logged-in student to view all complaints, change statuses, and assign departments.
2. **Broken mobile networking:** `frontend/config/api.js` hardcodes `http://localhost:5000` for non-web platforms, making Expo Go on any physical device fail with `Network Error`.
3. **Fake UI success & stale cache:** Several admin and student screens swallow API errors in `catch {}` and display success alerts anyway, or merge backend data with stale `AsyncStorage` caches.
4. **Case-sensitive SQL bugs:** `Category.js` and `Department.js` query `Category` and `Department` (PascalCase), whereas the SQL schema defines lowercase `category` and `department`, which crashes on Linux MySQL servers (GoDaddy / Aiven).
5. **Dual Expo project structure:** The repository root contains an unused Expo Router template (`app/`, `components/`, `constants/`, `hooks/`, root `package.json`) while the real app resides in `frontend/`.

---

## 1. Comprehensive Audit Summary Table (Sections A–J)

### A. Authentication and Accounts

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| Student sign-up (name, roll/reg no., email, phone, dept, program/semester, password, confirm password) | **PARTIAL** | `frontend/screens/RegisterScreen.js` (L57–83, L174–222)<br>`backend/routes/auth.js` (L68–162)<br>`backend/models/Student.js` (L32–50) | Collects only `name`, `email`, `password`, `phone`, `institute`. `institute` is stored in `student.RegistrationNo`. Missing roll/reg no., department, program/semester, and confirm password. |
| Admin sign-up/creation (not publicly self-registrable; seeded/invite/admin-created) | **PARTIAL** | `backend/routes/admin.js` (L34–49)<br>`backend/complaint_management_system_dump.sql` (L20–21) | Not publicly self-registrable (good), but `ensureDefaultAdmin()` lazily inserts `admin@instisolve.com` / `admin123` on login if `admin` table is empty. No invite code or admin-creates-admin management. |
| Login (both roles), logout, forgot/reset password, change password, email verification/OTP | **PARTIAL** | `backend/routes/auth.js` (L165–250)<br>`backend/routes/admin.js` (L47–128)<br>`frontend/screens/LoginScreen.js` (L30–88)<br>`frontend/screens/admin/AdminLoginScreen.js` (L38–80)<br>`frontend/screens/ProfileScreen.js` (L101–117)<br>`frontend/utils/auth.js` (L47–55) | Student & admin login work (with `@iout.edu`/`@iot.edu` hack in `auth.js` L178–182). Logout is client-only (`ProfileScreen.js` L109 misses `role` & `complaints` in `multiRemove`, though `Navigation.js` L129 calls `clearSession()`). Forgot/reset password, change password, and email verification/OTP are **MISSING**. |
| Password hashing (bcrypt), JWT access + refresh token, expiry, `expo-secure-store` persistence | **PARTIAL** | `backend/routes/auth.js` (L9, L20, L104–105)<br>`backend/middleware/auth.js` (L4, L17–32)<br>`frontend/utils/auth.js` (L1–55)<br>`frontend/package.json` (L11–28) | Uses `bcryptjs` and 7-day JWT access tokens, but `JWT_SECRET` falls back to `'default_secret_change_this'`. Refresh tokens & rotation are **MISSING**. Session uses plain `AsyncStorage` instead of `expo-secure-store`. |
| Role-based access control (RBAC) on every API route | **BROKEN** | `backend/middleware/auth.js` (L6–35)<br>`backend/routes/admin.js` (L131, L153, L173, L294–295, L298)<br>`backend/routes/complaints.js` (L10, L67)<br>`backend/routes/feedback.js` (L9, L72, L86) | No `requireAdmin` / `requireRole` middleware exists. Any student JWT can call all `/api/admin/*` endpoints, `GET /api/feedback/all`, `GET /api/feedback/stats`, `GET /api/complaints/:id` (IDOR on other students' complaints & PII), and submit feedback on someone else's complaint. |
| Duplicate email/roll no. handling, account lock on failed logins, inactive/blocked users | **PARTIAL** | `backend/routes/auth.js` (L96–102, L152–154)<br>`backend/models/Student.js` (L45–47)<br>`backend/config/db.js` (L21–26) | Duplicate email returns `409`. `RegistrationNo` unique index is explicitly dropped at startup (`db.js` L22) because it stores institute name. Account lockout and active/blocked user flags are **MISSING**. |

### B. Complaint Workflow

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| Create complaint (title, description, category, dept, priority, attachments, anonymous) | **PARTIAL** | `backend/routes/complaints.js` (L10–45)<br>`backend/models/Complaint.js` (L4–19)<br>`frontend/screens/SubmitComplaintScreen.js` (L75–115) | Supports `title`, `description`, `categoryId`, `departmentId`. Frontend sends `institute` and `studentId` (L97–98) which backend ignores. `priority`, `attachments`, and `anonymous` are **MISSING**. Offline mock IDs in `SubmitComplaintScreen.js` (L56–69) mismatch DB seed IDs. |
| Complaint queue (FIFO + priority ordering), unique ticket number (`CMP-2026-0001`) | **MISSING** | `backend/models/Complaint.js` (L29, L113)<br>`backend/complaint_management_system_dump.sql` (L39–55) | Queries sort `ORDER BY DateSubmitted DESC` (newest-first, not FIFO/priority). No `ticket_number` column or generator. |
| Status lifecycle (`Submitted -> Pending -> In Progress -> Forwarded -> Resolved -> Closed / Rejected / Reopened`) | **PARTIAL** | `backend/complaint_management_system_dump.sql` (L44)<br>`backend/routes/admin.js` (L186–191)<br>`frontend/screens/admin/ComplaintDetailAdminScreen.js` (L14, L112–120)<br>`frontend/screens/MyComplaintsScreen.js` (L35) | DB ENUM only has `'Pending','In Progress','Resolved','Closed'`. No state-machine transition rules. Admin UI can only advance sequentially `Pending -> In Progress -> Resolved` (cannot Reject, Close, Forward, or Reopen). Student UI references `'rejected'` filter unsupported by DB. |
| Admin actions (view, filter/search/sort/paginate, assign, status, remarks, forward, deadline, close/reject reason) | **PARTIAL** | `backend/routes/admin.js` (L153–295)<br>`frontend/screens/admin/AllComplaintsScreen.js` (L22–71)<br>`frontend/screens/admin/DashboardScreen.js` (L68–69)<br>`frontend/screens/admin/ComplaintDetailAdminScreen.js` (L122–160) | View, basic status update, and department assign exist. Backend has **no** filter/search/sort/pagination (`DashboardScreen.js` L69 `limit: 5, sort: 'newest'` is ignored). `statusNote` sent on L128 is ignored by backend. Deadlines, close/reject reasons, and forwarding notifications are **MISSING**. Admin UI swallows network errors and shows fake success alerts. |
| Status changes & responses saved with timestamp and actor | **MISSING** | `backend/complaint_management_system_dump.sql` (L39–55)<br>`backend/routes/admin.js` (L173–215) | No `complaint_history` / `status_logs` or `complaint_responses` tables; only `DateSubmitted` is stored. |
| Student actions (own complaints, live status, responses, edit/withdraw while Pending, reopen, feedback) | **PARTIAL** | `frontend/screens/MyComplaintsScreen.js` (L102–183)<br>`frontend/screens/HomeScreen.js` (L58–107)<br>`frontend/screens/ComplaintDetailScreen.js` (L65–133)<br>`backend/routes/complaints.js` (L89–112)<br>`backend/routes/feedback.js` (L9–53) | View own complaints & submit post-resolution feedback work. Local `AsyncStorage` `'complaints'` cache merges stale/deleted records. `ComplaintDetailScreen` doesn't refetch live data. Edit while Pending, reopen, and viewing admin responses are **MISSING**. `DELETE` allows deleting any status (not restricted to Pending) via hard delete. |

### C. History and Tracking

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| Complaint history/timeline (audit trail of status changes & responses) | **BROKEN** | `frontend/screens/ComplaintDetailScreen.js` (L206–229)<br>`backend/complaint_management_system_dump.sql` | Timeline in UI is hardcoded 3 static steps computed solely from `status !== 'pending'` and `isResolved`, with fake/missing timestamps and no actor or remarks. |
| Student "My Complaints" history with filters (status, date, category) | **PARTIAL** | `frontend/screens/MyComplaintsScreen.js` (L35, L185–190) | Client-side status chip filter only; date range, category filter, search, and backend pagination/filtering are **MISSING**. |
| Admin history of resolved/closed complaints & per-admin activity log | **MISSING** | `backend/routes/admin.js`<br>`frontend/screens/admin/` | No dedicated resolved/closed archive filter or `audit_logs` tracking. |

### D. Department Routing

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| Departments table (Academics, Exam, Accounts/Fee, Hostel, Library, Transport, IT, Admin) + head/email | **PARTIAL** | `backend/complaint_management_system_dump.sql` (L69–83)<br>`backend/models/Department.js` (L1–23)<br>`backend/models/Category.js` (L1–23) | Only 5 departments exist; missing Examination, Accounts/Fee, Library, IT, and head name/user link. **BROKEN on Linux/GoDaddy MySQL:** `Department.js` (L6, L15) and `Category.js` (L6, L15) query `Department`/`Category` instead of lowercase `department`/`category`. |
| Forwarding to department sends email/notification & records history | **MISSING** | `backend/routes/admin.js` (L218–295) | `handleAssignComplaint` only updates `complaint.DepartmentID`; sends no email, creates no notification, writes no history. |
| Department response attached back to complaint | **MISSING** | `backend/` & `frontend/` | No response/comment model, route, or department head role/flow. |

### E. Notifications

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| In-app notifications list (read/unread) & `expo-notifications` push | **MISSING** | `backend/complaint_management_system_dump.sql` (L101–112)<br>`frontend/screens/ProfileScreen.js` (L27–28, L235–268)<br>`frontend/package.json` | `notification` table exists in SQL dump as an unused stub. No API routes, no Notifications screen, no `expo-notifications`. Toggles in `ProfileScreen.js` only change local component state. |
| Email notifications (Nodemailer) for key lifecycle events | **MISSING** | `backend/package.json` (L17–24) | `nodemailer` is not installed or configured anywhere. |

### F. Database (MySQL)

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| Schema quality (normalization, PK/FK, indexes, ON DELETE, lookups, timestamps, soft delete, `utf8mb4`) | **PARTIAL** | `backend/complaint_management_system_dump.sql` (L1–153)<br>`backend/config/db.js` (L21–26) | Has PK/FKs and `utf8mb4`, but uses `utf8mb4_0900_ai_ci` (incompatible with MySQL 5.7/older MariaDB on GoDaddy). Missing `ON DELETE` rules, `updated_at`, soft delete (`deleted_at`), and proper indexes. Contains duplicate `users` table alongside `student` and `admin`. `student.RegistrationNo` is misused for institute name. |
| Required tables present (`users`, `roles`, `departments`, `categories`, `complaints`, `complaint_responses`, `complaint_history`, `attachments`, `notifications`, `refresh_tokens`, `password_resets`, `feedback`, `audit_logs`) | **PARTIAL** | `backend/complaint_management_system_dump.sql` (L6–152) | Present: `admin`, `category`, `complaint`, `department`, `feedback`, `notification` (unused), `student`, `users` (duplicate). Missing: `roles`, `complaint_responses`, `complaint_history`, `attachments`, `refresh_tokens`, `password_resets`, `audit_logs`. |
| Queries: SQL injection, N+1, pagination, connection pooling | **PARTIAL** | `backend/models/*.js`<br>`backend/config/db.js` (L6–31) | Parameterized `?` placeholders prevent SQL injection in runtime queries. Connection pool (`mysql2/promise`, limit 10) exists, but `db.js` hardcodes Aiven host/user/port defaults and runs `ALTER TABLE` on startup. Pagination is **MISSING** everywhere. |
| Migration scripts & seed script | **MISSING** | `backend/complaint_management_system_dump.sql`<br>`backend/importdump.js` (L1–29) | Only a destructive `DROP TABLE IF EXISTS` dump and `importdump.js` exist. No idempotent migrations or standard seed script. |

### G. Backend / API Quality

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| Input validation, centralized error handler, consistent JSON, HTTP status codes | **PARTIAL** | `backend/server.js` (L111–128)<br>`backend/routes/*.js` | Ad-hoc manual checks only (no `express-validator` or `Joi`). Error handler leaks raw `err.message`. `admin.js` (L14–32) duplicates fields (`_id`, `id`, `ComplaintID`, `title`, `Title`). `complaints.js` L115 & L130 (`/categories`, `/departments`) are shadowed by `GET /:id` on L67. |
| Security (`helmet`, CORS whitelist, rate limit, `multer`, XSS, no secrets in logs, HTTPS) | **BROKEN** | `backend/server.js` (L12)<br>`backend/routes/admin.js` (L43)<br>`backend/middleware/auth.js` (L4) | No `helmet`, `cors()` allows `*`, no `express-rate-limit`, no `multer`, no sanitization. Logs default admin password (`admin.js` L43). Hardcoded fallback `JWT_SECRET` and Aiven DB host defaults. |
| API versioning (`/api/v1`), health check, logging (`morgan`/`winston`), Swagger/Postman | **PARTIAL** | `backend/server.js` (L41–46, L51–66) | `/health` exists (no DB ping). `/api/v1`, `morgan`/`winston`, and Swagger/Postman collection are **MISSING**. |

### H. Frontend / UX (Expo)

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| Required screens present | **PARTIAL** | `frontend/screens/` (14 files)<br>`frontend/Navigation.js` (L10–19) | Existing: Welcome, Login, Register, Home, SubmitComplaint, MyComplaints, ComplaintDetail, Profile, AdminLogin, AdminTabNavigator, Dashboard, AllComplaints, ComplaintDetailAdmin, Assign, Reports. **MISSING:** Forgot/Reset Password, Notifications, Departments (admin), Admin Settings/Profile, Change Password. Root `app/` contains dead template screens. |
| Guards, loading/empty/error states, pull-to-refresh, pagination, validation, keyboard safety, offline | **PARTIAL** | `frontend/Navigation.js` (L142–151)<br>`frontend/screens/*.js`<br>`frontend/screens/admin/*.js` | Role-based navigator guard exists. Missing pull-to-refresh on `HomeScreen`, pagination everywhere, `useFocusEffect` refresh on admin screens, `KeyboardAvoidingView` on `SubmitComplaintScreen` and detail/modal forms. `ComplaintDetailAdminScreen` (L131–138, L152–159) and `AssignScreen` (L103–110) show fake success alerts on network error; `AssignScreen` (L62–68) shows fake mock complaints on error. `Picker` in `SubmitComplaintScreen` (L138–161) lacks theme styling. |
| Centralized Axios client (interceptors: token attach, auto-refresh, 401 logout) | **MISSING** | `frontend/screens/**/*.js` | Every screen imports `axios` directly and manually fetches `token` from `AsyncStorage`. |
| State management, no duplication/dead code, no `console.log`, null safety | **BROKEN** | `frontend/Navigation.js`<br>`frontend/screens/RegisterScreen.js` (L91)<br>`frontend/screens/admin/AllComplaintsScreen.js` (L25, L33)<br>`frontend/npx`<br>`app/` | No Context/Zustand store; duplicated `INSTITUTES` & status maps; `console.log` leftovers; 0-byte `frontend/npx` file; unused root `app/` Expo Router template. |

### I. Deployment Problems (GoDaddy + Expo Go)

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| API base URL (`EXPO_PUBLIC_API_URL`, no `localhost`/`127.0.0.1`) | **BROKEN** | `frontend/config/api.js` (L8–18) | Hardcodes `http://localhost:5000` for mobile/Expo Go; `CLOUD_URL` is unused; no `EXPO_PUBLIC_API_URL`. Fails completely on physical devices. |
| GoDaddy cPanel Node.js / Passenger compatibility | **BROKEN** | `package.json` (L1–57)<br>`server.js` (L1–6)<br>`backend/package.json` (L4–12, L21)<br>`backend/server.js` (L147) | Root `package.json` mixes React Native/Expo packages with `"start": "node server.js"`. `backend/package.json` has `"main": "index.js"` (non-existent) and `express@^5.2.1`. `backend/server.js` calls `app.listen` directly without Passenger compatibility consideration or exporting `app`. |
| MySQL on GoDaddy (remote access, host/user/port, SSL, pool limits, timezone) | **BROKEN** | `backend/config/db.js` (L6–16)<br>`backend/.env.example` (L7–13)<br>`backend/complaint_management_system_dump.sql` (L18) | Defaults to Aiven host/port/user and SSL enabled. SQL dump uses `utf8mb4_0900_ai_ci` (MySQL 8 only), which fails on GoDaddy's older MySQL/MariaDB. Missing `timezone` config. |
| Expo Go compatibility & SDK package check (`expo-doctor` / `npx expo install --check`) | **PARTIAL** | `frontend/package.json` (L11–28)<br>`frontend/app.json` (L22)<br>`package.json` | Libraries in `frontend/package.json` (`expo ~54.0.35`, `react 19.1.0`, `react-native 0.81.5`, `@react-navigation/*` v7, `picker 2.11.1`, `async-storage 2.2.0`) are Expo Go friendly, except `frontend/app.json` L22 places `"usesCleartextTraffic": true` directly under `android` (invalid without plugin and discouraged vs HTTPS). `expo-secure-store` & `expo-notifications` are not installed. *Note: `node`/`npx` were unavailable on the sandbox PATH, so `npx expo install --check` could not execute in Phase 0.* |

### J. Code Health

| Item | Status | Evidence (Files & Lines) | Findings |
| :--- | :--- | :--- | :--- |
| Duplicate files, broken imports, unused deps, mismatched routes, dead code, README | **BROKEN** | Root `app/`, `components/`, `constants/`, `hooks/`, `package.json` vs `frontend/`<br>`backend/routes/complaints.js` (L67, L115, L130)<br>`backend/scripts/fix-ali-account.js`<br>`README.md` | Dual Expo setups (root Expo Router vs `frontend/` React Navigation); root `package.json` has unused `@react-navigation/stack`, `expo-router`, etc.; `frontend/npx` 0-byte file; shadowed routes in `complaints.js`; one-off `fix-ali-account.js`; hardcoded `@iout.edu` hack in `auth.js`; default `create-expo-app` `README.md`; no React ErrorBoundary. |

---

## 2. Prioritized Issue List

### Critical (Security, Data Integrity & Showstoppers)
1. **Complete RBAC Bypass on Admin & Feedback Routes** (`backend/routes/admin.js` L131–298; `backend/routes/feedback.js` L72–98; `backend/middleware/auth.js` L6–35): Any authenticated student can list all complaints, change any complaint's status, assign departments, and view all feedback/stats because `verifyToken` never checks `role === 'admin'`.
2. **IDOR on Single Complaint & Feedback Submission** (`backend/routes/complaints.js` L67–86; `backend/routes/feedback.js` L9–53): Any student can read any other student's complaint (exposing `StudentName`, `StudentEmail`, `StudentPhone`, `RegistrationNo`) or submit feedback on complaints they do not own.
3. **Broken Expo Go Networking (`localhost` hardcoded)** (`frontend/config/api.js` L8–18): Native builds always call `http://localhost:5000`, making login, registration, and every API call fail on a physical phone in Expo Go.
4. **Weak Fallback JWT Secret & Hardcoded Admin Password** (`backend/middleware/auth.js` L4; `backend/routes/auth.js` L9; `backend/routes/admin.js` L12, L38–43): Falls back to `'default_secret_change_this'` if env is missing, and lazily creates `admin@instisolve.com` / `admin123` while logging the plaintext password to stdout.
5. **Case-Sensitive Table Name Crash on Linux/GoDaddy MySQL** (`backend/models/Category.js` L6, L15; `backend/models/Department.js` L6, L15): Queries `Category` and `Department` instead of lowercase `category` and `department`, throwing `ER_NO_SUCH_TABLE` on Linux MySQL.
6. **GoDaddy Deployment Mismatch (Root `package.json` & SQL Collation)** (`package.json`, `backend/package.json` L4, `backend/config/db.js` L7–16, `backend/complaint_management_system_dump.sql` L18): Root `package.json` mixes Expo/RN packages with backend start; `backend/package.json` specifies missing `"main": "index.js"`; `db.js` defaults to Aiven host/SSL and runs `ALTER TABLE` on boot; SQL dump uses `utf8mb4_0900_ai_ci` which fails on MySQL 5.7/MariaDB.

### High (Core Functionality & UX Reliability)
7. **Silent Error Swallowing & Fake Success Alerts** (`frontend/screens/admin/ComplaintDetailAdminScreen.js` L126–159; `frontend/screens/admin/AssignScreen.js` L62–68, L98–110): Admin screens catch API failures and show `"Updated"` / `"Assigned"` alerts or render hardcoded fake student complaints (`Zara Ali`, `Omar Sheikh`, `Aisha Noor`).
8. **Missing Complaint Audit Trail, Remarks & Reopen/Edit Flows** (`backend/routes/admin.js` L176; `frontend/screens/ComplaintDetailAdminScreen.js` L128; `frontend/screens/ComplaintDetailScreen.js` L206–229): Admin notes sent during status updates are discarded; timeline in student view is fabricated from current status only; students cannot edit Pending complaints or reopen unsatisfactory resolutions.
9. **Dual User Tables & Misused `RegistrationNo` Column** (`backend/complaint_management_system_dump.sql` L114–151; `backend/routes/auth.js` L40–65, L115–130, L178–182): Both `student` and `users` tables exist with synchronization hacks and hardcoded `@iout.edu`/`@iot.edu` email aliasing, while `RegistrationNo` stores institute name instead of a student's roll number.
10. **Missing Security Middleware & Validation** (`backend/server.js` L12; `backend/routes/*.js`): No `helmet`, wildcard `cors()`, no `express-rate-limit` (brute-force vulnerable), no `express-validator`/`Joi`, no file upload (`multer`) support, raw DB errors returned to clients.
11. **Plain `AsyncStorage` Auth & No Refresh Tokens / Password Reset** (`frontend/utils/auth.js`; `backend/routes/auth.js`): Tokens stored unencrypted in `AsyncStorage` instead of `expo-secure-store`; no refresh token flow, no forgot/reset password, no change password, no email verification/OTP.
12. **Stale Cache & Missing Focus Refresh** (`frontend/screens/HomeScreen.js` L78–100; `frontend/screens/MyComplaintsScreen.js` L136–144; `frontend/screens/ProfileScreen.js` L109; `frontend/screens/admin/AllComplaintsScreen.js` L48–50): Student screens merge backend lists with an unpruned `AsyncStorage` `'complaints'` cache; `ProfileScreen` logout omits `'role'` and `'complaints'`; admin list/dashboard screens don't refresh on navigation focus.

### Medium (Missing Requested Features & Architecture)
13. **Missing Notifications System (In-App, Push, Email)** (`backend/complaint_management_system_dump.sql` L101–112; `frontend/screens/ProfileScreen.js` L235–268): No Nodemailer emails, no `expo-notifications`, no notifications API/screen; Profile preference switches are non-functional UI dummies.
14. **Missing Backend Pagination, Filtering, Search & Queue Ordering** (`backend/models/Complaint.js`; `backend/routes/admin.js` L153–170; `backend/routes/complaints.js` L48–64): All list queries fetch entire tables; `DashboardScreen` query params (`limit`, `sort`) are ignored; no FIFO + priority queue or `CMP-YYYY-NNNN` ticket numbers.
15. **Missing Centralized Axios Client & Error Boundary** (`frontend/screens/**/*.js`): Direct `axios` calls everywhere without token interceptor, 401 auto-logout, or refresh retry; no React ErrorBoundary.
16. **Shadowed Routes in `complaints.js`** (`backend/routes/complaints.js` L67 vs L115, L130): `/api/complaints/categories` and `/api/complaints/departments` are unreachable because `GET /:id` matches first.
17. **Missing Admin & Student Screens** (`frontend/screens/`): Missing Forgot/Reset Password, Notifications, Admin Departments CRUD, Admin Settings/Profile, Change Password, and Complaint Attachments/Reopen UI.
18. **Missing `/api/v1` Versioning, Structured Logging & API Docs** (`backend/server.js`): No `/api/v1` prefix, no `morgan`/`winston`, no Swagger/Postman collection, `/health` doesn't check DB.

### Low (Code Health & Cleanup)
19. **Dual Expo Template Leftovers & Dead Files** (Root `app/`, `components/`, `constants/`, `hooks/`, `scripts/reset-project.js`, `frontend/npx`, `backend/scripts/fix-ali-account.js`): Unused Expo Router boilerplate confuses tooling (`package.json` `"main": "expo-router/entry"`) and bloats the repo.
20. **Hardcoded Mock Category/Department Mismatch & Picker Styling** (`frontend/screens/SubmitComplaintScreen.js` L56–69, L138–161): Fallback mock IDs conflict with DB seed IDs; `Picker` text color is unstyled for dark theme.
21. **Console Logs & Boilerplate README** (`README.md`, `frontend/screens/RegisterScreen.js` L91, `AllComplaintsScreen.js` L25, L33): Generic Expo README; debug logs left in production code.

---

## 3. Proposed Fix Plan (Phases 1–5)

### Assumptions (per Working Rule #6)
1. **Active Mobile App Location:** `frontend/` (React Navigation + Expo SDK 54) is the active mobile app; root template files (`app/`, `components/`, `constants/`, `hooks/`) will be cleaned up or separated cleanly so root `package.json` doesn't conflict with GoDaddy backend deployment or Expo tooling.
2. **Backend Deployment Root on GoDaddy:** `backend/` will serve as the self-contained Node.js Application Root in GoDaddy cPanel (with `backend/server.js` as startup file and `"main": "server.js"` in `backend/package.json`), keeping root `server.js` as a thin proxy only if needed.
3. **Database Compatibility:** Target MySQL 5.7+ / 8.0+ / MariaDB 10.3+ compatible SQL (`utf8mb4_unicode_ci` instead of `utf8mb4_0900_ai_ci`) so imports work seamlessly in both MySQL Workbench and GoDaddy cPanel MySQL.
4. **Expo Go Compatibility:** All new frontend packages (`expo-secure-store`, `expo-notifications`, `expo-image-picker`, `expo-document-picker`) will use Expo SDK 54 compatible versions and degrade gracefully in Expo Go (e.g., local notifications & permission handling where remote FCM in Expo Go Android SDK 53+ is restricted).

### Phase 1: Database Redesign
- Design normalized `schema.sql` (`utf8mb4_unicode_ci`, proper `ON DELETE` rules, indexes, `created_at`/`updated_at`, `deleted_at` soft delete) consolidating `users`, `roles`, `departments`, `categories`, `complaints` (with `ticket_number`, `priority`, `is_anonymous`, `deadline_at`, `closed_reason`), `complaint_responses`, `complaint_history`, `attachments`, `notifications`, `refresh_tokens`, `password_resets`, `feedback`, and `audit_logs`.
- Create idempotent `migrations/` SQL/JS runner (preserving existing `student`, `admin`, `complaint`, `category`, `department`, `feedback` data via non-destructive migration script) + `seed.sql` / Node seeder (roles, 8+ departments, categories, 1 super admin, 5 demo students, 20 varied complaints + history/responses/feedback).
- Document Mermaid ER diagram for practical file.

### Phase 2: Backend Rebuild & Fix (`backend/`)
- Reorganize into `config/`, `middleware/`, `models/`, `services/`, `controllers/`, `routes/`, `utils/`, `migrations/`, `tests/`.
- Implement full Auth + RBAC (`requireAuth`, `requireRole('admin', 'student', 'department_head')`), bcrypt, access + refresh token rotation, failed-login lockout, active/inactive user status, forgot/reset password (OTP/token), email verification, and change password.
- Implement full Complaint workflow: `CMP-YYYY-NNNN` ticket numbers, FIFO + priority queue, strict status transition state machine (`Submitted -> Pending -> In Progress -> Forwarded to Department -> Resolved -> Closed / Rejected / Reopened`), responses, department forwarding + email/in-app notification, history & audit logging, feedback, `multer` attachment upload (size/MIME validation), dashboard analytics (status/category/department counts, avg resolution time, monthly trend), search/filter/sort/pagination on all list endpoints.
- Add `express-validator`, centralized error handler, `helmet`, strict CORS whitelist, `express-rate-limit`, `morgan`/`winston`, `/api/v1` routing (keeping backwards-compatible `/api` aliases if needed or updating frontend cleanly), `/api/v1/health` with DB check, Postman collection, and Jest + Supertest automated tests.

### Phase 3: Expo App Fix & Upgrade (`frontend/`)
- Build unified theme (`theme.js`), reusable UI components (`StatusBadge`, `PriorityBadge`, `EmptyState`, `ErrorBanner`, `ErrorBoundary`), `AuthContext`, and centralized Axios client with token attach, refresh-token retry, and 401 auto-logout using `expo-secure-store`.
- Fix `frontend/config/api.js` to use `EXPO_PUBLIC_API_URL` with `.env.example` (dev LAN IP & prod HTTPS).
- Implement all missing screens and flows: Forgot/Reset Password, Verify Email/OTP, Notifications list (with `expo-notifications` integration), Student Edit/Withdraw/Reopen & Attachments, Real Timeline from `complaint_history` + Admin/Dept Responses, Profile Change Password & persisted notification preferences, Admin Departments management, Admin Settings/History/Audit Log, Admin Resolve/Reject/Close with reason & deadline, and pull-to-refresh + pagination + keyboard safety across all screens.
- Remove fake offline success fallbacks, stale `AsyncStorage` complaint merging, `console.log` leftovers, and dead template code.

### Phase 4: Deployment Readiness
- Update `backend/.env.example` and `frontend/.env.example` without hardcoded hosts/secrets.
- Ensure GoDaddy cPanel / Phusion Passenger compatibility (`backend/server.js`, `backend/package.json` engines/main, CORS, HTTPS).
- Write `DEPLOYMENT.md` covering GoDaddy cPanel Node.js setup, Remote MySQL + Workbench setup, env vars, migrations/seeding, Postman verification, Expo Go configuration, and troubleshooting guide.

### Phase 5: Demo & Practical Documentation
- Write project `README.md` (features, stack, Mermaid architecture diagram, setup, demo credentials).
- Write `DEMO_SCRIPT.md` (10-minute presentation flow).
- Write practical documentation (`PRACTICAL_DOCS.md` or integrated sections): Use-case list, DFD Level 0 & 1 descriptions, API endpoint table, test-case table, and Viva Q&A.

---

**Phase 0 Complete.** Waiting for your **"proceed"** to begin **Phase 1: Database Redesign**.
