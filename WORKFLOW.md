Implement **Phase 3 (End-to-End Local SQLite + Transactional Outbox Sync + Native Kotlin/Swift Caller ID)** in `/Users/pawan/WorkingDir/Projects/manuf/v2/app` to connect every screen in Phase 1 to the Phase 2 Express/PostgreSQL backend (`/Users/pawan/WorkingDir/Projects/manuf/v2/backend`, running on `http://localhost:4000/api/v1`).

Inspect the existing backend routes, Prisma schema (`User`, `Vendor`, `CallLog`, `VendorNote`), and DTOs in `v2/backend/src` first so every request payload, UUID, `phoneInt64`, `services` array, and timestamp matches the backend 1:1.

---

### Part 1: Local SQLite Database & Repositories (`src/db/`)
- Install `expo-sqlite`, `expo-secure-store`, and `@react-native-community/netinfo` only if missing from `package.json`.
- Enable SQLite **WAL mode** (`PRAGMA journal_mode = WAL;`) so native Kotlin can read concurrently while React Native writes.
- Initialize idempotent tables (`CREATE TABLE IF NOT EXISTS`) matching all Prisma models plus sync queue state:
  - `user_profile` (local cache of logged-in user + company/profile details)
  - `vendors` (with `UNIQUE`/`INDEX` on `phone_int64` for `<5ms` integer lookup, `services_json`, `last_note_snippet`, `sync_status`: `'SYNCED' | 'PENDING' | 'FAILED'`, `deleted_at`)
  - `call_logs` (`vendor_id`, `direction`, `duration_seconds`, `called_at`, `sync_status`, `deleted_at`)
  - `vendor_notes` (`vendor_id`, `content`, `sync_status`, `deleted_at`)
  - `sync_outbox` (`id`, `entity_type`: `'PROFILE' | 'VENDOR' | 'CALL_LOG' | 'NOTE'`, `entity_id`, `operation`: `'CREATE' | 'UPDATE' | 'DELETE'`, `payload_json`, `created_at`, `retry_count`, `last_error`)
- Build clean repository modules (`profileRepo.ts`, `vendorRepo.ts`, `callLogRepo.ts`, `noteRepo.ts`, `outboxRepo.ts`) so UI screens never execute raw SQL directly.

---

### Part 2: Transactional Outbox Pipeline (`src/sync/SyncManager.ts`)
Every write across the app must execute this atomic local-first flow:
1. Run a single SQLite transaction that updates the local table (`sync_status = 'PENDING'`) AND inserts an event into `sync_outbox`.
2. Immediately update the UI from SQLite (`<16ms`, zero network blocking).
3. Asynchronously trigger `SyncManager.flushOutbox()` in FIFO order against `/api/v1/...` with `Authorization: Bearer <jwt>`.
4. On `2xx`, mark the local record `sync_status = 'SYNCED'` and delete the row from `sync_outbox`. On offline/network errors, leave it `'PENDING'` and auto-retry when `NetInfo` reconnects, app foregrounds (`AppState`), or user pulls to refresh.
5. Implement `SyncManager.pullAll()` (triggered on login, app foreground, and pull-to-refresh) to upsert server data into SQLite **without overwriting** any local row where `sync_status = 'PENDING'`, and refresh the native Caller ID lookup store afterward.

---

### Part 3: Connect Every Section & CRUD Event End-to-End
1. **Auth & My Profile (`AuthContext` + Profile Screen):**
   - Google Sign-In (`POST /api/v1/auth/google`) & session validation (`GET /api/v1/auth/me`) stored in `SecureStore` + `user_profile`.
   - **My Profile Add / Update:** Editing user/company profile details updates `user_profile` locally and queues `PROFILE:UPDATE`.
   - **Logout:** Clears `SecureStore`, wipes local SQLite tables, and clears the native Caller ID store.
2. **Vendors (List, Add, Update, Delete):**
   - **Add / Update / Delete Vendor:** Performs atomic SQLite write + `sync_outbox` event (`VENDOR:CREATE` / `UPDATE` / `DELETE`), and immediately triggers `CallerIdBridge.syncDirectory()` so native caller identification reflects changes right away.
