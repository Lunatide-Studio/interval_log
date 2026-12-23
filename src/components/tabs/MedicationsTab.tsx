import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bell,
  Bookmark,
  BookmarkCheck,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Timer,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import medicationsData from '../../data/medications.json';
import {
  DailyLog,
  DosageUnit,
  FeatureVisibility,
  LoggedMedication,
  MedicationCatalogItem,
  MedicationCategory,
  MedicationRegimenType,
  MedicationReminder,
  ReminderRepeatRule,
  SavedRegimenItem,
  SymptomReliefOption,
  TreatmentCadence,
  TreatmentCategory,
  TreatmentRoute,
} from '../../types/health';
import { DEFAULT_FEATURE_VISIBILITY } from '../../data/featureVisibility';
import {
  DEFAULT_DISCREET_NOTIFICATION_TEXT,
  notificationService,
} from '../../services/notificationService';
import {
  BulkLogDosesOptions,
  BulkLogDosesResult,
  BulkMedicationTemplate,
  DOSAGE_UNITS,
  TREATMENT_CADENCE_LABELS,
  TREATMENT_CATEGORY_LABELS,
  TREATMENT_ROUTE_LABELS,
  TREATMENT_ROUTE_SHORT_LABELS,
  addDaysISO,
  DoseTimerMatchTarget,
  buildOptionalDoseTimestamp,
  buildTimestampForDate,
  clearReminderSnooze,
  composeDosageString,
  computeDailyMedicationTotals,
  computeEffectiveDoseTotal,
  computeNextReminderSummary,
  computeRegimenScheduledDailyTotals,
  computeReminderNotificationId,
  diffDaysISO,
  findMatchingActiveIntervalTimer,
  formatCadenceSummary,
  formatClockTime12h,
  formatCompactSlotDose,
  formatDoseSummaryWithQuantity,
  formatDoseTime12h,
  formatDoseTime24h,
  formatDueClockLabel,
  formatIntervalDurationLabel,
  formatLocalDateISO,
  formatQuantityNumber,
  formatReminderRepeatRuleLabel,
  formatTimeSinceDose,
  getNormalizedDayMedications,
  getReminderCountdownStatus,
  hasReminderDoseOverride,
  normalizeMedicationQuantity,
  parseDosageAmountAndUnit,
  parseDoseTimestampMs,
  parseHHMM,
  parseOptionalQuantityInput,
  resolveIntervalAnchorMs,
  resolveReminderEffectiveDose,
  resolveReminderRepeatRule,
  resolveReminderScheduleMode,
  resolveTreatmentCategory,
  resolveTreatmentRoute,
  restartIntervalReminder,
  snoozeReminder,
  sortRemindersByNextDue,
} from '../../services/clinicalAnalytics';

interface MedicationsTabProps {
  selectedDate: string;
  medications: LoggedMedication[];
  allLogs?: Record<string, DailyLog>;
  onChangeMedications: (updated: LoggedMedication[]) => void;
  savedRegimen: SavedRegimenItem[];
  onChangeSavedRegimen: (updated: SavedRegimenItem[]) => void;
  hiddenQuickLogKeys?: string[];
  onChangeHiddenQuickLogKeys?: (updated: string[]) => void;
  reminders: MedicationReminder[];
  onChangeReminders: (updated: MedicationReminder[]) => void;
  discreetNotificationText: string;
  onChangeDiscreetText: (text: string) => void;
  onBulkLogDoses?: (
    options: BulkLogDosesOptions
  ) => Promise<Omit<BulkLogDosesResult, 'nextLogs'>>;
  visibility?: FeatureVisibility['meds'];
}

function buildQuickLogCandidateKey(
  name: string,
  dosage: string,
  category: TreatmentCategory,
  route: TreatmentRoute
): string {
  return `${name.trim().toLowerCase()}||${dosage.trim().toLowerCase()}||${category}||${route}`;
}

interface QuickLogCandidate {
  key: string;
  regimenId?: string;
  medicationKey?: string;
  name: string;
  dosageMg: string;
  dosageAmount: string;
  dosageUnit: DosageUnit;
  defaultQuantity?: number;
  regimenType: MedicationRegimenType;
  category: TreatmentCategory;
  route: TreatmentRoute;
  cadence: TreatmentCadence;
  intervalHours?: number;
  intervalDays?: number;
  cycleDays?: string;
  isFromRegimen: boolean;
  hasHistoricalLogs: boolean;
  lastTimestamp?: string;
  lastDate?: string;
}

interface DoseLogConfirmation {
  message: string;
  matchingTimer?: {
    id: string;
    label: string;
    scheduleLabel: string;
    isOverdue: boolean;
  };
}

type UnifiedReminderCadence =
  | 'daily'
  | 'weekdays'
  | 'weekends'
  | 'interval_days'
  | 'interval_hours';

const REGIMEN_REMINDER_LABEL_STOP_WORDS = new Set([
  'timer',
  'dose',
  'doses',
  'med',
  'meds',
  'medication',
  'medications',
  'treatment',
  'next',
  'every',
  'hour',
  'hours',
  'hr',
  'hrs',
  'min',
  'mins',
  'minute',
  'minutes',
  'day',
  'days',
  'daily',
  'weekly',
  'weekdays',
  'weekends',
  'reminder',
  'reminders',
  'schedule',
  'checkin',
  'tablet',
  'tablets',
  'capsule',
  'capsules',
  'pill',
  'pills',
  'gummy',
  'gummies',
  'liquid',
  'patch',
  'patches',
  'drops',
  'morning',
  'afternoon',
  'evening',
  'night',
  'bedtime',
  'am',
  'pm',
]);

function normalizeMedicationTextForMatch(raw: string): {
  full: string;
  base: string;
  tokens: string[];
} {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const full = clean(raw);
  const base = clean(raw.replace(/\([^)]*\)/g, ' ')) || full;
  const tokenSet = new Set<string>();
  for (const part of `${full} ${base}`.split(/\s+/)) {
    if (
      part.length >= 3 &&
      !REGIMEN_REMINDER_LABEL_STOP_WORDS.has(part) &&
      !/^\d+$/.test(part)
    ) {
      tokenSet.add(part);
    }
  }
  return { full, base, tokens: Array.from(tokenSet) };
}

function scoreReminderToRegimenItem(
  rem: MedicationReminder,
  item: SavedRegimenItem,
  regimenCandidateKey: string,
  composedDosage: string
): number {
  const remRegimenId = rem.regimenId?.trim();
  if (remRegimenId) {
    return remRegimenId === item.id ? 400 : 0;
  }

  const remMedKey = rem.medicationKey?.trim();
  if (remMedKey) {
    return remMedKey === regimenCandidateKey ? 320 : 0;
  }

  const itemNorm = normalizeMedicationTextForMatch(item.name);
  if (!itemNorm.full && itemNorm.tokens.length === 0) return 0;

  const compactDosage = composedDosage.trim().toLowerCase().replace(/\s+/g, '');
  const remLabelCompact = rem.label.trim().toLowerCase().replace(/\s+/g, '');
  const dosageBonus =
    compactDosage.length >= 2 && remLabelCompact.includes(compactDosage) ? 25 : 0;

  const remMedName = rem.medicationName?.trim();
  if (remMedName) {
    const medNorm = normalizeMedicationTextForMatch(remMedName);
    if (medNorm.full && itemNorm.full && medNorm.full === itemNorm.full) {
      return 240 + dosageBonus;
    }
    if (medNorm.base && itemNorm.base && medNorm.base === itemNorm.base) {
      return 200 + dosageBonus;
    }
    return 0;
  }

  // Legacy fallback: match against reminder label using normalized name + optional dosage
  const labelNorm = normalizeMedicationTextForMatch(rem.label);
  if (!labelNorm.full && labelNorm.tokens.length === 0) return 0;

  if (
    itemNorm.full.length >= 3 &&
    (labelNorm.full === itemNorm.full || labelNorm.full.includes(itemNorm.full))
  ) {
    return 140 + dosageBonus;
  }
  if (
    itemNorm.base.length >= 3 &&
    (labelNorm.base === itemNorm.base || labelNorm.base.includes(itemNorm.base))
  ) {
    return 120 + dosageBonus;
  }
  if (
    itemNorm.tokens.length > 0 &&
    itemNorm.tokens.every((t) => labelNorm.tokens.includes(t))
  ) {
    return 80 + itemNorm.tokens.length * 10 + dosageBonus;
  }
  const parenAliases = Array.from(item.name.matchAll(/\(([^)]+)\)/g))
    .map((m) => normalizeMedicationTextForMatch(m[1]).full)
    .filter((alias) => alias.length >= 3);
  if (
    parenAliases.some(
      (alias) => labelNorm.full === alias || labelNorm.full.includes(alias)
    )
  ) {
    return 90 + dosageBonus;
  }
  return 0;
}

