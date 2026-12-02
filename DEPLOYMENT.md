# Deployment Guide — GoDaddy cPanel + Remote MySQL + Expo Go

This guide walks through deploying the **InstiSolve Backend** to **GoDaddy cPanel ("Setup Node.js App" / Phusion Passenger)** with **MySQL**, importing the database via **MySQL Workbench**, testing with **Postman**, and connecting the **Expo Go** mobile app.

---

## 1. MySQL Database Setup (GoDaddy cPanel & MySQL Workbench)

### Step A: Create Database & User in GoDaddy cPanel
1. Log in to **GoDaddy cPanel → MySQL® Databases**.
2. Create a database (e.g., `cpaneluser_instisolve`).
3. Create a MySQL user with a strong password and grant **ALL PRIVILEGES** on that database.
4. *(If connecting from your laptop via MySQL Workbench or local Node.js)*:
   - Go to **cPanel → Remote MySQL®**.
   - Add your laptop's public IPv4 address (check via `whatismyip.com`) or `%` temporarily during setup.

### Step B: Connect & Import Schema in MySQL Workbench
1. Open **MySQL Workbench → `+` (New Connection)**.
2. Enter:
   - **Hostname:** `localhost` (on server) or your GoDaddy server IP / domain (remote)
   - **Port:** `3306`
   - **Username / Password:** The MySQL user created in Step A.
3. Open the connection, double-click your schema in the left sidebar to set it as default, then:
   - **File → Run SQL Script...** → select `backend/database/schema.sql` → **Run**.
   - **File → Run SQL Script...** → select `backend/database/seed.sql` → **Run**.
4. Verify in Workbench:
   ```sql
   SHOW TABLES;
   SELECT COUNT(*) FROM complaints; -- should return 20
   ```

*(If upgrading an existing legacy database with old `student`/`admin`/`complaint` tables, run `node database/migrate.js` from `backend/` instead of importing `seed.sql` so existing data is preserved.)*

---

## 2. GoDaddy cPanel Node.js App Setup (Phusion Passenger)

1. Upload or `git pull` the repository onto your GoDaddy account (e.g., `/home/<cpanel_user>/ComplaintApp`).
2. In **cPanel → Setup Node.js App → Create Application**:
   - **Node.js version:** `18.x` or `20.x` (must be `>= 18`).
   - **Application mode:** `Production`.
   - **Application root:** `ComplaintApp/backend` *(IMPORTANT: point to `backend`, NOT the repo root, so cPanel does not install React Native/Expo packages).*
   - **Application URL:** e.g., `api.yourdomain.com` (with **AutoSSL / HTTPS** enabled).
   - **Application startup file:** `server.js`.
3. Click **Create**, then click **Run NPM Install** (installs production dependencies from `backend/package.json` without `nodemon` or `jest`).
4. Add **Environment Variables** in the cPanel Node.js UI (matching `backend/.env.example`):
   ```env
   NODE_ENV=production
   TRUST_PROXY=1
   ENFORCE_HTTPS=true
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=cpaneluser_dbuser
   DB_PASSWORD=your_strong_db_password
   DB_NAME=cpaneluser_instisolve
   DB_SSL=false
   DB_CONNECTION_LIMIT=10
   JWT_ACCESS_SECRET=<64-char-random-hex>
   JWT_REFRESH_SECRET=<64-char-random-hex>
   JWT_ACCESS_EXPIRES_IN=15m
   JWT_REFRESH_EXPIRES_IN=7d
   CORS_ORIGINS=https://yourdomain.com,http://localhost:8081
   SMTP_HOST=mail.yourdomain.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=no-reply@yourdomain.com
   SMTP_PASS=your_email_password
   SMTP_FROM="InstiSolve <no-reply@yourdomain.com>"
   ```
   > **Note:** Do NOT hardcode `PORT` in cPanel if Passenger assigns a socket/port automatically; `backend/server.js` already falls back cleanly to `process.env.PORT || 5000` and detects `PhusionPassenger`.
