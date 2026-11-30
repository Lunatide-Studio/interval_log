# Interval Log

**A private, offline-first cycle, pelvic pain, and chronic symptom tracker designed for clinical clarity and user discretion.**

Crafted by **Lunatide Studio**, Interval Log helps individuals track menstrual and intermenstrual bleeding, localized pelvic pain, systemic chronic pain flares, mood shifts, and complex medication regimens—translating daily logs into structured, physician-ready summaries while keeping 100% of health data encrypted locally on the device.

---

## Download & Install

* **Android (Direct APK):** Download [`Interval-Log-latest.apk`](https://github.com/Lunatide-Studio/interval_log/releases/latest/download/Interval-Log-latest.apk) from [GitHub Releases](https://github.com/Lunatide-Studio/interval_log/releases) and tap to install.
* **iPhone / iPad (Free Offline App):** Open [`lunatide-studio.github.io/interval_log`](https://lunatide-studio.github.io/interval_log/) in Safari, tap the **Share** button, and select **"Add to Home Screen"** for full-screen offline use with on-device AES-256-GCM encryption.

> **Upgrading from v1.2.1 or earlier to v1.3.0+ (One-Time Note):** Starting in `v1.3.0`, Android releases are signed with our permanent **Lunatide Studio** release certificate so all future updates install seamlessly in-place. Before upgrading from `v1.2.1`, open **Export**, save an **Encrypted Local Backup**, uninstall `v1.2.1`, install `v1.3.0`, and restore your backup file.

---

## Core Purpose & Philosophy

* **Privacy by Design:** Zero cloud accounts, zero telemetry, zero external API calls, and zero demographic profiling (no age, sex, or birth date required). All records are encrypted on-device using **PBKDF2 + AES-256-GCM** and protected behind a memorized PIN with configurable auto-lock grace periods (`Immediately`, `30s`, `1m`, `5m`), instant panic-lock, and app-switcher privacy cover screens.
* **Discreet Aesthetics & Safety:** Styled with an understated name, an abstract lunar-and-wave emblem, neutral lock-screen reminders, 24 customizable color palettes (with Dark Mode), and an opt-in **Confidential Provider Safety Note** (hidden from dashboards and standard exports, included in password-protected Doctor PDFs only when explicitly selected).
* **Clinically Grounded Insights:** Daily logs are analyzed locally against established medical frameworks—including **FIGO** menstrual & abnormal uterine bleeding guidelines (`AUB-IMB`), **DSM-5 / DRSP** criteria (PMDD), **ACOG / ESHRE** symptom clusters (Endometriosis & Adenomyosis), **2026 International PMOS (formerly PCOS)** criteria, **ICHD-3** (Catamenial Migraine), and **SF-MPQ / WPI** pain standards.
* **Physician-Ready Exports:** Generates password-protected PDF reports, structured CSV spreadsheets, and encrypted local JSON vault backups (with 30-day backup reminders) for seamless device transfers or sharing during medical appointments.

---

## Key Features

* **Bleeding & Cycle Tracking:** Quantitative flow estimation (pads, tampons, menstrual cup/disc volume in mL), clot tracking, cycle regularity monitoring, and a **Menstrual Period vs. Between Cycles / Unscheduled** context toggle so breakthrough bleeding never skews cycle lengths while feeding into FIGO AUB-IMB screening.
* **Dual Body Pain Mapping:** Interactive front/back pelvic pain map paired with a progressive, collapsible full-body pain map (Widespread Pain Index regions) and standardized pain-quality descriptors.
* **Mood & Hormone Clues:** Daily affective symptom check-ins alongside hormonal, metabolic, and vasomotor tags.
* **Chronic-Illness Medication & Regimen Manager:**
  * Bundled reference library of **255 standardized therapies** across hormonal treatments, heavy bleeding, pelvic pain, chronic pain/migraines, PMDD/mood, fertility, vitamins/supplements, IV infusions/biologics, dysautonomia/MCAS, GI/nausea rescue, metabolic/GLP-1 therapies, asthma inhalers/nebulizers, and cholesterol/lipid therapies—plus unlimited custom entries.
  * **1-Tap Timestamped Dose Logging** (with quick time offsets and *"Last taken"* elapsed tracking) across multiple routes (`Oral`, `Injection`, `Infusion`, `Patch`, `Topical`, `Suppository`, `Inhaler / Nebulizer`) and flexible schedules.
  * **Unlimited Discreet Reminders** for complex multi-dose regimens.
* **Discreet Provider Safety Notes:** Collapsed, low-visibility journal notes for documenting care interference or home safety concerns, exported exclusively when opted into a password-protected Doctor PDF.

---

## Local Development & Mobile Builds

### Prerequisites
* [Node.js](https://nodejs.org) (v20+)
* [Capacitor CLI](https://capacitorjs.com) (for iOS and Android native builds)

### Run Web Preview Locally
```bash
npm install --legacy-peer-deps
npm run dev
```

### Build & Sync Native Mobile Projects
```bash
npm run build
npx cap sync
```

* **Android:** Open the `android/` directory in Android Studio (or run `npx cap open android`) to compile and run on a device.
* **iOS:** Open the `ios/` directory in Xcode on macOS (`npx cap open ios`) to sign and deploy to an iPhone.

---

## Medical Disclaimer

Interval Log is a personal health-logging and data-organization utility. Clinical pattern alerts and threshold flags are intended solely to help users summarize their symptoms for discussions with a licensed healthcare provider and do not constitute a medical diagnosis or medical advice.
