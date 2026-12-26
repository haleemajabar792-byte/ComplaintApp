# InstiSolve Debug & Stabilization Status

## Priority 1: Database Connection & Truth Check — DONE
- **Root cause found:** `backend/.env` previously pointed to unreachable Aiven MySQL (`ENOTFOUND`), and `mysql2/promise` crashed with `RangeError: Maximum call stack size exceeded` under Node 24 when rejecting.
- **Verified config:** `backend/.env` points to `localhost:3307/complaint_db` (`DB_USER=root`, `DB_SSL=false`, `PORT=5000`). No other runtime file opens a DB connection (only `config/db.js`; legacy `importdump.js`, `database/migrate.js`, `database/seed.js` are standalone CLI scripts).
- **Files changed:** `backend/server.js` (logs `DB connected: host:port/database` and exits non-zero on failure).
- **Verified:** `SELECT 1` returned `[{ ok: 1 }]`; all 15 tables inspected via `DESCRIBE` (`users: 10`, `complaints: 20`, `departments: 9`, `categories: 9`, `complaint_history: 13`, `complaint_responses: 4`, `feedback: 5`, `notifications: 4`, `audit_logs: 5`).
- **Schema mismatch noted for Priority 3 & 4:** `users` lacks `username` column; `complaints.status` enum has `'Forwarded to Department'` while Priority 4 specifies `'Forwarded'`.
- **Assumptions:** Kept callback `mysql2` pool + native `Promise` wrapper in `backend/config/db.js` instead of `mysql2/promise` because `mysql2/promise` triggers a Node 24 stack overflow on connection failure.

## Priority 2: Why Data Was Not Saved — DONE & VERIFIED
- **Root causes found:**
  1. `backend/models/Complaint.js` still inserted `'Submitted'`, updated `'Forwarded to Department'`, sorted with old status names, and derived ticket numbers from `AUTO_INCREMENT` instead of `ticket_sequences`.
  2. Live MySQL `complaint_db` was missing `users.username` (unique) column, `users.email` was `NOT NULL`, and `complaints.status` ENUM still used `'Submitted'` / `'Forwarded to Department'` instead of canonical `'Pending'` / `'Forwarded'`.
  3. Frontend auth screens (`LoginScreen.js`, `RegisterScreen.js`, `AdminLoginScreen.js`) still sent `email` instead of `username`.
  4. An older `node server.js` process was listening on port `5000` with stale code cached in memory.
- **Files changed:** `backend/models/Complaint.js` (switched to `ticket_sequences` and canonical 7 statuses `'Pending'`, `'In Progress'`, `'Forwarded'`, `'Resolved'`, `'Closed'`, `'Rejected'`, `'Reopened'`).
- **Safe DB migration applied (no data dropped):** Added `users.username` (+ backfill + UNIQUE index), made `users.email` nullable, migrated `complaints.status` (`Forwarded to Department` -> `Forwarded`, `Submitted` -> `Pending`) and finalized 7-status ENUM, created `ticket_sequences`.
- **Verified against live MySQL (fresh server on port 5055, test rows deleted afterwards):**
  - Signup: `201` (`Account created. You are signed in.`)
  - Student login: `200` (`hasToken: true`)
  - Create complaint: `201` (`CMP-2026-0021`), confirmed row in `complaints`
  - Admin login: `200` (`Login successful`)
  - Admin status update: `200` (`In Progress`)
  - Admin response: `201`, confirmed 3 rows in `complaint_history` and 1 row in `complaint_responses`.

## Priority 3: Simplify Auth — DONE
- Backend `routes/auth.js`, `routes/admin.js`, `models/User.js` already expect `username` + `password` and auto-login students on signup with a 7-day JWT.
- Updated frontend to match:
  - `frontend/context/AuthContext.js` (sends `{ username, password }`, stores single access token via `expo-secure-store`).
  - `frontend/screens/LoginScreen.js` (username input; removed Verify Email / Forgot Password links).
  - `frontend/screens/RegisterScreen.js` (name, rollNumber, username, password, confirmPassword; calls `useAuth().registerStudent` for direct login).
  - `frontend/screens/admin/AdminLoginScreen.js` (username input; removed self-register invite link).

## Priority 4: Clean Workflow — DONE
- Updated `frontend/theme/theme.js` to match canonical 7 statuses (`Pending`, `In Progress`, `Forwarded`, `Resolved`, `Closed`, `Rejected`, `Reopened`) and exact transition matrix (`Pending -> In Progress|Forwarded|Rejected`, `In Progress -> Forwarded|Resolved|Rejected`, `Forwarded -> In Progress|Resolved`, `Resolved -> Closed|Reopened`, `Reopened -> In Progress`).
- `backend/models/Complaint.js` now generates sequential `CMP-YYYY-NNNN` ticket numbers atomically using `ticket_sequences` (not `AUTO_INCREMENT`).

