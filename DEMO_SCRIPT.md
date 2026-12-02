# 10-Minute Live Demo Script — InstiSolve (Practical / Viva Presentation)

**Setup before presenting:**
1. Backend running (`npm start` in `backend/`) and connected to seeded MySQL database (`20` demo complaints).
2. Expo Go open on phone (connected to same Wi-Fi/hotspot or GoDaddy HTTPS URL).
3. MySQL Workbench open on laptop to show live database rows if asked by the examiner.

---

### Minute 0:00 – 1:30 | Introduction & Architecture Overview
- **Show:** Welcome Screen on Expo Go + Architecture diagram from `README.md`.
- **Say:** *"InstiSolve is a role-based Student Complaint Management System built with React Native (Expo SDK 54), Node.js/Express REST API, and normalized MySQL (15 tables). It separates Student, Admin, Department Head, and Super Admin portals with JWT access/refresh token rotation, encrypted SecureStore persistence, and full audit logging."*

### Minute 1:30 – 3:00 | Student Onboarding, Verification & Login
- **Action:**
  1. Tap **Create Student Account**, show validation (Name, Roll No., Email, Phone, Institute, Program, Semester, Password, Confirm Password).
  2. Submit → lands on **Verify Email** screen (show 6-digit OTP verification).
  3. Navigate to **Student Sign In** and log in as demo student `hassan@student.edu` / `Student@123`.
- **Point out:** Passwords are hashed with `bcrypt`, tokens are stored in hardware-backed `expo-secure-store`, and repeated failed logins lock the account after 5 attempts.

### Minute 3:00 – 5:00 | Submitting a Complaint & Student Tracking
- **Action:**
  1. On **Student Dashboard**, show live status KPI cards and unread notification bell.
  2. Tap **New Ticket**: enter title *"Projector flickering in Room 204"*, description, select **IT & Wi-Fi**, Priority **High**, attach an image from gallery, and submit.
  3. Show generated sequential ticket number (`CMP-2026-0021`) and open **My Tickets** → filter by status/category/search.
  4. Open **Ticket Detail** → show attachments, real **Audit Timeline**, and **Edit / Withdraw** buttons available while status is `Submitted`/`Pending`.
  5. Tap **Sign Out** on Profile (also highlight Change Password and persisted Notification preferences).

### Minute 5:00 – 7:30 | Admin Triage, Department Forwarding & Status Lifecycle
- **Action:**
  1. Open **Admin / Dept Head Portal** and sign in as `admin@instisolve.com` / `Admin@123`.
  2. Show **Admin Dashboard** (Total, Open, In Progress/Forwarded, Resolved, Resolution Rate %, Avg Resolution Hours, Satisfaction ★).
  3. Open **Queue** tab → explain **FIFO + Priority ordering** (`Urgent > High > Medium > Low`, oldest first).
  4. Open the newly created ticket (`CMP-2026-0021`):
     - Tap **Forward Dept** → select **IT & Network**, add remarks *"Please inspect HDMI port before 2 PM"*, and forward. (Explain: sends email via Nodemailer to `it@instisolve.edu`, creates in-app notification for HOD & student, logs in `complaint_history` & `audit_logs`).
     - Tap **Update Status** → show strict state machine (only valid transitions allowed) → move to **Resolved** with resolution summary.
  5. Open **Departments** and **Reports** tabs → show department workload bars, category breakdown, monthly trend, and student feedback ratings.

### Minute 7:30 – 9:00 | Student Receives Update, Reopens or Rates Resolution
- **Action:**
  1. Sign back in as `hassan@student.edu`.
  2. Tap the **Notification Bell** → show the unread *"Forwarded"* and *"Resolved"* notifications.
  3. Tap the notification → opens `CMP-2026-0021` directly.
  4. Show the complete **Audit Timeline** (Submitted → Forwarded to Department → Resolved) with timestamps and actor names.
  5. Submit a **5-Star Rating & Review** (or demonstrate **Reopen Complaint** if unsatisfied).

### Minute 9:00 – 10:00 | Security, Database & Q&A Wrap-Up
- **Show:** `backend/tests/` Jest + Supertest output or MySQL Workbench `SELECT * FROM complaint_history ORDER BY id DESC LIMIT 5;`
- **Highlight:** Zero SQL injection (parameterized `mysql2` queries), strict RBAC middleware, GoDaddy cPanel Passenger readiness, and automated tests.
