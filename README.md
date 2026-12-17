# Interval Log

**v1.4.2** — A private, offline-first cycle, pelvic pain, and chronic symptom tracker designed for clinical clarity and user discretion.

Crafted by **Lunatide Studio**, Interval Log helps individuals track menstrual and intermenstrual bleeding, localized pelvic pain, systemic chronic pain flares, mood/PMDD shifts, body weight trends, and complex medication regimens—translating daily logs into structured, physician-ready summaries while keeping **100% of health data encrypted locally on the device**.

---

## Changelog (v1.4.2+)

### v1.4.2
- **Single Unified Cadence Selection:** Replaced the top-level two-button split (`Clock Time` vs. `Interval Timer`) with one unified cadence selection (**Daily**, **Weekdays**, **Weekends**, **Every X Days**, and **Every X Hours**), deduplicating overlapping terms like **Daily** and **Every 24h**.
- **Strict User-Entered Qty & Time:** Kept **Qty** and **Time** strictly user-entered or user-selected without automatic derivation or overwriting.
- **Unified Next-Due Engine & Overdue State:** Consolidated fixed-time and interval timer scheduling, snoozes (`+15m Snooze`), manual **Restart Now**, and trigger tracking so due timers hold in an overdue state (`+HH:MM:SS`) until acted upon rather than silently auto-advancing.
- **Optional Dose-Log Timer Restart:** Added a non-intrusive option to restart a matching active interval timer when logging a dose.
- **Native System Sounds & Lock-Screen Privacy:** Uses the device/OS/browser's default system notification sound with no extra audio downloads, no bundled audio files, and no new permissions, while keeping lock-screen alerts strictly discreet (`Interval Log` + neutral text).
- **About & App Info Link:** Added a plain external link to the GitHub repository (`https://github.com/Lunatide-Studio/interval_log`) and releases in **Settings → About & App Info**.

*(Continue adding dated/versioned entries under this `## Changelog (v1.4.2+)` section for future releases.)*

---

## Download & Install

