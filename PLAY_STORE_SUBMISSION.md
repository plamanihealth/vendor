# Google Play Store Submission Guide — Plamani Vendor (`com.plamani.app`)

Ready-to-copy submission metadata, compliance declarations, Data Safety answers, and demo-video checklist for **Plamani Vendor**.

---

## 1. Store Listing

| Field | Value |
| :--- | :--- |
| **App Name** | `Plamani Vendor` |
| **Package Name** | `com.plamani.app` |
| **Default Language** | English (`en-US` / `en-IN`) |
| **App or Game** | App |
| **Category** | `Business` |
| **Free or Paid** | Free |
| **Support Email** | `support@plamani.com` |
| **Website** | `https://vendor.plamani.com` |
| **App Icon (`512x512`)** | `playstore-assets/app-icon-512x512.png` (RGB, no alpha) |
| **Feature Graphic (`1024x500`)** | `playstore-assets/feature-graphic-1024x500.png` (RGB) |

### Short Description (72 / 80 characters)
```text
B2B vendor directory & live Caller ID with call logs and supplier notes.
```

### Full Description
```text
Plamani Vendor is a dedicated B2B vendor directory and live Caller ID app built for B2B businesses, suppliers, procurement teams, and shop owners. Keep your business suppliers organized separately from your personal phonebook and get instant context before you answer every call.

KEY FEATURES
- Instant B2B Caller ID Overlay: See the calling vendor's name, company, products/services supplied, and your latest follow-up note during incoming and outgoing calls.
- Dedicated Vendor Directory: Organize suppliers by company name, service tags, and memory notes without cluttering your personal contacts.
- Call History & Follow-Up Notes: Track incoming, outgoing, and missed vendor calls in a clean timeline and attach timestamped follow-up notes per call.
- One-Tap Call, WhatsApp & Share: Call or message suppliers on WhatsApp in one tap, or share clean formatted vendor business cards.
- Offline-First Speed & Cloud Sync: Works reliably offline in the field and on shop floors using local SQLite storage and syncs encrypted backups securely over HTTPS when connected.

PRIVACY & PERMISSIONS
Plamani Vendor respects your privacy. Your personal address book stays local on your device and is merged on-device only to display saved contact details alongside vendor records. The app contains no third-party ad networks or behavioral tracking SDKs.
```

---

## 2. App Content, Legal Links & Reviewer Access

| Play Console Section | Value |
| :--- | :--- |
| **Privacy Policy URL** | `https://vendor.plamani.com/privacy` |
| **Account Deletion URL** | `https://vendor.plamani.com/delete-account` |
| **Terms of Service URL** | `https://vendor.plamani.com/terms` |
| **Contains Ads** | **No** (App does not contain ads) |
| **Target Audience** | **18 and over** (B2B commercial use; not designed for children) |
| **News / COVID-19 / Financial / Health** | None apply |

### App Access (Instructions for Google Play Reviewers)
```text
Plamani Vendor uses standard Google Sign-In for account creation and cross-device cloud sync. There are no paywalls, invite codes, or closed-beta restrictions inside the app.

How to review all core features:
1. Launch Plamani Vendor and tap "Sign in with Google" using any standard Google account.
2. On the onboarding permissions screen, tap "Agree & Continue" and grant Contacts, Phone, Call Logs, Default Caller ID & Spam role (Android 10+), and "Display over other apps" permissions.
3. From the Home screen, tap "+" to add a sample vendor (name, phone number, company name, and service tags).
4. Place an incoming or outgoing call with that phone number to observe the live Plamani Caller ID overlay card and the automatically recorded call-history entry.
5. Open the vendor profile to log a follow-up note, filter All/Chat history, or share/call/WhatsApp the vendor.
```

---

## 3. Data Safety Form Reference

- **Does your app collect or share any of the required user data types?** **Yes** (Collects user data for authentication & cloud sync; **shares zero data with third parties**).
- **Is all of the user data collected by your app encrypted in transit?** **Yes** (`HTTPS / TLS` to `https://vendor-api.plamani.com`).
- **Do you provide a way for users to request that their data is deleted?** **Yes** — `https://vendor.plamani.com/delete-account`.

