# Railway `Cannot find module 'winston'` Dependency Fix Report

**Date:** 2026-12-18  
**Error Fixed:** `Error: Cannot find module 'winston'` (Require stack: `/app/backend/utils/logger.js` → `/app/backend/server.js` → `/app/server.js`)

---

## 1. Root Cause Analysis

1. **Which `package.json` Railway Uses:**
   - The require stack begins at `/app/server.js`, confirming Railway deploys from the **repository root (`/app`)** using the root [package.json](file:///c:/Users/PCS/ComplaintApp/package.json) and root [package-lock.json](file:///c:/Users/PCS/ComplaintApp/package-lock.json).
2. **Railway Build & Start Commands:**
   - No `railway.json`, `railway.toml`, `nixpacks.toml`, or `Procfile` exists in the repository, so Railway defaults to:
     - **Build:** `npm ci` / `npm install` at `/app` (installing only root `package.json` dependencies into `/app/node_modules`).
     - **Start:** `npm start` (`node server.js`), which executes `require('./backend/server.js')`.
3. **Why `winston` Was Missing:**
   - `winston` (`^3.17.0`) and 6 other v2.0 backend runtime dependencies (`express-rate-limit`, `express-validator`, `helmet`, `morgan`, `multer`, `nodemailer`) were declared in [backend/package.json](file:///c:/Users/PCS/ComplaintApp/backend/package.json) and [backend/package-lock.json](file:///c:/Users/PCS/ComplaintApp/backend/package-lock.json), **not** in the root `package.json` / `package-lock.json`.
   - Because Railway never runs `npm install` inside `/app/backend/`, `/app/backend/node_modules` did not exist in the container, and `/app/node_modules` lacked `winston` and those 6 backend packages.

---

## 2. Fix Applied

- Added the missing backend runtime dependencies (matching `backend/package.json` versions) to root [package.json](file:///c:/Users/PCS/ComplaintApp/package.json):
  - `express-rate-limit@^7.5.0`
  - `express-validator@^7.2.1`
  - `helmet@^8.1.0`
  - `morgan@^1.10.0`
  - `multer@^1.4.5-lts.2`
  - `nodemailer@^6.10.0`
  - `winston@^3.17.0`
- Ran `npm install` at the repository root to update root [package-lock.json](file:///c:/Users/PCS/ComplaintApp/package-lock.json) and `node_modules/`.
- Did **not** modify `backend/package.json`, `backend/package-lock.json`, database config, or frontend screens.

---

## 3. Verification Results

- **`winston` resolution from root:** `C:\Users\PCS\ComplaintApp\node_modules\winston\lib\winston.js`
- **`node --check server.js`:** Passed (exit code `0`)
- **`require('./backend/utils/logger')`:** Loaded and logged `logger ok`
- **`require('./backend/app')`:** Loaded Express application (`function`) without missing module errors
- **Root `package-lock.json`:** Confirmed `"winston": "^3.17.0"` recorded

---

## 4. Deployment Note for Railway

- **Files to Commit & Push:** `package.json`, `package-lock.json`, and `WINSTON_DEPENDENCY_FIX.md` (currently uncommitted on top of `85e1acc`).
- **GitHub Commit to Deploy:** Commit these changes and push to your Railway-connected branch so Railway deploys the **new commit** (current `HEAD` `85e1acc` does not yet contain this fix).
- **Optional Long-Term Optimization:** In Railway Service Settings, you can set **Root Directory** to `backend` so Railway installs only `backend/package.json` without Expo/React Native packages.
