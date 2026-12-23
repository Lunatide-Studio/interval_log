export type PelvicPainZone =
  | 'llq'
  | 'rlq'
  | 'suprapubic'
  | 'lower_back'
  | 'thighs';

export type SystemicFlareType =
  | 'migraine'
  | 'fibromyalgia'
  | 'joint_arthritis'
  | 'upper_back_neck'
  | 'sciatica_nerve'
  | 'severe_fatigue';

export type SystemicPainZone =
  | 'head_jaw'
  | 'neck'
  | 'upper_back'
  | 'chest'
  | 'left_shoulder_arm'
  | 'right_shoulder_arm'
  | 'left_hip_glute'
  | 'right_hip_glute'
  | 'left_leg_knee'
  | 'right_leg_knee';

export type PainQualityType =
  | 'dull_aching'
  | 'gnawing_deep'
  | 'sharp_stabbing'
  | 'throbbing_pounding'
  | 'burning'
  | 'cold_freezing'
  | 'shooting_electric'
  | 'tingling_numbness'
  | 'tight_spasming';

export interface PainMarkerBase {
  id: string;
  view: 'front' | 'back' | 'internal';
  x: number; // 0-100 percentage of diagram width
  y: number; // 0-100 percentage of diagram height
  regionLabel: string;
  regionCode?: string;
  qualities: PainQualityType[];
  radiates?: boolean;
  radiating?: boolean; // Legacy alias kept for backward compatibility
}

export interface SystemicPainPin extends PainMarkerBase {
  view: 'front' | 'back';
  wpiZone: SystemicPainZone;
}

export interface PelvicPainPin extends PainMarkerBase {
  pelvicZone: PelvicPainZone;
}

export interface PelvicLabelPreferences {
  showUterusOvaryRefs: boolean;
  showVaginalVulvaTerms: boolean;
  showInternalQuickButtons: boolean;
}

export type FunctionalImpactLevel = 0 | 1 | 2 | 3;

export type SymptomReliefOption = 'yes' | 'partially' | 'no' | 'too_soon';

export type MedicationRegimenType = 'daily' | 'prn';

export type TreatmentCategory =
  | 'prescription'
  | 'supplement'
  | 'infusion'
  | 'as_needed';

export type TreatmentRoute =
  | 'oral_pill'
  | 'oral_liquid'
  | 'gummy'
  | 'oral'
  | 'inhaler'
  | 'injection'
  | 'infusion'
  | 'patch'
  | 'topical'
  | 'suppository'
  | 'other';

export type DosageUnit =
  | 'mg'
  | 'mcg'
  | 'g'
  | 'mL'
  | 'IU'
  | 'units'
  | 'patch'
  | 'gummy'
  | 'drops'
  | 'other';

export type TreatmentCadence =
  | 'hourly'
  | 'daily'
  | 'interval'
  | 'weekly'
  | 'cyclic'
  | 'as_needed';

export type MedicationCategory =
  | 'Hormonal'
  | 'Bleeding'
  | 'Pelvic Pain'
  | 'General Chronic Pain'
  | 'PMDD / Mood'
  | 'Fertility'
  | 'Vitamin / Supplement'
  | 'Infusion / Biologic'
  | 'Dysautonomia / MCAS'
  | 'GI / Nausea Rescue'
  | 'Metabolic / GLP-1'
  | 'Asthma / Respiratory'
  | 'Cardiovascular / Cholesterol';

export type BleedingContext = 'period' | 'intermenstrual';

export interface BleedingLog {
  bleedingContext?: BleedingContext;
  liners: number;
  padsRegular: number;
  padsSuper: number;
  padsOvernight: number;
  tamponsLight: number;
  tamponsRegular: number;
  tamponsSuper: number;
  tamponsSuperPlus: number;
  cupDiscMl: number;
  reusablePadLight: number;
  reusablePadRegular: number;
  reusablePadHeavy: number;
  periodUnderwearLight: number;
  periodUnderwearHeavy: number;
  largeClots: boolean;
  intermenstrual: boolean;
  postcoital: boolean;
  flowLevel?: 0 | 1 | 2 | 3 | 4 | 5; // Optional 0-5 flow-heaviness scale (Simple Period Calendar Mode)
}

