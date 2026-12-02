# Practical File & Viva Documentation — InstiSolve

This document contains the **Use-Case List**, **DFD Level 0 & Level 1**, **API Endpoint Table**, **Test-Case Table**, and **Viva Questions & Answers** for your university practical report.

---

## 1. Use-Case List

| ID | Use Case Name | Primary Actor | Description |
| :--- | :--- | :--- | :--- |
| **UC-01** | Student Registration & Email Verification | Student | Student registers with academic details and verifies email via 6-digit OTP. |
| **UC-02** | Role-Based Authentication & Session Refresh | Student, Admin, HOD | Users log in via dedicated portals; access tokens auto-refresh using rotated refresh tokens. |
| **UC-03** | Password Recovery & Change Password | All Users | User requests 6-digit reset OTP via email and updates password securely. |
| **UC-04** | Submit Complaint with Attachments | Student | Student submits categorized complaint with priority, optional anonymity, and up to 5 image/PDF files. |
| **UC-05** | Edit or Withdraw Pending Complaint | Student | Student modifies or withdraws own complaint while status is `Submitted` or `Pending`. |
| **UC-06** | Track Timeline & Respond | Student | Student views live audit history, department routing, and exchanges public messages with staff. |
| **UC-07** | Reopen & Rate Resolved Complaint | Student | Student reopens an unsatisfactory resolution or submits a 1–5 star rating and review. |
| **UC-08** | Triage Priority Queue & Update Status | Admin, Dept Head | Staff views FIFO+priority queue, sets resolution deadlines, and advances status via state machine. |
| **UC-09** | Forward Complaint to Department | Admin, Super Admin | Admin routes ticket to a target department, triggering email, push, and in-app notifications. |
| **UC-10** | Manage Departments, Users & Audit Logs | Super Admin, Admin | Manage departments, generate staff invite codes, block/unblock users, and inspect `audit_logs`. |
| **UC-11** | View Analytics & Reports | Admin, Super Admin | Inspect resolution rate, avg resolution hours, category/department workload, and monthly trends. |

---

## 2. Data Flow Diagrams (DFD Level 0 & Level 1)

### DFD Level 0 (Context Diagram)
- **External Entities:** `Student`, `Administrator / Department Head`, `Email / Push Gateway`
- **Central Process:** `0.0 InstiSolve Complaint Management System`
- **Data Flows:**
  - `Student` → Registration data, Login credentials, Complaint details + attachments, Replies, Feedback → `0.0 InstiSolve`
  - `0.0 InstiSolve` → Ticket number (`CMP-YYYY-NNNN`), Live status & timeline, In-app/Email/Push notifications → `Student`
  - `Administrator / HOD` → Login credentials, Status updates, Department forwarding, Deadlines, Dept config → `0.0 InstiSolve`
  - `0.0 InstiSolve` → Priority queue, Analytics reports, Audit logs, Forwarded ticket alerts → `Administrator / HOD`

```mermaid
flowchart LR
    S["Student"] -->|"Submit Complaint, Replies, Feedback"| SYS(("0.0 InstiSolve System"))
    SYS -->|"Ticket #, Timeline, Notifications"| S
    A["Admin / Dept Head"] -->|"Triage, Forward, Resolve, Reports"| SYS
    SYS -->|"Priority Queue, Stats, Audit Logs"| A
    SYS -->|"OTP & Ticket Emails / Push"| EXT["SMTP & Expo Push"]
```

### DFD Level 1 (Core Processes & Data Stores)
1. **1.0 Authentication & RBAC:** Reads/writes `D1: users`, `D2: refresh_tokens`, `D3: password_resets`. Validates credentials, issues JWT pair, enforces role permissions.
2. **2.0 Complaint Submission & Lifecycle:** Reads `D4: categories`, `D5: departments`; writes `D6: complaints`, `D7: attachments`, `D8: complaint_history`, `D9: complaint_responses`.
3. **3.0 Routing & Notifications:** Reads `D5: departments`, `D1: users`; writes `D10: notifications`; dispatches SMTP emails & Expo push alerts.
4. **4.0 Feedback & Analytics:** Reads `D6: complaints`, `D11: feedback`, `D12: audit_logs` to compute resolution rate, average resolution hours, and satisfaction metrics.

---

