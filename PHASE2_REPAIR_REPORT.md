# Phase 2 Infrastructure Repair Report — InstiSolve

**Date:** 2026-12-17  
**Scope:** Critical infrastructure tasks only (Task 1: Database Connection, Task 2: API Connectivity, Task 3: Expo Startup).  
**Security:** No credentials or secrets are exposed in this report.

---

## Task 1: Database Connection — **BLOCKED (External Host Unreachable / Credential Mismatch)**

### Inspection & Environment Mapping
- Inspected [backend/config/db.js](file:///c:/Users/PCS/ComplaintApp/backend/config/db.js), [backend/config/env.js](file:///c:/Users/PCS/ComplaintApp/backend/config/env.js), and [backend/.env](file:///c:/Users/PCS/ComplaintApp/backend/.env).
- `backend/config/env.js` maps `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_SSL` from `backend/.env` into the `mysql2/promise` pool in `backend/config/db.js`.
- `backend/.env` currently targets the remote Aiven MySQL host (`mysql-1e808172-haleemajabar792-8c47.e.aivencloud.com:19036`, `DB_SSL=true`), while `DB_PASSWORD` was previously edited to a local password value.

### Verification & Actual Errors Observed
1. **Aiven MySQL Connection Test (`mysql2`):**
   - Result: **FAILED** — `MYSQL_CONNECT_ERR: ENOTFOUND -3008 getaddrinfo ENOTFOUND mysql-1e808172-haleemajabar792-8c47.e.aivencloud.com`.
   - The configured Aiven hostname does not resolve in DNS (service expired/deleted or unreachable).
2. **Promise Pool Crash on DNS Failure (`GET /api/v1/health`):**
   - Calling `db.checkConnection()` (`pool.getConnection()`) when `DB_HOST` fails DNS resolution triggered `RangeError: Maximum call stack size exceeded` at `backend/node_modules/mysql2/lib/promise/pool.js:23` under Node `v24.11.1`.
3. **Local MySQL Availability Check (`127.0.0.1`):**
   - Port probe confirmed local MySQL instances are listening on `127.0.0.1:3306` (`MySQL97`) and `127.0.0.1:3307` (`MySQL80`).
4. **Schema & `SELECT 1` Check:**
   - **Blocked:** Per strict rules (*never guess or replace the actual database password*, *do not run destructive migrations*), `backend/.env` credentials were not guessed or overwritten, so `SELECT 1` and `SHOW TABLES` could not execute against Aiven.
   - **Action Required from User:** Either provide active Aiven MySQL host/credentials in `backend/.env`, or update `backend/.env` to point to local MySQL (`DB_HOST=127.0.0.1`, `DB_PORT=3306` or `3307`, `DB_USER=root`, `DB_PASSWORD=<your_root_password>`, `DB_NAME=complaint_db`, `DB_SSL=false`) and import `backend/database/schema.sql` + `backend/database/seed.sql`.

---

## Task 2: API Connectivity — **FIXED & VERIFIED**

### Inspection & Backup
- Inspected [frontend/config/api.js](file:///c:/Users/PCS/ComplaintApp/frontend/config/api.js) and [frontend/.env](file:///c:/Users/PCS/ComplaintApp/frontend/.env).
- Created backup: [frontend/.env.bak](file:///c:/Users/PCS/ComplaintApp/frontend/.env.bak).
- Detected stale IP in `frontend/.env`: `EXPO_PUBLIC_API_URL=http://10.62.38.37:5000`.
- Verified active laptop IPv4 address via Node `os.networkInterfaces()`: `192.168.2.11` (`Wi-Fi 2`).

### Changes Made
- Updated [frontend/.env](file:///c:/Users/PCS/ComplaintApp/frontend/.env#L13) to:
  ```env
  EXPO_PUBLIC_API_URL=http://192.168.2.11:5000
  ```
- No IPs were hardcoded in `frontend/config/api.js` or any screen files; `frontend/config/api.js` reads `process.env.EXPO_PUBLIC_API_URL` dynamically.

### Verification & Test Results
1. **LAN Reachability (`GET http://192.168.2.11:5000/`):**
   - Result: **PASS** (`200 OK`) — `{"success":true,"name":"InstiSolve Complaint Management System API","version":"2.0.0","apiPrefix":"/api/v1","status":"online"}`.
2. **CORS Check (`Origin: http://localhost:8081` on `http://192.168.2.11:5000/`):**
   - Result: **PASS** (`200 OK`) — `Access-Control-Allow-Origin: http://localhost:8081`, `Access-Control-Allow-Credentials: true`.
3. **Health Endpoint (`GET http://192.168.2.11:5000/api/v1/health`):**
   - Result: **FAIL (Blocked by Task 1)** — crashed in `mysql2/lib/promise/pool.js:23` (`RangeError: Maximum call stack size exceeded`) due to Aiven `ENOTFOUND`.

---

## Task 3: Expo Startup — **VERIFIED**

### Inspection
- **Root Project ([package.json](file:///c:/Users/PCS/ComplaintApp/package.json), [app.json](file:///c:/Users/PCS/ComplaintApp/app.json)):** Contains the unused Expo Router starter template (`"main": "expo-router/entry"`, `app/(tabs)/index.tsx`) and `"start": "node server.js"`.
- **Frontend Project ([frontend/package.json](file:///c:/Users/PCS/ComplaintApp/frontend/package.json), [frontend/app.json](file:///c:/Users/PCS/ComplaintApp/frontend/app.json), [frontend/App.js](file:///c:/Users/PCS/ComplaintApp/frontend/App.js)):** Contains the actual **InstiSolve** application (`"name": "instisolve-mobile"`, `"main": "node_modules/expo/AppEntry.js"`, Expo SDK `54.0.0`).
- Neither project structure was deleted.

### Verification & Correct Startup Command
- Verified `frontend` Expo configuration via `node_modules\expo\bin\cli config --type public`:
  - Confirmed `env: load .env` and `env: export EXPO_PUBLIC_API_URL`.
  - Confirmed `sdkVersion: '54.0.0'`, plugins (`expo-font`, `expo-secure-store`, `expo-notifications`), and `platforms: ['ios', 'android', 'web']`.
  - *(Note: Expo CLI telemetry write to `C:\Users\PCS\.expo\state.json` hit sandbox `EPERM` outside the workspace; this does not affect normal terminal runs.)*
- **Correct Startup Commands:**
  - **Backend (Terminal 1):**
    ```powershell
    cd c:\Users\PCS\ComplaintApp\backend
    npm start
    ```
  - **Frontend / Expo Go (Terminal 2):**
    ```powershell
    cd c:\Users\PCS\ComplaintApp\frontend
    npx expo start -c
    ```