export interface PainLog {
  zones: PelvicPainZone[];
  pelvicPainPins?: PelvicPainPin[];
  severity: number; // Pelvic pain 0 to 10
  functionalImpact: FunctionalImpactLevel;
  painfulBowelMovement: boolean;
  painfulUrination: boolean;
  dyspareunia: boolean;
  systemicFlares?: SystemicFlareType[];
  systemicSeverity?: number; // Systemic pain 0 to 10
  systemicFunctionalImpact?: FunctionalImpactLevel;
  systemicFlareActive?: boolean;
  systemicPainZones?: SystemicPainZone[];
  systemicPainPins?: SystemicPainPin[];
  painQualities?: PainQualityType[];
  postBleedExhaustion?: boolean;
  dizzinessLightheadedness?: boolean;
  estrogenSurgeHeadache?: boolean;
}

export interface MoodDrspLog {
  depression: number; // 1 to 6
  anxiety: number; // 1 to 6
  moodSwings: number; // 1 to 6
  irritability: number; // 1 to 6
  interferedWithDailyLife: boolean;
}

export interface LoggedMedication {
  id: string;
  name: string;
  dosageMg: string;
  relief: SymptomReliefOption;
  regimenType?: MedicationRegimenType;
  timestamp?: string; // ISO 8601 timestamp or HH:MM
  isBreakthrough?: boolean;
  category?: TreatmentCategory;
  route?: TreatmentRoute;
  dosageAmount?: string;
  dosageUnit?: DosageUnit;
  quantity?: number;
  cadence?: TreatmentCadence;
  intervalHours?: number;
  intervalDays?: number;
  cycleDays?: string;
}

export interface MedicationDoseLog {
  id: string;
  medicationName: string;
  dose?: string;
  timestamp: string;
  isBreakthrough?: boolean;
  relief?: SymptomReliefOption;
  regimenType?: MedicationRegimenType;
  category?: TreatmentCategory;
  route?: TreatmentRoute;
  dosageAmount?: string;
  dosageUnit?: DosageUnit;
  quantity?: number;
  cadence?: TreatmentCadence;
  intervalHours?: number;
  intervalDays?: number;
  cycleDays?: string;
}

export interface ScheduledDoseSlot {
  time: string; // HH:MM 24h
  quantity?: number;
  doseAmount?: string;
  doseUnit?: DosageUnit;
  doseStrength?: string; // e.g., "100mg" or "300 mg"
  label?: string;
}

export interface SavedRegimenItem {
  id: string;
  name: string;
  dosageMg: string;
  regimenType: MedicationRegimenType;
  category?: TreatmentCategory;
  route?: TreatmentRoute;
  dosageAmount?: string;
  dosageUnit?: DosageUnit;
  quantity?: number;
  cadence?: TreatmentCadence;
  intervalHours?: number;
  intervalDays?: number;
  cycleDays?: string;
  scheduleSlots?: Array<string | ScheduledDoseSlot>;
}

export type HormonalCycleClue =
  | 'hyperandrogenism'
  | 'metabolic_fatigue'
  | 'pelvic_heaviness'
  | 'vasomotor_hot_flashes'
  | 'ovulation_pain';

export type ClinicianSafetyTag =
  | 'Medication / care interference'
  | 'Contraceptive coercion'
  | 'Home / relationship safety concern'
  | 'Request private room / speak alone';

export type WeightUnit = 'lbs' | 'kg';

export interface DailyLog {
  date: string; // YYYY-MM-DD
  bleeding: BleedingLog;
  pain: PainLog;
  mood: MoodDrspLog;
  medications: LoggedMedication[];
  medicationLogs?: MedicationDoseLog[];
  hormonalClues?: HormonalCycleClue[];
  journalNotes?: string;
  weightKg?: number;
  clinicianSafetyFlag?: boolean;
  clinicianSafetyTags?: ClinicianSafetyTag[];
  clinicianSafetyNote?: string;
  updatedAt: string;
}

export type ReminderScheduleMode = 'fixed_time' | 'interval';

export type ReminderRepeatRule =
  | 'daily'
  | 'weekdays'
  | 'weekends'
  | 'interval_days';