5. Click **Restart** in cPanel.
6. Verify live health check in a browser:
   ```
   https://api.yourdomain.com/api/v1/health
   ```
   Expected JSON: `{"success":true,"status":"ok","database":"connected",...}`

---

## 3. Testing Endpoints with Postman

1. Import `backend/docs/InstiSolve.postman_collection.json` into **Postman**.
2. Set collection variable `baseUrl`:
   - Local: `http://localhost:5000/api/v1`
   - Production: `https://api.yourdomain.com/api/v1`
3. Run **Health → Health Check** (`200 OK`).
4. Run **Auth → Student Login** (`hassan@student.edu` / `Student@123`) and copy `accessToken` into `{{accessToken}}`.
5. Run **Admin → Admin Login** (`admin@instisolve.com` / `Admin@123`) and copy `accessToken` into `{{adminToken}}`.
6. Test **Student Complaints**, **Admin Queue**, **Forward to Department**, and **Feedback**.

---

## 4. Connecting the Expo App & Running in Expo Go

1. In `frontend/`, install dependencies and verify Expo SDK 54 alignment:
   ```bash
   cd frontend
   npm install
   npx expo install expo-secure-store expo-notifications expo-image-picker expo-document-picker expo-constants
   npx expo install --check
   ```
2. Create `frontend/.env` from `frontend/.env.example`:
   - **Local testing on phone (same Wi-Fi/hotspot):**
     ```env
     EXPO_PUBLIC_API_URL=http://192.168.1.100:5000
     ```
     *(Find your laptop IPv4 via `ipconfig` on Windows.)*
   - **Production against GoDaddy HTTPS API:**
     ```env
     EXPO_PUBLIC_API_URL=https://api.yourdomain.com
     ```
3. Start Expo with cache cleared so `.env` changes take effect:
   ```bash
   npx expo start -c
   ```
4. Scan the QR code with **Expo Go** (Android/iOS).

---

## 5. Troubleshooting Common Errors

| Error | Cause | Fix |
| :--- | :--- | :--- |
| **Network request failed** in Expo Go | `EXPO_PUBLIC_API_URL` still points to `localhost`, phone is on a different Wi-Fi/subnet, or Windows Firewall blocks port 5000. | Set `EXPO_PUBLIC_API_URL` to your laptop LAN IP (`http://192.168.x.x:5000`) or HTTPS domain, restart with `npx expo start -c`, and allow Node.js / port `5000` in Windows Defender Firewall. |
| **502 / 503 on Phusion Passenger (GoDaddy)** | App crashed on startup (missing env var like `JWT_ACCESS_SECRET` in production, wrong Application Root, or `node_modules` missing). | Ensure Application Root is `ComplaintApp/backend`, Startup File is `server.js`, run **NPM Install** in cPanel, set `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (>=16 chars), and check `stderr.log` in `ComplaintApp/backend`. |
| **ECONNREFUSED / Access denied to MySQL** | Wrong `DB_HOST`, `DB_PORT`, `DB_USER`, or laptop IP not whitelisted in cPanel Remote MySQL. | On GoDaddy same-server hosting use `DB_HOST=localhost` and `DB_SSL=false`. For remote access, whitelist your IP in **cPanel → Remote MySQL**. |
| **CORS errors** (on Expo Web or browser) | Origin not listed in `CORS_ORIGINS` when `NODE_ENV=production`. | Add your web origin (e.g., `https://yourdomain.com,http://localhost:8081`) to `CORS_ORIGINS` in cPanel and restart Node app. |
| **Token expired / 401 redirect loop** | Clock skew on server, mismatched `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` across restarts, or old token in storage. | Ensure `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` are fixed strings in `.env` (not ephemeral), then sign out and sign in again. |
| **Image / PDF upload failing** | File > 5MB, unsupported extension, or `backend/uploads` directory not writable on GoDaddy. | Ensure file is JPG/PNG/WEBP/PDF under 5MB and `backend/uploads` has write permissions (`755`). |
| **Expo Go not connecting / stuck on bundle** | Corporate/campus Wi-Fi blocks peer-to-peer Metro port `8081`. | Use a phone mobile hotspot or run `npx expo start --tunnel -c`. |