| Data Category | Data Type | Collected | Shared | Purpose | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Personal info** | Name, Email address, User IDs (Google sub), Profile photo | Yes | No | App functionality, Account management | Received from Google Sign-In strictly for auth & sync. Optional user business phone/company/services may identify B2B callers. |
| **Contacts** | Device address book (`READ_CONTACTS`) | No (local only) | No | App functionality | Read locally on-device to merge saved contact name/company/title with vendor cards; full personal address book is never uploaded. |
| **App activity / Device & Call** | Call logs (`READ_CALL_LOG`, `READ_PHONE_STATE`) | Yes (private vendor logs) | No | App functionality (Caller ID & vendor call history) | Only vendor-matched call timestamps, direction, and durations are stored in the user's private vendor log and synced. |
| **User-generated content** | Vendor entries, service tags, call notes | Yes | No | App functionality (Directory & cloud backup) | Stored locally in SQLite and synced over HTTPS to `vendor-api.plamani.com`. |

---

## 4. Sensitive Permissions Declaration (`READ_CALL_LOG`, `READ_PHONE_STATE`, `SYSTEM_ALERT_WINDOW`)

### Play Console Core Functionality Selection
- Select **"Caller ID, spam detection, and/or call blocking"** (and vendor call history logging within the B2B Caller ID app).

### Permissions Justification Text (Copy & Paste)
```text
Plamani Vendor is a dedicated B2B Caller ID and vendor directory application for B2B businesses, suppliers, procurement teams, and shop owners.

1. READ_CALL_LOG & READ_PHONE_STATE (plus Android 10+ CallScreeningService / Default Caller ID Role):
Used strictly to detect incoming and outgoing calls in real time, normalize the caller's phone number to match against the user's saved B2B vendor directory, display the live Caller ID card before the user answers, and accurately record vendor call timestamps, direction (incoming/outgoing/missed), and call durations inside the user's private vendor call log. Non-vendor personal calls are ignored and never uploaded.

2. SYSTEM_ALERT_WINDOW (Display over other apps):
Used exclusively to render the floating Plamani Caller ID card over the native incoming/active call screen so the user can immediately view the supplier's company name, services supplied, and last follow-up note without leaving the call screen.
```

### 30–60s Unlisted YouTube Demo Video Checklist
Record on a physical Android device (portrait mode, visible screen touches enabled if possible):

1. **0:00–0:08 — App Launch & Permissions Flow:**
   - Open **Plamani Vendor** -> show sign-in / permissions consent screen -> grant **Phone**, **Call Logs**, **Contacts**, **Default Caller ID role**, and **Display over other apps** toggle.
2. **0:08–0:20 — Vendor Directory Setup:**
   - Open Home -> tap **Add Vendor (`+`)** -> save a test supplier (e.g., `Rahul Kumar`, `Apex CNC`, phone number, services).
3. **0:20–0:40 — Live Incoming / Outgoing Caller ID Overlay (`SYSTEM_ALERT_WINDOW` + `READ_PHONE_STATE`):**
   - Call the test phone (or dial the saved vendor number) -> clearly show the **Plamani floating Caller ID card** appearing over the native Android call/dialer screen with vendor name, company, service tags, and last note.
4. **0:40–0:55 — Post-Call Log & Follow-Up Note (`READ_CALL_LOG`):**
   - Hang up -> return to **Plamani Vendor** -> show the newly recorded call appearing in **Recents** and inside the vendor's **History** timeline, and attach a quick follow-up note.

---

## 5. Signing & OAuth Fingerprint Reminder

- **Upload Keystore:** `app/credentials/plamani-upload.jks` (gitignored; keep a secure offline backup).
- **Upload Key Alias:** `plamani-upload`
- **Upload Key Certificate (`CN=Plamani Vendor, OU=Engineering, O=Plamani, L=Noida, ST=Uttar Pradesh, C=IN`):**
  - `SHA-1`: `70:43:BE:D1:78:26:56:06:BE:76:09:59:2C:C6:37:2C:14:FD:C1:F6`
  - `SHA-256`: `DC:20:5D:0B:3B:3F:7D:BF:B2:4A:15:D1:22:06:53:9D:FB:23:0C:48:48:53:55:53:5E:85:EC:E1:4A:F7:81:07`
- **Google Sign-In (`DEVELOPER_ERROR` prevention):**
  1. Ensure the **Upload Key SHA-1** above is added to your Android OAuth 2.0 Client (`com.plamani.app`) in Google Cloud Console for direct `.apk` testing.
  2. Once you upload `app-release.aab` to Play Console and Google enables **Play App Signing**, copy the **App signing key certificate SHA-1** from Play Console (**Setup → App integrity → App signing**) and add that SHA-1 to the same Android OAuth 2.0 Client in Google Cloud Console so Play Store downloads can sign in with Google.