export interface MedicationReminder {
  id: string;
  time: string; // HH:MM 24h (primary clock time for fixed_time; reference clock time for interval timers)
  label: string;
  enabled: boolean;
  notificationId?: number;
  scheduleMode?: ReminderScheduleMode;
  repeatRule?: ReminderRepeatRule;
  repeatIntervalDays?: number;
  repeatAnchorDate?: string; // YYYY-MM-DD local anchor for 'interval_days'
  intervalMinutes?: number; // Interval timer duration in minutes (e.g., 240 = 4h)
  intervalHours?: number; // Optional convenience mirror of intervalMinutes / 60
  startTime?: string; // Optional HH:MM 24h anchor clock time for interval timers
  anchorTimestampMs?: number; // Epoch ms when interval timer started / last restarted
  lastTriggeredMs?: number; // Epoch ms of last fired alert (prevents duplicate alerts)
  snoozedUntilMs?: number; // Optional epoch ms when snoozed
  regimenId?: string; // Optional link to SavedRegimenItem.id (in-app only, never shown on lock screen)
  medicationName?: string; // Optional linked medication/treatment display name (in-app only)
  medicationKey?: string; // Optional normalized quick-log/regimen candidate key (in-app only)
  quantity?: number; // Optional per-slot pill/unit count override (inherits parent regimen default if omitted)
  doseAmount?: string; // Optional per-slot strength amount override (e.g., "300")
  doseUnit?: DosageUnit; // Optional per-slot strength unit override (e.g., "mg")
  doseStrength?: string; // Optional composed per-slot strength string (e.g., "300 mg")
}

export interface ReminderCountdownStatus {
  mode: ReminderScheduleMode;
  enabled: boolean;
  dueMs: number | null;
  remainingMs: number | null;
  elapsedMs: number | null;
  isOverdue: boolean;
  isDueNow: boolean;
  isSnoozed: boolean;
  hmsText: string | null;
  overdueText: string | null;
  elapsedText: string | null;
  dueClockLabel: string | null;
}

export interface NextReminderSummary {
  reminder: MedicationReminder;
  label: string;
  scheduleLabel: string;
  dueMs: number;
  countdown: string;
  overdueDuration: string | null;
  isOverdue: boolean;
  isSnoozed: boolean;
  nextDueClock: string;
  overdueCount: number;
}

export interface MedicationCatalogItem {
  id: string;
  genericName: string;
  brandNames: string[];
  category: MedicationCategory;
  typicalDosageMg: string;
  unit?: string;
  keywords?: string[];
}

export type TrackingPresetId =
  | 'full_clinical'
  | 'simple_cycle'
  | 'simple_calendar'
  | 'pain_meds';

export interface FeatureVisibility {
  tabs: {
    meds: boolean;       // Controls bottom nav 'meds' tab AND daily log 'meds' sub-tab
    insights: boolean;   // Controls bottom nav 'insights' tab
    export: boolean;     // Controls bottom nav 'export' tab
  };
  bleeding: {
    enabled: boolean;    // Controls daily log 'bleeding' sub-tab & bleeding analytics/calendar dots
    pads: boolean;
    tampons: boolean;
    reusableProducts: boolean;
    intermenstrualContext: boolean;
    bulkLogCycleDays: boolean;
  };
  pain: {
    enabled: boolean;    // Controls daily log 'pain' sub-tab
    pelvicBodyMap: boolean;
    associatedPelvicSymptoms: boolean;
    postBleedSymptoms: boolean;
    systemicFlares: boolean;
  };
  mood: {
    enabled: boolean;    // Controls daily log 'mood' sub-tab
    drspSymptoms: boolean;
  };
  meds: {
    savedRegimen: boolean;
    reminders: boolean;
  };
  journal: {
    enabled: boolean;    // Controls daily log 'journal' sub-tab
    hormonalClues: boolean;
    clinicianSafetyNote: boolean;
    weightTracking: boolean;
  };
}

