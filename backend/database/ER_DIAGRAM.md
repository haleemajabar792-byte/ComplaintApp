# Entity-Relationship (ER) Diagram — InstiSolve (v2.0)

This document provides the **Entity-Relationship (ER) Diagram** and relational schema description for the **Student Complaint Management System (InstiSolve)** for inclusion in your university practical file / viva report.

---

## 1. Mermaid ER Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigns role to"
    DEPARTMENTS ||--o{ USERS : "hosts staff/HOD"
    DEPARTMENTS ||--o{ CATEGORIES : "default routing for"
    DEPARTMENTS ||--o{ COMPLAINTS : "handles forwarded"
    USERS ||--o{ COMPLAINTS : "submits (student_id)"
    USERS ||--o{ COMPLAINTS : "assigned to (assigned_to)"
    CATEGORIES ||--o{ COMPLAINTS : "classifies"
    COMPLAINTS ||--o{ COMPLAINT_RESPONSES : "has replies"
    USERS ||--o{ COMPLAINT_RESPONSES : "writes"
    COMPLAINTS ||--o{ COMPLAINT_HISTORY : "tracks lifecycle"
    USERS ||--o{ COMPLAINT_HISTORY : "performs action"
    DEPARTMENTS ||--o{ COMPLAINT_HISTORY : "logged on forward"
    COMPLAINTS ||--o{ ATTACHMENTS : "includes files"
    COMPLAINT_RESPONSES ||--o{ ATTACHMENTS : "attaches files"
    USERS ||--o{ ATTACHMENTS : "uploads"
    COMPLAINTS ||--o{ FEEDBACK : "receives rating"
    USERS ||--o{ FEEDBACK : "submits rating"
    USERS ||--o{ NOTIFICATIONS : "receives"
    COMPLAINTS ||--o{ NOTIFICATIONS : "triggers"
    USERS ||--o{ REFRESH_TOKENS : "holds sessions"
    USERS ||--o{ PASSWORD_RESETS : "requests OTP"
    USERS ||--o{ AUDIT_LOGS : "recorded in"
    ROLES ||--o{ ADMIN_INVITES : "grants role"
    DEPARTMENTS ||--o{ ADMIN_INVITES : "scopes to"
    USERS ||--o{ ADMIN_INVITES : "creates / redeems"

    ROLES {
        int id PK
        varchar name UK
        varchar description
    }
    DEPARTMENTS {
        int id PK
        varchar name UK
        varchar code UK
        varchar office_location
        varchar contact_email
        varchar head_name
        int head_user_id
        tinyint is_active
    }
    USERS {
        int id PK
        int role_id FK
        int department_id FK
        varchar name
        varchar roll_number UK
        varchar email UK
        varchar phone
        varchar institute
        varchar program
        varchar semester
        varchar password_hash
        tinyint email_verified
        tinyint is_active
        tinyint is_blocked
        int failed_login_attempts
        datetime locked_until
        datetime deleted_at
    }
    CATEGORIES {
        int id PK
        varchar name UK
        text description
        int default_department_id FK
        tinyint is_active
    }
    COMPLAINTS {
        int id PK
        varchar ticket_number UK
        int student_id FK
        int category_id FK
        int department_id FK
        int assigned_to FK
        varchar title
        text description
        enum priority
        enum status
        tinyint is_anonymous
        datetime deadline_at
        timestamp submitted_at
        datetime resolved_at
        datetime closed_at
        datetime deleted_at
    }
    COMPLAINT_RESPONSES {
        int id PK
        int complaint_id FK
        int user_id FK
        varchar responder_role
        text message
        tinyint is_internal
        timestamp created_at
    }
    COMPLAINT_HISTORY {
        int id PK
        int complaint_id FK
        int actor_id FK
        varchar actor_role
        varchar action
        varchar from_status
        varchar to_status
        int department_id FK
        text remarks
        timestamp created_at
    }
    ATTACHMENTS {
        int id PK
        int complaint_id FK
        int response_id FK
        int uploaded_by FK
        varchar original_name
        varchar stored_name
        varchar file_path
        varchar mime_type
        int file_size
    }
    NOTIFICATIONS {
        int id PK
        int user_id FK
        int complaint_id FK
        varchar type
        varchar title
        text message
        tinyint is_read
        enum channel
    }
    FEEDBACK {
        int id PK
        int complaint_id FK
        int student_id FK
        tinyint rating
        text comments
    }
    REFRESH_TOKENS {
        int id PK
        int user_id FK
        varchar token_hash UK
        datetime expires_at
        datetime revoked_at
    }
    PASSWORD_RESETS {
        int id PK
        int user_id FK
        varchar email
        varchar otp_hash
        enum purpose
        datetime expires_at
        datetime used_at
    }
    AUDIT_LOGS {
        int id PK
        int actor_id FK
        varchar actor_role
        varchar action
        varchar entity_type
        int entity_id
        text metadata
        varchar ip_address
    }
    ADMIN_INVITES {
        int id PK
        varchar code_hash UK
        int role_id FK
        int department_id FK
        int created_by FK
        int used_by FK
        datetime expires_at
        datetime used_at
    }
```

---

## 2. Entity & Relationship Descriptions

1. **`roles` (1) → `users` (N):** Normalizes user roles (`student`, `admin`, `super_admin`, `department_head`). `ON DELETE RESTRICT` prevents deleting an active role.
2. **`departments` (1) → `users` (N):** Associates department heads/staff with their department (`ON DELETE SET NULL`).
3. **`departments` (1) → `categories` (N):** Maps each complaint category to a suggested default department for faster triage.
4. **`users` (1) → `complaints` (N):**
   - `student_id` identifies the student author (`ON DELETE RESTRICT`, preserving complaint integrity; users are soft-deleted via `deleted_at`).
   - `assigned_to` optionally identifies the admin/staff member handling the ticket (`ON DELETE SET NULL`).
5. **`categories` (1) → `complaints` (N) & `departments` (1) → `complaints` (N):** Each complaint belongs to one category and can be routed/forwarded to a department.
6. **`complaints` (1) → `complaint_responses` (N):** Stores threaded communication (public replies and internal staff notes) between students, admins, and department heads (`ON DELETE CASCADE`).
7. **`complaints` (1) → `complaint_history` (N):** Immutable audit log recording every creation, status transition, department forwarding, deadline change, and reopening with actor ID, actor role, remarks, and timestamp (`ON DELETE CASCADE`).
8. **`complaints` / `complaint_responses` (1) → `attachments` (N):** Tracks uploaded evidence files (images/PDFs) with MIME type, size, and storage path (`ON DELETE CASCADE`).
9. **`complaints` (1) → `feedback` (N, unique per student):** Allows the complaint owner to submit a 1–5 star rating and comment once a complaint is `Resolved` or `Closed` (`CHECK (rating >= 1 AND rating <= 5)`).
10. **`users` (1) → `notifications` (N):** Stores persistent in-app notifications (`is_read`, `read_at`) and records email/push delivery flags (`sent_email`, `sent_push`).
11. **`users` (1) → `refresh_tokens` (N) & `password_resets` (N):** Secures JWT session rotation/revocation and hashed 6-digit OTP verification for email confirmation and password resets.
12. **`users` (1) → `audit_logs` (N) & `admin_invites` (N):** Tracks sensitive administrative/security actions and controlled admin/HOD onboarding via hashed invite codes.

---

## 3. Normalization & Indexing Highlights

- **3rd Normal Form (3NF):** Eliminated the legacy duplicate `student` / `admin` / `users` tables into a single `users` table referencing `roles` and `departments`; separated `RegistrationNo` misuse into explicit `roll_number` (unique) and `institute` columns.
- **FIFO + Priority Queue Index:** Composite index `idx_complaints_queue (status, priority, submitted_at)` accelerates queue sorting without full table scans.
- **Compatibility:** Uses `InnoDB` and `utf8mb4_unicode_ci` (compatible with MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+, MySQL Workbench, and GoDaddy cPanel).
