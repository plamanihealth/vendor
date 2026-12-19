Work inside /Users/pawan/WorkingDir/Projects/manuf/v2 (both the backend and the app).

Analyze all relevant files across the Prisma schema, backend API/sync code, local SQLite storage, state management, and UI screens, then implement both features together in one clean pass:

1. Compact Service Tags with Scrollable Popup (for 24–26+ items)
- On the contact/vendor profile screen, display the section title with the total count when there are multiple items (for example, "Services (25)").
- Show only the first 4 tags on the profile card so the preview typically stays within about 2 rows on narrow Android phones, cutting off overly long single tag labels cleanly with an ellipsis.
- When more tags exist beyond the cap, show a tappable "+N more" pill right after them (subtle accent style); hide it when everything fits within the cap.
- Keep neutral pill styling so tags do not compete with Call or WhatsApp buttons, keep items in the order added, and ensure main-screen search still matches hidden tags.
- Tapping "+N more" opens a scrollable bottom sheet or popup dialog (matching existing dialog styling, ~65–70% screen height) showing:
  - Header with title, total item count, quick "Edit" link (if editing already exists on that screen), and close button.
  - A compact search/filter bar when there are 8 or more items so users can quickly check supplies during a call, with a short friendly message when nothing matches.
  - Wrapped, scrollable list of all matching tags handling long labels cleanly on narrow screens.
  - Close via the close button, tapping outside, or the Android back button.
- Check the edit form/dialog for viewing and adding 24–26+ tags and make that section scrollable if it gets cramped, without changing how tags are saved.

2. Backend & Prisma Support for Optional Contact Link (`vendorId`) on Notes
- Update the Prisma schema so `vendorId` (and its contact relation) on `VendorNote` is optional/nullable, keeping `callLogId` optional as well. Keep existing delete behavior for linked contacts so deleting a contact handles its own notes cleanly while standalone notes (`vendorId` is null) stay untouched.
- Create a safe, non-destructive Prisma migration (do not wipe existing data) and regenerate the Prisma client.
- Update backend validation, create/update/delete handlers, list/sync endpoints, and response shapes so notes with `vendorId: null` are supported end-to-end (still strictly scoped to the authenticated user). Verify sync handles server-side updates and deletions for standalone notes properly.

3. App Local Storage, State & Calendar Sync for Standalone Notes
- Update local SQLite storage with a safe migration for existing installs so the contact column on notes accepts null values without losing existing data.
- Store and track standalone notes cleanly in app state separately from per-contact note lists. Skip updating any contact's last-note preview snippet when there is no contact linked.
- Keep offline/online sync working identically for both contact-linked and standalone notes.
- Support existing opt-in one-way Calendar sync for standalone notes using the exact same rules: fixed generic title/description ("Follow-up Pending • Plamani" / "You have a follow-up pending. Please check Plamani."), update only when follow-up time changes, skip text-only edits, and auto-delete the Calendar event + local mapping on Done, delete, toggle off, clear completed, or server-synced completion.

4. Follow-Ups `+` Button, Required Date/Time Rule & Two Update Flows
- Add a clean `+` floating action button on the Follow-Ups tab, positioned so it does not cover the bottom navigation bar or the last card's buttons (add enough bottom scroll padding on the list).
- Creating a follow-up from the `+` button opens the shared note add/edit dialog with note text, follow-up date & time, the optional Calendar toggle, and an optional contact selector (blank by default).
  - Require a follow-up date & time when creating a standalone note (no contact linked) — pre-fill a sensible upcoming rounded time or keep Save disabled with a short inline hint until set — so standalone notes can never become hidden orphans without a contact or a date.
  - Keep date & time optional when creating/editing notes inside a contact's profile.
- Group and render standalone notes cleanly alongside contact notes under the existing date-wise Follow-Ups headers (Overdue, Today, Tomorrow, future date for Active; Today, Yesterday, Earlier for Past) without crashing on missing contact fields. Include standalone notes in any relevant Follow-Ups count badges.
- Handle the two types of updates clearly on Follow-Ups cards (keeping cards compact on ~360px screens):
  - **Contact-linked note (has `vendorId`):**
    - Show the existing compact layout (initials avatar, contact name, subtitle, 2-line note preview, Call, Calendar toggle, Done).
    - Tapping the **card body** opens the contact's profile screen as before.
    - Add a compact, unobtrusive **Edit** action on Active cards so users can quickly edit note text, date/time, or Calendar toggle right from Follow-Ups without navigating away (preserving the contact link).
    - Clearing the date while editing removes it from Active Follow-Ups and deletes any synced Calendar event, while keeping the note inside that contact's timeline.
  - **Standalone note (no `vendorId`):**
    - Show a compact card with a note/checklist icon in the avatar circle, the **note text itself as the bold title** (up to 2 lines), and a quiet subtitle like "Personal note" or "No contact".
    - Hide the **Call** button; keep **Calendar toggle** and **Done** (and offer **Delete** inside the edit dialog).
    - Tapping the **card body** opens the **shared note add/edit dialog** directly.
    - Keep follow-up date & time required when editing a standalone note (do not allow clearing it to blank; prompt the user to mark Done or Delete instead).
    - When marked Done, show it under **Past** so clearing completed items or deleting it removes it cleanly (along with any synced Calendar event).

Constraints & Verification:
- Do not install any new npm packages.
- Do not change AndroidManifest permissions, native Caller ID/Calendar code (unless a small compatibility fix is strictly needed), signing config, keystore, package IDs, or app version and version code.
- Make sure both the Prisma migration and the local SQLite migration safely preserve existing notes and contacts.
- Run TypeScript type checks on both backend and app (plus Prisma schema validation/generation) and fix any errors.

When finished, report back with:
1. Summary of changed files across backend and app (including the Prisma migration and local SQLite migration).
2. Confirmation of how standalone vs. contact-linked creation, editing, date-required validation, Past/delete behavior, and Calendar sync work.
3. Confirmation of service-tag preview capping, search, bottom sheet closing, and edit-form scrolling for small (3–4 tags) and large (25+ tags) lists.
4. TypeScript / Prisma check results, and the exact backend migration/deploy steps needed before testing the updated app on device.
