Replace our existing `CalendarContract`-based follow-up alert system in `v2/app` with reliable, offline-first native Android `AlarmManager` + `NotificationChannel` alerts, and completely remove the old follow-up Calendar code so there is no dead code, duplicate reminder logic, or unused Calendar permissions left behind.

Keep ALL native additions and removals inside our Expo config plugin (`withNativeCallerId.ts`) and `app.config.ts` so future `expo prebuild` runs preserve everything (do not rely on manual-only edits in `android/`).

Important safeguard — DO NOT remove Caller ID code:
- Keep `CallerIdOverlayManager.kt` (`CALLER_NOTIFICATION_CHANNEL_ID` / "Caller ID Alerts"), `VendorCallScreeningService`, `CallStateReceiver`, and `POST_NOTIFICATIONS` onboarding in `callerIdPermissions.ts` completely intact.

Execute in this order:

### 1. Implement New Native Follow-Up Alarms (via `withNativeCallerId.ts`)
- Manifest permissions:
  * Add `android.permission.RECEIVE_BOOT_COMPLETED` and `android.permission.SCHEDULE_EXACT_ALARM` (keep existing `POST_NOTIFICATIONS`).
  * Do NOT add `USE_EXACT_ALARM` (and check the merged manifest afterward to confirm no dependency adds it).
- Manifest receivers inside `<application>`:
  * `.followup.FollowUpAlarmReceiver` (`android:exported="false"`)
  * `.followup.FollowUpBootReceiver` (`android:enabled="true"`, `android:exported="true"`) with intent filters for `android.intent.action.BOOT_COMPLETED` and `android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED`.
- Add 3 Kotlin files (matching the package/namespace convention used by `CallerIdModule.kt`):
  * `FollowUpAlarmScheduler.kt`:
    - Persist active alarms (`noteId`, `title`, `body`, `triggerAtMs`) as JSON in `SharedPreferences` so reboot/permission broadcasts work without booting React Native or SQLite.
    - Build each `PendingIntent` with `requestCode = 0`, `Intent.data = Uri.parse("plamani://followup/$noteId")`, and `FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE` (prevents `hashCode()` collisions and guarantees clean update/cancel).
    - Skip past timestamps (`triggerAtMs <= System.currentTimeMillis()`).
    - On API 31+, check `alarmManager.canScheduleExactAlarms()`:
      - If true: call `alarmManager.setAlarmClock(...)` (wakes Doze on time when locked/idle).
      - If false: fall back safely to `alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)` so Android 14+ fresh installs never crash with `SecurityException`.
    - Expose `schedule`, `cancel`, `rescheduleAll`, and `canScheduleExactAlarms`.
  * `FollowUpAlarmReceiver.kt`:
    - Remove the fired `noteId` from persisted `SharedPreferences`.
    - Create dedicated channel `plamani_followup_alerts_v1` (`IMPORTANCE_HIGH`, `VISIBILITY_PUBLIC`, sound + vibration) — separate from Caller ID's `CALLER_NOTIFICATION_CHANNEL_ID`.
    - Check `POST_NOTIFICATIONS` permission on API 33+ before calling `NotificationManagerCompat.notify(...)`.
    - Show title/body with `BigTextStyle`, `PRIORITY_HIGH`, `CATEGORY_REMINDER`, `VISIBILITY_PUBLIC`, `setAutoCancel(true)`, and tap `PendingIntent` launching the app with `noteId` extra.
  * `FollowUpBootReceiver.kt`:
    - On `ACTION_BOOT_COMPLETED` or `AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED`, call `FollowUpAlarmScheduler.rescheduleAll(context)` (re-checks `canScheduleExactAlarms()` and drops expired alarms).

### 2. Wire New Bridge Methods & JS/TS Alert Flows
- In `CallerIdModule.kt` and `CallerIdBridge.ts`, add:
  * `scheduleFollowUpAlarm(noteId, title, body, triggerAtMs)`
  * `cancelFollowUpAlarm(noteId)`
  * `canScheduleExactAlarms(): Promise<boolean>`
  * `openExactAlarmSettings(): Promise<void>` (API 31+: `Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM` with `Uri.parse("package:${context.packageName}")`)
  * `hasNotificationPermission(): Promise<boolean>` and `requestNotificationPermission(): Promise<boolean>` (API 33+ `POST_NOTIFICATIONS`).
