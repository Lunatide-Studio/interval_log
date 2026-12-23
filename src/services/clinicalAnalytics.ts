import {
  AnnotatedDay,
  BleedingContext,
  BleedingLog,
  ClinicalInsightsReport,
  CycleComparisonMetric,
  CycleComparisonSummary,
  CyclePhase,
  CycleSummary,
  DailyLog,
  DosageUnit,
  HormonalCycleClue,
  LoggedMedication,
  MedicationEfficacyRow,
  MedicationReminder,
  NextReminderSummary,
  PainQualityType,
  PelvicPainZone,
  ReminderCountdownStatus,
  ReminderRepeatRule,
  ReminderScheduleMode,
  SavedRegimenItem,
  SystemicFlareType,
  SystemicPainZone,
  SystemicPhaseStat,
  TimestampedDoseRecord,
  TreatmentCadence,
  TreatmentCategory,
  TreatmentRoute,
  UnscheduledBleedDay,
  WeightPhaseStat,
  WeightSummary,
  WeightTrendPoint,
} from '../types/health';

export const BLEED_ML_WEIGHTS = {
  liners: 2,
  padsRegular: 5,
  padsSuper: 10,
  padsOvernight: 15,
  tamponsLight: 3,
  tamponsRegular: 5,
  tamponsSuper: 10,
  tamponsSuperPlus: 12,
  reusablePadLight: 3,
  reusablePadRegular: 10,
  reusablePadHeavy: 18,
  periodUnderwearLight: 10,
  periodUnderwearHeavy: 20,
} as const;

export const PELVIC_ZONE_LABELS: Record<PelvicPainZone, string> = {
  llq: 'Left Lower Quadrant',
  rlq: 'Right Lower Quadrant',
  suprapubic: 'Suprapubic / Center',
  lower_back: 'Lower Back',
  thighs: 'Radiating to Thighs',
};

export const SYSTEMIC_FLARE_LABELS: Record<SystemicFlareType, string> = {
  migraine: 'Migraine / Headache',
  fibromyalgia: 'Widespread Muscle / Fibromyalgia',
  joint_arthritis: 'Joint / Arthritis Pain',
  upper_back_neck: 'Upper Back / Neck',
  sciatica_nerve: 'Sciatica / Nerve Pain',
  severe_fatigue: 'Severe Fatigue / Brain Fog',
};

export const POST_BLEED_SYMPTOM_LABELS = {
  postBleedExhaustion: 'Post-Bleed Exhaustion / Weakness',
  dizzinessLightheadedness: 'Dizziness / Lightheadedness',
  estrogenSurgeHeadache: 'Estrogen-Surge Headache / Migraine',
} as const;

export const HORMONAL_CLUE_LABELS: Record<HormonalCycleClue, string> = {
  hyperandrogenism: 'Hormonal Acne / Excess Hair / Hair Thinning',
  metabolic_fatigue: 'Severe Fatigue / Post-Meal Energy Crashes',
  pelvic_heaviness: 'Pelvic Heaviness / Severe Bloating',
  vasomotor_hot_flashes: 'Hot Flashes / Night Sweats',
  ovulation_pain: 'Mid-Cycle Ovulation Pain (Mittelschmerz)',
};

export const SYSTEMIC_BODY_ZONE_LABELS: Record<SystemicPainZone, string> = {
  head_jaw: 'Head / Jaw',
  neck: 'Neck',
  upper_back: 'Upper Back',
  chest: 'Chest',
  left_shoulder_arm: 'Left Shoulder / Arm',
  right_shoulder_arm: 'Right Shoulder / Arm',
  left_hip_glute: 'Left Hip / Glute',
  right_hip_glute: 'Right Hip / Glute',
  left_leg_knee: 'Left Leg / Knee',
  right_leg_knee: 'Right Leg / Knee',
};

export const PAIN_QUALITY_LABELS: Record<PainQualityType, string> = {
  dull_aching: 'Dull / Aching',
  gnawing_deep: 'Gnawing / Deep',
  sharp_stabbing: 'Sharp / Stabbing',
  throbbing_pounding: 'Throbbing / Pulsing',
  burning: 'Burning',
  cold_freezing: 'Cold / Freezing',
  shooting_electric: 'Shooting / Electric',
  tingling_numbness: 'Tingling / Numbness',
  tight_spasming: 'Cramping / Squeezing',
};

export const TREATMENT_CATEGORY_LABELS: Record<TreatmentCategory, string> = {
  prescription: 'Prescription',
  supplement: 'Supplement / Vitamin',
  infusion: 'Infusion / Injection',
  as_needed: 'As Needed',
};

export const TREATMENT_ROUTE_LABELS: Record<TreatmentRoute, string> = {
  oral_pill: 'Oral (Pill)',
  oral_liquid: 'Oral (Liquid)',
  gummy: 'Gummy',
  oral: 'Oral (Pill / Liquid)',
  inhaler: 'Inhaler / Nebulizer',
  injection: 'Injection',
  infusion: 'Infusion (IV)',
  patch: 'Patch',
  topical: 'Topical',
  suppository: 'Suppository',
  other: 'Other',
};

export const TREATMENT_ROUTE_SHORT_LABELS: Record<TreatmentRoute, string> = {
  oral_pill: 'Pill',
  oral_liquid: 'Liquid',
  gummy: 'Gummy',
  oral: 'Oral',
  inhaler: 'Inhaler / Neb',
  injection: 'Injection',
  infusion: 'Infusion',
  patch: 'Patch',
  topical: 'Topical',
  suppository: 'Suppository',
  other: 'Other',
};

export const TREATMENT_CADENCE_LABELS: Record<TreatmentCadence, string> = {
  hourly: 'Every X Hours',
  daily: 'Daily',
  interval: 'Every X Days',
  weekly: 'Weekly',
  cyclic: 'Cycle Days',
  as_needed: 'As Needed',
};

export const DOSAGE_UNITS: DosageUnit[] = [
  'mg',
  'mcg',
  'g',
  'mL',
  'IU',
  'units',
  'patch',
  'gummy',
  'drops',
  'other',
];

export function formatLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(iso: string, delta: number): string {
  const dt = parseISODateLocal(iso);
  dt.setDate(dt.getDate() + delta);
  return formatLocalDateISO(dt);
}

export function diffDaysISO(startISO: string, endISO: string): number {
  const a = parseISODateLocal(startISO);
  const b = parseISODateLocal(endISO);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function createEmptyDailyLog(date: string): DailyLog {
  return {
    date,
    bleeding: {
      bleedingContext: 'period',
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
      pelvicPainPins: [],
      severity: 0,
      functionalImpact: 0,
      painfulBowelMovement: false,
      painfulUrination: false,
      dyspareunia: false,
      systemicFlares: [],
      systemicSeverity: 0,
      systemicPainZones: [],
      systemicPainPins: [],
      painQualities: [],
      postBleedExhaustion: false,
      dizzinessLightheadedness: false,
      estrogenSurgeHeadache: false,
    },
    mood: {
      depression: 1,
      anxiety: 1,
      moodSwings: 1,
      irritability: 1,
      interferedWithDailyLife: false,
    },
    medications: [],
    hormonalClues: [],
    journalNotes: '',
    clinicianSafetyFlag: false,
    clinicianSafetyTags: [],
    clinicianSafetyNote: '',
    updatedAt: new Date().toISOString(),
  };
}

export function calculateDailyBleedMl(b: BleedingLog): number {
  return (
    (b.liners ?? 0) * BLEED_ML_WEIGHTS.liners +
    b.padsRegular * BLEED_ML_WEIGHTS.padsRegular +
    b.padsSuper * BLEED_ML_WEIGHTS.padsSuper +
    b.padsOvernight * BLEED_ML_WEIGHTS.padsOvernight +
    b.tamponsLight * BLEED_ML_WEIGHTS.tamponsLight +
    b.tamponsRegular * BLEED_ML_WEIGHTS.tamponsRegular +
    b.tamponsSuper * BLEED_ML_WEIGHTS.tamponsSuper +
    b.tamponsSuperPlus * BLEED_ML_WEIGHTS.tamponsSuperPlus +
    (b.reusablePadLight ?? 0) * BLEED_ML_WEIGHTS.reusablePadLight +
    (b.reusablePadRegular ?? 0) * BLEED_ML_WEIGHTS.reusablePadRegular +
    (b.reusablePadHeavy ?? 0) * BLEED_ML_WEIGHTS.reusablePadHeavy +
    (b.periodUnderwearLight ?? 0) * BLEED_ML_WEIGHTS.periodUnderwearLight +
    (b.periodUnderwearHeavy ?? 0) * BLEED_ML_WEIGHTS.periodUnderwearHeavy +
    Math.max(0, b.cupDiscMl)
  );
}

export type FlowHeavinessLevel = 0 | 1 | 2 | 3 | 4 | 5;

export const FLOW_HEAVINESS_SCALE: {
  level: FlowHeavinessLevel;
  label: string;
  description: string;
  approxMl: number;
}[] = [
  { level: 0, label: 'None', description: 'No flow logged', approxMl: 0 },
  { level: 1, label: 'Spotting', description: 'Very light / trace (~2 mL)', approxMl: 2 },
  { level: 2, label: 'Light', description: 'Light flow (~5 mL)', approxMl: 5 },
  { level: 3, label: 'Medium', description: 'Moderate flow (~10 mL)', approxMl: 10 },
  { level: 4, label: 'Heavy', description: 'Heavy flow (~20 mL)', approxMl: 20 },
  { level: 5, label: 'Very Heavy', description: 'Very heavy flow (~35 mL)', approxMl: 35 },
];

export function resolveFlowHeavinessLevel(b: BleedingLog): FlowHeavinessLevel {
  if (typeof b.flowLevel === 'number' && Number.isFinite(b.flowLevel)) {
    const clamped = Math.max(0, Math.min(5, Math.round(b.flowLevel)));
    return clamped as FlowHeavinessLevel;
  }
  const ml = calculateDailyBleedMl(b);
  if (ml <= 0) return 0;
  if (ml <= 3) return 1;
  if (ml <= 7) return 2;
  if (ml <= 15) return 3;
  if (ml <= 28) return 4;
  return 5;
}

/**
 * Maps a 0–5 flow-heaviness rating onto BleedingLog without modifying any other
 * DailyLog modules (pain, mood, medications, journal, or safety notes).
 */
export function applyFlowHeavinessLevel(
  b: BleedingLog,
  level: FlowHeavinessLevel
): BleedingLog {
  const baseCleared: BleedingLog = {
    ...b,
    flowLevel: level,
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
  };

  if (level === 0) return baseCleared;
  if (level === 1) return { ...baseCleared, liners: 1 }; // 2 mL
  if (level === 2) return { ...baseCleared, padsRegular: 1 }; // 5 mL
  if (level === 3) return { ...baseCleared, padsSuper: 1 }; // 10 mL
  if (level === 4) return { ...baseCleared, padsSuper: 2 }; // 20 mL
  return { ...baseCleared, padsOvernight: 2, padsRegular: 1 }; // 35 mL
}

export const KG_TO_LBS = 2.2046226218;

export function kgToLbs(kg: number): number {
  if (!Number.isFinite(kg) || kg <= 0) return 0;
  return Number((kg * KG_TO_LBS).toFixed(1));
}

export function lbsToKg(lbs: number): number {
  if (!Number.isFinite(lbs) || lbs <= 0) return 0;
  return Number((lbs / KG_TO_LBS).toFixed(2));
}

export function calculateDrspMean(log: DailyLog): number {
  const { depression, anxiety, moodSwings, irritability } = log.mood;
  return Number(((depression + anxiety + moodSwings + irritability) / 4).toFixed(2));
}

/**
 * Normalizes systemic & post-bleed physical symptoms onto the same 1.0–6.0 clinical
 * severity scale as DRSP so post-bleed mood and physical spikes can be evaluated uniformly.
 */
export function calculatePostBleedPhysicalScore(log: DailyLog): number {
  const p = log.pain;
  const toggleCount =
    (p.postBleedExhaustion ? 1 : 0) +
    (p.dizzinessLightheadedness ? 1 : 0) +
    (p.estrogenSurgeHeadache ? 1 : 0);
  const systemicRaw = Math.max(0, Math.min(10, p.systemicSeverity ?? 0));
  const raw10 = Math.min(10, Math.max(systemicRaw, toggleCount * 3));
  return Number((1 + (raw10 / 10) * 5).toFixed(2));
}

export function resolveBleedingContext(b: BleedingLog): BleedingContext {
  if (b.bleedingContext === 'intermenstrual' || b.bleedingContext === 'period') {
    return b.bleedingContext;
  }
  return b.intermenstrual ? 'intermenstrual' : 'period';
}

export function formatCycleDayRanges(cycleDays: number[]): string {
  if (cycleDays.length === 0) return '';
  const sorted = Array.from(new Set(cycleDays)).sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  return ranges.join(', ');
}

export function parseDosageAmountAndUnit(rawDosage: string): {
  dosageAmount: string;
  dosageUnit: DosageUnit;
} {
  const trimmed = (rawDosage || '').trim();
  if (!trimmed) return { dosageAmount: '', dosageUnit: 'mg' };
  const match = /^([0-9]+(?:[.,/][0-9]+)?(?:\s*-\s*[0-9]+(?:[.,][0-9]+)?)?)\s*(mg|mcg|gumm(?:y|ies)|g|ml|iu|units?|patch(?:es)?|drops?)?/i.exec(
    trimmed
  );
  if (!match) {
    return { dosageAmount: trimmed, dosageUnit: 'other' };
  }
  const amount = match[1].trim();
  const unitRaw = (match[2] || '').toLowerCase();
  if (unitRaw === 'mg') return { dosageAmount: amount, dosageUnit: 'mg' };
  if (unitRaw === 'mcg') return { dosageAmount: amount, dosageUnit: 'mcg' };
  if (unitRaw === 'g') return { dosageAmount: amount, dosageUnit: 'g' };
  if (unitRaw === 'ml') return { dosageAmount: amount, dosageUnit: 'mL' };
  if (unitRaw === 'iu') return { dosageAmount: amount, dosageUnit: 'IU' };
  if (unitRaw.startsWith('unit')) return { dosageAmount: amount, dosageUnit: 'units' };
  if (unitRaw.startsWith('patch')) return { dosageAmount: amount, dosageUnit: 'patch' };
  if (unitRaw.startsWith('gumm')) return { dosageAmount: amount, dosageUnit: 'gummy' };
  if (unitRaw.startsWith('drop')) return { dosageAmount: amount, dosageUnit: 'drops' };
  return { dosageAmount: trimmed, dosageUnit: 'other' };
}

export function composeDosageString(
  amount?: string,
  unit?: DosageUnit,
  fallbackDosageMg?: string
): string {
  const cleanAmount = (amount ?? '').trim();
  if (cleanAmount) {
    if (!unit || unit === 'other') return cleanAmount;
    const lower = cleanAmount.toLowerCase();
    if (lower.endsWith(unit.toLowerCase())) return cleanAmount;
    return `${cleanAmount} ${unit}`;
  }
  return (fallbackDosageMg ?? '').trim();
}

export function normalizeMedicationQuantity(qty: unknown): number | undefined {
  if (typeof qty !== 'number' || !Number.isFinite(qty) || qty <= 0) return undefined;
  return Math.round(qty * 1000) / 1000;
}

export function parseOptionalQuantityInput(raw: string): number | undefined {
  const cleaned = raw.trim().replace(/,/g, '.');
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return Math.round(num * 1000) / 1000;
}

export function formatQuantityNumber(num: number): string {
  const rounded = Math.round(num * 1000) / 1000;
  return String(rounded);
}

export function formatDoseTotalDisplay(num: number): string {
  const rounded = Math.round(num * 1000) / 1000;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 3 });
}

export function computeEffectiveDoseTotal(item: {
  dosageAmount?: string;
  dosageUnit?: DosageUnit;
  dosageMg?: string;
  quantity?: number;
}): {
  unitDoseText: string;
  quantity: number | undefined;
  totalDoseText: string | null;
  numericTotal: number | null;
  unit: DosageUnit;
} {
  const unitDoseText = composeDosageString(item.dosageAmount, item.dosageUnit, item.dosageMg);
  const parsed = parseDosageAmountAndUnit(unitDoseText);
  const rawAmt = (item.dosageAmount ?? parsed.dosageAmount).trim().replace(/,/g, '.');
  const unit = item.dosageUnit ?? parsed.dosageUnit;
  const quantity = normalizeMedicationQuantity(item.quantity);

  if (quantity !== undefined && rawAmt && !/[-/]/.test(rawAmt) && unit !== 'other') {
    const perUnit = Number(rawAmt);
    if (Number.isFinite(perUnit) && perUnit > 0) {
      const numericTotal = Math.round(perUnit * quantity * 1000) / 1000;
      return {
        unitDoseText,
        quantity,
        totalDoseText: `${formatQuantityNumber(numericTotal)} ${unit}`,
        numericTotal,
        unit,
      };
    }
  }

  return {
    unitDoseText,
    quantity,
    totalDoseText: null,
    numericTotal: null,
    unit,
  };
}

