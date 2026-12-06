# Plamani Design System (`DESIGN.md`)

Extracted from Google Stitch Project `projects/17984301853640137880` (**B2B Data Consent Screen** / Design System: **Executive Slate**).

---

## 1. Design System Overview
- **Design System Name:** Executive Slate
- **Color Mode:** Light (`LIGHT`)
- **Primary Brand Color:** `#1A2C5B` (Primary Container) / `#011646` (Primary Deep Navy)
- **Action / Trust Accent:** `#0051D5` (Secondary) / `#0B65D1` (Action Blue used across CTAs & Vendor accents) / `#2563EB` (Override Secondary)
- **Roundness:** `ROUND_EIGHT` (Level 2 Rounded)
- **Fonts:** `Plus Jakarta Sans` (Display & Headlines), `Inter` (Body & Labels)

---

## 2. Exact Hex Color Palette

### Core Brand & Surface Roles (Stitch Theme Tokens)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `primary` | `#011646` | Deep enterprise navy (headers, profile badge icon circle) |
| `onPrimary` | `#FFFFFF` | Text/icons on primary |
| `primaryContainer` | `#1A2C5B` | Deep navy container / brand primary |
| `onPrimaryContainer` | `#8494CA` | Muted indigo on primary container |
| `primaryFixed` | `#DBE1FF` | Avatar tint background (e.g., `VS`, `SH`) |
| `primaryFixedDim` | `#B4C5FD` | Dimmed primary fixed |
| `onPrimaryFixed` | `#031847` | Initials text on `primaryFixed` |
| `onPrimaryFixedVariant` | `#344575` | Secondary text on `primaryFixed` |
| `inversePrimary` | `#B4C5FD` | Inverse primary |
| `secondary` | `#0051D5` | Active filter chip, call icons, secondary accents |
| `onSecondary` | `#FFFFFF` | Text/icons on secondary |
| `secondaryContainer` | `#316BF3` | Active FAB pressed/hover state |
| `onSecondaryContainer` | `#FEFCFF` | Text on secondary container |
| `secondaryFixed` | `#DBE1FF` | Avatar tint (`GC`, `AL`, `DL`, `RP`, `PK`) & service chip fill |
| `secondaryFixedDim` | `#B4C5FF` | Dimmed secondary fixed |
| `onSecondaryFixed` | `#00174B` | Initials & chip text on `secondaryFixed` |
| `onSecondaryFixedVariant` | `#003EA8` | Secondary text on `secondaryFixed` |
| `tertiary` | `#091A2D` | Deep slate tertiary |
| `onTertiary` | `#FFFFFF` | Text on tertiary |
| `tertiaryContainer` | `#1F2F43` | Tertiary container |
| `onTertiaryContainer` | `#8797AF` | Text on tertiary container |
| `tertiaryFixed` | `#D3E4FE` | Avatar tint (`PP`, `NF`, `RP`) |
| `tertiaryFixedDim` | `#B7C8E1` | Dimmed tertiary fixed |
| `onTertiaryFixed` | `#0B1C30` | Initials on `tertiaryFixed` |
| `onTertiaryFixedVariant` | `#38485D` | Variant text on `tertiaryFixed` |

### Surfaces, Canvas & Borders
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `background` | `#F7F9FB` | Base page background |
| `onBackground` | `#191C1E` | Primary text on background |
| `surface` | `#F7F9FB` | Default surface |
| `surfaceBright` | `#F7F9FB` | Bright surface |
| `surfaceDim` | `#D8DADC` | Dimmed surface |
| `surfaceContainerLowest` | `#FFFFFF` | Cards, inputs, main clean canvas, modal sheets |
| `surfaceContainerLow` | `#F2F4F6` | Search bar, permission cards, info boxes, inactive filter chips, form inputs |
| `surfaceContainer` | `#ECEEF0` | Hover/focused subtle container |
| `surfaceContainerHigh` | `#E6E8EA` | Clear search pill background |
| `surfaceContainerHighest` | `#E0E3E5` | Bottom sheet drag handle, highest container |
| `surfaceVariant` | `#E0E3E5` | Surface variant |
| `onSurface` | `#191C1E` | Primary body & title text |
| `onSurfaceVariant` | `#45464F` | Supporting labels, timestamps, secondary icons |
| `outline` | `#757680` | Subtle hints, legal text, chevrons |
| `outlineVariant` | `#C5C6D0` | Subtle borders & dividers |
| `surfaceTint` | `#4C5D8E` | Surface tint |
| `inverseSurface` | `#2D3133` | Toast notification background |
| `inverseOnSurface` | `#EFF1F3` | Toast notification text |

