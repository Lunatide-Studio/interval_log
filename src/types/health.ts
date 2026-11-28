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
  | 'sharp_stabbing'
  | 'throbbing_pounding'
  | 'burning'
  | 'shooting_electric'
  | 'tingling_numbness'
  | 'tight_spasming';

export type FunctionalImpactLevel = 0 | 1 | 2 | 3;

export type SymptomReliefOption = 'yes' | 'partially' | 'no' | 'too_soon';

export type MedicationRegimenType = 'daily' | 'prn';

export type MedicationCategory =
  | 'Hormonal'
  | 'Bleeding'
  | 'Pelvic Pain'
  | 'General Chronic Pain'
  | 'PMDD / Mood'
  | 'Fertility'
  | 'Vitamin / Supplement';

export interface BleedingLog {
  padsRegular: number;
  padsSuper: number;
  padsOvernight: number;
  tamponsLight: number;
  tamponsRegular: number;
  tamponsSuper: number;
  tamponsSuperPlus: number;
  cupDiscMl: number;
  largeClots: boolean;
  intermenstrual: boolean;
  postcoital: boolean;
}

export interface PainLog {
  zones: PelvicPainZone[];
  severity: number; // Pelvic pain 0 to 10
  functionalImpact: FunctionalImpactLevel;
  painfulBowelMovement: boolean;
  painfulUrination: boolean;
  dyspareunia: boolean;
  systemicFlares?: SystemicFlareType[];
  systemicSeverity?: number; // Systemic pain 0 to 10
  systemicPainZones?: SystemicPainZone[];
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
}

export interface SavedRegimenItem {
  id: string;
  name: string;
  dosageMg: string;
  regimenType: MedicationRegimenType;
}

export type HormonalCycleClue =
  | 'hyperandrogenism'
  | 'metabolic_fatigue'
  | 'pelvic_heaviness'
  | 'vasomotor_hot_flashes'
  | 'ovulation_pain';

export interface DailyLog {
  date: string; // YYYY-MM-DD
  bleeding: BleedingLog;
  pain: PainLog;
  mood: MoodDrspLog;
  medications: LoggedMedication[];
  hormonalClues?: HormonalCycleClue[];
  journalNotes?: string;
  updatedAt: string;
}

export interface MedicationReminder {
  id: string;
  time: string; // HH:MM 24h
  label: string;
  enabled: boolean;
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

export interface AppVaultData {
  version: number;
  aliasIdentifier: string;
  logs: Record<string, DailyLog>;
  reminders: MedicationReminder[];
  savedRegimen?: SavedRegimenItem[];
  discreetNotificationText: string;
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

export interface CycleSummary {
  cycleNumber: number;
  startDate: string;
  endDate: string | null;
  lengthDays: number | null; // null if current in-progress cycle
  bleedDurationDays: number;
  totalBleedMl: number;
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
}

export interface MedicationEfficacyRow {
  name: string;
  dosages: string[];
  totalLogs: number;
  dailyCount: number;
  prnCount: number;
  yesCount: number;
  partiallyCount: number;
  noCount: number;
  tooSoonCount: number;
}

export interface SystemicPhaseStat {
  phase: CyclePhase;
  days: number;
  avgSeverity: number;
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
  cycles: CycleSummary[];
  annotatedDays: AnnotatedDay[];
  medicationEfficacy: MedicationEfficacyRow[];
}
