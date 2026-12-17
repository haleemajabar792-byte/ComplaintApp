# Debug Audit Report — InstiSolve (Expo Go + Express + MySQL)

**Audit Date:** 2026-12-17  
**Mode:** Read-only code & configuration inspection (no code modified, no packages installed).  
**Antigravity Skills Checked:** Reviewed available skills (`agy-customizations`, `antigravity-guide`, `automation`, `conversations`, `generative_ui`, `mcp-app-development`, `migrate-agent-settings`, `migrate-workflows`, `plugin`, `run-workflow`, `swarm_monitor`, `swarm_pane`, `ui-plugin-navigation`); none are required for a static codebase audit.

---

## 1. Root-Cause Findings (Why Login, DB Saves & Screens Are Failing)

### Critical Issues

| # | Issue & Symptom | Root Cause (Verified in Files) | Exact File(s) Responsible |
| :-: | :--- | :--- | :--- |
| **C1** | **Login & DB writes fail (`ER_ACCESS_DENIED_ERROR`)** | `backend/.env` sets `DB_PASSWORD=Root@1234` (a local MySQL password) against the remote Aiven cloud host `mysql-1e808172-haleemajabar792-8c47.e.aivencloud.com:19036` (`DB_USER=avnadmin`, `DB_NAME=defaultdb`, `DB_SSL=true`). Every MySQL query fails authentication, breaking login, registration, and complaint saving. | [backend/.env](file:///c:/Users/PCS/ComplaintApp/backend/.env#L1-L8) |
| **C2** | **Expo Go cannot reach backend (`Network Error`)** | `frontend/.env` hardcodes `EXPO_PUBLIC_API_URL=http://10.62.38.37:5000`, but the laptop's active Wi-Fi IPv4 address is `192.168.2.11`. All requests from Expo Go time out or fail before reaching Express. | [frontend/.env](file:///c:/Users/PCS/ComplaintApp/frontend/.env#L13), [frontend/config/api.js](file:///c:/Users/PCS/ComplaintApp/frontend/config/api.js#L7-L23) |
| **C3** | **All app screens appear missing / inaccessible when started from root** | The repo root still contains the unused Expo Router starter template (`app/`, `components/`, `constants/`, `hooks/`, root `package.json` with `"main": "expo-router/entry"` and `"start": "node server.js"`), while the real app is in `frontend/`. Running Expo from the root loads the blank starter template instead of `frontend/App.js`. | [package.json](file:///c:/Users/PCS/ComplaintApp/package.json#L1-L13), [app/_layout.tsx](file:///c:/Users/PCS/ComplaintApp/app/_layout.tsx) |
| **C4** | **Schema mismatch if DB was not migrated to v2.0** | `backend/models/*` query normalized v2 tables (`users`, `roles`, `complaints`, `categories`, `departments`), whereas the legacy `defaultdb` dump used singular tables (`student`, `admin`, `complaint`, `category`, `department`). Until `backend/database/migrate.js` or `schema.sql` + `seed.sql` is applied to the target DB, queries throw `ER_NO_SUCH_TABLE`. | [backend/database/schema.sql](file:///c:/Users/PCS/ComplaintApp/backend/database/schema.sql), [backend/database/migrate.js](file:///c:/Users/PCS/ComplaintApp/backend/database/migrate.js), [backend/models/User.js](file:///c:/Users/PCS/ComplaintApp/backend/models/User.js) |

---

### High Issues

| # | Issue & Symptom | Root Cause (Verified in Files) | Exact File(s) Responsible |
| :-: | :--- | :--- | :--- |
| **H1** | **Admin notification tap fails to open `ComplaintDetailAdmin`** | `AdminNotifications` is registered at the root `Stack.Navigator` level in `AdminTabNavigator.js`, while `Complaints` (`ComplaintsStack`) is nested inside `AdminTabs`. Calling `navigation.navigate('Complaints', { screen: 'ComplaintDetailAdmin', ... })` directly without targeting `'AdminTabs'` can fail to resolve the nested navigator. | [frontend/screens/NotificationsScreen.js](file:///c:/Users/PCS/ComplaintApp/frontend/screens/NotificationsScreen.js#L79-L83), [frontend/screens/admin/AdminTabNavigator.js](file:///c:/Users/PCS/ComplaintApp/frontend/screens/admin/AdminTabNavigator.js#L82-L90) |
| **H2** | **Complaint attachment upload (`FormData`) fragile on Axios 1.x / Web** | `SubmitComplaintScreen.js` manually forces `headers: { 'Content-Type': 'multipart/form-data' }` without a boundary string, which can prevent `multer` from parsing uploads cleanly in Axios 1.x, and passing `{ uri, name, type }` fails on Expo Web (requires `File`/`Blob`). | [frontend/screens/SubmitComplaintScreen.js](file:///c:/Users/PCS/ComplaintApp/frontend/screens/SubmitComplaintScreen.js#L139-L150) |
| **H3** | **Registration discards returned auth tokens & SMTP is unconfigured** | `RegisterScreen.js` calls `apiClient.post('/auth/register')` directly instead of `useAuth().registerStudent()`, discarding the returned `accessToken`/`refreshToken` instead of saving the session. Additionally, `backend/.env` omits `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS`, so verification/reset emails only work in `devOtp` log mode. | [frontend/screens/RegisterScreen.js](file:///c:/Users/PCS/ComplaintApp/frontend/screens/RegisterScreen.js#L78-L94), [backend/.env](file:///c:/Users/PCS/ComplaintApp/backend/.env) |

---

### Medium & Low Issues

| # | Severity | Issue & Root Cause | Exact File(s) Responsible |
| :-: | :-: | :--- | :--- |
| **M1** | **Medium** | `backend/.env` defines only `JWT_SECRET` (not separate `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`) and omits `NODE_ENV` and `CORS_ORIGINS`. `config/env.js` falls back to using the same secret for both token types. | [backend/.env](file:///c:/Users/PCS/ComplaintApp/backend/.env#L6), [backend/config/env.js](file:///c:/Users/PCS/ComplaintApp/backend/config/env.js#L48-L52) |
| **M2** | **Medium** | `AuthContext.js` uses `user?.id` as the effect dependency for `syncPushToken` and `refreshUnreadCount` while omitting those functions from the dependency array, and `refreshUnreadCount` triggers a local notification only on manual/mount refresh rather than background polling. | [frontend/context/AuthContext.js](file:///c:/Users/PCS/ComplaintApp/frontend/context/AuthContext.js#L82-L87) |
| **L1** | **Low** | Dead/legacy template files at repo root (`app/`, `components/`, `constants/`, `hooks/`, `scripts/reset-project.js`) and `backend/scripts/fix-ali-account.js` / `backend/importdump.js` create confusion about the active app entry point. | [app/_layout.tsx](file:///c:/Users/PCS/ComplaintApp/app/_layout.tsx), [backend/scripts/fix-ali-account.js](file:///c:/Users/PCS/ComplaintApp/backend/scripts/fix-ali-account.js) |

---

## 2. Files Requiring Modification & Why

1. **[backend/.env](file:///c:/Users/PCS/ComplaintApp/backend/.env)** *(Config — Critical)*: Set valid MySQL credentials (either matching local MySQL `127.0.0.1:3306/3307` or valid Aiven credentials), add `NODE_ENV=development`, and set distinct `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`.
2. **[frontend/.env](file:///c:/Users/PCS/ComplaintApp/frontend/.env)** *(Config — Critical)*: Update `EXPO_PUBLIC_API_URL` from `http://10.62.38.37:5000` to the active LAN IP (`http://192.168.2.11:5000`) or live HTTPS domain, then restart Expo with `npx expo start -c`.
3. **[frontend/screens/NotificationsScreen.js](file:///c:/Users/PCS/ComplaintApp/frontend/screens/NotificationsScreen.js)** *(Code — High)*: Fix admin notification navigation to `navigation.navigate('AdminTabs', { screen: 'Complaints', params: { screen: 'ComplaintDetailAdmin', params: { complaintId: item.complaint_id } } })`.
4. **[frontend/screens/SubmitComplaintScreen.js](file:///c:/Users/PCS/ComplaintApp/frontend/screens/SubmitComplaintScreen.js)** *(Code — High)*: Let Axios auto-set the multipart boundary (or use `fetch` / `transformRequest` for `FormData`) so `multer` receives attachments reliably across iOS/Android/Web.
5. **[frontend/screens/RegisterScreen.js](file:///c:/Users/PCS/ComplaintApp/frontend/screens/RegisterScreen.js)** *(Code — High)*: Use `useAuth().registerStudent()` or persist tokens cleanly if auto-login after registration is desired, and clarify OTP verification flow.
6. **Root template cleanup** *(Repo structure — Low)*: Archive or remove unused root `app/`, `components/`, `constants/`, `hooks/` (or document clearly that all frontend commands run inside `frontend/`).

---

## 3. Prioritized Repair Plan (Do Not Execute Until Approved)

1. **Step 1 (Unblock DB & Auth — Critical):** Fix `backend/.env` database credentials (`C1`), verify `GET /api/v1/health` returns `database: "connected"`, and run `npm run db:migrate` / `npm run db:seed` (or import `schema.sql` + `seed.sql`) so v2 tables exist (`C4`).
2. **Step 2 (Unblock Expo Go Networking — Critical):** Update `frontend/.env` `EXPO_PUBLIC_API_URL` to `http://192.168.2.11:5000` (`C2`) and always launch Expo from `frontend/` (`C3`).
3. **Step 3 (Fix Navigation & Upload Bugs — High):** Patch admin notification nested navigation in `NotificationsScreen.js` (`H1`), fix Axios `FormData` multipart boundary handling in `SubmitComplaintScreen.js` (`H2`), and align `RegisterScreen.js` session handling (`H3`).
4. **Step 4 (Hardening & Verification — Medium/Low):** Split `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` in `backend/.env` (`M1`), run `npm test` in `backend/`, and test end-to-end Student + Admin flows in Expo Go.
