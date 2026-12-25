# InstiSolve — Student Complaint Management System

A full-stack, role-secured **Student Complaint Management System** built with **React Native (Expo SDK 54)**, **Node.js + Express**, and **MySQL**, designed for university campus operations and practical/viva demonstration.

---

## Key Features

### Student Portal
- **Full Registration & Verification:** Sign up with Name, Roll/Registration No., Email, Phone, Institute, Program, and Semester, plus 6-digit email OTP verification.
- **Secure Auth & Recovery:** JWT access + refresh token rotation stored in `expo-secure-store`, Forgot/Reset Password via OTP, and Change Password.
- **Submit & Track Complaints:** Create tickets (`CMP-YYYY-NNNN`) with Priority (`Low`, `Medium`, `High`, `Urgent`), Category, Target Department, Anonymous option, and Image/PDF attachments (up to 5 files, 5MB each).
- **Full Lifecycle Control:** Search/filter/sort complaints, view real-time audit trail & staff responses, reply to updates, edit/withdraw while `Submitted`/`Pending`, reopen `Resolved`/`Closed` tickets, and submit 5-star post-resolution feedback.
- **Notifications:** In-app notification center (read/unread) + local/Expo push alerts + email updates.

### Admin & Department Head Portal
- **Analytics Dashboard:** Live counts by status, resolution rate, average resolution time (hours), student satisfaction score, and department workload.
- **Priority Queue (FIFO):** Automatic queue ordering (`Reopened`/`Submitted`/`Pending` prioritized by `Urgent > High > Medium > Low`, then oldest first) with search, filters, and pagination.
- **Strict Workflow & Routing:** Enforced status transitions (`Submitted → Pending → In Progress → Forwarded to Department → Resolved → Closed / Rejected / Reopened`), resolution deadlines, required close/reject reasons, and internal staff notes.
- **Department Forwarding:** Route complaints to departments (Academics, Examination, Accounts & Fee, Hostel, Library, Transport, IT & Network, Facilities, Administration) with automated email & in-app notifications.
- **Security & Governance:** Role-Based Access Control (RBAC), Helmet, CORS whitelist, rate limiting, failed-login account lockout, Super-Admin invite codes, user block/unblock, and immutable `audit_logs`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Mobile App** | React Native, Expo SDK 54 (`expo-secure-store`, `expo-notifications`, `expo-image-picker`, `expo-document-picker`), React Navigation v7, Axios |
| **Backend API** | Node.js (>= 18), Express 5, `express-validator`, `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`, `multer`, `nodemailer`, `winston`, `morgan` |
| **Database** | MySQL 5.7+ / 8.0+ / MariaDB (`mysql2/promise` pool, InnoDB, `utf8mb4_unicode_ci`) |
| **Testing** | Jest + Supertest, Postman Collection |
| **Hosting** | GoDaddy cPanel (Setup Node.js App / Phusion Passenger + MySQL) & Expo Go |

---

## System Architecture

```mermaid
flowchart LR
    Mobile["Expo Mobile App (Student & Admin)"] -->|HTTPS + Bearer JWT| API["Express REST API (/api/v1)"]
    API -->|Auth & RBAC| MW["Middleware (Helmet, RateLimit, Validator, Multer)"]
    MW --> Controllers["Controllers & Services"]
    Controllers -->|mysql2 Pool| DB[("MySQL Database (15 Tables)")]
    Controllers -->|Nodemailer SMTP| Email["Email Server (OTP & Alerts)"]
    Controllers -->|Expo Push API| Push["Expo Push Service"]
```

---

## Quick Setup

### 1. Database Setup
1. Import [backend/database/schema.sql](file:///c:/Users/PCS/ComplaintApp/backend/database/schema.sql) and [backend/database/seed.sql](file:///c:/Users/PCS/ComplaintApp/backend/database/seed.sql) in **MySQL Workbench**, **OR** run from `backend/`:
   ```bash
   cp .env.example .env
   # Edit .env with your MySQL credentials & JWT secrets
   npm install
   npm run db:migrate
   npm run db:seed
   ```

### 2. Backend Setup
```bash
cd backend
npm install
npm start
# API runs on http://localhost:5000/api/v1
# Run automated tests:
npm test
```

### 3. Mobile App Setup (Expo Go)
```bash
cd frontend
npm install
npx expo install expo-secure-store expo-notifications expo-image-picker expo-document-picker expo-constants
cp .env.example .env
# Set EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:5000 in frontend/.env
npx expo start -c
```

---

## Demo Credentials (from `backend/scripts/seed.js` / `npm run seed`)

| Role | Name | Username | Password | Seeded Tickets |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Umar Ali | `umar` | `umar1122` | Sees all **6** |
| **Student** | Ali | `ali` | `ali1122` | Sees **4** (Pending, In Progress, Forwarded, Resolved) |
| **Student** | Sara | `sara` | `sara1122` | Sees **2** (Pending, Rejected with reason) |

### Canonical Status Workflow
`Pending → In Progress | Forwarded | Rejected`  
`In Progress → Forwarded | Resolved | Rejected`  
`Forwarded → In Progress | Resolved`  
`Resolved → Closed | Reopened`  
`Reopened → In Progress`

---

## Project Documentation
- [AUDIT_REPORT.md](file:///c:/Users/PCS/ComplaintApp/AUDIT_REPORT.md) — Phase 0 Full Security & Codebase Audit
- [backend/database/ER_DIAGRAM.md](file:///c:/Users/PCS/ComplaintApp/backend/database/ER_DIAGRAM.md) — Mermaid ER Diagram & Table Relationships
- [backend/database/MIGRATION_PLAN.md](file:///c:/Users/PCS/ComplaintApp/backend/database/MIGRATION_PLAN.md) — Non-Destructive Migration Guide
- [DEPLOYMENT.md](file:///c:/Users/PCS/ComplaintApp/DEPLOYMENT.md) — GoDaddy cPanel, Remote MySQL & Expo Go Guide
- [DEMO_SCRIPT.md](file:///c:/Users/PCS/ComplaintApp/DEMO_SCRIPT.md) — 10-Minute Presentation Script
- [PRACTICAL_DOCS.md](file:///c:/Users/PCS/ComplaintApp/PRACTICAL_DOCS.md) — Use Cases, DFD, API Table, Test Cases & Viva Q&A