export interface ClinicPrepChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface AppVaultData {
  version: number;
  aliasIdentifier: string;
  logs: Record<string, DailyLog>;
  reminders: MedicationReminder[];
  savedRegimen?: SavedRegimenItem[];
  hiddenQuickLogKeys?: string[];
  discreetNotificationText: string;
  preferredWeightUnit?: WeightUnit;
  featureVisibility?: FeatureVisibility;
  activePreset?: TrackingPresetId;
  isSupporterUnlocked?: boolean;
  hasSeenWalkthrough?: boolean;
  clinicPrepChecklist?: ClinicPrepChecklistItem[];
  androidFlagSecure?: boolean; // Optional native Android FLAG_SECURE preference
  updatedAt: string;
}

export interface EncryptedVaultEnvelope {
  version: number;
  salt: string; // base64
  iv: string; // base64
  ciphertext: string; // base64
}

export type ThemeMode = 'light' | 'dark';

export type ThemeIntensity = 'subtle' | 'balanced' | 'vibrant';

export interface ThemePreference {
  mode: ThemeMode;
  colorId: string;
  intensity: ThemeIntensity;
}

export type CyclePhase = 'Menstrual' | 'Follicular' | 'Ovulatory' | 'Luteal' | 'Unclassified';

export interface AnnotatedDay {
  date: string;
  log: DailyLog;
  cycleNumber: number | null;
  cycleDay: number | null;
  phase: CyclePhase;
  bleedMl: number;
  drspMean: number;
  isPostBleedWindow?: boolean;
}

export interface UnscheduledBleedDay {
  date: string;
  cycleNumber: number | null;
  cycleDay: number | null;
  bleedMl: number;
}

export interface CycleSummary {
  cycleNumber: number;
  startDate: string;
  endDate: string | null;
  lengthDays: number | null; // null if current in-progress cycle
  bleedDurationDays: number;
  totalBleedMl: number;
  unscheduledBleedDaysCount: number;
  unscheduledCycleDays: number[];
  unscheduledBleedMl: number;
  largeClotDays: number;
  lutealDrspMean: number | null;
  earlyBleedDrspMean: number | null;
  drspDropPercent: number | null;
  pmddCycleCriteriaMet: boolean;
  postBleedDrspMean: number | null;
  postBleedPhysicalScore: number | null;
  postBleedCompositeScore: number | null;
  follicularBaselineScore: number | null;
  postBleedIncreasePercent: number | null;
  postBleedCycleCriteriaMet: boolean;
  adenomyosisCycleMet: boolean;
  avgPainSeverity?: number | null;
  peakPainSeverity?: number | null;
  avgDrspMean?: number | null;
  loggedDaysCount?: number;
}

export interface CycleComparisonMetric {
  label: string;
  recentValue: number | null;
  baselineValue: number | null;
  delta: number | null;
  unit: string;
  recentNote?: string;
}

export interface CycleComparisonSummary {
  recentCycleNumber: number;
  recentStartDate: string;
  isRecentInProgress: boolean;
  baselineCycleNumbers: number[];
  baselineCycleCount: number;
  hasFullThreeCycleBaseline: boolean;
  cycleLength: CycleComparisonMetric;
  bleedDuration: CycleComparisonMetric;
  bleedVolume: CycleComparisonMetric;
  avgPelvicPain: CycleComparisonMetric;
  avgMoodDrsp: CycleComparisonMetric;
}

export interface MedicationEfficacyRow {
  name: string;
  dosages: string[];
  categories: TreatmentCategory[];
  routes: TreatmentRoute[];
  totalLogs: number;
  dailyCount: number;
  prnCount: number;
  yesCount: number;
  partiallyCount: number;
  noCount: number;
  tooSoonCount: number;
  ratedCount: number;
  avgReliefScore: number | null; // 0-100 percentage across rated doses (Yes=100, Partially=50, No=0)
  reliefRank: number;
}

export interface TimestampedDoseRecord {
  id: string;
  date: string;
  cycleDay: number | null;
  phase: CyclePhase;
  painSeverity: number;
  systemicSeverity: number;
  medicationName: string;
  dosageMg: string;
  dosageAmount?: string;
  dosageUnit?: DosageUnit;
  quantity?: number;
  category: TreatmentCategory;
  route: TreatmentRoute;
  cadence?: TreatmentCadence;
  intervalHours?: number;
  intervalDays?: number;
  cycleDays?: string;
  timestamp?: string;
  isBreakthrough: boolean;
  relief: SymptomReliefOption;
}

