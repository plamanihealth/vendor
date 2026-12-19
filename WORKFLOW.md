Work inside /Users/pawan/WorkingDir/Projects/manuf/v2 (both `app` and `backend`).

Complete ALL six parts below cleanly, verify everything end-to-end against the local backend (`http://localhost:4000`) and local Postgres (`localhost:51217`), and keep changes strictly scoped to these requirements. Reuse existing theme tokens and keep code modular without unnecessary inline comments.

---

### Part A — Follow-Up Card UI Refinement (`FollowUpRowCard.tsx`)
Refine `FollowUpRowCard.tsx` (and minor list-spacing tweaks in the Follow-Ups tab if needed) so contact-linked and standalone ("Personal note") cards — across BOTH **Active** and **Past** — share the exact same clean, flat, compact layout modeled after the contact-linked card:

1. **Consistent 3-Row Layout (No Bold Note Text in Heading):**
   - **Row 1 — Header (compact single block):**
     - Avatar: ~32–34px circle (initials for contact-linked; soft blue-tinted circle with checklist/note icon for standalone). When the card is selected in multi-select mode (Part C), replace the avatar inside the same circle with a crisp selected checkmark badge (or clean checkbox toggle) so layout width does not shift.
     - Title slot (same bold short-title style for both, `numberOfLines={1}`):
       - Contact-linked: contact name (e.g., `Rahul`), with compact 1-line muted subtitle (`numberOfLines={1}`) only if present.
       - Standalone: fixed short title **`Personal note`** (do NOT place note body text in the bold heading). Skip any redundant subtitle like `"No contact"` so `Personal note` vertically centers with the avatar and saves height.
     - Right-aligned compact time pill (same clock pill style, slightly tighter padding).
   - **Row 2 — Note Body (identical box for both types):**
     - Render note text inside the same full-width note box for BOTH contact-linked and standalone cards in **regular (non-bold)** weight (~13px, readable line height).
     - Allow up to **3 lines** (`numberOfLines={3}`, ellipsis only after 3 lines).
     - Replace the dark nested border + repeated calendar icon with a clean, subtle tinted strip (soft neutral slate/gray fill, ~8px radius, `paddingVertical: 6`, `paddingHorizontal: 10`, NO calendar icon inside so it does not duplicate the clock pill and Calendar toggle button).
     - Hide Row 2 only if a contact-linked follow-up has genuinely empty note text.
   - **Row 3 — Compact Action Row:**
     - Right-aligned single row (~30–32px height, tight gaps so all buttons fit cleanly on ~360px screens with zero wrapping):
       - **Active** contact-linked: Calendar toggle icon button + Edit pencil icon button + `Call` + `Done`.
       - **Active** standalone: Calendar toggle icon button + Edit pencil icon button + `Done` (`Call` hidden).
       - **Past** contact-linked: `Call`.
       - **Past** standalone: omit action row (or avoid leaving an empty dead footer row).
     - Tight top margin (`6–8px`) so there is no dead vertical gap.

2. **Flat, Shadow-Free, Space-Conserving Styling:**
   - Remove ALL shadows (`elevation: 0`, remove `shadowColor`, `shadowOffset`, `shadowOpacity`, `shadowRadius`) on both Active and Past Follow-Up cards.
   - Crisp flat surface: white card background (theme token), `1px` hairline neutral border, ~12px corner radius, slim **3px flush left edge stripe** (`overflow: 'hidden'`, accent color for active, existing overdue semantic tint for overdue, existing completed/green tint for past) instead of a thick detached inner bar.
   - Tighten outer card padding (~10–12px horizontal, ~10px vertical), row gaps (`6–8px`), and list spacing (`8–10px`) while keeping comfortable touch targets.
   - When a card is selected in multi-select mode, apply a subtle tinted border/background highlight using existing theme accent tokens (still zero shadow/elevation).

3. **Normal Card Tap & Edit Behavior (Outside Selection Mode):**
   - Tapping a contact-linked card opens its contact profile; tapping a standalone card does nothing (no ripple/press feedback).
   - Follow-Ups `+` FAB (with bottom scroll clearance), Calendar toggle, Done, and Call stay unchanged.