export function formatDoseSummaryWithQuantity(item: {
  dosageAmount?: string;
  dosageUnit?: DosageUnit;
  dosageMg?: string;
  quantity?: number;
}): string {
  const { unitDoseText, quantity, totalDoseText } = computeEffectiveDoseTotal(item);
  if (quantity === undefined) {
    return unitDoseText;
  }
  const qtyLabel = `Qty ${formatQuantityNumber(quantity)}`;
  if (!unitDoseText) return qtyLabel;
  if (totalDoseText && quantity !== 1) {
    return `${qtyLabel} × ${unitDoseText} (${totalDoseText})`;
  }
  return `${qtyLabel} × ${unitDoseText}`;
}

export interface DailyMedicationTotalRow {
  key: string;
  name: string;
  doseCount: number;
  quantifiedDoseCount: number;
  totalQuantity: number | null;
  totalDoseLabel: string | null;
}

export function computeDailyMedicationTotals(
  meds: LoggedMedication[]
): DailyMedicationTotalRow[] {
  const grouped = new Map<
    string,
    {
      name: string;
      doseCount: number;
      quantifiedDoseCount: number;
      totalQuantity: number;
      totalsByUnit: Map<DosageUnit, number>;
    }
  >();

  for (const m of meds) {
    const cleanName = m.name.trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (!grouped.has(key)) {
      grouped.set(key, {
        name: cleanName,
        doseCount: 0,
        quantifiedDoseCount: 0,
        totalQuantity: 0,
        totalsByUnit: new Map(),
      });
    }
    const g = grouped.get(key)!;
    const calc = computeEffectiveDoseTotal(m);
    g.doseCount += 1;
    if (calc.quantity !== undefined) {
      g.quantifiedDoseCount += 1;
      g.totalQuantity = Math.round((g.totalQuantity + calc.quantity) * 1000) / 1000;
      if (calc.numericTotal !== null) {
        g.totalsByUnit.set(
          calc.unit,
          Math.round(((g.totalsByUnit.get(calc.unit) ?? 0) + calc.numericTotal) * 1000) / 1000
        );
      }
    }
  }

  return Array.from(grouped.entries()).map(([key, g]) => {
    const unitParts = Array.from(g.totalsByUnit.entries()).map(
      ([unit, val]) => `${formatDoseTotalDisplay(val)} ${unit}`
    );
    return {
      key,
      name: g.name,
      doseCount: g.doseCount,
      quantifiedDoseCount: g.quantifiedDoseCount,
      totalQuantity: g.quantifiedDoseCount > 0 ? g.totalQuantity : null,
      totalDoseLabel: unitParts.length > 0 ? unitParts.join(' + ') : null,
    };
  });
}

export interface EffectiveSlotDose {
  quantity: number | undefined;
  dosageAmount: string;
  dosageUnit: DosageUnit;
  dosageMg: string;
  unitDoseText: string;
  totalDoseText: string | null;
  numericTotal: number | null;
  hasQuantityOverride: boolean;
  hasDoseOverride: boolean;
  isOverridden: boolean;
}

/**
 * Formats an HH:MM 24h clock string into compact 12-hour format (e.g., "09:00" -> "9:00 AM").
 */
export function formatClockTime12h(hhmm?: string): string {
  const parsed = parseHHMM(hhmm);
  if (!parsed) return (hhmm ?? '').trim();
  const suffix = parsed.hours >= 12 ? 'PM' : 'AM';
  const h12 = parsed.hours % 12 === 0 ? 12 : parsed.hours % 12;
  return `${h12}:${String(parsed.minutes).padStart(2, '0')} ${suffix}`;
}

/**
 * Resolves a scheduled reminder slot's effective quantity and dose strength,
 * falling back to its parent SavedRegimenItem defaults whenever slot overrides are omitted.
 */
export function resolveReminderEffectiveDose(
  reminder: Pick<
    MedicationReminder,
    'quantity' | 'doseAmount' | 'doseUnit' | 'doseStrength'
  >,
  parent?: SavedRegimenItem
): EffectiveSlotDose {
  const parentParsed = parseDosageAmountAndUnit(parent?.dosageMg ?? '');
  const parentAmount = (parent?.dosageAmount ?? parentParsed.dosageAmount).trim();
  const parentUnit: DosageUnit = parent?.dosageUnit ?? parentParsed.dosageUnit;
  const parentDosageMg = composeDosageString(
    parent?.dosageAmount,
    parent?.dosageUnit,
    parent?.dosageMg
  );
  const parentQty = normalizeMedicationQuantity(parent?.quantity);

  const slotQty = normalizeMedicationQuantity(reminder.quantity);
  const effectiveQty = slotQty ?? parentQty;

  const slotStrengthRaw = (reminder.doseStrength ?? '').trim();
  const slotParsedFromStrength = slotStrengthRaw
    ? parseDosageAmountAndUnit(slotStrengthRaw)
    : null;
  const rawSlotAmount = (reminder.doseAmount ?? '').trim();
  const effectiveAmount =
    rawSlotAmount ||
    slotParsedFromStrength?.dosageAmount.trim() ||
    parentAmount;
  const effectiveUnit: DosageUnit =
    reminder.doseUnit ??
    (rawSlotAmount ? parentUnit : slotParsedFromStrength?.dosageUnit) ??
    parentUnit;
  const effectiveDosageMg = composeDosageString(
    rawSlotAmount || slotParsedFromStrength?.dosageAmount,
    reminder.doseUnit ?? slotParsedFromStrength?.dosageUnit ?? (rawSlotAmount ? parentUnit : undefined),
    slotStrengthRaw || parentDosageMg
  );

  const effectiveCalc = computeEffectiveDoseTotal({
    dosageAmount: effectiveAmount,
    dosageUnit: effectiveUnit,
    dosageMg: effectiveDosageMg,
    quantity: effectiveQty,
  });

  const normalizedParentKey = parentDosageMg.toLowerCase().replace(/\s+/g, '');
  const normalizedEffectiveKey = effectiveDosageMg.toLowerCase().replace(/\s+/g, '');
  const hasQuantityOverride =
    slotQty !== undefined && (parentQty === undefined || slotQty !== parentQty);
  const hasDoseOverride =
    (rawSlotAmount.length > 0 || slotStrengthRaw.length > 0 || reminder.doseUnit !== undefined) &&
    normalizedEffectiveKey !== normalizedParentKey;

  return {
    quantity: effectiveQty,
    dosageAmount: effectiveAmount,
    dosageUnit: effectiveUnit,
    dosageMg: effectiveDosageMg,
    unitDoseText: effectiveCalc.unitDoseText,
    totalDoseText: effectiveCalc.totalDoseText,
    numericTotal: effectiveCalc.numericTotal,
    hasQuantityOverride,
    hasDoseOverride,
    isOverridden: hasQuantityOverride || hasDoseOverride,
  };
}

export function hasReminderDoseOverride(
  reminder: Pick<
    MedicationReminder,
    'quantity' | 'doseAmount' | 'doseUnit' | 'doseStrength'
  >,
  parent?: SavedRegimenItem
): boolean {
  return resolveReminderEffectiveDose(reminder, parent).isOverridden;
}

/**
 * Formats a compact slot dose string (e.g., "1 × 100mg", "2 × 100mg", "3 × 300mg").
 */
export function formatCompactSlotDose(effective: EffectiveSlotDose): string {
  const compactUnit = effective.unitDoseText
    .replace(/\s+(mg|mcg|g|mL|IU|drops?)\b/gi, '$1')
    .trim();
  if (effective.quantity !== undefined && compactUnit) {
    return `${formatQuantityNumber(effective.quantity)} × ${compactUnit}`;
  }
  if (effective.quantity !== undefined) {
    return `Qty ${formatQuantityNumber(effective.quantity)}`;
  }
  return compactUnit;
}

export interface RegimenScheduledDailyTotal {
  slotCount: number;
  totalQuantity: number | null;
  totalDoseLabel: string | null;
  hasAnyOverride: boolean;
}

/**
 * Computes expected daily pill/unit count and total strength across enabled daily
 * scheduled slots for a SavedRegimenItem (e.g., 1×100mg + 2×100mg + 3×300mg = 1,200 mg/day).
 */
export function computeRegimenScheduledDailyTotals(
  item: SavedRegimenItem,
  linkedReminders: MedicationReminder[]
): RegimenScheduledDailyTotal {
  const hasAnyOverride = linkedReminders.some((r) => hasReminderDoseOverride(r, item));
  const enabledDailySlots = linkedReminders.filter((r) => {
    if (!r.enabled) return false;
    const mode = resolveReminderScheduleMode(r);
    if (mode !== 'fixed_time') return false;
    return resolveReminderRepeatRule(r) === 'daily';
  });

  if (enabledDailySlots.length === 0) {
    return {
      slotCount: 0,
      totalQuantity: null,
      totalDoseLabel: null,
      hasAnyOverride,
    };
  }

  let totalQty = 0;
  let hasQty = false;
  const totalsByUnit = new Map<DosageUnit, number>();

  for (const rem of enabledDailySlots) {
    const eff = resolveReminderEffectiveDose(rem, item);
    if (eff.quantity !== undefined) {
      hasQty = true;
      totalQty = Math.round((totalQty + eff.quantity) * 1000) / 1000;
      if (eff.numericTotal !== null) {
        totalsByUnit.set(
          eff.dosageUnit,
          Math.round(((totalsByUnit.get(eff.dosageUnit) ?? 0) + eff.numericTotal) * 1000) / 1000
        );
      }
    } else if (eff.dosageAmount && !/[-/]/.test(eff.dosageAmount) && eff.dosageUnit !== 'other') {
      const perUnit = Number(eff.dosageAmount.replace(/,/g, '.'));
      if (Number.isFinite(perUnit) && perUnit > 0) {
        totalsByUnit.set(
          eff.dosageUnit,
          Math.round(((totalsByUnit.get(eff.dosageUnit) ?? 0) + perUnit) * 1000) / 1000
        );
      }
    }
  }

  const unitParts = Array.from(totalsByUnit.entries()).map(
    ([unit, val]) => `${formatDoseTotalDisplay(val)} ${unit}`
  );

  return {
    slotCount: enabledDailySlots.length,
    totalQuantity: hasQty ? totalQty : null,
    totalDoseLabel: unitParts.length > 0 ? unitParts.join(' + ') : null,
    hasAnyOverride,
  };
}

export function formatCadenceSummary(
  cadence?: TreatmentCadence,
  intervalDays?: number,
  cycleDays?: string,
  intervalHours?: number
): string {
  if (!cadence) return '';
  if (cadence === 'hourly') {
    return intervalHours && intervalHours > 0 ? `Every ${intervalHours}h` : 'Every X hours';
  }
  if (cadence === 'interval') {
    if (!intervalDays || intervalDays <= 0) return 'Every X days';
    return intervalDays === 1 ? 'Daily' : `Every ${intervalDays}d`;
  }
  if (cadence === 'cyclic') {
    return cycleDays?.trim() ? `Cycle days ${cycleDays.trim()}` : 'Cycle days';
  }
  return TREATMENT_CADENCE_LABELS[cadence];
}

export function resolveTreatmentCategory(item: {
  category?: TreatmentCategory;
  regimenType?: 'daily' | 'prn';
  isBreakthrough?: boolean;
  route?: TreatmentRoute;
}): TreatmentCategory {
  if (item.category) return item.category;
  if (item.route === 'infusion' || item.route === 'injection') return 'infusion';
  if (item.isBreakthrough || item.regimenType === 'prn') return 'as_needed';
  return 'prescription';
}

const VALID_TREATMENT_ROUTES_SET = new Set<TreatmentRoute>([
  'oral_pill',
  'oral_liquid',
  'gummy',
  'oral',
  'inhaler',
  'injection',
  'infusion',
  'patch',
  'topical',
  'suppository',
  'other',
]);

export function resolveTreatmentRoute(item: {
  route?: TreatmentRoute | string;
  category?: TreatmentCategory;
  dosageUnit?: DosageUnit;
  name?: string;
  keywords?: string[];
}): TreatmentRoute {
  if (typeof item.route === 'string') {
    const trimmedRoute = item.route.trim();
    if (trimmedRoute) {
      if (VALID_TREATMENT_ROUTES_SET.has(trimmedRoute as TreatmentRoute)) {
        return trimmedRoute as TreatmentRoute;
      }
      const lowerRoute = trimmedRoute.toLowerCase();
      if (
        lowerRoute === 'gummy' ||
        lowerRoute === 'gummies' ||
        lowerRoute === 'oral_gummy' ||
        lowerRoute === 'chewable_gummy'
      ) {
        return 'gummy';
      }
      return 'other';
    }
  }
  if (item.category === 'infusion') return 'infusion';
  const combinedText = `${item.name ?? ''} ${(item.keywords ?? []).join(' ')}`.toLowerCase();
  if (
    item.dosageUnit === 'gummy' ||
    /\b(gummy|gummies|chewable gummy)\b/.test(combinedText)
  ) {
    return 'gummy';
  }
  if (
    item.dosageUnit === 'mL' ||
    item.dosageUnit === 'drops' ||
    /\b(liquid|syrup|solution|drops|suspension|elixir)\b/.test(combinedText)
  ) {
    return 'oral_liquid';
  }
  return 'oral_pill';
}

export function getNormalizedDayMedications(log: DailyLog): LoggedMedication[] {
  const result: LoggedMedication[] = [];
  const seenIds = new Set<string>();

  const rawMeds = Array.isArray(log.medications) ? (log.medications as unknown[]) : [];
  rawMeds.forEach((raw, idx) => {
    if (typeof raw === 'string') {
      const name = raw.trim();
      if (!name) return;
      const id = `legacy-str-${log.date}-${idx}`;
      if (!seenIds.has(id)) {
        seenIds.add(id);
        result.push({
          id,
          name,
          dosageMg: '',
          dosageAmount: '',
          dosageUnit: 'mg',
          relief: 'too_soon',
          regimenType: 'daily',
          isBreakthrough: false,
          category: 'prescription',
          route: 'oral_pill',
          cadence: 'daily',
        });
      }
      return;
    }

    if (raw && typeof raw === 'object') {
      const item = raw as Partial<LoggedMedication> & { medicationName?: string; dose?: string };
      const name = (item.name ?? item.medicationName ?? '').trim();
      if (!name) return;
      const id = item.id || `med-${log.date}-${idx}`;
      const isBreakthrough =
        typeof item.isBreakthrough === 'boolean'
          ? item.isBreakthrough
          : item.regimenType === 'prn' || item.category === 'as_needed';
      const regimenType = item.regimenType ?? (isBreakthrough ? 'prn' : 'daily');
      const rawDose = (item.dosageMg ?? item.dose ?? '').trim();
      const parsed = parseDosageAmountAndUnit(rawDose);
      const dosageAmount = (item.dosageAmount ?? parsed.dosageAmount).trim();
      const dosageUnit = item.dosageUnit ?? parsed.dosageUnit;
      const dosageMg = composeDosageString(item.dosageAmount, item.dosageUnit, rawDose);
      const category = resolveTreatmentCategory({
        category: item.category,
        regimenType,
        isBreakthrough,
        route: item.route,
      });
      const route = resolveTreatmentRoute({
        route: item.route,
        category,
        dosageUnit,
        name,
      });
      const cadence: TreatmentCadence =
        item.cadence ?? (isBreakthrough ? 'as_needed' : 'daily');

      if (!seenIds.has(id)) {
        seenIds.add(id);
        result.push({
          id,
          name,
          dosageMg,
          dosageAmount,
          dosageUnit,
          quantity: normalizeMedicationQuantity(item.quantity),
          relief: item.relief ?? 'too_soon',
          regimenType,
          timestamp: item.timestamp,
          isBreakthrough,
          category,
          route,
          cadence,
          intervalHours: item.intervalHours,
          intervalDays: item.intervalDays,
          cycleDays: item.cycleDays,
        });
      }
    }
  });

  if (Array.isArray(log.medicationLogs)) {
    log.medicationLogs.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const name = (entry.medicationName ?? '').trim();
      if (!name) return;
      const id = entry.id || `medlog-${log.date}-${idx}`;
      if (seenIds.has(id)) return;
      seenIds.add(id);
      const isBreakthrough =
        typeof entry.isBreakthrough === 'boolean'
          ? entry.isBreakthrough
          : entry.regimenType === 'prn' || entry.category === 'as_needed';
      const regimenType = entry.regimenType ?? (isBreakthrough ? 'prn' : 'daily');
      const rawDose = (entry.dose ?? '').trim();
      const parsed = parseDosageAmountAndUnit(rawDose);
      const dosageAmount = (entry.dosageAmount ?? parsed.dosageAmount).trim();
      const dosageUnit = entry.dosageUnit ?? parsed.dosageUnit;
      const dosageMg = composeDosageString(entry.dosageAmount, entry.dosageUnit, rawDose);
      const category = resolveTreatmentCategory({
        category: entry.category,
        regimenType,
        isBreakthrough,
        route: entry.route,
      });
      const route = resolveTreatmentRoute({
        route: entry.route,
        category,
        dosageUnit,
        name,
      });
      const cadence: TreatmentCadence =
        entry.cadence ?? (isBreakthrough ? 'as_needed' : 'daily');

      result.push({
        id,
        name,
        dosageMg,
        dosageAmount,
        dosageUnit,
        quantity: normalizeMedicationQuantity(entry.quantity),
        relief: entry.relief ?? 'too_soon',
        regimenType,
        timestamp: entry.timestamp,
        isBreakthrough,
        category,
        route,
        cadence,
        intervalHours: entry.intervalHours,
        intervalDays: entry.intervalDays,
        cycleDays: entry.cycleDays,
      });
    });
  }

  return result;
}

