import React, { useMemo, useState } from 'react';
import { CalendarRange, Check, ChevronDown, ChevronUp, Droplets, Minus, Plus } from 'lucide-react';
import {
  BleedingContext,
  BleedingLog,
  FeatureVisibility,
  SavedRegimenItem,
} from '../../types/health';
import { DEFAULT_FEATURE_VISIBILITY } from '../../data/featureVisibility';
import {
  BLEED_ML_WEIGHTS,
  BULK_FLOW_LABELS,
  BulkFlowLevel,
  BulkFlowPattern,
  BulkLogCycleDaysOptions,
  addDaysISO,
  applyFlowLevelToBleedingLog,
  calculateDailyBleedMl,
  diffDaysISO,
  formatLocalDateISO,
  getFlowLevelForIrregularDay,
  getFlowLevelForTaperDay,
  resolveBleedingContext,
} from '../../services/clinicalAnalytics';

interface BleedingTabProps {
  selectedDate: string;
  bleeding: BleedingLog;
  onChange: (updated: BleedingLog) => void;
  savedRegimen: SavedRegimenItem[];
  onBulkLogCycleDays: (
    options: Omit<BulkLogCycleDaysOptions, 'savedRegimen'>
  ) => Promise<number>;
  visibility?: FeatureVisibility['bleeding'];
}

interface CounterItem {
  key: keyof Omit<
    BleedingLog,
    'bleedingContext' | 'cupDiscMl' | 'largeClots' | 'intermenstrual' | 'postcoital'
  >;
  label: string;
  unitMl: number;
}

const PAD_ITEMS: CounterItem[] = [
  { key: 'liners', label: 'Panty Liner', unitMl: BLEED_ML_WEIGHTS.liners },
  { key: 'padsRegular', label: 'Regular Pad', unitMl: BLEED_ML_WEIGHTS.padsRegular },
  { key: 'padsSuper', label: 'Super Pad', unitMl: BLEED_ML_WEIGHTS.padsSuper },
  { key: 'padsOvernight', label: 'Overnight Pad', unitMl: BLEED_ML_WEIGHTS.padsOvernight },
];

const TAMPON_ITEMS: CounterItem[] = [
  { key: 'tamponsLight', label: 'Light Tampon', unitMl: BLEED_ML_WEIGHTS.tamponsLight },
  { key: 'tamponsRegular', label: 'Regular Tampon', unitMl: BLEED_ML_WEIGHTS.tamponsRegular },
  { key: 'tamponsSuper', label: 'Super Tampon', unitMl: BLEED_ML_WEIGHTS.tamponsSuper },
  { key: 'tamponsSuperPlus', label: 'Super Plus Tampon', unitMl: BLEED_ML_WEIGHTS.tamponsSuperPlus },
];

const REUSABLE_COUNTER_ITEMS: CounterItem[] = [
  {
    key: 'reusablePadLight',
    label: 'Reusable Cloth Liner / Light',
    unitMl: BLEED_ML_WEIGHTS.reusablePadLight,
  },
  {
    key: 'reusablePadRegular',
    label: 'Reusable Cloth Pad — Regular',
    unitMl: BLEED_ML_WEIGHTS.reusablePadRegular,
  },
  {
    key: 'reusablePadHeavy',
    label: 'Reusable Cloth Pad — Heavy / Overnight',
    unitMl: BLEED_ML_WEIGHTS.reusablePadHeavy,
  },
  {
    key: 'periodUnderwearLight',
    label: 'Period Underwear — Light / Moderate',
    unitMl: BLEED_ML_WEIGHTS.periodUnderwearLight,
  },
  {
    key: 'periodUnderwearHeavy',
    label: 'Period Underwear — Heavy / Overnight',
    unitMl: BLEED_ML_WEIGHTS.periodUnderwearHeavy,
  },
];

const UNIFORM_FLOW_OPTIONS: {
  value: BulkFlowLevel;
  label: string;
  mlHint: string;
}[] = [
  { value: 'spotting', label: 'Spotting', mlHint: '~5 mL' },
  { value: 'light', label: 'Light', mlHint: '~10 mL' },
  { value: 'medium', label: 'Medium', mlHint: '~20 mL' },
  { value: 'heavy', label: 'Heavy', mlHint: '~45 mL' },
];