## Priority 5: Demo Seed Script — DONE & VERIFIED
- Created `backend/scripts/seed.js` and added `"seed": "node scripts/seed.js"` to `backend/package.json`.
- Soft-deletes non-demo rows (zero rows dropped) so demo counts match strictly: **ali sees 4**, **sara sees 2**, **umar sees 6**.
- Verified idempotency by running `npm run seed` twice in a row.

## Priority 6: App Connectivity — DONE
- Backend listens on `0.0.0.0:5000`, prints LAN URLs, CORS allows requests with no `Origin` (Expo Go).
- Frontend reads only `EXPO_PUBLIC_API_URL`, 15s timeout, distinct network/timeout/server error messages, dev URL logging, dev **Server Check** button.
- `.env.example` files and `scripts/windows-firewall.bat` / `.md` exist.

## Priority 7: Final E2E Check — DONE (10/10 PASSED)
- Verified live on fresh server + MySQL `complaint_db`:
  1. `ali` login (`200`) → list (`4`) → create (`201 CMP-2026-0022 Pending`)
  2. `umar` login (`200`) → list (`7`) → status `Pending -> In Progress` (`200`) → add response (`201`)
  3. `ali` detail shows `In Progress`, `history: 3`, `responses: 1`
  4. Illegal transition `In Progress -> Closed` rejected (`400`)
  5. IDOR `ali` reading `sara`'s ticket rejected (`403`)
- Test complaint deleted afterwards; DB remains clean at `ali: 4`, `sara: 2`, `umar: 6`.

## Manual Steps Required
1. Stop any old `node server.js` running on port `5000`, then run `npm start` in `backend/`.
2. Allow inbound TCP `5000` in Windows Firewall (`scripts/windows-firewall.bat` as Administrator) if needed on your phone.
3. Confirm `frontend/.env` has your current Wi-Fi IPv4 (`EXPO_PUBLIC_API_URL=http://192.168.2.11:5000`).
4. Restart Expo with `cd frontend && npx expo start -c`.

## Logout Fix & "Complaint" Wording Cleanup — DONE
- **Logout / 401 hardening:**
  - `frontend/utils/auth.js`: `clearSession()` clears SecureStore keys and legacy AsyncStorage caches (`complaints`, `dashboard`, etc.).
  - `frontend/services/apiClient.js`: added `clearAuthHeader()` and `resetUnauthorizedGuard()`; replaced dead refresh-token retry with single-shot 401 logout handler (no loops).
  - `frontend/context/AuthContext.js`: `logout()` and `handleForceLogout()` call `clearAuthHeader()`, `clearSession()`, and reset `user`/`unreadCount` state so `Navigation.js` immediately switches to `AuthStack` (Android back button cannot return).
  - Confirmed both `ProfileScreen.js` and `admin/SettingsScreen.js` `Alert.alert` confirm callbacks invoke `logout()`.
- **Wording ("Ticket" -> "Complaint"):** Updated `Navigation.js` tabs (`New Complaint`, `My Complaints`), `ComplaintDetailScreen.js`, `MyComplaintsScreen.js`, `SubmitComplaintScreen.js`, `AllComplaintsScreen.js`, `ComplaintDetailAdminScreen.js`, `DashboardScreen.js`, and `DepartmentsScreen.js`. Internal DB/API/style identifiers (`ticketNumber`, `ticket_number`, `styles.ticket`, `styles.ticketNum`) left unchanged.


## Expo Go Push Error & Android Nav Bar Fix — DONE
- **Removed `expo-notifications`:**
  - Deleted `frontend/utils/notifications.js`.
  - Updated `frontend/context/AuthContext.js` (removed `configureNotificationHandler`, `syncPushToken` / `POST /notifications/push-token`, and `triggerLocalNotification`). Kept in-app `unreadCount` + `GET /notifications` badge/list working.
  - Updated `frontend/app.json` (removed `POST_NOTIFICATIONS` permission and `expo-notifications` plugin; added `androidNavigationBar` dark style `#0f1623`).
  - Uninstalled `expo-notifications` (`npm uninstall expo-notifications`).
- **Fixed Android bottom tab bar & safe-area insets:**
  - `frontend/Navigation.js` (`StudentTabs`) and `frontend/screens/admin/AdminTabNavigator.js` (`AdminTabs`) now use `useSafeAreaInsets()` with `height: 60 + insets.bottom`, `paddingBottom: insets.bottom > 0 ? insets.bottom + 6 : 8`, `paddingTop: 6`, `#0f1623` background, and top border.
  - Added `'bottom'` safe-area edge to non-tab stack screens `frontend/screens/NotificationsScreen.js` and `frontend/screens/admin/SettingsScreen.js`.
  - Verified existing `SafeAreaProvider` root wrapper, `SafeAreaView` edges across screens, scroll `paddingBottom` (`24–40`), and `KeyboardAvoidingView` + `keyboardShouldPersistTaps="handled"` on Login, Register, AdminLogin, ForgotPassword, and SubmitComplaint forms.
