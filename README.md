# Interval Log

**A private, offline-first cycle, pelvic pain, and chronic symptom tracker designed for clinical clarity and user discretion.**

Interval Log helps individuals track menstrual bleeding, localized pelvic pain, systemic chronic pain flares, mood shifts, and medications—translating daily logs into structured, physician-ready summaries while keeping 100% of health data encrypted locally on the device.

---

## Core Purpose & Philosophy

* **Privacy by Design:** Zero cloud accounts, zero telemetry, zero external API calls, and zero demographic profiling (no age, sex, or birth date required). All records are encrypted on-device using **PBKDF2 + AES-256-GCM** and protected behind a user-selected PIN.
* **Discreet Aesthetics:** Styled with an understated name, an abstract lunar-and-wave emblem, neutral lock-screen reminders, and 24 customizable color palettes (with Dark Mode) so the app blends naturally onto any home screen.
* **Clinically Grounded Insights:** Daily logs are analyzed locally against established medical frameworks—including **FIGO** menstrual guidelines, **DSM-5 / DRSP** criteria (PMDD), **ACOG / ESHRE** symptom clusters (Endometriosis & Adenomyosis), **2026 International PMOS (formerly PCOS)** criteria, **ICHD-3** (Catamenial Migraine), and **SF-MPQ / WPI** pain standards.
* **Physician-Ready Exports:** Generates password-protected PDF reports, structured CSV spreadsheets, and encrypted local JSON vault backups for seamless transfer between devices or sharing during medical appointments.

---

## Key Features

* **Bleeding & Cycle Tracking:** Quantitative flow estimation (pads, tampons, menstrual cup/disc volume in mL), clot tracking, and cycle regularity monitoring.
* **Dual Body Pain Mapping:** Interactive front/back pelvic pain map paired with a progressive, collapsible full-body pain map (Widespread Pain Index regions) and standardized pain-quality descriptors.
* **Mood & Hormone Clues:** Daily affective symptom check-ins alongside hormonal, metabolic, and vasomotor tags.
* **Offline Medication & Regimen Manager:** Bundled database of 180+ standardized hormonal, fertility, supplement, pelvic pain, and general chronic pain therapies, complete with one-tap daily regimen logging and discreet local notifications.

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