3. **Vendor Notes / Messages (Create, Update, Delete):**
   - **Create / Update / Delete Note:** Updates `vendor_notes` (and updates `vendors.last_note_snippet` for the Caller ID card), queues `NOTE:CREATE` / `UPDATE` / `DELETE`.
4. **Call Logs (Auto-Log Saved Vendor Calls + Manual Log + Delete):**
   - **Android:** When a call completes, normalize the phone number to `phone_int64`, match against SQLite `vendors`, and if matched, automatically insert a `CallLog` (`INCOMING` / `OUTGOING` / `MISSED`, `durationSeconds`, `calledAt`) + queue `CALL_LOG:CREATE`.
   - **iOS & Fallback:** Log calls initiated via the in-app **Call** button and support **Manual "+ Log Call"** entry + `CALL_LOG:DELETE`.

---

### Part 4: Pure Native Lightning-Fast Caller ID (Kotlin & Swift via Expo Config Plugin)
Build a local Expo Config Plugin (`plugins/withNativeCallerId.ts`) registered in `app.json` + a native module bridge (`src/native/CallerIdBridge.ts`) that runs **100% native code (zero JS runtime boot during calls)** and **does nothing if the caller is not in `vendors`**:

1. **Android — Pure Kotlin `CallScreeningService` + Native Floating Card (`<10ms` lookup):**
   - Implement `VendorCallScreeningService.kt` extending `android.telecom.CallScreeningService` and register it in `AndroidManifest.xml` with `android.permission.BIND_SCREENING_SERVICE`, `SYSTEM_ALERT_WINDOW`, `READ_PHONE_STATE`, and `READ_CALL_LOG`.
   - Inside `onScreenCall(callDetails)`:
     - Extract and normalize the incoming phone number to a 64-bit `Long` (`phoneInt64`, stripping `+91`, leading `0`, spaces/dashes).
     - Query the SQLite `vendors` table directly in read-only mode (`SELECT name, company_name, services_json, last_note_snippet FROM vendors WHERE phone_int64 = ? AND deleted_at IS NULL LIMIT 1`).
     - **Always call `respondToCall(callDetails, CallResponse.Builder().build())` immediately** so ringing is never delayed.
     - **If no row matches:** Exit silently and do nothing.
     - **If a vendor matches:** Inflate a lightweight native Android XML/View floating overlay card (`WindowManager` with `TYPE_APPLICATION_OVERLAY`) styled like Truecaller—displaying **Vendor Name**, **Company Name**, **Service Tags**, **Last Note snippet**, and a dismiss (`✕`) button—and register a `TelephonyCallback` (`PhoneStateListener` fallback `< API 31`) to remove the overlay automatically on `CALL_STATE_IDLE`.
   - Expose native helper methods in `CallerIdModule.kt` to check/request `RoleManager.ROLE_CALL_SCREENING` ("Caller ID & Spam App") and `Settings.canDrawOverlays(context)` ("Display over other apps").

2. **iOS — Pure Swift `CallKit` Directory Extension (`0ms` call-time lookup):**
   - Configure a `CXCallDirectoryProvider` App Extension target (`VendorCallDirectoryExtension`) and shared App Group (`group.com.plamani.vendor`) in the Expo Config Plugin.
   - Whenever vendors are added, updated, deleted, or synced, write sorted `(phoneInt64, "Vendor Name • Company")` records into the shared App Group container and call `CXCallDirectoryManager.sharedInstance.reloadExtension(withIdentifier:)`.
   - Inside `CallDirectoryHandler.swift` (`beginRequest(with context:)`), load the sorted `Int64` entries into `context.addIdentificationEntry(withNextSequentialPhoneNumber:label:)` so iOS displays the vendor identity natively on the incoming call screen without saving to Apple Contacts, and does nothing for unknown numbers.

---

### Part 5: UI Polish & Verification
- Add a clean Caller ID setup banner on the Home/Settings screen to grant the Android Caller ID role & overlay permission (or guide iOS users to enable the Call Blocking & Identification toggle).
- Display a subtle sync status indicator for pending offline items.
- Run `npx tsc --noEmit` in `v2/app` and ensure zero TypeScript errors.