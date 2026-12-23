# Interval Log (`v1.5.1`)

A private, offline-first cycle, pelvic pain, and chronic symptom tracker designed for clinical clarity and user discretion.

Crafted by **Lunatide Studio**, Interval Log helps individuals track menstrual and intermenstrual bleeding, localized pelvic pain, systemic chronic pain flares, mood shifts, and complex medication regimens—translating daily logs into structured, physician-ready summaries while keeping 100% of health data encrypted locally on the device.

## What's New

### v1.5.1
- **Gummies Medication Support:** Added `'gummy'` as a first-class route/form and dosage unit (parsing both `gummy` and `gummies`, supporting per-slot overrides and catalog defaults) alongside six gummy catalog entries while keeping `1.4.4`/`1.4.5` vault normalization backward-compatible and lock-screen notifications strictly discreet.
- **Collapsible Medication Schedule Lists:** Each saved regimen medication name now acts as an accessible tap-to-collapse toggle (`>= 44px`, `aria-expanded`, `aria-controls`) with a compact schedule count and next-due/overdue/paused summary chip when collapsed, keeping **Edit**, **Add Schedule**, and **Unpin** as sibling controls and respecting `useReducedMotion()`.
- **Post-Pin Draft Reset:** Pinning a catalog or custom medication via **Pin to Regimen** now immediately clears the add-medication draft inputs (name, dose/unit/quantity, time, cadence, relief, and transient route fields) without disrupting active schedule edit drawers on other items.
- **Optional PIN-Matched AES-256-GCM `.json` Backups:** Added an **Encrypt with App PIN** toggle in **Export → Full Encrypted Vault Backup** that encrypts manual `.json` backups using a fresh per-backup random 16-byte salt and 12-byte IV (without storing the PIN or altering local vault keys), supports plain `.json` export/import, auto-detects backup format on restore, tries active-PIN decryption automatically before prompting, rejects wrong PINs or tampered payloads safely, and re-encrypts restored plain `.json` backups under the active device key.

### v1.5.0
- **Simple Period Calendar Mode (`simple_calendar`):** Non-destructive preset selectable during onboarding and in **Settings → Modular Features & Tracking Focus**. Features a focused month calendar, a single `0–5` flow-heaviness slider (with quick-tap `0–5` buttons), and a minimal 2-button bottom bar (**Export** and **Settings** only) wired to existing exports and theme controls—without ever deleting saved pain, mood, medication, or journal records.
- **Every X Hours Start-Time Clock & Persistent Anchor:** Adds an always-visible **Start Time** (`HH:MM`) picker and **Start Now / Now** quick-set button for **Every X Hours** schedules in both **Add Schedule** and **Edit Schedule**, persisting `startTime`, `intervalHours`, and `anchorTimestampMs` so schedules keep their exact phase across edits and reloads instead of drifting to `Date.now()`.
- **Strictly Discreet Lock-Screen Notifications:** Restores generic lock-screen check-in notifications (`Interval Log` + customizable neutral text on the `Discreet Check-ins` channel)—never exposing medication names, pill counts, or dosages on the lock screen.
- **Optional Android `FLAG_SECURE` Toggle:** Adds a **Prevent Screenshots (Android `FLAG_SECURE`)** toggle inside **Settings → Local Encryption & PIN Lock** wired to an optional native Capacitor bridge (`ScreenSecurity` / `FlagSecure` / `PrivacyScreen`), safely saved encrypted inside the vault.
- **Localization Note:** Spanish, French, and German translations are deferred to `v1.6.0`.

### v1.4.5
- **Per-Slot Dosage & Quantity Overrides:** Split or titrated regimens (for example, Gabapentin `9:00 AM · 1 × 100mg`, `12:30 PM · 2 × 100mg`, `10:30 PM · 3 × 300mg`) now support per-slot **Quantity**, **Strength**, and **Unit** overrides directly in **Add Schedule** and inline **Edit Schedule** without duplicating medication entries.
- **Backward-Compatible Vault Normalization:** Legacy `1.4.4` vaults, string time slots, and schedules without overrides inherit the parent medication's default quantity and strength automatically on read without mutating or wiping existing data.
- **Slot-Aware Quick-Log, Daily Totals & Exports:** Tapping **Log** on a scheduled slot pre-fills that slot's editable time, quantity, and strength; **Saved Active Regimen** cards display scheduled daily totals (e.g., `1,200 mg/day`), and PDF/CSV exports include exact per-entry totals and daily medication summaries.
- **Discreet Lock-Screen Notification Safety:** Updated in `v1.5.0` so all scheduled alerts strictly use generic discreet lock-screen text only.

### v1.4.4
- **Per-Medication Scheduling Inside Saved Active Regimen:** Removed the orphaned standalone time picker above **Log All Daily Treatments** and ensured every `SavedRegimenItem` card always shows **Add Schedule**, **Edit**, and linked schedule chips with `>= 44px` tap targets and visible labels on narrow Android viewports.
- **Smooth Schedule Chip Transitions:** Added smooth enter, exit, and layout animations when adding or deleting timers inside **Saved Active Regimen**.
- **Android Lock-Screen Notifications via Capacitor:** Wired `@capacitor/local-notifications` with Android 13+ (`POST_NOTIFICATIONS`) permission handling, a discreet public lock-screen channel (`interval_log_discreet_alerts`), `allowWhileIdle: true` repeating schedules (`daily`, `weekdays`, `weekends`, plus interval/snooze alerts), and immediate native test alerts.
- **Android Local Downloads via Capacitor Filesystem:** Routed **Download Locally** inside Capacitor Android directly to `Directory.Documents` using `@capacitor/filesystem` (UTF-8 for text/JSON/CSV, base64 for binary PDF/ZIP), showing the saved `Documents/<filename>` confirmation with an optional **Share / Open** button via `@capacitor/share` while keeping the browser `<a download>` fallback and existing Share path intact.