- **Android (Direct APK):** Download `Interval-Log-latest.apk` (or the latest release APK) from [GitHub Releases](https://github.com/Lunatide-Studio/interval_log/releases) and tap to install.
- **iPhone / iPad (Free Offline App):** Open [`lunatide-studio.github.io/interval_log`](https://lunatide-studio.github.io/interval_log) in Safari, tap the **Share** button, and select **Add to Home Screen** for full-screen offline use with on-device AES-256-GCM encryption.
- **Upgrading from v1.2.1 or earlier to v1.3.4+ (One-Time Note):** Starting in v1.3.0+, Android releases are signed with our permanent Lunatide Studio release certificate so all future updates install seamlessly in-place. Before upgrading from v1.2.1 or earlier, open **Export**, save an **Encrypted Local Backup**, uninstall the old version, install the latest release, and restore your backup file.

---

## Core Purpose & Philosophy

- **Privacy by Design:** Zero cloud accounts, zero telemetry, zero external API calls, and zero demographic profiling (no age, sex, or birth date required). All records are encrypted on-device using **PBKDF2 + AES-256-GCM** and protected behind a memorized PIN with a **2-minute inactivity auto-lock**, instant lock on backgrounding, and a **1-tap quick-lock** button.
- **Modular Feature & Tracking Focus:** Tailor the app to how you log today—choose a tracking focus preset (**Full Clinical Suite**, **Simple Cycle Log**, or **Pain & Meds Focus**) during setup or switch anytime, toggle individual tabs and sub-sections on or off without losing underlying data, and navigate collapsible **Settings** cards.
- **Guided Navigation Walk-Through:** Automatically introduces core tabs and workflows on first vault creation or after updating to v1.4.2, and remains accessible anytime under **Settings → About & App Info → View Navigation Walk-Through**.
- **Discreet Aesthetics & Optional Supporter Themes:** Styled with an understated name, an abstract lunar-and-wave emblem, neutral lock-screen reminders, **Light & Dark Mode**, and **24 color palettes** (**8 free starter palettes** across all color families—Sage, Teal, Ocean, Lavender, Berry, Coral, Amber, Slate—with Balanced intensity free for everyone, plus **16 Supporter palettes** and Subtle/Vibrant intensities unlockable via an **offline SHA-256-verified Supporter Passkey**). Includes an opt-in **Confidential Provider Safety Note** hidden from dashboards and standard exports, included in password-protected Doctor PDFs only when explicitly selected.
- **Clinically Grounded Insights:** Daily logs are analyzed locally against established medical frameworks—including **FIGO** menstrual & abnormal uterine bleeding guidelines (AUB-IMB), **DSM-5 / DRSP** criteria (PMDD), **ACOG / ESHRE** symptom clusters (Endometriosis & Adenomyosis), **2026 International PMOS** (formerly PCOS) criteria, **ICHD-3** (Catamenial Migraine), and **SF-MPQ / WPI** pain standards.
- **Physician-Ready Exports:** Generates **password-protected PDF reports**, structured **CSV spreadsheets**, and **encrypted local `.json` vault backups** for seamless device transfers or sharing during medical appointments.

---

## Key Features

### Bleeding & Cycle Tracking
- **Quantitative Flow & Cycle Context:** Log pads, tampons, and menstrual cup/disc volume (in mL), clot/flooding/postcoital flags, cycle regularity monitoring, and a **Menstrual Period vs. Between Cycles / Unscheduled** context toggle so breakthrough bleeding never skews cycle lengths while feeding into FIGO AUB-IMB screening.
- **Bulk Log Cycle Days:** Quickly log multi-day cycle stretches using **3d / 5d / 7d** presets and **Uniform**, **Taper**, or **Irregular** flow patterns without overwriting existing daily records.

### Dual Body Pain Mapping & Systemic Flares
- **Pelvic & Full-Body Pain Maps:** Interactive front/back pelvic pain map paired with a progressive, collapsible full-body pain map (**Widespread Pain Index** regions), standardized pain-quality descriptors, and associated/post-bleed pelvic symptoms.

### Mood, Hormone Clues & Weight Trends
- **Mood & DRSP Check-Ins:** Daily affective symptom check-ins alongside hormonal, metabolic, and vasomotor tags.
- **Weight Trends Card:** Tracks daily logged weight alongside a 7-day rolling average, flare-day highlights, and a privacy blur toggle for discreet viewing.

### Interactive Analytics Charts (Insights)
- **Exact Tooltips:** Hover, touch, or keyboard-navigate across the **Cycle Timeline**, **Cycle Comparison**, and **Weight Trends** charts to inspect exact dates, values, cycle lengths, pain scores, DRSP scores, and bleeding volumes.
- **Pan & Zoom Controls:** Inspect custom intervals using quick range presets (`14D`, `30D`, `90D`, `All`), `Zoom In / Zoom Out` controls, cycle/day step buttons, an interactive timeline scrubber, `Ctrl`/`Cmd` + scroll wheel zoom, and horizontal trackpad/touch swipe panning.
- **Interactive Legend Toggles:** Click any legend item to dynamically show or hide individual data series (such as phase shading, bleeding volume, pain, DRSP mood, reference lines, daily weight points, 7-day averages, or flare halos).

### Chronic-Illness Medication & Regimen Manager
- **255 Standardized Therapies + Custom Entries:** Bundled offline reference library spanning hormonal treatments, heavy bleeding, pelvic pain, chronic pain/migraines, PMDD/mood, fertility, vitamins/supplements, IV infusions/biologics, dysautonomia/MCAS, GI/nausea rescue, metabolic/GLP-1 therapies, asthma inhalers/nebulizers, and cholesterol/lipid therapies—plus unlimited custom entries.
- **Saved Active Regimen with Inline Editing:** Pin active treatments and edit their name, dosage amount/unit, category, route, and daily/interval/cyclic cadence directly without altering historical daily logs.
- **1-Tap Quick Dose Logging & Collapsible Logged Doses:** Log doses in one tap from your saved regimen or recent 14-day history with quick time offsets, time-since-last-dose tracking, breakthrough (PRN) tagging, symptom relief scoring, and a collapsible **Logged Doses** list.
- **Consolidated Reminders & Interval Timers:** Schedule reminders and interval timers under one cadence selection (**Daily**, **Weekdays**, **Weekends**, **Every X Days**, and **Every X Hours**) with quick presets, `+15m Snooze`, manual **Restart Now** (keeping unacknowledged timers overdue until acted on), an optional post-dose-log timer restart prompt, default device/browser system alert sounds with no extra permissions or downloaded audio files, and neutral lock-screen copy.

### Discreet Provider Safety Notes
- Collapsed, low-visibility journal notes for documenting care interference or home safety concerns, exported exclusively when explicitly opted into a password-protected Doctor PDF.

---

## Local Development & Mobile Builds

### Prerequisites
- **Node.js** (v20+)
- **Java / JDK 21** (required for Android Gradle builds)
- **Capacitor CLI** (for iOS and Android native builds)

### Run Web Preview Locally

```bash
npm install --legacy-peer-deps
npm run dev