### Semantic & Screen-Specific Hex Extensions (Extracted from Stitch Screens & Guidelines)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `actionBlue` | `#0B65D1` | Primary onboarding CTA (`Agree & Continue`), Vendor detail `Call` button, Hero avatar, Active tab indicator, `Save Vendor` CTA, Permission icons |
| `actionBluePressed` | `#0954B0` | Pressed state for `#0B65D1` |
| `actionBlueTint` | `#E8F1FC` | Circular icon background on Consent screen |
| `accentBlue` | `#2563EB` | Override secondary / focus border glow |
| `accentBluePressed` | `#1D4ED8` | Pressed secondary action |
| `primaryPressed` | `#121F40` | Pressed primary container |
| `neutralCanvas` | `#F8FAFC` | Feature card background on Welcome screen & neutral canvas |
| `borderSubtle` | `#E2E8F0` | Card/button 1px hairline border (`Sign in with Google`, WhatsApp/Share buttons) |
| `slateDark` | `#0F172A` | Onboarding headline text |
| `slateTitle` | `#111827` | Vendor profile title text |
| `slateSubheading` | `#1E293B` | Permission & feature card titles |
| `slateInfo` | `#334155` | Vendor phone & GSTIN info box text |
| `slateBody` | `#475569` | Onboarding intro copy |
| `slateMuted` | `#64748B` | Permission descriptions, company subtitle, uppercase section headers |
| `slateHint` | `#94A3B8` | Encryption footer hint |
| `success` | `#059669` | Emerald success / incoming call arrow (`#16A34A` / `#059669`) |
| `successContainer` | `#ECFDF5` | Success badge tint |
| `warning` | `#D97706` | Warning state |
| `warningContainer` | `#FFFBEB` | Warning badge tint |
| `error` | `#BA1A1A` | Missed call timestamp & icon, Logout button text/CTA, required `*` |
| `onError` | `#FFFFFF` | Text on error CTA |
| `errorContainer` | `#FFDAD6` | Missed filter badge pill & logout button tint |
| `onErrorContainer` | `#93000A` | Missed count badge text (`2`) |
| `scrimOverlay` | `rgba(26, 44, 91, 0.4)` | Bottom sheet backdrop scrim |
| `dialogScrim` | `rgba(0, 0, 0, 0.5)` | Center modal dialog backdrop scrim |
| `splashBg` | `#000000` | Full-bleed Splash screen backdrop |

---

## 3. Typography Scale

| Role | Font Family | Size | Weight | Line Height | Letter Spacing |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `display` | `Plus Jakarta Sans` | `32px` | `700` | `40px` | `-0.02em` (`-0.64`) |
| `headlineLg` | `Plus Jakarta Sans` | `26px` | `700` | `34px` | `-0.015em` (`-0.39`) |
| `headlineMd` | `Plus Jakarta Sans` | `22px` | `600` | `28px` | `-0.01em` (`-0.22`) |
| `headlineSm` | `Plus Jakarta Sans` | `18px` | `600` | `24px` | `-0.005em` (`-0.09`) |
| `bodyLg` | `Inter` | `16px` | `400` | `24px` | `0em` (`0`) |
| `bodyMd` | `Inter` | `14px` | `400` | `20px` | `0em` (`0`) |
| `bodySm` | `Inter` | `12px` | `400` | `16px` | `0.005em` (`0.06`) |
| `labelLg` | `Inter` | `14px` | `600` | `20px` | `0.01em` (`0.14`) |
| `labelMd` | `Inter` | `12px` | `500` | `16px` | `0.01em` (`0.12`) |
| `labelSm` | `Inter` | `10px` | `600` | `14px` | `0.04em` (`0.4`) |

---

## 4. Spacing Units

| Token | Value (rem) | Pixels | Usage |
| :--- | :--- | :--- | :--- |
| `spaceXs` | `0.25rem` | `4px` | Micro gaps, icon-to-text spacing |
| `spaceSm` | `0.5rem` | `8px` | Intra-card control gaps, chip gaps |
| `gutterSm` | `0.75rem` | `12px` | Compact mobile gutters & form spacing |
| `spaceMd` / `gutter` / `margin` | `1rem` | `16px` | Standard horizontal screen padding & card padding |
| `spaceLg` / `marginTablet` | `1.5rem` | `24px` | Section padding, modal & bottom sheet padding |
| `spaceXl` | `2rem` | `32px` | Major vertical section rhythm |

---

## 5. Border Radii

