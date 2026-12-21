import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Pill,
  RotateCcw,
  SlidersHorizontal,
  Stethoscope,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ClinicalInsightsReport,
  CyclePhase,
  DailyLog,
  FeatureVisibility,
  WeightUnit,
} from '../types/health';
import { DEFAULT_FEATURE_VISIBILITY } from '../data/featureVisibility';
import {
  HORMONAL_CLUE_LABELS,
  PAIN_QUALITY_LABELS,
  PELVIC_ZONE_LABELS,
  SYSTEMIC_BODY_ZONE_LABELS,
  SYSTEMIC_FLARE_LABELS,
  TREATMENT_CATEGORY_LABELS,
  TREATMENT_ROUTE_SHORT_LABELS,
  addDaysISO,
  diffDaysISO,
  formatCycleDayRanges,
  formatDoseSummaryWithQuantity,
  formatDoseTime24h,
  formatLocalDateISO,
  parseISODateLocal,
} from '../services/clinicalAnalytics';
import { InteractiveTimelineChart } from './InteractiveTimelineChart';
import { CycleComparisonChart } from './CycleComparisonChart';
import { WeightTrendsCard } from './WeightTrendsCard';

interface InsightsViewProps {
  report: ClinicalInsightsReport;
  accentHex: string;
  featureVisibility?: FeatureVisibility;
  allLogs?: Record<string, DailyLog>;
  selectedDate?: string;
  preferredWeightUnit?: WeightUnit;
  onChangePreferredWeightUnit?: (unit: WeightUnit) => void;
  onSaveWeightForDate?: (date: string, weightKg: number | undefined) => void;
}

interface PlainPatternSummary {
  id: string;
  title: string;
  summary: string;
}

type InsightsCardId =
  | 'cycle_pattern_overview'
  | 'cycle_overview'
  | 'timeline'
  | 'weight'
  | 'patterns'
  | 'cycles'
  | 'meds'
  | 'clinical';
type ClinicalSubSectionId = 'thresholds' | 'rescue' | 'systemic';

interface InsightsCustomization {
  cardOrder: InsightsCardId[];
  hiddenCards: InsightsCardId[];
  hiddenClinicalSubSections: ClinicalSubSectionId[];
}

const INSIGHTS_PREFS_KEY = 'interval_log_insights_prefs_v1';

const DEFAULT_CARD_ORDER: InsightsCardId[] = [
  'cycle_pattern_overview',
  'cycle_overview',
  'timeline',
  'weight',
  'patterns',
  'cycles',
  'meds',
  'clinical',
];

const CARD_META: Record<
  InsightsCardId,
  { title: string; description: string }
> = {
  cycle_pattern_overview: {
    title: 'Cycle & Pattern Overview',
    description: 'Avg cycle length, bleed duration, blood loss & primary pain region',
  },
  cycle_overview: {
    title: 'Cycle Overview',
    description: 'Phase progress, current cycle day & phase breakdown',
  },
  timeline: {
    title: '90-Day Horizontal Timeline',
    description: 'Daily bleeding, pelvic pain, and mood chart',
  },
  weight: {
    title: 'Weight Trends',
    description: 'Optional body weight, 7-day rolling avg & cycle-linked fluid patterns',
  },
  patterns: {
    title: 'Clinical Pattern Analysis',
    description: 'Plain-language summary of recurring symptom patterns',
  },
  cycles: {
    title: 'Cycle-by-Cycle Breakdown',
    description: 'Start dates, cycle lengths, and bleeding volume table',
  },
  meds: {
    title: 'Medication & Treatment Summary',
    description: 'Symptom relief outcomes across prescriptions, supplements & infusions',
  },
  clinical: {
    title: 'Clinical Screening & Provider Notes',
    description: 'FIGO, DSM-5, ICHD-3, breakthrough dose & flare metrics',
  },
};

const CLINICAL_SUBSECTION_META: {
  id: ClinicalSubSectionId;
  title: string;
  description: string;
}[] = [
  {
    id: 'thresholds',
    title: 'Clinical Screening Thresholds',
    description: 'FIGO, AUB, PMOS, Adenomyosis, PMDD, Migraine & Endo checks',
  },
  {
    id: 'rescue',
    title: 'Breakthrough / As-Needed Medication Frequency',
    description: 'As-needed rescue days, doses, and per-cycle averages',
  },
  {
    id: 'systemic',
    title: 'Systemic Flare & Hormonal Clue Correlation',
    description: 'Phase flare breakdown, WPI body zones, SF-MPQ & clues',
  },
];

function getDefaultCustomization(): InsightsCustomization {
  return {
    cardOrder: [...DEFAULT_CARD_ORDER],
    hiddenCards: [],
    hiddenClinicalSubSections: [],
  };
}

function loadInsightsCustomization(): InsightsCustomization {
  try {
    const raw = window.localStorage.getItem(INSIGHTS_PREFS_KEY);
    if (!raw) return getDefaultCustomization();
    const parsed = JSON.parse(raw) as Partial<InsightsCustomization>;
    const validSet = new Set<InsightsCardId>(DEFAULT_CARD_ORDER);
    const seen = new Set<InsightsCardId>();
    const cardOrder: InsightsCardId[] = [];

    if (Array.isArray(parsed.cardOrder)) {
      for (const id of parsed.cardOrder) {
        if (validSet.has(id as InsightsCardId) && !seen.has(id as InsightsCardId)) {
          seen.add(id as InsightsCardId);
          cardOrder.push(id as InsightsCardId);
        }
      }
    }
    for (const id of DEFAULT_CARD_ORDER) {
      if (!seen.has(id)) {
        if (id === 'cycle_pattern_overview') {
          cardOrder.unshift('cycle_pattern_overview');
          seen.add('cycle_pattern_overview');
          continue;
        }
        if (id === 'cycle_overview') {
          const overviewIdx = cardOrder.indexOf('cycle_pattern_overview');
          if (overviewIdx !== -1) {
            cardOrder.splice(overviewIdx + 1, 0, 'cycle_overview');
          } else {
            cardOrder.unshift('cycle_overview');
          }
          seen.add('cycle_overview');
          continue;
        }
        if (id === 'weight') {
          const timelineIdx = cardOrder.indexOf('timeline');
          if (timelineIdx !== -1) {
            cardOrder.splice(timelineIdx + 1, 0, 'weight');
            seen.add('weight');
            continue;
          }
        }
        cardOrder.push(id);
        seen.add(id);
      }
    }

    const hiddenCards = Array.isArray(parsed.hiddenCards)
      ? parsed.hiddenCards.filter((id): id is InsightsCardId =>
          validSet.has(id as InsightsCardId)
        )
      : [];

    const validSubSet = new Set<ClinicalSubSectionId>(['thresholds', 'rescue', 'systemic']);
    const hiddenClinicalSubSections = Array.isArray(parsed.hiddenClinicalSubSections)
      ? parsed.hiddenClinicalSubSections.filter((id): id is ClinicalSubSectionId =>
          validSubSet.has(id as ClinicalSubSectionId)
        )
      : [];

    return { cardOrder, hiddenCards, hiddenClinicalSubSections };
  } catch {
    return getDefaultCustomization();
  }
}