- In `useVendorStore.ts` and `CallNoteDialog.tsx`:
  * Automatically schedule/update the native alarm whenever a note has a future `followUpAt`: new note (`addCallNote`, `addManualNoteEntry`, `addStandaloneFollowUp`), edit note text on same date, change `followUpAt` (`updateCallNote`), and contact rename (`updateContact`, for notes with future `followUpAt`).
  * Cancel the native alarm on: clearing date (`×`), `deleteNotes`, `markFollowUpsDone`, `clearCompletedFollowUps`, `deleteContacts`, `permanentlyDeleteContacts`, and `clearContactCallLogs`.
  * In `hydrateFromDatabase`, reschedule alarms for all notes with a future `followUpAt` (including backend-synced / cross-device notes).
  * When saving a follow-up in `CallNoteDialog.tsx`:
    - Request `POST_NOTIFICATIONS` on Android 13+ if not yet granted.
    - If `canScheduleExactAlarms()` is false on Android 12+, show a concise non-blocking banner/prompt with a button that calls `openExactAlarmSettings()` (do not force-redirect automatically).

### 3. Remove Previous Follow-Up Calendar Notification Code
First search `v2/app` to verify nothing outside follow-up reminders depends on Calendar APIs, then remove all old follow-up Calendar code cleanly:
- Delete `FollowUpCalendarManager.kt` from `withNativeCallerId.ts` and delete any generated copy inside `android/`.
- Remove `READ_CALENDAR` and `WRITE_CALENDAR` from `withNativeCallerId.ts`, `app.config.ts`, and `AndroidManifest.xml` (if no other feature uses them).
- Remove obsolete Calendar methods from `CallerIdModule.kt` and `CallerIdBridge.ts` (`upsertFollowUpCalendarEvent`, `deleteFollowUpCalendarEvent`, `refreshMappedFollowUpEvent`, `checkCalendarPermission`, `requestCalendarPermissions`, and any Calendar-only types/helpers).
- Remove the `"Sync to phone calendar"` switch, `syncToCalendar`, `initialSyncToCalendar`, and `calendarSyncedNoteIds` from `CallNoteDialog.tsx`, `useVendorController.ts`, `useHomeController.ts`, and simplify `onSave` + all its callers (`handleSaveNote`, `handleSaveFollowUpNote`, etc.) to no longer pass a Calendar sync boolean.
- Remove `syncNoteCalendarState`, `enqueueNoteCalendarTask`, `cleanupCalendarMappings`, and `calendarRepo` (plus any Calendar mapping imports/exports).
- For the old `follow_up_calendar_events` local SQLite table: remove all queries/writes against it, and keep local DB opening/migrations safe for existing installs (either run `DROP TABLE IF EXISTS follow_up_calendar_events;` cleanly in your migration flow or leave existing rows untouched with zero references—do NOT break existing notes/contacts tables).
- Also remove any unused helper text, icons, types, or localization strings referencing phone calendar sync.

### 4. Verify (Do NOT touch `APP_PROFILE=prod` or Play Store AAB)
- Search the repo for any remaining references to `FollowUpCalendarManager`, `CalendarContract`, `READ_CALENDAR`, `WRITE_CALENDAR`, `calendarRepo`, `follow_up_calendar_events`, `syncToCalendar`, `initialSyncToCalendar`, `calendarSyncedNoteIds`, `syncNoteCalendarState`, `enqueueNoteCalendarTask`, `cleanupCalendarMappings`, `refreshMappedFollowUpEvent`, and `"Sync to phone calendar"`, and confirm none remain (except safe legacy DB drop migration if added).
- Run TypeScript check and `:app:compileDebugKotlin`.
- Check the merged debug `AndroidManifest.xml` and confirm `USE_EXACT_ALARM`, `READ_CALENDAR`, and `WRITE_CALENDAR` are absent, while `RECEIVE_BOOT_COMPLETED`, `SCHEDULE_EXACT_ALARM`, `POST_NOTIFICATIONS`, `FollowUpAlarmReceiver`, and `FollowUpBootReceiver` are present.
- Return a concise list of all created, modified, and deleted files, and confirm whether `APP_PROFILE=dev npx expo prebuild --platform android --clean` is required before rebuilding `plamani-dev.apk`.