| Token | Value | Pixels | Usage |
| :--- | :--- | :--- | :--- |
| `sm` | `0.25rem` | `4px` | Tiny micro elements |
| `default` | `0.5rem` | `8px` | Inner square icon tiles (`rounded-lg` in Tailwind config = `8px`) |
| `md` | `0.75rem` | `12px` | Buttons, inputs, list cards (`rounded-xl` = `12px`) |
| `lg` | `1rem` | `16px` | Permission cards, feature cards, modal dialogs (`rounded-2xl` = `16px`) |
| `xl` | `1.5rem` | `24px` | Bottom Action Sheets (`rounded-t-3xl` = `24px`) |
| `full` | `9999px` | `9999px` | Avatars, search bar, filter chips, action pills, FAB |

---

## 6. Elevation & Shadows

| Level | CSS Equivalent | React Native Mapping | Usage |
| :--- | :--- | :--- | :--- |
| **Level 0** | None | `elevation: 0` | Base canvas (`#FFFFFF` / `#F7F9FB`) |
| **Level 1** | `0px 1px 3px rgba(26, 44, 91, 0.04), 0px 4px 12px rgba(26, 44, 91, 0.02)` | `shadowColor: '#1A2C5B', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2` | Cards, form inputs, avatar chips |
| **Level 2** | `0px 8px 24px rgba(26, 44, 91, 0.08)` | `shadowColor: '#1A2C5B', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.1, shadowRadius: 14, elevation: 5` | Sticky headers, primary CTA buttons, FAB |
| **Level 3** | `0px 16px 36px rgba(26, 44, 91, 0.14)` | `shadowColor: '#1A2C5B', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.16, shadowRadius: 24, elevation: 10` | Modals (`AddVendorDialog`), bottom sheets (`LogoutSheet`, `GoogleAccountPicker`) |

---

## 7. Screen Inventory & Component Hierarchies (8 Screens)

1. **`Splash Screen - Plamani`** (`b760ac5752c047f097f69d49e778ca3e`)
   - Full-bleed dark/branded splash backdrop (`#000000` / `#011646`) with fade-in animation (`800ms`) and auto-transition after ~1.8s.
   - Displays the Plamani circular Pi monogram emblem, brand title, and enterprise subtitle.
2. **`Data Consent & Permissions - Plamani`** (`fcce1e398f48434bb323ef50d7c5324d`)
   - Pure `#FFFFFF` canvas, centered 80x80 circular Plamani Pi logo, headline `"Your Data, Your Control"`, intro text.
   - 3 rounded (`16px`) `#F7F9FB` permission cards with 48x48 `#E8F1FC` icon circles (`#0B65D1` icons):
     1. **Caller Identification** — *"Identify vendor calls and log call history instantly."*
     2. **Vendor Directory** — *"Sync and manage your trusted B2B contacts securely."*
     3. **App Security** — *"Keep your account secure and ensure smooth performance."*
   - Lock security line: *"Enterprise 256-bit encryption. Your data is strictly proprietary and never sold."*
   - Full-width 56px `#0B65D1` button: `"Agree & Continue ->"` (triggers OS Contacts permission request & advances).
   - Footer links: `"Read our Privacy Policy • How we handle data"`.
3. **`Welcome & Authentication - Plamani`** (`1de71de133734a6a8a82e4ea7820383f`)
   - Pure `#FFFFFF` canvas, centered 96x96 circular Plamani Pi badge with soft shadow.
   - Headline: `"The Smart B2B Vendor Directory."`, subtitle: *"Identify vendors, manage contacts, and track interactions seamlessly."*
   - 3 feature cards (`#F8FAFC`, radius `16px`, padding `16px`) with 48x48 `#DBE1FF` icon circles (`#0B65D1` icons):
     1. **Instant Caller ID**
     2. **Cloud Backup & Sync**
     3. **Secure Vendor Network**
   - Bottom auth button: Full-width 48px white button with `#E2E8F0` 1px border, Google multi-color `G` emblem, `"Sign in with Google"` (opens simulated Google Account Picker bottom sheet).
   - Legal disclaimer + 256-bit AES encryption note.