function formatDoseDateTimeLocal(timestamp?: string, fallbackDate?: string): string {
  const ms = parseDoseTimestampMs(timestamp, fallbackDate);
  if (ms === null) return '';
  const d = new Date(ms);
  const dateStr = formatLocalDateISO(d);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dateStr}T${hh}:${mm}`;
}

function getCandidateBadgeLabel(item: {
  category: TreatmentCategory;
  route: TreatmentRoute;
  regimenType?: MedicationRegimenType;
  isBreakthrough?: boolean;
}): string {
  if (
    item.route === 'oral_liquid' ||
    item.route === 'gummy' ||
    item.route === 'inhaler' ||
    item.route === 'infusion' ||
    item.route === 'injection' ||
    item.route === 'patch' ||
    item.route === 'topical' ||
    item.route === 'suppository'
  ) {
    return TREATMENT_ROUTE_SHORT_LABELS[item.route];
  }
  if (item.category === 'supplement') return 'Supplement';
  if (item.category === 'as_needed' || item.isBreakthrough || item.regimenType === 'prn') {
    return 'As Needed';
  }
  if (item.route === 'other') return 'Other';
  return 'Prescription';
}

const CATALOG = medicationsData as MedicationCatalogItem[];

const RELIEF_OPTIONS: { value: SymptomReliefOption; label: string }[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'partially', label: 'Partially' },
  { value: 'no', label: 'No' },
  { value: 'too_soon', label: 'Too soon to tell' },
];

const CATEGORY_BADGE_STYLES: Record<
  MedicationCategory,
  { bg: string; text: string; border: string }
> = {
  Hormonal: {
    bg: 'rgba(99, 102, 241, 0.14)',
    text: '#4338CA',
    border: 'rgba(99, 102, 241, 0.35)',
  },
  Bleeding: {
    bg: 'rgba(220, 38, 38, 0.12)',
    text: '#B91C1C',
    border: 'rgba(220, 38, 38, 0.32)',
  },
  'Pelvic Pain': {
    bg: 'rgba(217, 119, 6, 0.14)',
    text: '#B45309',
    border: 'rgba(217, 119, 6, 0.35)',
  },
  'General Chronic Pain': {
    bg: 'rgba(13, 148, 136, 0.14)',
    text: '#0F766E',
    border: 'rgba(13, 148, 136, 0.35)',
  },
  'PMDD / Mood': {
    bg: 'rgba(124, 58, 237, 0.14)',
    text: '#6D28D9',
    border: 'rgba(124, 58, 237, 0.35)',
  },
  Fertility: {
    bg: 'rgba(219, 39, 119, 0.12)',
    text: '#BE185D',
    border: 'rgba(219, 39, 119, 0.32)',
  },
  'Vitamin / Supplement': {
    bg: 'rgba(22, 163, 74, 0.13)',
    text: '#15803D',
    border: 'rgba(22, 163, 74, 0.34)',
  },
  'Infusion / Biologic': {
    bg: 'rgba(2, 132, 199, 0.13)',
    text: '#0369A1',
    border: 'rgba(2, 132, 199, 0.34)',
  },
  'Dysautonomia / MCAS': {
    bg: 'rgba(168, 85, 247, 0.13)',
    text: '#7E22CE',
    border: 'rgba(168, 85, 247, 0.34)',
  },
  'GI / Nausea Rescue': {
    bg: 'rgba(234, 88, 12, 0.13)',
    text: '#C2410C',
    border: 'rgba(234, 88, 12, 0.34)',
  },
  'Metabolic / GLP-1': {
    bg: 'rgba(14, 165, 233, 0.13)',
    text: '#0284C7',
    border: 'rgba(14, 165, 233, 0.34)',
  },
  'Asthma / Respiratory': {
    bg: 'rgba(6, 182, 212, 0.13)',
    text: '#0E7490',
    border: 'rgba(6, 182, 212, 0.34)',
  },
  'Cardiovascular / Cholesterol': {
    bg: 'rgba(225, 29, 72, 0.12)',
    text: '#BE123C',
    border: 'rgba(225, 29, 72, 0.32)',
  },
};

const CATALOG_CATEGORY_FILTERS: Array<'All' | MedicationCategory> = [
  'All',
  'Hormonal',
  'Bleeding',
  'Pelvic Pain',
  'General Chronic Pain',
  'PMDD / Mood',
  'Fertility',
  'Vitamin / Supplement',
  'Infusion / Biologic',
  'Dysautonomia / MCAS',
  'GI / Nausea Rescue',
  'Metabolic / GLP-1',
  'Asthma / Respiratory',
  'Cardiovascular / Cholesterol',
];


export const MedicationsTab: React.FC<MedicationsTabProps> = ({
  selectedDate,
  medications,
  allLogs = {},
  onChangeMedications,
  savedRegimen,
  onChangeSavedRegimen,
  hiddenQuickLogKeys = [],
  onChangeHiddenQuickLogKeys,
  reminders,
  onChangeReminders,
  discreetNotificationText,
  onChangeDiscreetText,
  onBulkLogDoses,
  visibility = DEFAULT_FEATURE_VISIBILITY.meds,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const todayISO = formatLocalDateISO(new Date());
  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState('');
  const [dosageAmount, setDosageAmount] = useState('');
  const [dosageUnit, setDosageUnit] = useState<DosageUnit>('mg');
  const [dosageQuantity, setDosageQuantity] = useState('');
  const [dosageTime, setDosageTime] = useState('');
  const [treatmentCategory, setTreatmentCategory] = useState<TreatmentCategory>('prescription');
  const [treatmentRoute, setTreatmentRoute] = useState<TreatmentRoute>('oral_pill');
  const [treatmentCadence, setTreatmentCadence] = useState<TreatmentCadence>('daily');
  const [intervalHoursInput, setIntervalHoursInput] = useState('6');
  const [intervalDaysInput, setIntervalDaysInput] = useState('14');
  const [cycleDaysInput, setCycleDaysInput] = useState('');
  const [scheduleDetailsExpanded, setScheduleDetailsExpanded] = useState(false);
  const [editingDoseId, setEditingDoseId] = useState<string | null>(null);
  const [editingDoseQtyDraft, setEditingDoseQtyDraft] = useState<string>('');
  const [relief, setRelief] = useState<SymptomReliefOption>('too_soon');
  const [showDropdown, setShowDropdown] = useState(false);
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<'All' | MedicationCategory>('All');
  const [regimenNotice, setRegimenNotice] = useState<DoseLogConfirmation | null>(null);
  const [editingRegimenId, setEditingRegimenId] = useState<string | null>(null);
  const [regimenEditName, setRegimenEditName] = useState('');
  const [regimenEditAmount, setRegimenEditAmount] = useState('');
  const [regimenEditUnit, setRegimenEditUnit] = useState<DosageUnit>('mg');
  const [regimenEditQuantity, setRegimenEditQuantity] = useState('');
  const [regimenEditCategory, setRegimenEditCategory] =
    useState<TreatmentCategory>('prescription');
  const [regimenEditRoute, setRegimenEditRoute] =
    useState<TreatmentRoute>('oral_pill');
  const [regimenEditCadence, setRegimenEditCadence] =
    useState<TreatmentCadence>('daily');
  const [regimenEditIntervalHours, setRegimenEditIntervalHours] = useState('6');
  const [regimenEditIntervalDays, setRegimenEditIntervalDays] = useState('14');
  const [regimenEditCycleDays, setRegimenEditCycleDays] = useState('');
  const [regimenEditError, setRegimenEditError] = useState<string | null>(null);
  const [regimenLogQuantities, setRegimenLogQuantities] = useState<Record<string, string>>({});
  const [regimenLogTimes, setRegimenLogTimes] = useState<Record<string, string>>({});
  const [regimenLogDoseAmounts, setRegimenLogDoseAmounts] = useState<Record<string, string>>({});
  const [regimenLogDoseUnits, setRegimenLogDoseUnits] = useState<Record<string, DosageUnit>>({});
  const [regimenActiveSlotMeta, setRegimenActiveSlotMeta] = useState<
    Record<string, { reminderId: string; clockLabel: string; summary: string } | null>
  >({});
  const [quickDropdownKey, setQuickDropdownKey] = useState<string>('');
  const [quickDropdownQuantity, setQuickDropdownQuantity] = useState<string>('');
  const [quickDropdownTime, setQuickDropdownTime] = useState<string>('');
  const [quickLogQuantities, setQuickLogQuantities] = useState<Record<string, string>>({});
  const [quickLogTimes, setQuickLogTimes] = useState<Record<string, string>>({});
  const [quickLogConfirmation, setQuickLogConfirmation] = useState<DoseLogConfirmation | null>(null);

  // Uniform accordion expansion state matching PainPelvicTab
  const [quickLogExpanded, setQuickLogExpanded] = useState<boolean>(true);
  const [loggedDosesExpanded, setLoggedDosesExpanded] = useState<boolean>(true);
  const [regimenExpanded, setRegimenExpanded] = useState<boolean>(
    savedRegimen.length > 0 || reminders.length > 0
  );
  const [logMedExpanded, setLogMedExpanded] = useState<boolean>(false);
  const [discreetLockExpanded, setDiscreetLockExpanded] = useState<boolean>(false);
  // Local UI-only collapse state per regimen item (never persisted in AppVaultData)
  const [collapsedRegimenScheduleIds, setCollapsedRegimenScheduleIds] = useState<
    Record<string, boolean>
  >({});

  const [tick, setTick] = useState(0);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  // Inline + Add Schedule states per Saved Active Regimen card
  const [inlineScheduleRegimenId, setInlineScheduleRegimenId] = useState<string | null>(null);
  const [inlineCadence, setInlineCadence] = useState<UnifiedReminderCadence>('daily');
  const [inlineTime, setInlineTime] = useState('09:00');
  const [inlineIntervalDays, setInlineIntervalDays] = useState('2');
  const [inlineAnchorDate, setInlineAnchorDate] = useState(todayISO);
  const [inlineIntervalHours, setInlineIntervalHours] = useState('6');
  const [inlineIntervalMinutes, setInlineIntervalMinutes] = useState('0');
  const [inlineStartMode, setInlineStartMode] = useState<'now' | 'custom_today'>('now');
  const [inlineStartTime, setInlineStartTime] = useState('');
  const [inlineLabel, setInlineLabel] = useState('');
  const [inlineSlotQuantity, setInlineSlotQuantity] = useState('');
  const [inlineSlotAmount, setInlineSlotAmount] = useState('');
  const [inlineSlotUnit, setInlineSlotUnit] = useState<DosageUnit>('mg');
  const [inlineScheduleError, setInlineScheduleError] = useState<string | null>(null);

  // Inline Edit Schedule states for existing schedule chips
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [editScheduleCadence, setEditScheduleCadence] =
    useState<UnifiedReminderCadence>('daily');
  const [editScheduleTime, setEditScheduleTime] = useState('09:00');
  const [editScheduleIntervalDays, setEditScheduleIntervalDays] = useState('2');
  const [editScheduleAnchorDate, setEditScheduleAnchorDate] = useState(todayISO);
  const [editScheduleIntervalHours, setEditScheduleIntervalHours] = useState('6');
  const [editScheduleIntervalMinutes, setEditScheduleIntervalMinutes] = useState('0');
  const [editScheduleStartTime, setEditScheduleStartTime] = useState('09:00');
  const [editScheduleStartMode, setEditScheduleStartMode] = useState<
    'preserved' | 'now' | 'custom_today'
  >('preserved');
  const [editScheduleEnabled, setEditScheduleEnabled] = useState<boolean>(true);
  const [editScheduleLabel, setEditScheduleLabel] = useState('');
  const [editScheduleSlotQuantity, setEditScheduleSlotQuantity] = useState('');
  const [editScheduleSlotAmount, setEditScheduleSlotAmount] = useState('');
  const [editScheduleSlotUnit, setEditScheduleSlotUnit] = useState<DosageUnit>('mg');
  const [editScheduleResetTimer, setEditScheduleResetTimer] = useState<boolean>(false);
  const [editScheduleError, setEditScheduleError] = useState<string | null>(null);

  // Bulk Log Doses modal states
  const [showBulkLogModal, setShowBulkLogModal] = useState(false);
  const [bulkSelectedKeys, setBulkSelectedKeys] = useState<string[]>([]);
  const [bulkQuantities, setBulkQuantities] = useState<Record<string, string>>({});
  const [bulkCustomName, setBulkCustomName] = useState('');
  const [bulkCustomAmount, setBulkCustomAmount] = useState('');
  const [bulkCustomUnit, setBulkCustomUnit] = useState<DosageUnit>('mg');
  const [bulkCustomQuantity, setBulkCustomQuantity] = useState('');
  const [bulkCustomCategory, setBulkCustomCategory] = useState<TreatmentCategory>('prescription');
  const [bulkDateMode, setBulkDateMode] = useState<'range' | 'multiple'>('range');
  const [bulkStartDate, setBulkStartDate] = useState(selectedDate);
  const [bulkEndDate, setBulkEndDate] = useState(selectedDate);
  const [bulkPickedDates, setBulkPickedDates] = useState<string[]>([selectedDate]);
  const [bulkDateInput, setBulkDateInput] = useState(selectedDate);
  const [bulkDoseTime, setBulkDoseTime] = useState('');
  const [bulkRelief, setBulkRelief] = useState<SymptomReliefOption>('too_soon');
  const [bulkSkipDuplicates, setBulkSkipDuplicates] = useState(true);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [isSavingBulk, setIsSavingBulk] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!showBulkLogModal) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowBulkLogModal(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showBulkLogModal]);

  useEffect(() => {
    if (!quickLogConfirmation) return;
    const delayMs = quickLogConfirmation.matchingTimer ? 12000 : 8000;
    const timer = window.setTimeout(() => setQuickLogConfirmation(null), delayMs);
    return () => window.clearTimeout(timer);
  }, [quickLogConfirmation]);

  const nowMs = useMemo(() => Date.now() + tick * 0, [tick]);

  const buildDoseLogConfirmation = (
    message: string,
    loggedMedicationTargets?:
      | string
      | string[]
      | DoseTimerMatchTarget
      | DoseTimerMatchTarget[]
  ): DoseLogConfirmation => {
    if (!loggedMedicationTargets) return { message };
    const matched = findMatchingActiveIntervalTimer(
      reminders,
      loggedMedicationTargets,
      nowMs
    );
    if (!matched) return { message };
    const matchedStatus = getReminderCountdownStatus(matched, nowMs);
    return {
      message,
      matchingTimer: {
        id: matched.id,
        label: matched.label,
        scheduleLabel: formatReminderRepeatRuleLabel(matched),
        isOverdue: matchedStatus.isOverdue,
      },
    };
  };

  const normalizedSelectedDateMeds = useMemo(() => {
    const mergedLog: DailyLog = {
      ...(allLogs[selectedDate] ?? {
        date: selectedDate,
        bleeding: {
          liners: 0,
          padsRegular: 0,
          padsSuper: 0,
          padsOvernight: 0,
          tamponsLight: 0,
          tamponsRegular: 0,
          tamponsSuper: 0,
          tamponsSuperPlus: 0,
          cupDiscMl: 0,
          reusablePadLight: 0,
          reusablePadRegular: 0,
          reusablePadHeavy: 0,
          periodUnderwearLight: 0,
          periodUnderwearHeavy: 0,
          largeClots: false,
          intermenstrual: false,
          postcoital: false,
        },
        pain: {
          zones: [],
          severity: 0,
          functionalImpact: 0,
          painfulBowelMovement: false,
          painfulUrination: false,
          dyspareunia: false,
        },
        mood: {
          depression: 1,
          anxiety: 1,
          moodSwings: 1,
          irritability: 1,
          interferedWithDailyLife: false,
        },
        medications,
        updatedAt: '',
      }),
      medications,
    };
    return getNormalizedDayMedications(mergedLog);
  }, [allLogs, medications, selectedDate]);

  const hiddenQuickLogKeySet = useMemo(
    () => new Set(hiddenQuickLogKeys),
    [hiddenQuickLogKeys]
  );

  // Build quick-log candidates (saved regimen + past 14 days) AND full existing med dropdown list
  const { quickLogCandidates, allExistingCandidates, hiddenHistoryCount, lastTakenDose } = useMemo(() => {
    const candidateMap = new Map<string, QuickLogCandidate>();
    const allHistoryMap = new Map<string, QuickLogCandidate>();
    const historicalLogKeys = new Set<string>();
    const latestTimeByKey = new Map<string, { timestamp: string; date: string; ms: number }>();

    let latestOverall: {
      name: string;
      dosageMg: string;
      timestamp: string;
      date: string;
      ms: number;
    } | null = null;

    const recordTimestamp = (
      key: string,
      name: string,
      dosage: string,
      date: string,
      timestamp?: string
    ) => {
      if (!timestamp) return;
      const ms = parseDoseTimestampMs(timestamp, date);
      if (ms === null) return;
      const prev = latestTimeByKey.get(key);
      if (!prev || ms > prev.ms) {
        latestTimeByKey.set(key, { timestamp, date, ms });
      }
      if (!latestOverall || ms > latestOverall.ms) {
        latestOverall = { name, dosageMg: dosage, timestamp, date, ms };
      }
    };

    for (const item of savedRegimen) {
      const name = item.name.trim();
      const parsed = parseDosageAmountAndUnit(item.dosageMg);
      const amount = (item.dosageAmount ?? parsed.dosageAmount).trim();
      const unit = item.dosageUnit ?? parsed.dosageUnit;
      const dosage = composeDosageString(item.dosageAmount, item.dosageUnit, item.dosageMg);
      if (!name) continue;
      const category = resolveTreatmentCategory({
        category: item.category,
        regimenType: item.regimenType,
        route: item.route,
      });
      const route = resolveTreatmentRoute({
        route: item.route,
        category,
        dosageUnit: unit,
        name,
      });
      const cadence: TreatmentCadence =
        item.cadence ?? (item.regimenType === 'prn' ? 'as_needed' : 'daily');
      const key = buildQuickLogCandidateKey(name, dosage, category, route);
      const defaultQuantity = normalizeMedicationQuantity(item.quantity);
      const candidate: QuickLogCandidate = {
        key,
        regimenId: item.id,
        medicationKey: key,
        name,
        dosageMg: dosage,
        dosageAmount: amount,
        dosageUnit: unit,
        defaultQuantity,
        regimenType: item.regimenType,
        category,
        route,
        cadence,
        intervalHours: item.intervalHours,
        intervalDays: item.intervalDays,
        cycleDays: item.cycleDays,
        isFromRegimen: true,
        hasHistoricalLogs: false,
      };
      candidateMap.set(key, candidate);
      allHistoryMap.set(key, candidate);
    }

    const dates = Object.keys(allLogs).sort((a, b) => b.localeCompare(a));
    for (const d of dates) {
      const log = allLogs[d];
      if (!log) continue;
      const dayMeds = d === selectedDate ? normalizedSelectedDateMeds : getNormalizedDayMedications(log);
      const daysFromToday = diffDaysISO(d, todayISO);
      const daysFromSelected = diffDaysISO(d, selectedDate);
      const within14Days =
        (daysFromToday >= 0 && daysFromToday <= 14) ||
        (daysFromSelected >= 0 && daysFromSelected <= 14);

      for (const m of dayMeds) {
        const name = m.name.trim();
        const parsed = parseDosageAmountAndUnit(m.dosageMg);
        const amount = (m.dosageAmount ?? parsed.dosageAmount).trim();
        const unit = m.dosageUnit ?? parsed.dosageUnit;
        const dosage = composeDosageString(m.dosageAmount, m.dosageUnit, m.dosageMg);
        if (!name) continue;
        const category = resolveTreatmentCategory(m);
        const route = resolveTreatmentRoute({
          route: m.route,
          category,
          dosageUnit: unit,
          name,
        });
        const cadence: TreatmentCadence =
          m.cadence ?? (m.isBreakthrough || m.regimenType === 'prn' ? 'as_needed' : 'daily');
        const key = buildQuickLogCandidateKey(name, dosage, category, route);
        const regType: MedicationRegimenType =
          m.isBreakthrough || m.regimenType === 'prn' || category === 'as_needed' ? 'prn' : 'daily';

        historicalLogKeys.add(key);
        recordTimestamp(key, name, dosage, d, m.timestamp);

        const candidateObj: QuickLogCandidate = {
          key,
          medicationKey: key,
          name,
          dosageMg: dosage,
          dosageAmount: amount,
          dosageUnit: unit,
          defaultQuantity: undefined,
          regimenType: regType,
          category,
          route,
          cadence,
          intervalHours: m.intervalHours,
          intervalDays: m.intervalDays,
          cycleDays: m.cycleDays,
          isFromRegimen: false,
          hasHistoricalLogs: true,
        };

        if (!allHistoryMap.has(key)) {
          allHistoryMap.set(key, candidateObj);
        } else {
          const existing = allHistoryMap.get(key)!;
          if (!existing.hasHistoricalLogs) {
            allHistoryMap.set(key, { ...existing, hasHistoricalLogs: true });
          }
        }
        if (within14Days && !candidateMap.has(key)) {
          candidateMap.set(key, candidateObj);
        } else if (candidateMap.has(key)) {
          const existing = candidateMap.get(key)!;
          if (!existing.hasHistoricalLogs) {
            candidateMap.set(key, { ...existing, hasHistoricalLogs: true });
          }
        }
      }
    }

    // Also inspect current selectedDate prop medications in case allLogs hasn't flushed yet
    for (const m of normalizedSelectedDateMeds) {
      const name = m.name.trim();
      const parsed = parseDosageAmountAndUnit(m.dosageMg);
      const amount = (m.dosageAmount ?? parsed.dosageAmount).trim();
      const unit = m.dosageUnit ?? parsed.dosageUnit;
      const dosage = composeDosageString(m.dosageAmount, m.dosageUnit, m.dosageMg);
      if (!name) continue;
      const category = resolveTreatmentCategory(m);
      const route = resolveTreatmentRoute({
        route: m.route,
        category,
        dosageUnit: unit,
        name,
      });
      const cadence: TreatmentCadence =
        m.cadence ?? (m.isBreakthrough || m.regimenType === 'prn' ? 'as_needed' : 'daily');
      const key = buildQuickLogCandidateKey(name, dosage, category, route);
      const regType: MedicationRegimenType =
        m.isBreakthrough || m.regimenType === 'prn' || category === 'as_needed' ? 'prn' : 'daily';
      historicalLogKeys.add(key);
      recordTimestamp(key, name, dosage, selectedDate, m.timestamp);
      const candidateObj: QuickLogCandidate = {
        key,
        medicationKey: key,
        name,
        dosageMg: dosage,
        dosageAmount: amount,
        dosageUnit: unit,
        defaultQuantity: undefined,
        regimenType: regType,
        category,
        route,
        cadence,
        intervalHours: m.intervalHours,
        intervalDays: m.intervalDays,
        cycleDays: m.cycleDays,
        isFromRegimen: false,
        hasHistoricalLogs: true,
      };
      if (!candidateMap.has(key)) {
        candidateMap.set(key, candidateObj);
      } else {
        const existing = candidateMap.get(key)!;
        if (!existing.hasHistoricalLogs) {
          candidateMap.set(key, { ...existing, hasHistoricalLogs: true });
        }
      }
      if (!allHistoryMap.has(key)) {
        allHistoryMap.set(key, candidateObj);
      } else {
        const existing = allHistoryMap.get(key)!;
        if (!existing.hasHistoricalLogs) {
          allHistoryMap.set(key, { ...existing, hasHistoricalLogs: true });
        }
      }
    }

    const hydrate = (c: QuickLogCandidate): QuickLogCandidate => {
      const latest = latestTimeByKey.get(c.key);
      return {
        ...c,
        lastTimestamp: latest?.timestamp,
        lastDate: latest?.date,
      };
    };

    const quickList = Array.from(candidateMap.values())
      .filter((c) => !hiddenQuickLogKeySet.has(c.key))
      .map(hydrate)
      .sort((a, b) => {
        if (a.isFromRegimen !== b.isFromRegimen) return a.isFromRegimen ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    const allList = Array.from(allHistoryMap.values())
      .filter((c) => !hiddenQuickLogKeySet.has(c.key))
      .map(hydrate)
      .sort((a, b) => a.name.localeCompare(b.name));

    let hiddenCount = 0;
    for (const k of historicalLogKeys) {
      if (hiddenQuickLogKeySet.has(k)) hiddenCount += 1;
    }

    return {
      quickLogCandidates: quickList,
      allExistingCandidates: allList,
      hiddenHistoryCount: hiddenCount,
      lastTakenDose: latestOverall as {
        name: string;
        dosageMg: string;
        timestamp: string;
        date: string;
        ms: number;
      } | null,
    };
  }, [allLogs, hiddenQuickLogKeySet, normalizedSelectedDateMeds, savedRegimen, selectedDate, todayISO]);

  useEffect(() => {
    if (allExistingCandidates.length === 0) {
      setQuickDropdownKey('');
      return;
    }
    const found = allExistingCandidates.find((c) => c.key === quickDropdownKey);
    if (!found) {
      setQuickDropdownKey(allExistingCandidates[0].key);
    }
  }, [allExistingCandidates, quickDropdownKey]);

  const nextReminderSummary = useMemo(
    () => computeNextReminderSummary(reminders, nowMs),
    [reminders, nowMs]
  );

  const savedRegimenLookup = useMemo(
    () =>
      savedRegimen
        .map((item) => {
          const name = item.name.trim();
          if (!name) return null;
          const parsed = parseDosageAmountAndUnit(item.dosageMg);
          const unit = item.dosageUnit ?? parsed.dosageUnit;
          const dosage = composeDosageString(
            item.dosageAmount,
            item.dosageUnit,
            item.dosageMg
          );
          const category = resolveTreatmentCategory({
            category: item.category,
            regimenType: item.regimenType,
            route: item.route,
          });
          const route = resolveTreatmentRoute({
            route: item.route,
            category,
            dosageUnit: unit,
            name,
          });
          return {
            regimenId: item.id,
            medicationKey: buildQuickLogCandidateKey(name, dosage, category, route),
            nameLower: name.toLowerCase(),
          };
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null),
    [savedRegimen]
  );

  const handleToggleInlineRegimenSchedule = (item: SavedRegimenItem) => {
    setInlineScheduleError(null);
    if (inlineScheduleRegimenId === item.id) {
      setInlineScheduleRegimenId(null);
      return;
    }
    if (editingRegimenId !== null) {
      cancelEditingRegimenItem();
    }
    if (editingScheduleId !== null) {
      setEditingScheduleId(null);
      setEditScheduleError(null);
    }
    setRegimenExpanded(true);
    setCollapsedRegimenScheduleIds((prev) =>
      prev[item.id] ? { ...prev, [item.id]: false } : prev
    );
    setInlineScheduleRegimenId(item.id);
    setInlineLabel('');
    setInlineStartTime(formatDoseTime24h(new Date().toISOString()) || '09:00');
    setInlineStartMode('now');
    setInlineAnchorDate(todayISO);
    const parsedDefault = parseDosageAmountAndUnit(item.dosageMg);
    const defaultAmount = (item.dosageAmount ?? parsedDefault.dosageAmount).trim();
    const defaultUnit: DosageUnit = item.dosageUnit ?? parsedDefault.dosageUnit;
    const defaultQty = normalizeMedicationQuantity(item.quantity);
    setInlineSlotQuantity(defaultQty !== undefined ? String(defaultQty) : '');
    setInlineSlotAmount(defaultAmount);
    setInlineSlotUnit(defaultUnit);
    const cadence: UnifiedReminderCadence | null =
      item.cadence === 'hourly' || (item.intervalHours && item.intervalHours > 0)
        ? 'interval_hours'
        : (item.cadence === 'interval' && item.intervalDays && item.intervalDays > 1) ||
            item.cadence === 'weekly'
          ? 'interval_days'
          : 'daily';
    setInlineCadence(cadence);
    if (cadence === 'interval_hours') {
      setInlineIntervalHours(
        item.intervalHours && item.intervalHours > 0
          ? String(Math.min(168, Math.max(1, Math.round(item.intervalHours))))
          : '6'
      );
      setInlineIntervalMinutes('0');
    } else if (cadence === 'interval_days') {
      const days =
        item.cadence === 'weekly'
          ? 7
          : item.intervalDays && item.intervalDays > 1
            ? Math.min(365, Math.max(1, Math.round(item.intervalDays)))
            : 2;
      setInlineIntervalDays(String(days));
    }
  };

  const resolveSlotOverridePayload = (
    item: SavedRegimenItem,
    qtyStr: string,
    amountStr: string,
    unit: DosageUnit
  ):
    | {
        ok: true;
        quantity?: number;
        doseAmount?: string;
        doseUnit?: DosageUnit;
        doseStrength?: string;
      }
    | { ok: false; error: string } => {
    const trimmedQty = qtyStr.trim();
    let parsedQty: number | undefined;
    if (trimmedQty !== '') {
      parsedQty = parseOptionalQuantityInput(trimmedQty);
      if (parsedQty === undefined) {
        return {
          ok: false,
          error: 'Enter a positive quantity (e.g., 1, 2, or 0.5) or leave blank.',
        };
      }
    }

    const parentParsed = parseDosageAmountAndUnit(item.dosageMg);
    const parentQty = normalizeMedicationQuantity(item.quantity);
    const parentDosageMg = composeDosageString(
      item.dosageAmount ?? parentParsed.dosageAmount,
      item.dosageUnit ?? parentParsed.dosageUnit,
      item.dosageMg
    );

    const trimmedAmount = amountStr.trim();
    const composedSlotStrength = trimmedAmount
      ? composeDosageString(trimmedAmount, unit)
      : '';

    const normalizedParentDose = parentDosageMg.toLowerCase().replace(/\s+/g, '');
    const normalizedSlotDose = composedSlotStrength.toLowerCase().replace(/\s+/g, '');

    const quantityOverride =
      parsedQty !== undefined && (parentQty === undefined || parsedQty !== parentQty)
        ? parsedQty
        : undefined;
    const doseChanged =
      composedSlotStrength !== '' && normalizedSlotDose !== normalizedParentDose;

    return {
      ok: true,
      quantity: quantityOverride,
      doseAmount: doseChanged ? trimmedAmount : undefined,
      doseUnit: doseChanged ? unit : undefined,
      doseStrength: doseChanged ? composedSlotStrength : undefined,
    };
  };

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    const byCategory =
      catalogCategoryFilter === 'All'
        ? CATALOG
        : CATALOG.filter((item) => item.category === catalogCategoryFilter);
    if (!q) {
      return catalogCategoryFilter === 'All' ? byCategory.slice(0, 12) : byCategory;
    }
    return byCategory
      .filter(
        (item) =>
          item.genericName.toLowerCase().includes(q) ||
          item.brandNames.some((b) => b.toLowerCase().includes(q)) ||
          item.category.toLowerCase().includes(q) ||
          (item.keywords ?? []).some((k) => k.toLowerCase().includes(q))
      )
      .slice(0, 30);
  }, [catalogCategoryFilter, query]);

  const handleSelectCategory = (nextCat: TreatmentCategory) => {
    setTreatmentCategory(nextCat);
    const defaultOralRoute: TreatmentRoute =
      dosageUnit === 'gummy'
        ? 'gummy'
        : dosageUnit === 'mL' || dosageUnit === 'drops'
          ? 'oral_liquid'
          : 'oral_pill';
    const isOralSelected =
      treatmentRoute === 'oral' ||
      treatmentRoute === 'oral_pill' ||
      treatmentRoute === 'oral_liquid' ||
      treatmentRoute === 'gummy';
    if (nextCat === 'infusion') {
      if (isOralSelected) setTreatmentRoute('infusion');
      if (treatmentCadence === 'as_needed') setTreatmentCadence('interval');
    } else if (nextCat === 'as_needed') {
      setTreatmentCadence('as_needed');
      if (treatmentRoute === 'infusion') setTreatmentRoute(defaultOralRoute);
    } else {
      if (treatmentCadence === 'as_needed') setTreatmentCadence('daily');
      if (treatmentRoute === 'infusion') setTreatmentRoute(defaultOralRoute);
    }
  };

  const handleSelectCatalogItem = (item: MedicationCatalogItem) => {
    const formatted =
      item.brandNames.length > 0
        ? `${item.genericName} (${item.brandNames[0]})`
        : item.genericName;
    setSelectedName(formatted);
    setQuery(formatted);
    const parsed = parseDosageAmountAndUnit(item.typicalDosageMg);
    setDosageAmount(parsed.dosageAmount);
    setDosageUnit(parsed.dosageUnit);
    const kw = (item.keywords ?? []).map((k) => k.toLowerCase());
    const defaultOralRoute = resolveTreatmentRoute({
      dosageUnit: parsed.dosageUnit,
      name: item.genericName,
      keywords: item.keywords,
    });
    setDosageQuantity(
      defaultOralRoute === 'gummy' && parsed.dosageUnit !== 'gummy' ? '1' : ''
    );
    if (item.category === 'Vitamin / Supplement') {
      setTreatmentCategory('supplement');
      setTreatmentRoute(defaultOralRoute);
      setTreatmentCadence('daily');
    } else if (item.category === 'Infusion / Biologic') {
      setTreatmentCategory('infusion');
      const isInjection =
        kw.includes('injection') || kw.includes('subcutaneous') || item.id === 'med-198';
      setTreatmentRoute(isInjection ? 'injection' : 'infusion');
      setTreatmentCadence('interval');
    } else if (item.category === 'GI / Nausea Rescue') {
      const isRescue = kw.includes('rescue') || kw.includes('antiemetic');
      setTreatmentCategory(isRescue ? 'as_needed' : 'prescription');
      setTreatmentRoute(defaultOralRoute);
      setTreatmentCadence(isRescue ? 'as_needed' : 'daily');
    } else if (item.category === 'Dysautonomia / MCAS') {
      const isSupp = kw.includes('supplement');
      const isNasal =
        kw.includes('nasal spray') || kw.includes('antihistamine nasal spray');
      setTreatmentCategory(isSupp ? 'supplement' : 'prescription');
      setTreatmentRoute(isNasal ? 'other' : defaultOralRoute);
      setTreatmentCadence('daily');
    } else if (item.category === 'Metabolic / GLP-1') {
      const isOral = kw.includes('oral pill') || kw.includes('tablet');
      const isDailyInj = kw.includes('daily injection');
      setTreatmentCategory('prescription');
      setTreatmentRoute(isOral ? defaultOralRoute : 'injection');
      setTreatmentCadence(isOral || isDailyInj ? 'daily' : 'weekly');
    } else if (item.category === 'Asthma / Respiratory') {
      const isRescue =
        kw.includes('rescue') || kw.includes('rescue inhaler') || kw.includes('asthma flare');
      setTreatmentCategory(isRescue ? 'as_needed' : 'prescription');
      setTreatmentRoute('inhaler');
      setTreatmentCadence(isRescue ? 'as_needed' : 'daily');
    } else if (item.category === 'Cardiovascular / Cholesterol') {
      const isInj = kw.includes('injection');
      setTreatmentCategory('prescription');
      setTreatmentRoute(isInj ? 'injection' : defaultOralRoute);
      setTreatmentCadence(isInj ? 'interval' : 'daily');
    } else {
      setTreatmentCategory('prescription');
      setTreatmentRoute(defaultOralRoute);
      setTreatmentCadence('daily');
    }
    setShowDropdown(false);
  };

  const handleQuickLogCandidate = (
    candidate: QuickLogCandidate,
    overrideQuantity?: number | string,
    overrideTimeHHMM?: string
  ) => {
    const timestamp = buildOptionalDoseTimestamp(selectedDate, overrideTimeHHMM);
    const isBreakthrough =
      candidate.regimenType === 'prn' || candidate.category === 'as_needed';
    const resolvedQty =
      typeof overrideQuantity === 'string'
        ? parseOptionalQuantityInput(overrideQuantity)
        : normalizeMedicationQuantity(overrideQuantity);
    const entry: LoggedMedication = {
      id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: candidate.name,
      dosageMg: candidate.dosageMg,
      dosageAmount: candidate.dosageAmount,
      dosageUnit: candidate.dosageUnit,
      quantity: resolvedQty,
      relief: 'too_soon',
      regimenType: isBreakthrough ? 'prn' : 'daily',
      isBreakthrough,
      category: candidate.category,
      route: candidate.route,
      cadence: candidate.cadence,
      intervalHours: candidate.intervalHours,
      intervalDays: candidate.intervalDays,
      cycleDays: candidate.cycleDays,
      timestamp,
    };
    onChangeMedications([...normalizedSelectedDateMeds, entry]);
    const formattedDose = formatDoseSummaryWithQuantity(entry);
    const formattedTime = formatDoseTime12h(timestamp);
    setQuickLogConfirmation(
      buildDoseLogConfirmation(
        `Logged ${candidate.name}${formattedDose ? ` (${formattedDose})` : ''}${
          formattedTime ? ` at ${formattedTime}` : ''
        } for ${selectedDate}`,
        {
          regimenId: candidate.regimenId,
          medicationKey:
            candidate.medicationKey ?? (candidate.isFromRegimen ? undefined : candidate.key),
          name: candidate.name,
          dosageMg: candidate.dosageMg,
        }
      )
    );
  };

  const handleDismissQuickLogCandidate = (candidate: QuickLogCandidate) => {
    const label = `${candidate.name}${candidate.dosageMg ? ` (${candidate.dosageMg})` : ''}`;

    if (candidate.isFromRegimen) {
      const nextRegimen = savedRegimen.filter((item) => {
        const name = item.name.trim();
        const parsed = parseDosageAmountAndUnit(item.dosageMg);
        const unit = item.dosageUnit ?? parsed.dosageUnit;
        const dosage = composeDosageString(item.dosageAmount, item.dosageUnit, item.dosageMg);
        const category = resolveTreatmentCategory({
          category: item.category,
          regimenType: item.regimenType,
          route: item.route,
        });
        const route = resolveTreatmentRoute({
          route: item.route,
          category,
          dosageUnit: unit,
          name,
        });
        return buildQuickLogCandidateKey(name, dosage, category, route) !== candidate.key;
      });
      onChangeSavedRegimen(nextRegimen);

      if (candidate.hasHistoricalLogs && onChangeHiddenQuickLogKeys && !hiddenQuickLogKeySet.has(candidate.key)) {
        onChangeHiddenQuickLogKeys([...hiddenQuickLogKeys, candidate.key]);
      }

      setQuickLogConfirmation({
        message: `Removed ${label} from Quick-Log and Saved Active Regimen. Historical logs are preserved.`,
      });
      return;
    }

    if (onChangeHiddenQuickLogKeys && !hiddenQuickLogKeySet.has(candidate.key)) {
      onChangeHiddenQuickLogKeys([...hiddenQuickLogKeys, candidate.key]);
    }
    setQuickLogConfirmation({
      message: `Hid ${label} from Quick-Log. Past logged doses remain saved.`,
    });
  };

  const parsedIntervalHours = useMemo(() => {
    const num = Number.parseInt(intervalHoursInput, 10);
    return Number.isFinite(num) && num > 0 ? num : undefined;
  }, [intervalHoursInput]);

  const parsedIntervalDays = useMemo(() => {
    const num = Number.parseInt(intervalDaysInput, 10);
    return Number.isFinite(num) && num > 0 ? num : undefined;
  }, [intervalDaysInput]);

  const currentComposedDosage = useMemo(
    () => composeDosageString(dosageAmount, dosageUnit),
    [dosageAmount, dosageUnit]
  );

  const currentDoseQuantity = useMemo(
    () => parseOptionalQuantityInput(dosageQuantity),
    [dosageQuantity]
  );

  const resetDraftMedicationInputs = () => {
    setQuery('');
    setSelectedName('');
    setDosageAmount('');
    setDosageUnit('mg');
    setDosageQuantity('');
    setDosageTime('');
    setTreatmentCategory('prescription');
    setTreatmentRoute('oral_pill');
    setTreatmentCadence('daily');
    setIntervalHoursInput('6');
    setIntervalDaysInput('14');
    setCycleDaysInput('');
    setRelief('too_soon');
    setShowDropdown(false);
  };

  const handleAddMedication = () => {
    const nameToUse = (selectedName || query).trim();
    if (!nameToUse) return;
    const timestamp = buildOptionalDoseTimestamp(selectedDate, dosageTime);
    const isBreakthrough =
      treatmentCategory === 'as_needed' || treatmentCadence === 'as_needed';
    const regimenType: MedicationRegimenType = isBreakthrough ? 'prn' : 'daily';
    const entry: LoggedMedication = {
      id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: nameToUse,
      dosageMg: currentComposedDosage,
      dosageAmount: dosageAmount.trim(),
      dosageUnit,
      quantity: currentDoseQuantity,
      relief,
      regimenType,
      isBreakthrough,
      category: treatmentCategory,
      route: treatmentRoute,
      cadence: treatmentCadence,
      intervalHours: treatmentCadence === 'hourly' ? parsedIntervalHours : undefined,
      intervalDays: treatmentCadence === 'interval' ? parsedIntervalDays : undefined,
      cycleDays: treatmentCadence === 'cyclic' ? cycleDaysInput.trim() || undefined : undefined,
      timestamp,
    };
    onChangeMedications([...normalizedSelectedDateMeds, entry]);
    const addedKey = buildQuickLogCandidateKey(
      nameToUse,
      currentComposedDosage,
      treatmentCategory,
      treatmentRoute
    );
    if (onChangeHiddenQuickLogKeys && hiddenQuickLogKeySet.has(addedKey)) {
      onChangeHiddenQuickLogKeys(hiddenQuickLogKeys.filter((k) => k !== addedKey));
    }
    const formattedDose = formatDoseSummaryWithQuantity(entry);
    const formattedTime = formatDoseTime12h(timestamp);
    const matchedRegimenOpt = savedRegimenLookup.find(
      (opt) =>
        opt.medicationKey === addedKey ||
        opt.nameLower === nameToUse.toLowerCase()
    );
    setQuickLogConfirmation(
      buildDoseLogConfirmation(
        `Logged ${nameToUse}${formattedDose ? ` (${formattedDose})` : ''}${
          formattedTime ? ` at ${formattedTime}` : ''
        } for ${selectedDate}`,
        {
          regimenId: matchedRegimenOpt?.regimenId,
          medicationKey: addedKey,
          name: nameToUse,
          dosageMg: currentComposedDosage,
        }
      )
    );
    resetDraftMedicationInputs();
  };

  const handleUpdateRelief = (id: string, nextRelief: SymptomReliefOption) => {
    onChangeMedications(
      normalizedSelectedDateMeds.map((m) => (m.id === id ? { ...m, relief: nextRelief } : m))
    );
  };

  const handleUpdateDoseAmountAndUnit = (
    id: string,
    nextAmount: string,
    nextUnit: DosageUnit,
    nextQuantity?: number
  ) => {
    const nextDosageMg = composeDosageString(nextAmount, nextUnit);
    onChangeMedications(
      normalizedSelectedDateMeds.map((m) =>
        m.id === id
          ? {
              ...m,
              dosageAmount: nextAmount,
              dosageUnit: nextUnit,
              dosageMg: nextDosageMg,
              quantity: nextQuantity,
            }
          : m
      )
    );
  };

  const handleToggleBreakthrough = (id: string) => {
    onChangeMedications(
      normalizedSelectedDateMeds.map((m) => {
        if (m.id !== id) return m;
        const currentlyBreakthrough = m.isBreakthrough === true || m.regimenType === 'prn';
        const nextBreakthrough = !currentlyBreakthrough;
        const currentCategory = resolveTreatmentCategory(m);
        const nextCategory: TreatmentCategory = nextBreakthrough
          ? currentCategory === 'prescription'
            ? 'as_needed'
            : currentCategory
          : currentCategory === 'as_needed'
            ? 'prescription'
            : currentCategory;
        return {
          ...m,
          isBreakthrough: nextBreakthrough,
          regimenType: nextBreakthrough ? 'prn' : 'daily',
          category: nextCategory,
        };
      })
    );
  };

  const handleCustomDoseDateTimeChange = (id: string, dateTimeLocal: string) => {
    if (!dateTimeLocal.trim()) {
      onChangeMedications(
        normalizedSelectedDateMeds.map((m) =>
          m.id === id ? { ...m, timestamp: undefined } : m
        )
      );
      return;
    }
    const [datePart, timePart] = dateTimeLocal.split('T');
    if (!datePart || !timePart || !/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return;
    const [hh, mm] = timePart.split(':').map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) return;
    const nextTimestamp = buildTimestampForDate(datePart, hh, mm);
    onChangeMedications(
      normalizedSelectedDateMeds.map((m) =>
        m.id === id ? { ...m, timestamp: nextTimestamp } : m
      )
    );
  };

  const handleRemoveMedication = (id: string) => {
    onChangeMedications(normalizedSelectedDateMeds.filter((m) => m.id !== id));
  };

  const isPinnedInRegimen = (name: string, dosage: string) =>
    savedRegimen.some(
      (item) =>
        item.name.trim().toLowerCase() === name.trim().toLowerCase() &&
        item.dosageMg.trim().toLowerCase() === dosage.trim().toLowerCase()
    );

  const handleTogglePinRegimen = (
    name: string,
    dosage: string,
    type: MedicationRegimenType,
    details?: {
      category?: TreatmentCategory;
      route?: TreatmentRoute;
      dosageAmount?: string;
      dosageUnit?: DosageUnit;
      quantity?: number;
      cadence?: TreatmentCadence;
      intervalHours?: number;
      intervalDays?: number;
      cycleDays?: string;
      clearDraftOnPin?: boolean;
    }
  ) => {
    const trimmedName = name.trim();
    const trimmedDosage = dosage.trim();
    if (!trimmedName) return;

    const existing = savedRegimen.find(
      (item) =>
        item.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        item.dosageMg.trim().toLowerCase() === trimmedDosage.toLowerCase()
    );
    if (existing) {
      onChangeSavedRegimen(savedRegimen.filter((item) => item.id !== existing.id));
    } else {
      const parsed = parseDosageAmountAndUnit(trimmedDosage);
      const category = details?.category ?? (type === 'prn' ? 'as_needed' : 'prescription');
      const unit = details?.dosageUnit ?? parsed.dosageUnit;
      const route =
        details?.route ??
        resolveTreatmentRoute({ category, dosageUnit: unit, name: trimmedName });
      const cadence = details?.cadence ?? (type === 'prn' ? 'as_needed' : 'daily');
      const next: SavedRegimenItem = {
        id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmedName,
        dosageMg: trimmedDosage,
        regimenType: type,
        category,
        route,
        dosageAmount: details?.dosageAmount ?? parsed.dosageAmount,
        dosageUnit: unit,
        quantity: normalizeMedicationQuantity(details?.quantity),
        cadence,
        intervalHours: cadence === 'hourly' ? details?.intervalHours : undefined,
        intervalDays: cadence === 'interval' ? details?.intervalDays : undefined,
        cycleDays: cadence === 'cyclic' ? details?.cycleDays : undefined,
      };
      onChangeSavedRegimen([...savedRegimen, next]);
      const pinnedKey = buildQuickLogCandidateKey(trimmedName, trimmedDosage, category, route);
      if (onChangeHiddenQuickLogKeys && hiddenQuickLogKeySet.has(pinnedKey)) {
        onChangeHiddenQuickLogKeys(hiddenQuickLogKeys.filter((k) => k !== pinnedKey));
      }
      setRegimenExpanded(true);
      setRegimenNotice({
        message: `Pinned ${trimmedName}${trimmedDosage ? ` (${trimmedDosage})` : ''} to Saved Active Regimen.`,
      });
      if (details?.clearDraftOnPin) {
        resetDraftMedicationInputs();
      }
    }
  };

  const cancelEditingRegimenItem = () => {
    setEditingRegimenId(null);
    setRegimenEditError(null);
  };

  const startEditingRegimenItem = (item: SavedRegimenItem) => {
    if (editingRegimenId === item.id) {
      cancelEditingRegimenItem();
      return;
    }
    const parsed = parseDosageAmountAndUnit(item.dosageMg);
    const initialAmount = (item.dosageAmount ?? parsed.dosageAmount).trim();
    const initialUnit = item.dosageUnit ?? parsed.dosageUnit;
    const initialQuantity = normalizeMedicationQuantity(item.quantity);
    const initialCategory = resolveTreatmentCategory({
      category: item.category,
      regimenType: item.regimenType,
      route: item.route,
    });
    const initialRoute = resolveTreatmentRoute({
      route: item.route,
      category: initialCategory,
      dosageUnit: initialUnit,
      name: item.name,
    });
    const initialCadence: TreatmentCadence =
      item.cadence ?? (item.regimenType === 'prn' ? 'as_needed' : 'daily');

    setEditingRegimenId(item.id);
    setRegimenEditName(item.name);
    setRegimenEditAmount(initialAmount);
    setRegimenEditUnit(initialUnit);
    setRegimenEditQuantity(initialQuantity !== undefined ? String(initialQuantity) : '');
    setRegimenEditCategory(initialCategory);
    setRegimenEditRoute(initialRoute);
    setRegimenEditCadence(initialCadence);
    setRegimenEditIntervalHours(
      item.intervalHours && item.intervalHours > 0 ? String(item.intervalHours) : '6'
    );
    setRegimenEditIntervalDays(
      item.intervalDays && item.intervalDays > 0 ? String(item.intervalDays) : '14'
    );
    setRegimenEditCycleDays(item.cycleDays ?? '');
    if (inlineScheduleRegimenId !== null) {
      setInlineScheduleRegimenId(null);
      setInlineScheduleError(null);
    }
    setRegimenEditError(null);
    setRegimenExpanded(true);
  };

  const handleEditRegimenCategoryChange = (nextCategory: TreatmentCategory) => {
    setRegimenEditCategory(nextCategory);
    setRegimenEditError(null);
    if (nextCategory === 'as_needed') {
      setRegimenEditCadence('as_needed');
    } else if (regimenEditCadence === 'as_needed') {
      setRegimenEditCadence(nextCategory === 'infusion' ? 'interval' : 'daily');
    }
  };

  const handleSaveRegimenItem = (itemId: string) => {
    setRegimenEditError(null);
    const trimmedName = regimenEditName.trim();
    if (!trimmedName) {
      setRegimenEditError('Enter a medication or treatment name.');
      return;
    }

    let nextQuantity: number | undefined = undefined;
    const trimmedQty = regimenEditQuantity.trim();
    if (trimmedQty !== '') {
      const parsedQtyRaw = Number(trimmedQty.replace(/,/g, '.'));
      if (!Number.isFinite(parsedQtyRaw) || parsedQtyRaw <= 0) {
        setRegimenEditError('Enter a valid quantity greater than 0, or leave blank.');
        return;
      }
      nextQuantity = Math.round(parsedQtyRaw * 1000) / 1000;
    }

    let nextIntervalHours: number | undefined;
    if (regimenEditCadence === 'hourly') {
      const parsedHours = Number.parseInt(regimenEditIntervalHours.trim(), 10);
      if (!Number.isFinite(parsedHours) || parsedHours < 1) {
        setRegimenEditError('Enter a valid hourly interval (1 or more hours).');
        return;
      }
      nextIntervalHours = parsedHours;
    }

    let nextIntervalDays: number | undefined;
    if (regimenEditCadence === 'interval') {
      const parsedDays = Number.parseInt(regimenEditIntervalDays.trim(), 10);
      if (!Number.isFinite(parsedDays) || parsedDays < 1) {
        setRegimenEditError('Enter a valid day interval (1 or more days).');
        return;
      }
      nextIntervalDays = parsedDays;
    }

    const trimmedCycleDays = regimenEditCycleDays.trim();
    const trimmedAmount = regimenEditAmount.trim();
    const composedDosage = composeDosageString(trimmedAmount, regimenEditUnit);
    const nextRegimenType: MedicationRegimenType =
      regimenEditCategory === 'as_needed' || regimenEditCadence === 'as_needed'
        ? 'prn'
        : 'daily';

    onChangeSavedRegimen(
      savedRegimen.map((item) =>
        item.id === itemId
          ? {
              ...item,
              name: trimmedName,
              dosageAmount: trimmedAmount,
              dosageUnit: regimenEditUnit,
              dosageMg: composedDosage,
              quantity: nextQuantity,
              category: regimenEditCategory,
              route: regimenEditRoute,
              cadence: regimenEditCadence,
              regimenType: nextRegimenType,
              intervalHours: regimenEditCadence === 'hourly' ? nextIntervalHours : undefined,
              intervalDays: regimenEditCadence === 'interval' ? nextIntervalDays : undefined,
              cycleDays:
                regimenEditCadence === 'cyclic' ? trimmedCycleDays || undefined : undefined,
            }
          : item
      )
    );

    const updatedMedKey = buildQuickLogCandidateKey(
      trimmedName,
      composedDosage,
      regimenEditCategory,
      regimenEditRoute
    );
    if (reminders.some((r) => r.regimenId === itemId)) {
      onChangeReminders(
        reminders.map((r) =>
          r.regimenId === itemId
            ? {
                ...r,
                medicationName: trimmedName,
                medicationKey: updatedMedKey,
              }
            : r
        )
      );
    }

    const summary = formatDoseSummaryWithQuantity({
      dosageAmount: trimmedAmount,
      dosageUnit: regimenEditUnit,
      dosageMg: composedDosage,
      quantity: nextQuantity,
    });
    setEditingRegimenId(null);
    setRegimenEditError(null);
    setRegimenNotice({
      message: `Updated ${trimmedName}${summary ? ` (${summary})` : ''} in Saved Active Regimen. Existing logged doses remain unchanged.`,
    });
  };

  const handleLogAllDailyRegimen = () => {
    const dailyItems = savedRegimen.filter((r) =>
      r.cadence ? r.cadence === 'daily' : r.regimenType === 'daily'
    );
    if (dailyItems.length === 0) {
      setRegimenNotice({
        message: 'Pin at least one Daily treatment to use Log All Daily.',
      });
      return;
    }

    const timestamp = buildOptionalDoseTimestamp(selectedDate);
    const toAdd: LoggedMedication[] = [];
    const loggedMatchTargets: DoseTimerMatchTarget[] = [];
    for (const item of dailyItems) {
      const alreadyLogged = normalizedSelectedDateMeds.some(
        (m) =>
          m.name.trim().toLowerCase() === item.name.trim().toLowerCase() &&
          m.dosageMg.trim().toLowerCase() === item.dosageMg.trim().toLowerCase()
      );
      if (!alreadyLogged) {
        const parsed = parseDosageAmountAndUnit(item.dosageMg);
        const category = resolveTreatmentCategory({
          category: item.category,
          regimenType: item.regimenType,
          route: item.route,
        });
        const unit = item.dosageUnit ?? parsed.dosageUnit;
        const route = resolveTreatmentRoute({
          route: item.route,
          category,
          dosageUnit: unit,
          name: item.name,
        });
        toAdd.push({
          id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: item.name,
          dosageMg: item.dosageMg,
          dosageAmount: item.dosageAmount ?? parsed.dosageAmount,
          dosageUnit: unit,
          quantity: normalizeMedicationQuantity(item.quantity),
          relief: 'too_soon',
          regimenType: 'daily',
          isBreakthrough: false,
          category,
          route,
          cadence: item.cadence ?? 'daily',
          intervalHours: item.intervalHours,
          intervalDays: item.intervalDays,
          cycleDays: item.cycleDays,
          timestamp,
        });
        loggedMatchTargets.push({
          regimenId: item.id,
          medicationKey: buildQuickLogCandidateKey(item.name.trim(), item.dosageMg, category, route),
          name: item.name,
          dosageMg: item.dosageMg,
        });
      }
    }

    if (toAdd.length === 0) {
      setRegimenNotice({
        message: `All ${dailyItems.length} daily treatments are already logged for ${selectedDate}.`,
      });
      return;
    }

    onChangeMedications([...normalizedSelectedDateMeds, ...toAdd]);
    const confirmation = buildDoseLogConfirmation(
      `Logged ${toAdd.length} daily treatment${toAdd.length > 1 ? 's' : ''} for ${selectedDate}.`,
      loggedMatchTargets
    );
    setRegimenNotice(confirmation);
    setQuickLogConfirmation(confirmation);
  };

  const buildValidatedReminder = (draft: {
    cadence: UnifiedReminderCadence;
    clockTime: string;
    intervalDaysStr: string;
    anchorDate: string;
    intervalHoursStr: string;
    intervalMinutesStr: string;
    startMode: 'now' | 'custom_today';
    startTime: string;
    label: string;
    regimenId?: string;
    medicationName?: string;
    medicationKey?: string;
    quantity?: number;
    doseAmount?: string;
    doseUnit?: DosageUnit;
    doseStrength?: string;
  }): { ok: true; reminder: MedicationReminder } | { ok: false; error: string } => {
    const id = `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const usedIds = new Set<number>(
      reminders
        .map((r) => r.notificationId)
        .filter((nid): nid is number => typeof nid === 'number' && nid > 0)
    );
    const linkedRegimenId = draft.regimenId?.trim() || undefined;
    const linkedMedicationName = draft.medicationName?.trim() || undefined;
    const linkedMedicationKey = draft.medicationKey?.trim() || undefined;
    const newLinkKey = (
      linkedRegimenId ||
      linkedMedicationKey ||
      linkedMedicationName ||
      ''
    )
      .trim()
      .toLowerCase();
    const newSlotDoseKey = `${draft.quantity ?? ''}::${(draft.doseStrength ?? '').toLowerCase().replace(/\s+/g, '')}`;

    if (draft.cadence === 'interval_hours') {
      const parsedHours = Number.parseInt(draft.intervalHoursStr.trim() || '0', 10);
      const parsedMins = Number.parseInt(draft.intervalMinutesStr.trim() || '0', 10);
      if (
        !Number.isFinite(parsedHours) ||
        !Number.isFinite(parsedMins) ||
        parsedHours < 0 ||
        parsedMins < 0
      ) {
        return { ok: false, error: 'Enter valid non-negative hours and minutes.' };
      }
      const totalMinutes = parsedHours * 60 + parsedMins;
      if (totalMinutes < 1 || totalMinutes > 10080) {
        return {
          ok: false,
          error: 'Enter an interval between 1 minute and 7 days (168 hours).',
        };
      }

      let anchorTimestampMs = Date.now();
      let startTime = formatDoseTime24h(new Date(anchorTimestampMs).toISOString()) || '09:00';
      if (draft.startMode === 'custom_today') {
        const parsedStart = parseHHMM(draft.startTime);
        if (!parsedStart) {
          return {
            ok: false,
            error: 'Pick a valid start time, or tap Start Now.',
          };
        }
        const customMs = parseDoseTimestampMs(draft.startTime, todayISO);
        if (customMs === null) {
          return { ok: false, error: 'Enter a valid start time.' };
        }
        anchorTimestampMs = customMs;
        startTime = `${String(parsedStart.hours).padStart(2, '0')}:${String(
          parsedStart.minutes
        ).padStart(2, '0')}`;
      }

      const intervalLabel = formatIntervalDurationLabel(totalMinutes);
      const intervalHours = Math.round((totalMinutes / 60) * 100) / 100;
      const normalizedLabel =
        draft.label.trim() ||
        (linkedMedicationName
          ? `${linkedMedicationName} (${intervalLabel})`
          : `${intervalLabel} Timer`);
      const duplicateExists = reminders.some((r) => {
        const existingLinkKey = (
          r.regimenId ||
          r.medicationKey ||
          r.medicationName ||
          ''
        )
          .trim()
          .toLowerCase();
        const existingSlotDoseKey = `${r.quantity ?? ''}::${(r.doseStrength ?? '').toLowerCase().replace(/\s+/g, '')}`;
        return (
          resolveReminderScheduleMode(r) === 'interval' &&
          r.intervalMinutes === totalMinutes &&
          r.label.trim().toLowerCase() === normalizedLabel.toLowerCase() &&
          existingLinkKey === newLinkKey &&
          existingSlotDoseKey === newSlotDoseKey
        );
      });
      if (duplicateExists) {
        return {
          ok: false,
          error: 'An interval timer with this duration and label already exists.',
        };
      }

      const firstDueTime = formatDoseTime24h(
        new Date(anchorTimestampMs + totalMinutes * 60_000).toISOString()
      );
      return {
        ok: true,
        reminder: {
          id,
          time: firstDueTime || '09:00',
          label: normalizedLabel,
          enabled: true,
          scheduleMode: 'interval',
          intervalMinutes: totalMinutes,
          intervalHours,
          startTime,
          anchorTimestampMs,
          regimenId: linkedRegimenId,
          medicationName: linkedMedicationName,
          medicationKey: linkedMedicationKey,
          quantity: draft.quantity,
          doseAmount: draft.doseAmount,
          doseUnit: draft.doseUnit,
          doseStrength: draft.doseStrength,
          notificationId: computeReminderNotificationId(
            {
              id,
              time: firstDueTime || '09:00',
              label: normalizedLabel,
              scheduleMode: 'interval',
              intervalMinutes: totalMinutes,
            },
            usedIds
          ),
        },
      };
    }

    const parsedClock = parseHHMM(draft.clockTime);
    if (!parsedClock) {
      return { ok: false, error: 'Choose a valid clock time.' };
    }

    let repeatIntervalDays: number | undefined;
    let repeatAnchorDate: string | undefined;
    if (draft.cadence === 'interval_days') {
      const parsedDays = Number.parseInt(draft.intervalDaysStr.trim(), 10);
      if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 365) {
        return { ok: false, error: 'Enter a day interval between 1 and 365.' };
      }
      repeatIntervalDays = parsedDays;
      repeatAnchorDate = /^\d{4}-\d{2}-\d{2}$/.test(draft.anchorDate)
        ? draft.anchorDate
        : todayISO;
    }

    const resolvedRepeatRule: ReminderRepeatRule =
      draft.cadence === 'interval_days' && repeatIntervalDays === 1
        ? 'daily'
        : draft.cadence;
    if (resolvedRepeatRule === 'daily') {
      repeatIntervalDays = undefined;
      repeatAnchorDate = undefined;
    }

    const normalizedLabel =
      draft.label.trim() || linkedMedicationName || 'Daily Dose';
    const time = `${String(parsedClock.hours).padStart(2, '0')}:${String(
      parsedClock.minutes
    ).padStart(2, '0')}`;
    const duplicateExists = reminders.some((r) => {
      const existingLinkKey = (
        r.regimenId ||
        r.medicationKey ||
        r.medicationName ||
        ''
      )
        .trim()
        .toLowerCase();
      const existingSlotDoseKey = `${r.quantity ?? ''}::${(r.doseStrength ?? '').toLowerCase().replace(/\s+/g, '')}`;
      return (
        resolveReminderScheduleMode(r) === 'fixed_time' &&
        resolveReminderRepeatRule(r) === resolvedRepeatRule &&
        (resolvedRepeatRule !== 'interval_days' ||
          Math.max(1, Math.round(r.repeatIntervalDays ?? 2)) === repeatIntervalDays) &&
        r.time.trim() === time &&
        r.label.trim().toLowerCase() === normalizedLabel.toLowerCase() &&
        existingLinkKey === newLinkKey &&
        existingSlotDoseKey === newSlotDoseKey
      );
    });
    if (duplicateExists) {
      return {
        ok: false,
        error: 'Reminder already exists for this time and schedule.',
      };
    }

    return {
      ok: true,
      reminder: {
        id,
        time,
        label: normalizedLabel,
        enabled: true,
        scheduleMode: 'fixed_time',
        repeatRule: resolvedRepeatRule,
        repeatIntervalDays,
        repeatAnchorDate,
        regimenId: linkedRegimenId,
        medicationName: linkedMedicationName,
        medicationKey: linkedMedicationKey,
        quantity: draft.quantity,
        doseAmount: draft.doseAmount,
        doseUnit: draft.doseUnit,
        doseStrength: draft.doseStrength,
        notificationId: computeReminderNotificationId(
          { id, time, label: normalizedLabel, scheduleMode: 'fixed_time' },
          usedIds
        ),
      },
    };
  };

  const handleAddInlineRegimenSchedule = (
    item: SavedRegimenItem,
    regimenCandidateKey: string
  ) => {
    setInlineScheduleError(null);
    const overrideRes = resolveSlotOverridePayload(
      item,
      inlineSlotQuantity,
      inlineSlotAmount,
      inlineSlotUnit
    );
    if (!overrideRes.ok) {
      setInlineScheduleError(overrideRes.error);
      return;
    }

    const result = buildValidatedReminder({
      cadence: inlineCadence,
      clockTime: inlineTime,
      intervalDaysStr: inlineIntervalDays,
      anchorDate: inlineAnchorDate,
      intervalHoursStr: inlineIntervalHours,
      intervalMinutesStr: inlineIntervalMinutes,
      startMode: inlineStartMode,
      startTime: inlineStartTime,
      label: inlineLabel,
      regimenId: item.id,
      medicationName: item.name.trim(),
      medicationKey: regimenCandidateKey,
      quantity: overrideRes.quantity,
      doseAmount: overrideRes.doseAmount,
      doseUnit: overrideRes.doseUnit,
      doseStrength: overrideRes.doseStrength,
    });
    if (!result.ok) {
      setInlineScheduleError(result.error);
      return;
    }
    const nextReminders = [...reminders, result.reminder];
    onChangeReminders(nextReminders);
    void notificationService.syncScheduledReminders(
      nextReminders,
      discreetNotificationText
    );
    setInlineScheduleRegimenId(null);
    setInlineLabel('');
    setInlineStartTime(formatDoseTime24h(new Date().toISOString()) || '09:00');
  };

  const cancelEditingSchedule = () => {
    setEditingScheduleId(null);
    setEditScheduleResetTimer(false);
    setEditScheduleStartMode('preserved');
    setEditScheduleError(null);
  };

  const startEditingSchedule = (rem: MedicationReminder, item: SavedRegimenItem) => {
    if (editingScheduleId === rem.id) {
      cancelEditingSchedule();
      return;
    }
    if (editingRegimenId !== null) {
      cancelEditingRegimenItem();
    }
    if (inlineScheduleRegimenId !== null) {
      setInlineScheduleRegimenId(null);
      setInlineScheduleError(null);
    }
    setEditScheduleError(null);
    setEditScheduleResetTimer(false);
    setEditScheduleStartMode('preserved');
    setEditingScheduleId(rem.id);
    setEditScheduleEnabled(rem.enabled);
    setCollapsedRegimenScheduleIds((prev) =>
      prev[item.id] ? { ...prev, [item.id]: false } : prev
    );

    const mode = resolveReminderScheduleMode(rem);
    const rule = resolveReminderRepeatRule(rem);
    const fallbackNowHHMM = formatDoseTime24h(new Date().toISOString()) || '09:00';
    if (mode === 'interval') {
      const totalMins = Math.max(1, Math.round(rem.intervalMinutes ?? 360));
      const resolvedAnchor = resolveIntervalAnchorMs(rem, Date.now());
      const savedStart = parseHHMM(rem.startTime)
        ? formatDoseTime24h(rem.startTime)
        : resolvedAnchor !== null
          ? formatDoseTime24h(new Date(resolvedAnchor).toISOString())
          : parseHHMM(rem.time)
            ? formatDoseTime24h(rem.time)
            : fallbackNowHHMM;
      setEditScheduleCadence('interval_hours');
      setEditScheduleIntervalHours(String(Math.floor(totalMins / 60)));
      setEditScheduleIntervalMinutes(String(totalMins % 60));
      setEditScheduleStartTime(savedStart || fallbackNowHHMM);
      setEditScheduleTime(rem.time || savedStart || '09:00');
      setEditScheduleIntervalDays('2');
      setEditScheduleAnchorDate(todayISO);
    } else if (rule === 'interval_days') {
      setEditScheduleCadence('interval_days');
      setEditScheduleTime(rem.time || '09:00');
      setEditScheduleStartTime(rem.time || fallbackNowHHMM);
      setEditScheduleIntervalDays(
        String(Math.max(1, Math.round(rem.repeatIntervalDays ?? 2)))
      );
      setEditScheduleAnchorDate(
        rem.repeatAnchorDate && /^\d{4}-\d{2}-\d{2}$/.test(rem.repeatAnchorDate)
          ? rem.repeatAnchorDate
          : todayISO
      );
      setEditScheduleIntervalHours('6');
      setEditScheduleIntervalMinutes('0');
    } else {
      setEditScheduleCadence(
        rule === 'weekdays' || rule === 'weekends' ? rule : 'daily'
      );
      setEditScheduleTime(rem.time || '09:00');
      setEditScheduleStartTime(rem.time || fallbackNowHHMM);
      setEditScheduleIntervalDays('2');
      setEditScheduleAnchorDate(todayISO);
      setEditScheduleIntervalHours('6');
      setEditScheduleIntervalMinutes('0');
    }

    const scheduleLabel = formatReminderRepeatRuleLabel(rem);
    const isDefaultLabel =
      rem.label.trim().toLowerCase() === item.name.trim().toLowerCase() ||
      rem.label.trim().toLowerCase() ===
        `${item.name.trim()} (${scheduleLabel})`.toLowerCase();
    setEditScheduleLabel(isDefaultLabel ? '' : rem.label);
    const effectiveDose = resolveReminderEffectiveDose(rem, item);
    setEditScheduleSlotQuantity(
      effectiveDose.quantity !== undefined ? String(effectiveDose.quantity) : ''
    );
    setEditScheduleSlotAmount(effectiveDose.dosageAmount);
    setEditScheduleSlotUnit(effectiveDose.dosageUnit);
  };

  const handleSaveEditedSchedule = (
    rem: MedicationReminder,
    item: SavedRegimenItem,
    regimenCandidateKey: string
  ) => {
    setEditScheduleError(null);
    const overrideRes = resolveSlotOverridePayload(
      item,
      editScheduleSlotQuantity,
      editScheduleSlotAmount,
      editScheduleSlotUnit
    );
    if (!overrideRes.ok) {
      setEditScheduleError(overrideRes.error);
      return;
    }
    const newSlotDoseKey = `${overrideRes.quantity ?? ''}::${(overrideRes.doseStrength ?? '').toLowerCase().replace(/\s+/g, '')}`;
    const previousMode = resolveReminderScheduleMode(rem);
    const preservedRegimenId = rem.regimenId?.trim() || item.id;
    const preservedMedName = rem.medicationName?.trim() || item.name.trim();
    const preservedMedKey = rem.medicationKey?.trim() || regimenCandidateKey;
    const linkKey = (preservedRegimenId || preservedMedKey || preservedMedName || '')
      .trim()
      .toLowerCase();

    let updatedReminder: MedicationReminder;
    let summaryText: string;

    if (editScheduleCadence === 'interval_hours') {
      const parsedHours = Number.parseInt(editScheduleIntervalHours.trim() || '0', 10);
      const parsedMins = Number.parseInt(editScheduleIntervalMinutes.trim() || '0', 10);
      if (
        !Number.isFinite(parsedHours) ||
        !Number.isFinite(parsedMins) ||
        parsedHours < 0 ||
        parsedMins < 0
      ) {
        setEditScheduleError('Enter valid non-negative hours and minutes.');
        return;
      }
      const totalMinutes = parsedHours * 60 + parsedMins;
      if (totalMinutes < 1 || totalMinutes > 10080) {
        setEditScheduleError(
          'Enter an interval between 1 minute and 7 days (168 hours).'
        );
        return;
      }

      const intervalLabel = formatIntervalDurationLabel(totalMinutes);
      const normalizedLabel =
        editScheduleLabel.trim() || `${preservedMedName} (${intervalLabel})`;

      const duplicateExists = reminders.some((r) => {
        if (r.id === rem.id) return false;
        const existingLinkKey = (
          r.regimenId ||
          r.medicationKey ||
          r.medicationName ||
          ''
        )
          .trim()
          .toLowerCase();
        const existingSlotDoseKey = `${r.quantity ?? ''}::${(r.doseStrength ?? '').toLowerCase().replace(/\s+/g, '')}`;
        return (
          resolveReminderScheduleMode(r) === 'interval' &&
          r.intervalMinutes === totalMinutes &&
          r.label.trim().toLowerCase() === normalizedLabel.toLowerCase() &&
          existingLinkKey === linkKey &&
          existingSlotDoseKey === newSlotDoseKey
        );
      });
      if (duplicateExists) {
        setEditScheduleError(
          'Another interval timer with this duration and label already exists.'
        );
        return;
      }

      const existingAnchorMs =
        previousMode === 'interval' ? resolveIntervalAnchorMs(rem, Date.now()) : null;
      let anchorTimestampMs: number;
      let startTime: string;
      let shouldResetAnchor = false;

      if (editScheduleResetTimer || editScheduleStartMode === 'now') {
        anchorTimestampMs = Date.now();
        startTime =
          formatDoseTime24h(new Date(anchorTimestampMs).toISOString()) || '09:00';
        shouldResetAnchor = true;
      } else if (
        editScheduleStartMode === 'custom_today' ||
        previousMode !== 'interval' ||
        existingAnchorMs === null
      ) {
        const parsedStart = parseHHMM(editScheduleStartTime);
        if (!parsedStart) {
          setEditScheduleError('Pick a valid start time, or tap Now.');
          return;
        }
        const customMs = parseDoseTimestampMs(editScheduleStartTime, todayISO);
        if (customMs === null) {
          setEditScheduleError('Enter a valid start time.');
          return;
        }
        anchorTimestampMs = customMs;
        startTime = `${String(parsedStart.hours).padStart(2, '0')}:${String(
          parsedStart.minutes
        ).padStart(2, '0')}`;
        shouldResetAnchor = true;
      } else {
        anchorTimestampMs = existingAnchorMs;
        startTime = parseHHMM(rem.startTime)
          ? formatDoseTime24h(rem.startTime)
          : formatDoseTime24h(new Date(existingAnchorMs).toISOString()) || '09:00';
      }

      const intervalHours = Math.round((totalMinutes / 60) * 100) / 100;
      const nextDueTime =
        formatDoseTime24h(
          new Date(anchorTimestampMs + totalMinutes * 60_000).toISOString()
        ) ||
        rem.time ||
        '09:00';

      updatedReminder = {
        ...rem,
        id: rem.id,
        notificationId: rem.notificationId,
        regimenId: preservedRegimenId,
        medicationName: preservedMedName,
        medicationKey: preservedMedKey,
        scheduleMode: 'interval',
        intervalMinutes: totalMinutes,
        intervalHours,
        startTime,
        anchorTimestampMs,
        time: nextDueTime,
        label: normalizedLabel,
        enabled: editScheduleEnabled,
        repeatRule: undefined,
        repeatIntervalDays: undefined,
        repeatAnchorDate: undefined,
        quantity: overrideRes.quantity,
        doseAmount: overrideRes.doseAmount,
        doseUnit: overrideRes.doseUnit,
        doseStrength: overrideRes.doseStrength,
        snoozedUntilMs: shouldResetAnchor ? undefined : rem.snoozedUntilMs,
        lastTriggeredMs: shouldResetAnchor ? undefined : rem.lastTriggeredMs,
      };
      summaryText = `${intervalLabel} · Starts ${formatClockTime12h(startTime)}${
        editScheduleEnabled ? '' : ' · Paused'
      }`;
    } else {
      const parsedClock = parseHHMM(editScheduleTime);
      if (!parsedClock) {
        setEditScheduleError('Choose a valid clock time.');
        return;
      }

      let repeatIntervalDays: number | undefined;
      let repeatAnchorDate: string | undefined;
      if (editScheduleCadence === 'interval_days') {
        const parsedDays = Number.parseInt(editScheduleIntervalDays.trim(), 10);
        if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 365) {
          setEditScheduleError('Enter a day interval between 1 and 365.');
          return;
        }
        repeatIntervalDays = parsedDays;
        repeatAnchorDate = /^\d{4}-\d{2}-\d{2}$/.test(editScheduleAnchorDate)
          ? editScheduleAnchorDate
          : todayISO;
      }

      const resolvedRepeatRule: ReminderRepeatRule =
        editScheduleCadence === 'interval_days' && repeatIntervalDays === 1
          ? 'daily'
          : editScheduleCadence;
      if (resolvedRepeatRule === 'daily') {
        repeatIntervalDays = undefined;
        repeatAnchorDate = undefined;
      }

      const normalizedLabel = editScheduleLabel.trim() || preservedMedName || 'Daily Dose';
      const time = `${String(parsedClock.hours).padStart(2, '0')}:${String(
        parsedClock.minutes
      ).padStart(2, '0')}`;

      const duplicateExists = reminders.some((r) => {
        if (r.id === rem.id) return false;
        const existingLinkKey = (
          r.regimenId ||
          r.medicationKey ||
          r.medicationName ||
          ''
        )
          .trim()
          .toLowerCase();
        const existingSlotDoseKey = `${r.quantity ?? ''}::${(r.doseStrength ?? '').toLowerCase().replace(/\s+/g, '')}`;
        return (
          resolveReminderScheduleMode(r) === 'fixed_time' &&
          resolveReminderRepeatRule(r) === resolvedRepeatRule &&
          (resolvedRepeatRule !== 'interval_days' ||
            Math.max(1, Math.round(r.repeatIntervalDays ?? 2)) === repeatIntervalDays) &&
          r.time.trim() === time &&
          r.label.trim().toLowerCase() === normalizedLabel.toLowerCase() &&
          existingLinkKey === linkKey &&
          existingSlotDoseKey === newSlotDoseKey
        );
      });
      if (duplicateExists) {
        setEditScheduleError(
          'Another reminder already exists for this time and schedule.'
        );
        return;
      }

      const switchedFromInterval = previousMode === 'interval';
      updatedReminder = {
        ...rem,
        id: rem.id,
        notificationId: rem.notificationId,
        regimenId: preservedRegimenId,
        medicationName: preservedMedName,
        medicationKey: preservedMedKey,
        scheduleMode: 'fixed_time',
        time,
        label: normalizedLabel,
        enabled: editScheduleEnabled,
        repeatRule: resolvedRepeatRule,
        repeatIntervalDays,
        repeatAnchorDate,
        intervalMinutes: undefined,
        intervalHours: undefined,
        startTime: undefined,
        anchorTimestampMs: undefined,
        quantity: overrideRes.quantity,
        doseAmount: overrideRes.doseAmount,
        doseUnit: overrideRes.doseUnit,
        doseStrength: overrideRes.doseStrength,
        snoozedUntilMs: switchedFromInterval ? undefined : rem.snoozedUntilMs,
        lastTriggeredMs: switchedFromInterval ? undefined : rem.lastTriggeredMs,
      };
      summaryText = `${formatClockTime12h(time)} · ${formatReminderRepeatRuleLabel(updatedReminder)}${
        editScheduleEnabled ? '' : ' · Paused'
      }`;
    }

    const nextReminders = reminders.map((r) => (r.id === rem.id ? updatedReminder : r));
    onChangeReminders(nextReminders);
    void notificationService.syncScheduledReminders(
      nextReminders,
      discreetNotificationText
    );
    const updatedDoseLabel = formatCompactSlotDose(
      resolveReminderEffectiveDose(updatedReminder, item)
    );
    setRegimenNotice({
      message: `Updated schedule for ${item.name} (${summaryText}${
        updatedDoseLabel ? ` · ${updatedDoseLabel}` : ''
      }).`,
    });
    cancelEditingSchedule();
  };

  const handleToggleReminder = (id: string) => {
    onChangeReminders(
      reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleRestartIntervalTimer = (id: string) => {
    const now = Date.now();
    onChangeReminders(
      reminders.map((r) => (r.id === id ? restartIntervalReminder(r, now) : r))
    );
  };

  const handleRestartMatchingTimerFromBanner = (
    timer: NonNullable<DoseLogConfirmation['matchingTimer']>,
    target: 'quick' | 'regimen'
  ) => {
    handleRestartIntervalTimer(timer.id);
    const nextNotice: DoseLogConfirmation = {
      message: `Restarted "${timer.label}" (${timer.scheduleLabel}) from now.`,
    };
    if (target === 'regimen') {
      setRegimenNotice(nextNotice);
    } else {
      setQuickLogConfirmation(nextNotice);
    }
  };

  const handleSnoozeReminder = (id: string, snoozeMinutes = 15) => {
    const now = Date.now();
    onChangeReminders(
      reminders.map((r) => (r.id === id ? snoozeReminder(r, snoozeMinutes, now) : r))
    );
  };

  const handleClearReminderSnooze = (id: string) => {
    onChangeReminders(
      reminders.map((r) => (r.id === id ? clearReminderSnooze(r) : r))
    );
  };

  const handleRemoveReminder = (id: string) => {
    if (editingScheduleId === id) {
      cancelEditingSchedule();
    }
    onChangeReminders(reminders.filter((r) => r.id !== id));
  };

  const handleTestDiscreetAlert = async () => {
    const body = discreetNotificationText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT;
    const perm = await notificationService.requestPermission();
    const delivery = await notificationService.triggerDiscreetBrowserAlert(body);
    if (delivery === 'native') {
      setNotifStatus(`Scheduled discreet Android lock-screen alert: "${body}"`);
    } else if (perm === 'granted') {
      setNotifStatus(`Sent discreet alert: "${body}"`);
    } else {
      setNotifStatus(
        `In-app alert active. Lock-screen preview: "${body}"`
      );
    }
  };

  const dailySavedCount = savedRegimen.filter((r) =>
    r.cadence ? r.cadence === 'daily' : r.regimenType === 'daily'
  ).length;
  const sortedReminders = useMemo(
    () => sortRemindersByNextDue(reminders, nowMs),
    [reminders, nowMs]
  );

  // Group sorted reminders by regimenId with normalized name/dosage fallback for legacy entries
  const regimenLinkedRemindersMap = useMemo(() => {
    const grouped = new Map<string, MedicationReminder[]>();
    if (savedRegimen.length === 0) return grouped;

    const regimenMeta = savedRegimen.map((item) => {
      const parsed = parseDosageAmountAndUnit(item.dosageMg);
      const unit = item.dosageUnit ?? parsed.dosageUnit;
      const category = resolveTreatmentCategory({
        category: item.category,
        regimenType: item.regimenType,
        route: item.route,
      });
      const route = resolveTreatmentRoute({
        route: item.route,
        category,
        dosageUnit: unit,
        name: item.name,
      });
      const composedDosage = composeDosageString(
        item.dosageAmount,
        item.dosageUnit,
        item.dosageMg
      );
      const candidateKey = buildQuickLogCandidateKey(
        item.name.trim(),
        composedDosage,
        category,
        route
      );
      grouped.set(item.id, []);
      return { item, candidateKey, composedDosage };
    });

    for (const rem of sortedReminders) {
      let bestId: string | null = null;
      let bestScore = 0;
      for (const meta of regimenMeta) {
        const s = scoreReminderToRegimenItem(
          rem,
          meta.item,
          meta.candidateKey,
          meta.composedDosage
        );
        if (s > bestScore) {
          bestScore = s;
          bestId = meta.item.id;
        }
      }
      if (bestId) {
        grouped.get(bestId)!.push(rem);
      }
    }
    return grouped;
  }, [savedRegimen, sortedReminders]);

  const computeIntervalPreview = (
    cadence: UnifiedReminderCadence,
    hoursStr: string,
    minsStr: string,
    startMode: 'preserved' | 'now' | 'custom_today',
    startTime: string,
    preservedAnchorMs?: number | null
  ) => {
    if (cadence !== 'interval_hours') return null;
    const h = Number.parseInt(hoursStr.trim() || '0', 10);
    const m = Number.parseInt(minsStr.trim() || '0', 10);
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0) return null;
    const totalMins = h * 60 + m;
    if (totalMins < 1 || totalMins > 10080) return null;
    let anchor = nowMs;
    if (
      startMode === 'preserved' &&
      typeof preservedAnchorMs === 'number' &&
      Number.isFinite(preservedAnchorMs)
    ) {
      anchor = preservedAnchorMs;
    } else if (startMode === 'custom_today') {
      const parsedMs = parseDoseTimestampMs(startTime, todayISO);
      if (parsedMs === null) return null;
      anchor = parsedMs;
    }
    const startClock =
      formatClockTime12h(
        startMode === 'custom_today' && parseHHMM(startTime)
          ? startTime
          : formatDoseTime24h(new Date(anchor).toISOString())
      ) || formatDoseTime12h(new Date(anchor).toISOString());
    const dueMs = anchor + totalMins * 60_000;
    return {
      intervalLabel: formatIntervalDurationLabel(totalMins),
      startClock,
      dueClock: formatDueClockLabel(dueMs, nowMs),
      isOverdue: dueMs <= nowMs,
      isFutureStart: anchor > nowMs + 60_000,
    };
  };

  const inlineIntervalPreviewStatus = useMemo(
    () =>
      computeIntervalPreview(
        inlineCadence,
        inlineIntervalHours,
        inlineIntervalMinutes,
        inlineStartMode,
        inlineStartTime
      ),
    [
      inlineCadence,
      inlineIntervalHours,
      inlineIntervalMinutes,
      inlineStartMode,
      inlineStartTime,
      nowMs,
      todayISO,
    ]
  );

  const selectedDropdownCandidate = allExistingCandidates.find(
    (c) => c.key === quickDropdownKey
  );

  const bulkRangeValidation = useMemo(() => {
    if (bulkDateMode !== 'range') return { dates: [] as string[], error: null as string | null };
    if (!bulkStartDate || !bulkEndDate) {
      return { dates: [], error: 'Choose both a start date and an end date.' };
    }
    if (bulkStartDate > todayISO || bulkEndDate > todayISO) {
      return { dates: [], error: 'Bulk dates cannot be in the future.' };
    }
    if (bulkStartDate > bulkEndDate) {
      return { dates: [], error: 'Start date must be on or before end date.' };
    }
    const span = diffDaysISO(bulkStartDate, bulkEndDate) + 1;
    if (span < 1 || span > 90) {
      return { dates: [], error: 'Select a range between 1 and 90 days.' };
    }
    const dates: string[] = [];
    for (let i = 0; i < span; i++) {
      dates.push(addDaysISO(bulkStartDate, i));
    }
    return { dates, error: null };
  }, [bulkDateMode, bulkStartDate, bulkEndDate, todayISO]);

  const resolvedBulkDates = useMemo(() => {
    if (bulkDateMode === 'range') return bulkRangeValidation.dates;
    return Array.from(
      new Set(
        bulkPickedDates.filter(
          (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= todayISO
        )
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [bulkDateMode, bulkRangeValidation.dates, bulkPickedDates, todayISO]);

  const openBulkLogModal = () => {
    const regimenKeys = allExistingCandidates
      .filter((c) => c.isFromRegimen)
      .map((c) => c.key);
    const initialKeys =
      regimenKeys.length > 0
        ? regimenKeys
        : allExistingCandidates.slice(0, 1).map((c) => c.key);

    setBulkSelectedKeys(initialKeys);
    setBulkQuantities({});
    setBulkCustomName('');
    setBulkCustomAmount('');
    setBulkCustomUnit('mg');
    setBulkCustomQuantity('');
    setBulkCustomCategory('prescription');
    setBulkDateMode('range');
    setBulkStartDate(selectedDate);
    setBulkEndDate(selectedDate);
    setBulkPickedDates([selectedDate]);
    setBulkDateInput(selectedDate);
    setBulkDoseTime('');
    setBulkRelief('too_soon');
    setBulkSkipDuplicates(true);
    setBulkError(null);
    setShowBulkLogModal(true);
  };

  const toggleBulkCandidateKey = (key: string) => {
    setBulkSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
    setBulkError(null);
  };

  const handleAddPickedBulkDate = (dateToAdd: string) => {
    if (!dateToAdd || !/^\d{4}-\d{2}-\d{2}$/.test(dateToAdd)) {
      setBulkError('Please choose a valid date.');
      return;
    }
    if (dateToAdd > todayISO) {
      setBulkError('Bulk dates cannot be in the future.');
      return;
    }
    setBulkPickedDates((prev) => {
      if (prev.includes(dateToAdd)) return prev;
      if (prev.length >= 90) return prev;
      return [...prev, dateToAdd].sort((a, b) => a.localeCompare(b));
    });
    setBulkError(null);
  };

  const handleSaveBulkDoses = async () => {
    if (!onBulkLogDoses) return;
    setBulkError(null);

    if (bulkDateMode === 'range' && bulkRangeValidation.error) {
      setBulkError(bulkRangeValidation.error);
      return;
    }
    if (resolvedBulkDates.length === 0) {
      setBulkError('Pick at least one valid date.');
      return;
    }

    const selectedTemplates: BulkMedicationTemplate[] = allExistingCandidates
      .filter((c) => bulkSelectedKeys.includes(c.key))
      .map((c) => ({
        key: c.key,
        name: c.name,
        dosageMg: c.dosageMg,
        dosageAmount: c.dosageAmount,
        dosageUnit: c.dosageUnit,
        quantity: parseOptionalQuantityInput(bulkQuantities[c.key] ?? ''),
        regimenType: c.regimenType,
        category: c.category,
        route: c.route,
        cadence: c.cadence,
        intervalHours: c.intervalHours,
        intervalDays: c.intervalDays,
        cycleDays: c.cycleDays,
      }));

    const trimmedCustomName = bulkCustomName.trim();
    if (trimmedCustomName) {
      const customDosage = composeDosageString(bulkCustomAmount, bulkCustomUnit);
      const isAsNeeded = bulkCustomCategory === 'as_needed';
      selectedTemplates.push({
        key: `custom-${trimmedCustomName.toLowerCase()}`,
        name: trimmedCustomName,
        dosageMg: customDosage,
        dosageAmount: bulkCustomAmount.trim(),
        dosageUnit: bulkCustomUnit,
        quantity: parseOptionalQuantityInput(bulkCustomQuantity),
        regimenType: isAsNeeded ? 'prn' : 'daily',
        category: bulkCustomCategory,
        route: resolveTreatmentRoute({
          category: bulkCustomCategory,
          dosageUnit: bulkCustomUnit,
          name: trimmedCustomName,
        }),
        cadence: isAsNeeded ? 'as_needed' : 'daily',
      });
    }

    if (selectedTemplates.length === 0) {
      setBulkError('Select at least one medication or enter a treatment name.');
      return;
    }

    setIsSavingBulk(true);
    try {
      const result = await onBulkLogDoses({
        items: selectedTemplates,
        dates: resolvedBulkDates,
        doseTimeHHMM: bulkDoseTime || undefined,
        relief: bulkRelief,
        skipExistingSameTreatment: bulkSkipDuplicates,
      });

      setShowBulkLogModal(false);
      if (result.addedDosesCount === 0 && result.skippedDosesCount > 0) {
        setQuickLogConfirmation({
          message: `All selected treatments were already logged across ${resolvedBulkDates.length} ${
            resolvedBulkDates.length === 1 ? 'day' : 'days'
          }. Existing entries were preserved.`,
        });
      } else if (result.addedDosesCount > 0) {
        const skippedNote =
          result.skippedDosesCount > 0
            ? ` (${result.skippedDosesCount} already logged skipped)`
            : '';
        setQuickLogConfirmation(
          buildDoseLogConfirmation(
            `Bulk logged ${result.addedDosesCount} ${
              result.addedDosesCount === 1 ? 'dose' : 'doses'
            } across ${result.updatedDaysCount} ${
              result.updatedDaysCount === 1 ? 'day' : 'days'
            }${skippedNote}.`,
            selectedTemplates.map((t): DoseTimerMatchTarget => {
              const matchedRegimenOpt = savedRegimenLookup.find(
                (opt) => opt.medicationKey === t.key
              );
              return {
                regimenId: matchedRegimenOpt?.regimenId,
                medicationKey: t.key,
                name: t.name,
                dosageMg: t.dosageMg,
              };
            })
          )
        );
      }
    } finally {
      setIsSavingBulk(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 min-w-0 w-full">
      {/* 1. Quick-Log Dose (1-Tap) & Timestamped Doses */}
      <section className="card-surface rounded-2xl overflow-hidden min-w-0">
        <button
          type="button"
          onClick={() => setQuickLogExpanded((prev) => !prev)}
          aria-expanded={quickLogExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left min-w-0"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] break-words">
                  Quick-Log Dose (1-Tap)
                </h3>
                {normalizedSelectedDateMeds.length > 0 && (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {normalizedSelectedDateMeds.length} today
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 break-words">
                Enter time and/or quantity if desired, then tap to log for {selectedDate}
              </p>
            </div>
          </div>
          {quickLogExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {quickLogExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3.5 min-w-0">
            {onBulkLogDoses && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={openBulkLogModal}
                  className="w-full sm:w-auto min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  <CalendarRange className="w-4 h-4 shrink-0" />
                  <span>Bulk Log Doses</span>
                </button>
              </div>
            )}

        {/* Time Since Last Dose Indicator */}
        {lastTakenDose && (
          <div
            className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 border"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
              <p className="text-xs text-[var(--text-secondary)] truncate">
                <span className="font-semibold text-[var(--text-primary)]">
                  Last taken {formatTimeSinceDose(lastTakenDose.timestamp, nowMs, lastTakenDose.date)}
                </span>{' '}
                · {lastTakenDose.name}
                {lastTakenDose.dosageMg ? ` (${lastTakenDose.dosageMg})` : ''}
              </p>
            </div>
            <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums shrink-0">
              {formatDoseTime12h(lastTakenDose.timestamp)}
            </span>
          </div>
        )}

        {/* Confirmation Badge on Dose Log + Optional Interval Timer Restart Offer */}
        {quickLogConfirmation && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl px-3 py-2.5 flex flex-col gap-2 border text-xs min-w-0 overflow-hidden"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              borderColor: 'var(--accent-primary)',
              color: 'var(--accent-text)',
            }}
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="flex items-start gap-2 min-w-0 flex-1 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-snug min-w-0 break-words">
                  {quickLogConfirmation.message}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setQuickLogConfirmation(null)}
                aria-label="Dismiss confirmation"
                className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-lg flex items-center justify-center text-[var(--accent-text)] opacity-75 hover:opacity-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {quickLogConfirmation.matchingTimer && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--accent-border)] min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-secondary)] min-w-0 flex-1 basis-[180px] break-words">
                  Matching active timer: {quickLogConfirmation.matchingTimer.label} (
                  {quickLogConfirmation.matchingTimer.scheduleLabel}
                  {quickLogConfirmation.matchingTimer.isOverdue ? ' · overdue' : ''})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleRestartMatchingTimerFromBanner(
                      quickLogConfirmation.matchingTimer!,
                      'quick'
                    )
                  }
                  className="w-full sm:w-auto max-w-full min-w-0 min-h-[44px] px-3 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span className="min-w-0 truncate">
                    Restart &ldquo;{quickLogConfirmation.matchingTimer.label}&rdquo; Now
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 1-Tap Medication & Treatment Cards (Regimen + Past 14 Days) */}
        {quickLogCandidates.length === 0 ? (
          <div className="rounded-xl p-3 bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)]">
            Add a medication, vitamin, or treatment below to unlock quick-log dose buttons here.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {quickLogCandidates.map((cand) => {
              const sinceText = cand.lastTimestamp
                ? formatTimeSinceDose(cand.lastTimestamp, nowMs, cand.lastDate)
                : '';
              const badgeLabel = getCandidateBadgeLabel(cand);
              const cadenceSummary =
                cand.cadence !== 'daily' && cand.cadence !== 'as_needed'
                  ? formatCadenceSummary(
                      cand.cadence,
                      cand.intervalDays,
                      cand.cycleDays,
                      cand.intervalHours
                    )
                  : '';
              const rawQtyStr = quickLogQuantities[cand.key] ?? '';
              const rawTimeStr = quickLogTimes[cand.key] ?? '';
              const activeQty = parseOptionalQuantityInput(rawQtyStr);
              const dosePreview = formatDoseSummaryWithQuantity({
                dosageAmount: cand.dosageAmount,
                dosageUnit: cand.dosageUnit,
                dosageMg: cand.dosageMg,
                quantity: activeQty,
              });
              const itemLabel = `${cand.name}${cand.dosageMg ? ` (${cand.dosageMg})` : ''}`;
              return (
                <div
                  key={cand.key}
                  className="w-full min-w-0 max-w-full sm:w-auto sm:flex-1 sm:min-w-[260px] rounded-xl border flex flex-col overflow-hidden card-interactive"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--accent-border)',
                  }}
                >
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      onClick={() => {
                        handleQuickLogCandidate(cand, rawQtyStr, rawTimeStr);
                        setQuickLogQuantities((prev) => ({
                          ...prev,
                          [cand.key]: '',
                        }));
                        setQuickLogTimes((prev) => ({
                          ...prev,
                          [cand.key]: '',
                        }));
                      }}
                      className="flex-1 min-h-[46px] pl-3 pr-2.5 py-2 text-left transition-transform active:scale-[0.98] flex items-center gap-2 min-w-0"
                    >
                      <span
                        className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {cand.name}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0"
                            style={{
                              backgroundColor: 'var(--accent-soft-bg)',
                              color: 'var(--accent-text)',
                            }}
                          >
                            {badgeLabel}
                          </span>
                        </div>
                        {(dosePreview || sinceText || cadenceSummary) && (
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums truncate">
                            {dosePreview || 'Standard'}
                            {cadenceSummary ? ` · ${cadenceSummary}` : ''}
                            {sinceText ? ` · ${sinceText}` : ''}
                          </p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDismissQuickLogCandidate(cand);
                      }}
                      aria-label={`Remove ${itemLabel} from Quick-Log`}
                      title={
                        cand.isFromRegimen
                          ? 'Unpin from Saved Regimen & remove from Quick-Log'
                          : 'Hide from Quick-Log (keeps past logs)'
                      }
                      className="min-h-[46px] min-w-[44px] px-2 flex items-center justify-center border-l border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="px-2.5 py-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] flex flex-wrap items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 sm:flex-initial">
                      <label
                        htmlFor={`quick-time-${cand.key}`}
                        className="text-[10px] font-semibold text-[var(--text-muted)] shrink-0"
                      >
                        Time
                      </label>
                      <input
                        id={`quick-time-${cand.key}`}
                        type="time"
                        aria-label={`Time for ${cand.name}`}
                        value={rawTimeStr}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setQuickLogTimes((prev) => ({
                            ...prev,
                            [cand.key]: e.target.value,
                          }))
                        }
                        className="min-h-[36px] min-w-0 w-full sm:w-auto max-w-full px-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-medium tabular-nums text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <label
                        htmlFor={`quick-qty-${cand.key}`}
                        className="text-[10px] font-semibold text-[var(--text-muted)] select-none"
                      >
                        Qty
                      </label>
                      <input
                        id={`quick-qty-${cand.key}`}
                        type="number"
                        min="0.25"
                        step="any"
                        inputMode="decimal"
                        placeholder="—"
                        aria-label={`Quantity for ${cand.name}`}
                        value={rawQtyStr}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setQuickLogQuantities((prev) => ({
                            ...prev,
                            [cand.key]: e.target.value,
                          }))
                        }
                        className="w-14 min-h-[36px] px-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold text-center tabular-nums text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Compact Dropdown Selector for Existing Medications */}
        {allExistingCandidates.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 min-w-0">
            <select
              aria-label="Select existing treatment to quick-log"
              value={quickDropdownKey}
              onChange={(e) => setQuickDropdownKey(e.target.value)}
              className="w-full sm:flex-1 sm:min-w-[180px] min-w-0 max-w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] truncate"
            >
              {allExistingCandidates.map((c) => {
                const badge = getCandidateBadgeLabel(c);
                return (
                  <option key={c.key} value={c.key}>
                    {c.name}
                    {c.dosageMg ? ` (${c.dosageMg})` : ''}
                    {badge !== 'Prescription' ? ` · ${badge}` : ''}
                  </option>
                );
              })}
            </select>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
              <div className="flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] min-w-0 flex-1 sm:flex-initial">
                <label
                  htmlFor="quick-dropdown-time"
                  className="text-[11px] font-semibold text-[var(--text-muted)] shrink-0"
                >
                  Time
                </label>
                <input
                  id="quick-dropdown-time"
                  type="time"
                  aria-label="Time to quick-log"
                  value={quickDropdownTime}
                  onChange={(e) => setQuickDropdownTime(e.target.value)}
                  className="min-h-[36px] min-w-0 w-full sm:w-auto max-w-full px-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs font-medium tabular-nums text-[var(--text-primary)]"
                />
              </div>
              <div className="flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] shrink-0">
                <label
                  htmlFor="quick-dropdown-qty"
                  className="text-[11px] font-semibold text-[var(--text-muted)] shrink-0"
                >
                  Qty
                </label>
                <input
                  id="quick-dropdown-qty"
                  type="number"
                  min="0.25"
                  step="any"
                  inputMode="decimal"
                  placeholder="—"
                  aria-label="Quantity to quick-log"
                  value={quickDropdownQuantity}
                  onChange={(e) => setQuickDropdownQuantity(e.target.value)}
                  className="w-12 min-h-[36px] px-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs font-semibold text-center tabular-nums text-[var(--text-primary)]"
                />
              </div>
              <button
                type="button"
                disabled={!selectedDropdownCandidate}
                onClick={() => {
                  if (!selectedDropdownCandidate) return;
                  handleQuickLogCandidate(
                    selectedDropdownCandidate,
                    quickDropdownQuantity,
                    quickDropdownTime
                  );
                  setQuickDropdownQuantity('');
                  setQuickDropdownTime('');
                }}
                className="w-full sm:w-auto min-h-[44px] px-3.5 rounded-xl text-white text-xs font-semibold whitespace-nowrap disabled:opacity-45 active:scale-[0.98] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                Log Dose
              </button>
            </div>
          </div>
        )}

        {hiddenHistoryCount > 0 && onChangeHiddenQuickLogKeys && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                onChangeHiddenQuickLogKeys([]);
                setQuickLogConfirmation({
                  message: `Restored ${hiddenHistoryCount} hidden quick-log ${
                    hiddenHistoryCount === 1 ? 'treatment' : 'treatments'
                  }.`,
                });
              }}
              className="min-h-[44px] px-2.5 rounded-xl text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                Restore {hiddenHistoryCount} hidden{' '}
                {hiddenHistoryCount === 1 ? 'treatment' : 'treatments'}
              </span>
            </button>
          </div>
        )}

        {/* Logged Doses for Selected Date (with inline dose adjust, quick-offset pills, custom time & Breakthrough/As-Needed toggle) */}
        {normalizedSelectedDateMeds.length > 0 && (
          <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2.5">
            <button
              type="button"
              onClick={() => setLoggedDosesExpanded((prev) => !prev)}
              aria-expanded={loggedDosesExpanded}
              className="w-full min-h-[44px] px-1 py-1.5 flex items-center justify-between gap-2 text-left rounded-xl hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                  Logged Doses on {selectedDate}
                </span>
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {normalizedSelectedDateMeds.length}
                </span>
              </div>
              {loggedDosesExpanded ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              )}
            </button>

            {loggedDosesExpanded &&
              (() => {
                const dailyTotals = computeDailyMedicationTotals(normalizedSelectedDateMeds);
                const showDailyTotals = dailyTotals.some(
                  (row) => row.doseCount > 1 || row.totalQuantity !== null
                );
                if (!showDailyTotals) return null;
                return (
                  <div
                    className="rounded-xl p-3 border space-y-1.5"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      borderColor: 'var(--accent-border)',
                    }}
                  >
                    <p className="text-[11px] font-semibold text-[var(--accent-text)]">
                      Daily Totals ({selectedDate})
                    </p>
                    <div className="space-y-1">
                      {dailyTotals.map((row) => (
                        <div
                          key={row.key}
                          className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs tabular-nums min-w-0"
                        >
                          <span className="font-medium text-[var(--text-primary)] truncate min-w-0 max-w-full">
                            {row.name}
                          </span>
                          <span className="font-semibold text-[var(--accent-text)] min-w-0 break-words">
                            {row.totalDoseLabel ? `${row.totalDoseLabel} · ` : ''}
                            {row.totalQuantity !== null
                              ? `Qty ${formatQuantityNumber(row.totalQuantity)} · `
                              : ''}
                            {row.doseCount} {row.doseCount === 1 ? 'dose' : 'doses'}
                            {row.quantifiedDoseCount > 0 &&
                            row.quantifiedDoseCount < row.doseCount
                              ? ` (${row.quantifiedDoseCount} with Qty)`
                              : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

            {loggedDosesExpanded &&
              normalizedSelectedDateMeds.map((m) => {
              const isBreakthrough = m.isBreakthrough === true || m.regimenType === 'prn';
              const currentRegimen: MedicationRegimenType = isBreakthrough ? 'prn' : 'daily';
              const category = resolveTreatmentCategory(m);
              const parsed = parseDosageAmountAndUnit(m.dosageMg);
              const currentAmount = m.dosageAmount ?? parsed.dosageAmount;
              const currentUnit = m.dosageUnit ?? parsed.dosageUnit;
              const currentQuantity = normalizeMedicationQuantity(m.quantity);
              const route = resolveTreatmentRoute({
                route: m.route,
                category,
                dosageUnit: currentUnit,
                name: m.name,
              });
              const cadence: TreatmentCadence =
                m.cadence ?? (isBreakthrough ? 'as_needed' : 'daily');
              const pinned = isPinnedInRegimen(m.name, m.dosageMg);
              const time12h = formatDoseTime12h(m.timestamp);
              const dateTimeLocal = formatDoseDateTimeLocal(m.timestamp, selectedDate);
              const doseDateISO = dateTimeLocal ? dateTimeLocal.split('T')[0] : null;
              const sinceLogged = m.timestamp
                ? formatTimeSinceDose(m.timestamp, nowMs, selectedDate)
                : '';
              const formLabel = getCandidateBadgeLabel({
                category,
                route,
                regimenType: currentRegimen,
                isBreakthrough,
              });
              const formattedDose = formatDoseSummaryWithQuantity({
                dosageAmount: currentAmount,
                dosageUnit: currentUnit,
                dosageMg: m.dosageMg,
                quantity: currentQuantity,
              });
              const isEditingDose = editingDoseId === m.id;

              return (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5 min-w-0 overflow-hidden card-interactive"
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] break-words min-w-0 max-w-full">
                          {m.name}
                        </p>
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
                          style={
                            isBreakthrough
                              ? {
                                  backgroundColor: 'rgba(217, 119, 6, 0.14)',
                                  color: '#B45309',
                                  border: '1px solid rgba(217, 119, 6, 0.35)',
                                }
                              : {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  color: 'var(--accent-text)',
                                  border: '1px solid var(--accent-border)',
                                }
                          }
                        >
                          {isBreakthrough ? 'Breakthrough / As-Needed' : 'Scheduled'}
                        </span>
                        {formLabel !== 'Prescription' && formLabel !== 'As Needed' && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                            {formLabel}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingDoseId === m.id) {
                            setEditingDoseId(null);
                          } else {
                            setEditingDoseId(m.id);
                            setEditingDoseQtyDraft(
                              currentQuantity !== undefined ? String(currentQuantity) : ''
                            );
                          }
                        }}
                        className="text-left text-xs text-[var(--text-muted)] tabular-nums mt-0.5 hover:text-[var(--accent-text)] transition-colors break-words min-w-0 max-w-full"
                      >
                        <span className="underline decoration-dotted underline-offset-2">
                          {formattedDose ? formattedDose : 'Edit dose & qty'}
                        </span>
                        {time12h
                          ? doseDateISO && doseDateISO !== selectedDate
                            ? ` · Taken ${doseDateISO} at ${time12h}`
                            : ` · Taken at ${time12h}`
                          : ' · Time not set'}
                        {sinceLogged ? ` (${sinceLogged})` : ''}
                      </button>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 -mt-1 -mr-1">
                      {visibility.savedRegimen && (
                        <button
                          type="button"
                          onClick={() =>
                            handleTogglePinRegimen(m.name, m.dosageMg, currentRegimen, {
                              category,
                              route,
                              dosageAmount: currentAmount,
                              dosageUnit: currentUnit,
                              quantity: currentQuantity,
                              cadence,
                              intervalHours: m.intervalHours,
                              intervalDays: m.intervalDays,
                              cycleDays: m.cycleDays,
                            })
                          }
                          aria-label={pinned ? `Unpin ${m.name}` : `Pin ${m.name} to regimen`}
                          title={pinned ? 'Pinned to Saved Regimen' : 'Pin to Saved Regimen'}
                          className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--accent-text)]"
                        >
                          {pinned ? (
                            <BookmarkCheck className="w-4 h-4" />
                          ) : (
                            <Bookmark className="w-4 h-4 text-[var(--text-muted)]" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveMedication(m.id)}
                        aria-label={`Remove ${m.name}`}
                        className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Dose Amount, Unit & Quantity Editor when tapped */}
                  {isEditingDose && (
                    <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--accent-border)] space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          aria-label={`Adjust dose amount for ${m.name}`}
                          value={currentAmount}
                          onChange={(e) =>
                            handleUpdateDoseAmountAndUnit(
                              m.id,
                              e.target.value,
                              currentUnit,
                              currentQuantity
                            )
                          }
                          placeholder="Dose"
                          className="flex-1 min-w-[80px] min-h-[38px] px-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums"
                        />
                        <select
                          aria-label={`Adjust dose unit for ${m.name}`}
                          value={currentUnit}
                          onChange={(e) =>
                            handleUpdateDoseAmountAndUnit(
                              m.id,
                              currentAmount,
                              e.target.value as DosageUnit,
                              currentQuantity
                            )
                          }
                          className="min-h-[38px] px-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)]"
                        >
                          {DOSAGE_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor={`edit-dose-qty-${m.id}`}
                            className="text-[11px] font-semibold text-[var(--text-muted)]"
                          >
                            Qty
                          </label>
                          <input
                            id={`edit-dose-qty-${m.id}`}
                            type="number"
                            min="0.25"
                            step="any"
                            inputMode="decimal"
                            placeholder="—"
                            aria-label={`Adjust quantity for ${m.name}`}
                            value={editingDoseQtyDraft}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setEditingDoseQtyDraft(raw);
                              if (raw.trim() === '') {
                                handleUpdateDoseAmountAndUnit(
                                  m.id,
                                  currentAmount,
                                  currentUnit,
                                  undefined
                                );
                                return;
                              }
                              const parsedQty = parseOptionalQuantityInput(raw);
                              if (parsedQty !== undefined) {
                                handleUpdateDoseAmountAndUnit(
                                  m.id,
                                  currentAmount,
                                  currentUnit,
                                  parsedQty
                                );
                              }
                            }}
                            onBlur={() => {
                              const trimmed = editingDoseQtyDraft.trim();
                              if (trimmed === '') {
                                handleUpdateDoseAmountAndUnit(
                                  m.id,
                                  currentAmount,
                                  currentUnit,
                                  undefined
                                );
                                return;
                              }
                              const parsedQty = parseOptionalQuantityInput(trimmed);
                              if (parsedQty !== undefined) {
                                setEditingDoseQtyDraft(String(parsedQty));
                                handleUpdateDoseAmountAndUnit(
                                  m.id,
                                  currentAmount,
                                  currentUnit,
                                  parsedQty
                                );
                              } else {
                                setEditingDoseQtyDraft(
                                  currentQuantity !== undefined ? String(currentQuantity) : ''
                                );
                              }
                            }}
                            className="w-16 min-h-[38px] px-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold text-center tabular-nums text-[var(--text-primary)]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const parsedQty = parseOptionalQuantityInput(editingDoseQtyDraft);
                            handleUpdateDoseAmountAndUnit(
                              m.id,
                              currentAmount,
                              currentUnit,
                              parsedQty
                            );
                            setEditingDoseId(null);
                          }}
                          className="min-h-[38px] px-3 rounded-lg text-white text-xs font-semibold shrink-0 ml-auto"
                          style={{ backgroundColor: 'var(--accent-primary)' }}
                        >
                          Done
                        </button>
                      </div>
                      {formattedDose && (
                        <p className="text-[11px] text-[var(--accent-text)] font-medium tabular-nums">
                          Effective dose: {formattedDose}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Explicit Dose Date & Time Input (Optional) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor={`dose-dt-${m.id}`}
                      className="text-[11px] font-medium text-[var(--text-secondary)] shrink-0"
                    >
                      Dose Date &amp; Time
                    </label>
                    <div className="flex items-center gap-1.5 w-full sm:w-auto sm:flex-1 sm:min-w-[200px] min-w-0 justify-end">
                      <input
                        id={`dose-dt-${m.id}`}
                        type="datetime-local"
                        aria-label={`Dose date and time for ${m.name}`}
                        value={dateTimeLocal}
                        onChange={(e) => handleCustomDoseDateTimeChange(m.id, e.target.value)}
                        className="min-h-[40px] flex-1 min-w-0 max-w-full px-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] tabular-nums"
                      />
                      {m.timestamp && (
                        <button
                          type="button"
                          onClick={() => handleCustomDoseDateTimeChange(m.id, '')}
                          className="min-h-[40px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clear Plain-Language Breakthrough / As-Needed Dose Toggle */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isBreakthrough}
                    onClick={() => handleToggleBreakthrough(m.id)}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors"
                    style={
                      isBreakthrough
                        ? {
                            backgroundColor: 'var(--accent-soft-bg)',
                            borderColor: 'var(--accent-border)',
                          }
                        : {
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-hairline)',
                          }
                    }
                  >
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      Breakthrough / As-Needed Dose
                    </span>
                    <span
                      className="w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                      style={{
                        backgroundColor: isBreakthrough
                          ? 'var(--accent-primary)'
                          : 'var(--bg-subtle)',
                        border: isBreakthrough
                          ? '1px solid var(--accent-primary)'
                          : '1px solid var(--border-hairline)',
                      }}
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                          isBreakthrough ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>

                  {/* Relief Selector */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {RELIEF_OPTIONS.map((opt) => {
                      const active = m.relief === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleUpdateRelief(m.id, opt.value)}
                          className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium border"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  borderColor: 'var(--accent-primary)',
                                  color: 'var(--accent-text)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-card)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-muted)',
                                }
                          }
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
          </div>
        )}
      </section>

      {/* 2. Saved Active Regimen Accordion */}
      {visibility.savedRegimen && (
        <section className="card-surface rounded-2xl overflow-hidden min-w-0">
        <button
          type="button"
          onClick={() => setRegimenExpanded((prev) => !prev)}
          aria-expanded={regimenExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Saved Active Regimen
                </h3>
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {savedRegimen.length} pinned
                </span>
                {nextReminderSummary && (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={
                      nextReminderSummary.isOverdue
                        ? {
                            backgroundColor: 'rgba(217, 119, 6, 0.14)',
                            color: '#B45309',
                            border: '1px solid rgba(217, 119, 6, 0.35)',
                          }
                        : {
                            backgroundColor: 'var(--accent-soft-bg)',
                            color: 'var(--accent-text)',
                            border: '1px solid var(--accent-border)',
                          }
                    }
                  >
                    {nextReminderSummary.isOverdue
                      ? `Overdue +${nextReminderSummary.overdueDuration ?? '00:00:00'}`
                      : `Next ${nextReminderSummary.countdown}`}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Prescriptions, supplements, infusions &amp; patches saved for one-tap logging
              </p>
            </div>
          </div>
          {regimenExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {regimenExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3">
            <div>
              <button
                type="button"
                onClick={handleLogAllDailyRegimen}
                disabled={dailySavedCount === 0}
                className="w-full min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Check className="w-4 h-4 shrink-0" />
                Log All Daily Treatments ({dailySavedCount})
              </button>
            </div>

            {regimenNotice && (
              <div
                role="status"
                aria-live="polite"
                className="text-xs font-medium text-[var(--accent-text)] rounded-xl px-3 py-2.5 border space-y-2 min-w-0 overflow-hidden"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  borderColor: 'var(--accent-border)',
                }}
              >
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <p className="leading-snug min-w-0 flex-1 break-words">
                    {regimenNotice.message}
                  </p>
                  <button
                    type="button"
                    onClick={() => setRegimenNotice(null)}
                    aria-label="Dismiss regimen notice"
                    className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-lg flex items-center justify-center text-[var(--accent-text)] opacity-75 hover:opacity-100 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {regimenNotice.matchingTimer && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--accent-border)] min-w-0">
                    <span className="text-[11px] text-[var(--text-secondary)] min-w-0 flex-1 basis-[180px] break-words">
                      Matching active timer: {regimenNotice.matchingTimer.label} (
                      {regimenNotice.matchingTimer.scheduleLabel}
                      {regimenNotice.matchingTimer.isOverdue ? ' · overdue' : ''})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleRestartMatchingTimerFromBanner(
                          regimenNotice.matchingTimer!,
                          'regimen'
                        )
                      }
                      className="w-full sm:w-auto max-w-full min-w-0 min-h-[44px] px-3 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span className="min-w-0 truncate">
                        Restart &ldquo;{regimenNotice.matchingTimer.label}&rdquo; Now
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 min-w-0">
              <AnimatePresence initial={false}>
                {savedRegimen.length === 0 ? (
                  <motion.div
                    key="regimen-empty"
                    layout={!prefersReducedMotion}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0, transition: { duration: 0 } }
                        : { opacity: 0, y: -6, transition: { duration: 0.16, ease: 'easeIn' } }
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                    }
                    className="rounded-xl p-3 bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)]"
                  >
                    No pinned treatments yet. Add a medication, supplement, or infusion below and tap{' '}
                    <span className="font-semibold text-[var(--text-primary)]">Pin to Regimen</span> to
                    save it for one-tap logging.
                  </motion.div>
                ) : (
                  savedRegimen.map((item) => {
                  const category = resolveTreatmentCategory({
                    category: item.category,
                    regimenType: item.regimenType,
                    route: item.route,
                  });
                  const parsed = parseDosageAmountAndUnit(item.dosageMg);
                  const unit = item.dosageUnit ?? parsed.dosageUnit;
                  const route = resolveTreatmentRoute({
                    route: item.route,
                    category,
                    dosageUnit: unit,
                    name: item.name,
                  });
                  const cadence: TreatmentCadence =
                    item.cadence ?? (item.regimenType === 'prn' ? 'as_needed' : 'daily');
                  const badge = getCandidateBadgeLabel({
                    category,
                    route,
                    regimenType: item.regimenType,
                  });
                  const cadenceLabel = formatCadenceSummary(
                    cadence,
                    item.intervalDays,
                    item.cycleDays,
                    item.intervalHours
                  );
                  const isEditingRegimen = editingRegimenId === item.id;
                  const savedQty = normalizeMedicationQuantity(item.quantity);
                  const rawRegimenLogQty = regimenLogQuantities[item.id] ?? '';
                  const rawRegimenLogTime = regimenLogTimes[item.id] ?? '';
                  const activeSlotMeta = regimenActiveSlotMeta[item.id] ?? null;
                  const activeLogAmount =
                    regimenLogDoseAmounts[item.id] !== undefined
                      ? regimenLogDoseAmounts[item.id]
                      : (item.dosageAmount ?? parsed.dosageAmount);
                  const activeLogUnit: DosageUnit =
                    regimenLogDoseUnits[item.id] ?? unit;
                  const activeLogDosageMg = composeDosageString(
                    activeLogAmount,
                    activeLogUnit,
                    item.dosageMg
                  );
                  const activeRegimenLogQty =
                    rawRegimenLogQty.trim() !== ''
                      ? parseOptionalQuantityInput(rawRegimenLogQty)
                      : savedQty;
                  const regimenDisplayDose = formatDoseSummaryWithQuantity({
                    dosageAmount: item.dosageAmount ?? parsed.dosageAmount,
                    dosageUnit: unit,
                    dosageMg: item.dosageMg,
                    quantity: savedQty,
                  });
                  const editPreview = formatDoseSummaryWithQuantity({
                    dosageAmount: regimenEditAmount,
                    dosageUnit: regimenEditUnit,
                    quantity: parseOptionalQuantityInput(regimenEditQuantity),
                  });
                  const regimenDosageComposed = composeDosageString(
                    item.dosageAmount,
                    item.dosageUnit,
                    item.dosageMg
                  );
                  const regimenCandidateKey = buildQuickLogCandidateKey(
                    item.name.trim(),
                    regimenDosageComposed,
                    category,
                    route
                  );
                  const linkedReminders = regimenLinkedRemindersMap.get(item.id) ?? [];
                  const linkedRemindersCount = linkedReminders.length;
                  const scheduledDailyTotal = computeRegimenScheduledDailyTotals(
                    item,
                    linkedReminders
                  );
                  const showSlotDoseOnChips = scheduledDailyTotal.hasAnyOverride;
                  const isAddingInlineSchedule = inlineScheduleRegimenId === item.id;
                  const hasActiveScheduleEdit =
                    editingScheduleId !== null &&
                    linkedReminders.some((rem) => rem.id === editingScheduleId);
                  const isScheduleDrawerActive =
                    isAddingInlineSchedule || hasActiveScheduleEdit;
                  const hasScheduleContent =
                    linkedRemindersCount > 0 || isAddingInlineSchedule;
                  const isSchedulesExpanded =
                    isScheduleDrawerActive ||
                    collapsedRegimenScheduleIds[item.id] !== true;
                  const schedulesPanelId = `regimen-schedules-panel-${item.id}`;
                  const collapsedScheduleChipText = (() => {
                    if (linkedRemindersCount === 0) return null;
                    const countText = `${linkedRemindersCount} ${
                      linkedRemindersCount === 1 ? 'schedule' : 'schedules'
                    }`;
                    if (isSchedulesExpanded) return countText;
                    const nextEnabled = linkedReminders.find((rem) => rem.enabled);
                    if (!nextEnabled) return `${countText} · Paused`;
                    const status = getReminderCountdownStatus(nextEnabled, nowMs);
                    if (status.isOverdue) {
                      return status.dueClockLabel
                        ? `${countText} · Due ${status.dueClockLabel}`
                        : `${countText} · Overdue`;
                    }
                    const nextClock =
                      status.dueClockLabel ?? formatClockTime12h(nextEnabled.time);
                    return `${countText} · Next ${nextClock}`;
                  })();
                  return (
                    <motion.div
                      key={item.id}
                      layout={!prefersReducedMotion}
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, y: -10, scale: 0.98 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0, transition: { duration: 0 } }
                          : {
                              opacity: 0,
                              y: -8,
                              scale: 0.97,
                              transition: { duration: 0.18, ease: 'easeIn' },
                            }
                      }
                      whileHover={
                        prefersReducedMotion ? undefined : { y: -1.5, scale: 1.005 }
                      }
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.994 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--accent-border)] overflow-hidden min-w-0 card-elevate"
                    >
                      <div className="p-3 space-y-2.5 min-w-0">
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isScheduleDrawerActive) return;
                                  setCollapsedRegimenScheduleIds((prev) => ({
                                    ...prev,
                                    [item.id]: prev[item.id] !== true,
                                  }));
                                }}
                                aria-expanded={
                                  hasScheduleContent ? isSchedulesExpanded : false
                                }
                                aria-controls={schedulesPanelId}
                                title={
                                  isScheduleDrawerActive
                                    ? 'Expanded while editing or adding schedule'
                                    : hasScheduleContent
                                      ? isSchedulesExpanded
                                        ? `Collapse ${item.name} schedules`
                                        : `Expand ${item.name} schedules`
                                      : item.name
                                }
                                className="min-h-[44px] px-1.5 -ml-1.5 py-1 rounded-lg inline-flex items-center gap-1.5 text-left min-w-0 max-w-full hover:bg-[var(--bg-subtle)]/70 transition-colors"
                              >
                                <span className="text-xs font-semibold text-[var(--text-primary)] break-words min-w-0">
                                  {item.name}
                                </span>
                                {hasScheduleContent &&
                                  (isSchedulesExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                                  ))}
                              </button>
                              <span
                                className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0"
                                style={{
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  color: 'var(--accent-text)',
                                }}
                              >
                                {badge}
                              </span>
                              {collapsedScheduleChipText && (
                                <span
                                  className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums inline-flex items-center gap-1 min-w-0 max-w-full"
                                  style={{
                                    backgroundColor: 'var(--bg-subtle)',
                                    color: 'var(--text-secondary)',
                                    border: '1px solid var(--border-hairline)',
                                  }}
                                  title={`${linkedRemindersCount} scheduled ${
                                    linkedRemindersCount === 1 ? 'reminder' : 'reminders'
                                  } linked`}
                                >
                                  <Bell className="w-2.5 h-2.5 shrink-0 text-[var(--accent-text)]" />
                                  <span className="truncate">
                                    {collapsedScheduleChipText}
                                  </span>
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5 break-words">
                              {regimenDisplayDose || 'Standard'} · {cadenceLabel}
                            </p>
                            {scheduledDailyTotal.slotCount > 0 &&
                              (scheduledDailyTotal.totalDoseLabel ||
                                scheduledDailyTotal.totalQuantity !== null) && (
                                <p className="text-[11px] font-semibold text-[var(--accent-text)] tabular-nums mt-0.5 break-words">
                                  Scheduled:{' '}
                                  {scheduledDailyTotal.totalDoseLabel
                                    ? `${scheduledDailyTotal.totalDoseLabel}/day`
                                    : ''}
                                  {scheduledDailyTotal.totalDoseLabel &&
                                  scheduledDailyTotal.totalQuantity !== null
                                    ? ' · '
                                    : ''}
                                  {scheduledDailyTotal.totalQuantity !== null
                                    ? `Qty ${formatQuantityNumber(scheduledDailyTotal.totalQuantity)}/day`
                                    : ''}
                                </p>
                              )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingRegimen) cancelEditingRegimenItem();
                              if (isAddingInlineSchedule) setInlineScheduleRegimenId(null);
                              if (
                                editingScheduleId &&
                                linkedReminders.some((r) => r.id === editingScheduleId)
                              ) {
                                cancelEditingSchedule();
                              }
                              setCollapsedRegimenScheduleIds((prev) => {
                                if (!(item.id in prev)) return prev;
                                const next = { ...prev };
                                delete next[item.id];
                                return next;
                              });
                              onChangeSavedRegimen(savedRegimen.filter((r) => r.id !== item.id));
                            }}
                            aria-label={`Unpin ${item.name} from regimen`}
                            className="min-h-[44px] min-w-[44px] -mt-1 -mr-1 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-600 shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {activeSlotMeta && (
                          <div
                            className="rounded-lg px-2.5 py-2 border flex items-center justify-between gap-2 min-w-0"
                            style={{
                              backgroundColor: 'var(--accent-soft-bg)',
                              borderColor: 'var(--accent-border)',
                            }}
                          >
                            <p className="text-[11px] font-semibold text-[var(--accent-text)] break-words min-w-0">
                              Slot ready: {activeSlotMeta.clockLabel}
                              {activeSlotMeta.summary ? ` · ${activeSlotMeta.summary}` : ''} (editable)
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setRegimenActiveSlotMeta((prev) => ({
                                  ...prev,
                                  [item.id]: null,
                                }));
                                setRegimenLogQuantities((prev) => ({
                                  ...prev,
                                  [item.id]: '',
                                }));
                                setRegimenLogTimes((prev) => ({
                                  ...prev,
                                  [item.id]: '',
                                }));
                                setRegimenLogDoseAmounts((prev) => {
                                  const next = { ...prev };
                                  delete next[item.id];
                                  return next;
                                });
                                setRegimenLogDoseUnits((prev) => {
                                  const next = { ...prev };
                                  delete next[item.id];
                                  return next;
                                });
                              }}
                              aria-label={`Clear selected slot for ${item.name}`}
                              className="min-h-[44px] px-3 rounded-md text-[11px] font-semibold text-[var(--accent-text)] shrink-0"
                            >
                              Clear
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <div className="flex items-center gap-1 min-h-[44px] px-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] min-w-0 flex-1 sm:flex-initial">
                            <label
                              htmlFor={`regimen-log-time-${item.id}`}
                              className="text-[10px] font-semibold text-[var(--text-muted)] shrink-0"
                            >
                              Time
                            </label>
                            <input
                              id={`regimen-log-time-${item.id}`}
                              type="time"
                              aria-label={`Time to log for ${item.name}`}
                              value={rawRegimenLogTime}
                              onChange={(e) =>
                                setRegimenLogTimes((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="min-h-[36px] min-w-0 w-full sm:w-auto max-w-full px-1 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-medium tabular-nums text-[var(--text-primary)]"
                            />
                          </div>
                          <div className="flex items-center gap-1 min-h-[44px] px-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] shrink-0">
                            <label
                              htmlFor={`regimen-log-qty-${item.id}`}
                              className="text-[10px] font-semibold text-[var(--text-muted)] shrink-0"
                            >
                              Qty
                            </label>
                            <input
                              id={`regimen-log-qty-${item.id}`}
                              type="number"
                              min="0.25"
                              step="any"
                              inputMode="decimal"
                              placeholder={savedQty !== undefined ? String(savedQty) : '—'}
                              aria-label={`Quantity to log for ${item.name}`}
                              value={rawRegimenLogQty}
                              onChange={(e) =>
                                setRegimenLogQuantities((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="w-12 min-h-[36px] px-1 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold text-center tabular-nums text-[var(--text-primary)]"
                            />
                          </div>
                          {activeSlotMeta && (
                            <div className="flex items-center gap-1 min-h-[44px] px-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] min-w-0 w-full sm:w-auto">
                              <label
                                htmlFor={`regimen-log-dose-${item.id}`}
                                className="text-[10px] font-semibold text-[var(--text-muted)] shrink-0"
                              >
                                Dose
                              </label>
                              <input
                                id={`regimen-log-dose-${item.id}`}
                                type="text"
                                inputMode="decimal"
                                aria-label={`Dose strength to log for ${item.name}`}
                                value={activeLogAmount}
                                onChange={(e) =>
                                  setRegimenLogDoseAmounts((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                                placeholder="e.g. 300"
                                className="w-16 min-w-0 min-h-[36px] px-1.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold tabular-nums text-[var(--text-primary)]"
                              />
                              <select
                                aria-label={`Dose unit to log for ${item.name}`}
                                value={activeLogUnit}
                                onChange={(e) =>
                                  setRegimenLogDoseUnits((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value as DosageUnit,
                                  }))
                                }
                                className="min-h-[36px] px-1.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
                              >
                                {DOSAGE_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-hairline)] min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              handleQuickLogCandidate(
                                {
                                  key: item.id,
                                  regimenId: item.id,
                                  medicationKey: regimenCandidateKey,
                                  name: item.name,
                                  dosageMg: activeLogDosageMg,
                                  dosageAmount: activeLogAmount.trim(),
                                  dosageUnit: activeLogUnit,
                                  defaultQuantity: savedQty,
                                  regimenType: item.regimenType,
                                  category,
                                  route,
                                  cadence,
                                  intervalHours: item.intervalHours,
                                  intervalDays: item.intervalDays,
                                  cycleDays: item.cycleDays,
                                  isFromRegimen: true,
                                  hasHistoricalLogs: false,
                                },
                                activeRegimenLogQty,
                                rawRegimenLogTime
                              );
                              setRegimenLogQuantities((prev) => ({
                                ...prev,
                                [item.id]: '',
                              }));
                              setRegimenLogTimes((prev) => ({
                                ...prev,
                                [item.id]: '',
                              }));
                              setRegimenActiveSlotMeta((prev) => ({
                                ...prev,
                                [item.id]: null,
                              }));
                              setRegimenLogDoseAmounts((prev) => {
                                const next = { ...prev };
                                delete next[item.id];
                                return next;
                              });
                              setRegimenLogDoseUnits((prev) => {
                                const next = { ...prev };
                                delete next[item.id];
                                return next;
                              });
                            }}
                            className="min-h-[44px] min-w-[60px] px-3.5 rounded-lg text-xs font-semibold text-white shrink-0"
                            style={{ backgroundColor: 'var(--accent-primary)' }}
                          >
                            {activeSlotMeta ? 'Log Dose' : 'Log'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleInlineRegimenSchedule(item)}
                            aria-label={`Add schedule for ${item.name}`}
                            aria-expanded={isAddingInlineSchedule}
                            title={
                              isAddingInlineSchedule
                                ? 'Close schedule form'
                                : `Add schedule for ${item.name}`
                            }
                            className="min-h-[44px] px-3 rounded-lg border flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0 transition-colors"
                            style={
                              isAddingInlineSchedule
                                ? {
                                    backgroundColor: 'var(--accent-soft-bg)',
                                    borderColor: 'var(--accent-primary)',
                                    color: 'var(--accent-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-card)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-secondary)',
                                  }
                            }
                          >
                            <Plus className="w-3.5 h-3.5 shrink-0" />
                            <span>Add Schedule</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditingRegimenItem(item)}
                            aria-label={`Edit ${item.name} in saved regimen`}
                            aria-expanded={isEditingRegimen}
                            title={isEditingRegimen ? 'Close editor' : `Edit ${item.name}`}
                            className="min-h-[44px] px-3 rounded-lg border flex items-center justify-center gap-1.5 text-xs font-semibold shrink-0 transition-colors"
                            style={
                              isEditingRegimen
                                ? {
                                    backgroundColor: 'var(--accent-soft-bg)',
                                    borderColor: 'var(--accent-primary)',
                                    color: 'var(--accent-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-card)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-secondary)',
                                  }
                            }
                          >
                            <Pencil className="w-3.5 h-3.5 shrink-0" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {hasScheduleContent && isSchedulesExpanded && (
                          <motion.div
                            id={schedulesPanelId}
                            key="regimen-schedules-panel"
                            layout={!prefersReducedMotion}
                            initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              prefersReducedMotion
                                ? { opacity: 0, transition: { duration: 0 } }
                                : {
                                    opacity: 0,
                                    y: -4,
                                    transition: { duration: 0.16, ease: 'easeIn' },
                                  }
                            }
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                            }
                            className="px-3 pb-3 pt-2 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] space-y-2"
                          >
                            <div className={linkedRemindersCount > 0 ? 'space-y-1.5' : ''}>
                              <AnimatePresence initial={false}>
                                {linkedReminders.map((rem) => {
                                  const mode = resolveReminderScheduleMode(rem);
                                  const status = getReminderCountdownStatus(rem, nowMs);
                                  const scheduleLabel = formatReminderRepeatRuleLabel(rem);
                                  const showCustomLabel =
                                    rem.label.trim().toLowerCase() !== item.name.trim().toLowerCase() &&
                                    rem.label.trim().toLowerCase() !==
                                      `${item.name.trim()} (${scheduleLabel})`.toLowerCase();
                                  const isEditingSchedule = editingScheduleId === rem.id;
                                  const slotEffective = resolveReminderEffectiveDose(rem, item);
                                  const slotDoseCompact = formatCompactSlotDose(slotEffective);
                                  const slotHasOverride = hasReminderDoseOverride(rem, item);
                                  const showSlotDoseText =
                                    Boolean(slotDoseCompact) &&
                                    (showSlotDoseOnChips || slotHasOverride);
                                  const slotClock12 =
                                    mode === 'fixed_time'
                                      ? formatClockTime12h(rem.time)
                                      : scheduleLabel;
                                  return (
                                    <motion.div
                                      key={rem.id}
                                      layout={!prefersReducedMotion}
                                      initial={
                                        prefersReducedMotion
                                          ? false
                                          : { opacity: 0, y: -8, scale: 0.97 }
                                      }
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      exit={
                                        prefersReducedMotion
                                          ? { opacity: 0, transition: { duration: 0 } }
                                          : {
                                              opacity: 0,
                                              y: -6,
                                              scale: 0.96,
                                              transition: { duration: 0.16, ease: 'easeIn' },
                                            }
                                      }
                                      whileHover={
                                        prefersReducedMotion
                                          ? undefined
                                          : { y: -1, scale: 1.006 }
                                      }
                                      whileTap={
                                        prefersReducedMotion ? undefined : { scale: 0.992 }
                                      }
                                      transition={
                                        prefersReducedMotion
                                          ? { duration: 0 }
                                          : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                                      }
                                      className="rounded-xl p-2.5 border space-y-2 min-w-0 overflow-hidden card-elevate"
                                      style={
                                      status.isOverdue && rem.enabled
                                        ? {
                                            backgroundColor: 'rgba(217, 119, 6, 0.08)',
                                            borderColor: 'rgba(217, 119, 6, 0.35)',
                                          }
                                        : {
                                            backgroundColor: 'var(--bg-canvas)',
                                            borderColor: 'var(--border-hairline)',
                                          }
                                    }
                                  >
                                    <div className="space-y-1 min-w-0">
                                      <div className="flex items-center justify-between gap-2 min-w-0">
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                          <span
                                            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                                            style={{
                                              backgroundColor: rem.enabled
                                                ? 'var(--accent-soft-bg)'
                                                : 'var(--bg-subtle)',
                                              color: rem.enabled
                                                ? 'var(--accent-text)'
                                                : 'var(--text-muted)',
                                            }}
                                          >
                                            {mode === 'interval' ? (
                                              <Timer className="w-3.5 h-3.5" />
                                            ) : (
                                              <Clock className="w-3.5 h-3.5" />
                                            )}
                                          </span>
                                          <div className="flex items-center gap-1.5 flex-wrap min-w-0 flex-1">
                                            <span className="text-xs font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                                              {mode === 'interval'
                                                ? scheduleLabel
                                                : showSlotDoseText
                                                  ? `${slotClock12} · ${slotDoseCompact}`
                                                  : `${slotClock12} · ${scheduleLabel}`}
                                            </span>
                                            {mode === 'fixed_time' && showSlotDoseText && scheduleLabel !== 'Daily' && (
                                              <span className="text-[10px] font-medium text-[var(--text-muted)] whitespace-nowrap">
                                                {scheduleLabel}
                                              </span>
                                            )}
                                            {status.isSnoozed && rem.enabled && (
                                              <span
                                                className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0"
                                                style={{
                                                  backgroundColor: 'rgba(2, 132, 199, 0.14)',
                                                  color: '#0369A1',
                                                }}
                                              >
                                                Snoozed
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        <div className="shrink-0 text-right">
                                          {!rem.enabled ? (
                                            <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-subtle)] text-[10px] font-semibold text-[var(--text-muted)]">
                                              Paused
                                            </span>
                                          ) : status.isOverdue ? (
                                            <span
                                              className="px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums whitespace-nowrap"
                                              style={{
                                                backgroundColor: 'rgba(217, 119, 6, 0.16)',
                                                color: '#B45309',
                                              }}
                                            >
                                              +{status.overdueText ?? '00:00:00'}
                                            </span>
                                          ) : (
                                            <span className="text-xs font-bold tabular-nums text-[var(--accent-text)] whitespace-nowrap">
                                              {status.hmsText ?? '00:00:00'}
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      {showCustomLabel && (
                                        <p className="pl-9 text-[11px] text-[var(--text-secondary)] break-words min-w-0">
                                          {rem.label}
                                        </p>
                                      )}

                                      <div className="pl-9 text-[11px] text-[var(--text-muted)] tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                                        {!rem.enabled ? (
                                          <span>Paused</span>
                                        ) : status.isOverdue ? (
                                          <span className="whitespace-nowrap">
                                            Due since {status.dueClockLabel ?? 'now'}
                                          </span>
                                        ) : (
                                          <>
                                            {status.elapsedText && (
                                              <>
                                                <span className="whitespace-nowrap">
                                                  Elapsed {status.elapsedText}
                                                </span>
                                                <span aria-hidden="true">·</span>
                                              </>
                                            )}
                                            <span className="whitespace-nowrap">
                                              Next: {status.dueClockLabel ?? rem.time}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </div>

                                    <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)] min-w-0">
                                      <div
                                        className={`grid gap-1.5 min-w-0 ${
                                          mode === 'interval' && rem.enabled
                                            ? 'grid-cols-3'
                                            : mode === 'interval' || rem.enabled
                                              ? 'grid-cols-2'
                                              : 'grid-cols-1'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRegimenLogTimes((prev) => ({
                                              ...prev,
                                              [item.id]:
                                                mode === 'fixed_time'
                                                  ? rem.time
                                                  : formatDoseTime24h(new Date().toISOString()) || '',
                                            }));
                                            setRegimenLogQuantities((prev) => ({
                                              ...prev,
                                              [item.id]:
                                                slotEffective.quantity !== undefined
                                                  ? String(slotEffective.quantity)
                                                  : '',
                                            }));
                                            setRegimenLogDoseAmounts((prev) => ({
                                              ...prev,
                                              [item.id]: slotEffective.dosageAmount,
                                            }));
                                            setRegimenLogDoseUnits((prev) => ({
                                              ...prev,
                                              [item.id]: slotEffective.dosageUnit,
                                            }));
                                            setRegimenActiveSlotMeta((prev) => ({
                                              ...prev,
                                              [item.id]: {
                                                reminderId: rem.id,
                                                clockLabel: slotClock12,
                                                summary: slotDoseCompact,
                                              },
                                            }));
                                            setRegimenNotice({
                                              message: `Pre-filled ${item.name} (${slotClock12}${
                                                slotDoseCompact ? ` · ${slotDoseCompact}` : ''
                                              }). Review or edit above, then tap Log Dose.`,
                                            });
                                          }}
                                          aria-label={`Pre-fill log for ${item.name} ${slotClock12} ${slotDoseCompact}`.trim()}
                                          className="w-full min-h-[44px] px-2.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[11px] font-semibold text-[var(--accent-text)] inline-flex items-center justify-center gap-1 min-w-0"
                                        >
                                          <Check className="w-3.5 h-3.5 shrink-0" />
                                          <span className="truncate">Log</span>
                                        </button>
                                        {mode === 'interval' && (
                                          <button
                                            type="button"
                                            onClick={() => handleRestartIntervalTimer(rem.id)}
                                            className="w-full min-h-[44px] px-2.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft-bg)] text-[11px] font-semibold text-[var(--accent-text)] inline-flex items-center justify-center gap-1 min-w-0"
                                          >
                                            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                            <span className="truncate">Restart</span>
                                          </button>
                                        )}
                                        {rem.enabled && (
                                          <button
                                            type="button"
                                            onClick={() => handleSnoozeReminder(rem.id, 15)}
                                            className="w-full min-h-[44px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-text)] inline-flex items-center justify-center gap-1 min-w-0"
                                          >
                                            <Clock className="w-3.5 h-3.5 shrink-0" />
                                            <span className="truncate">+15m</span>
                                          </button>
                                        )}
                                      </div>
                                      {status.isSnoozed && (
                                        <button
                                          type="button"
                                          onClick={() => handleClearReminderSnooze(rem.id)}
                                          className="w-full min-h-[44px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[11px] font-medium text-[var(--text-muted)]"
                                        >
                                          Clear Snooze
                                        </button>
                                      )}
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <button
                                          type="button"
                                          onClick={() => startEditingSchedule(rem, item)}
                                          aria-label={`Edit schedule ${rem.label} for ${item.name}`}
                                          aria-expanded={isEditingSchedule}
                                          className="flex-1 min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 min-w-0 transition-colors"
                                          style={
                                            isEditingSchedule
                                              ? {
                                                  backgroundColor: 'var(--accent-soft-bg)',
                                                  borderColor: 'var(--accent-primary)',
                                                  color: 'var(--accent-text)',
                                                }
                                              : {
                                                  backgroundColor: 'var(--bg-card)',
                                                  borderColor: 'var(--border-hairline)',
                                                  color: 'var(--text-secondary)',
                                                }
                                          }
                                        >
                                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                                          <span className="truncate">Edit</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleToggleReminder(rem.id)}
                                          aria-label={
                                            rem.enabled
                                              ? `Pause schedule ${rem.label} for ${item.name}`
                                              : `Resume schedule ${rem.label} for ${item.name}`
                                          }
                                          className="flex-1 min-h-[44px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[11px] font-semibold text-[var(--text-secondary)] inline-flex items-center justify-center gap-1.5 min-w-0"
                                        >
                                          {rem.enabled ? (
                                            <>
                                              <Pause className="w-3.5 h-3.5 shrink-0" />
                                              <span className="truncate">Pause</span>
                                            </>
                                          ) : (
                                            <>
                                              <Play className="w-3.5 h-3.5 shrink-0" />
                                              <span className="truncate">Resume</span>
                                            </>
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveReminder(rem.id)}
                                          aria-label={`Remove schedule ${rem.label} for ${item.name}`}
                                          className="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-600 shrink-0"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      </div>

                                      {isEditingSchedule && (
                                        <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2.5 min-w-0">
                                          <div className="flex items-center justify-between gap-2 min-w-0">
                                            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                              Edit Schedule
                                            </p>
                                            <button
                                              type="button"
                                              onClick={cancelEditingSchedule}
                                              aria-label={`Close edit schedule form for ${rem.label}`}
                                              className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                                            >
                                              <X className="w-4 h-4" />
                                            </button>
                                          </div>

                                          <div>
                                            <p className="text-[11px] font-medium text-[var(--text-muted)] mb-1.5">
                                              Repeat / Cadence
                                            </p>
                                            <div
                                              className="flex flex-wrap gap-1.5 min-w-0"
                                              role="group"
                                              aria-label={`Edit cadence for ${rem.label}`}
                                            >
                                              {(
                                                [
                                                  { id: 'daily' as const, label: 'Daily' },
                                                  { id: 'weekdays' as const, label: 'Weekdays' },
                                                  { id: 'weekends' as const, label: 'Weekends' },
                                                  {
                                                    id: 'interval_days' as const,
                                                    label: 'Every X Days',
                                                  },
                                                  {
                                                    id: 'interval_hours' as const,
                                                    label: 'Every X Hours',
                                                  },
                                                ]
                                              ).map((cadOpt) => {
                                                const active =
                                                  editScheduleCadence === cadOpt.id;
                                                return (
                                                  <button
                                                    key={cadOpt.id}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() => {
                                                      setEditScheduleCadence(cadOpt.id);
                                                      setEditScheduleError(null);
                                                    }}
                                                    className="min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold transition-colors"
                                                    style={
                                                      active
                                                        ? {
                                                            backgroundColor:
                                                              'var(--accent-primary)',
                                                            borderColor:
                                                              'var(--accent-primary)',
                                                            color: '#FFFFFF',
                                                          }
                                                        : {
                                                            backgroundColor:
                                                              'var(--bg-card)',
                                                            borderColor:
                                                              'var(--border-hairline)',
                                                            color:
                                                              'var(--text-secondary)',
                                                          }
                                                    }
                                                  >
                                                    {cadOpt.label}
                                                  </button>
                                                );
                                              })}
                                            </div>
                                          </div>

                                          {editScheduleCadence !== 'interval_hours' ? (
                                            <div className="space-y-2 min-w-0">
                                              <div>
                                                <label
                                                  htmlFor={`edit-schedule-time-${rem.id}`}
                                                  className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                                >
                                                  Time
                                                </label>
                                                <input
                                                  id={`edit-schedule-time-${rem.id}`}
                                                  type="time"
                                                  value={editScheduleTime}
                                                  onChange={(e) => {
                                                    setEditScheduleTime(e.target.value);
                                                    setEditScheduleError(null);
                                                  }}
                                                  className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm tabular-nums"
                                                />
                                              </div>
                                              {editScheduleCadence === 'interval_days' && (
                                                <div className="grid grid-cols-2 gap-2 min-w-0">
                                                  <div className="min-w-0">
                                                    <label
                                                      htmlFor={`edit-schedule-days-${rem.id}`}
                                                      className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                                    >
                                                      Every N Days
                                                    </label>
                                                    <input
                                                      id={`edit-schedule-days-${rem.id}`}
                                                      type="number"
                                                      min={1}
                                                      max={365}
                                                      inputMode="numeric"
                                                      value={editScheduleIntervalDays}
                                                      onChange={(e) => {
                                                        setEditScheduleIntervalDays(
                                                          e.target.value
                                                        );
                                                        setEditScheduleError(null);
                                                      }}
                                                      className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs tabular-nums"
                                                    />
                                                  </div>
                                                  <div className="min-w-0">
                                                    <label
                                                      htmlFor={`edit-schedule-anchor-${rem.id}`}
                                                      className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                                    >
                                                      Starting Date
                                                    </label>
                                                    <input
                                                      id={`edit-schedule-anchor-${rem.id}`}
                                                      type="date"
                                                      value={editScheduleAnchorDate}
                                                      onChange={(e) => {
                                                        setEditScheduleAnchorDate(
                                                          e.target.value
                                                        );
                                                        setEditScheduleError(null);
                                                      }}
                                                      className="w-full min-w-0 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs tabular-nums"
                                                    />
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          ) : (
                                            <div className="space-y-2 min-w-0">
                                              <div>
                                                <p className="text-[11px] font-medium text-[var(--text-muted)] mb-1">
                                                  Quick Interval Presets
                                                </p>
                                                <div className="flex flex-wrap gap-1.5 min-w-0">
                                                  {[4, 6, 8, 12].map((hrs) => {
                                                    const active =
                                                      editScheduleIntervalHours ===
                                                        String(hrs) &&
                                                      (editScheduleIntervalMinutes === '0' ||
                                                        editScheduleIntervalMinutes === '');
                                                    return (
                                                      <button
                                                        key={hrs}
                                                        type="button"
                                                        onClick={() => {
                                                          setEditScheduleIntervalHours(
                                                            String(hrs)
                                                          );
                                                          setEditScheduleIntervalMinutes('0');
                                                          setEditScheduleError(null);
                                                        }}
                                                        className="min-h-[44px] px-3 rounded-lg border text-xs font-semibold tabular-nums transition-colors"
                                                        style={
                                                          active
                                                            ? {
                                                                backgroundColor:
                                                                  'var(--accent-soft-bg)',
                                                                borderColor:
                                                                  'var(--accent-primary)',
                                                                color:
                                                                  'var(--accent-text)',
                                                              }
                                                            : {
                                                                backgroundColor:
                                                                  'var(--bg-card)',
                                                                borderColor:
                                                                  'var(--border-hairline)',
                                                                color:
                                                                  'var(--text-secondary)',
                                                              }
                                                        }
                                                      >
                                                        {hrs}h
                                                      </button>
                                                    );
                                                  })}
                                                </div>
                                              </div>
                                              <div className="grid grid-cols-2 gap-2 min-w-0">
                                                <div className="min-w-0">
                                                  <label
                                                    htmlFor={`edit-interval-hours-${rem.id}`}
                                                    className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                                  >
                                                    Hours
                                                  </label>
                                                  <input
                                                    id={`edit-interval-hours-${rem.id}`}
                                                    type="number"
                                                    min={0}
                                                    max={168}
                                                    inputMode="numeric"
                                                    value={editScheduleIntervalHours}
                                                    onChange={(e) => {
                                                      setEditScheduleIntervalHours(
                                                        e.target.value
                                                      );
                                                      setEditScheduleError(null);
                                                    }}
                                                    className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm font-semibold tabular-nums"
                                                  />
                                                </div>
                                                <div className="min-w-0">
                                                  <label
                                                    htmlFor={`edit-interval-mins-${rem.id}`}
                                                    className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                                  >
                                                    Minutes
                                                  </label>
                                                  <input
                                                    id={`edit-interval-mins-${rem.id}`}
                                                    type="number"
                                                    min={0}
                                                    max={59}
                                                    inputMode="numeric"
                                                    value={editScheduleIntervalMinutes}
                                                    onChange={(e) => {
                                                      setEditScheduleIntervalMinutes(
                                                        e.target.value
                                                      );
                                                      setEditScheduleError(null);
                                                    }}
                                                    className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm font-semibold tabular-nums"
                                                  />
                                                </div>
                                              </div>
                                              <div className="space-y-1.5 min-w-0">
                                                <label
                                                  htmlFor={`edit-interval-start-${rem.id}`}
                                                  className="block text-[11px] font-medium text-[var(--text-muted)]"
                                                >
                                                  Start Time
                                                </label>
                                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                                  <input
                                                    id={`edit-interval-start-${rem.id}`}
                                                    type="time"
                                                    aria-label={`Start time for ${rem.label}`}
                                                    value={editScheduleStartTime}
                                                    onChange={(e) => {
                                                      setEditScheduleStartTime(e.target.value);
                                                      setEditScheduleStartMode('custom_today');
                                                      setEditScheduleResetTimer(false);
                                                      setEditScheduleError(null);
                                                    }}
                                                    className="flex-1 min-w-[132px] min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm font-semibold tabular-nums"
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      const nowHHMM =
                                                        formatDoseTime24h(
                                                          new Date().toISOString()
                                                        ) || '09:00';
                                                      setEditScheduleStartTime(nowHHMM);
                                                      setEditScheduleStartMode('now');
                                                      setEditScheduleResetTimer(true);
                                                      setEditScheduleError(null);
                                                    }}
                                                    className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold shrink-0 whitespace-nowrap transition-colors"
                                                    style={
                                                      editScheduleStartMode === 'now' ||
                                                      editScheduleResetTimer
                                                        ? {
                                                            backgroundColor:
                                                              'var(--accent-soft-bg)',
                                                            borderColor:
                                                              'var(--accent-primary)',
                                                            color: 'var(--accent-text)',
                                                          }
                                                        : {
                                                            backgroundColor: 'var(--bg-card)',
                                                            borderColor:
                                                              'var(--border-hairline)',
                                                            color: 'var(--text-secondary)',
                                                          }
                                                    }
                                                  >
                                                    Now
                                                  </button>
                                                </div>
                                                {(() => {
                                                  const editPreview = computeIntervalPreview(
                                                    editScheduleCadence,
                                                    editScheduleIntervalHours,
                                                    editScheduleIntervalMinutes,
                                                    editScheduleResetTimer
                                                      ? 'now'
                                                      : editScheduleStartMode,
                                                    editScheduleStartTime,
                                                    mode === 'interval'
                                                      ? resolveIntervalAnchorMs(rem, nowMs)
                                                      : null
                                                  );
                                                  return editPreview ? (
                                                    <p
                                                      aria-live="polite"
                                                      className="text-[11px] text-[var(--accent-text)] font-medium tabular-nums break-words"
                                                    >
                                                      {editPreview.intervalLabel} · Starts{' '}
                                                      {editPreview.startClock} · Next due{' '}
                                                      {editPreview.dueClock}
                                                      {editPreview.isOverdue
                                                        ? ' (overdue)'
                                                        : editPreview.isFutureStart
                                                          ? ' (starts later today)'
                                                          : ''}
                                                    </p>
                                                  ) : null;
                                                })()}
                                              </div>
                                              {mode === 'interval' && (
                                                <button
                                                  type="button"
                                                  role="switch"
                                                  aria-checked={editScheduleResetTimer}
                                                  onClick={() =>
                                                    setEditScheduleResetTimer((prev) => {
                                                      const next = !prev;
                                                      if (next) {
                                                        setEditScheduleStartTime(
                                                          formatDoseTime24h(
                                                            new Date().toISOString()
                                                          ) || '09:00'
                                                        );
                                                        setEditScheduleStartMode('now');
                                                      } else {
                                                        setEditScheduleStartMode('preserved');
                                                      }
                                                      return next;
                                                    })
                                                  }
                                                  className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors min-w-0"
                                                  style={
                                                    editScheduleResetTimer
                                                      ? {
                                                          backgroundColor:
                                                            'var(--accent-soft-bg)',
                                                          borderColor:
                                                            'var(--accent-border)',
                                                        }
                                                      : {
                                                          backgroundColor:
                                                            'var(--bg-card)',
                                                          borderColor:
                                                            'var(--border-hairline)',
                                                        }
                                                  }
                                                >
                                                  <span className="text-[11px] font-medium text-[var(--text-secondary)] break-words min-w-0">
                                                    Reset countdown from now on save
                                                  </span>
                                                  <span
                                                    className="w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                                                    style={{
                                                      backgroundColor: editScheduleResetTimer
                                                        ? 'var(--accent-primary)'
                                                        : 'var(--bg-subtle)',
                                                      justifyContent: editScheduleResetTimer
                                                        ? 'flex-end'
                                                        : 'flex-start',
                                                    }}
                                                  >
                                                    <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                                                  </span>
                                                </button>
                                              )}
                                            </div>
                                          )}

                                          <button
                                            type="button"
                                            role="switch"
                                            aria-checked={editScheduleEnabled}
                                            onClick={() =>
                                              setEditScheduleEnabled((prev) => !prev)
                                            }
                                            className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors min-w-0"
                                            style={
                                              editScheduleEnabled
                                                ? {
                                                    backgroundColor:
                                                      'var(--accent-soft-bg)',
                                                    borderColor: 'var(--accent-border)',
                                                  }
                                                : {
                                                    backgroundColor: 'var(--bg-card)',
                                                    borderColor: 'var(--border-hairline)',
                                                  }
                                            }
                                          >
                                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                                              Schedule {editScheduleEnabled ? 'Enabled' : 'Paused'}
                                            </span>
                                            <span
                                              className="w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                                              style={{
                                                backgroundColor: editScheduleEnabled
                                                  ? 'var(--accent-primary)'
                                                  : 'var(--bg-subtle)',
                                                justifyContent: editScheduleEnabled
                                                  ? 'flex-end'
                                                  : 'flex-start',
                                              }}
                                            >
                                              <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                                            </span>
                                          </button>

                                          {/* Per-Slot Quantity & Strength Override */}
                                          <div className="space-y-1.5 min-w-0">
                                            <div className="flex flex-wrap items-center justify-between gap-1">
                                              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                                                Slot Qty &amp; Strength (optional override)
                                              </p>
                                              {hasReminderDoseOverride(
                                                {
                                                  quantity: parseOptionalQuantityInput(
                                                    editScheduleSlotQuantity
                                                  ),
                                                  doseAmount: editScheduleSlotAmount.trim() || undefined,
                                                  doseUnit: editScheduleSlotUnit,
                                                  doseStrength: editScheduleSlotAmount.trim()
                                                    ? composeDosageString(
                                                        editScheduleSlotAmount,
                                                        editScheduleSlotUnit
                                                      )
                                                    : undefined,
                                                },
                                                item
                                              ) && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setEditScheduleSlotQuantity(
                                                      savedQty !== undefined ? String(savedQty) : ''
                                                    );
                                                    setEditScheduleSlotAmount(
                                                      item.dosageAmount ?? parsed.dosageAmount
                                                    );
                                                    setEditScheduleSlotUnit(unit);
                                                    setEditScheduleError(null);
                                                  }}
                                                  className="min-h-[44px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--accent-text)] shrink-0"
                                                >
                                                  Reset to default
                                                </button>
                                              )}
                                            </div>
                                            <div className="flex flex-wrap items-end gap-2 min-w-0">
                                              <div className="w-[74px] shrink-0 min-w-0">
                                                <label
                                                  htmlFor={`edit-schedule-qty-${rem.id}`}
                                                  className="block text-[10px] font-medium text-[var(--text-muted)] mb-0.5"
                                                >
                                                  Qty
                                                </label>
                                                <input
                                                  id={`edit-schedule-qty-${rem.id}`}
                                                  type="number"
                                                  min="0.25"
                                                  step="any"
                                                  inputMode="decimal"
                                                  value={editScheduleSlotQuantity}
                                                  onChange={(e) => {
                                                    setEditScheduleSlotQuantity(e.target.value);
                                                    setEditScheduleError(null);
                                                  }}
                                                  placeholder={savedQty !== undefined ? String(savedQty) : '1'}
                                                  className="w-full min-w-0 min-h-[44px] px-2 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs font-semibold text-center tabular-nums"
                                                />
                                              </div>
                                              <div className="flex-1 min-w-[96px]">
                                                <label
                                                  htmlFor={`edit-schedule-dose-${rem.id}`}
                                                  className="block text-[10px] font-medium text-[var(--text-muted)] mb-0.5"
                                                >
                                                  Strength
                                                </label>
                                                <input
                                                  id={`edit-schedule-dose-${rem.id}`}
                                                  type="text"
                                                  inputMode="decimal"
                                                  value={editScheduleSlotAmount}
                                                  onChange={(e) => {
                                                    setEditScheduleSlotAmount(e.target.value);
                                                    setEditScheduleError(null);
                                                  }}
                                                  placeholder="e.g., 300"
                                                  className="w-full min-w-0 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs font-semibold tabular-nums"
                                                />
                                              </div>
                                              <div className="w-[86px] shrink-0 min-w-0">
                                                <label
                                                  htmlFor={`edit-schedule-unit-${rem.id}`}
                                                  className="block text-[10px] font-medium text-[var(--text-muted)] mb-0.5"
                                                >
                                                  Unit
                                                </label>
                                                <select
                                                  id={`edit-schedule-unit-${rem.id}`}
                                                  value={editScheduleSlotUnit}
                                                  onChange={(e) => {
                                                    setEditScheduleSlotUnit(
                                                      e.target.value as DosageUnit
                                                    );
                                                    setEditScheduleError(null);
                                                  }}
                                                  className="w-full min-w-0 min-h-[44px] px-2 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs font-semibold"
                                                >
                                                  {DOSAGE_UNITS.map((u) => (
                                                    <option key={u} value={u}>
                                                      {u}
                                                    </option>
                                                  ))}
                                                </select>
                                              </div>
                                            </div>
                                            {(() => {
                                              const preview = formatDoseSummaryWithQuantity({
                                                dosageAmount: editScheduleSlotAmount,
                                                dosageUnit: editScheduleSlotUnit,
                                                quantity: parseOptionalQuantityInput(
                                                  editScheduleSlotQuantity
                                                ),
                                              });
                                              return preview ? (
                                                <p
                                                  aria-live="polite"
                                                  className="text-[11px] font-medium text-[var(--accent-text)] tabular-nums"
                                                >
                                                  Slot dose: {preview}
                                                </p>
                                              ) : null;
                                            })()}
                                          </div>

                                          <div>
                                            <label
                                              htmlFor={`edit-schedule-label-${rem.id}`}
                                              className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                            >
                                              Private In-App Label (never shown on lock screen)
                                            </label>
                                            <input
                                              id={`edit-schedule-label-${rem.id}`}
                                              type="text"
                                              value={editScheduleLabel}
                                              onChange={(e) => {
                                                setEditScheduleLabel(e.target.value);
                                                setEditScheduleError(null);
                                              }}
                                              placeholder={`e.g., ${item.name} (optional custom label)`}
                                              className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-xs"
                                            />
                                          </div>

                                          {editScheduleError && (
                                            <p
                                              role="alert"
                                              className="text-xs font-medium text-red-600 dark:text-red-400 break-words"
                                            >
                                              {editScheduleError}
                                            </p>
                                          )}

                                          <div className="flex items-center gap-2 pt-0.5 min-w-0">
                                            <button
                                              type="button"
                                              onClick={cancelEditingSchedule}
                                              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-secondary)]"
                                            >
                                              Cancel
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleSaveEditedSchedule(
                                                  rem,
                                                  item,
                                                  regimenCandidateKey
                                                )
                                              }
                                              className="flex-1 min-h-[44px] px-3 rounded-xl text-white text-xs font-semibold"
                                              style={{
                                                backgroundColor: 'var(--accent-primary)',
                                              }}
                                            >
                                              Save
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                    </motion.div>
                                  );
                                })}
                              </AnimatePresence>
                            </div>

                          {isAddingInlineSchedule && (
                            <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--accent-border)] space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                  New Schedule for {item.name}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlineScheduleRegimenId(null);
                                    setInlineScheduleError(null);
                                  }}
                                  aria-label={`Close schedule form for ${item.name}`}
                                  className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Single Unified Repeat / Cadence Bucket */}
                              <div>
                                <p className="text-[11px] font-medium text-[var(--text-muted)] mb-1.5">
                                  Repeat / Cadence
                                </p>
                                <div
                                  className="flex flex-wrap gap-1.5"
                                  role="group"
                                  aria-label={`Repeat or cadence for ${item.name}`}
                                >
                                  {(
                                    [
                                      { id: 'daily' as const, label: 'Daily' },
                                      { id: 'weekdays' as const, label: 'Weekdays' },
                                      { id: 'weekends' as const, label: 'Weekends' },
                                      { id: 'interval_days' as const, label: 'Every X Days' },
                                      { id: 'interval_hours' as const, label: 'Every X Hours' },
                                    ]
                                  ).map((cadOpt) => {
                                    const active = inlineCadence === cadOpt.id;
                                    return (
                                      <button
                                        key={cadOpt.id}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() => {
                                          setInlineCadence(cadOpt.id);
                                          setInlineScheduleError(null);
                                        }}
                                        className="min-h-[44px] px-2.5 rounded-xl border text-xs font-semibold transition-colors"
                                        style={
                                          active
                                            ? {
                                                backgroundColor: 'var(--accent-primary)',
                                                borderColor: 'var(--accent-primary)',
                                                color: '#FFFFFF',
                                              }
                                            : {
                                                backgroundColor: 'var(--bg-card)',
                                                borderColor: 'var(--border-hairline)',
                                                color: 'var(--text-secondary)',
                                              }
                                        }
                                      >
                                        {cadOpt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {inlineCadence !== 'interval_hours' ? (
                                <div className="space-y-2">
                                  <div>
                                    <label
                                      htmlFor={`inline-schedule-time-${item.id}`}
                                      className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                    >
                                      Time
                                    </label>
                                    <input
                                      id={`inline-schedule-time-${item.id}`}
                                      type="time"
                                      value={inlineTime}
                                      onChange={(e) => {
                                        setInlineTime(e.target.value);
                                        setInlineScheduleError(null);
                                      }}
                                      className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm tabular-nums"
                                    />
                                  </div>
                                  {inlineCadence === 'interval_days' && (
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label
                                          htmlFor={`inline-schedule-days-${item.id}`}
                                          className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                        >
                                          Every N Days
                                        </label>
                                        <input
                                          id={`inline-schedule-days-${item.id}`}
                                          type="number"
                                          min={1}
                                          max={365}
                                          value={inlineIntervalDays}
                                          onChange={(e) => {
                                            setInlineIntervalDays(e.target.value);
                                            setInlineScheduleError(null);
                                          }}
                                          className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs tabular-nums"
                                        />
                                      </div>
                                      <div>
                                        <label
                                          htmlFor={`inline-schedule-anchor-${item.id}`}
                                          className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                        >
                                          Starting Date
                                        </label>
                                        <input
                                          id={`inline-schedule-anchor-${item.id}`}
                                          type="date"
                                          value={inlineAnchorDate}
                                          onChange={(e) => {
                                            setInlineAnchorDate(e.target.value);
                                            setInlineScheduleError(null);
                                          }}
                                          className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs tabular-nums"
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  <div>
                                    <p className="text-[11px] font-medium text-[var(--text-muted)] mb-1">
                                      Quick Interval Presets
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {[4, 6, 8, 12].map((hrs) => {
                                        const active =
                                          inlineIntervalHours === String(hrs) &&
                                          (inlineIntervalMinutes === '0' ||
                                            inlineIntervalMinutes === '');
                                        return (
                                          <button
                                            key={hrs}
                                            type="button"
                                            onClick={() => {
                                              setInlineIntervalHours(String(hrs));
                                              setInlineIntervalMinutes('0');
                                              setInlineScheduleError(null);
                                            }}
                                            className="min-h-[44px] px-3 rounded-lg border text-xs font-semibold tabular-nums transition-colors"
                                            style={
                                              active
                                                ? {
                                                    backgroundColor: 'var(--accent-soft-bg)',
                                                    borderColor: 'var(--accent-primary)',
                                                    color: 'var(--accent-text)',
                                                  }
                                                : {
                                                    backgroundColor: 'var(--bg-card)',
                                                    borderColor: 'var(--border-hairline)',
                                                    color: 'var(--text-secondary)',
                                                  }
                                            }
                                          >
                                            {hrs}h
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <label
                                        htmlFor={`inline-interval-hours-${item.id}`}
                                        className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                      >
                                        Hours
                                      </label>
                                      <input
                                        id={`inline-interval-hours-${item.id}`}
                                        type="number"
                                        min={0}
                                        max={168}
                                        inputMode="numeric"
                                        value={inlineIntervalHours}
                                        onChange={(e) => {
                                          setInlineIntervalHours(e.target.value);
                                          setInlineScheduleError(null);
                                        }}
                                        className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm font-semibold tabular-nums"
                                      />
                                    </div>
                                    <div>
                                      <label
                                        htmlFor={`inline-interval-mins-${item.id}`}
                                        className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                      >
                                        Minutes
                                      </label>
                                      <input
                                        id={`inline-interval-mins-${item.id}`}
                                        type="number"
                                        min={0}
                                        max={59}
                                        inputMode="numeric"
                                        value={inlineIntervalMinutes}
                                        onChange={(e) => {
                                          setInlineIntervalMinutes(e.target.value);
                                          setInlineScheduleError(null);
                                        }}
                                        className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm font-semibold tabular-nums"
                                      />
                                    </div>
                                  </div>
                                  <div className="space-y-1.5 min-w-0">
                                    <label
                                      htmlFor={`inline-interval-start-${item.id}`}
                                      className="block text-[11px] font-medium text-[var(--text-muted)]"
                                    >
                                      Start Time
                                    </label>
                                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                                      <input
                                        id={`inline-interval-start-${item.id}`}
                                        type="time"
                                        aria-label={`Interval timer start time for ${item.name}`}
                                        value={inlineStartTime}
                                        onChange={(e) => {
                                          setInlineStartTime(e.target.value);
                                          setInlineStartMode('custom_today');
                                          setInlineScheduleError(null);
                                        }}
                                        className="flex-1 min-w-[132px] min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm font-semibold tabular-nums"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nowHHMM =
                                            formatDoseTime24h(new Date().toISOString()) ||
                                            '09:00';
                                          setInlineStartTime(nowHHMM);
                                          setInlineStartMode('now');
                                          setInlineScheduleError(null);
                                        }}
                                        className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold shrink-0 whitespace-nowrap transition-colors"
                                        style={
                                          inlineStartMode === 'now'
                                            ? {
                                                backgroundColor: 'var(--accent-soft-bg)',
                                                borderColor: 'var(--accent-primary)',
                                                color: 'var(--accent-text)',
                                              }
                                            : {
                                                backgroundColor: 'var(--bg-card)',
                                                borderColor: 'var(--border-hairline)',
                                                color: 'var(--text-secondary)',
                                              }
                                        }
                                      >
                                        Start Now
                                      </button>
                                    </div>
                                    {inlineIntervalPreviewStatus && (
                                      <p
                                        aria-live="polite"
                                        className="text-[11px] text-[var(--accent-text)] font-medium tabular-nums break-words"
                                      >
                                        {inlineIntervalPreviewStatus.intervalLabel} · Starts{' '}
                                        {inlineIntervalPreviewStatus.startClock} · Next due{' '}
                                        {inlineIntervalPreviewStatus.dueClock}
                                        {inlineIntervalPreviewStatus.isOverdue
                                          ? ' (overdue)'
                                          : inlineIntervalPreviewStatus.isFutureStart
                                            ? ' (starts later today)'
                                            : ''}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Per-Slot Quantity & Strength Override */}
                              <div className="space-y-1.5 min-w-0">
                                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                                  Slot Qty &amp; Strength (pre-filled from default)
                                </p>
                                <div className="flex flex-wrap items-end gap-2 min-w-0">
                                  <div className="w-[74px] shrink-0 min-w-0">
                                    <label
                                      htmlFor={`inline-schedule-qty-${item.id}`}
                                      className="block text-[10px] font-medium text-[var(--text-muted)] mb-0.5"
                                    >
                                      Qty
                                    </label>
                                    <input
                                      id={`inline-schedule-qty-${item.id}`}
                                      type="number"
                                      min="0.25"
                                      step="any"
                                      inputMode="decimal"
                                      value={inlineSlotQuantity}
                                      onChange={(e) => {
                                        setInlineSlotQuantity(e.target.value);
                                        setInlineScheduleError(null);
                                      }}
                                      placeholder={savedQty !== undefined ? String(savedQty) : '1'}
                                      className="w-full min-w-0 min-h-[44px] px-2 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs font-semibold text-center tabular-nums"
                                    />
                                  </div>
                                  <div className="flex-1 min-w-[96px]">
                                    <label
                                      htmlFor={`inline-schedule-dose-${item.id}`}
                                      className="block text-[10px] font-medium text-[var(--text-muted)] mb-0.5"
                                    >
                                      Strength
                                    </label>
                                    <input
                                      id={`inline-schedule-dose-${item.id}`}
                                      type="text"
                                      inputMode="decimal"
                                      value={inlineSlotAmount}
                                      onChange={(e) => {
                                        setInlineSlotAmount(e.target.value);
                                        setInlineScheduleError(null);
                                      }}
                                      placeholder="e.g., 100"
                                      className="w-full min-w-0 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs font-semibold tabular-nums"
                                    />
                                  </div>
                                  <div className="w-[86px] shrink-0 min-w-0">
                                    <label
                                      htmlFor={`inline-schedule-unit-${item.id}`}
                                      className="block text-[10px] font-medium text-[var(--text-muted)] mb-0.5"
                                    >
                                      Unit
                                    </label>
                                    <select
                                      id={`inline-schedule-unit-${item.id}`}
                                      value={inlineSlotUnit}
                                      onChange={(e) => {
                                        setInlineSlotUnit(e.target.value as DosageUnit);
                                        setInlineScheduleError(null);
                                      }}
                                      className="w-full min-w-0 min-h-[44px] px-2 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-xs font-semibold"
                                    >
                                      {DOSAGE_UNITS.map((u) => (
                                        <option key={u} value={u}>
                                          {u}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                {(() => {
                                  const preview = formatDoseSummaryWithQuantity({
                                    dosageAmount: inlineSlotAmount,
                                    dosageUnit: inlineSlotUnit,
                                    quantity: parseOptionalQuantityInput(inlineSlotQuantity),
                                  });
                                  return preview ? (
                                    <p
                                      aria-live="polite"
                                      className="text-[11px] font-medium text-[var(--accent-text)] tabular-nums"
                                    >
                                      Slot dose: {preview}
                                    </p>
                                  ) : null;
                                })()}
                              </div>

                              <div>
                                <label
                                  htmlFor={`inline-schedule-label-${item.id}`}
                                  className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
                                >
                                  Private In-App Label (never shown on lock screen)
                                </label>
                                <input
                                  id={`inline-schedule-label-${item.id}`}
                                  type="text"
                                  value={inlineLabel}
                                  onChange={(e) => {
                                    setInlineLabel(e.target.value);
                                    setInlineScheduleError(null);
                                  }}
                                  placeholder={`e.g., ${item.name} (optional custom label)`}
                                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-xs"
                                />
                              </div>

                              {inlineScheduleError && (
                                <p
                                  role="alert"
                                  className="text-xs font-medium text-red-600 dark:text-red-400"
                                >
                                  {inlineScheduleError}
                                </p>
                              )}

                              <div className="flex items-center gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInlineScheduleRegimenId(null);
                                    setInlineScheduleError(null);
                                  }}
                                  className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-secondary)]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAddInlineRegimenSchedule(item, regimenCandidateKey)
                                  }
                                  className="flex-1 min-h-[44px] px-3 rounded-xl text-white text-xs font-semibold"
                                  style={{ backgroundColor: 'var(--accent-primary)' }}
                                >
                                  Save Schedule
                                </button>
                              </div>
                            </div>
                          )}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {isEditingRegimen && (
                        <div className="px-3 pb-3 pt-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] space-y-3">
                          <div>
                            <label
                              htmlFor={`edit-regimen-name-${item.id}`}
                              className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                            >
                              Medication or Treatment Name
                            </label>
                            <input
                              id={`edit-regimen-name-${item.id}`}
                              type="text"
                              value={regimenEditName}
                              onChange={(e) => {
                                setRegimenEditName(e.target.value);
                                if (regimenEditError) setRegimenEditError(null);
                              }}
                              placeholder="Treatment name"
                              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)]"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`edit-regimen-amount-${item.id}`}
                              className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                            >
                              Dosage Amount, Unit &amp; Saved Quantity (optional)
                            </label>
                            <div className="grid grid-cols-12 gap-2">
                              <input
                                id={`edit-regimen-amount-${item.id}`}
                                type="text"
                                value={regimenEditAmount}
                                onChange={(e) => setRegimenEditAmount(e.target.value)}
                                placeholder="e.g., 100"
                                className="col-span-5 min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums text-[var(--text-primary)]"
                              />
                              <select
                                aria-label={`Edit dosage unit for ${item.name}`}
                                value={regimenEditUnit}
                                onChange={(e) => setRegimenEditUnit(e.target.value as DosageUnit)}
                                className="col-span-4 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
                              >
                                {DOSAGE_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                              <div className="col-span-3 flex items-center gap-1 px-2 min-h-[44px] rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                                <label
                                  htmlFor={`edit-regimen-qty-${item.id}`}
                                  className="text-[10px] font-semibold text-[var(--text-muted)] shrink-0"
                                >
                                  Qty
                                </label>
                                <input
                                  id={`edit-regimen-qty-${item.id}`}
                                  type="number"
                                  min="0.25"
                                  step="any"
                                  inputMode="decimal"
                                  placeholder="—"
                                  aria-label={`Edit saved quantity for ${item.name}`}
                                  value={regimenEditQuantity}
                                  onChange={(e) => {
                                    setRegimenEditQuantity(e.target.value);
                                    if (regimenEditError) setRegimenEditError(null);
                                  }}
                                  className="w-full min-w-0 bg-transparent text-xs font-semibold text-center tabular-nums text-[var(--text-primary)] focus:outline-none"
                                />
                              </div>
                            </div>
                            {editPreview && (
                              <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
                                Saved dose format: {editPreview}
                              </p>
                            )}
                          </div>

                          <div>
                            <p className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                              Category
                            </p>
                            <div className="grid grid-cols-2 gap-1.5">
                              {(
                                [
                                  'prescription',
                                  'supplement',
                                  'infusion',
                                  'as_needed',
                                ] as TreatmentCategory[]
                              ).map((cat) => {
                                const active = regimenEditCategory === cat;
                                return (
                                  <button
                                    key={cat}
                                    type="button"
                                    onClick={() => handleEditRegimenCategoryChange(cat)}
                                    aria-pressed={active}
                                    className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors leading-snug"
                                    style={
                                      active
                                        ? {
                                            backgroundColor: 'var(--accent-primary)',
                                            borderColor: 'var(--accent-primary)',
                                            color: '#FFFFFF',
                                          }
                                        : {
                                            backgroundColor: 'var(--bg-canvas)',
                                            borderColor: 'var(--border-hairline)',
                                            color: 'var(--text-secondary)',
                                          }
                                    }
                                  >
                                    {TREATMENT_CATEGORY_LABELS[cat]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <p className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                              Route / Form
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {(
                                [
                                  'oral_pill',
                                  'oral_liquid',
                                  'gummy',
                                  'inhaler',
                                  'injection',
                                  'infusion',
                                  'patch',
                                  'topical',
                                  'suppository',
                                  'other',
                                ] as TreatmentRoute[]
                              ).map((routeOpt) => {
                                const active = regimenEditRoute === routeOpt;
                                return (
                                  <button
                                    key={routeOpt}
                                    type="button"
                                    onClick={() => setRegimenEditRoute(routeOpt)}
                                    aria-pressed={active}
                                    className="min-h-[44px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors"
                                    style={
                                      active
                                        ? {
                                            backgroundColor: 'var(--accent-soft-bg)',
                                            borderColor: 'var(--accent-primary)',
                                            color: 'var(--accent-text)',
                                          }
                                        : {
                                            backgroundColor: 'var(--bg-canvas)',
                                            borderColor: 'var(--border-hairline)',
                                            color: 'var(--text-secondary)',
                                          }
                                    }
                                  >
                                    {TREATMENT_ROUTE_LABELS[routeOpt]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <p className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                              Schedule Cadence
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {(
                                [
                                  'hourly',
                                  'daily',
                                  'interval',
                                  'weekly',
                                  'cyclic',
                                  'as_needed',
                                ] as TreatmentCadence[]
                              ).map((cadOpt) => {
                                const active = regimenEditCadence === cadOpt;
                                return (
                                  <button
                                    key={cadOpt}
                                    type="button"
                                    onClick={() => {
                                      setRegimenEditCadence(cadOpt);
                                      if (regimenEditError) setRegimenEditError(null);
                                    }}
                                    aria-pressed={active}
                                    className="min-h-[44px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors"
                                    style={
                                      active
                                        ? {
                                            backgroundColor: 'var(--accent-soft-bg)',
                                            borderColor: 'var(--accent-primary)',
                                            color: 'var(--accent-text)',
                                          }
                                        : {
                                            backgroundColor: 'var(--bg-canvas)',
                                            borderColor: 'var(--border-hairline)',
                                            color: 'var(--text-secondary)',
                                          }
                                    }
                                  >
                                    {TREATMENT_CADENCE_LABELS[cadOpt]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {regimenEditCadence === 'hourly' && (
                            <div>
                              <label
                                htmlFor={`edit-regimen-hours-${item.id}`}
                                className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                              >
                                Repeat Every X Hours
                              </label>
                              <input
                                id={`edit-regimen-hours-${item.id}`}
                                type="number"
                                min={1}
                                max={72}
                                value={regimenEditIntervalHours}
                                onChange={(e) => {
                                  setRegimenEditIntervalHours(e.target.value);
                                  if (regimenEditError) setRegimenEditError(null);
                                }}
                                placeholder="e.g., 4, 6, 8, or 12"
                                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums"
                              />
                            </div>
                          )}

                          {regimenEditCadence === 'interval' && (
                            <div>
                              <label
                                htmlFor={`edit-regimen-days-${item.id}`}
                                className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                              >
                                Repeat Every X Days
                              </label>
                              <input
                                id={`edit-regimen-days-${item.id}`}
                                type="number"
                                min={1}
                                max={365}
                                value={regimenEditIntervalDays}
                                onChange={(e) => {
                                  setRegimenEditIntervalDays(e.target.value);
                                  if (regimenEditError) setRegimenEditError(null);
                                }}
                                placeholder="e.g., 14 or 28"
                                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums"
                              />
                            </div>
                          )}

                          {regimenEditCadence === 'cyclic' && (
                            <div>
                              <label
                                htmlFor={`edit-regimen-cycle-${item.id}`}
                                className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                              >
                                Cycle Days Window (e.g., 14-28)
                              </label>
                              <input
                                id={`edit-regimen-cycle-${item.id}`}
                                type="text"
                                value={regimenEditCycleDays}
                                onChange={(e) => setRegimenEditCycleDays(e.target.value)}
                                placeholder="e.g., 14-28"
                                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums"
                              />
                            </div>
                          )}

                          {regimenEditError && (
                            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                              {regimenEditError}
                            </p>
                          )}

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={cancelEditingRegimenItem}
                              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-secondary)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveRegimenItem(item.id)}
                              className="flex-1 min-h-[44px] px-3.5 rounded-xl text-white text-xs font-semibold"
                              style={{ backgroundColor: 'var(--accent-primary)' }}
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })
                )}
              </AnimatePresence>
            </div>

            {/* Compact collapsed control for global discreet lock-screen notification text */}
            {(visibility.reminders || reminders.length > 0 || inlineScheduleRegimenId !== null) && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setDiscreetLockExpanded((prev) => !prev)}
                  aria-expanded={discreetLockExpanded}
                  className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[var(--accent-text)]" />
                    <span className="text-xs font-semibold text-[var(--text-primary)] shrink-0">
                      Discreet Lock-Screen Text
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] truncate">
                      {discreetNotificationText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT}
                    </span>
                  </div>
                  {discreetLockExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>
                {discreetLockExpanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-[var(--border-hairline)] space-y-2 bg-[var(--bg-card)]">
                    <label
                      htmlFor="discreet-lock-text-input"
                      className="sr-only"
                    >
                      Discreet Lock-Screen Text
                    </label>
                    <input
                      id="discreet-lock-text-input"
                      type="text"
                      value={discreetNotificationText}
                      onChange={(e) => onChangeDiscreetText(e.target.value)}
                      placeholder={DEFAULT_DISCREET_NOTIFICATION_TEXT}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 min-w-0">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        Shown on lock screen — never exposes medication names or dosages
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleTestDiscreetAlert()}
                        className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
                      >
                        Test Alert
                      </button>
                    </div>
                    {notifStatus && (
                      <p className="text-xs text-[var(--accent-text)]">{notifStatus}</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        </section>
      )}

      {/* 3. Search Catalog & Add New Medication / Treatment Accordion */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setLogMedExpanded((prev) => !prev)}
          aria-expanded={logMedExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Add Medication or Treatment ({selectedDate})
              </h3>
              {!logMedExpanded && (
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {CATALOG.length} catalog items
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Prescriptions, vitamins, infusions, injections, patches &amp; custom entries
            </p>
          </div>
          {logMedExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {logMedExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
            {/* Autocomplete Search / Name */}
            <div className="relative">
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Medication, Vitamin, or Treatment Name
              </label>
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onFocus={() => setShowDropdown(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelectedName('');
                    setShowDropdown(true);
                  }}
                  placeholder="e.g., IV Saline, Zofran, Fludrocortisone, Vitamin D3..."
                  className="w-full min-h-[46px] pl-10 pr-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-2"
                  style={{ outlineColor: 'var(--accent-primary)' }}
                />
              </div>

              {/* Catalog Category Filter Chips */}
              <div
                className="flex items-center gap-1.5 overflow-x-auto pt-2 pb-1 no-scrollbar"
                role="group"
                aria-label="Filter catalog by category"
              >
                {CATALOG_CATEGORY_FILTERS.map((cat) => {
                  const active = catalogCategoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setCatalogCategoryFilter(cat);
                        setShowDropdown(true);
                      }}
                      aria-pressed={active}
                      className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-primary)',
                              borderColor: 'var(--accent-primary)',
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {showDropdown && (
                <div className="mt-1.5 max-h-64 overflow-y-auto rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-lg divide-y divide-[var(--border-hairline)]">
                  {filteredCatalog.map((item) => {
                    const badge = CATEGORY_BADGE_STYLES[item.category];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectCatalogItem(item)}
                        className="w-full min-h-[48px] px-3 py-2 text-left hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {item.genericName}
                            {item.brandNames.length > 0 && (
                              <span className="font-normal text-[var(--text-muted)]">
                                {' '}
                                · {item.brandNames.join(', ')}
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {item.typicalDosageMg}
                          </p>
                        </div>
                        <span
                          className="px-2 py-0.5 rounded-lg text-[10px] font-semibold shrink-0 whitespace-nowrap"
                          style={{
                            backgroundColor: badge.bg,
                            color: badge.text,
                            border: `1px solid ${badge.border}`,
                          }}
                        >
                          {item.category}
                        </span>
                      </button>
                    );
                  })}
                  {query.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedName(query.trim());
                        setShowDropdown(false);
                      }}
                      className="w-full min-h-[44px] px-3 py-2 text-left text-xs font-semibold text-[var(--accent-text)] bg-[var(--accent-soft-bg)]"
                    >
                      + Use Custom Name: &ldquo;{query.trim()}&rdquo;
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Dose, Unit, Quantity & Optional Dose Time */}
            <div className="space-y-3">
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-5">
                  <label
                    htmlFor="add-med-dose-amount"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    Dose
                  </label>
                  <input
                    id="add-med-dose-amount"
                    type="text"
                    value={dosageAmount}
                    onChange={(e) => setDosageAmount(e.target.value)}
                    placeholder="e.g., 100"
                    className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm tabular-nums"
                  />
                </div>
                <div className="col-span-4">
                  <label
                    htmlFor="add-med-dose-unit"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    Unit
                  </label>
                  <select
                    id="add-med-dose-unit"
                    aria-label="Dose unit"
                    value={dosageUnit}
                    onChange={(e) => {
                      const nextUnit = e.target.value as DosageUnit;
                      setDosageUnit(nextUnit);
                      if (
                        nextUnit === 'gummy' &&
                        (treatmentRoute === 'oral_pill' || treatmentRoute === 'oral')
                      ) {
                        setTreatmentRoute('gummy');
                      }
                    }}
                    className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {DOSAGE_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-3">
                  <label
                    htmlFor="add-med-dose-qty"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    Qty
                  </label>
                  <input
                    id="add-med-dose-qty"
                    type="number"
                    min="0.25"
                    step="any"
                    inputMode="decimal"
                    value={dosageQuantity}
                    onChange={(e) => setDosageQuantity(e.target.value)}
                    placeholder="—"
                    className="w-full min-w-0 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm font-semibold text-center tabular-nums text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="add-med-dose-time"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Dose Time (optional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="add-med-dose-time"
                    type="time"
                    aria-label="Dose time (optional)"
                    value={dosageTime}
                    onChange={(e) => setDosageTime(e.target.value)}
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm tabular-nums text-[var(--text-primary)]"
                  />
                  {dosageTime && (
                    <button
                      type="button"
                      onClick={() => setDosageTime('')}
                      className="min-h-[44px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {(() => {
                const preview = computeEffectiveDoseTotal({
                  dosageAmount,
                  dosageUnit,
                  quantity: currentDoseQuantity,
                });
                if (!preview.unitDoseText && preview.quantity === undefined) return null;
                return (
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    Total per log:{' '}
                    <span className="font-semibold text-[var(--accent-text)]">
                      {preview.totalDoseText ??
                        (preview.unitDoseText ||
                          (preview.quantity !== undefined
                            ? `Qty ${formatQuantityNumber(preview.quantity)}`
                            : ''))}
                    </span>
                    {preview.quantity !== undefined && preview.unitDoseText
                      ? ` (Qty ${formatQuantityNumber(preview.quantity)} × ${preview.unitDoseText})`
                      : ''}
                  </p>
                );
              })()}
            </div>

            {/* Category Pill Selector */}
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Category
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['prescription', 'supplement', 'infusion', 'as_needed'] as TreatmentCategory[]).map(
                  (cat) => {
                    const active = treatmentCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleSelectCategory(cat)}
                        aria-pressed={active}
                        className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors leading-snug"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--accent-primary)',
                                borderColor: 'var(--accent-primary)',
                                color: '#FFFFFF',
                              }
                            : {
                                backgroundColor: 'var(--bg-subtle)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-secondary)',
                              }
                        }
                      >
                        {TREATMENT_CATEGORY_LABELS[cat]}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Expandable Schedule & Form Details (Optional) */}
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
              <button
                type="button"
                onClick={() => setScheduleDetailsExpanded((prev) => !prev)}
                aria-expanded={scheduleDetailsExpanded}
                className="w-full min-h-[44px] px-3 py-2.5 flex items-center justify-between gap-2 text-left"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Schedule &amp; Form details (optional)
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {TREATMENT_ROUTE_LABELS[treatmentRoute]} ·{' '}
                    {formatCadenceSummary(
                      treatmentCadence,
                      parsedIntervalDays,
                      cycleDaysInput,
                      parsedIntervalHours
                    )}
                  </p>
                </div>
                {scheduleDetailsExpanded ? (
                  <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                )}
              </button>

              {scheduleDetailsExpanded && (
                <div className="px-3 pb-3 pt-2.5 border-t border-[var(--border-hairline)] space-y-3">
                  <div>
                    <p className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                      Route / Form
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          'oral_pill',
                          'oral_liquid',
                          'gummy',
                          'inhaler',
                          'injection',
                          'infusion',
                          'patch',
                          'topical',
                          'suppository',
                          'other',
                        ] as TreatmentRoute[]
                      ).map((routeOpt) => {
                        const active = treatmentRoute === routeOpt;
                        return (
                          <button
                            key={routeOpt}
                            type="button"
                            onClick={() => setTreatmentRoute(routeOpt)}
                            aria-pressed={active}
                            className="min-h-[44px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors"
                            style={
                              active
                                ? {
                                    backgroundColor: 'var(--accent-soft-bg)',
                                    borderColor: 'var(--accent-primary)',
                                    color: 'var(--accent-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-card)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-secondary)',
                                  }
                            }
                          >
                            {TREATMENT_ROUTE_LABELS[routeOpt]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                      Schedule Cadence
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          'hourly',
                          'daily',
                          'interval',
                          'weekly',
                          'cyclic',
                          'as_needed',
                        ] as TreatmentCadence[]
                      ).map((cadOpt) => {
                        const active = treatmentCadence === cadOpt;
                        return (
                          <button
                            key={cadOpt}
                            type="button"
                            onClick={() => setTreatmentCadence(cadOpt)}
                            aria-pressed={active}
                            className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors"
                            style={
                              active
                                ? {
                                    backgroundColor: 'var(--accent-soft-bg)',
                                    borderColor: 'var(--accent-primary)',
                                    color: 'var(--accent-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-card)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-secondary)',
                                  }
                            }
                          >
                            {TREATMENT_CADENCE_LABELS[cadOpt]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {treatmentCadence === 'hourly' && (
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        Repeat Every X Hours
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={72}
                        value={intervalHoursInput}
                        onChange={(e) => setIntervalHoursInput(e.target.value)}
                        placeholder="e.g., 4, 6, 8, or 12"
                        className="w-full min-h-[40px] px-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs tabular-nums"
                      />
                    </div>
                  )}

                  {treatmentCadence === 'interval' && (
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        Repeat Every X Days
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={intervalDaysInput}
                        onChange={(e) => setIntervalDaysInput(e.target.value)}
                        placeholder="e.g., 14 or 28"
                        className="w-full min-h-[40px] px-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs tabular-nums"
                      />
                    </div>
                  )}

                  {treatmentCadence === 'cyclic' && (
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                        Cycle Days Window (e.g., 14-28)
                      </label>
                      <input
                        type="text"
                        value={cycleDaysInput}
                        onChange={(e) => setCycleDaysInput(e.target.value)}
                        placeholder="e.g., 14-28"
                        className="w-full min-h-[40px] px-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs tabular-nums"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Symptom Relief Selector (2x2 Grid) */}
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Symptom Relief
              </p>
              <div className="grid grid-cols-2 gap-2">
                {RELIEF_OPTIONS.map((opt) => {
                  const active = relief === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRelief(opt.value)}
                      aria-pressed={active}
                      className="min-h-[44px] px-2.5 rounded-xl text-xs font-medium border transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-primary)',
                              borderColor: 'var(--accent-primary)',
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleAddMedication}
                disabled={!query.trim() && !selectedName.trim()}
                className="w-full min-h-[46px] px-4 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Plus className="w-4 h-4 shrink-0" />
                Add to {selectedDate}
              </button>

              {visibility.savedRegimen && (
              <button
                type="button"
                onClick={() =>
                  handleTogglePinRegimen(
                    selectedName || query,
                    currentComposedDosage,
                    treatmentCategory === 'as_needed' || treatmentCadence === 'as_needed'
                      ? 'prn'
                      : 'daily',
                    {
                      category: treatmentCategory,
                      route: treatmentRoute,
                      dosageAmount: dosageAmount.trim(),
                      dosageUnit,
                      quantity: currentDoseQuantity,
                      cadence: treatmentCadence,
                      intervalHours:
                        treatmentCadence === 'hourly' ? parsedIntervalHours : undefined,
                      intervalDays:
                        treatmentCadence === 'interval' ? parsedIntervalDays : undefined,
                      cycleDays:
                        treatmentCadence === 'cyclic'
                          ? cycleDaysInput.trim() || undefined
                          : undefined,
                      clearDraftOnPin: true,
                    }
                  )
                }
                disabled={!query.trim() && !selectedName.trim()}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)] text-xs font-semibold text-[var(--accent-text)] flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                {isPinnedInRegimen(selectedName || query, currentComposedDosage) ? (
                  <>
                    <BookmarkCheck className="w-4 h-4 shrink-0" />
                    Pinned to Saved Regimen
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4 shrink-0" />
                    Pin to Regimen
                  </>
                )}
              </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Bulk Log Doses Modal */}
      {showBulkLogModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-meds-title"
          onClick={() => setShowBulkLogModal(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88dvh] rounded-3xl card-surface shadow-xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  <CalendarRange className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="bulk-meds-title"
                    className="text-base font-semibold text-[var(--text-primary)] truncate"
                  >
                    Bulk Log Doses
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Add doses across multiple days without overwriting existing entries
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkLogModal(false)}
                aria-label="Close bulk medication logging"
                className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* 1. Select Treatments */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    1. Select Medications / Treatments
                  </p>
                  {allExistingCandidates.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setBulkSelectedKeys(allExistingCandidates.map((c) => c.key));
                          setBulkError(null);
                        }}
                        className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        Select All
                      </button>
                      {bulkSelectedKeys.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setBulkSelectedKeys([])}
                          className="text-[11px] font-medium text-[var(--text-muted)] hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {allExistingCandidates.length > 0 ? (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                    {allExistingCandidates.map((cand) => {
                      const checked = bulkSelectedKeys.includes(cand.key);
                      const badge = getCandidateBadgeLabel(cand);
                      const rawBulkQty = bulkQuantities[cand.key] ?? '';
                      const bulkQty = parseOptionalQuantityInput(rawBulkQty);
                      const bulkDosePreview = formatDoseSummaryWithQuantity({
                        dosageAmount: cand.dosageAmount,
                        dosageUnit: cand.dosageUnit,
                        dosageMg: cand.dosageMg,
                        quantity: bulkQty,
                      });
                      return (
                        <div
                          key={cand.key}
                          className="w-full min-h-[46px] rounded-xl border flex items-stretch overflow-hidden transition-colors"
                          style={
                            checked
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  borderColor: 'var(--accent-primary)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-canvas)',
                                  borderColor: 'var(--border-hairline)',
                                }
                          }
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            onClick={() => toggleBulkCandidateKey(cand.key)}
                            className="flex-1 min-w-0 min-h-[46px] px-3 py-2 flex items-center gap-3 text-left"
                          >
                            <span
                              className="w-5 h-5 rounded-md flex items-center justify-center border shrink-0"
                              style={
                                checked
                                  ? {
                                      backgroundColor: 'var(--accent-primary)',
                                      borderColor: 'var(--accent-primary)',
                                      color: '#FFFFFF',
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-subtle)',
                                      borderColor: 'var(--border-hairline)',
                                    }
                              }
                            >
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                  {cand.name}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                                  {badge}
                                </span>
                                {cand.isFromRegimen && (
                                  <span
                                    className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold"
                                    style={{
                                      backgroundColor: 'var(--bg-card)',
                                      color: 'var(--accent-text)',
                                    }}
                                  >
                                    Regimen
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] tabular-nums truncate">
                                {bulkDosePreview || 'Standard'}
                              </p>
                            </div>
                          </button>
                          <div className="flex items-center gap-1.5 px-2.5 border-l border-[var(--border-hairline)] bg-[var(--bg-card)] shrink-0">
                            <label
                              htmlFor={`bulk-qty-${cand.key}`}
                              className="text-[10px] font-semibold text-[var(--text-muted)]"
                            >
                              Qty
                            </label>
                            <input
                              id={`bulk-qty-${cand.key}`}
                              type="number"
                              min="0.25"
                              step="any"
                              inputMode="decimal"
                              placeholder="—"
                              aria-label={`Bulk quantity for ${cand.name}`}
                              value={rawBulkQty}
                              onChange={(e) => {
                                setBulkQuantities((prev) => ({
                                  ...prev,
                                  [cand.key]: e.target.value,
                                }));
                                if (!checked) {
                                  setBulkSelectedKeys((prev) =>
                                    prev.includes(cand.key) ? prev : [...prev, cand.key]
                                  );
                                }
                              }}
                              className="w-12 min-h-[36px] px-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-semibold text-center tabular-nums text-[var(--text-primary)]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] rounded-xl p-3 bg-[var(--bg-subtle)]">
                    No saved regimen or recent treatments yet—enter a treatment name below to bulk
                    log across dates.
                  </p>
                )}

                {/* Optional Additional / Custom Treatment */}
                <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2">
                  <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {allExistingCandidates.length > 0
                      ? 'Or include another treatment'
                      : 'Enter treatment to bulk log'}
                  </p>
                  <input
                    type="text"
                    value={bulkCustomName}
                    onChange={(e) => {
                      setBulkCustomName(e.target.value);
                      setBulkError(null);
                    }}
                    placeholder="Treatment name (e.g., Gabapentin, Ibuprofen, Magnesium)"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      aria-label="Custom bulk dose amount"
                      value={bulkCustomAmount}
                      onChange={(e) => setBulkCustomAmount(e.target.value)}
                      placeholder="Dose (e.g., 100)"
                      className="min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs tabular-nums"
                    />
                    <select
                      aria-label="Custom bulk dose unit"
                      value={bulkCustomUnit}
                      onChange={(e) => setBulkCustomUnit(e.target.value as DosageUnit)}
                      className="min-h-[44px] px-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)]"
                    >
                      {DOSAGE_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)]">
                      <label
                        htmlFor="bulk-custom-qty"
                        className="text-[11px] font-semibold text-[var(--text-muted)] shrink-0"
                      >
                        Qty
                      </label>
                      <input
                        id="bulk-custom-qty"
                        type="number"
                        min="0.25"
                        step="any"
                        inputMode="decimal"
                        placeholder="—"
                        aria-label="Custom bulk treatment quantity"
                        value={bulkCustomQuantity}
                        onChange={(e) => setBulkCustomQuantity(e.target.value)}
                        className="w-full min-w-0 bg-transparent text-xs font-semibold text-center tabular-nums text-[var(--text-primary)] focus:outline-none"
                      />
                    </div>
                    <select
                      aria-label="Custom bulk treatment category"
                      value={bulkCustomCategory}
                      onChange={(e) =>
                        setBulkCustomCategory(e.target.value as TreatmentCategory)
                      }
                      className="min-h-[44px] px-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)]"
                    >
                      <option value="prescription">Scheduled</option>
                      <option value="supplement">Supplement</option>
                      <option value="infusion">Infusion / Inj</option>
                      <option value="as_needed">As Needed</option>
                    </select>
                  </div>
                  {(bulkCustomAmount.trim() || bulkCustomQuantity.trim()) && (
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      Per log:{' '}
                      {formatDoseSummaryWithQuantity({
                        dosageAmount: bulkCustomAmount,
                        dosageUnit: bulkCustomUnit,
                        quantity: parseOptionalQuantityInput(bulkCustomQuantity),
                      })}
                    </p>
                  )}
                </div>
              </div>

              {/* 2. Choose Dates */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  2. Choose Dates
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'range' as const, label: 'Date Range' },
                    { id: 'multiple' as const, label: 'Multiple Dates' },
                  ].map((modeOpt) => {
                    const active = bulkDateMode === modeOpt.id;
                    return (
                      <button
                        key={modeOpt.id}
                        type="button"
                        onClick={() => {
                          setBulkDateMode(modeOpt.id);
                          setBulkError(null);
                        }}
                        aria-pressed={active}
                        className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--accent-primary)',
                                borderColor: 'var(--accent-primary)',
                                color: '#FFFFFF',
                              }
                            : {
                                backgroundColor: 'var(--bg-canvas)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-secondary)',
                              }
                        }
                      >
                        {modeOpt.label}
                      </button>
                    );
                  })}
                </div>

                {bulkDateMode === 'range' ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {[3, 5, 7, 14].map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => {
                            const end = selectedDate <= todayISO ? selectedDate : todayISO;
                            setBulkEndDate(end);
                            setBulkStartDate(addDaysISO(end, -(days - 1)));
                            setBulkError(null);
                          }}
                          className="min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)] tabular-nums"
                        >
                          {days} Days Ending {selectedDate === todayISO ? 'Today' : selectedDate}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="bulk-meds-start-date"
                          className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                        >
                          Start Date
                        </label>
                        <input
                          id="bulk-meds-start-date"
                          type="date"
                          value={bulkStartDate}
                          max={todayISO}
                          onChange={(e) => {
                            setBulkStartDate(e.target.value);
                            setBulkError(null);
                          }}
                          className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="bulk-meds-end-date"
                          className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                        >
                          End Date
                        </label>
                        <input
                          id="bulk-meds-end-date"
                          type="date"
                          value={bulkEndDate}
                          max={todayISO}
                          onChange={(e) => {
                            setBulkEndDate(e.target.value);
                            setBulkError(null);
                          }}
                          className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        aria-label="Pick date to add"
                        value={bulkDateInput}
                        max={todayISO}
                        onChange={(e) => {
                          setBulkDateInput(e.target.value);
                          setBulkError(null);
                        }}
                        className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddPickedBulkDate(bulkDateInput)}
                        className="min-h-[44px] px-3.5 rounded-xl text-white text-xs font-semibold shrink-0"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                      >
                        Add Date
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddPickedBulkDate(addDaysISO(todayISO, -2))}
                        className="min-h-[36px] px-2.5 rounded-lg border text-[11px] font-medium bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                      >
                        + 2 Days Ago
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddPickedBulkDate(addDaysISO(todayISO, -1))}
                        className="min-h-[36px] px-2.5 rounded-lg border text-[11px] font-medium bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                      >
                        + Yesterday
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddPickedBulkDate(todayISO)}
                        className="min-h-[36px] px-2.5 rounded-lg border text-[11px] font-medium bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                      >
                        + Today
                      </button>
                    </div>

                    {resolvedBulkDates.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {resolvedBulkDates.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() =>
                              setBulkPickedDates((prev) => prev.filter((item) => item !== d))
                            }
                            aria-label={`Remove date ${d}`}
                            className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold tabular-nums flex items-center gap-1.5"
                            style={{
                              backgroundColor: 'var(--accent-soft-bg)',
                              border: '1px solid var(--accent-border)',
                              color: 'var(--accent-text)',
                            }}
                          >
                            <span>{d}</span>
                            <X className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Dose Time, Relief & Non-Overwrite Safety */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  3. Time &amp; Options
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="bulk-dose-time"
                      className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                    >
                      Dose Time (optional)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="bulk-dose-time"
                        type="time"
                        value={bulkDoseTime}
                        onChange={(e) => setBulkDoseTime(e.target.value)}
                        className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs tabular-nums"
                      />
                      {bulkDoseTime && (
                        <button
                          type="button"
                          onClick={() => setBulkDoseTime('')}
                          aria-label="Clear bulk dose time"
                          className="min-h-[44px] px-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-muted)]"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="bulk-dose-relief"
                      className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                    >
                      Symptom Relief
                    </label>
                    <select
                      id="bulk-dose-relief"
                      value={bulkRelief}
                      onChange={(e) => setBulkRelief(e.target.value as SymptomReliefOption)}
                      className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)]"
                    >
                      {RELIEF_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  role="checkbox"
                  aria-checked={bulkSkipDuplicates}
                  onClick={() => setBulkSkipDuplicates((prev) => !prev)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-start gap-3 text-left"
                >
                  <span
                    className="w-5 h-5 mt-0.5 rounded-md flex items-center justify-center border shrink-0"
                    style={
                      bulkSkipDuplicates
                        ? {
                            backgroundColor: 'var(--accent-primary)',
                            borderColor: 'var(--accent-primary)',
                            color: '#FFFFFF',
                          }
                        : {
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-hairline)',
                          }
                    }
                  >
                    {bulkSkipDuplicates && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[var(--text-primary)]">
                      Skip if same treatment is already logged on a date
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Existing doses and daily records on target dates are never overwritten
                    </p>
                  </div>
                </button>
              </div>

              {(bulkError || (bulkDateMode === 'range' && bulkRangeValidation.error)) && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {bulkError || bulkRangeValidation.error}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowBulkLogModal(false)}
                className="min-h-[44px] px-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingBulk}
                onClick={() => void handleSaveBulkDoses()}
                className="flex-1 min-h-[44px] px-4 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <CalendarRange className="w-4 h-4 shrink-0" />
                {isSavingBulk
                  ? 'Saving...'
                  : `Log Across ${resolvedBulkDates.length} ${
                      resolvedBulkDates.length === 1 ? 'Day' : 'Days'
                    }`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