const DURATION_PRESETS = [3, 5, 7] as const;
type DurationPreset = (typeof DURATION_PRESETS)[number];

export const BleedingTab: React.FC<BleedingTabProps> = ({
  selectedDate,
  bleeding,
  onChange,
  savedRegimen,
  onBulkLogCycleDays,
  visibility = DEFAULT_FEATURE_VISIBILITY.bleeding,
}) => {
  const [summaryExpanded, setSummaryExpanded] = useState(true);
  const totalMl = calculateDailyBleedMl(bleeding);
  const totalLiners = bleeding.liners ?? 0;
  const totalPads = bleeding.padsRegular + bleeding.padsSuper + bleeding.padsOvernight;
  const totalPadItems = totalLiners + totalPads;
  const totalTampons =
    bleeding.tamponsLight +
    bleeding.tamponsRegular +
    bleeding.tamponsSuper +
    bleeding.tamponsSuperPlus;
  const totalReusableItems =
    (bleeding.reusablePadLight ?? 0) +
    (bleeding.reusablePadRegular ?? 0) +
    (bleeding.reusablePadHeavy ?? 0) +
    (bleeding.periodUnderwearLight ?? 0) +
    (bleeding.periodUnderwearHeavy ?? 0);
  const activeCharCount =
    (bleeding.largeClots ? 1 : 0) +
    (visibility.intermenstrualContext && bleeding.intermenstrual ? 1 : 0) +
    (bleeding.postcoital ? 1 : 0);

  const padsBadgeText =
    totalLiners > 0 && totalPads > 0
      ? `${totalLiners} ${totalLiners === 1 ? 'liner' : 'liners'}, ${totalPads} ${totalPads === 1 ? 'pad' : 'pads'}`
      : totalLiners > 0
        ? `${totalLiners} ${totalLiners === 1 ? 'liner' : 'liners'}`
        : totalPads > 0
          ? `${totalPads} ${totalPads === 1 ? 'pad' : 'pads'}`
          : null;

  const reusableBadgeParts: string[] = [];
  if (bleeding.cupDiscMl > 0) reusableBadgeParts.push(`${bleeding.cupDiscMl} mL`);
  if (totalReusableItems > 0) {
    reusableBadgeParts.push(
      `${totalReusableItems} ${totalReusableItems === 1 ? 'item' : 'items'}`
    );
  }
  const reusableBadgeText =
    reusableBadgeParts.length > 0 ? reusableBadgeParts.join(' · ') : '0 logged';

  const [padsExpanded, setPadsExpanded] = useState<boolean>(
    totalPadItems > 0 || (totalTampons === 0 && bleeding.cupDiscMl === 0 && totalReusableItems === 0)
  );
  const [tamponsExpanded, setTamponsExpanded] = useState<boolean>(totalTampons > 0);
  const [reusableExpanded, setReusableExpanded] = useState<boolean>(
    bleeding.cupDiscMl > 0 || totalReusableItems > 0
  );
  const [characteristicsExpanded, setCharacteristicsExpanded] = useState<boolean>(
    activeCharCount > 0
  );

  // Bulk Log Cycle Days state (collapsed by default)
  const todayISO = formatLocalDateISO(new Date());
  const [bulkExpanded, setBulkExpanded] = useState<boolean>(false);
  const [activeDurationPreset, setActiveDurationPreset] = useState<DurationPreset | null>(5);
  const [bulkStartDate, setBulkStartDate] = useState<string>(() =>
    addDaysISO(selectedDate, -4)
  );
  const [bulkEndDate, setBulkEndDate] = useState<string>(selectedDate);
  const [bulkPattern, setBulkPattern] = useState<BulkFlowPattern>('taper');
  const [uniformFlow, setUniformFlow] = useState<BulkFlowLevel>('medium');
  const [bulkBleedingContext, setBulkBleedingContext] = useState<BleedingContext>('period');
  const [includeBaselineCramping, setIncludeBaselineCramping] = useState<boolean>(false);
  const [includeSavedRegimen, setIncludeSavedRegimen] = useState<boolean>(false);
  const [isApplyingBulk, setIsApplyingBulk] = useState<boolean>(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkSuccess, setBulkSuccess] = useState<string | null>(null);

  const currentContext = resolveBleedingContext(bleeding);
  const activeQuickFlow = useMemo<BulkFlowLevel | null>(() => {
    if (
      (bleeding.liners ?? 0) === 0 &&
      bleeding.tamponsLight === 0 &&
      bleeding.tamponsRegular === 0 &&
      bleeding.tamponsSuper === 0 &&
      bleeding.tamponsSuperPlus === 0 &&
      bleeding.cupDiscMl === 0 &&
      (bleeding.reusablePadLight ?? 0) === 0 &&
      (bleeding.reusablePadRegular ?? 0) === 0 &&
      (bleeding.reusablePadHeavy ?? 0) === 0 &&
      (bleeding.periodUnderwearLight ?? 0) === 0 &&
      (bleeding.periodUnderwearHeavy ?? 0) === 0
    ) {
      if (bleeding.padsRegular === 1 && bleeding.padsSuper === 0 && bleeding.padsOvernight === 0) {
        return 'spotting';
      }
      if (bleeding.padsRegular === 2 && bleeding.padsSuper === 0 && bleeding.padsOvernight === 0) {
        return 'light';
      }
      if (bleeding.padsRegular === 2 && bleeding.padsSuper === 1 && bleeding.padsOvernight === 0) {
        return 'medium';
      }
      if (bleeding.padsRegular === 0 && bleeding.padsSuper === 3 && bleeding.padsOvernight === 1) {
        return 'heavy';
      }
    }
    return null;
  }, [bleeding]);

  const handleSelectQuickFlow = (level: BulkFlowLevel) => {
    if (activeQuickFlow === level) {
      onChange({
        ...bleeding,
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
      });
      return;
    }
    onChange(applyFlowLevelToBleedingLog(bleeding, level));
  };

  const handleSelectBleedingContext = (nextContext: BleedingContext) => {
    onChange({
      ...bleeding,
      bleedingContext: nextContext,
      intermenstrual: nextContext === 'intermenstrual',
    });
  };

  const handleSelectDurationPreset = (days: DurationPreset) => {
    const anchorEndDate = bulkEndDate || selectedDate;
    setBulkEndDate(anchorEndDate);
    setBulkStartDate(addDaysISO(anchorEndDate, -(days - 1)));
    setActiveDurationPreset(days);
    setBulkError(null);
    setBulkSuccess(null);
  };

  const rawDayCount =
    bulkStartDate && bulkEndDate ? diffDaysISO(bulkStartDate, bulkEndDate) + 1 : 0;
  const rangeValidationError = useMemo(() => {
    if (!bulkStartDate || !bulkEndDate) {
      return 'Please select both a Start Date and End Date.';
    }
    if (bulkStartDate > bulkEndDate) {
      return 'Start Date must be on or before End Date.';
    }
    if (rawDayCount > 21) {
      return 'Maximum range is 21 consecutive days per bulk entry.';
    }
    return null;
  }, [bulkStartDate, bulkEndDate, rawDayCount]);

  const isValidBulkRange = rangeValidationError === null && rawDayCount >= 1;

  const patternPreview = useMemo(() => {
    if (!isValidBulkRange || bulkPattern === 'uniform') return [];
    const items: { dayNumber: number; level: BulkFlowLevel }[] = [];
    for (let i = 0; i < rawDayCount; i++) {
      items.push({
        dayNumber: i + 1,
        level:
          bulkPattern === 'taper'
            ? getFlowLevelForTaperDay(i, rawDayCount)
            : getFlowLevelForIrregularDay(i),
      });
    }
    return items;
  }, [isValidBulkRange, bulkPattern, rawDayCount]);

  const handleApplyBulkLog = async () => {
    setBulkError(null);
    setBulkSuccess(null);
    if (!isValidBulkRange) {
      setBulkError(rangeValidationError ?? 'Please choose a valid date range.');
      return;
    }
    setIsApplyingBulk(true);
    try {
      const updatedCount = await onBulkLogCycleDays({
        startDate: bulkStartDate,
        endDate: bulkEndDate,
        pattern: bulkPattern,
        uniformFlow,
        bleedingContext: bulkBleedingContext,
        includeBaselineCramping,
        includeSavedRegimen: includeSavedRegimen && savedRegimen.length > 0,
      });
      if (updatedCount > 0) {
        setBulkSuccess(
          `Updated ${updatedCount} cycle ${updatedCount === 1 ? 'day' : 'days'} (${bulkStartDate} to ${bulkEndDate}).`
        );
      } else {
        setBulkError('Unable to apply bulk log for this date range.');
      }
    } catch {
      setBulkError('Failed to save changes to encrypted local storage.');
    } finally {
      setIsApplyingBulk(false);
    }
  };

  const adjustCount = (key: CounterItem['key'], delta: number) => {
    const current = bleeding[key] ?? 0;
    const next = Math.max(0, Math.min(30, current + delta));
    onChange({ ...bleeding, [key]: next });
  };

  const adjustCup = (delta: number) => {
    const next = Math.max(0, Math.min(300, bleeding.cupDiscMl + delta));
    onChange({ ...bleeding, cupDiscMl: next });
  };

  const renderCounterRow = (item: CounterItem) => {
    const count = bleeding[item.key] ?? 0;
    return (
      <div
        key={item.key}
        className="flex items-center justify-between gap-3 py-2.5 border-b border-[var(--border-hairline)] last:border-b-0"
      >
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--text-primary)]">{item.label}</p>
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            ~{item.unitMl} mL each
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => adjustCount(item.key, -1)}
            disabled={count === 0}
            aria-label={`Decrease ${item.label}`}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center disabled:opacity-35 active:scale-95 transition-transform"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent-text)',
            }}
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="w-8 text-center text-base font-semibold tabular-nums">
            {count}
          </span>
          <button
            type="button"
            onClick={() => adjustCount(item.key, 1)}
            aria-label={`Increase ${item.label}`}
            className="min-h-[44px] min-w-[44px] rounded-xl text-white flex items-center justify-center active:scale-95 transition-transform shadow-xs"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Multi-Tone Estimated Daily Blood Loss Summary + Quick Flow & Context Card (Collapsible) */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--accent-soft-bg)',
          border: '1.5px solid var(--accent-border)',
          boxShadow: 'var(--card-shadow)',
        }}
      >
        <button
          type="button"
          onClick={() => setSummaryExpanded((prev) => !prev)}
          aria-expanded={summaryExpanded}
          className="w-full min-h-[44px] p-4 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Droplets className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                Estimated Daily Blood Loss
              </p>
              <p className="text-2xl font-bold tabular-nums mt-0.5 text-[var(--text-primary)]">
                {totalMl} mL
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {totalMl > 0 && (
              <div
                className="px-3.5 py-2 rounded-xl text-xs font-bold tabular-nums shrink-0"
                style={
                  totalMl >= 40
                    ? {
                        backgroundColor: 'var(--accent-primary)',
                        color: '#FFFFFF',
                        border: '1px solid var(--accent-primary)',
                      }
                    : {
                        backgroundColor: 'var(--bg-card)',
                        color: 'var(--accent-text)',
                        border: '1.5px solid var(--accent-border)',
                      }
                }
              >
                {totalMl >= 40 ? 'Heavy Day' : totalMl >= 15 ? 'Moderate' : 'Light'}
              </div>
            )}
            {summaryExpanded ? (
              <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            )}
          </div>
        </button>

        {summaryExpanded && (
          <div className="px-4 pb-4 space-y-3.5">
            <p className="text-xs text-[var(--text-secondary)]">
              Clinical reference: &gt;80 mL per full cycle meets HMB threshold
            </p>

            {/* Quick Flow Level Selector */}
            <div
              className="pt-3 border-t space-y-2.5"
              style={{ borderColor: 'var(--accent-border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--text-primary)]">Quick Flow Level</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Or fine-tune exact products below
                </p>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {UNIFORM_FLOW_OPTIONS.map((opt) => {
                  const active = activeQuickFlow === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelectQuickFlow(opt.value)}
                      aria-pressed={active}
                      className="min-h-[44px] px-1.5 py-1.5 rounded-xl border text-center transition-colors active:scale-[0.98]"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-primary)',
                              borderColor: 'var(--accent-primary)',
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--accent-border)',
                              color: 'var(--text-primary)',
                            }
                      }
                    >
                      <span className="block text-xs font-semibold leading-tight">{opt.label}</span>
                      <span
                        className="block text-[10px] tabular-nums mt-0.5"
                        style={{ opacity: active ? 0.9 : 0.7 }}
                      >
                        {opt.mlHint}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bleeding Context Two-Pill Toggle (shown whenever any flow/bleeding is active) */}
              {visibility.intermenstrualContext &&
                (totalMl > 0 ||
                  activeQuickFlow !== null ||
                  currentContext === 'intermenstrual' ||
                  bleeding.intermenstrual) && (
                <div className="pt-1 space-y-1.5">
                  <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Bleeding Context
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        value: 'period' as const,
                        label: 'Menstrual Period',
                      },
                      {
                        value: 'intermenstrual' as const,
                        label: 'Between Cycles / Unscheduled',
                      },
                    ].map((ctx) => {
                      const active = currentContext === ctx.value;
                      return (
                        <button
                          key={ctx.value}
                          type="button"
                          onClick={() => handleSelectBleedingContext(ctx.value)}
                          aria-pressed={active}
                          className="min-h-[42px] px-2.5 py-1.5 rounded-full border text-[11px] sm:text-xs font-semibold leading-tight transition-colors active:scale-[0.98]"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent-primary)',
                                  borderColor: 'var(--accent-primary)',
                                  color: '#FFFFFF',
                                }
                              : {
                                  backgroundColor: 'var(--bg-card)',
                                  borderColor: 'var(--accent-border)',
                                  color: 'var(--text-secondary)',
                                }
                          }
                        >
                          {ctx.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                    {currentContext === 'intermenstrual'
                      ? 'Logs breakthrough bleeding, intermenstrual spotting, or unscheduled flow without resetting Cycle Day 1.'
                      : 'Counts toward normal menstrual cycle start and bleed duration.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 1. Pads Accordion */}
      {visibility.pads && (
        <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setPadsExpanded((prev) => !prev)}
          aria-expanded={padsExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Pads</h3>
              {padsBadgeText && (
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {padsBadgeText}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Panty Liner, Regular, Super, and Overnight absorption tracking
            </p>
          </div>
          {padsExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {padsExpanded && (
          <div className="px-4 pb-3 pt-1 border-t border-[var(--border-hairline)]">
            {PAD_ITEMS.map(renderCounterRow)}
          </div>
        )}
        </section>
      )}

      {/* 2. Tampons Accordion */}
      {visibility.tampons && (
        <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setTamponsExpanded((prev) => !prev)}
          aria-expanded={tamponsExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Tampons</h3>
              {totalTampons > 0 && (
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {totalTampons} {totalTampons === 1 ? 'tampon' : 'tampons'}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Light, Regular, Super, and Super Plus tracking
            </p>
          </div>
          {tamponsExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {tamponsExpanded && (
          <div className="px-4 pb-3 pt-1 border-t border-[var(--border-hairline)]">
            {TAMPON_ITEMS.map(renderCounterRow)}
          </div>
        )}
        </section>
      )}

      {/* 3. Reusable Products Accordion */}
      {visibility.reusableProducts && (
        <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setReusableExpanded((prev) => !prev)}
          aria-expanded={reusableExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Reusable Products
              </h3>
              <span
                className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  color: 'var(--accent-text)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                {reusableBadgeText}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Cups, discs, cloth pads &amp; period underwear
            </p>
          </div>
          {reusableExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {reusableExpanded && (
          <div className="px-4 pb-3 pt-1 border-t border-[var(--border-hairline)]">
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 py-2.5 border-b border-[var(--border-hairline)]">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Menstrual Cup / Disc (mL)
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Emptied volume in milliliters
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => adjustCup(-5)}
                  disabled={bleeding.cupDiscMl === 0}
                  aria-label="Decrease cup volume by 5 mL"
                  className="min-h-[44px] min-w-[44px] px-2 rounded-xl text-xs font-semibold tabular-nums disabled:opacity-35"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  -5
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={300}
                  value={bleeding.cupDiscMl}
                  onChange={(e) =>
                    onChange({
                      ...bleeding,
                      cupDiscMl: Math.max(0, Math.min(300, Number(e.target.value) || 0)),
                    })
                  }
                  aria-label="Cup or disc volume in mL"
                  className="w-16 min-h-[44px] text-center rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm font-semibold tabular-nums"
                />
                <span className="text-xs text-[var(--text-muted)]">mL</span>
                <button
                  type="button"
                  onClick={() => adjustCup(5)}
                  aria-label="Increase cup volume by 5 mL"
                  className="min-h-[44px] min-w-[44px] px-2 rounded-xl text-white text-xs font-semibold tabular-nums"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  +5
                </button>
              </div>
            </div>

            {REUSABLE_COUNTER_ITEMS.map(renderCounterRow)}
          </div>
        )}
        </section>
      )}

      {/* 4. Bleeding Characteristics Accordion */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setCharacteristicsExpanded((prev) => !prev)}
          aria-expanded={characteristicsExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Bleeding Characteristics
              </h3>
              {activeCharCount > 0 && (
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {activeCharCount} active
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Large clots, intermenstrual, or postcoital bleeding
            </p>
          </div>
          {characteristicsExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {characteristicsExpanded && (
          <div className="px-4 pb-2 pt-1 border-t border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
            {[
              {
                key: 'largeClots' as const,
                label: 'Blood clots larger than a quarter (>2.5 cm)',
                detail: 'Key indicator for Heavy Menstrual Bleeding (HMB) screening',
              },
              {
                key: 'intermenstrual' as const,
                label: 'Bleeding between periods (Intermenstrual)',
                detail: 'Spotting or flow outside expected cycle onset',
              },
              {
                key: 'postcoital' as const,
                label: 'Bleeding after sex (Postcoital)',
                detail: 'Document occurrence for clinical evaluation',
              },
            ].filter((t) => visibility.intermenstrualContext || t.key !== 'intermenstrual').map((toggle) => {
              const active = bleeding[toggle.key];
              return (
                <button
                  key={toggle.key}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => {
                    if (toggle.key === 'intermenstrual') {
                      const nextVal = !active;
                      onChange({
                        ...bleeding,
                        intermenstrual: nextVal,
                        bleedingContext: nextVal ? 'intermenstrual' : 'period',
                      });
                    } else {
                      onChange({ ...bleeding, [toggle.key]: !active });
                    }
                  }}
                  className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)]">{toggle.label}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">{toggle.detail}</p>
                  </div>
                  <span
                    className="w-12 h-7 rounded-full p-1 transition-colors shrink-0 flex items-center"
                    style={{
                      backgroundColor: active ? 'var(--accent-primary)' : 'var(--accent-soft-bg)',
                      border: active
                        ? '1px solid var(--accent-primary)'
                        : '1px solid var(--accent-border)',
                    }}
                  >
                    <span
                      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        active ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Bulk Log Cycle Days Accordion (Collapsed by default) */}
      {visibility.bulkLogCycleDays && (
        <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setBulkExpanded((prev) => !prev)}
          aria-expanded={bulkExpanded}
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
              <CalendarRange className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Bulk Log Cycle Days
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Quickly log multiple period days at once
              </p>
            </div>
          </div>
          {bulkExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {bulkExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
            {/* Quick-Pick Duration Presets */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Quick Duration
              </p>
              <div className="grid grid-cols-3 gap-2">
                {DURATION_PRESETS.map((days) => {
                  const active = activeDurationPreset === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => handleSelectDurationPreset(days)}
                      aria-pressed={active}
                      className="min-h-[44px] px-3 rounded-full border text-xs font-semibold tabular-nums transition-colors active:scale-[0.98]"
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
                      {days} Days
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start Date & End Date Inputs */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="bulk-start-date"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                >
                  Start Date
                </label>
                <input
                  id="bulk-start-date"
                  type="date"
                  value={bulkStartDate}
                  max={todayISO}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setBulkStartDate(nextStart);
                    const nextSpan =
                      nextStart && bulkEndDate ? diffDaysISO(nextStart, bulkEndDate) + 1 : 0;
                    if (nextSpan !== activeDurationPreset) {
                      setActiveDurationPreset(null);
                    }
                    setBulkError(null);
                    setBulkSuccess(null);
                  }}
                  className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs sm:text-sm tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="bulk-end-date"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                >
                  End Date
                </label>
                <input
                  id="bulk-end-date"
                  type="date"
                  value={bulkEndDate}
                  max={todayISO}
                  onChange={(e) => {
                    const nextEnd = e.target.value;
                    setBulkEndDate(nextEnd);
                    const nextSpan =
                      bulkStartDate && nextEnd ? diffDaysISO(bulkStartDate, nextEnd) + 1 : 0;
                    if (nextSpan !== activeDurationPreset) {
                      setActiveDurationPreset(null);
                    }
                    setBulkError(null);
                    setBulkSuccess(null);
                  }}
                  className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs sm:text-sm tabular-nums"
                />
              </div>
            </div>

            {rangeValidationError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {rangeValidationError}
              </p>
            )}

            {/* Flow Pattern Selector */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Flow Pattern
              </p>
              <div className="flex flex-col gap-2">
                {[
                  {
                    value: 'uniform' as const,
                    title: 'Uniform Flow',
                    desc: 'Applies one consistent flow level (Spotting, Light, Medium, or Heavy) across every day in the range',
                  },
                  {
                    value: 'taper' as const,
                    title: 'Typical Taper (Med → Heavy → Light → Spot)',
                    desc: 'Assigns Medium on Day 1, Heavy peak mid-bleed, Light taper, and Spotting on the final day',
                  },
                  {
                    value: 'irregular' as const,
                    title: 'Irregular / Unpredictable',
                    desc: 'Assigns a fluctuating sequence (e.g., Light, Heavy, Spotting, Heavy, Light) for unpredictable or breakthrough bleeding',
                  },
                ].map((opt) => {
                  const active = bulkPattern === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setBulkPattern(opt.value);
                        setBulkSuccess(null);
                      }}
                      aria-pressed={active}
                      className="min-h-[48px] px-3 py-2.5 rounded-xl border text-left transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-soft-bg)',
                              borderColor: 'var(--accent-primary)',
                              color: 'var(--text-primary)',
                            }
                          : {
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      <p
                        className="text-xs font-semibold"
                        style={{ color: active ? 'var(--accent-text)' : 'var(--text-primary)' }}
                      >
                        {opt.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {bulkPattern === 'uniform' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {UNIFORM_FLOW_OPTIONS.map((opt) => {
                    const active = uniformFlow === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setUniformFlow(opt.value);
                          setBulkSuccess(null);
                        }}
                        aria-pressed={active}
                        className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors"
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
                        <span>{opt.label}</span>
                        <span
                          className="text-[11px] tabular-nums"
                          style={{ opacity: active ? 0.9 : 0.7 }}
                        >
                          {opt.mlHint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(bulkPattern === 'taper' || bulkPattern === 'irregular') &&
                patternPreview.length > 0 && (
                <div className="rounded-xl p-2.5 bg-[var(--bg-subtle)] border border-[var(--border-hairline)] space-y-1.5">
                  <p className="text-[11px] font-medium text-[var(--text-muted)]">
                    Day-by-day preview ({patternPreview.length}{' '}
                    {patternPreview.length === 1 ? 'day' : 'days'}):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {patternPreview.map((item) => (
                      <span
                        key={item.dayNumber}
                        className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          border: '1px solid var(--accent-border)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        D{item.dayNumber}: {BULK_FLOW_LABELS[item.level]}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bulk Bleeding Context Selector */}
            {visibility.intermenstrualContext && (
              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Bleeding Context for Batch
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    value: 'period' as const,
                    label: 'Menstrual Period',
                  },
                  {
                    value: 'intermenstrual' as const,
                    label: 'Between Cycles / Unscheduled',
                  },
                ].map((ctx) => {
                  const active = bulkBleedingContext === ctx.value;
                  return (
                    <button
                      key={ctx.value}
                      type="button"
                      onClick={() => {
                        setBulkBleedingContext(ctx.value);
                        setBulkSuccess(null);
                      }}
                      aria-pressed={active}
                      className="min-h-[44px] px-2.5 py-1.5 rounded-full border text-[11px] sm:text-xs font-semibold leading-tight transition-colors active:scale-[0.98]"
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
                      {ctx.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                {bulkBleedingContext === 'intermenstrual'
                  ? 'Tags these days as breakthrough or intermenstrual bleeding without resetting Cycle Day 1.'
                  : 'Counts these days toward normal menstrual cycle start and bleed duration.'}
              </p>
            </div>
            )}

            {/* Optional Quick Add-Ons */}
            <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Optional Quick Add-Ons
              </p>

              <button
                type="button"
                role="checkbox"
                aria-checked={includeBaselineCramping}
                onClick={() => setIncludeBaselineCramping((prev) => !prev)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-start gap-3 text-left"
              >
                <span
                  className="w-5 h-5 mt-0.5 rounded-md flex items-center justify-center border shrink-0"
                  style={
                    includeBaselineCramping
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
                  {includeBaselineCramping && <Check className="w-3.5 h-3.5" />}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Also log baseline pelvic cramping (4/10)
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Applied only to days without an existing pelvic pain score
                  </p>
                </div>
              </button>

              <button
                type="button"
                role="checkbox"
                aria-checked={includeSavedRegimen && savedRegimen.length > 0}
                disabled={savedRegimen.length === 0}
                onClick={() => setIncludeSavedRegimen((prev) => !prev)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-start gap-3 text-left disabled:opacity-50 card-interactive"
              >
                <span
                  className="w-5 h-5 mt-0.5 rounded-md flex items-center justify-center border shrink-0"
                  style={
                    includeSavedRegimen && savedRegimen.length > 0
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
                  {includeSavedRegimen && savedRegimen.length > 0 && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Also log my Saved Active Med Regimen
                    {savedRegimen.length > 0 && (
                      <span className="ml-1.5 text-[11px] font-semibold text-[var(--accent-text)] tabular-nums">
                        ({savedRegimen.length} pinned)
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {savedRegimen.length > 0
                      ? 'Adds pinned regimen medications where not already logged'
                      : 'Pin medications on the Meds tab first to enable'}
                  </p>
                </div>
              </button>
            </div>

            {bulkError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {bulkError}
              </p>
            )}

            {bulkSuccess && (
              <p
                className="text-xs font-semibold text-[var(--accent-text)]"
                role="status"
                aria-live="polite"
              >
                {bulkSuccess}
              </p>
            )}

            <div className="space-y-1.5">
              <button
                type="button"
                disabled={!isValidBulkRange || isApplyingBulk}
                onClick={() => void handleApplyBulkLog()}
                className="w-full min-h-[46px] px-4 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <CalendarRange className="w-4 h-4 shrink-0" />
                {isApplyingBulk
                  ? 'Saving...'
                  : isValidBulkRange
                    ? `Apply to ${rawDayCount} ${rawDayCount === 1 ? 'Day' : 'Days'}`
                    : 'Apply to Cycle Days'}
              </button>
              <p className="text-[11px] text-[var(--text-muted)] text-center">
                Safely merges into existing records without overwriting mood, notes, or custom pain zones.
              </p>
            </div>
          </div>
        )}
        </section>
      )}
    </div>
  );
};