## 3. Complete API Endpoint Table (`/api/v1`)

| Method | Endpoint | Auth / Role | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Server & MySQL connectivity health check |
| `POST` | `/api/v1/auth/register` | Public | Student registration + verification OTP |
| `POST` | `/api/v1/auth/register-invite` | Public (Invite) | Admin/HOD registration using Super-Admin invite code |
| `POST` | `/api/v1/auth/login` | Public | Student login (issues access + refresh tokens) |
| `POST` | `/api/v1/admin/login` | Public | Admin / Super Admin / Dept Head login |
| `POST` | `/api/v1/auth/refresh` | Public | Rotate refresh token and issue new access token |
| `POST` | `/api/v1/auth/logout` | Public | Revoke refresh token |
| `POST` | `/api/v1/auth/verify-email` | Public | Verify email with 6-digit OTP |
| `POST` | `/api/v1/auth/forgot-password` | Public | Send 6-digit password reset OTP |
| `POST` | `/api/v1/auth/reset-password` | Public | Reset password using OTP |
| `POST` | `/api/v1/auth/change-password` | Authenticated | Change password while logged in |
| `GET / PUT` | `/api/v1/auth/profile` | Authenticated | View or update profile & notification preferences |
| `GET` | `/api/v1/categories` | Public | List active complaint categories |
| `GET` | `/api/v1/departments` | Public | List active departments with ticket counts |
| `POST` | `/api/v1/complaints` | Student | Create complaint (supports multipart attachments) |
| `GET` | `/api/v1/complaints/my-complaints` | Student | Paginated, filtered list of own complaints |
| `GET` | `/api/v1/complaints/:id` | Owner / Staff | Full complaint detail, attachments, responses, history |
| `PUT` | `/api/v1/complaints/:id` | Student (Owner) | Edit complaint while `Submitted` or `Pending` |
| `DELETE` | `/api/v1/complaints/:id` | Student (Owner) / Admin | Withdraw / soft-delete complaint |
| `POST` | `/api/v1/complaints/:id/reopen` | Student (Owner) | Reopen `Resolved` or `Closed` complaint with reason |
| `POST` | `/api/v1/complaints/:id/responses` | Owner / Staff | Add public reply (or internal staff note) |
| `GET` | `/api/v1/admin/dashboard/stats` | Admin / HOD | Status, category, department, trend & avg resolution stats |
| `GET` | `/api/v1/admin/complaints` | Admin / HOD | Paginated queue (FIFO + Priority default) with search/filters |
| `PATCH` | `/api/v1/admin/complaints/:id/status` | Admin / HOD | Transition status (validated by state machine) + remarks |
| `POST` | `/api/v1/admin/complaints/:id/forward` | Admin / Super Admin | Forward complaint to department + email/in-app alert |
| `PATCH` | `/api/v1/admin/complaints/:id/deadline` | Admin / HOD | Set target resolution deadline |
| `POST / PUT` | `/api/v1/admin/departments` | Admin / Super Admin | Create or update department details |
| `GET / POST / PATCH` | `/api/v1/admin/users` | Admin / Super Admin | List users, create staff (`super_admin`), block/unblock |
| `POST` | `/api/v1/admin/invites` | Super Admin | Generate one-time invite code for Admin/HOD |
| `GET` | `/api/v1/admin/audit-logs` | Admin / Super Admin | Paginated security & admin activity logs |
| `POST` | `/api/v1/feedback` | Student (Owner) | Submit/update 1–5 star feedback on `Resolved`/`Closed` ticket |
| `GET` | `/api/v1/feedback/complaint/:id` | Owner / Staff | Get feedback for a specific complaint |
| `GET` | `/api/v1/feedback/stats` & `/all` | Admin / HOD | Aggregated rating stats and paginated reviews |
| `GET / PATCH` | `/api/v1/notifications` | Authenticated | List notifications, mark one or all read, save push token |

---

## 4. Test-Case Table (Practical File)

