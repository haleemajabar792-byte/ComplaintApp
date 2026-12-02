# Non-Destructive Database Migration Plan (v1 → v2)

## Purpose
Upgrade the legacy InstiSolve database (`admin`, `student`, `users`, `category`, `department`, `complaint`, `feedback`, `notification`) to the normalized v2.0 schema **without losing any existing user accounts, complaints, or feedback**.

---

## Pre-Migration Checklist
1. Take a full logical backup in MySQL Workbench (**Server → Data Export**) or CLI:
   ```bash
   mysqldump -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p <DB_NAME> > backup_before_v2.sql
   ```
2. Verify `backend/.env` contains valid `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_SSL`.

---

## Migration Steps

### Scenario A: Fresh Database (Local MySQL Workbench or New GoDaddy MySQL DB)
1. Open **MySQL Workbench** → connect to target schema → **File → Run SQL Script**:
   - First run `backend/database/schema.sql` (creates all 15 normalized tables).
   - Second run `backend/database/seed.sql` (inserts roles, 9 departments, 9 categories, 1 super admin, 1 admin, 2 dept heads, 5 students, and 20 demo complaints).
2. Alternatively via CLI from `backend/`:
   ```bash
   node database/migrate.js
   node database/seed.js
   ```

### Scenario B: Existing Database with Legacy Data (Non-Destructive Upgrade)
Run the idempotent Node.js migration script from `backend/`:
```bash
node database/migrate.js
```

What `migrate.js` performs safely inside a transaction:
1. **Collision Protection:** Checks whether legacy `users` (missing `role_id`), `feedback` (has `FeedbackID`), or `notification` (has `NotificationID`) exist and renames them to `legacy_users`, `legacy_feedback`, and `legacy_notification`. Zero rows are deleted.
2. **Schema Creation:** Executes `schema.sql` (`CREATE TABLE IF NOT EXISTS ...`) to create all 15 v2.0 tables.
3. **Role Bootstrapping:** Ensures `student`, `admin`, `super_admin`, and `department_head` exist in `roles`.
4. **Transactional Data Copy (`002_legacy_data_migration`):**
   - Copies `department` → `departments` (preserving IDs via map, generating unique `code`).
   - Copies `category` → `categories`.
   - Copies `admin`, `student`, and unmigrated `legacy_users` → `users` (deduplicated by lowercase email; detects whether `RegistrationNo` is an actual roll number or an institute name).
   - Copies `complaint` → `complaints` (generating `CMP-YYYY-NNNN` ticket numbers and creating an initial `complaint_history` entry for each ticket).
   - Copies `legacy_feedback` → `feedback` and `legacy_notification` → `notifications` using the mapped user/complaint IDs.
5. **Version Tracking:** Logs applied migrations in `schema_migrations` so re-running `migrate.js` is safe and idempotent.

---

## Verification Queries
Run in MySQL Workbench after migration:
```sql
SELECT * FROM schema_migrations;
SELECT r.name AS role, COUNT(u.id) AS user_count FROM roles r LEFT JOIN users u ON u.role_id = r.id GROUP BY r.id;
SELECT status, COUNT(*) AS total FROM complaints GROUP BY status;
SELECT COUNT(*) AS history_entries FROM complaint_history;
```

---

## Rollback & Cleanup Policy
- **Immediate Rollback:** Because legacy tables (`admin`, `student`, `legacy_users`, `category`, `department`, `complaint`, `legacy_feedback`, `legacy_notification`) are **never dropped** during migration, you can revert application code to v1 or restore `backup_before_v2.sql` at any time.
- **Post-Verification Cleanup (Optional, after 7+ days in production):** Once all migrated records are verified, an admin may manually archive/drop `legacy_*` and old singular tables.