---

### Part B — `Edit Follow-Up` Dialog Footer Cleanup (`CallNoteDialog.tsx`)
Update `Edit Follow-Up` mode in `CallNoteDialog.tsx`:
- **Remove the bottom `Cancel` button** (it duplicates the top-right `X` close button and sits too close to `Delete`).
- Dismissing without saving still works via top-right **`X`**, tapping outside the dialog, and the Android Back button.
- Footer has two opposing actions only:
  - **Far left:** red **`Delete`** (trash icon + label).
  - **Far right:** blue **`Save Follow-Up`** button.
- **Delete confirmation:** tapping **`Delete`** opens a confirmation dialog (`"Delete follow-up?"` with `Cancel` and `Delete`) before deleting the note and removing any synced phone Calendar event.
- Keep existing validation rules intact (standalone keeps date & time required; contact-linked can still clear date back to timeline-only).

---

### Part C — Follow-Ups Long-Press Multi-Select & Partial Delete
Add contextual long-press multi-select to the Follow-Ups screen (matching the same interaction pattern as the Recover screen in Part E):

1. **Top Bar Modes (Swap the Entire Bar During Selection):**
   - **Normal mode:** unchanged — `[Active N]` `[Past]` on the left; `Clear All` on the right on **Past** only. Ensure `Clear All` also asks for confirmation before deleting all past items.
   - **Selection mode (entered by long-pressing any card):** replace the entire `[Active N] [Past] [Clear All]` bar cleanly (so tabs aren't accidentally tapped mid-selection and nothing crowds on ~360px screens):
     - **On `Past`:** Left = `✕` + `"N selected"`; Right = compact `All` (select-all / clear-all-selection toggle) + red **`Delete`**.
     - **On `Active`:** Left = `✕` + `"N selected"`; Right = compact `All` + **`Done`** + red **`Delete`** (keep compact so all controls fit cleanly on ~360px).
   - Exiting selection mode: tap `✕`, press Android Back button, or complete an action. (Also clear selection automatically if the active tab resets or the selected list becomes empty.)
   - **Discoverability:** show a subtle muted inline hint like `"Long press to select"` under the `Past` header bar only when `Past` has 2+ items (no extra card clutter).

2. **Selection Interaction & Action Behavior:**
   - Long-pressing any card enters selection mode with that card selected.
   - While in selection mode, single-tapping any card (contact-linked or standalone) toggles its selection instead of opening a contact profile, and individual card action buttons (`Call`, `Done`, `Edit`, `Calendar`) are disabled or routed to toggle selection so actions don't fire accidentally.
   - **`Delete` (Past or Active):** show confirmation dialog (`"Delete N past follow-up(s)?"` or `"Delete N follow-up(s)?"` with `Cancel` and `Delete`). On confirm, delete only the selected notes through the existing local SQLite + outbox + backend sync path, remove any synced phone Calendar events for those deleted notes, keep all unselected follow-ups intact, clear selection, and show brief toast/feedback.
   - **`Done` (Active only):** mark all selected active follow-ups complete through the existing local SQLite + outbox + backend sync path, remove any synced Calendar events for those completed items, clear selection, and show brief toast/feedback.

---

### Part D — Replace "Background Caller ID" With "Recover" on Profile Screen
On the user's Profile screen (currently showing `Edit Profile`, `Background Caller ID`, and `Logout`):
- Replace the **`Background Caller ID`** menu row with **`Recover`**.
  - Match the exact same rounded row style, chevron, spacing, and typography as `Edit Profile` and `Logout`.
  - Use a clean restore/history/trash-restore icon inside the white icon box, title **`Recover`**, muted subtitle `Restore or permanently delete contacts`, and an optional compact count badge when soft-deleted contacts exist (`count > 0`).
  - Leave any underlying battery-optimization helper/native utility code untouched rather than deleting it, unless it causes a compile error.
- Tapping **`Recover`** navigates to a new **`RecoverContactsScreen`** registered in the navigation stack.

---

### Part E — Soft Delete, Recover Screen (Long-Press AppBar) & Permanent Delete
First inspect `backend/prisma/schema.prisma`, `contact.routes.ts` / `controller` / `service` / `repository` / `schema`, `app/src/db/database.ts`, `contactRepo.ts`, `outboxRepo.ts`, `SyncManager.ts`, `callLogRepo.ts`, `noteRepo.ts`, and `calendarRepo.ts` to reuse any existing `deletedAt` / `deleted_at` column or soft-delete sync protocol cleanly.

1. **Schema & Backend Soft Delete vs. Permanent Delete:**
   - Ensure `MyContact` has a nullable `deletedAt DateTime?` column (and local SQLite `my_contacts` has nullable `deleted_at`).
     - If missing in Postgres `localhost:51217`, add it safely in `schema.prisma` and apply via `ALTER TABLE "MyContact" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);` followed by `npx prisma db push` (do NOT create any Prisma migration files right now and never run `--force-reset` or `--accept-data-loss`).
   - Support **three distinct contact actions** end-to-end (SQLite + outbox + backend + sync):
     1. **Soft delete** (default when deleting a contact from app UI, e.g., `VendorDetailsScreen` / `VendorRowCard` / controller): sets `deletedAt = now()`, updates `updatedAt`, keeps `MyContact` + linked `ContactNote` and `CallLog` rows intact so recovery restores everything cleanly. Show brief feedback (`"Moved to Recover"`).
     2. **Recover / Restore** (from `RecoverContactsScreen`): clears `deletedAt = null`, updates `updatedAt`, syncs to backend, restores the contact everywhere (lists, search, Caller ID, linked notes/call logs).
     3. **Permanent delete** (from `RecoverContactsScreen` only, after explicit confirmation): hard-deletes the `MyContact` row locally AND on the backend, hard-deletes ONLY its own linked `ContactNote` rows (`contactId = id`, NEVER touching standalone `contactId IS NULL` notes!), deletes any synced Calendar events for those linked notes, and handles `CallLog` links consistently with the schema's existing FK policy.
   - Ensure backend `GET /api/v1/contacts` returns **active contacts only (`deletedAt IS NULL`)**, while `GET /api/v1/contacts/sync` continues returning updated rows **including `deletedAt`** so soft-deleted and recovered states stay synced cleanly across pulls. Ensure a permanently deleted contact cannot silently resurrect on the next sync pull.
   - Update outbox (`outboxRepo.ts` / `SyncManager.ts`) so offline soft-delete, recover, and permanent-delete mutations queue and replay cleanly in order.

2. **`RecoverContactsScreen` & Long-Press AppBar Contextual Actions:**
   - Shows **only soft-deleted contacts** (`deleted_at IS NOT NULL`), sorted newest-deleted first.
   - Clean, flat, shadow-free card styling (contact avatar initials, name, compact phone/company/location subtitle, subtle `"Deleted ..."` metadata).
   - Empty state when no soft-deleted contacts exist (`"No deleted contacts"`), plus a subtle `"Long press to select"` hint when items exist.
   - Normal tap outside selection mode does NOT open `VendorDetailsScreen`.
   - **Long-press multi-select + contextual AppBar:**
     - Normal AppBar: Back button + title **`Recover`**.
     - Long-pressing any contact enters selection mode (avatar switches to checkmark badge / subtle highlight); single-tapping toggles other contacts; Android Back button or `✕` exits selection mode.
     - Contextual AppBar: `✕` + `"N selected"` on left; **`Recover`** action + red **`Delete`** action on right (plus a compact `All` toggle only if it fits cleanly on ~360px screens without crowding).
     - **`Recover`:** restores all selected contacts immediately, clears selection, shows toast/feedback.
     - **`Delete`:** confirmation dialog (`"Permanently delete N contact(s)? This cannot be undone."` with `Cancel` and `Delete permanently`). On confirm, permanently deletes selected contacts + their own linked notes/calendar events, clears selection, shows toast/feedback.

---

### Part F — Zero Search, Zero Lists, Zero Caller ID Popup for Soft-Deleted Contacts
Enforce `deleted_at IS NULL` (and `deletedAt IS NULL` on backend) consistently everywhere active contacts are read:

1. **No Searching & No Active Directory Exposure:**
   - Exclude soft-deleted contacts from:
     - Home screen / main contact directory and search (`useHomeController.ts`: name, phone, company, location, service tags).
     - Contact pickers / duplicate-phone merge lookups (`contactMerge.ts`, `AddVendorDialog.tsx`) — handle cleanly if a user manually creates a contact with the same phone number as a soft-deleted contact (no crash, no silent exposure of the deleted contact).
     - `VendorDetailsScreen` guard (if opened with a soft-deleted contact ID, render a safe fallback or navigate back instead of showing it as active).
     - Follow-Ups (Active & Past) and Call History views: hide follow-ups and call logs linked to a soft-deleted contact without destroying them in DB so recovery brings them back intact (keep standalone `contactId IS NULL` follow-ups completely unaffected!). Also verify how `Active` badge count is computed so hidden follow-ups for soft-deleted contacts don't inflate the badge.

2. **No Caller ID Popup for Soft-Deleted Contacts (Critical Native Audit):**
   - Inspect ALL native Caller ID files in lockstep: `CallerIdOverlayManager.kt`, `CallerIdModule.kt`, `VendorCallScreeningService.kt` (if present), `withNativeCallerId.ts`, and `CallerIdBridge.ts`.
   - Ensure native SQLite fallback (`FROM my_contacts c`) strictly filters **`AND c.deleted_at IS NULL`** (matching the exact column type/format written by `database.ts`).
   - Ensure any native SharedPreferences / in-memory directory cache (`PREFS_VENDOR_DIR`, `MatchedVendor`, synced JSON snapshot pushed from JS) **excludes soft-deleted contacts**, and refresh/sync that native cache immediately after every soft delete, recover, permanent delete, and sync pull.
   - Verify incoming/outgoing `CallScreeningService` and overlay logic show **NO popup** when a soft-deleted contact calls or is called, and do not attach a soft-deleted `contactId` on completed-call logging.
   - Keep `withNativeCallerId.ts` and the actual `android/` Kotlin source files strictly identical.

---

### Constraints
- Do NOT touch or send any requests to production (`https://vendor-api.plamani.com` or prod DB).
- Do NOT create any new Prisma migration files (`backend/prisma/migrations/` stays `0001_init`–`0004_followups_manual_remove_category` only). Never pass `--force-reset` or `--accept-data-loss`.
- Do NOT install new npm packages.
- Do NOT modify `AndroidManifest.xml`, signing configs, keystores, package IDs, app version, or versionCode.
- Do NOT print secrets/tokens in your final report.

---

### Verification & Final Report
1. Run `npx prisma validate`, `npx prisma generate`, `npm run typecheck`, and `npm run build` in `v2/backend`, and `npx tsc --noEmit` in `v2/app` — all must exit 0.
2. Restart the local backend cleanly on port `4000` (if running/changed) and run a live local smoke test against `http://localhost:4000` + `localhost:51217` covering:
   - Contact soft delete → excluded from `GET /api/v1/contacts` (and active search filter), still present in DB/Recover with `deletedAt` set and linked note intact → recover → back in `GET /api/v1/contacts` → soft delete again → permanent delete → contact + its linked note gone while standalone `contactId: null` notes stay untouched.
   - Partial follow-up delete (create 2 standalone notes, delete only 1 via the sync/outbox delete path, confirm the other remains untouched, then clean up).
   - Delete only synthetic test rows so final DB counts match baseline: `User: 1, MyContact: 2, CallLog: 6, ContactNote: 9`.
3. Report back with:
   - Updated files grouped by **Parts A–F**.
   - Exact `FollowUpRowCard.tsx` padding/stripe/height tweaks and confirmation that zero `shadow*` or non-zero `elevation` remain on Active or Past cards.
   - Exact `CallNoteDialog.tsx` footer cleanup and Follow-Ups multi-select top bar behavior.
   - Exact DB/API endpoints added or updated for soft delete, recover, permanent delete, and partial note delete (plus any `schema.prisma` change).
   - Exact native Kotlin files updated (and whether `npx expo run:android` rebuild is required for Caller ID popup filtering).
   - Check and smoke-test results confirming baseline DB row counts (`User: 1, MyContact: 2, CallLog: 6, ContactNote: 9`).