interface PhaseSegment {
  phase: Exclude<CyclePhase, 'Unclassified'>;
  label: string;
  startDay: number;
  endDay: number;
  days: number;
  color: string;
  softBg: string;
  calendarStart?: string | null;
  calendarEnd?: string | null;
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  report,
  accentHex,
  featureVisibility = DEFAULT_FEATURE_VISIBILITY,
  allLogs = {},
  selectedDate,
  preferredWeightUnit = 'lbs',
  onChangePreferredWeightUnit,
  onSaveWeightForDate,
}) => {
  const weightTrackingEnabled = featureVisibility.journal.weightTracking;
  const [customization, setCustomization] = useState<InsightsCustomization>(() =>
    loadInsightsCustomization()
  );
  const [isCustomizeOpen, setIsCustomizeOpen] = useState<boolean>(false);

  const [hoveredPhase, setHoveredPhase] = useState<Exclude<CyclePhase, 'Unclassified'> | null>(
    null
  );
  const [pinnedPhase, setPinnedPhase] = useState<Exclude<CyclePhase, 'Unclassified'> | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(INSIGHTS_PREFS_KEY, JSON.stringify(customization));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [customization]);

  const plainEnglishPatterns = useMemo<PlainPatternSummary[]>(() => {
    const list: PlainPatternSummary[] = [];

    if (featureVisibility.bleeding.enabled) {
      if (report.isIrregularCycleFlag) {
        list.push({
          id: 'irregular',
          title: 'Variable Cycle Lengths',
          summary: `Your completed cycles varied by ${report.cycleVariationDays ?? 0} days (${report.minCycleLengthDays}–${report.maxCycleLengthDays} day range). Sharing this timeline with your provider can help explore what is driving the variation.`,
        });
      }
      if (report.isProlongedBleedFlag) {
        list.push({
          id: 'prolonged',
          title: 'Longer Bleeding Windows',
          summary: `Your longest logged period lasted ${report.maxBleedDurationDays ?? 0} days (average ${report.avgBleedDurationDays ?? 0} days). Tracking how flow tapers helps a clinician evaluate extended bleeding.`,
        });
      }
      if (report.isHmbFlag) {
        list.push({
          id: 'hmb',
          title: 'Heavier-Than-Usual Flow',
          summary: `Estimated blood loss reached up to ${report.maxCycleBleedMl ?? 0} mL in a cycle (${report.hmbReason}). Bringing this estimate to a visit can help screen for heavy menstrual bleeding or low iron.`,
        });
      }
      if (report.isAubCombinedFlag) {
        list.push({
          id: 'aub-combined',
          title: 'Heavy & Unscheduled Bleeding Pattern (AUB-IMB)',
          summary: `Your logs show both heavy/prolonged bleeding (${report.aubHeavyReasons.join(', ')}) and bleeding outside your regular cycle window (${report.aubIrregularReasons.join(', ')}) — a pattern doctors evaluate as Abnormal Uterine Bleeding (FIGO AUB-IMB).`,
        });
      }
      if (report.unscheduledBleedDays.length > 0) {
        const cycleDays = report.unscheduledBleedDays
          .map((d) => d.cycleDay)
          .filter((cd): cd is number => cd !== null);
        const dayRangesStr = formatCycleDayRanges(cycleDays);
        const count = report.unscheduledBleedDays.length;
        const totalUnscheduledMl = report.unscheduledBleedDays.reduce((sum, d) => sum + d.bleedMl, 0);
        list.push({
          id: 'unscheduled-intermenstrual',
          title: 'Unscheduled / Intermenstrual Bleeding',
          summary: `${count} ${count === 1 ? 'day' : 'days'} of unscheduled bleeding between cycles${
            dayRangesStr
              ? `, occurring on Cycle ${cycleDays.length === 1 ? 'Day' : 'Days'} ${dayRangesStr}`
              : ''
          }${totalUnscheduledMl > 0 ? ` (~${totalUnscheduledMl} mL total)` : ''}. These logs are tracked separately so they do not reset Cycle Day 1.`,
        });
      }
      if (report.isPmosPatternFlag && (featureVisibility.pain.enabled || featureVisibility.journal.hormonalClues)) {
        list.push({
          id: 'pmos',
          title: 'Extended or Irregular Interval Pattern',
          summary: `Your logs show wider gaps or irregular cycle intervals (${report.pmosReasons.join('; ')}), which can reflect hormonal or metabolic shifts worth reviewing with your doctor.`,
        });
      }
      if (report.isAdenomyosisClusterFlag && featureVisibility.pain.enabled) {
        list.push({
          id: 'adenomyosis',
          title: 'Heavy Flow with Deep Central Cramping',
          summary: `Heavier bleeding overlapped with strong lower-center cramping and pelvic heaviness across ${report.adenomyosisCyclesCount} cycle(s).`,
        });
      }
      if (report.isPerimenopauseVariabilityFlag) {
        list.push({
          id: 'perimenopause',
          title: 'Shifting Cycle Timing',
          summary: `Recent cycles shifted noticeably in length (${report.perimenopauseReasons.join('; ')}), a helpful clue to share if you are tracking hormonal transitions.`,
        });
      }
    }
    if (report.isCatamenialMigraineFlag && featureVisibility.pain.enabled && featureVisibility.pain.systemicFlares) {
      list.push({
        id: 'migraine',
        title: 'Period-Linked Headaches',
        summary: `Migraines or headaches showed up consistently around the start of bleeding across ${report.catamenialMigraineCyclesCount} cycles.`,
      });
    }
    if (report.isPmddPatternFlag && featureVisibility.mood.enabled) {
      list.push({
        id: 'pmdd',
        title: 'Pre-Period Mood Shifts',
        summary: `Mood symptoms rose noticeably in the week before your period and eased quickly once bleeding started across ${report.pmddConsecutiveCycles} consecutive cycles.`,
      });
    }
    if (
      report.isPostBleedPatternFlag &&
      featureVisibility.bleeding.enabled &&
      (featureVisibility.mood.enabled ||
        (featureVisibility.pain.enabled && featureVisibility.pain.postBleedSymptoms))
    ) {
      list.push({
        id: 'postbleed',
        title: 'Post-Bleed Energy & Symptom Dip',
        summary: `Fatigue, dizziness, headaches, or mood shifts spiked during the 5 days right after bleeding ended across ${report.postBleedConsecutiveCycles} consecutive cycles. Consider asking your provider about iron/ferritin levels or post-bleed estrogen sensitivity.`,
      });
    }
    if (report.isEndometriosisClusterFlag && featureVisibility.pain.enabled) {
      list.push({
        id: 'endo',
        title: 'High-Impact Pelvic Pain Days',
        summary: `You logged ${report.endoHighPainDaysCount} days of strong pelvic pain affecting daily routines${
          report.endoCyclicalSymptoms.length > 0
            ? `, alongside ${report.endoCyclicalSymptoms.join(', ')}`
            : ''
        }.`,
      });
    }

    return list;
  }, [report, featureVisibility]);

  // Cycle Overview calculation based on recorded cycle history
  const cycleOverview = useMemo(() => {
    const latestCycle =
      report.cycles.length > 0 ? report.cycles[report.cycles.length - 1] : null;
    const referenceCycleLen = Math.max(
      21,
      Math.min(60, Math.round(report.avgCycleLengthDays ?? 28))
    );
    const rawBleedDays = Math.round(
      (latestCycle?.bleedDurationDays || report.avgBleedDurationDays || 5)
    );
    const menstrualLen = Math.min(
      Math.max(1, rawBleedDays),
      Math.max(1, referenceCycleLen - 9)
    );
    const lutealLen = Math.min(
      14,
      Math.max(5, Math.round(referenceCycleLen * 0.45))
    );
    const ovulatoryLen = Math.min(
      3,
      Math.max(2, referenceCycleLen - menstrualLen - lutealLen - 1)
    );
    const follicularLen = Math.max(
      1,
      referenceCycleLen - menstrualLen - ovulatoryLen - lutealLen
    );

    const anchorStart = latestCycle?.startDate ?? null;
    const rawSegments: PhaseSegment[] = [
      {
        phase: 'Menstrual',
        label: 'Menstrual',
        startDay: 1,
        endDay: menstrualLen,
        days: menstrualLen,
        color: '#E11D48',
        softBg: 'rgba(225, 29, 72, 0.14)',
      },
      {
        phase: 'Follicular',
        label: 'Follicular',
        startDay: menstrualLen + 1,
        endDay: menstrualLen + follicularLen,
        days: follicularLen,
        color: '#0D9488',
        softBg: 'rgba(13, 148, 136, 0.14)',
      },
      {
        phase: 'Ovulatory',
        label: 'Ovulatory',
        startDay: menstrualLen + follicularLen + 1,
        endDay: menstrualLen + follicularLen + ovulatoryLen,
        days: ovulatoryLen,
        color: '#D97706',
        softBg: 'rgba(217, 119, 6, 0.15)',
      },
      {
        phase: 'Luteal',
        label: 'Luteal',
        startDay: menstrualLen + follicularLen + ovulatoryLen + 1,
        endDay: referenceCycleLen,
        days: lutealLen,
        color: '#7C3AED',
        softBg: 'rgba(124, 58, 237, 0.14)',
      },
    ];

    const segments: PhaseSegment[] = rawSegments.map((seg) => ({
      ...seg,
      calendarStart: anchorStart ? addDaysISO(anchorStart, seg.startDay - 1) : null,
      calendarEnd: anchorStart ? addDaysISO(anchorStart, seg.endDay - 1) : null,
    }));

    if (!latestCycle) {
      return {
        hasCycleAnchor: false,
        referenceCycleLen,
        currentCycleDay: null as number | null,
        currentPhase: null as Exclude<CyclePhase, 'Unclassified'> | null,
        progressPercent: 0,
        asOfLabel: null as string | null,
        segments,
        isEstimatedLength: report.avgCycleLengthDays === null,
      };
    }

    const todayISO = formatLocalDateISO(new Date());
    const latestAnnotated =
      report.annotatedDays.length > 0
        ? report.annotatedDays[report.annotatedDays.length - 1]
        : null;
    const daysToToday = diffDaysISO(latestCycle.startDate, todayISO) + 1;
    const withinActiveWindow =
      daysToToday >= 1 && daysToToday <= Math.max(45, referenceCycleLen + 14);

    const currentCycleDay = withinActiveWindow
      ? daysToToday
      : latestAnnotated?.cycleDay ?? Math.max(1, latestCycle.bleedDurationDays);

    const asOfLabel = withinActiveWindow
      ? 'Today'
      : latestAnnotated
        ? `As of ${latestAnnotated.date}`
        : `Cycle #${latestCycle.cycleNumber}`;

    let currentPhase: Exclude<CyclePhase, 'Unclassified'> = 'Luteal';
    if (currentCycleDay <= segments[0].endDay) {
      currentPhase = 'Menstrual';
    } else if (currentCycleDay <= segments[1].endDay) {
      currentPhase = 'Follicular';
    } else if (currentCycleDay <= segments[2].endDay) {
      currentPhase = 'Ovulatory';
    } else {
      currentPhase = 'Luteal';
    }

    const progressPercent = Math.min(
      100,
      Math.max(3, Math.round((currentCycleDay / referenceCycleLen) * 100))
    );

    return {
      hasCycleAnchor: true,
      referenceCycleLen,
      currentCycleDay,
      currentPhase,
      progressPercent,
      asOfLabel,
      segments,
      isEstimatedLength: report.avgCycleLengthDays === null,
    };
  }, [report]);

  // Collapsible Accordion States
  const [timelineExpanded, setTimelineExpanded] = useState<boolean>(true);
  const [weightExpanded, setWeightExpanded] = useState<boolean>(true);
  const [patternsExpanded, setPatternsExpanded] = useState<boolean>(
    plainEnglishPatterns.length > 0
  );
  const [cyclesExpanded, setCyclesExpanded] = useState<boolean>(false);
  const [medsExpanded, setMedsExpanded] = useState<boolean>(false);
  const [clinicalExpanded, setClinicalExpanded] = useState<boolean>(false);

  const prefersReducedMotion = useReducedMotion();

  const availableModalCards = useMemo(
    () =>
      customization.cardOrder.filter((cardId) => {
        if (cardId === 'cycle_overview' && !featureVisibility.bleeding.enabled) return false;
        if (cardId === 'weight' && !weightTrackingEnabled) return false;
        if (cardId === 'meds' && !featureVisibility.tabs.meds) return false;
        if (cardId === 'cycles' && !featureVisibility.bleeding.enabled) return false;
        return true;
      }),
    [
      customization.cardOrder,
      weightTrackingEnabled,
      featureVisibility.tabs.meds,
      featureVisibility.bleeding.enabled,
    ]
  );

  const moveCard = (cardId: InsightsCardId, direction: -1 | 1) => {
    setCustomization((prev) => {
      const eligible = prev.cardOrder.filter((id) => {
        if (id === 'cycle_overview' && !featureVisibility.bleeding.enabled) return false;
        if (id === 'weight' && !weightTrackingEnabled) return false;
        if (id === 'meds' && !featureVisibility.tabs.meds) return false;
        if (id === 'cycles' && !featureVisibility.bleeding.enabled) return false;
        return true;
      });
      const currentEligibleIdx = eligible.indexOf(cardId);
      const targetEligibleIdx = currentEligibleIdx + direction;
      if (
        currentEligibleIdx === -1 ||
        targetEligibleIdx < 0 ||
        targetEligibleIdx >= eligible.length
      ) {
        return prev;
      }
      const targetCardId = eligible[targetEligibleIdx];
      const nextOrder = [...prev.cardOrder];
      const indexA = nextOrder.indexOf(cardId);
      const indexB = nextOrder.indexOf(targetCardId);
      if (indexA === -1 || indexB === -1) return prev;
      [nextOrder[indexA], nextOrder[indexB]] = [nextOrder[indexB], nextOrder[indexA]];
      return { ...prev, cardOrder: nextOrder };
    });
  };

  const toggleCardVisibility = (id: InsightsCardId) => {
    setCustomization((prev) => {
      const isHidden = prev.hiddenCards.includes(id);
      return {
        ...prev,
        hiddenCards: isHidden
          ? prev.hiddenCards.filter((item) => item !== id)
          : [...prev.hiddenCards, id],
      };
    });
  };

  const toggleClinicalSubSection = (id: ClinicalSubSectionId) => {
    setCustomization((prev) => {
      const isHidden = prev.hiddenClinicalSubSections.includes(id);
      return {
        ...prev,
        hiddenClinicalSubSections: isHidden
          ? prev.hiddenClinicalSubSections.filter((item) => item !== id)
          : [...prev.hiddenClinicalSubSections, id],
      };
    });
  };

  if (report.totalDaysLogged === 0) {
    return (
      <div className="max-w-lg mx-auto space-y-4">
        <div className="card-surface rounded-2xl p-6 text-center space-y-3">
          <TrendingUp className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            No Pattern Data Logged Yet
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
            Log daily entries across cycles to evaluate interval regularity, estimated blood loss,
            luteal and post-bleed shifts, hormonal clues, and pelvic pain clusters.
          </p>
        </div>

        {weightTrackingEnabled && onSaveWeightForDate && (
          <WeightTrendsCard
            weightSummary={report.weightSummary}
            allLogs={allLogs}
            defaultDate={selectedDate}
            preferredWeightUnit={preferredWeightUnit}
            onChangePreferredWeightUnit={(u) => onChangePreferredWeightUnit?.(u)}
            onSaveWeightForDate={onSaveWeightForDate}
            isExpanded={weightExpanded}
            onToggleExpanded={() => setWeightExpanded((prev) => !prev)}
          />
        )}
      </div>
    );
  }

  const thresholdCards: {
    title: string;
    flagged: boolean;
    summary: string;
    note?: string;
  }[] = [
    {
      title: 'Cycle Regularity (FIGO > 8 days)',
      flagged: report.isIrregularCycleFlag,
      summary:
        report.cycleVariationDays !== null
          ? `Variation: ${report.cycleVariationDays} days (${report.minCycleLengthDays}–${report.maxCycleLengthDays} day range across ${report.completedCyclesCount} completed cycles)`
          : 'Requires 2+ completed cycles to compute variation.',
    },
    {
      title: 'Bleed Duration (> 8 days)',
      flagged: report.isProlongedBleedFlag,
      summary:
        report.maxBleedDurationDays !== null
          ? `Average ${report.avgBleedDurationDays} days · Max ${report.maxBleedDurationDays} days`
          : 'No bleeding episodes recorded yet.',
    },
    {
      title: 'Heavy Menstrual Bleeding (HMB)',
      flagged: report.isHmbFlag,
      summary: report.isHmbFlag
        ? `Threshold met: ${report.hmbReason} (Max cycle loss ${report.maxCycleBleedMl ?? 0} mL)`
        : `Max cycle loss ${report.maxCycleBleedMl ?? 0} mL (below > 80 mL / multi-day large clot threshold)`,
    },
    {
      title: 'Abnormal Uterine Bleeding — Heavy & Irregular / Intermenstrual (FIGO AUB-IMB)',
      flagged: report.isAubCombinedFlag,
      summary: report.isAubCombinedFlag
        ? `Pattern consistent with Abnormal Uterine Bleeding — Heavy & Intermenstrual/Irregular (FIGO AUB-IMB; formerly termed menometrorrhagia) — recommend structural/endocrine evaluation (PALM-COEIN). Heavy/prolonged: ${report.aubHeavyReasons.join('; ')}. Irregular/unscheduled: ${report.aubIrregularReasons.join('; ')}.`
        : 'Not flagged (requires both heavy/prolonged bleeding [> 80 mL, large clots, or > 8d] AND irregular/unscheduled bleeding [cycle < 21d, variation > 9d, or recurring intermenstrual/postcoital bleeding]).',
    },
    {
      title: 'PMOS (formerly PCOS) Pattern',
      flagged: report.isPmosPatternFlag,
      summary: report.isPmosPatternFlag
        ? `Pattern consistent with ovulatory/metabolic dysfunction — evaluate for PMOS (formerly PCOS): ${report.pmosReasons.join('; ')}.`
        : 'Clear (checks avg cycle > 35d, < 21d, > 90d amenorrhea, or irregular cycles with hyperandrogenic/metabolic clues).',
    },
    {
      title: 'Adenomyosis Cluster',
      flagged: report.isAdenomyosisClusterFlag,
      summary: report.isAdenomyosisClusterFlag
        ? `Heavy Menstrual Bleeding paired with severe central/suprapubic pain (>= 7/10) and Pelvic Heaviness / Severe Bloating across ${report.adenomyosisCyclesCount} cycle(s).`
        : 'Not flagged (requires HMB + suprapubic pain >= 7/10 + Pelvic Heaviness during bleeding).',
    },
    {
      title: 'Perimenopause / Cycle Variability',
      flagged: report.isPerimenopauseVariabilityFlag,
      summary: report.isPerimenopauseVariabilityFlag
        ? `Cycle variability detected (${report.perimenopauseReasons.join('; ')}).`
        : 'Clear (monitors consecutive cycle shifts >= 7 days across 3+ cycles, especially with Hot Flashes or luteal sleep disruption).',
    },
    {
      title: 'Catamenial (Menstrual) Migraine',
      flagged: report.isCatamenialMigraineFlag,
      summary: report.isCatamenialMigraineFlag
        ? `Migraine / Headache flares logged in the perimenstrual window (Days -2 to +3) across ${report.catamenialMigraineCyclesCount} cycles.`
        : `${report.catamenialMigraineCyclesCount} cycle(s) with perimenstrual migraine (requires 2+ cycles within Days -2 to +3).`,
    },
    {
      title: 'PMDD Luteal Correlation',
      flagged: report.isPmddPatternFlag,
      summary: report.isPmddPatternFlag
        ? `PMDD Pattern Alert: Luteal DRSP >= 4.0 dropping >= 50% within 3 days of bleeding onset across ${report.pmddConsecutiveCycles} consecutive cycles.`
        : 'Not flagged (requires luteal DRSP >= 4.0 and >= 50% onset drop across 2+ consecutive cycles).',
    },
    {
      title: 'Post-Bleed Flare Pattern',
      flagged: report.isPostBleedPatternFlag,
      summary: report.isPostBleedPatternFlag
        ? `Post-Bleed Flare Alert: 5-day post-bleed avg ${report.postBleedAvgScore ?? '—'}/6 (Mood ${report.postBleedAvgMoodScore ?? '—'}/6 · Physical ${report.postBleedAvgPhysicalScore ?? '—'}/6) vs Mid-Follicular baseline ${report.postBleedBaselineScore ?? '—'}/6 across ${report.postBleedConsecutiveCycles} consecutive cycles.${
            report.postBleedTopSymptoms.length > 0
              ? ` Top symptoms: ${report.postBleedTopSymptoms.join(', ')}.`
              : ''
          }`
        : report.postBleedAvgScore !== null
        ? `5-day post-bleed avg ${report.postBleedAvgScore}/6 vs Mid-Follicular baseline ${report.postBleedBaselineScore ?? '—'}/6 (requires >= 4.0/6 or >= 50% spike across 2+ consecutive cycles).`
        : 'Logs in the 5 days immediately after bleeding ends are compared against Days 10–14 baseline.',
      note: report.isPostBleedPatternFlag
        ? 'Clinical note: Consider physician evaluation for post-menstrual estrogen sensitivity or menstrual iron/ferritin depletion.'
        : undefined,
    },
    {
      title: 'Endometriosis Symptom Cluster',
      flagged: report.isEndometriosisClusterFlag,
      summary: report.isEndometriosisClusterFlag
        ? `${report.endoHighPainDaysCount} days with pelvic pain >= 7/10 & impact >= 2, alongside ${report.endoCyclicalSymptoms.join(', ')}.`
        : `${report.endoHighPainDaysCount} high-impact pain days logged; no multi-symptom cluster flagged.`,
    },
  ];

  const flaggedCount = plainEnglishPatterns.length;
  const cycleBadgeText =
    report.cycles.length > 0
      ? report.avgCycleLengthDays !== null
        ? `${report.cycles.length} ${report.cycles.length === 1 ? 'cycle' : 'cycles'} · ${report.avgCycleLengthDays}d avg`
        : `${report.cycles.length} ${report.cycles.length === 1 ? 'cycle' : 'cycles'}`
      : '0 cycles';

  const showThresholds = !customization.hiddenClinicalSubSections.includes('thresholds');
  const showRescue =
    !customization.hiddenClinicalSubSections.includes('rescue') &&
    featureVisibility.tabs.meds;
  const showSystemic =
    !customization.hiddenClinicalSubSections.includes('systemic') &&
    ((featureVisibility.pain.enabled && featureVisibility.pain.systemicFlares) ||
      (featureVisibility.journal.enabled && featureVisibility.journal.hormonalClues));

  const visibleThresholdCards = thresholdCards.filter((card) => {
    if (
      !featureVisibility.bleeding.enabled &&
      (card.title === 'Cycle Regularity (FIGO > 8 days)' ||
        card.title === 'Bleed Duration (> 8 days)' ||
        card.title === 'Heavy Menstrual Bleeding (HMB)' ||
        card.title === 'Abnormal Uterine Bleeding — Heavy & Irregular / Intermenstrual (FIGO AUB-IMB)' ||
        card.title === 'Perimenopause / Cycle Variability')
    ) {
      return false;
    }
    if (card.title === 'PMDD Luteal Correlation') return featureVisibility.mood.enabled;
    if (card.title === 'Post-Bleed Flare Pattern') {
      return (
        featureVisibility.bleeding.enabled &&
        (featureVisibility.mood.enabled ||
          (featureVisibility.pain.enabled && featureVisibility.pain.postBleedSymptoms))
      );
    }
    if (card.title === 'Adenomyosis Cluster' || card.title === 'Endometriosis Symptom Cluster') {
      return featureVisibility.pain.enabled;
    }
    if (card.title === 'Catamenial (Menstrual) Migraine') {
      return featureVisibility.pain.enabled && featureVisibility.pain.systemicFlares;
    }
    if (card.title === 'PMOS (formerly PCOS) Pattern') {
      return featureVisibility.pain.enabled || featureVisibility.journal.hormonalClues;
    }
    return true;
  });

  const visibleCards = customization.cardOrder.filter((cardId) => {
    if (customization.hiddenCards.includes(cardId)) return false;
    if (cardId === 'cycle_overview' && !featureVisibility.bleeding.enabled) return false;
    if (cardId === 'weight' && !weightTrackingEnabled) return false;
    if (cardId === 'meds' && !featureVisibility.tabs.meds) return false;
    if (cardId === 'cycles' && !featureVisibility.bleeding.enabled) return false;
    return true;
  });

  const renderCard = (cardId: InsightsCardId) => {
    switch (cardId) {
      case 'cycle_pattern_overview':
        return (
          <section
            key="cycle_pattern_overview"
            className="card-surface rounded-2xl p-4 space-y-3 card-interactive"
          >
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Cycle &amp; Pattern Overview
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                {report.totalDaysLogged} logged days · key summary metrics
              </p>
            </div>

            {/* Core KPI Summary Cards (2x2 Compact Grid) */}
            <div className="grid grid-cols-2 gap-3">
              {featureVisibility.bleeding.enabled ? (
                <>
                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] card-interactive">
                    <p className="text-xs text-[var(--text-muted)]">Avg Cycle Length</p>
                    <p className="text-xl font-bold tabular-nums mt-1">
                      {report.avgCycleLengthDays !== null ? `${report.avgCycleLengthDays} d` : '—'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      {report.cycleVariationDays !== null
                        ? `Variation ${report.cycleVariationDays} d`
                        : `${report.completedCyclesCount} completed`}
                    </p>
                  </div>

                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] card-interactive">
                    <p className="text-xs text-[var(--text-muted)]">Avg Bleed Duration</p>
                    <p className="text-xl font-bold tabular-nums mt-1">
                      {report.avgBleedDurationDays !== null ? `${report.avgBleedDurationDays} d` : '—'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      Max {report.maxBleedDurationDays ?? 0} d
                    </p>
                  </div>

                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] card-interactive">
                    <p className="text-xs text-[var(--text-muted)]">Avg Cycle Blood Loss</p>
                    <p className="text-xl font-bold tabular-nums mt-1">
                      {report.avgCycleBleedMl !== null ? `${report.avgCycleBleedMl} mL` : '—'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      Peak {report.maxCycleBleedMl ?? 0} mL
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] card-interactive">
                    <p className="text-xs text-[var(--text-muted)]">Days Logged</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{report.totalDaysLogged}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      {report.endoHighPainDaysCount} high-pain days
                    </p>
                  </div>

                  {featureVisibility.tabs.meds && (
                    <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] card-interactive">
                      <p className="text-xs text-[var(--text-muted)]">As-Needed Doses</p>
                      <p className="text-xl font-bold tabular-nums mt-1">
                        {report.prnRescueTotalDoses}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                        {report.prnRescueDaysCount} rescue days
                      </p>
                    </div>
                  )}
                </>
              )}

              {featureVisibility.pain.enabled ? (
                <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] card-interactive">
                  <p className="text-xs text-[var(--text-muted)]">Primary Pain Region</p>
                  <p className="text-sm font-semibold mt-1 truncate">
                    {report.topPainZones.length > 0
                      ? PELVIC_ZONE_LABELS[report.topPainZones[0].zone]
                      : 'None logged'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
                    {report.topPainZones.length > 0
                      ? `${report.topPainZones[0].count} days affected`
                      : 'No pelvic zones active'}
                  </p>
                </div>
              ) : (
                featureVisibility.bleeding.enabled && (
                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] card-interactive">
                    <p className="text-xs text-[var(--text-muted)]">Days Logged</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{report.totalDaysLogged}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                      {report.cycles.length} {report.cycles.length === 1 ? 'cycle' : 'cycles'} tracked
                    </p>
                  </div>
                )
              )}
            </div>
          </section>
        );

      case 'cycle_overview':
        if (!featureVisibility.bleeding.enabled) return null;
        return (
          <section
            key="cycle_overview"
            className="card-surface rounded-2xl p-4 space-y-3 card-interactive"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Cycle Overview
                  </h3>
                  {cycleOverview.hasCycleAnchor && cycleOverview.currentPhase && activeSegment && (
                    <span
                      className="px-2 py-0.5 rounded-lg text-[11px] font-semibold"
                      style={{
                        backgroundColor: activeSegment.softBg,
                        color: activeSegment.color,
                      }}
                    >
                      {cycleOverview.currentPhase} Phase
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                  {cycleOverview.hasCycleAnchor
                    ? `${cycleOverview.asOfLabel} · Day ${cycleOverview.currentCycleDay} of ~${cycleOverview.referenceCycleLen} (${
                        cycleOverview.isEstimatedLength
                          ? '28d baseline'
                          : `${report.completedCyclesCount} completed cycle avg`
                      })`
                    : 'Log a bleeding day to anchor Cycle Day 1 and track phase progress'}
                </p>
              </div>
              {cycleOverview.hasCycleAnchor && cycleOverview.currentCycleDay !== null && (
                <span
                  className="px-2.5 py-1 rounded-xl text-xs font-bold tabular-nums shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  Day {cycleOverview.currentCycleDay}
                </span>
              )}
            </div>

            {/* Interactive 4-Phase Progress Bar */}
            <div
              className="relative pt-1"
              onMouseLeave={() => {
                if (pinnedPhase === null) setHoveredPhase(null);
              }}
            >
              <div
                className="w-full h-4 rounded-full overflow-hidden flex gap-0.5 bg-[var(--bg-canvas)] p-0.5 border border-[var(--border-hairline)]"
                role="group"
                aria-label={
                  cycleOverview.hasCycleAnchor
                    ? `Cycle phase progress: ${cycleOverview.currentPhase} phase, Day ${cycleOverview.currentCycleDay} of ${cycleOverview.referenceCycleLen}`
                    : 'Cycle phase bar awaiting first bleeding day'
                }
              >
                {cycleOverview.segments.map((seg) => {
                  const isCurrent =
                    cycleOverview.hasCycleAnchor && cycleOverview.currentPhase === seg.phase;
                  const activeInspectedPhase = hoveredPhase ?? pinnedPhase;
                  const isInspected = activeInspectedPhase === seg.phase;
                  const widthPct = (seg.days / cycleOverview.referenceCycleLen) * 100;
                  return (
                    <button
                      key={seg.phase}
                      type="button"
                      onPointerEnter={() => setHoveredPhase(seg.phase)}
                      onFocus={() => setHoveredPhase(seg.phase)}
                      onBlur={() => setHoveredPhase(null)}
                      onClick={() =>
                        setPinnedPhase((prev) => (prev === seg.phase ? null : seg.phase))
                      }
                      aria-pressed={pinnedPhase === seg.phase}
                      aria-label={`${seg.label} phase, Cycle Days ${seg.startDay} to ${seg.endDay}${
                        seg.calendarStart && seg.calendarEnd
                          ? `, ${seg.calendarStart} to ${seg.calendarEnd}`
                          : ''
                      }`}
                      className="h-full rounded-full transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: seg.color,
                        opacity: isInspected
                          ? 1
                          : cycleOverview.hasCycleAnchor
                            ? isCurrent
                              ? 1
                              : 0.34
                            : 0.25,
                      }}
                    />
                  );
                })}
              </div>

              {cycleOverview.hasCycleAnchor && (
                <div
                  className="absolute top-0 -translate-x-1/2 pointer-events-none"
                  style={{ left: `${cycleOverview.progressPercent}%` }}
                >
                  <div
                    className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
                    style={{ backgroundColor: activeSegment?.color ?? 'var(--accent-primary)' }}
                  />
                </div>
              )}

              {/* Floating Interactive Phase Tooltip */}
              {(() => {
                const inspectedPhase = hoveredPhase ?? pinnedPhase;
                const seg = inspectedPhase
                  ? cycleOverview.segments.find((s) => s.phase === inspectedPhase)
                  : null;
                if (!seg) return null;

                const midDay = (seg.startDay + seg.endDay) / 2;
                const pct = Math.min(88, Math.max(12, (midDay / cycleOverview.referenceCycleLen) * 100));
                const alignRight = pct > 54;

                const formatShortCal = (iso: string) =>
                  parseISODateLocal(iso).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });

                const isCurrent =
                  cycleOverview.hasCycleAnchor && cycleOverview.currentPhase === seg.phase;
                const isCompleted =
                  cycleOverview.hasCycleAnchor &&
                  cycleOverview.currentCycleDay !== null &&
                  cycleOverview.currentCycleDay > seg.endDay;

                return (
                  <div
                    role="status"
                    aria-live="polite"
                    className="absolute top-7 z-20 w-[212px] rounded-xl border p-2.5 shadow-lg backdrop-blur-md"
                    style={{
                      left: alignRight
                        ? `clamp(4px, calc(${pct.toFixed(2)}% - 212px), calc(100% - 216px))`
                        : `clamp(4px, ${pct.toFixed(2)}%, calc(100% - 216px))`,
                      backgroundColor: 'var(--bg-card)',
                      borderColor: seg.color,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold" style={{ color: seg.color }}>
                          {seg.label} Phase
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                          Days {seg.startDay}–{seg.endDay} ({seg.days}d)
                        </p>
                      </div>
                      {pinnedPhase && (
                        <button
                          type="button"
                          onClick={() => {
                            setPinnedPhase(null);
                            setHoveredPhase(null);
                          }}
                          aria-label="Close phase tooltip"
                          className="min-h-[26px] min-w-[26px] rounded-md flex items-center justify-center text-[var(--text-muted)]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    {seg.calendarStart && seg.calendarEnd && (
                      <p className="text-[11px] font-medium text-[var(--text-primary)] mt-1 tabular-nums">
                        {formatShortCal(seg.calendarStart)} – {formatShortCal(seg.calendarEnd)}
                      </p>
                    )}
                    <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                      {!cycleOverview.hasCycleAnchor
                        ? 'Estimated baseline window'
                        : isCurrent
                          ? `Active now · Day ${cycleOverview.currentCycleDay}`
                          : isCompleted
                            ? 'Completed this cycle'
                            : 'Upcoming in cycle'}
                    </p>
                  </div>
                );
              })()}
            </div>

            {/* Interactive Phase Labels */}
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {cycleOverview.segments.map((seg) => {
                const isCurrent =
                  cycleOverview.hasCycleAnchor && cycleOverview.currentPhase === seg.phase;
                const isSelected = (hoveredPhase ?? pinnedPhase) === seg.phase;
                return (
                  <button
                    key={seg.phase}
                    type="button"
                    onPointerEnter={() => setHoveredPhase(seg.phase)}
                    onPointerLeave={() => {
                      if (pinnedPhase === null) setHoveredPhase(null);
                    }}
                    onClick={() =>
                      setPinnedPhase((prev) => (prev === seg.phase ? null : seg.phase))
                    }
                    aria-pressed={pinnedPhase === seg.phase}
                    className="min-h-[44px] rounded-lg px-2 py-1.5 border text-center transition-colors"
                    style={
                      isCurrent || isSelected
                        ? {
                            backgroundColor: seg.softBg,
                            borderColor: seg.color,
                          }
                        : {
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }
                    }
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span
                        className="text-[11px] font-semibold truncate"
                        style={{ color: isCurrent || isSelected ? seg.color : 'var(--text-secondary)' }}
                      >
                        {seg.label}
                      </span>
                    </div>
                    <p className="text-[10px] text-[var(--text-muted)] tabular-nums mt-0.5">
                      D{seg.startDay}–{seg.endDay}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        );

      case 'weight':
        if (!weightTrackingEnabled) return null;
        return (
          <WeightTrendsCard
            key="weight"
            weightSummary={report.weightSummary}
            allLogs={allLogs}
            defaultDate={selectedDate}
            preferredWeightUnit={preferredWeightUnit}
            onChangePreferredWeightUnit={(u) => onChangePreferredWeightUnit?.(u)}
            onSaveWeightForDate={(date, weightKg) =>
              onSaveWeightForDate?.(date, weightKg)
            }
            isExpanded={weightExpanded}
            onToggleExpanded={() => setWeightExpanded((prev) => !prev)}
          />
        );

      case 'timeline':
        return (
          <section key="timeline" className="card-surface rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setTimelineExpanded((prev) => !prev)}
              aria-expanded={timelineExpanded}
              className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    90-Day Horizontal Timeline
                  </h3>
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    Last 90 days
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Daily bleeding, pelvic pain, and mood trends at a glance
                </p>
              </div>
              {timelineExpanded ? (
                <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {timelineExpanded && (
                <motion.div
                  key="timeline-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
                    <InteractiveTimelineChart
                      annotatedDays={report.annotatedDays}
                      accentHex={accentHex}
                      featureVisibility={featureVisibility}
                      preferredWeightUnit={preferredWeightUnit}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );

      case 'patterns':
        return (
          <section key="patterns" className="card-surface rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setPatternsExpanded((prev) => !prev)}
              aria-expanded={patternsExpanded}
              className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Clinical Pattern Analysis
                  </h3>
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {flaggedCount > 0
                      ? `${flaggedCount} ${flaggedCount === 1 ? 'pattern' : 'patterns'}`
                      : 'No flags'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {flaggedCount > 0
                    ? 'Plain-language summary of recurring patterns spotted in your logs'
                    : 'No recurring symptom patterns flagged across your logs'}
                </p>
              </div>
              {patternsExpanded ? (
                <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {patternsExpanded && (
                <motion.div
                  key="patterns-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
                    {plainEnglishPatterns.length === 0 ? (
                      <div className="rounded-xl p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          Everything looks steady so far — no recurring heavy-flow, cycle-length, or
                          symptom-spike patterns were flagged in your logs. Keep logging daily to track
                          trends over time.
                        </p>
                      </div>
                    ) : (
                      <>
                        {plainEnglishPatterns.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl p-3.5 border space-y-1"
                            style={{
                              backgroundColor: 'var(--accent-soft-bg)',
                              borderColor: 'var(--accent-border)',
                            }}
                          >
                            <div className="flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                              <p className="text-xs font-semibold text-[var(--text-primary)]">
                                {item.title}
                              </p>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed pl-6">
                              {item.summary}
                            </p>
                          </div>
                        ))}
                        <p className="text-[11px] text-[var(--text-muted)] pt-0.5">
                          Looking for exact criteria to share at an appointment? Expand{' '}
                          <span className="font-semibold text-[var(--text-secondary)]">
                            Clinical Screening &amp; Provider Notes
                          </span>{' '}
                          below or export a Doctor PDF.
                        </p>
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );

      case 'cycles':
        return (
          <section key="cycles" className="card-surface rounded-2xl overflow-hidden card-interactive">
            <button
              type="button"
              onClick={() => setCyclesExpanded((prev) => !prev)}
              aria-expanded={cyclesExpanded}
              className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Cycle-by-Cycle Breakdown
                  </h3>
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {cycleBadgeText}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Start dates, cycle lengths, and bleeding volume per cycle
                </p>
              </div>
              {cyclesExpanded ? (
                <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {cyclesExpanded && (
                <motion.div
                  key="cycles-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3">
                {report.cycles.length === 1 && (
                  <div className="rounded-xl px-3 py-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
                    <p className="font-semibold text-[var(--text-primary)]">
                      Cycle-to-Cycle Comparison
                    </p>
                    <p className="text-[var(--text-muted)] mt-0.5 leading-relaxed">
                      Log at least 2 cycles to compare your most recent cycle against your prior
                      3-cycle baseline.
                    </p>
                  </div>
                )}

                {report.cycleComparison && (() => {
                  const cmp = report.cycleComparison;
                  const metrics = [
                    { key: 'cycleLength', item: cmp.cycleLength, decimals: 1 },
                    { key: 'bleedDuration', item: cmp.bleedDuration, decimals: 1 },
                    { key: 'bleedVolume', item: cmp.bleedVolume, decimals: 0 },
                    ...(featureVisibility.pain.enabled
                      ? [{ key: 'avgPelvicPain', item: cmp.avgPelvicPain, decimals: 1 }]
                      : []),
                    ...(featureVisibility.mood.enabled
                      ? [{ key: 'avgMoodDrsp', item: cmp.avgMoodDrsp, decimals: 2 }]
                      : []),
                  ];
                  const fmtVal = (val: number | null, unit: string, decimals: number) => {
                    if (val === null) return '—';
                    const numStr = decimals === 0 ? `${Math.round(val)}` : `${Number(val.toFixed(decimals))}`;
                    return unit ? `${numStr}${unit.startsWith(' ') ? unit : unit}` : numStr;
                  };
                  const fmtDelta = (delta: number | null, unit: string, decimals: number) => {
                    if (delta === null) return '—';
                    const rounded =
                      decimals === 0 ? Math.round(delta) : Number(delta.toFixed(decimals));
                    if (rounded === 0) return 'No change';
                    const sign = rounded > 0 ? '+' : '';
                    return `${sign}${rounded}${unit}`;
                  };
                  return (
                    <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            Cycle-to-Cycle Comparison
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                            Most Recent Cycle (#{cmp.recentCycleNumber} · {cmp.recentStartDate}
                            {cmp.isRecentInProgress ? ', In progress' : ''}) vs. Prior{' '}
                            {cmp.baselineCycleCount}-Cycle Baseline
                          </p>
                        </div>
                        {!cmp.hasFullThreeCycleBaseline && (
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0">
                            Based on fewer than 3 prior cycles
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {metrics.map(({ key, item, decimals }) => (
                          <div
                            key={key}
                            className="rounded-xl px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-hairline)] space-y-1"
                          >
                            <p className="text-[11px] font-medium text-[var(--text-muted)]">
                              {item.label}
                            </p>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                                {item.recentNote
                                  ? item.recentNote
                                  : fmtVal(item.recentValue, item.unit, decimals)}
                              </span>
                              <span className="text-[11px] font-medium text-[var(--accent-text)] tabular-nums">
                                {fmtDelta(item.delta, item.unit, decimals)}
                              </span>
                            </div>
                            <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                              Baseline:{' '}
                              {fmtVal(item.baselineValue, item.unit, decimals)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {report.unscheduledBleedDays.length > 0 && (
                  <div
                    className="rounded-xl px-3 py-2.5 border text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      borderColor: 'var(--accent-border)',
                    }}
                  >
                    <p className="font-semibold text-[var(--text-primary)]">
                      Unscheduled / Intermenstrual Bleeding
                    </p>
                    <p className="text-[var(--text-secondary)] mt-0.5 tabular-nums">
                      {(() => {
                        const count = report.unscheduledBleedDays.length;
                        const cycleDays = report.unscheduledBleedDays
                          .map((d) => d.cycleDay)
                          .filter((cd): cd is number => cd !== null);
                        const dayRangesStr = formatCycleDayRanges(cycleDays);
                        return `${count} ${count === 1 ? 'day' : 'days'} of unscheduled bleeding between cycles${
                          dayRangesStr
                            ? `, occurring on Cycle ${cycleDays.length === 1 ? 'Day' : 'Days'} ${dayRangesStr}`
                            : ''
                        }.`;
                      })()}
                    </p>
                  </div>
                )}

                {report.cycles.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Log menstrual period bleeding days to separate cycles automatically.
                  </p>
                ) : (
                  <>
                    <CycleComparisonChart
                      cycles={report.cycles}
                      avgCycleLengthDays={report.avgCycleLengthDays}
                      accentHex={accentHex}
                      featureVisibility={featureVisibility}
                    />
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                          <th className="pb-2 pr-2 font-medium">Cycle</th>
                          <th className="pb-2 pr-2 font-medium">Start</th>
                          <th className="pb-2 pr-2 font-medium">Length</th>
                          <th className="pb-2 pr-2 font-medium">Bleed</th>
                          <th className="pb-2 font-medium">Mood Drop</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {report.cycles.map((c) => (
                          <tr key={c.cycleNumber}>
                            <td className="py-2.5 pr-2 font-semibold">#{c.cycleNumber}</td>
                            <td className="py-2.5 pr-2 whitespace-nowrap">{c.startDate}</td>
                            <td className="py-2.5 pr-2">
                              {c.lengthDays !== null ? `${c.lengthDays}d` : 'Active'}
                            </td>
                            <td className="py-2.5 pr-2">
                              <span className="whitespace-nowrap">
                                {c.bleedDurationDays}d · {c.totalBleedMl} mL
                              </span>
                              {c.unscheduledBleedDaysCount > 0 && (
                                <span className="block text-[10px] font-medium text-[var(--accent-text)] whitespace-nowrap mt-0.5">
                                  +{c.unscheduledBleedDaysCount}d between cycles (CD{' '}
                                  {formatCycleDayRanges(c.unscheduledCycleDays)})
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 whitespace-nowrap">
                              {c.drspDropPercent !== null
                                ? `${c.lutealDrspMean} → ${c.earlyBleedDrspMean} (${c.drspDropPercent}%)`
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );

      case 'meds':
        return (
          <section key="meds" className="card-surface rounded-2xl overflow-hidden card-interactive">
            <button
              type="button"
              onClick={() => setMedsExpanded((prev) => !prev)}
              aria-expanded={medsExpanded}
              className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Medication &amp; Treatment Summary
                  </h3>
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {report.medicationEfficacy.length > 0
                      ? `${report.medicationEfficacy.length} tracked`
                      : 'None tracked'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Relief outcomes across prescriptions, supplements, infusions &amp; as-needed doses
                </p>
              </div>
              {medsExpanded ? (
                <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {medsExpanded && (
                <motion.div
                  key="meds-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
                {report.medicationEfficacy.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    No medications or treatments logged yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                      Ranked by average relief score (Helped = 100%, Partially = 50%, No = 0%; Too
                      soon excluded from score).
                    </p>
                    <div className="divide-y divide-[var(--border-hairline)]">
                      {report.medicationEfficacy.map((row) => {
                        const catTags = row.categories.map((c) => TREATMENT_CATEGORY_LABELS[c]);
                        const routeTags = row.routes
                          .filter((r) => r !== 'oral' && r !== 'oral_pill')
                          .map((r) => TREATMENT_ROUTE_SHORT_LABELS[r]);
                        const metaTag = Array.from(new Set([...routeTags, ...catTags])).join(', ');
                        return (
                          <div
                            key={row.name}
                            className="py-2.5 px-2 -mx-2 rounded-xl flex items-start justify-between gap-3 card-interactive"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums shrink-0 mt-0.5"
                                style={{
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  color: 'var(--accent-text)',
                                  border: '1px solid var(--accent-border)',
                                }}
                              >
                                #{row.reliefRank}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                  {row.name}
                                </p>
                                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                  {metaTag ? `${metaTag} · ` : ''}
                                  {row.dosages.length > 0 ? `${row.dosages.join(', ')} · ` : ''}
                                  {row.totalLogs} {row.totalLogs === 1 ? 'log' : 'logs'} (
                                  {row.ratedCount} rated)
                                  {row.prnCount > 0 ? ` · ${row.prnCount} As-Needed` : ''}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                                Avg Relief:{' '}
                                {row.avgReliefScore !== null ? `${row.avgReliefScore}%` : 'Pending'}
                              </p>
                              <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                                {row.yesCount} Helped · {row.partiallyCount} Partial · {row.noCount}{' '}
                                No
                                {row.tooSoonCount > 0 ? ` · ${row.tooSoonCount} Pending` : ''}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {report.timestampedDoses.length > 0 && (
                  <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      Recent Timestamped Doses
                    </p>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto">
                      {[...report.timestampedDoses]
                        .reverse()
                        .slice(0, 15)
                        .map((dose) => {
                          const time24 = formatDoseTime24h(dose.timestamp);
                          const routeLabel =
                            dose.route && dose.route !== 'oral' && dose.route !== 'oral_pill'
                              ? TREATMENT_ROUTE_SHORT_LABELS[dose.route]
                              : null;
                          const catLabel = dose.category
                            ? TREATMENT_CATEGORY_LABELS[dose.category]
                            : null;
                          return (
                            <div
                              key={dose.id}
                              className="px-2.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-[var(--text-primary)] truncate tabular-nums">
                                  {dose.date} · {time24 || 'Time N/A'} — {dose.medicationName}
                                  {(() => {
                                    const formatted = formatDoseSummaryWithQuantity(dose);
                                    return formatted ? ` ${formatted}` : '';
                                  })()}
                                </p>
                                <p className="text-[var(--text-muted)] tabular-nums">
                                  {dose.isBreakthrough ? 'Breakthrough / As-Needed' : 'Scheduled'}
                                  {routeLabel ? ` · ${routeLabel}` : catLabel ? ` · ${catLabel}` : ''}
                                  {dose.painSeverity > 0 ? ` · Pelvic Pain ${dose.painSeverity}/10` : ''}
                                  {dose.systemicSeverity > 0 ? ` · Systemic ${dose.systemicSeverity}/10` : ''}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );

      case 'clinical':
        return (
          <section key="clinical" className="card-surface rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setClinicalExpanded((prev) => !prev)}
              aria-expanded={clinicalExpanded}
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
                  <Stethoscope className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Clinical Screening &amp; Provider Notes
                    </h3>
                    {flaggedCount > 0 && (
                      <span
                        className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                        style={{
                          backgroundColor: 'var(--accent-soft-bg)',
                          color: 'var(--accent-text)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        {flaggedCount} flagged
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Detailed FIGO, DSM-5, ICHD-3 &amp; PRN rescue metrics for your doctor
                  </p>
                </div>
              </div>
              {clinicalExpanded ? (
                <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {clinicalExpanded && (
                <motion.div
                  key="clinical-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-5">
                    {!showThresholds && !showRescue && !showSystemic && (
                      <p className="text-xs text-[var(--text-muted)]">
                        All clinical screening sub-sections are currently hidden. Open{' '}
                        <span className="font-semibold text-[var(--text-secondary)]">
                          Customize Insights
                        </span>{' '}
                        to turn them back on.
                      </p>
                    )}

                    {/* Sub-section A: Clinical Screening Thresholds */}
                    <AnimatePresence initial={false}>
                      {showThresholds && (
                        <motion.div
                          key="clinical-thresholds-section"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold text-[var(--text-secondary)]">
                      Clinical Screening Thresholds
                    </h4>
                    <div className="flex flex-col gap-2.5">
                      {visibleThresholdCards.map((card) => (
                        <div
                          key={card.title}
                          className="rounded-xl p-3.5 border transition-colors"
                          style={
                            card.flagged
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  borderColor: 'var(--accent-border)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-canvas)',
                                  borderColor: 'var(--border-hairline)',
                                }
                          }
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[var(--text-primary)]">
                              {card.title}
                            </p>
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold shrink-0"
                              style={{
                                color: card.flagged ? 'var(--accent-text)' : 'var(--text-muted)',
                              }}
                            >
                              {card.flagged ? (
                                <>
                                  <AlertCircle className="w-3.5 h-3.5" />
                                  Flagged
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Clear
                                </>
                              )}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                            {card.summary}
                          </p>
                          {card.note && (
                            <p
                              className="text-[11px] font-medium mt-2 pt-2 border-t leading-relaxed"
                              style={{
                                borderColor: 'var(--accent-border)',
                                color: 'var(--accent-text)',
                              }}
                            >
                              {card.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                {/* Sub-section B: Breakthrough / Rescue Medication Frequency */}
                <AnimatePresence initial={false}>
                  {showRescue && (
                    <motion.div
                      key="clinical-rescue-section"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div
                        className={`${
                          showThresholds ? 'pt-4 border-t border-[var(--border-hairline)] ' : ''
                        }space-y-2.5`}
                      >
                    <div className="flex items-center gap-2">
                      <Pill className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                      <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                        Breakthrough / As-Needed Medication Frequency
                      </h4>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        <p className="text-[11px] text-[var(--text-muted)]">Rescue Days</p>
                        <p className="text-base font-bold tabular-nums mt-0.5">
                          {report.prnRescueDaysCount}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        <p className="text-[11px] text-[var(--text-muted)]">As-Needed Doses</p>
                        <p className="text-base font-bold tabular-nums mt-0.5">
                          {report.prnRescueTotalDoses}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                        <p className="text-[11px] text-[var(--text-muted)]">Avg / Cycle</p>
                        <p className="text-base font-bold tabular-nums mt-0.5">
                          {report.avgPrnRescueDaysPerCycle !== null
                            ? `${report.avgPrnRescueDaysPerCycle} d`
                            : '—'}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Tracks days requiring Breakthrough / As-Needed rescue doses separately from
                      scheduled daily treatments.
                    </p>
                    {(() => {
                      const recentBreakthroughs = report.timestampedDoses
                        .filter((d) => d.isBreakthrough && formatDoseTime24h(d.timestamp))
                        .slice(-5)
                        .reverse();
                      if (recentBreakthroughs.length === 0) return null;
                      return (
                        <div className="rounded-xl p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                          <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                            Recent Breakthrough / As-Needed Dose Times
                          </p>
                          {recentBreakthroughs.map((d) => (
                            <p
                              key={d.id}
                              className="text-[11px] text-[var(--text-muted)] tabular-nums"
                            >
                              {d.date} {formatDoseTime24h(d.timestamp)} — {d.medicationName}
                              {(() => {
                                const formatted = formatDoseSummaryWithQuantity(d);
                                return formatted ? ` ${formatted}` : '';
                              })()}
                              {d.painSeverity > 0 ? ` (Pain ${d.painSeverity}/10)` : ''}
                            </p>
                          ))}
                        </div>
                      );
                    })()}
                    </div>
                  </motion.div>
                  )}
                </AnimatePresence>

                {/* Sub-section C: Systemic Flare & Hormonal Clue Correlation */}
                <AnimatePresence initial={false}>
                  {showSystemic && (
                    <motion.div
                      key="clinical-systemic-section"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div
                        className={`${
                          showThresholds || showRescue
                            ? 'pt-4 border-t border-[var(--border-hairline)] '
                            : ''
                        }space-y-2.5`}
                      >
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                      <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                        Systemic Flare &amp; Hormonal Clue Correlation
                      </h4>
                    </div>
                    {(() => {
                      const canShowSystemicPain =
                        featureVisibility.pain.enabled && featureVisibility.pain.systemicFlares;
                      const canShowHormonalClues =
                        featureVisibility.journal.enabled && featureVisibility.journal.hormonalClues;
                      const hasVisibleSystemicData =
                        (canShowSystemicPain &&
                          (report.systemicFlareDaysCount > 0 ||
                            report.topSystemicBodyZones.length > 0 ||
                            report.topPainQualities.length > 0)) ||
                        (canShowHormonalClues && report.hormonalClueCounts.length > 0);

                      if (!hasVisibleSystemicData) {
                        return (
                          <p className="text-xs text-[var(--text-muted)]">
                            No systemic flares or hormonal clue tags logged yet.
                          </p>
                        );
                      }

                      return (
                        <div className="space-y-2">
                          {canShowSystemicPain && report.systemicPhaseCorrelationNote && (
                            <p
                              className="text-xs font-medium px-3 py-2 rounded-xl"
                              style={{
                                backgroundColor: 'var(--accent-soft-bg)',
                                color: 'var(--accent-text)',
                                border: '1px solid var(--accent-border)',
                              }}
                            >
                              {report.systemicPhaseCorrelationNote}
                            </p>
                          )}
                          {canShowSystemicPain && report.systemicFlareByPhase.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {report.systemicFlareByPhase.map((stat) => (
                                <span
                                  key={stat.phase}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-canvas)] border border-[var(--border-hairline)] tabular-nums"
                                >
                                  {stat.phase}: {stat.days}d (avg {stat.avgSeverity}/10)
                                </span>
                              ))}
                            </div>
                          )}
                          {canShowSystemicPain && report.systemicTopFlares.length > 0 && (
                            <p className="text-xs text-[var(--text-secondary)]">
                              Top flares:{' '}
                              {report.systemicTopFlares
                                .slice(0, 4)
                                .map((f) => `${SYSTEMIC_FLARE_LABELS[f.flare]} (${f.count}d)`)
                                .join(', ')}
                            </p>
                          )}
                          {canShowSystemicPain && report.topSystemicBodyZones.length > 0 && (
                            <p className="text-xs text-[var(--text-secondary)]">
                              WPI body locations:{' '}
                              {report.topSystemicBodyZones
                                .slice(0, 5)
                                .map((z) => `${SYSTEMIC_BODY_ZONE_LABELS[z.zone]} (${z.count}d)`)
                                .join(', ')}
                            </p>
                          )}
                          {canShowSystemicPain && report.topPainQualities.length > 0 && (
                            <p className="text-xs text-[var(--text-secondary)]">
                              Pain qualities (SF-MPQ):{' '}
                              {report.topPainQualities
                                .slice(0, 5)
                                .map((q) => `${PAIN_QUALITY_LABELS[q.quality]} (${q.count}d)`)
                                .join(', ')}
                            </p>
                          )}
                          {canShowHormonalClues && report.hormonalClueCounts.length > 0 && (
                            <p className="text-xs text-[var(--text-secondary)]">
                              Hormonal clues:{' '}
                              {report.hormonalClueCounts
                                .map((c) => `${HORMONAL_CLUE_LABELS[c.clue]} (${c.count}d)`)
                                .join(', ')}
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );
    }
  };

  const activeSegment = cycleOverview.segments.find(
    (seg) => seg.phase === cycleOverview.currentPhase
  );

  return (
    <div className="relative max-w-lg mx-auto flex flex-col gap-4">
      {/* Top Insights Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <p className="text-xs font-medium text-[var(--text-secondary)] tabular-nums min-w-0">
          {report.dateRangeStart} to {report.dateRangeEnd} · {report.totalDaysLogged} logged days
        </p>
        <button
          type="button"
          onClick={() => setIsCustomizeOpen(true)}
          className="card-surface min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-[var(--border-hairline)] text-[var(--text-primary)] transition-colors shrink-0 card-interactive"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
          Customize Insights
        </button>
      </div>

      {/* Customizable Main Collapsible Cards with Enter, Exit & Layout Reorder Animations */}
      <AnimatePresence initial={false} mode="popLayout">
        {visibleCards.length === 0 ? (
          <motion.div
            key="empty-insights-cards"
            layout={prefersReducedMotion ? undefined : 'position'}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : { opacity: 0, y: -8, scale: 0.985 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
            }
            className="card-surface rounded-2xl p-5 text-center space-y-2.5"
          >
            <p className="text-xs text-[var(--text-secondary)]">
              All insight cards are currently hidden.
            </p>
            <button
              type="button"
              onClick={() => setIsCustomizeOpen(true)}
              className="min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize Insights
            </button>
          </motion.div>
        ) : (
          visibleCards.map((cardId) => (
            <motion.div
              key={cardId}
              layout={prefersReducedMotion ? undefined : 'position'}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: 0 } }
                  : { opacity: 0, y: -10, scale: 0.985 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
              }
            >
              {renderCard(cardId)}
            </motion.div>
          ))
        )}
      </AnimatePresence>

      {/* Customize Insights Modal */}
      <AnimatePresence>
        {isCustomizeOpen && (
          <motion.div
            key="customize-insights-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsCustomizeOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="customize-insights-title"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl card-surface border border-[var(--border-hairline)] shadow-xl p-5 space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="customize-insights-title"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Customize Insights
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Reorder the main insight cards or toggle clinical sections on and off.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCustomizeOpen(false)}
                aria-label="Close Customize Insights"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-muted)] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Section 1: Reorder & Toggle Main Cards */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Insight Cards Order &amp; Visibility
              </p>
              <div className="flex flex-col gap-2">
                {availableModalCards.map((cardId, visIdx) => {
                  const meta = CARD_META[cardId];
                  const isVisible = !customization.hiddenCards.includes(cardId);
                  return (
                    <motion.div
                      key={cardId}
                      layout={prefersReducedMotion ? undefined : 'position'}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="rounded-xl p-2.5 border flex items-center justify-between gap-2 min-w-0 card-elevate"
                      style={{
                        backgroundColor: isVisible ? 'var(--bg-canvas)' : 'var(--bg-subtle)',
                        borderColor: 'var(--border-hairline)',
                        opacity: isVisible ? 1 : 0.7,
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {meta.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {meta.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveCard(cardId, -1)}
                          disabled={visIdx === 0}
                          aria-label={`Move ${meta.title} up`}
                          className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-hairline)] flex items-center justify-center disabled:opacity-30"
                        >
                          <ArrowUp className="w-4 h-4 text-[var(--text-secondary)]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCard(cardId, 1)}
                          disabled={visIdx === availableModalCards.length - 1}
                          aria-label={`Move ${meta.title} down`}
                          className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-hairline)] flex items-center justify-center disabled:opacity-30"
                        >
                          <ArrowDown className="w-4 h-4 text-[var(--text-secondary)]" />
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isVisible}
                          aria-label={`Toggle ${meta.title} visibility`}
                          onClick={() => toggleCardVisibility(cardId)}
                          className="min-h-[44px] min-w-[44px] rounded-lg border flex items-center justify-center transition-colors"
                          style={
                            isVisible
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  borderColor: 'var(--accent-border)',
                                  color: 'var(--accent-text)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-canvas)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-muted)',
                                }
                          }
                        >
                          {isVisible ? (
                            <Eye className="w-4 h-4" />
                          ) : (
                            <EyeOff className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Toggle Specific Clinical Sub-Sections */}
            <div className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Clinical Screening Sections
              </p>
              <div className="flex flex-col gap-2">
                {CLINICAL_SUBSECTION_META.filter((sub) => {
                  if (sub.id === 'rescue') return featureVisibility.tabs.meds;
                  if (sub.id === 'systemic') {
                    return (
                      (featureVisibility.pain.enabled && featureVisibility.pain.systemicFlares) ||
                      (featureVisibility.journal.enabled && featureVisibility.journal.hormonalClues)
                    );
                  }
                  return true;
                }).map((sub) => {
                  const isVisible = !customization.hiddenClinicalSubSections.includes(sub.id);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      role="switch"
                      aria-checked={isVisible}
                      onClick={() => toggleClinicalSubSection(sub.id)}
                      className="w-full min-h-[48px] px-3 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {sub.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {sub.description}
                        </p>
                      </div>
                      <span
                        className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                        style={{
                          backgroundColor: isVisible
                            ? 'var(--accent-primary)'
                            : 'var(--accent-soft-bg)',
                          border: isVisible
                            ? '1px solid var(--accent-primary)'
                            : '1px solid var(--accent-border)',
                        }}
                      >
                        <span
                          className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            isVisible ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setCustomization(getDefaultCustomization())}
                className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Default
              </button>
              <button
                type="button"
                onClick={() => setIsCustomizeOpen(false)}
                className="min-h-[44px] px-5 rounded-xl text-white text-xs font-semibold"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                Done
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