export function parseDoseTimestampMs(
  timestamp?: string,
  fallbackDate?: string
): number | null {
  if (!timestamp) return null;
  const trimmed = timestamp.trim();
  if (!trimmed) return null;

  const hhmmMatch = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (hhmmMatch) {
    const hh = Number(hhmmMatch[1]);
    const mm = Number(hhmmMatch[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    const base = fallbackDate ? parseISODateLocal(fallbackDate) : new Date();
    base.setHours(hh, mm, 0, 0);
    return base.getTime();
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatDoseTime24h(timestamp?: string): string {
  if (!timestamp) return '';
  const trimmed = timestamp.trim();
  const hhmmMatch = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (hhmmMatch) {
    return `${hhmmMatch[1].padStart(2, '0')}:${hhmmMatch[2]}`;
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return '';
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatDoseTime12h(timestamp?: string): string {
  const time24 = formatDoseTime24h(timestamp);
  if (!time24) return '';
  const [hh, mm] = time24.split(':').map(Number);
  const period = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`;
}

export function formatTimeSinceDose(
  timestamp: string,
  nowMs = Date.now(),
  fallbackDate?: string
): string {
  const ms = parseDoseTimestampMs(timestamp, fallbackDate);
  if (ms === null) return '';
  const diffMs = nowMs - ms;
  if (diffMs < 0) return 'Scheduled';
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 1) return 'Just now';
  if (totalMinutes < 60) return `${totalMinutes}m ago`;
  const totalHours = Math.floor(totalMinutes / 60);
  const remMins = totalMinutes % 60;
  if (totalHours < 24) {
    return remMins > 0 ? `${totalHours}h ${remMins}m ago` : `${totalHours}h ago`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days}d ${remHours}h ago` : `${days}d ago`;
}

export function buildTimestampForDate(
  dateISO: string,
  hours: number,
  minutes: number
): string {
  const dt = parseISODateLocal(dateISO);
  dt.setHours(hours, minutes, 0, 0);
  return dt.toISOString();
}

export function buildOptionalDoseTimestamp(
  dateISO: string,
  timeHHMM?: string
): string | undefined {
  const clean = (timeHHMM ?? '').trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return undefined;
  }
  return buildTimestampForDate(dateISO, hours, minutes);
}

export type { NextReminderSummary, ReminderCountdownStatus };

export function resolveReminderScheduleMode(
  reminder: Pick<MedicationReminder, 'scheduleMode' | 'intervalMinutes'>
): ReminderScheduleMode {
  if (
    reminder.scheduleMode === 'interval' &&
    typeof reminder.intervalMinutes === 'number' &&
    Number.isFinite(reminder.intervalMinutes) &&
    reminder.intervalMinutes > 0
  ) {
    return 'interval';
  }
  return 'fixed_time';
}

export function resolveReminderRepeatRule(
  reminder: Pick<MedicationReminder, 'repeatRule'>
): ReminderRepeatRule {
  if (
    reminder.repeatRule === 'weekdays' ||
    reminder.repeatRule === 'weekends' ||
    reminder.repeatRule === 'interval_days'
  ) {
    return reminder.repeatRule;
  }
  return 'daily';
}

export function parseHHMM(time?: string): { hours: number; minutes: number } | null {
  const clean = (time ?? '').trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return { hours, minutes };
}

export function formatHHMM(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function formatIntervalDurationLabel(totalMinutes: number): string {
  const safeMins = Math.max(1, Math.round(totalMinutes));
  const hrs = Math.floor(safeMins / 60);
  const mins = safeMins % 60;
  if (hrs === 0) return `Every ${mins}m`;
  if (mins === 0) return hrs === 1 ? 'Every 1h' : `Every ${hrs}h`;
  return `Every ${hrs}h ${mins}m`;
}

export function formatReminderRepeatRuleLabel(reminder: MedicationReminder): string {
  const mode = resolveReminderScheduleMode(reminder);
  if (mode === 'interval') {
    return formatIntervalDurationLabel(reminder.intervalMinutes ?? 60);
  }
  const rule = resolveReminderRepeatRule(reminder);
  if (rule === 'weekdays') return 'Weekdays';
  if (rule === 'weekends') return 'Weekends';
  if (rule === 'interval_days') {
    const days = Math.max(1, Math.round(reminder.repeatIntervalDays ?? 2));
    return days === 1 ? 'Daily' : `Every ${days}d`;
  }
  return 'Daily';
}

export function computeReminderNotificationId(
  reminder: Pick<
    MedicationReminder,
    'id' | 'time' | 'label' | 'notificationId' | 'scheduleMode' | 'intervalMinutes'
  >,
  usedIds?: Set<number>
): number {
  const MIN_ID = 10000;
  const RANGE = 2000000000;

  if (
    typeof reminder.notificationId === 'number' &&
    Number.isSafeInteger(reminder.notificationId) &&
    reminder.notificationId > 0 &&
    (!usedIds || !usedIds.has(reminder.notificationId))
  ) {
    usedIds?.add(reminder.notificationId);
    return reminder.notificationId;
  }

  const mode = reminder.scheduleMode ?? 'fixed_time';
  const seed = `${reminder.id}|${mode}|${reminder.intervalMinutes ?? ''}|${reminder.time}|${reminder.label}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let candidate = MIN_ID + ((hash >>> 0) % RANGE);
  if (usedIds) {
    while (usedIds.has(candidate)) {
      candidate = candidate + 1 >= MIN_ID + RANGE ? MIN_ID : candidate + 1;
    }
    usedIds.add(candidate);
  }
  return candidate;
}

export function isFixedReminderMatchingDate(
  reminder: MedicationReminder,
  dateISO: string
): boolean {
  const rule = resolveReminderRepeatRule(reminder);
  if (rule === 'daily') return true;
  const dt = parseISODateLocal(dateISO);
  const dow = dt.getDay(); // 0=Sun..6=Sat
  if (rule === 'weekdays') return dow >= 1 && dow <= 5;
  if (rule === 'weekends') return dow === 0 || dow === 6;
  const intervalDays = Math.max(1, Math.round(reminder.repeatIntervalDays ?? 2));
  const anchor =
    reminder.repeatAnchorDate && /^\d{4}-\d{2}-\d{2}$/.test(reminder.repeatAnchorDate)
      ? reminder.repeatAnchorDate
      : dateISO;
  const delta = diffDaysISO(anchor, dateISO);
  return delta >= 0 && delta % intervalDays === 0;
}

export function hasActiveReminderSnooze(reminder: MedicationReminder): boolean {
  return (
    typeof reminder.snoozedUntilMs === 'number' &&
    Number.isFinite(reminder.snoozedUntilMs) &&
    (typeof reminder.lastTriggeredMs !== 'number' ||
      reminder.lastTriggeredMs < reminder.snoozedUntilMs)
  );
}

export function resolveIntervalAnchorMs(
  reminder: MedicationReminder,
  nowMs = Date.now()
): number | null {
  if (
    typeof reminder.anchorTimestampMs === 'number' &&
    Number.isFinite(reminder.anchorTimestampMs)
  ) {
    return reminder.anchorTimestampMs;
  }

  const baseDate = new Date(nowMs);
  const parsedStart = parseHHMM(reminder.startTime);
  if (parsedStart) {
    const dt = new Date(baseDate);
    dt.setHours(parsedStart.hours, parsedStart.minutes, 0, 0);
    return dt.getTime();
  }

  if (
    typeof reminder.lastTriggeredMs === 'number' &&
    Number.isFinite(reminder.lastTriggeredMs)
  ) {
    const rawMins =
      typeof reminder.intervalMinutes === 'number' &&
      Number.isFinite(reminder.intervalMinutes) &&
      reminder.intervalMinutes > 0
        ? reminder.intervalMinutes
        : typeof reminder.intervalHours === 'number' &&
            Number.isFinite(reminder.intervalHours) &&
            reminder.intervalHours > 0
          ? reminder.intervalHours * 60
          : 60;
    const intervalMs = Math.max(1, Math.round(rawMins)) * 60_000;
    return reminder.lastTriggeredMs - intervalMs;
  }

  const parsedTime = parseHHMM(reminder.time);
  if (parsedTime) {
    const dt = new Date(baseDate);
    dt.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);
    return dt.getTime();
  }

  return null;
}

export function computeReminderNextDueMs(
  reminder: MedicationReminder,
  nowMs = Date.now()
): number | null {
  if (!reminder.enabled) return null;

  if (hasActiveReminderSnooze(reminder)) {
    return reminder.snoozedUntilMs!;
  }

  const mode = resolveReminderScheduleMode(reminder);
  if (mode === 'interval') {
    const rawMins =
      typeof reminder.intervalMinutes === 'number' &&
      Number.isFinite(reminder.intervalMinutes) &&
      reminder.intervalMinutes > 0
        ? reminder.intervalMinutes
        : typeof reminder.intervalHours === 'number' &&
            Number.isFinite(reminder.intervalHours) &&
            reminder.intervalHours > 0
          ? reminder.intervalHours * 60
          : 60;
    const intervalMs = Math.max(1, Math.round(rawMins)) * 60_000;
    // Never silently advance overdue interval timers; stay anchored until explicitly restarted/snoozed.
    const anchorMs = resolveIntervalAnchorMs(reminder, nowMs) ?? nowMs;
    return anchorMs + intervalMs;
  }

  const parsedTime = parseHHMM(reminder.time);
  if (!parsedTime) return null;

  const baseDate = new Date(nowMs);
  const baseISO = formatLocalDateISO(baseDate);
  const repeatRule = resolveReminderRepeatRule(reminder);
  const searchStartISO =
    repeatRule === 'interval_days' &&
    reminder.repeatAnchorDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(reminder.repeatAnchorDate) &&
    reminder.repeatAnchorDate > baseISO
      ? reminder.repeatAnchorDate
      : baseISO;
  const maxLookahead =
    repeatRule === 'interval_days'
      ? Math.max(366, (reminder.repeatIntervalDays ?? 2) + 2)
      : 14;

  for (let offset = 0; offset <= maxLookahead; offset++) {
    const candidateISO = addDaysISO(searchStartISO, offset);
    if (!isFixedReminderMatchingDate(reminder, candidateISO)) continue;
    const target = parseISODateLocal(candidateISO);
    target.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);
    if (target.getTime() > nowMs) {
      return target.getTime();
    }
  }
  return null;
}

export function formatDurationHMS(durationMs: number): string {
  const totalSec = Math.max(0, Math.floor(durationMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDueClockLabel(dueMs: number, nowMs = Date.now()): string {
  const dueDate = new Date(dueMs);
  const dueISO = formatLocalDateISO(dueDate);
  const todayISO = formatLocalDateISO(new Date(nowMs));
  const tomorrowISO = addDaysISO(todayISO, 1);
  const time12 = formatDoseTime12h(dueDate.toISOString());
  if (dueISO === todayISO) return `Today ${time12}`;
  if (dueISO === tomorrowISO) return `Tomorrow ${time12}`;
  return `${dueISO} ${time12}`;
}

export function getReminderCountdownStatus(
  reminder: MedicationReminder,
  nowMs = Date.now()
): ReminderCountdownStatus {
  const mode = resolveReminderScheduleMode(reminder);
  const snoozed = hasActiveReminderSnooze(reminder);
  const resolvedAnchorMs =
    mode === 'interval' ? resolveIntervalAnchorMs(reminder, nowMs) : null;
  const elapsedMs =
    mode === 'interval' && resolvedAnchorMs !== null
      ? Math.max(0, nowMs - resolvedAnchorMs)
      : null;

  let elapsedText: string | null = null;
  if (elapsedMs !== null) {
    const mins = Math.floor(elapsedMs / 60_000);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    elapsedText = hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins}m`;
  }

  if (!reminder.enabled) {
    return {
      mode,
      enabled: false,
      dueMs: null,
      remainingMs: null,
      elapsedMs,
      isOverdue: false,
      isDueNow: false,
      isSnoozed: snoozed,
      hmsText: null,
      overdueText: null,
      elapsedText,
      dueClockLabel: null,
    };
  }

  const dueMs = computeReminderNextDueMs(reminder, nowMs);
  if (dueMs === null) {
    return {
      mode,
      enabled: true,
      dueMs: null,
      remainingMs: null,
      elapsedMs,
      isOverdue: false,
      isDueNow: false,
      isSnoozed: snoozed,
      hmsText: null,
      overdueText: null,
      elapsedText,
      dueClockLabel: null,
    };
  }

  const remainingMs = dueMs - nowMs;
  const isOverdue = remainingMs <= 0;
  const isDueNow = remainingMs <= 60_000 && remainingMs > -60_000;

  return {
    mode,
    enabled: true,
    dueMs,
    remainingMs,
    elapsedMs,
    isOverdue,
    isDueNow,
    isSnoozed: snoozed,
    hmsText: isOverdue ? '00:00:00' : formatDurationHMS(remainingMs),
    overdueText: isOverdue ? formatDurationHMS(Math.abs(remainingMs)) : null,
    elapsedText,
    dueClockLabel: formatDueClockLabel(dueMs, nowMs),
  };
}

export function sortRemindersByNextDue(
  reminders: MedicationReminder[],
  nowMs = Date.now()
): MedicationReminder[] {
  return [...reminders].sort((a, b) => {
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
    const dueA = computeReminderNextDueMs(a, nowMs) ?? Number.MAX_SAFE_INTEGER;
    const dueB = computeReminderNextDueMs(b, nowMs) ?? Number.MAX_SAFE_INTEGER;
    if (dueA !== dueB) return dueA - dueB;
    const timeCmp = (a.time || '').localeCompare(b.time || '');
    if (timeCmp !== 0) return timeCmp;
    const labelCmp = a.label.localeCompare(b.label);
    if (labelCmp !== 0) return labelCmp;
    return a.id.localeCompare(b.id);
  });
}

export function normalizeAndDeduplicateReminders(
  list: MedicationReminder[],
  nowMs = Date.now()
): MedicationReminder[] {
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();
  const usedNotificationIds = new Set<number>();
  const cleaned: MedicationReminder[] = [];

  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const mode = resolveReminderScheduleMode(r);
    const label = (r.label || (mode === 'interval' ? 'Interval Timer' : 'Daily Dose')).trim();
    let id =
      typeof r.id === 'string' && r.id.trim()
        ? r.id.trim()
        : `rem-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    while (seenIds.has(id)) {
      id = `${id}-${Math.random().toString(36).slice(2, 5)}`;
    }

    const enabled = typeof r.enabled === 'boolean' ? r.enabled : true;
    const regimenId =
      typeof r.regimenId === 'string' && r.regimenId.trim()
        ? r.regimenId.trim()
        : undefined;
    const medicationName =
      typeof r.medicationName === 'string' && r.medicationName.trim()
        ? r.medicationName.trim()
        : undefined;
    const medicationKey =
      typeof r.medicationKey === 'string' && r.medicationKey.trim()
        ? r.medicationKey.trim()
        : undefined;
    const linkageKey = (regimenId || medicationKey || medicationName || '').toLowerCase();
    const slotQuantity = normalizeMedicationQuantity(r.quantity);
    const slotDoseAmount =
      typeof r.doseAmount === 'string' && r.doseAmount.trim()
        ? r.doseAmount.trim()
        : undefined;
    const slotDoseUnit =
      typeof r.doseUnit === 'string' && DOSAGE_UNITS.includes(r.doseUnit)
        ? r.doseUnit
        : undefined;
    const slotDoseStrength =
      typeof r.doseStrength === 'string' && r.doseStrength.trim()
        ? r.doseStrength.trim()
        : slotDoseAmount
          ? composeDosageString(slotDoseAmount, slotDoseUnit)
          : undefined;
    const slotDoseDedupKey = `${slotQuantity ?? ''}::${(slotDoseStrength ?? '').toLowerCase().replace(/\s+/g, '')}`;

    if (mode === 'interval') {
      const rawMins =
        typeof r.intervalMinutes === 'number' &&
        Number.isFinite(r.intervalMinutes) &&
        r.intervalMinutes > 0
          ? r.intervalMinutes
          : typeof r.intervalHours === 'number' &&
              Number.isFinite(r.intervalHours) &&
              r.intervalHours > 0
            ? r.intervalHours * 60
            : 0;
      const intervalMinutes = Math.max(1, Math.min(10080, Math.round(rawMins)));
      if (!Number.isFinite(intervalMinutes) || intervalMinutes <= 0) continue;
      const intervalHours = Math.round((intervalMinutes / 60) * 100) / 100;
      const key = `interval::${intervalMinutes}::${label.toLowerCase()}::${linkageKey}::${slotDoseDedupKey}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      seenIds.add(id);

      const anchorTimestampMs =
        resolveIntervalAnchorMs(
          { ...r, scheduleMode: 'interval', intervalMinutes },
          nowMs
        ) ?? nowMs;

      const parsedStartTime = parseHHMM(r.startTime);
      const startTime = parsedStartTime
        ? formatHHMM(parsedStartTime.hours, parsedStartTime.minutes)
        : formatDoseTime24h(new Date(anchorTimestampMs).toISOString()) || '09:00';

      const parsedTime = parseHHMM(r.time);
      const time = parsedTime
        ? formatHHMM(parsedTime.hours, parsedTime.minutes)
        : formatDoseTime24h(new Date(anchorTimestampMs + intervalMinutes * 60_000).toISOString()) ||
          '09:00';

      const notificationId = computeReminderNotificationId(
        {
          id,
          time,
          label,
          notificationId: r.notificationId,
          scheduleMode: 'interval',
          intervalMinutes,
        },
        usedNotificationIds
      );
      cleaned.push({
        ...r,
        id,
        time,
        label,
        enabled,
        scheduleMode: 'interval',
        intervalMinutes,
        intervalHours,
        startTime,
        anchorTimestampMs,
        notificationId,
        regimenId,
        medicationName,
        medicationKey,
        quantity: slotQuantity,
        doseAmount: slotDoseAmount,
        doseUnit: slotDoseUnit,
        doseStrength: slotDoseStrength,
      });
      continue;
    }

    const parsed = parseHHMM(r.time);
    if (!parsed) continue;
    const time = formatHHMM(parsed.hours, parsed.minutes);
    const rawRepeatRule = resolveReminderRepeatRule(r);
    const rawIntervalDays =
      rawRepeatRule === 'interval_days'
        ? Math.max(1, Math.min(365, Math.round(r.repeatIntervalDays ?? 2)))
        : undefined;
    const repeatRule: ReminderRepeatRule =
      rawRepeatRule === 'interval_days' && rawIntervalDays === 1 ? 'daily' : rawRepeatRule;
    const repeatIntervalDays = repeatRule === 'interval_days' ? rawIntervalDays : undefined;
    const repeatAnchorDate =
      repeatRule === 'interval_days' &&
      typeof r.repeatAnchorDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.repeatAnchorDate)
        ? r.repeatAnchorDate
        : undefined;
    const key = `fixed::${repeatRule}::${repeatIntervalDays ?? ''}::${time}::${label.toLowerCase()}::${linkageKey}::${slotDoseDedupKey}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    seenIds.add(id);

    const notificationId = computeReminderNotificationId(
      {
        id,
        time,
        label,
        notificationId: r.notificationId,
        scheduleMode: 'fixed_time',
      },
      usedNotificationIds
    );
    cleaned.push({
      ...r,
      id,
      time,
      label,
      enabled,
      scheduleMode: 'fixed_time',
      repeatRule: r.repeatRule ? repeatRule : undefined,
      repeatIntervalDays,
      repeatAnchorDate,
      notificationId,
      regimenId,
      medicationName,
      medicationKey,
      quantity: slotQuantity,
      doseAmount: slotDoseAmount,
      doseUnit: slotDoseUnit,
      doseStrength: slotDoseStrength,
    });
  }

  return sortRemindersByNextDue(cleaned, nowMs);
}

export const deduplicateReminders = normalizeAndDeduplicateReminders;

export function restartIntervalReminder(
  reminder: MedicationReminder,
  nowMs = Date.now()
): MedicationReminder {
  const intervalMinutes = Math.max(1, Math.min(10080, Math.round(reminder.intervalMinutes ?? 60)));
  const intervalHours = Math.round((intervalMinutes / 60) * 100) / 100;
  const startTime = formatDoseTime24h(new Date(nowMs).toISOString()) || reminder.startTime;
  const nextDueTime = formatDoseTime24h(new Date(nowMs + intervalMinutes * 60_000).toISOString());
  return {
    ...reminder,
    enabled: true,
    scheduleMode: 'interval',
    intervalMinutes,
    intervalHours,
    startTime,
    anchorTimestampMs: nowMs,
    lastTriggeredMs: undefined,
    snoozedUntilMs: undefined,
    time: nextDueTime || reminder.time,
  };
}

export function snoozeReminder(
  reminder: MedicationReminder,
  snoozeMinutes = 15,
  nowMs = Date.now()
): MedicationReminder {
  const safeMinutes = Math.max(1, Math.round(snoozeMinutes));
  return {
    ...reminder,
    enabled: true,
    snoozedUntilMs: nowMs + safeMinutes * 60_000,
  };
}

export function clearReminderSnooze(reminder: MedicationReminder): MedicationReminder {
  return {
    ...reminder,
    snoozedUntilMs: undefined,
  };
}

const TIMER_MATCH_STOP_WORDS = new Set([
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
  'min',
  'mins',
  'minute',
  'minutes',
  'day',
  'days',
  'daily',
  'reminder',
  'reminders',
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
  'pain',
  'relief',
  'take',
]);

function extractMedicationMatchTokens(raw: string): { normalized: string; tokens: string[] } {
  const withoutParens = raw.replace(/\([^)]*\)/g, ' ');
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const normalizedFull = normalize(raw);
  const normalizedBase = normalize(withoutParens);
  const combinedTokens = new Set<string>();
  for (const part of `${normalizedFull} ${normalizedBase}`.split(/\s+/)) {
    if (part.length >= 3 && !TIMER_MATCH_STOP_WORDS.has(part) && !/^\d+$/.test(part)) {
      combinedTokens.add(part);
    }
  }
  return {
    normalized: normalizedBase || normalizedFull,
    tokens: Array.from(combinedTokens),
  };
}

export interface DoseTimerMatchTarget {
  regimenId?: string;
  medicationKey?: string;
  name: string;
  dosageMg?: string;
}

function scoreMedicationMatchText(
  candidateText: string,
  targetNameMeta: { normalized: string; tokens: string[] },
  targetDosage?: string
): number {
  const candidateMeta = extractMedicationMatchTokens(candidateText);
  if (!candidateMeta.normalized && candidateMeta.tokens.length === 0) return 0;

  let score = 0;
  if (
    candidateMeta.normalized &&
    targetNameMeta.normalized &&
    candidateMeta.normalized === targetNameMeta.normalized
  ) {
    score = 100;
  } else if (
    candidateMeta.normalized.length >= 3 &&
    targetNameMeta.normalized.length >= 3 &&
    (candidateMeta.normalized.includes(targetNameMeta.normalized) ||
      targetNameMeta.normalized.includes(candidateMeta.normalized))
  ) {
    score = 80;
  } else {
    const sharedTokens = targetNameMeta.tokens.filter((t) =>
      candidateMeta.tokens.includes(t)
    );
    if (sharedTokens.length > 0) {
      score = 40 + sharedTokens.length * 10;
    }
  }

  if (score > 0 && targetDosage) {
    const normDosage = targetDosage.trim().toLowerCase().replace(/\s+/g, '');
    const normCandidate = candidateText.trim().toLowerCase().replace(/\s+/g, '');
    if (normDosage.length >= 2 && normCandidate.includes(normDosage)) {
      score += 15;
    }
  }

  return score;
}

export function findMatchingActiveIntervalTimer(
  reminders: MedicationReminder[],
  medicationTargets: string | string[] | DoseTimerMatchTarget | DoseTimerMatchTarget[],
  nowMs = Date.now()
): MedicationReminder | null {
  const rawList = Array.isArray(medicationTargets)
    ? medicationTargets
    : [medicationTargets];
  const targets = rawList
    .map((entry): DoseTimerMatchTarget | null => {
      if (typeof entry === 'string') {
        const name = entry.trim();
        return name ? { name } : null;
      }
      if (!entry || typeof entry !== 'object') return null;
      const name = (entry.name || '').trim();
      const regimenId = entry.regimenId?.trim() || undefined;
      const medicationKey = entry.medicationKey?.trim() || undefined;
      const dosageMg = entry.dosageMg?.trim() || undefined;
      if (!name && !regimenId && !medicationKey) return null;
      return { regimenId, medicationKey, name, dosageMg };
    })
    .filter((t): t is DoseTimerMatchTarget => t !== null);

  if (targets.length === 0) return null;

  const activeTimers = sortRemindersByNextDue(
    reminders.filter((r) => r.enabled && resolveReminderScheduleMode(r) === 'interval'),
    nowMs
  );
  if (activeTimers.length === 0) return null;

  const parsedTargets = targets.map((t) => ({
    regimenId: t.regimenId?.toLowerCase(),
    medicationKey: t.medicationKey?.toLowerCase(),
    dosageMg: t.dosageMg,
    nameMeta: extractMedicationMatchTokens(t.name),
  }));

  let bestTimer: MedicationReminder | null = null;
  let bestScore = 0;

  for (const timer of activeTimers) {
    const timerRegimenId = timer.regimenId?.trim().toLowerCase();
    const timerMedKey = timer.medicationKey?.trim().toLowerCase();
    const timerMedName = timer.medicationName?.trim();

    let timerScore = 0;
    for (const target of parsedTargets) {
      // 1. Highest priority: exact Saved Active Regimen ID linkage
      if (timerRegimenId && target.regimenId && timerRegimenId === target.regimenId) {
        timerScore = Math.max(timerScore, 240);
        continue;
      }

      // 2. Next priority: exact normalized medication/quick-log key linkage
      if (timerMedKey && target.medicationKey && timerMedKey === target.medicationKey) {
        timerScore = Math.max(timerScore, 190);
        continue;
      }

      // 3. Linked medicationName on reminder (exact / normalized / dosage bonus)
      if (timerMedName && (target.nameMeta.normalized || target.nameMeta.tokens.length > 0)) {
        const medNameScore = scoreMedicationMatchText(
          timerMedName,
          target.nameMeta,
          target.dosageMg
        );
        if (medNameScore > 0) {
          timerScore = Math.max(timerScore, 60 + medNameScore);
        }
      }

      // 4. Fallback: match against timer's private in-app label
      if (target.nameMeta.normalized || target.nameMeta.tokens.length > 0) {
        const labelScore = scoreMedicationMatchText(
          timer.label,
          target.nameMeta,
          target.dosageMg
        );
        if (labelScore > 0) {
          timerScore = Math.max(timerScore, labelScore);
        }
      }
    }

    if (timerScore > bestScore) {
      bestScore = timerScore;
      bestTimer = timer;
    }
  }

  return bestScore > 0 ? bestTimer : null;
}

export function computeNextReminderSummary(
  reminders: MedicationReminder[],
  nowMs = Date.now()
): NextReminderSummary | null {
  const candidates: { reminder: MedicationReminder; status: ReminderCountdownStatus }[] = [];
  for (const r of reminders) {
    if (!r.enabled) continue;
    const status = getReminderCountdownStatus(r, nowMs);
    if (status.dueMs === null) continue;
    candidates.push({ reminder: r, status });
  }
  if (candidates.length === 0) return null;

  const overdueCount = candidates.filter((c) => c.status.isOverdue).length;
  // Soonest due first (overdue timers sorted by earliest dueMs, followed by soonest upcoming dueMs)
  candidates.sort((a, b) => (a.status.dueMs ?? 0) - (b.status.dueMs ?? 0));
  const best = candidates[0];
  const dueMs = best.status.dueMs!;

  return {
    reminder: best.reminder,
    label: best.reminder.label,
    scheduleLabel: best.status.isSnoozed
      ? 'Snoozed'
      : formatReminderRepeatRuleLabel(best.reminder),
    dueMs,
    countdown: best.status.hmsText ?? '00:00:00',
    overdueDuration: best.status.overdueText,
    isOverdue: best.status.isOverdue,
    isSnoozed: best.status.isSnoozed,
    nextDueClock: best.status.dueClockLabel ?? formatDoseTime24h(new Date(dueMs).toISOString()),
    overdueCount,
  };
}

export function isReminderDueForTrigger(
  reminder: MedicationReminder,
  nowMs = Date.now()
): { due: boolean; triggerTimeMs: number } {
  if (!reminder.enabled) return { due: false, triggerTimeMs: 0 };

  if (hasActiveReminderSnooze(reminder)) {
    const snoozeMs = reminder.snoozedUntilMs!;
    if (nowMs >= snoozeMs && (reminder.lastTriggeredMs ?? -Infinity) < snoozeMs) {
      return { due: true, triggerTimeMs: nowMs };
    }
    return { due: false, triggerTimeMs: 0 };
  }

  const mode = resolveReminderScheduleMode(reminder);
  if (mode === 'interval') {
    const dueMs = computeReminderNextDueMs(reminder, nowMs);
    if (
      dueMs !== null &&
      nowMs >= dueMs &&
      (typeof reminder.lastTriggeredMs !== 'number' || reminder.lastTriggeredMs < dueMs)
    ) {
      return { due: true, triggerTimeMs: nowMs };
    }
    return { due: false, triggerTimeMs: 0 };
  }

  const parsed = parseHHMM(reminder.time);
  if (!parsed) return { due: false, triggerTimeMs: 0 };

  const now = new Date(nowMs);
  const todayISO = formatLocalDateISO(now);
  if (!isFixedReminderMatchingDate(reminder, todayISO)) {
    return { due: false, triggerTimeMs: 0 };
  }

  const scheduledToday = parseISODateLocal(todayISO);
  scheduledToday.setHours(parsed.hours, parsed.minutes, 0, 0);
  const scheduledMs = scheduledToday.getTime();
  // Fire once within the scheduled minute [scheduledMs, scheduledMs + 60_000)
  if (
    nowMs >= scheduledMs &&
    nowMs < scheduledMs + 60_000 &&
    (typeof reminder.lastTriggeredMs !== 'number' || reminder.lastTriggeredMs < scheduledMs)
  ) {
    return { due: true, triggerTimeMs: nowMs };
  }
  return { due: false, triggerTimeMs: 0 };
}

export function hasAnyLoggedData(log: DailyLog): boolean {
  const bleedMl = calculateDailyBleedMl(log.bleeding);
  const hasBleedFlags =
    (log.bleeding.flowLevel ?? 0) > 0 ||
    log.bleeding.largeClots ||
    log.bleeding.intermenstrual ||
    log.bleeding.bleedingContext === 'intermenstrual' ||
    log.bleeding.postcoital;
  const hasPain =
    log.pain.severity > 0 ||
    log.pain.zones.length > 0 ||
    (log.pain.pelvicPainPins?.length ?? 0) > 0 ||
    log.pain.functionalImpact > 0 ||
    log.pain.painfulBowelMovement ||
    log.pain.painfulUrination ||
    log.pain.dyspareunia ||
    (log.pain.systemicFlares?.length ?? 0) > 0 ||
    (log.pain.systemicSeverity ?? 0) > 0 ||
    (log.pain.systemicPainZones?.length ?? 0) > 0 ||
    (log.pain.systemicPainPins?.length ?? 0) > 0 ||
    (log.pain.painQualities?.length ?? 0) > 0 ||
    Boolean(
      log.pain.postBleedExhaustion ||
        log.pain.dizzinessLightheadedness ||
        log.pain.estrogenSurgeHeadache
    );
  const hasMood =
    log.mood.depression > 1 ||
    log.mood.anxiety > 1 ||
    log.mood.moodSwings > 1 ||
    log.mood.irritability > 1 ||
    log.mood.interferedWithDailyLife;
  const hasMeds = getNormalizedDayMedications(log).length > 0;
  const hasClues = (log.hormonalClues?.length ?? 0) > 0;
  const hasNotes = (log.journalNotes?.trim().length ?? 0) > 0;
  const hasWeight =
    typeof log.weightKg === 'number' &&
    Number.isFinite(log.weightKg) &&
    log.weightKg > 0;
  const hasSafetyNote =
    Boolean(log.clinicianSafetyFlag) ||
    (log.clinicianSafetyTags?.length ?? 0) > 0 ||
    (log.clinicianSafetyNote?.trim().length ?? 0) > 0;
  return (
    bleedMl > 0 ||
    hasBleedFlags ||
    hasPain ||
    hasMood ||
    hasMeds ||
    hasClues ||
    hasNotes ||
    hasWeight ||
    hasSafetyNote
  );
}

export function analyzeClinicalInsights(
  logsRecord: Record<string, DailyLog>
): ClinicalInsightsReport {
  const loggedDates = Object.keys(logsRecord)
    .filter((d) => hasAnyLoggedData(logsRecord[d]))
    .sort();

  if (loggedDates.length === 0) {
    return {
      dateRangeStart: null,
      dateRangeEnd: null,
      totalDaysLogged: 0,
      completedCyclesCount: 0,
      totalCyclesDetected: 0,
      avgCycleLengthDays: null,
      minCycleLengthDays: null,
      maxCycleLengthDays: null,
      cycleVariationDays: null,
      isIrregularCycleFlag: false,
      avgBleedDurationDays: null,
      maxBleedDurationDays: null,
      isProlongedBleedFlag: false,
      avgCycleBleedMl: null,
      maxCycleBleedMl: null,
      isHmbFlag: false,
      hmbReason: null,
      isAubCombinedFlag: false,
      aubHeavyReasons: [],
      aubIrregularReasons: [],
      intermenstrualDaysCount: 0,
      unscheduledBleedDays: [],
      postcoitalDaysCount: 0,
      isPmddPatternFlag: false,
      pmddConsecutiveCycles: 0,
      isPostBleedPatternFlag: false,
      postBleedConsecutiveCycles: 0,
      postBleedAvgScore: null,
      postBleedBaselineScore: null,
      postBleedAvgMoodScore: null,
      postBleedAvgPhysicalScore: null,
      postBleedTopSymptoms: [],
      isPmosPatternFlag: false,
      pmosReasons: [],
      longestBleedFreeIntervalDays: 0,
      isAdenomyosisClusterFlag: false,
      adenomyosisCyclesCount: 0,
      isPerimenopauseVariabilityFlag: false,
      perimenopauseReasons: [],
      consecutiveCycleDeltas: [],
      isCatamenialMigraineFlag: false,
      catamenialMigraineCyclesCount: 0,
      hormonalClueCounts: [],
      isEndometriosisClusterFlag: false,
      endoHighPainDaysCount: 0,
      endoCyclicalSymptoms: [],
      topPainZones: [],
      prnRescueDaysCount: 0,
      prnRescueTotalDoses: 0,
      avgPrnRescueDaysPerCycle: null,
      systemicFlareDaysCount: 0,
      systemicFlareByPhase: [],
      systemicTopFlares: [],
      topSystemicBodyZones: [],
      topPainQualities: [],
      systemicPhaseCorrelationNote: null,
      weightSummary: {
        totalEntries: 0,
        latestDate: null,
        latestWeightKg: null,
        rolling7DayAvgKg: null,
        minKg: null,
        maxKg: null,
        lutealDeltaKg: null,
        phaseAverages: [],
        bloatingFlareDaysCount: 0,
        bloatingFlareHigherDaysCount: 0,
        bloatingFlareMeanDeltaKg: null,
        bloatingFlareCorrelationNote: null,
        points: [],
      },
      cycles: [],
      cycleComparison: null,
      annotatedDays: [],
      medicationEfficacy: [],
      timestampedDoses: [],
    };
  }

  const startDate = loggedDates[0];
  const endDate = loggedDates[loggedDates.length - 1];
  const fullSpanDays = diffDaysISO(startDate, endDate) + 1;
  const totalSpanDays = Math.min(365, fullSpanDays);
  const windowStartDate =
    fullSpanDays > 365 ? addDaysISO(endDate, -(totalSpanDays - 1)) : startDate;

  const timeline: { date: string; log: DailyLog; bleedMl: number; isPrimaryBleed: boolean }[] = [];
  for (let i = 0; i < totalSpanDays; i++) {
    const date = addDaysISO(windowStartDate, i);
    const log = logsRecord[date] ?? createEmptyDailyLog(date);
    const bleedMl = calculateDailyBleedMl(log.bleeding);
    // Cycle Day 1 only triggers on primary menstrual period bleeds; any bleed explicitly tagged
    // 'intermenstrual' (regardless of flow volume) or legacy intermenstrual spotting never resets Cycle Day 1.
    const isExplicitIntermenstrual = log.bleeding.bleedingContext === 'intermenstrual';
    const isLegacyIntermenstrualSpotting =
      log.bleeding.bleedingContext === undefined &&
      log.bleeding.intermenstrual &&
      bleedMl <= 10;
    const isPrimaryBleed =
      bleedMl > 0 && !isExplicitIntermenstrual && !isLegacyIntermenstrualSpotting;
    timeline.push({ date, log, bleedMl, isPrimaryBleed });
  }

  // Track longest bleed-free interval across timeline (for amenorrhea > 90 days check)
  let longestBleedFreeIntervalDays = 0;
  let currentBleedFreeRun = 0;
  for (let i = 0; i < timeline.length; i++) {
    if (timeline[i].isPrimaryBleed) {
      longestBleedFreeIntervalDays = Math.max(longestBleedFreeIntervalDays, currentBleedFreeRun);
      currentBleedFreeRun = 0;
    } else {
      currentBleedFreeRun++;
    }
  }
  longestBleedFreeIntervalDays = Math.max(longestBleedFreeIntervalDays, currentBleedFreeRun);

  // Detect Cycle Day 1 indices: primary bleed after >= 7 consecutive non-primary-bleed days
  const cycleStartIndices: number[] = [];
  let nonBleedStreak = 99;
  for (let i = 0; i < timeline.length; i++) {
    if (timeline[i].isPrimaryBleed) {
      if (nonBleedStreak >= 7) {
        cycleStartIndices.push(i);
      }
      nonBleedStreak = 0;
    } else {
      nonBleedStreak++;
    }
  }

  // Build cycle summaries and annotate days
  const annotatedDays: AnnotatedDay[] = timeline.map((item) => ({
    date: item.date,
    log: item.log,
    cycleNumber: null,
    cycleDay: null,
    phase: 'Unclassified' as CyclePhase,
    bleedMl: item.bleedMl,
    drspMean: calculateDrspMean(item.log),
    isPostBleedWindow: false,
  }));

  const cycles: CycleSummary[] = [];
  let catamenialMigraineCyclesCount = 0;

  for (let c = 0; c < cycleStartIndices.length; c++) {
    const startIdx = cycleStartIndices[c];
    const nextStartIdx = c + 1 < cycleStartIndices.length ? cycleStartIndices[c + 1] : null;
    const endIdx = nextStartIdx !== null ? nextStartIdx - 1 : timeline.length - 1;
    const lengthDays = nextStartIdx !== null ? nextStartIdx - startIdx : null;

    // Determine primary bleed duration within this cycle (stop after 3 consecutive non-bleed days)
    let bleedDurationDays = 0;
    let lastBleedIdx = startIdx;
    let gap = 0;

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const day = timeline[idx];
      if (idx - startIdx < 16) {
        if (day.isPrimaryBleed) {
          bleedDurationDays = idx - startIdx + 1;
          lastBleedIdx = idx;
          gap = 0;
        } else {
          gap++;
          if (gap >= 3 && bleedDurationDays > 0) {
            break;
          }
        }
      }
    }

    // Sum totalBleedMl, unscheduled/intermenstrual bleeding, & largeClotDays across full cycle
    let totalBleedMl = 0;
    let unscheduledBleedMl = 0;
    const unscheduledCycleDays: number[] = [];
    let largeClotDays = 0;
    let hasSevereSuprapubicOnBleedDay = false;
    let hasPelvicHeavinessOnBleedDay = false;

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const day = timeline[idx];
      const cycleDay = idx - startIdx + 1;
      const isUnscheduled =
        day.log.bleeding.bleedingContext === 'intermenstrual' || day.log.bleeding.intermenstrual;
      if (day.log.bleeding.largeClots) largeClotDays++;
      if (isUnscheduled && (day.bleedMl > 0 || day.log.bleeding.intermenstrual)) {
        unscheduledCycleDays.push(cycleDay);
        unscheduledBleedMl += day.bleedMl;
      } else if (day.bleedMl > 0 && (day.log.bleeding.bleedingContext ?? 'period') === 'period') {
        totalBleedMl += day.bleedMl;
      }
      if (day.bleedMl > 0 || day.isPrimaryBleed) {
        const hasSuprapubic =
          day.log.pain.zones.includes('suprapubic') ||
          (day.log.pain.pelvicPainPins ?? []).some(
            (pin) => pin.pelvicZone === 'suprapubic'
          );
        if (day.log.pain.severity >= 7 && hasSuprapubic) {
          hasSevereSuprapubicOnBleedDay = true;
        }
        if ((day.log.hormonalClues ?? []).includes('pelvic_heaviness')) {
          hasPelvicHeavinessOnBleedDay = true;
        }
      }
    }

    const hasHmbInCycle = totalBleedMl > 80 || largeClotDays >= 1;
    const adenomyosisCycleMet =
      hasHmbInCycle && hasSevereSuprapubicOnBleedDay && hasPelvicHeavinessOnBleedDay;

    // Catamenial (Menstrual) Migraine check: Migraine / Headache within [-2 .. +2] around bleeding onset
    const perimenstrualStart = Math.max(0, startIdx - 2);
    const perimenstrualEnd = Math.min(timeline.length - 1, startIdx + 2);
    let hasPerimenstrualMigraine = false;
    for (let idx = perimenstrualStart; idx <= perimenstrualEnd; idx++) {
      if ((timeline[idx].log.pain.systemicFlares ?? []).includes('migraine')) {
        hasPerimenstrualMigraine = true;
        break;
      }
    }
    if (hasPerimenstrualMigraine) {
      catamenialMigraineCyclesCount++;
    }

    // Annotate days in this cycle with cycleNumber, cycleDay, phase, and 5-day Post-Bleed Window
    const postBleedEndIdx = Math.min(endIdx, lastBleedIdx + 5);
    for (let idx = startIdx; idx <= endIdx; idx++) {
      const cycleDay = idx - startIdx + 1;
      let phase: CyclePhase = 'Follicular';

      if (cycleDay <= Math.max(1, bleedDurationDays)) {
        phase = 'Menstrual';
      } else if (lengthDays !== null) {
        if (cycleDay >= lengthDays - 13) {
          phase = 'Luteal';
        } else if (cycleDay >= lengthDays - 16) {
          phase = 'Ovulatory';
        } else {
          phase = 'Follicular';
        }
      } else {
        if (cycleDay >= 15) {
          phase = 'Luteal';
        } else if (cycleDay >= 12) {
          phase = 'Ovulatory';
        } else {
          phase = 'Follicular';
        }
      }

      annotatedDays[idx].cycleNumber = c + 1;
      annotatedDays[idx].cycleDay = cycleDay;
      annotatedDays[idx].phase = phase;
      if (
        bleedDurationDays > 0 &&
        idx > lastBleedIdx &&
        idx <= postBleedEndIdx &&
        !timeline[idx].isPrimaryBleed
      ) {
        annotatedDays[idx].isPostBleedWindow = true;
      }
    }

    // PMDD correlation for this cycle (Luteal vs Days 1-3 of next bleeding onset)
    const lutealScores: number[] = [];
    for (let idx = startIdx; idx <= endIdx; idx++) {
      if (
        annotatedDays[idx].phase === 'Luteal' &&
        hasAnyLoggedData(annotatedDays[idx].log)
      ) {
        lutealScores.push(annotatedDays[idx].drspMean);
      }
    }

    const earlyBleedScores: number[] = [];
    if (nextStartIdx !== null) {
      for (let offset = 0; offset < 3; offset++) {
        const idx = nextStartIdx + offset;
        if (idx < annotatedDays.length && hasAnyLoggedData(annotatedDays[idx].log)) {
          earlyBleedScores.push(annotatedDays[idx].drspMean);
        }
      }
    }

    const lutealDrspMean =
      lutealScores.length >= 2
        ? Number((lutealScores.reduce((a, b) => a + b, 0) / lutealScores.length).toFixed(2))
        : null;
    const earlyBleedDrspMean =
      earlyBleedScores.length >= 1
        ? Number(
            (earlyBleedScores.reduce((a, b) => a + b, 0) / earlyBleedScores.length).toFixed(2)
          )
        : null;

    let drspDropPercent: number | null = null;
    let pmddCycleCriteriaMet = false;
    if (lutealDrspMean !== null && earlyBleedDrspMean !== null && lutealDrspMean > 0) {
      drspDropPercent = Math.round(
        ((lutealDrspMean - earlyBleedDrspMean) / lutealDrspMean) * 100
      );
      if (lutealDrspMean >= 4.0 && drspDropPercent >= 50) {
        pmddCycleCriteriaMet = true;
      }
    }

    // Post-Bleed Flare detection for this cycle:
    // 5-day post-bleed window immediately following last bleeding day vs mid-follicular baseline (Days 10-14)
    const pbMoodScores: number[] = [];
    const pbPhysicalScores: number[] = [];
    const pbCompositeScores: number[] = [];
    const midFollicularBaselineScores: number[] = [];
    const fallbackFollicularScores: number[] = [];

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const day = annotatedDays[idx];
      if (!hasAnyLoggedData(day.log)) continue;

      const physScore = calculatePostBleedPhysicalScore(day.log);
      const compScore = Math.max(day.drspMean, physScore);

      if (day.isPostBleedWindow) {
        pbMoodScores.push(day.drspMean);
        pbPhysicalScores.push(physScore);
        pbCompositeScores.push(compScore);
      } else if (!timeline[idx].isPrimaryBleed) {
        const cd = day.cycleDay ?? 0;
        if (cd >= 10 && cd <= 14) {
          midFollicularBaselineScores.push(compScore);
        } else if (day.phase === 'Follicular' || day.phase === 'Ovulatory') {
          fallbackFollicularScores.push(compScore);
        }
      }
    }

    const baselinePool =
      midFollicularBaselineScores.length > 0
        ? midFollicularBaselineScores
        : fallbackFollicularScores;

    const postBleedDrspMean =
      pbMoodScores.length >= 1
        ? Number((pbMoodScores.reduce((a, b) => a + b, 0) / pbMoodScores.length).toFixed(2))
        : null;
    const postBleedPhysicalScore =
      pbPhysicalScores.length >= 1
        ? Number(
            (pbPhysicalScores.reduce((a, b) => a + b, 0) / pbPhysicalScores.length).toFixed(2)
          )
        : null;
    const postBleedCompositeScore =
      pbCompositeScores.length >= 1
        ? Number(
            (pbCompositeScores.reduce((a, b) => a + b, 0) / pbCompositeScores.length).toFixed(2)
          )
        : null;
    const follicularBaselineScore =
      baselinePool.length >= 1
        ? Number((baselinePool.reduce((a, b) => a + b, 0) / baselinePool.length).toFixed(2))
        : null;

    let postBleedIncreasePercent: number | null = null;
    let postBleedCycleCriteriaMet = false;

    if (postBleedCompositeScore !== null) {
      if (follicularBaselineScore !== null && follicularBaselineScore > 0) {
        postBleedIncreasePercent = Math.round(
          ((postBleedCompositeScore - follicularBaselineScore) / follicularBaselineScore) * 100
        );
      }
      const meetsAbsoluteSpike = postBleedCompositeScore >= 4.0;
      const meetsRelativeSpike =
        postBleedIncreasePercent !== null &&
        postBleedIncreasePercent >= 50 &&
        postBleedCompositeScore >= 2.5;
      if (meetsAbsoluteSpike || meetsRelativeSpike) {
        postBleedCycleCriteriaMet = true;
      }
    }

    let painSum = 0;
    let painCount = 0;
    let peakPain: number | null = null;
    let drspSum = 0;
    let drspCount = 0;
    let cycleLoggedDays = 0;

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const day = annotatedDays[idx];
      if (!hasAnyLoggedData(day.log)) continue;
      cycleLoggedDays++;
      const sev = day.log.pain.severity;
      painSum += sev;
      painCount++;
      if (peakPain === null || sev > peakPain) peakPain = sev;
      drspSum += day.drspMean;
      drspCount++;
    }

    const avgPainSeverity =
      painCount > 0 ? Number((painSum / painCount).toFixed(1)) : null;
    const avgDrspMean =
      drspCount > 0 ? Number((drspSum / drspCount).toFixed(2)) : null;

    cycles.push({
      cycleNumber: c + 1,
      startDate: timeline[startIdx].date,
      endDate: nextStartIdx !== null ? timeline[endIdx].date : null,
      lengthDays,
      bleedDurationDays,
      totalBleedMl,
      unscheduledBleedDaysCount: unscheduledCycleDays.length,
      unscheduledCycleDays,
      unscheduledBleedMl,
      largeClotDays,
      lutealDrspMean,
      earlyBleedDrspMean,
      drspDropPercent,
      pmddCycleCriteriaMet,
      postBleedDrspMean,
      postBleedPhysicalScore,
      postBleedCompositeScore,
      follicularBaselineScore,
      postBleedIncreasePercent,
      postBleedCycleCriteriaMet,
      adenomyosisCycleMet,
      avgPainSeverity,
      peakPainSeverity: peakPain,
      avgDrspMean,
      loggedDaysCount: cycleLoggedDays,
    });
  }

  // Cycle-to-Cycle Comparison: Most Recent Cycle vs. Prior 3-Cycle Baseline (or available <3 cycles)
  let cycleComparison: CycleComparisonSummary | null = null;
  if (cycles.length >= 2) {
    const recentCycle = cycles[cycles.length - 1];
    const baselinePool = cycles.slice(Math.max(0, cycles.length - 4), cycles.length - 1);

    const meanNullable = (values: Array<number | null | undefined>, digits = 1): number | null => {
      const valid = values.filter(
        (v): v is number => typeof v === 'number' && Number.isFinite(v)
      );
      if (valid.length === 0) return null;
      return Number((valid.reduce((s, v) => s + v, 0) / valid.length).toFixed(digits));
    };

    const buildMetric = (
      label: string,
      recentValue: number | null,
      baselineValue: number | null,
      unit: string,
      digits = 1,
      recentNote?: string
    ): CycleComparisonMetric => ({
      label,
      recentValue,
      baselineValue,
      delta:
        recentValue !== null && baselineValue !== null
          ? Number((recentValue - baselineValue).toFixed(digits))
          : null,
      unit,
      recentNote,
    });

    const elapsedDaysInRecent =
      recentCycle.lengthDays === null
        ? Math.max(1, diffDaysISO(recentCycle.startDate, endDate) + 1)
        : undefined;

    const baselineLengthAvg = meanNullable(
      baselinePool.map((c) => c.lengthDays),
      1
    );
    const baselineBleedDaysAvg = meanNullable(
      baselinePool.map((c) => c.bleedDurationDays),
      1
    );
    const baselineBleedMlAvg = meanNullable(
      baselinePool.map((c) => c.totalBleedMl),
      0
    );
    const baselinePainAvg = meanNullable(
      baselinePool.map((c) => c.avgPainSeverity ?? null),
      1
    );
    const baselineMoodAvg = meanNullable(
      baselinePool.map((c) => c.avgDrspMean ?? null),
      2
    );

    cycleComparison = {
      recentCycleNumber: recentCycle.cycleNumber,
      recentStartDate: recentCycle.startDate,
      isRecentInProgress: recentCycle.lengthDays === null,
      baselineCycleNumbers: baselinePool.map((c) => c.cycleNumber),
      baselineCycleCount: baselinePool.length,
      hasFullThreeCycleBaseline: baselinePool.length >= 3,
      cycleLength: buildMetric(
        'Cycle Length',
        recentCycle.lengthDays,
        baselineLengthAvg,
        'd',
        1,
        recentCycle.lengthDays === null
          ? `In progress (${elapsedDaysInRecent}d elapsed)`
          : undefined
      ),
      bleedDuration: buildMetric(
        'Bleed Duration',
        recentCycle.bleedDurationDays,
        baselineBleedDaysAvg,
        'd',
        1
      ),
      bleedVolume: buildMetric(
        'Bleed Volume',
        recentCycle.totalBleedMl,
        baselineBleedMlAvg,
        'mL',
        0
      ),
      avgPelvicPain: buildMetric(
        'Avg Pelvic Pain',
        recentCycle.avgPainSeverity ?? null,
        baselinePainAvg,
        '/10',
        1
      ),
      avgMoodDrsp: buildMetric(
        'Avg Mood (DRSP)',
        recentCycle.avgDrspMean ?? null,
        baselineMoodAvg,
        '/6',
        2
      ),
    };
  }

  // Aggregate cycle length & regularity
  const completedLengths = cycles
    .map((c) => c.lengthDays)
    .filter((len): len is number => len !== null);

  const avgCycleLengthDays =
    completedLengths.length > 0
      ? Number((completedLengths.reduce((a, b) => a + b, 0) / completedLengths.length).toFixed(1))
      : null;
  const minCycleLengthDays =
    completedLengths.length > 0 ? Math.min(...completedLengths) : null;
  const maxCycleLengthDays =
    completedLengths.length > 0 ? Math.max(...completedLengths) : null;
  const cycleVariationDays =
    minCycleLengthDays !== null && maxCycleLengthDays !== null
      ? maxCycleLengthDays - minCycleLengthDays
      : null;
  const isIrregularCycleFlag =
    cycleVariationDays !== null && completedLengths.length >= 2 && cycleVariationDays > 8;

  // Bleed duration
  const bleedDurations = cycles.map((c) => c.bleedDurationDays).filter((d) => d > 0);
  const avgBleedDurationDays =
    bleedDurations.length > 0
      ? Number((bleedDurations.reduce((a, b) => a + b, 0) / bleedDurations.length).toFixed(1))
      : null;
  const maxBleedDurationDays =
    bleedDurations.length > 0 ? Math.max(...bleedDurations) : null;
  const isProlongedBleedFlag =
    maxBleedDurationDays !== null && maxBleedDurationDays > 8;

  // Heavy Menstrual Bleeding (HMB)
  const cycleBleeds = cycles.map((c) => c.totalBleedMl);
  const avgCycleBleedMl =
    cycleBleeds.length > 0
      ? Math.round(cycleBleeds.reduce((a, b) => a + b, 0) / cycleBleeds.length)
      : null;
  const maxCycleBleedMl = cycleBleeds.length > 0 ? Math.max(...cycleBleeds) : null;
  const hasHighVolumeCycle = cycles.some((c) => c.totalBleedMl > 80);
  const hasMultiDayLargeClots = cycles.some((c) => c.largeClotDays >= 2);
  const isHmbFlag = hasHighVolumeCycle || hasMultiDayLargeClots;
  const hmbReasons: string[] = [];
  if (hasHighVolumeCycle) hmbReasons.push('cycle loss > 80 mL');
  if (hasMultiDayLargeClots) hmbReasons.push('clots > 2.5 cm across multiple days');
  const hmbReason = hmbReasons.length > 0 ? hmbReasons.join(' and ') : null;

  // Combined Abnormal Uterine Bleeding (FIGO AUB-IMB / PALM-COEIN — Heavy & Irregular / Intermenstrual)
  let totalLargeClotDays = 0;
  let intermenstrualDaysCount = 0;
  let postcoitalDaysCount = 0;
  let unscheduledEventDaysCount = 0;
  for (const d of loggedDates) {
    const b = logsRecord[d].bleeding;
    const isIntermenstrualDay = b.bleedingContext === 'intermenstrual' || b.intermenstrual;
    if (b.largeClots) totalLargeClotDays++;
    if (isIntermenstrualDay) intermenstrualDaysCount++;
    if (b.postcoital) postcoitalDaysCount++;
    if (isIntermenstrualDay || b.postcoital) unscheduledEventDaysCount++;
  }

  const unscheduledBleedDays: UnscheduledBleedDay[] = [];
  for (const day of annotatedDays) {
    if (!hasAnyLoggedData(day.log)) continue;
    const b = day.log.bleeding;
    const isIntermenstrualDay = b.bleedingContext === 'intermenstrual' || b.intermenstrual;
    if (isIntermenstrualDay) {
      unscheduledBleedDays.push({
        date: day.date,
        cycleNumber: day.cycleNumber,
        cycleDay: day.cycleDay,
        bleedMl: day.bleedMl,
      });
    }
  }

  const peakTotalUterineMl = cycles.reduce(
    (max, c) => Math.max(max, c.totalBleedMl + c.unscheduledBleedMl),
    0
  );
  const aubHeavyReasons: string[] = [];
  if (hasHighVolumeCycle) {
    aubHeavyReasons.push(`cycle loss > 80 mL (peak ${maxCycleBleedMl ?? 0} mL)`);
  } else if (peakTotalUterineMl > 80) {
    aubHeavyReasons.push(
      `combined menstrual + unscheduled loss > 80 mL (peak ${peakTotalUterineMl} mL)`
    );
  }
  if (totalLargeClotDays >= 1) {
    aubHeavyReasons.push(`large clots > 2.5 cm (${totalLargeClotDays}d)`);
  }
  if (isProlongedBleedFlag) {
    aubHeavyReasons.push(`continuous bleed duration > 8 days (max ${maxBleedDurationDays}d)`);
  }

  const aubIrregularReasons: string[] = [];
  if (minCycleLengthDays !== null && minCycleLengthDays < 21) {
    aubIrregularReasons.push(`frequent cycle < 21 days (min ${minCycleLengthDays}d)`);
  }
  if (
    cycleVariationDays !== null &&
    completedLengths.length >= 2 &&
    cycleVariationDays > 9
  ) {
    aubIrregularReasons.push(`cycle-to-cycle variation ${cycleVariationDays} days (> 9 days)`);
  }
  if (unscheduledEventDaysCount >= 2) {
    const parts: string[] = [];
    if (intermenstrualDaysCount > 0) {
      parts.push(`intermenstrual/unscheduled bleeding (${intermenstrualDaysCount}d)`);
    }
    if (postcoitalDaysCount > 0) {
      parts.push(`postcoital bleeding (${postcoitalDaysCount}d)`);
    }
    aubIrregularReasons.push(`recurring ${parts.join(' & ')}`);
  }

  const isAubCombinedFlag =
    aubHeavyReasons.length > 0 && aubIrregularReasons.length > 0;

  // PMDD Luteal Pattern (2+ consecutive cycles)
  let maxConsecutivePmdd = 0;
  let currentStreak = 0;
  for (const c of cycles) {
    if (c.pmddCycleCriteriaMet) {
      currentStreak++;
      maxConsecutivePmdd = Math.max(maxConsecutivePmdd, currentStreak);
    } else if (c.lutealDrspMean !== null && c.earlyBleedDrspMean !== null) {
      currentStreak = 0;
    }
  }
  const isPmddPatternFlag = maxConsecutivePmdd >= 2;

  // Post-Bleed Flare Pattern (2+ consecutive cycles)
  let maxConsecutivePostBleed = 0;
  let postBleedStreak = 0;
  for (const c of cycles) {
    if (c.postBleedCycleCriteriaMet) {
      postBleedStreak++;
      maxConsecutivePostBleed = Math.max(maxConsecutivePostBleed, postBleedStreak);
    } else if (c.postBleedCompositeScore !== null) {
      postBleedStreak = 0;
    }
  }
  const isPostBleedPatternFlag = maxConsecutivePostBleed >= 2;

  const pbCycleComposites = cycles
    .map((c) => c.postBleedCompositeScore)
    .filter((v): v is number => v !== null);
  const pbCycleBaselines = cycles
    .map((c) => c.follicularBaselineScore)
    .filter((v): v is number => v !== null);
  const pbCycleMoods = cycles
    .map((c) => c.postBleedDrspMean)
    .filter((v): v is number => v !== null);
  const pbCyclePhysicals = cycles
    .map((c) => c.postBleedPhysicalScore)
    .filter((v): v is number => v !== null);

  const postBleedAvgScore =
    pbCycleComposites.length > 0
      ? Number(
          (pbCycleComposites.reduce((a, b) => a + b, 0) / pbCycleComposites.length).toFixed(2)
        )
      : null;
  const postBleedBaselineScore =
    pbCycleBaselines.length > 0
      ? Number(
          (pbCycleBaselines.reduce((a, b) => a + b, 0) / pbCycleBaselines.length).toFixed(2)
        )
      : null;
  const postBleedAvgMoodScore =
    pbCycleMoods.length > 0
      ? Number((pbCycleMoods.reduce((a, b) => a + b, 0) / pbCycleMoods.length).toFixed(2))
      : null;
  const postBleedAvgPhysicalScore =
    pbCyclePhysicals.length > 0
      ? Number(
          (pbCyclePhysicals.reduce((a, b) => a + b, 0) / pbCyclePhysicals.length).toFixed(2)
        )
      : null;

  let pbExhaustionCount = 0;
  let pbDizzinessCount = 0;
  let pbHeadacheCount = 0;
  for (const d of annotatedDays) {
    if (!d.isPostBleedWindow) continue;
    if (d.log.pain.postBleedExhaustion) pbExhaustionCount++;
    if (d.log.pain.dizzinessLightheadedness) pbDizzinessCount++;
    if (d.log.pain.estrogenSurgeHeadache) pbHeadacheCount++;
  }
  const postBleedTopSymptoms: string[] = [];
  if (pbExhaustionCount > 0) {
    postBleedTopSymptoms.push(`${POST_BLEED_SYMPTOM_LABELS.postBleedExhaustion} (${pbExhaustionCount}d)`);
  }
  if (pbDizzinessCount > 0) {
    postBleedTopSymptoms.push(`${POST_BLEED_SYMPTOM_LABELS.dizzinessLightheadedness} (${pbDizzinessCount}d)`);
  }
  if (pbHeadacheCount > 0) {
    postBleedTopSymptoms.push(`${POST_BLEED_SYMPTOM_LABELS.estrogenSurgeHeadache} (${pbHeadacheCount}d)`);
  }

  // Hormonal & Cycle Clues Aggregation
  const clueMap: Partial<Record<HormonalCycleClue, number>> = {};
  let lutealSleepDisruptionCount = 0;
  for (const day of annotatedDays) {
    for (const clue of day.log.hormonalClues ?? []) {
      clueMap[clue] = (clueMap[clue] || 0) + 1;
    }
    if (day.phase === 'Luteal') {
      const noteLower = (day.log.journalNotes ?? '').toLowerCase();
      if (
        noteLower.includes('sleep') ||
        noteLower.includes('insomnia') ||
        noteLower.includes('night sweat')
      ) {
        lutealSleepDisruptionCount++;
      }
    }
  }

  const hormonalClueCounts = (Object.entries(clueMap) as [HormonalCycleClue, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([clue, count]) => ({ clue, count }));

  const hyperandrogenismCount = clueMap.hyperandrogenism ?? 0;
  const metabolicFatigueCount = clueMap.metabolic_fatigue ?? 0;
  const hotFlashesCount = clueMap.vasomotor_hot_flashes ?? 0;

  // 1. PMOS (formerly PCOS) — Polyendocrine Metabolic Ovarian Syndrome Pattern Alert
  const pmosReasons: string[] = [];
  if (avgCycleLengthDays !== null && avgCycleLengthDays > 35) {
    pmosReasons.push(`avg cycle length ${avgCycleLengthDays}d (> 35d oligomenorrhea)`);
  }
  if (avgCycleLengthDays !== null && avgCycleLengthDays < 21) {
    pmosReasons.push(`avg cycle length ${avgCycleLengthDays}d (< 21d polymenorrhea)`);
  }
  if (longestBleedFreeIntervalDays > 90) {
    pmosReasons.push(`${longestBleedFreeIntervalDays}d without bleeding (> 90d amenorrhea)`);
  }
  if (isIrregularCycleFlag && (hyperandrogenismCount > 0 || metabolicFatigueCount > 0)) {
    const matchedTags: string[] = [];
    if (hyperandrogenismCount > 0) {
      matchedTags.push(`hyperandrogenic clues (${hyperandrogenismCount}d)`);
    }
    if (metabolicFatigueCount > 0) {
      matchedTags.push(`metabolic fatigue clues (${metabolicFatigueCount}d)`);
    }
    pmosReasons.push(
      `irregular cycles (${cycleVariationDays}d variation) paired with ${matchedTags.join(' & ')}`
    );
  }
  const isPmosPatternFlag = pmosReasons.length > 0;

  // 2. Adenomyosis Cluster Alert
  const adenomyosisCyclesCount = cycles.filter((c) => c.adenomyosisCycleMet).length;
  const isAdenomyosisClusterFlag = adenomyosisCyclesCount >= 1;

  // 3. Perimenopause / Cycle Variability Alert
  const consecutiveCycleDeltas: number[] = [];
  for (let i = 1; i < completedLengths.length; i++) {
    consecutiveCycleDeltas.push(Math.abs(completedLengths[i] - completedLengths[i - 1]));
  }
  const maxConsecutiveDelta =
    consecutiveCycleDeltas.length > 0 ? Math.max(...consecutiveCycleDeltas) : 0;

  const perimenopauseReasons: string[] = [];
  const hasThreeCompletedFluctuation =
    completedLengths.length >= 3 && maxConsecutiveDelta >= 7;
  const hasThreeCyclesWithVasomotorOrSleep =
    cycles.length >= 3 &&
    maxConsecutiveDelta >= 7 &&
    (hotFlashesCount > 0 || lutealSleepDisruptionCount >= 2);

  if (hasThreeCompletedFluctuation || hasThreeCyclesWithVasomotorOrSleep) {
    perimenopauseReasons.push(
      `consecutive cycle length shift up to ${maxConsecutiveDelta} days across ${cycles.length} cycles`
    );
    if (hotFlashesCount > 0) {
      perimenopauseReasons.push(`Hot Flashes / Night Sweats (${hotFlashesCount}d)`);
    }
    if (lutealSleepDisruptionCount >= 2) {
      perimenopauseReasons.push(`luteal sleep disruption (${lutealSleepDisruptionCount}d)`);
    }
  }
  const isPerimenopauseVariabilityFlag = perimenopauseReasons.length > 0;

  // 4. Catamenial (Menstrual) Migraine Correlation
  const isCatamenialMigraineFlag = catamenialMigraineCyclesCount >= 2;

  // Endometriosis Symptom Cluster (strictly evaluated from pelvic severity + pelvic symptoms)
  let endoHighPainDaysCount = 0;
  let bowelPainCount = 0;
  let urinaryPainCount = 0;
  let dyspareuniaCount = 0;
  const zoneCounts: Record<PelvicPainZone, number> = {
    llq: 0,
    rlq: 0,
    suprapubic: 0,
    lower_back: 0,
    thighs: 0,
  };

  for (const d of loggedDates) {
    const log = logsRecord[d];
    if (log.pain.severity >= 7 && log.pain.functionalImpact >= 2) {
      endoHighPainDaysCount++;
    }
    if (log.pain.painfulBowelMovement) bowelPainCount++;
    if (log.pain.painfulUrination) urinaryPainCount++;
    if (log.pain.dyspareunia) dyspareuniaCount++;
    const dayZones =
      log.pain.zones.length > 0
        ? log.pain.zones
        : Array.from(new Set((log.pain.pelvicPainPins ?? []).map((pin) => pin.pelvicZone)));
    for (const z of dayZones) {
      zoneCounts[z] = (zoneCounts[z] || 0) + 1;
    }
  }

  const endoCyclicalSymptoms: string[] = [];
  if (bowelPainCount > 0) endoCyclicalSymptoms.push(`Painful bowel movement (${bowelPainCount}d)`);
  if (urinaryPainCount > 0) endoCyclicalSymptoms.push(`Painful urination (${urinaryPainCount}d)`);
  if (dyspareuniaCount > 0) endoCyclicalSymptoms.push(`Dyspareunia (${dyspareuniaCount}d)`);

  const isEndometriosisClusterFlag =
    endoHighPainDaysCount >= 2 && endoCyclicalSymptoms.length >= 1;

  const topPainZones = (Object.entries(zoneCounts) as [PelvicPainZone, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([zone, count]) => ({ zone, count }));

  // Systemic / General Pain Flare Cycle Correlation + WPI Body Zones & SF-MPQ Qualities
  let systemicFlareDaysCount = 0;
  const flareCounts: Partial<Record<SystemicFlareType, number>> = {};
  const bodyZoneCounts: Partial<Record<SystemicPainZone, number>> = {};
  const painQualityCounts: Partial<Record<PainQualityType, number>> = {};
  const phaseBuckets: Record<CyclePhase, { days: number; severitySum: number }> = {
    Menstrual: { days: 0, severitySum: 0 },
    Follicular: { days: 0, severitySum: 0 },
    Ovulatory: { days: 0, severitySum: 0 },
    Luteal: { days: 0, severitySum: 0 },
    Unclassified: { days: 0, severitySum: 0 },
  };

  for (const day of annotatedDays) {
    const flares = day.log.pain.systemicFlares ?? [];
    const sysSev = day.log.pain.systemicSeverity ?? 0;
    const pins = day.log.pain.systemicPainPins ?? [];
    const rawBodyZones = day.log.pain.systemicPainZones ?? [];
    const bodyZones =
      rawBodyZones.length > 0
        ? rawBodyZones
        : Array.from(new Set(pins.map((pin) => pin.wpiZone)));
    const rawQualities = day.log.pain.painQualities ?? [];
    const qualities =
      rawQualities.length > 0
        ? rawQualities
        : Array.from(new Set(pins.flatMap((pin) => pin.qualities)));

    for (const bz of bodyZones) {
      bodyZoneCounts[bz] = (bodyZoneCounts[bz] || 0) + 1;
    }
    for (const pq of qualities) {
      painQualityCounts[pq] = (painQualityCounts[pq] || 0) + 1;
    }

    if (flares.length > 0 || sysSev > 0 || bodyZones.length > 0 || pins.length > 0) {
      systemicFlareDaysCount++;
      for (const fl of flares) {
        flareCounts[fl] = (flareCounts[fl] || 0) + 1;
      }
      const bucket = phaseBuckets[day.phase];
      bucket.days++;
      bucket.severitySum += sysSev;
    }
  }

  const systemicFlareByPhase: SystemicPhaseStat[] = (
    ['Menstrual', 'Follicular', 'Ovulatory', 'Luteal'] as CyclePhase[]
  )
    .map((phase) => {
      const b = phaseBuckets[phase];
      return {
        phase,
        days: b.days,
        avgSeverity: b.days > 0 ? Number((b.severitySum / b.days).toFixed(1)) : 0,
      };
    })
    .filter((stat) => stat.days > 0);

  const systemicTopFlares = (Object.entries(flareCounts) as [SystemicFlareType, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([flare, count]) => ({ flare, count }));

  const topSystemicBodyZones = (
    Object.entries(bodyZoneCounts) as [SystemicPainZone, number][]
  )
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([zone, count]) => ({ zone, count }));

  const topPainQualities = (
    Object.entries(painQualityCounts) as [PainQualityType, number][]
  )
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([quality, count]) => ({ quality, count }));

  let systemicPhaseCorrelationNote: string | null = null;
  if (systemicFlareDaysCount > 0) {
    const menstrualStat = systemicFlareByPhase.find((p) => p.phase === 'Menstrual');
    const lutealStat = systemicFlareByPhase.find((p) => p.phase === 'Luteal');
    const follicularStat = systemicFlareByPhase.find((p) => p.phase === 'Follicular');
    const peakPhase = [...systemicFlareByPhase].sort(
      (a, b) => b.days * (b.avgSeverity || 1) - a.days * (a.avgSeverity || 1)
    )[0];

    if (
      (menstrualStat && menstrualStat.days >= 2) ||
      (lutealStat && lutealStat.days >= 2)
    ) {
      const folkDays = follicularStat?.days ?? 0;
      const mensDays = menstrualStat?.days ?? 0;
      const lutDays = lutealStat?.days ?? 0;
      if (mensDays + lutDays > folkDays) {
        systemicPhaseCorrelationNote = `Systemic flares cluster in Menstrual (${mensDays}d) & Luteal (${lutDays}d) phases vs Follicular (${folkDays}d).`;
      } else if (peakPhase) {
        systemicPhaseCorrelationNote = `Peak systemic flare burden occurred during ${peakPhase.phase} phase (${peakPhase.days}d, avg ${peakPhase.avgSeverity}/10).`;
      }
    } else if (peakPhase) {
      systemicPhaseCorrelationNote = `Systemic flares observed primarily in ${peakPhase.phase} phase (${peakPhase.days}d, avg ${peakPhase.avgSeverity}/10).`;
    }
  }

  // Medication efficacy summary + Breakthrough / As-Needed Rescue Dose frequency
  const medMap = new Map<
    string,
    {
      dosages: Set<string>;
      categories: Set<TreatmentCategory>;
      routes: Set<TreatmentRoute>;
      totalLogs: number;
      dailyCount: number;
      prnCount: number;
      yes: number;
      partially: number;
      no: number;
      tooSoon: number;
    }
  >();

  let prnRescueDaysCount = 0;
  let prnRescueTotalDoses = 0;
  const timestampedDoses: TimestampedDoseRecord[] = [];
  const annotatedByDate = new Map(annotatedDays.map((d) => [d.date, d]));

  for (const d of loggedDates) {
    const log = logsRecord[d];
    const ann = annotatedByDate.get(d);
    const dayMeds = getNormalizedDayMedications(log);
    let dayHasPrn = false;
    for (const m of dayMeds) {
      const key = m.name.trim();
      if (!key) continue;
      const isBreakthrough =
        m.isBreakthrough === true || m.regimenType === 'prn' || m.category === 'as_needed';
      const category = m.category ?? (isBreakthrough ? 'as_needed' : 'prescription');
      const route = resolveTreatmentRoute({
        route: m.route,
        category,
        dosageUnit: m.dosageUnit,
        name: key,
      });
      if (isBreakthrough) {
        dayHasPrn = true;
        prnRescueTotalDoses++;
      }

      timestampedDoses.push({
        id: m.id,
        date: d,
        cycleDay: ann?.cycleDay ?? null,
        phase: ann?.phase ?? 'Unclassified',
        painSeverity: log.pain.severity,
        systemicSeverity: log.pain.systemicSeverity ?? 0,
        medicationName: key,
        dosageMg: m.dosageMg.trim(),
        dosageAmount: m.dosageAmount,
        dosageUnit: m.dosageUnit,
        quantity: normalizeMedicationQuantity(m.quantity),
        category,
        route,
        cadence: m.cadence,
        intervalHours: m.intervalHours,
        intervalDays: m.intervalDays,
        cycleDays: m.cycleDays,
        timestamp: m.timestamp,
        isBreakthrough,
        relief: m.relief,
      });

      if (!medMap.has(key)) {
        medMap.set(key, {
          dosages: new Set(),
          categories: new Set(),
          routes: new Set(),
          totalLogs: 0,
          dailyCount: 0,
          prnCount: 0,
          yes: 0,
          partially: 0,
          no: 0,
          tooSoon: 0,
        });
      }
      const entry = medMap.get(key)!;
      const formattedDoseForRow = formatDoseSummaryWithQuantity(m).trim();
      if (formattedDoseForRow) entry.dosages.add(formattedDoseForRow);
      entry.categories.add(category);
      entry.routes.add(route);
      entry.totalLogs++;
      if (isBreakthrough) entry.prnCount++;
      else entry.dailyCount++;

      if (m.relief === 'yes') entry.yes++;
      else if (m.relief === 'partially') entry.partially++;
      else if (m.relief === 'no') entry.no++;
      else entry.tooSoon++;
    }
    if (dayHasPrn) prnRescueDaysCount++;
  }

  timestampedDoses.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const ta = parseDoseTimestampMs(a.timestamp, a.date) ?? 0;
    const tb = parseDoseTimestampMs(b.timestamp, b.date) ?? 0;
    return ta - tb;
  });

  const avgPrnRescueDaysPerCycle =
    cycles.length > 0
      ? Number((prnRescueDaysCount / cycles.length).toFixed(1))
      : null;

  const medicationEfficacy: MedicationEfficacyRow[] = Array.from(medMap.entries())
    .map(([name, stats]) => {
      const ratedCount = stats.yes + stats.partially + stats.no;
      const avgReliefScore =
        ratedCount > 0
          ? Math.round(((stats.yes * 1 + stats.partially * 0.5) / ratedCount) * 100)
          : null;
      return {
        name,
        dosages: Array.from(stats.dosages),
        categories: Array.from(stats.categories),
        routes: Array.from(stats.routes),
        totalLogs: stats.totalLogs,
        dailyCount: stats.dailyCount,
        prnCount: stats.prnCount,
        yesCount: stats.yes,
        partiallyCount: stats.partially,
        noCount: stats.no,
        tooSoonCount: stats.tooSoon,
        ratedCount,
        avgReliefScore,
        reliefRank: 0,
      };
    })
    .sort((a, b) => {
      if (a.avgReliefScore !== null && b.avgReliefScore === null) return -1;
      if (a.avgReliefScore === null && b.avgReliefScore !== null) return 1;
      if (a.avgReliefScore !== null && b.avgReliefScore !== null && b.avgReliefScore !== a.avgReliefScore) {
        return b.avgReliefScore - a.avgReliefScore;
      }
      if (b.ratedCount !== a.ratedCount) return b.ratedCount - a.ratedCount;
      if (b.totalLogs !== a.totalLogs) return b.totalLogs - a.totalLogs;
      return a.name.localeCompare(b.name);
    })
    .map((row, idx) => ({
      ...row,
      reliefRank: idx + 1,
    }));

  // Weight Trends & Cycle-Linked Fluid Pattern Summary
  const rawWeightRows: {
    date: string;
    weightKg: number;
    cyclePhase: CyclePhase;
    cycleDay: number | null;
    symptoms: string[];
    hasBloatOrFlare: boolean;
  }[] = [];

  for (const d of loggedDates) {
    const log = logsRecord[d];
    if (
      !log ||
      typeof log.weightKg !== 'number' ||
      !Number.isFinite(log.weightKg) ||
      log.weightKg <= 0
    ) {
      continue;
    }
    const ann = annotatedByDate.get(d);
    const symptoms: string[] = [];
    const hasPelvicHeaviness = Boolean(log.hormonalClues?.includes('pelvic_heaviness'));
    const hasBowelPain = Boolean(log.pain.painfulBowelMovement);
    const notesLower = (log.journalNotes ?? '').toLowerCase();
    const hasBloatNote =
      /\b(bloat|bloated|bloating|constipat|swelling|water\s*retention|fluid\s*retention)\b/i.test(
        notesLower
      );
    const hasPelvicFlare = log.pain.severity >= 5;
    const hasSystemicFlare =
      Boolean(log.pain.systemicFlareActive) ||
      (log.pain.systemicSeverity ?? 0) >= 5 ||
      (log.pain.systemicFlares?.length ?? 0) > 0;

    if (hasPelvicHeaviness) symptoms.push('Bloating / pelvic heaviness');
    if (hasBowelPain) symptoms.push('Constipation / bowel pain');
    if (hasBloatNote && !hasPelvicHeaviness) symptoms.push('Bloating / GI note');
    if (hasPelvicFlare) symptoms.push(`Pelvic pain ${log.pain.severity}/10`);
    if (hasSystemicFlare) symptoms.push('Systemic flare');
    if ((ann?.bleedMl ?? 0) > 0) symptoms.push('Bleeding day');

    const hasBloatOrFlare =
      hasPelvicHeaviness ||
      hasBowelPain ||
      hasBloatNote ||
      hasPelvicFlare ||
      hasSystemicFlare;

    rawWeightRows.push({
      date: d,
      weightKg: Number(log.weightKg.toFixed(2)),
      cyclePhase: ann?.phase ?? 'Unclassified',
      cycleDay: ann?.cycleDay ?? null,
      symptoms,
      hasBloatOrFlare,
    });
  }

  const weightPoints: WeightTrendPoint[] = rawWeightRows.map((row, idx) => {
    let sum = 0;
    let count = 0;
    for (let j = idx; j >= 0; j--) {
      if (diffDaysISO(rawWeightRows[j].date, row.date) <= 6) {
        sum += rawWeightRows[j].weightKg;
        count++;
      } else {
        break;
      }
    }
    return {
      date: row.date,
      weightKg: row.weightKg,
      rolling7dAvgKg: Number((sum / Math.max(1, count)).toFixed(2)),
      cyclePhase: row.cyclePhase,
      cycleDay: row.cycleDay,
      symptoms: row.symptoms,
      hasBloatOrFlare: row.hasBloatOrFlare,
    };
  });

  const weightTotalEntries = weightPoints.length;
  const latestWeightPoint =
    weightTotalEntries > 0 ? weightPoints[weightTotalEntries - 1] : null;
  const overallWeightMeanKg =
    weightTotalEntries > 0
      ? weightPoints.reduce((acc, p) => acc + p.weightKg, 0) / weightTotalEntries
      : null;

  const weightMinKg =
    weightTotalEntries > 0
      ? Math.min(...weightPoints.map((p) => p.weightKg))
      : null;
  const weightMaxKg =
    weightTotalEntries > 0
      ? Math.max(...weightPoints.map((p) => p.weightKg))
      : null;

  const phaseWeightBuckets: Record<CyclePhase, number[]> = {
    Menstrual: [],
    Follicular: [],
    Ovulatory: [],
    Luteal: [],
    Unclassified: [],
  };
  for (const pt of weightPoints) {
    phaseWeightBuckets[pt.cyclePhase].push(pt.weightKg);
  }

  const follicularVals = phaseWeightBuckets.Follicular;
  const follicularAvgKg =
    follicularVals.length > 0
      ? follicularVals.reduce((s, v) => s + v, 0) / follicularVals.length
      : null;

  const phaseOrder: CyclePhase[] = [
    'Menstrual',
    'Follicular',
    'Ovulatory',
    'Luteal',
    'Unclassified',
  ];
  const weightPhaseAverages: WeightPhaseStat[] = phaseOrder
    .map((phase) => {
      const vals = phaseWeightBuckets[phase];
      if (vals.length === 0) return null;
      const avgKg = vals.reduce((s, v) => s + v, 0) / vals.length;
      const baseline =
        follicularAvgKg !== null ? follicularAvgKg : overallWeightMeanKg;
      return {
        phase,
        count: vals.length,
        avgKg: Number(avgKg.toFixed(2)),
        deltaFromBaselineKg:
          baseline !== null && phase !== 'Follicular'
            ? Number((avgKg - baseline).toFixed(2))
            : null,
      };
    })
    .filter((item): item is WeightPhaseStat => item !== null);

  const lutealBucket = phaseWeightBuckets.Luteal;
  let lutealDeltaKg: number | null = null;
  if (lutealBucket.length > 0) {
    const lutealAvgKg =
      lutealBucket.reduce((s, v) => s + v, 0) / lutealBucket.length;
    if (follicularAvgKg !== null) {
      lutealDeltaKg = Number((lutealAvgKg - follicularAvgKg).toFixed(2));
    } else {
      const nonLutealClassified = [
        ...phaseWeightBuckets.Follicular,
        ...phaseWeightBuckets.Ovulatory,
        ...phaseWeightBuckets.Menstrual,
      ];
      if (nonLutealClassified.length > 0) {
        const nonLutealAvg =
          nonLutealClassified.reduce((s, v) => s + v, 0) /
          nonLutealClassified.length;
        lutealDeltaKg = Number((lutealAvgKg - nonLutealAvg).toFixed(2));
      }
    }
  }

  const bloatFlarePoints = weightPoints.filter((p) => p.hasBloatOrFlare);
  const calmPoints = weightPoints.filter((p) => !p.hasBloatOrFlare);
  const bloatingFlareDaysCount = bloatFlarePoints.length;
  const bloatingFlareHigherDaysCount =
    overallWeightMeanKg !== null
      ? bloatFlarePoints.filter(
          (p) =>
            p.weightKg > p.rolling7dAvgKg + 0.1 ||
            p.weightKg >= overallWeightMeanKg + 0.2
        ).length
      : 0;

  let bloatingFlareMeanDeltaKg: number | null = null;
  let bloatingFlareCorrelationNote: string | null = null;
  if (bloatFlarePoints.length > 0 && calmPoints.length > 0) {
    const bloatAvg =
      bloatFlarePoints.reduce((s, p) => s + p.weightKg, 0) /
      bloatFlarePoints.length;
    const calmAvg =
      calmPoints.reduce((s, p) => s + p.weightKg, 0) / calmPoints.length;
    bloatingFlareMeanDeltaKg = Number((bloatAvg - calmAvg).toFixed(2));
    if (bloatingFlareHigherDaysCount > 0) {
      bloatingFlareCorrelationNote = `${bloatingFlareHigherDaysCount} of ${bloatingFlareDaysCount} weight entries logged with bloating, GI strain, or flares sat above baseline.`;
    } else {
      bloatingFlareCorrelationNote = `${bloatingFlareDaysCount} weight ${bloatingFlareDaysCount === 1 ? 'entry' : 'entries'} overlapped with bloating or flare symptoms without upward shift.`;
    }
  } else if (bloatingFlareDaysCount > 0) {
    bloatingFlareCorrelationNote = `${bloatingFlareDaysCount} weight ${bloatingFlareDaysCount === 1 ? 'entry' : 'entries'} logged alongside bloating or pelvic/systemic flare symptoms.`;
  }

  const weightSummary: WeightSummary = {
    totalEntries: weightTotalEntries,
    latestDate: latestWeightPoint?.date ?? null,
    latestWeightKg: latestWeightPoint?.weightKg ?? null,
    rolling7DayAvgKg: latestWeightPoint?.rolling7dAvgKg ?? null,
    minKg: weightMinKg,
    maxKg: weightMaxKg,
    lutealDeltaKg,
    phaseAverages: weightPhaseAverages,
    bloatingFlareDaysCount,
    bloatingFlareHigherDaysCount,
    bloatingFlareMeanDeltaKg,
    bloatingFlareCorrelationNote,
    points: weightPoints,
  };

  return {
    dateRangeStart: startDate,
    dateRangeEnd: endDate,
    totalDaysLogged: loggedDates.length,
    completedCyclesCount: completedLengths.length,
    totalCyclesDetected: cycles.length,
    avgCycleLengthDays,
    minCycleLengthDays,
    maxCycleLengthDays,
    cycleVariationDays,
    isIrregularCycleFlag,
    avgBleedDurationDays,
    maxBleedDurationDays,
    isProlongedBleedFlag,
    avgCycleBleedMl,
    maxCycleBleedMl,
    isHmbFlag,
    hmbReason,
    isAubCombinedFlag,
    aubHeavyReasons,
    aubIrregularReasons,
    intermenstrualDaysCount,
    unscheduledBleedDays,
    postcoitalDaysCount,
    isPmddPatternFlag,
    pmddConsecutiveCycles: maxConsecutivePmdd,
    isPostBleedPatternFlag,
    postBleedConsecutiveCycles: maxConsecutivePostBleed,
    postBleedAvgScore,
    postBleedBaselineScore,
    postBleedAvgMoodScore,
    postBleedAvgPhysicalScore,
    postBleedTopSymptoms,
    isPmosPatternFlag,
    pmosReasons,
    longestBleedFreeIntervalDays,
    isAdenomyosisClusterFlag,
    adenomyosisCyclesCount,
    isPerimenopauseVariabilityFlag,
    perimenopauseReasons,
    consecutiveCycleDeltas,
    isCatamenialMigraineFlag,
    catamenialMigraineCyclesCount,
    hormonalClueCounts,
    isEndometriosisClusterFlag,
    endoHighPainDaysCount,
    endoCyclicalSymptoms,
    topPainZones,
    prnRescueDaysCount,
    prnRescueTotalDoses,
    avgPrnRescueDaysPerCycle,
    systemicFlareDaysCount,
    systemicFlareByPhase,
    systemicTopFlares,
    topSystemicBodyZones,
    topPainQualities,
    systemicPhaseCorrelationNote,
    weightSummary,
    cycles,
    cycleComparison,
    annotatedDays,
    medicationEfficacy,
    timestampedDoses,
  };
}

export type BulkFlowLevel = 'spotting' | 'light' | 'medium' | 'heavy';
export type BulkFlowPattern = 'uniform' | 'taper' | 'irregular';

export interface BulkLogCycleDaysOptions {
  startDate: string;
  endDate: string;
  pattern: BulkFlowPattern;
  uniformFlow: BulkFlowLevel;
  bleedingContext?: BleedingContext;
  includeBaselineCramping: boolean;
  includeSavedRegimen: boolean;
  savedRegimen: SavedRegimenItem[];
}

export const BULK_FLOW_LABELS: Record<BulkFlowLevel, string> = {
  spotting: 'Spotting',
  light: 'Light',
  medium: 'Medium',
  heavy: 'Heavy',
};

export function getFlowLevelForTaperDay(index: number, totalDays: number): BulkFlowLevel {
  if (totalDays <= 1) return 'medium';
  if (totalDays === 2) return index === 0 ? 'medium' : 'light';
  if (totalDays === 3) {
    if (index === 0) return 'medium';
    if (index === 1) return 'heavy';
    return 'light';
  }
  if (totalDays === 4) {
    const map: BulkFlowLevel[] = ['medium', 'heavy', 'light', 'spotting'];
    return map[index] ?? 'spotting';
  }
  if (index === 0) return 'medium';
  if (index === totalDays - 1) return 'spotting';
  const peakEnd = Math.max(1, Math.floor((totalDays - 1) * 0.55));
  return index <= peakEnd ? 'heavy' : 'light';
}

const IRREGULAR_FLOW_SEQUENCE: readonly BulkFlowLevel[] = [
  'light',
  'heavy',
  'spotting',
  'heavy',
  'light',
  'medium',
  'spotting',
  'heavy',
  'medium',
];

export function getFlowLevelForIrregularDay(index: number): BulkFlowLevel {
  return IRREGULAR_FLOW_SEQUENCE[index % IRREGULAR_FLOW_SEQUENCE.length];
}

export function applyFlowLevelToBleedingLog(
  existing: BleedingLog,
  level: BulkFlowLevel
): BleedingLog {
  const base: BleedingLog = {
    ...existing,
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
  };
  switch (level) {
    case 'spotting':
      return { ...base, padsRegular: 1 };
    case 'light':
      return { ...base, padsRegular: 2 };
    case 'medium':
      return { ...base, padsRegular: 2, padsSuper: 1 };
    case 'heavy':
      return { ...base, padsSuper: 3, padsOvernight: 1 };
  }
}

export function buildBulkUpdatedLogs(
  existingLogs: Record<string, DailyLog>,
  options: BulkLogCycleDaysOptions
): { nextLogs: Record<string, DailyLog>; updatedCount: number } {
  const {
    startDate,
    endDate,
    pattern,
    uniformFlow,
    bleedingContext = 'period',
    includeBaselineCramping,
    includeSavedRegimen,
    savedRegimen,
  } = options;
  if (!startDate || !endDate || startDate > endDate) {
    return { nextLogs: existingLogs, updatedCount: 0 };
  }
  const dayCount = diffDaysISO(startDate, endDate) + 1;
  if (dayCount < 1 || dayCount > 21) {
    return { nextLogs: existingLogs, updatedCount: 0 };
  }

  const nowISO = new Date().toISOString();
  const nextLogs: Record<string, DailyLog> = { ...existingLogs };

  for (let i = 0; i < dayCount; i++) {
    const date = addDaysISO(startDate, i);
    const existing = nextLogs[date] ?? createEmptyDailyLog(date);
    const level =
      pattern === 'taper'
        ? getFlowLevelForTaperDay(i, dayCount)
        : pattern === 'irregular'
          ? getFlowLevelForIrregularDay(i)
          : uniformFlow;

    const nextBleeding: BleedingLog = {
      ...applyFlowLevelToBleedingLog(existing.bleeding, level),
      bleedingContext,
      intermenstrual: bleedingContext === 'intermenstrual',
    };
    const nextPain =
      includeBaselineCramping && existing.pain.severity === 0
        ? { ...existing.pain, severity: 4 }
        : existing.pain;

    const nextMeds: LoggedMedication[] = [...getNormalizedDayMedications(existing)];
    if (includeSavedRegimen && savedRegimen.length > 0) {
      for (const item of savedRegimen) {
        const isDaily =
          item.cadence ? item.cadence === 'daily' : item.regimenType === 'daily';
        if (!isDaily) continue;
        const alreadyLogged = nextMeds.some(
          (m) =>
            m.name.trim().toLowerCase() === item.name.trim().toLowerCase() &&
            m.dosageMg.trim().toLowerCase() === item.dosageMg.trim().toLowerCase()
        );
        if (!alreadyLogged) {
          const uniquePart =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? crypto.randomUUID()
              : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
          nextMeds.push({
            id: `med-bulk-${date}-${item.id}-${uniquePart}`,
            name: item.name,
            dosageMg: item.dosageMg,
            dosageAmount: item.dosageAmount,
            dosageUnit: item.dosageUnit,
            quantity: normalizeMedicationQuantity(item.quantity),
            relief: 'too_soon',
            regimenType: item.regimenType,
            isBreakthrough: item.regimenType === 'prn' || item.category === 'as_needed',
            category: item.category ?? 'prescription',
            route: resolveTreatmentRoute({
              route: item.route,
              category: item.category,
              dosageUnit: item.dosageUnit,
              name: item.name,
            }),
            cadence: item.cadence ?? 'daily',
            intervalHours: item.intervalHours,
            intervalDays: item.intervalDays,
            cycleDays: item.cycleDays,
          });
        }
      }
    }

    nextLogs[date] = {
      ...existing,
      bleeding: nextBleeding,
      pain: nextPain,
      medications: nextMeds,
      updatedAt: nowISO,
    };
  }

  return { nextLogs, updatedCount: dayCount };
}

export interface BulkMedicationTemplate {
  key: string;
  name: string;
  dosageMg: string;
  dosageAmount?: string;
  dosageUnit?: DosageUnit;
  quantity?: number;
  regimenType: 'daily' | 'prn';
  category?: TreatmentCategory;
  route?: TreatmentRoute;
  cadence?: TreatmentCadence;
  intervalHours?: number;
  intervalDays?: number;
  cycleDays?: string;
}

export interface BulkLogDosesOptions {
  items: BulkMedicationTemplate[];
  dates: string[];
  doseTimeHHMM?: string;
  relief?: LoggedMedication['relief'];
  skipExistingSameTreatment?: boolean;
}

export interface BulkLogDosesResult {
  nextLogs: Record<string, DailyLog>;
  updatedDaysCount: number;
  addedDosesCount: number;
  skippedDosesCount: number;
}

export function buildBulkMedicationLogs(
  existingLogs: Record<string, DailyLog>,
  options: BulkLogDosesOptions
): BulkLogDosesResult {
  const {
    items,
    dates,
    doseTimeHHMM,
    relief = 'too_soon',
    skipExistingSameTreatment = true,
  } = options;

  const validItems = items.filter((item) => item.name.trim().length > 0);
  const uniqueDates = Array.from(
    new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
  )
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 90);

  if (validItems.length === 0 || uniqueDates.length === 0) {
    return {
      nextLogs: existingLogs,
      updatedDaysCount: 0,
      addedDosesCount: 0,
      skippedDosesCount: 0,
    };
  }

  let parsedHours: number | null = null;
  let parsedMinutes: number | null = null;
  if (doseTimeHHMM && /^\d{2}:\d{2}$/.test(doseTimeHHMM.trim())) {
    const [hh, mm] = doseTimeHHMM.trim().split(':').map(Number);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      parsedHours = hh;
      parsedMinutes = mm;
    }
  }

  const nowISO = new Date().toISOString();
  const nextLogs: Record<string, DailyLog> = { ...existingLogs };
  let updatedDaysCount = 0;
  let addedDosesCount = 0;
  let skippedDosesCount = 0;

  for (const date of uniqueDates) {
    const existing = nextLogs[date] ?? createEmptyDailyLog(date);
    const nextMeds: LoggedMedication[] = [...getNormalizedDayMedications(existing)];
    let addedOnDay = 0;

    for (const item of validItems) {
      const cleanName = item.name.trim();
      const parsed = parseDosageAmountAndUnit(item.dosageMg);
      const amount = (item.dosageAmount ?? parsed.dosageAmount).trim();
      const unit = item.dosageUnit ?? parsed.dosageUnit;
      const dosage = composeDosageString(amount, unit, item.dosageMg);
      const category = resolveTreatmentCategory({
        category: item.category,
        regimenType: item.regimenType,
        route: item.route,
      });
      const route = resolveTreatmentRoute({
        route: item.route,
        category,
        dosageUnit: unit,
        name: cleanName,
      });
      const cadence: TreatmentCadence =
        item.cadence ?? (item.regimenType === 'prn' || category === 'as_needed' ? 'as_needed' : 'daily');
      const isBreakthrough =
        item.regimenType === 'prn' || category === 'as_needed' || cadence === 'as_needed';

      if (skipExistingSameTreatment) {
        const alreadyLogged = nextMeds.some((m) => {
          const mDosage = composeDosageString(m.dosageAmount, m.dosageUnit, m.dosageMg);
          return (
            m.name.trim().toLowerCase() === cleanName.toLowerCase() &&
            mDosage.trim().toLowerCase() === dosage.trim().toLowerCase()
          );
        });
        if (alreadyLogged) {
          skippedDosesCount++;
          continue;
        }
      }

      const uniquePart =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

      const timestamp =
        parsedHours !== null && parsedMinutes !== null
          ? buildTimestampForDate(date, parsedHours, parsedMinutes)
          : undefined;

      nextMeds.push({
        id: `med-bulk-${date}-${uniquePart}`,
        name: cleanName,
        dosageMg: dosage,
        dosageAmount: amount,
        dosageUnit: unit,
        quantity: normalizeMedicationQuantity(item.quantity),
        relief,
        regimenType: isBreakthrough ? 'prn' : 'daily',
        isBreakthrough,
        category,
        route,
        cadence,
        intervalHours: item.intervalHours,
        intervalDays: item.intervalDays,
        cycleDays: item.cycleDays,
        timestamp,
      });
      addedOnDay++;
      addedDosesCount++;
    }

    if (addedOnDay > 0) {
      nextLogs[date] = {
        ...existing,
        medications: nextMeds,
        updatedAt: nowISO,
      };
      updatedDaysCount++;
    }
  }

  return {
    nextLogs,
    updatedDaysCount,
    addedDosesCount,
    skippedDosesCount,
  };
}