4. **`Home Dashboard - Plamani`** (`d9a6fdb2ab56455f9a64e1c4a777db3d`)
   - Sticky header (`64px` height, `#FFFFFF`): Left title `"Plamani"` (`headlineLg`), Right 32x32 `#011646` circular profile icon button.
   - Sticky search & filter bar: Pill search input (`44px` height, `#F2F4F6`, placeholder `"Search vendor, company, or item..."`, clear button when non-empty).
   - Horizontal filter chips: `"All"` (active `#0051D5` pill, `#FFFFFF` text) and `"Missed"` with dynamic `#FFDAD6` badge pill (`#93000A` text showing missed count).
   - Grouped `FlashList` sections (`TODAY`, `YESTERDAY`, etc.):
     - Each `VendorRowCard`: 44x44 initials avatar (cycling `secondaryFixed`/`tertiaryFixed`/`primaryFixed`), Vendor Name (`labelLg`), Memory Tag in `#0051D5` (`bodySm`), Call direction icon (`call_received` `#059669` / `call_missed` `#BA1A1A` / `call_made` `#0051D5`) + timestamp (`#BA1A1A` if missed, `#45464F` otherwise), and 40x40 circular quick-call button (`#F2F4F6` fill, `#0051D5` icon).
   - Floating Action Button (FAB): 56x56 circular `#0051D5` button at bottom-right with `+` icon.
   - Empty state when search/filter yields zero results.
5. **`Add New Vendor Dialog - Plamani`** (`3f73fe8f0a1d4c879d1f78291f118690`)
   - Centered modal card (`#FFFFFF`, `16px` radius, `24px` padding) over `rgba(0,0,0,0.5)` scrim.
   - Header: `"Add New Vendor"` + Close (`X`) button.
   - Validated Form (`react-hook-form` + `zod`):
     - `Vendor Name *` (placeholder: `"e.g., Goel CNC Works"`)
     - `Phone Number *` (placeholder: `"+91 98765 43210"`)
     - `Memory Tag (Private to you)` + helper text *"Add a custom name so you never confuse similar vendors."* (placeholder: `"e.g., Noida - mnc"`)
   - Actions: `"Cancel"` text button + `"Save Vendor"` `#0B65D1` button.
6. **`Vendor Profile - Plamani` (`VendorDetailsScreen`)** (`f82755de23cb408cb8f0908a0b52fc24`)
   - Top header: Back arrow (`arrow_back`) left, More options (`more_vert`) right.
   - Hero section: 80x80 circular `#0B65D1` initials avatar, Vendor Name (`headlineMd`), Company Name (`#64748B`), Memory Tag (`#0B65D1`).
   - Service/Capability pill chips (e.g., `CNC Machining`).
   - Info card (`#F2F4F6`, `12px` radius): Phone number (`+91 98765 43210`) & GSTIN (`GSTIN: 07AAAAA0000A1Z5`).
   - 3-button action row: `Call` (`#0B65D1` primary pill), `WhatsApp` (outlined `#E2E8F0` pill), `Share` (outlined `#E2E8F0` pill).
   - `History` tab with active `#0B65D1` bottom underline indicator + `About` tab toggle (or expandable details).
   - Call timeline grouped by `TODAY` / `YESTERDAY` pill badges, showing call icon, time & duration (`10:30 AM • 2m 15s`), inline `add_comment` trigger to add notes, and indented pricing/call notes (`"Discussed pricing for 500 units. Quoted ₹45/pc."`).
7. **`My Profile - Plamani` (`ProfileSettingsScreen`)** (`52c81d2a9bf14805a4713ff5dfe977c8`)
   - Top bar: Back arrow left, Share profile icon right.
   - Centered 96x96 `#DBE1FF` avatar (`PK`), User Full Name (`Pawan Kumar`), subtitle `"Gauri Palace • Manufacturing Industry"` in `#0051D5`.
   - Menu card: `"Edit Profile"` (`#F2F4F6` card, `#FFFFFF` 40x40 icon tile, chevron right).
   - Destructive item: `"Logout"` (`rgba(255, 218, 214, 0.35)` card, `#FFFFFF` 40x40 icon tile, `#BA1A1A` text/icon).
   - Bottom Action Sheet (`LogoutSheet`): Top drag handle (`36x4px`), `"Log out of Plamani?"`, subtitle *"You can sign back in anytime with your Gauri Palace business credentials."*, `"Yes, Log Out"` `#BA1A1A` button + Cancel option.
8. **`Edit Profile - Plamani`** (`79b805e238524b76bb516c7bdb3ee443`)
   - Header: Back arrow left, centered `"Edit Profile"`, spacer right.
   - Centered 80x80 `#DBE1FF` avatar (`PK`).
   - Form fields (`#F2F4F6`, `48px` height, `12px` radius, leading icon):
     - `Full Name`
     - `Company Name`
     - `Phone Number`
     - `GST Number (Optional)`
     - `Services / Capabilities` (helper: *"Add what your business manufactures or supplies."*, interactive removable chips e.g. `CNC Machining` + inline chip adder input).
   - Toast banner (`#011646` fill, `#FFFFFF` text, `check_circle` icon): `"Profile changes saved"`.
   - Sticky bottom CTA: Full-width `48px` `#0051D5` button `"Save Changes"`.
