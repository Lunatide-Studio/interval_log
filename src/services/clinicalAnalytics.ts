import {
  AnnotatedDay,
  BleedingContext,
  BleedingLog,
  ClinicalInsightsReport,
  CyclePhase,
  CycleSummary,
  DailyLog,
  DosageUnit,
  HormonalCycleClue,
  LoggedMedication,
  MedicationEfficacyRow,
  PainQualityType,
  PelvicPainZone,
  SavedRegimenItem,
  SystemicFlareType,
  SystemicPainZone,
  SystemicPhaseStat,
  TimestampedDoseRecord,
  TreatmentCadence,
  TreatmentCategory,
  TreatmentRoute,
  UnscheduledBleedDay,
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
  sharp_stabbing: 'Sharp / Stabbing',
  throbbing_pounding: 'Throbbing / Pounding',
  burning: 'Burning',
  shooting_electric: 'Shooting / Electric',
  tingling_numbness: 'Tingling / Numbness',
  tight_spasming: 'Tight / Spasming',
};

export const TREATMENT_CATEGORY_LABELS: Record<TreatmentCategory, string> = {
  prescription: 'Prescription',
  supplement: 'Supplement / Vitamin',
  infusion: 'Infusion / Injection',
  as_needed: 'As Needed',
};

export const TREATMENT_ROUTE_LABELS: Record<TreatmentRoute, string> = {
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
      severity: 0,
      functionalImpact: 0,
      painfulBowelMovement: false,
      painfulUrination: false,
      dyspareunia: false,
      systemicFlares: [],
      systemicSeverity: 0,
      systemicPainZones: [],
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
  const match = /^([0-9]+(?:[.,/][0-9]+)?(?:\s*-\s*[0-9]+(?:[.,][0-9]+)?)?)\s*(mg|mcg|g|ml|iu|units?|patch(?:es)?|drops?)?/i.exec(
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

export function formatCadenceSummary(
  cadence?: TreatmentCadence,
  intervalDays?: number,
  cycleDays?: string
): string {
  if (!cadence) return '';
  if (cadence === 'interval') {
    return intervalDays && intervalDays > 0 ? `Every ${intervalDays} days` : 'Every X days';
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

export function resolveTreatmentRoute(item: {
  route?: TreatmentRoute;
  category?: TreatmentCategory;
}): TreatmentRoute {
  if (item.route) return item.route;
  if (item.category === 'infusion') return 'infusion';
  return 'oral';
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
          route: 'oral',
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
      const route = resolveTreatmentRoute({ route: item.route, category });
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
          relief: item.relief ?? 'too_soon',
          regimenType,
          timestamp: item.timestamp,
          isBreakthrough,
          category,
          route,
          cadence,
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
      const route = resolveTreatmentRoute({ route: entry.route, category });
      const cadence: TreatmentCadence =
        entry.cadence ?? (isBreakthrough ? 'as_needed' : 'daily');

      result.push({
        id,
        name,
        dosageMg,
        dosageAmount,
        dosageUnit,
        relief: entry.relief ?? 'too_soon',
        regimenType,
        timestamp: entry.timestamp,
        isBreakthrough,
        category,
        route,
        cadence,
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

export function formatTimeSinceDose(timestamp: string, nowMs = Date.now()): string {
  const ms = parseDoseTimestampMs(timestamp);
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

export function hasAnyLoggedData(log: DailyLog): boolean {
  const bleedMl = calculateDailyBleedMl(log.bleeding);
  const hasBleedFlags =
    log.bleeding.largeClots ||
    log.bleeding.intermenstrual ||
    log.bleeding.bleedingContext === 'intermenstrual' ||
    log.bleeding.postcoital;
  const hasPain =
    log.pain.severity > 0 ||
    log.pain.zones.length > 0 ||
    log.pain.functionalImpact > 0 ||
    log.pain.painfulBowelMovement ||
    log.pain.painfulUrination ||
    log.pain.dyspareunia ||
    (log.pain.systemicFlares?.length ?? 0) > 0 ||
    (log.pain.systemicSeverity ?? 0) > 0 ||
    (log.pain.systemicPainZones?.length ?? 0) > 0 ||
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
      cycles: [],
      annotatedDays: [],
      medicationEfficacy: [],
      timestampedDoses: [],
    };
  }

  const startDate = loggedDates[0];
  const endDate = loggedDates[loggedDates.length - 1];
  const totalSpanDays = Math.min(365, diffDaysISO(startDate, endDate) + 1);

  const timeline: { date: string; log: DailyLog; bleedMl: number; isPrimaryBleed: boolean }[] = [];
  for (let i = 0; i < totalSpanDays; i++) {
    const date = addDaysISO(startDate, i);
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
        if (day.log.pain.severity >= 7 && day.log.pain.zones.includes('suprapubic')) {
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
    });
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
    for (const z of log.pain.zones) {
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
    const bodyZones = day.log.pain.systemicPainZones ?? [];
    const qualities = day.log.pain.painQualities ?? [];

    for (const bz of bodyZones) {
      bodyZoneCounts[bz] = (bodyZoneCounts[bz] || 0) + 1;
    }
    for (const pq of qualities) {
      painQualityCounts[pq] = (painQualityCounts[pq] || 0) + 1;
    }

    if (flares.length > 0 || sysSev > 0 || bodyZones.length > 0) {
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
      const route = m.route ?? (category === 'infusion' ? 'infusion' : 'oral');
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
        category,
        route,
        cadence: m.cadence,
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
      if (m.dosageMg.trim()) entry.dosages.add(m.dosageMg.trim());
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
    .map(([name, stats]) => ({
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
    }))
    .sort((a, b) => b.totalLogs - a.totalLogs);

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
    cycles,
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
          nextMeds.push({
            id: `med-bulk-${date}-${item.id}-${Math.random().toString(36).slice(2, 6)}`,
            name: item.name,
            dosageMg: item.dosageMg,
            dosageAmount: item.dosageAmount,
            dosageUnit: item.dosageUnit,
            relief: 'too_soon',
            regimenType: item.regimenType,
            isBreakthrough: item.regimenType === 'prn' || item.category === 'as_needed',
            category: item.category ?? 'prescription',
            route: item.route ?? 'oral',
            cadence: item.cadence ?? 'daily',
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