export interface SystemicPhaseStat {
  phase: CyclePhase;
  days: number;
  avgSeverity: number;
}

export interface WeightTrendPoint {
  date: string;
  weightKg: number;
  rolling7dAvgKg: number;
  cyclePhase: CyclePhase;
  cycleDay: number | null;
  symptoms: string[];
  hasBloatOrFlare: boolean;
}

export interface WeightPhaseStat {
  phase: CyclePhase;
  count: number;
  avgKg: number;
  deltaFromBaselineKg: number | null;
}

export interface WeightSummary {
  totalEntries: number;
  latestDate: string | null;
  latestWeightKg: number | null;
  rolling7DayAvgKg: number | null;
  minKg: number | null;
  maxKg: number | null;
  lutealDeltaKg: number | null;
  phaseAverages: WeightPhaseStat[];
  bloatingFlareDaysCount: number;
  bloatingFlareHigherDaysCount: number;
  bloatingFlareMeanDeltaKg: number | null;
  bloatingFlareCorrelationNote: string | null;
  points: WeightTrendPoint[];
}

export interface ClinicalInsightsReport {
  dateRangeStart: string | null;
  dateRangeEnd: string | null;
  totalDaysLogged: number;
  completedCyclesCount: number;
  totalCyclesDetected: number;
  avgCycleLengthDays: number | null;
  minCycleLengthDays: number | null;
  maxCycleLengthDays: number | null;
  cycleVariationDays: number | null;
  isIrregularCycleFlag: boolean;
  avgBleedDurationDays: number | null;
  maxBleedDurationDays: number | null;
  isProlongedBleedFlag: boolean;
  avgCycleBleedMl: number | null;
  maxCycleBleedMl: number | null;
  isHmbFlag: boolean;
  hmbReason: string | null;
  isAubCombinedFlag: boolean;
  aubHeavyReasons: string[];
  aubIrregularReasons: string[];
  intermenstrualDaysCount: number;
  unscheduledBleedDays: UnscheduledBleedDay[];
  postcoitalDaysCount: number;
  isPmddPatternFlag: boolean;
  pmddConsecutiveCycles: number;
  isPostBleedPatternFlag: boolean;
  postBleedConsecutiveCycles: number;
  postBleedAvgScore: number | null;
  postBleedBaselineScore: number | null;
  postBleedAvgMoodScore: number | null;
  postBleedAvgPhysicalScore: number | null;
  postBleedTopSymptoms: string[];
  isPmosPatternFlag: boolean;
  pmosReasons: string[];
  longestBleedFreeIntervalDays: number;
  isAdenomyosisClusterFlag: boolean;
  adenomyosisCyclesCount: number;
  isPerimenopauseVariabilityFlag: boolean;
  perimenopauseReasons: string[];
  consecutiveCycleDeltas: number[];
  isCatamenialMigraineFlag: boolean;
  catamenialMigraineCyclesCount: number;
  hormonalClueCounts: { clue: HormonalCycleClue; count: number }[];
  isEndometriosisClusterFlag: boolean;
  endoHighPainDaysCount: number;
  endoCyclicalSymptoms: string[];
  topPainZones: { zone: PelvicPainZone; count: number }[];
  prnRescueDaysCount: number;
  prnRescueTotalDoses: number;
  avgPrnRescueDaysPerCycle: number | null;
  systemicFlareDaysCount: number;
  systemicFlareByPhase: SystemicPhaseStat[];
  systemicTopFlares: { flare: SystemicFlareType; count: number }[];
  topSystemicBodyZones: { zone: SystemicPainZone; count: number }[];
  topPainQualities: { quality: PainQualityType; count: number }[];
  systemicPhaseCorrelationNote: string | null;
  weightSummary?: WeightSummary;
  cycles: CycleSummary[];
  cycleComparison?: CycleComparisonSummary | null;
  annotatedDays: AnnotatedDay[];
  medicationEfficacy: MedicationEfficacyRow[];
  timestampedDoses: TimestampedDoseRecord[];
}