### v1.4.3
- **Regimen-Integrated Reminders & Interval Timers:** Consolidated reminder schedules and interval timers directly into **Saved Active Regimen** cards—supporting multiple scheduled times and interval timers per medication under one unified cadence selection (**Daily**, **Weekdays**, **Weekends**, **Every X Days**, and **Every X Hours**), with duplicate terms like **Daily** and **Every 24h** consolidated.
- **Overdue Timer Hold & Optional Dose-Log Restart:** Due interval timers remain overdue (`+HH:MM:SS`) until acted upon via **Restart Now**, `+15m Snooze`, or pause/dismiss, and logging a dose offers a non-intrusive option to restart a matching active timer while keeping **Qty** and **Time** strictly user-entered/selected.
- **Android Mobile Export Reliability & Capacitor Guardrails:** Improved **Encrypted Vault Backup** and **Encrypted Doctor Export** (PDF and AES-256 CSV ZIP) delivery on Android APKs/WebViews with native Capacitor `Filesystem` + `Share` support, delayed cache cleanup, Web Share fallbacks, and runtime plugin diagnostics.
- **Default System Notification Sounds & Lock-Screen Privacy:** Uses the device/OS/browser's default notification sound with zero bundled audio files or extra permissions, while keeping lock-screen alerts strictly discreet (`Interval Log` + neutral text).
- **Direct GitHub Repository & Releases Links:** Added plain external links to the GitHub repository and [GitHub Releases](https://github.com/Lunatide-Studio/interval_log/releases) in **Settings → About & App Info** and `README.md`.

## Download & Install

- **Android (Direct APK):** Download the latest release APK (`v1.5.1`) from [GitHub Releases](https://github.com/Lunatide-Studio/interval_log/releases) and tap to install.
- **iPhone / iPad (Free Offline App):** Open `lunatide-studio.github.io/interval_log` in Safari, tap the **Share** button, and select **Add to Home Screen** for full-screen offline use with on-device AES-256-GCM encryption.
- **Upgrading from v1.2.1 or earlier (One-Time Note):** Starting in v1.3.0+, Android releases are signed with our permanent Lunatide Studio release certificate so updates install in-place. Before upgrading from v1.2.1 or earlier, open **Export**, save an **Encrypted Vault Backup**, uninstall the old version, install `v1.5.1`, and restore your backup file.

## Core Purpose & Philosophy

- **Privacy by Design:** Zero cloud accounts, zero telemetry, zero external API calls, and zero demographic profiling (no age, sex, or birth date required). All records are encrypted on-device using PBKDF2 + AES-256-GCM behind a memorized PIN with configurable auto-lock grace periods.
- **Discreet Lock-Screen Notifications:** Reminders and interval timers trigger with generic, customizable lock-screen text (`Interval Log: Daily Check-in` by default) and OS/browser default notification sounds—never exposing medication names, dosages, or clinical terms on the lock screen.
- **Unified Medication Schedule & Interval Timers:** Schedule fixed-time reminders (`Daily`, `Weekdays`, `Weekends`, `Every X Days`) or interval timers (`Every X Hours` with sub-daily presets and custom durations) from one unified **Repeat / Cadence** selector, with explicit quantity & time logging, `+15m` snooze, overdue tracking, and optional post-dose-log timer restart prompts.
- **Physician-Ready Encrypted Exports:** Generate password-protected Clinical PDF reports (with `A4` / `US Letter` paper size, `Full Report` / `Compact Summary` layouts, section toggles, custom PDF identifier, and customizable Patient Visit Notes) and AES-256 encrypted CSV ZIP archives, backed by Capacitor native `Filesystem`/`Share` runtime guardrails and diagnostic reporting on Android APKs.

## Release Metadata

- **Current Version:** `v1.5.1` (`versionCode` `10501`)
- **Package Name:** `interval-log` (`com.intervallog.app`)
- **Repository:** [https://github.com/Lunatide-Studio/interval_log](https://github.com/Lunatide-Studio/interval_log)

## Local Development & Verification

```bash
npm install
npm run dev
npx tsc --noEmit && npm run build
```

### Android APK Sync (Capacitor)

When building the Android APK wrapper after updating web assets or Capacitor plugins (`@capacitor/filesystem`, `@capacitor/share`, `@capacitor/local-notifications`), ensure `android/app/build.gradle` (and any CI workflow fallback) sets `versionCode 10501` and `versionName "1.5.1"`, then run:

```bash
npm run build
npx cap sync android
```

To enforce the optional **Prevent Screenshots (Android `FLAG_SECURE`)** toggle on native Android builds, register a Capacitor plugin exposing `ScreenSecurity.setFlagSecure({ enabled })`, `FlagSecure.setEnabled({ enabled })`, or `PrivacyScreen.enable()` / `disable()`.

Android 13+ (`POST_NOTIFICATIONS`) permission is requested automatically when testing or enabling discreet lock-screen alerts. Alerts are delivered on the `interval_log_discreet_alerts` channel (`Discreet Check-ins`, default system sound, no bundled audio files) with generic text only.