| Test ID | Module | Input | Expected Output | Status |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Auth Validation | `POST /auth/register` with mismatched `confirmPassword` | `400 Bad Request` — `"Passwords do not match."` | Automated (Jest) |
| **TC-02** | Student Signup | Valid student fields + unique email & roll no. | `201 Created` with `accessToken`, `refreshToken`, OTP generated | Automated (Jest) |
| **TC-03** | Portal Separation | Admin credentials submitted to `POST /auth/login` | `403 Forbidden` — directed to Admin Portal | Automated (Jest) |
| **TC-04** | RBAC Enforcement | Student JWT calling `GET /api/v1/admin/complaints` | `403 Forbidden` — `"Access denied: insufficient permissions"` | Automated (Jest) |
| **TC-05** | Token Rotation | Valid `refreshToken` sent to `POST /auth/refresh` | `200 OK`, old token revoked in DB, new token pair issued | Automated (Jest) |
| **TC-06** | Complaint Creation | Authenticated student submits valid title, desc, category, priority | `201 Created`, sequential `CMP-YYYY-NNNN` ticket, status `Submitted` | Automated (Jest) |
| **TC-07** | IDOR Protection | Student A requests `GET /api/v1/complaints/:id` owned by Student B | `403 Forbidden` | Automated (Jest) |
| **TC-08** | State Machine | Admin tries `PATCH /status` from `Closed` directly to `Pending` | `400 Bad Request` — `"Invalid status transition"` | Automated (Jest) |
| **TC-09** | Reopen Flow | Student owner calls `POST /complaints/:id/reopen` with reason | `200 OK`, status moves to `Reopened`, staff notified | Automated (Jest) |
| **TC-10** | Feedback Ownership | Student A posts feedback on Student B's resolved complaint | `403 Forbidden` | Automated (Jest) |

---

## 5. Suggested Viva Questions & Answers

1. **Q: Why did you separate `student`/`admin` tables into a single `users` table with a `roles` table?**
   - **A:** Having separate `student`, `admin`, and legacy `users` tables caused duplicate emails, broken foreign keys, and synchronization bugs. A unified `users` table in 3NF referencing `roles` eliminates redundancy, supports multiple roles (`student`, `admin`, `super_admin`, `department_head`), and simplifies authentication, notifications, and audit logging.
2. **Q: How do you prevent a student from accessing admin APIs even if they inspect the network traffic?**
   - **A:** Every admin route is protected on the backend by two middlewares: `authenticate` (verifies JWT access token and checks `is_active`/`is_blocked` in MySQL) and `authorizeRoles('admin', 'super_admin', 'department_head')` (returns `403 Forbidden` for students). Security never relies on hiding UI screens.
3. **Q: Why use both Access Tokens and Refresh Tokens, and why store them in `expo-secure-store`?**
   - **A:** Short-lived access tokens (`15m`) minimize exposure if intercepted, while refresh tokens (`7d`) are hashed (`SHA-256`) in `refresh_tokens` and rotated on every refresh so stolen tokens can be revoked on logout or password reset. `expo-secure-store` encrypts tokens in iOS Keychain / Android Keystore instead of plaintext `AsyncStorage`.
4. **Q: How does the complaint queue prioritize tickets?**
   - **A:** By default (`sort=queue`), the SQL query orders active tickets (`Reopened`, `Submitted`, `Pending`, `In Progress`, `Forwarded`) first, then by priority weight (`Urgent > High > Medium > Low`), and then by `submitted_at ASC` (FIFO) so urgent and older complaints are never starved.
5. **Q: Why does the status update use a state machine instead of allowing any status?**
   - **A:** Allowing arbitrary jumps (e.g., `Closed` directly to `Pending`) breaks audit integrity and SLA tracking. The state machine enforces valid lifecycle transitions—for example, a `Closed` ticket must explicitly pass through `Reopened` with a student reason before returning to active work.
6. **Q: How is SQL injection prevented in your backend?**
   - **A:** All MySQL queries use `mysql2/promise` parameterized placeholders (`?`) instead of string concatenation, combined with `express-validator` type checks and HTML/script sanitization.
7. **Q: What changes were required to make the app deployable on GoDaddy cPanel + Expo Go?**
   - **A:** On the backend, we isolated `backend/` as the cPanel Application Root, added Phusion Passenger compatibility in `server.js`, switched MySQL collation to `utf8mb4_unicode_ci` (compatible with MySQL 5.7/MariaDB), and removed hardcoded Aiven hosts. On the frontend, we replaced hardcoded `localhost` URLs with `EXPO_PUBLIC_API_URL` and wrapped `expo-notifications` safely for Expo Go SDK 54.
