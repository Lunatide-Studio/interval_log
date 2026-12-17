import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Droplets,
  Eraser,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  TrendingUp,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DailyLog,
  WeightSummary,
  WeightTrendPoint,
  WeightUnit,
} from '../types/health';
import {
  diffDaysISO,
  formatLocalDateISO,
  kgToLbs,
  lbsToKg,
  addDaysISO,
} from '../services/clinicalAnalytics';

type WeightSeriesKey = 'rollingAvg' | 'dailyPoints' | 'flareMarkers';
const WEIGHT_ZOOM_STEPS = [7, 14, 30, 60, 90, 180] as const;

interface WeightTrendsCardProps {
  weightSummary?: WeightSummary;
  allLogs: Record<string, DailyLog>;
  defaultDate?: string;
  preferredWeightUnit: WeightUnit;
  onChangePreferredWeightUnit: (unit: WeightUnit) => void;
  onSaveWeightForDate: (date: string, weightKg: number | undefined) => void;
  isExpanded?: boolean;
  onToggleExpanded?: () => void;
}

const HIDE_WEIGHT_NUMBERS_KEY = 'interval_log_hide_weight_numbers_v1';

function loadHideNumbersPref(): boolean {
  try {
    return window.localStorage.getItem(HIDE_WEIGHT_NUMBERS_KEY) === 'true';
  } catch {
    return false;
  }
}

function convertKgToDisplay(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? Number(kg.toFixed(1)) : kgToLbs(kg);
}

function formatWeightWithUnit(kg: number, unit: WeightUnit): string {
  const val = convertKgToDisplay(kg, unit);
  return `${val.toFixed(1)} ${unit}`;
}

function formatSignedDeltaWithUnit(deltaKg: number, unit: WeightUnit): string {
  const raw = unit === 'kg' ? deltaKg : deltaKg * 2.2046226218;
  const rounded = Number(Math.abs(raw).toFixed(1));
  const sign = raw >= 0 ? '+' : '-';
  return `${sign}${rounded.toFixed(1)} ${unit}`;
}

function formatShortDateLabel(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatFullDateLabel(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function buildSmoothCurvePath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  if (coords.length === 2) {
    return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)} L ${coords[1].x.toFixed(1)} ${coords[1].y.toFixed(1)}`;
  }

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    const minY = Math.min(p1.y, p2.y) - 6;
    const maxY = Math.max(p1.y, p2.y) + 6;
    const clampedCp1y = Math.max(minY, Math.min(maxY, cp1y));
    const clampedCp2y = Math.max(minY, Math.min(maxY, cp2y));

    d += ` C ${cp1x.toFixed(1)} ${clampedCp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${clampedCp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const WeightTrendsCard: React.FC<WeightTrendsCardProps> = ({
  weightSummary,
  allLogs,
  defaultDate,
  preferredWeightUnit,
  onChangePreferredWeightUnit,
  onSaveWeightForDate,
  isExpanded = true,
  onToggleExpanded,
}) => {
  const gradientId = useId();
  const todayISO = formatLocalDateISO(new Date());
  const effectiveDefaultDate = defaultDate && defaultDate <= todayISO ? defaultDate : todayISO;

  const [zoomDays, setZoomDays] = useState<number | null>(30);
  const [panEndDaysAgo, setPanEndDaysAgo] = useState<number>(0);
  const [visibleSeries, setVisibleSeries] = useState<Record<WeightSeriesKey, boolean>>({
    rollingAvg: true,
    dailyPoints: true,
    flareMarkers: true,
  });
  const [hideNumbers, setHideNumbers] = useState<boolean>(() => loadHideNumbersPref());
  const [selectedPointDate, setSelectedPointDate] = useState<string | null>(null);
  const [hoveredPointDate, setHoveredPointDate] = useState<string | null>(null);
  const weightSvgRef = useRef<SVGSVGElement | null>(null);

  // Quick-Entry Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState<string>(effectiveDefaultDate);
  const [modalInput, setModalInput] = useState<string>('');
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(HIDE_WEIGHT_NUMBERS_KEY, hideNumbers ? 'true' : 'false');
    } catch {
      // Ignore storage quota / private browsing errors
    }
  }, [hideNumbers]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  const points = weightSummary?.points ?? [];
  const totalEntries = weightSummary?.totalEntries ?? 0;

  const totalSpanDays = useMemo(() => {
    if (points.length === 0) return 0;
    return Math.max(1, diffDaysISO(points[0].date, todayISO) + 1);
  }, [points, todayISO]);

  const maxPanDaysAgo = useMemo(() => {
    if (zoomDays === null || totalSpanDays <= zoomDays) return 0;
    return Math.max(0, totalSpanDays - zoomDays);
  }, [zoomDays, totalSpanDays]);

  const clampedPanDaysAgo = Math.min(maxPanDaysAgo, Math.max(0, panEndDaysAgo));

  useEffect(() => {
    if (panEndDaysAgo > maxPanDaysAgo) {
      setPanEndDaysAgo(maxPanDaysAgo);
    }
  }, [maxPanDaysAgo, panEndDaysAgo]);

  const windowEndISO = useMemo(
    () => addDaysISO(todayISO, -clampedPanDaysAgo),
    [todayISO, clampedPanDaysAgo]
  );

  const windowStartISO = useMemo(() => {
    if (zoomDays === null) return points[0]?.date ?? todayISO;
    return addDaysISO(windowEndISO, -(zoomDays - 1));
  }, [zoomDays, windowEndISO, points, todayISO]);

  const filteredPoints = useMemo<WeightTrendPoint[]>(() => {
    if (points.length === 0) return [];
    if (zoomDays === null) return points;
    return points.filter((p) => p.date >= windowStartISO && p.date <= windowEndISO);
  }, [points, zoomDays, windowStartISO, windowEndISO]);

  const showRollingAvg = visibleSeries.rollingAvg;
  const showDailyPoints = visibleSeries.dailyPoints;
  const showFlareMarkers = visibleSeries.flareMarkers;
  const hasAnyFlarePoint = useMemo(
    () => points.some((p) => p.hasBloatOrFlare),
    [points]
  );

  const toggleWeightSeries = (key: WeightSeriesKey) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const canZoomIn = zoomDays === null ? totalSpanDays > 7 : zoomDays > 7;
  const canZoomOut = zoomDays !== null && zoomDays < totalSpanDays;
  const canPanEarlier = zoomDays !== null && clampedPanDaysAgo < maxPanDaysAgo;
  const canPanLater = zoomDays !== null && clampedPanDaysAgo > 0;
  const isDefaultView = zoomDays === 30 && clampedPanDaysAgo === 0;

  const handleZoomIn = () => {
    if (!canZoomIn) return;
    if (zoomDays === null) {
      const smaller = WEIGHT_ZOOM_STEPS.filter((s) => s < totalSpanDays);
      const next = smaller.length > 0 ? smaller[smaller.length - 1] : 14;
      setZoomDays(next);
      setPanEndDaysAgo(0);
      return;
    }
    const smaller = WEIGHT_ZOOM_STEPS.filter((s) => s < zoomDays);
    setZoomDays(smaller.length > 0 ? smaller[smaller.length - 1] : Math.max(7, Math.floor(zoomDays / 2)));
  };

  const handleZoomOut = () => {
    if (!canZoomOut || zoomDays === null) return;
    const larger = WEIGHT_ZOOM_STEPS.filter((s) => s > zoomDays && s < totalSpanDays);
    if (larger.length > 0) {
      setZoomDays(larger[0]);
    } else {
      setZoomDays(null);
      setPanEndDaysAgo(0);
    }
  };

  const panStepDays = zoomDays !== null ? Math.max(1, Math.round(zoomDays * 0.5)) : 7;

  const handlePanEarlier = () => {
    if (!canPanEarlier) return;
    setPanEndDaysAgo((prev) => Math.min(maxPanDaysAgo, prev + panStepDays));
  };

  const handlePanLater = () => {
    if (!canPanLater) return;
    setPanEndDaysAgo((prev) => Math.max(0, prev - panStepDays));
  };

  const handleResetView = () => {
    setZoomDays(30);
    setPanEndDaysAgo(0);
  };

  // Reset hovered/selected point if no longer visible in active timeframe
  useEffect(() => {
    if (
      selectedPointDate &&
      !filteredPoints.some((p) => p.date === selectedPointDate)
    ) {
      setSelectedPointDate(null);
    }
    if (
      hoveredPointDate &&
      !filteredPoints.some((p) => p.date === hoveredPointDate)
    ) {
      setHoveredPointDate(null);
    }
  }, [filteredPoints, selectedPointDate, hoveredPointDate]);

  const selectedPoint = useMemo(
    () =>
      selectedPointDate
        ? filteredPoints.find((p) => p.date === selectedPointDate) ?? null
        : null,
    [filteredPoints, selectedPointDate]
  );

  const activeTooltipDate = hoveredPointDate ?? selectedPointDate;

  // Chart geometry (responsive 600x220 SVG)
  const chartData = useMemo(() => {
    if (filteredPoints.length === 0) return null;

    const width = 600;
    const height = 220;
    const padLeft = 52;
    const padRight = 22;
    const padTop = 20;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const displayWeights = filteredPoints.map((p) =>
      convertKgToDisplay(p.weightKg, preferredWeightUnit)
    );
    const displayRolling = filteredPoints.map((p) =>
      convertKgToDisplay(p.rolling7dAvgKg, preferredWeightUnit)
    );

    const allValues = [...displayWeights, ...displayRolling];
    const rawMin = Math.min(...allValues);
    const rawMax = Math.max(...allValues);
    const span = rawMax - rawMin;
    const padVal = span < 1 ? (preferredWeightUnit === 'kg' ? 1.5 : 3) : span * 0.22;
    const yMin = Math.max(0, rawMin - padVal);
    const yMax = rawMax + padVal;
    const ySpan = Math.max(0.5, yMax - yMin);

    const firstDate = filteredPoints[0].date;
    const lastDate = filteredPoints[filteredPoints.length - 1].date;
    const dateSpanDays = Math.max(0, diffDaysISO(firstDate, lastDate));

    const plotted = filteredPoints.map((pt, idx) => {
      let x: number;
      if (filteredPoints.length === 1) {
        x = padLeft + plotW / 2;
      } else if (dateSpanDays > 0) {
        const offset = diffDaysISO(firstDate, pt.date);
        x = padLeft + (offset / dateSpanDays) * plotW;
      } else {
        x = padLeft + (idx / (filteredPoints.length - 1)) * plotW;
      }

      const rawVal = convertKgToDisplay(pt.weightKg, preferredWeightUnit);
      const rollVal = convertKgToDisplay(pt.rolling7dAvgKg, preferredWeightUnit);
      const yPoint = padTop + ((yMax - rawVal) / ySpan) * plotH;
      const yRoll = padTop + ((yMax - rollVal) / ySpan) * plotH;

      return {
        point: pt,
        rawVal,
        rollVal,
        x,
        yPoint,
        yRoll,
      };
    });

    const rollingCoords = plotted.map((p) => ({ x: p.x, y: p.yRoll }));
    const rollingPath = buildSmoothCurvePath(rollingCoords);
    const areaPath =
      plotted.length >= 2
        ? `${rollingPath} L ${rollingCoords[rollingCoords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${rollingCoords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const rawLinePath =
      plotted.length >= 2
        ? plotted
            .map(
              (p, i) =>
                `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yPoint.toFixed(1)}`
            )
            .join(' ')
        : '';

    const yTicks = [0, 0.33, 0.67, 1].map((t) => {
      const val = yMax - t * ySpan;
      const y = padTop + t * plotH;
      return { val, y };
    });

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotH,
      firstDate,
      lastDate,
      plotted,
      rollingPath,
      areaPath,
      rawLinePath,
      yTicks,
    };
  }, [filteredPoints, preferredWeightUnit]);

  const populateModalForDate = (targetDate: string, unit: WeightUnit) => {
    const existingKg = allLogs[targetDate]?.weightKg;
    if (typeof existingKg === 'number' && Number.isFinite(existingKg) && existingKg > 0) {
      setModalInput(convertKgToDisplay(existingKg, unit).toFixed(1));
    } else {
      setModalInput('');
    }
    setModalError(null);
  };

  const openLogWeightModal = (targetDate?: string) => {
    const dateToLoad =
      targetDate && targetDate <= todayISO ? targetDate : effectiveDefaultDate;
    setModalDate(dateToLoad);
    populateModalForDate(dateToLoad, preferredWeightUnit);
    setIsModalOpen(true);
  };

  const handleModalDateChange = (nextDate: string) => {
    setModalDate(nextDate);
    populateModalForDate(nextDate, preferredWeightUnit);
  };

  const handleSwitchUnit = (nextUnit: WeightUnit) => {
    if (nextUnit === preferredWeightUnit) return;
    if (isModalOpen && modalInput.trim()) {
      const parsed = Number.parseFloat(modalInput);
      if (Number.isFinite(parsed) && parsed > 0) {
        const kgVal = preferredWeightUnit === 'kg' ? parsed : lbsToKg(parsed);
        const converted = convertKgToDisplay(kgVal, nextUnit);
        setModalInput(converted.toFixed(1));
      }
    }
    onChangePreferredWeightUnit(nextUnit);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalDate) {
      setModalError('Please choose a valid date.');
      return;
    }
    const trimmed = modalInput.trim();
    if (!trimmed) {
      setModalError('Enter a weight value or tap Remove to clear this date.');
      return;
    }
    const parsed = Number.parseFloat(trimmed);
    const maxAllowed = preferredWeightUnit === 'kg' ? 500 : 1100;
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > maxAllowed) {
      setModalError(
        `Enter a valid weight between 0.1 and ${maxAllowed} ${preferredWeightUnit}.`
      );
      return;
    }

    const kgValue =
      preferredWeightUnit === 'kg' ? Number(parsed.toFixed(2)) : lbsToKg(parsed);
    onSaveWeightForDate(modalDate, kgValue);
    setSelectedPointDate(modalDate);
    setIsModalOpen(false);
  };

  const handleClearModalWeight = () => {
    if (!modalDate) return;
    onSaveWeightForDate(modalDate, undefined);
    if (selectedPointDate === modalDate) {
      setSelectedPointDate(null);
    }
    setIsModalOpen(false);
  };

  // Format Cycle-Phase Fluctuation Insight
  const cyclePhaseInsightText = useMemo(() => {
    if (!weightSummary || weightSummary.totalEntries < 2) {
      return 'Not enough entries yet — log across cycle days to reveal phase patterns.';
    }
    const delta = weightSummary.lutealDeltaKg;
    if (delta === null) {
      return 'Log weight across both Follicular and Luteal phases to compare cycle-linked shifts.';
    }
    const absDisplay =
      preferredWeightUnit === 'kg'
        ? Math.abs(delta)
        : Math.abs(delta * 2.2046226218);
    const thresholdDisplay = preferredWeightUnit === 'kg' ? 0.15 : 0.3;

    if (absDisplay < thresholdDisplay) {
      return hideNumbers
        ? 'Readings stay steady across Luteal and Follicular phases.'
        : `Steady within ±${thresholdDisplay.toFixed(1)} ${preferredWeightUnit} between Luteal and Follicular phases.`;
    }
    const directionWord = delta > 0 ? 'higher' : 'lower';
    if (hideNumbers) {
      return `Typically ${directionWord} during Luteal / Pre-period days compared to Follicular baseline.`;
    }
    return `Typically ${formatSignedDeltaWithUnit(delta, preferredWeightUnit)} ${directionWord} during Luteal / Pre-period days.`;
  }, [weightSummary, preferredWeightUnit, hideNumbers]);

  // Format Bloating / Flare Overlap Insight
  const bloatFlareInsightText = useMemo(() => {
    if (!weightSummary || weightSummary.totalEntries === 0) {
      return 'Overlap with bloating, constipation, or pelvic flares will appear here.';
    }
    if (weightSummary.bloatingFlareDaysCount === 0) {
      return 'No bloating, constipation, or flare symptoms logged on weight-entry days yet.';
    }
    const {
      bloatingFlareDaysCount,
      bloatingFlareHigherDaysCount,
      bloatingFlareMeanDeltaKg,
    } = weightSummary;

    if (bloatingFlareHigherDaysCount > 0) {
      const deltaSuffix =
        !hideNumbers &&
        bloatingFlareMeanDeltaKg !== null &&
        Math.abs(bloatingFlareMeanDeltaKg) >= 0.1
          ? ` (avg ${formatSignedDeltaWithUnit(bloatingFlareMeanDeltaKg, preferredWeightUnit)} vs. calm days)`
          : '';
      return `${bloatingFlareHigherDaysCount} of ${bloatingFlareDaysCount} weight ${
        bloatingFlareDaysCount === 1 ? 'day' : 'days'
      } with bloating, constipation, or pelvic flares coincided with above-average readings${deltaSuffix}.`;
    }
    return `${bloatingFlareDaysCount} weight ${
      bloatingFlareDaysCount === 1 ? 'entry' : 'entries'
    } logged alongside bloating or flares without upward scale shifts.`;
  }, [weightSummary, preferredWeightUnit, hideNumbers]);

  const yesterdayISO = addDaysISO(todayISO, -1);
  const modalExistingWeightKg = allLogs[modalDate]?.weightKg;
  const modalHasExistingWeight =
    typeof modalExistingWeightKg === 'number' &&
    Number.isFinite(modalExistingWeightKg) &&
    modalExistingWeightKg > 0;

  return (
    <>
      <section className="card-surface rounded-2xl overflow-hidden">
        {/* Header Bar (no nested interactive buttons) */}
        <div className="px-4 py-3.5 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div
              className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-text)',
              }}
            >
              <Scale className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Weight Trends
                </h3>
                {totalEntries > 0 && (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {totalEntries} {totalEntries === 1 ? 'entry' : 'entries'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Optional body weight &amp; cycle-linked fluid patterns
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setHideNumbers((prev) => !prev)}
              aria-pressed={hideNumbers}
              aria-label={hideNumbers ? 'Show weight numbers' : 'Hide or blur weight numbers'}
              title={hideNumbers ? 'Show weight numbers' : 'Hide / blur weight numbers'}
              className="min-h-[38px] min-w-[38px] px-2 rounded-xl border flex items-center justify-center transition-colors"
              style={
                hideNumbers
                  ? {
                      backgroundColor: 'var(--accent-soft-bg)',
                      borderColor: 'var(--accent-border)',
                      color: 'var(--accent-text)',
                    }
                  : {
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              {hideNumbers ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>

            {onToggleExpanded && (
              <button
                type="button"
                onClick={onToggleExpanded}
                aria-expanded={isExpanded}
                aria-label={isExpanded ? 'Collapse Weight Trends' : 'Expand Weight Trends'}
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] transition-colors"
              >
                {isExpanded ? (
                  <ChevronUp className="w-5 h-5" />
                ) : (
                  <ChevronDown className="w-5 h-5" />
                )}
              </button>
            )}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              key="weight-trends-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3.5">
            {/* Toolbar: Quick-Log CTA + Synced Unit Toggle */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openLogWeightModal(effectiveDefaultDate)}
                className="min-h-[40px] px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                Log weight
              </button>

              <div className="flex items-center gap-2 flex-wrap">
                {hideNumbers && (
                  <span className="text-[11px] font-medium text-[var(--text-muted)] inline-flex items-center gap-1">
                    <EyeOff className="w-3 h-3" />
                    Numbers hidden
                  </span>
                )}
                <div
                  role="group"
                  aria-label="Weight unit"
                  className="inline-flex rounded-xl p-0.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                >
                  {(['lbs', 'kg'] as WeightUnit[]).map((unit) => {
                    const active = preferredWeightUnit === unit;
                    return (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => handleSwitchUnit(unit)}
                        aria-pressed={active}
                        className="min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--accent-soft-bg)',
                                color: 'var(--accent-text)',
                                border: '1px solid var(--accent-border)',
                              }
                            : {
                                color: 'var(--text-secondary)',
                                border: '1px solid transparent',
                              }
                        }
                      >
                        {unit}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Empty State vs Chart & Insights */}
            {totalEntries === 0 ? (
              <div className="rounded-xl p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center space-y-3">
                <div
                  className="w-10 h-10 rounded-full mx-auto flex items-center justify-center border"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    No weight entries logged yet
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Weight tracking is completely optional. Log gently whenever you want to spot
                    cycle-linked water retention alongside bloating or pelvic flares.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openLogWeightModal(effectiveDefaultDate)}
                  className="min-h-[42px] px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Log first weight
                </button>
              </div>
            ) : (
              <>
                {/* Zoom Presets + Pan & Zoom Controls */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div
                    role="group"
                    aria-label="Weight chart zoom presets"
                    className="inline-flex rounded-xl p-0.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  >
                    {(
                      [
                        { label: '14D', days: 14 },
                        { label: '30D', days: 30 },
                        { label: '90D', days: 90 },
                        { label: 'All', days: null },
                      ] as { label: string; days: number | null }[]
                    ).map((tf) => {
                      const active = zoomDays === tf.days;
                      return (
                        <button
                          key={tf.label}
                          type="button"
                          onClick={() => {
                            setZoomDays(tf.days);
                            if (tf.days === null) setPanEndDaysAgo(0);
                          }}
                          aria-pressed={active}
                          className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  color: 'var(--accent-text)',
                                  border: '1px solid var(--accent-border)',
                                }
                              : {
                                  color: 'var(--text-secondary)',
                                  border: '1px solid transparent',
                                }
                          }
                        >
                          {tf.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handlePanEarlier}
                      disabled={!canPanEarlier}
                      aria-label="Pan weight chart earlier"
                      title="Pan earlier"
                      className="min-h-[34px] min-w-[34px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handlePanLater}
                      disabled={!canPanLater}
                      aria-label="Pan weight chart later"
                      title="Pan later"
                      className="min-h-[34px] min-w-[34px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleZoomIn}
                      disabled={!canZoomIn}
                      aria-label="Zoom in weight chart"
                      title="Zoom in"
                      className="min-h-[34px] min-w-[34px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleZoomOut}
                      disabled={!canZoomOut}
                      aria-label="Zoom out weight chart"
                      title="Zoom out"
                      className="min-h-[34px] min-w-[34px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    {!isDefaultView && (
                      <button
                        type="button"
                        onClick={handleResetView}
                        aria-label="Reset weight chart zoom and pan"
                        className="min-h-[34px] px-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-text)] whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Latest
                      </button>
                    )}
                  </div>
                </div>

                {/* Visible Window & Interactive Legend Series Toggles */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div
                    role="group"
                    aria-label="Toggle weight chart series"
                    className="flex items-center flex-wrap gap-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleWeightSeries('rollingAvg')}
                      aria-pressed={showRollingAvg}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                        showRollingAvg ? '' : 'opacity-50'
                      }`}
                      style={{
                        backgroundColor: showRollingAvg ? 'var(--accent-soft-bg)' : 'var(--bg-canvas)',
                        borderColor: showRollingAvg ? 'var(--accent-border)' : 'var(--border-hairline)',
                        color: showRollingAvg ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      <span
                        className="w-3.5 h-0.5 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                      />
                      <span className={showRollingAvg ? '' : 'line-through'}>7-day avg</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleWeightSeries('dailyPoints')}
                      aria-pressed={showDailyPoints}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                        showDailyPoints ? '' : 'opacity-50'
                      }`}
                      style={{
                        backgroundColor: showDailyPoints ? 'var(--bg-card)' : 'var(--bg-canvas)',
                        borderColor: showDailyPoints ? 'var(--accent-border)' : 'var(--border-hairline)',
                        color: showDailyPoints ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full border-2 inline-block shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--accent-primary)',
                        }}
                      />
                      <span className={showDailyPoints ? '' : 'line-through'}>Daily log</span>
                    </button>

                    {hasAnyFlarePoint && (
                      <button
                        type="button"
                        onClick={() => toggleWeightSeries('flareMarkers')}
                        aria-pressed={showFlareMarkers}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                          showFlareMarkers ? '' : 'opacity-50'
                        }`}
                        style={{
                          backgroundColor: showFlareMarkers ? 'var(--accent-soft-bg)' : 'var(--bg-canvas)',
                          borderColor: showFlareMarkers ? 'var(--accent-border)' : 'var(--border-hairline)',
                          color: showFlareMarkers ? 'var(--text-primary)' : 'var(--text-muted)',
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border inline-block shrink-0"
                          style={{
                            backgroundColor: 'var(--accent-soft-bg)',
                            borderColor: 'var(--accent-border)',
                          }}
                        />
                        <span className={showFlareMarkers ? '' : 'line-through'}>Flare days</span>
                      </button>
                    )}
                  </div>

                  {zoomDays !== null && (
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {formatShortDateLabel(windowStartISO)} – {formatShortDateLabel(windowEndISO)}
                    </span>
                  )}
                </div>

                {/* Gentle Trend Line Chart with Interactive Floating Tooltip */}
                {chartData ? (
                  <div className="rounded-xl p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2">
                    <div
                      className="relative"
                      onMouseLeave={() => setHoveredPointDate(null)}
                      onWheel={(e) => {
                        if (e.ctrlKey || e.metaKey) {
                          e.preventDefault();
                          if (e.deltaY < 0) handleZoomIn();
                          else if (e.deltaY > 0) handleZoomOut();
                          return;
                        }
                        if (
                          zoomDays !== null &&
                          maxPanDaysAgo > 0 &&
                          Math.abs(e.deltaX) > Math.abs(e.deltaY) &&
                          Math.abs(e.deltaX) > 12
                        ) {
                          e.preventDefault();
                          const shift = Math.max(1, Math.round(zoomDays * 0.15));
                          if (e.deltaX < 0) {
                            setPanEndDaysAgo((prev) => Math.min(maxPanDaysAgo, prev + shift));
                          } else {
                            setPanEndDaysAgo((prev) => Math.max(0, prev - shift));
                          }
                        }
                      }}
                    >
                      <svg
                        ref={weightSvgRef}
                        viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                        className="w-full h-auto block select-none overflow-visible cursor-crosshair"
                        role="img"
                        aria-label="Weight trend and 7-day rolling average chart"
                        onPointerMove={(e) => {
                          if (e.pointerType === 'touch') return;
                          const svg = weightSvgRef.current;
                          if (!svg || chartData.plotted.length === 0) return;
                          const rect = svg.getBoundingClientRect();
                          if (rect.width <= 0) return;
                          const svgX = ((e.clientX - rect.left) / rect.width) * chartData.width;
                          let nearest = chartData.plotted[0];
                          let bestDist = Math.abs(nearest.x - svgX);
                          for (let i = 1; i < chartData.plotted.length; i++) {
                            const dist = Math.abs(chartData.plotted[i].x - svgX);
                            if (dist < bestDist) {
                              bestDist = dist;
                              nearest = chartData.plotted[i];
                            }
                          }
                          if (bestDist <= 42) {
                            setHoveredPointDate(nearest.point.date);
                          } else {
                            setHoveredPointDate(null);
                          }
                        }}
                      >
                        <defs>
                          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                            <stop
                              offset="0%"
                              stopColor="var(--accent-primary)"
                              stopOpacity="0.22"
                            />
                            <stop
                              offset="100%"
                              stopColor="var(--accent-primary)"
                              stopOpacity="0.0"
                            />
                          </linearGradient>
                        </defs>

                        {/* Horizontal Gridlines & Y-axis Labels */}
                        {chartData.yTicks.map((tick, idx) => (
                          <g key={idx}>
                            <line
                              x1={chartData.padLeft}
                              y1={tick.y}
                              x2={chartData.width - chartData.padRight}
                              y2={tick.y}
                              stroke="var(--border-hairline)"
                              strokeDasharray="3 4"
                              strokeWidth="1"
                            />
                            <text
                              x={chartData.padLeft - 8}
                              y={tick.y + 3.5}
                              textAnchor="end"
                              fontSize="10.5"
                              fill="var(--text-muted)"
                              style={{
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {hideNumbers ? '•••' : tick.val.toFixed(1)}
                            </text>
                          </g>
                        ))}

                        {/* X-axis Boundary Labels */}
                        <text
                          x={chartData.padLeft}
                          y={chartData.height - 10}
                          textAnchor="start"
                          fontSize="10.5"
                          fill="var(--text-muted)"
                        >
                          {formatShortDateLabel(chartData.firstDate)}
                        </text>
                        {chartData.firstDate !== chartData.lastDate && (
                          <text
                            x={chartData.width - chartData.padRight}
                            y={chartData.height - 10}
                            textAnchor="end"
                            fontSize="10.5"
                            fill="var(--text-muted)"
                          >
                            {formatShortDateLabel(chartData.lastDate)}
                          </text>
                        )}

                        {/* Area Wash under 7-day Rolling Average */}
                        {showRollingAvg && chartData.areaPath && (
                          <path d={chartData.areaPath} fill={`url(#${gradientId})`} />
                        )}

                        {/* Subtle Dashed Connector for Raw Daily Points */}
                        {showDailyPoints && chartData.rawLinePath && (
                          <path
                            d={chartData.rawLinePath}
                            fill="none"
                            stroke="var(--accent-border)"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                          />
                        )}

                        {/* Smooth 7-day Rolling Average Curve */}
                        {showRollingAvg &&
                          chartData.rollingPath &&
                          chartData.plotted.length >= 2 && (
                            <path
                              d={chartData.rollingPath}
                              fill="none"
                              stroke="var(--accent-primary)"
                              strokeWidth="2.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}

                        {/* Tappable & Hoverable Daily Weight Points */}
                        {chartData.plotted.map((item) => {
                          const isSelected = selectedPointDate === item.point.date;
                          const isActive = activeTooltipDate === item.point.date;
                          const activeY = showDailyPoints ? item.yPoint : item.yRoll;
                          return (
                            <g
                              key={item.point.date}
                              className="cursor-pointer"
                              role="button"
                              tabIndex={0}
                              aria-label={`Inspect entry for ${item.point.date}`}
                              onPointerEnter={() => setHoveredPointDate(item.point.date)}
                              onFocus={() => setHoveredPointDate(item.point.date)}
                              onBlur={() => setHoveredPointDate(null)}
                              onClick={() =>
                                setSelectedPointDate((prev) =>
                                  prev === item.point.date ? null : item.point.date
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelectedPointDate((prev) =>
                                    prev === item.point.date ? null : item.point.date
                                  );
                                } else if (e.key === 'Escape') {
                                  setSelectedPointDate(null);
                                  setHoveredPointDate(null);
                                }
                              }}
                            >
                              {isActive && (
                                <line
                                  x1={item.x}
                                  y1={chartData.padTop}
                                  x2={item.x}
                                  y2={chartData.padTop + chartData.plotH}
                                  stroke="var(--accent-border)"
                                  strokeDasharray="3 3"
                                  strokeWidth="1.5"
                                />
                              )}
                              {showFlareMarkers && item.point.hasBloatOrFlare && (
                                <circle
                                  cx={item.x}
                                  cy={activeY}
                                  r={isActive ? 9 : 7}
                                  fill="var(--accent-soft-bg)"
                                  stroke="var(--accent-border)"
                                  strokeWidth="1"
                                />
                              )}
                              {(showDailyPoints || isActive) && (
                                <circle
                                  cx={item.x}
                                  cy={activeY}
                                  r={isActive ? 5.5 : 4}
                                  fill={
                                    isSelected || isActive
                                      ? 'var(--accent-primary)'
                                      : 'var(--bg-card)'
                                  }
                                  stroke="var(--accent-primary)"
                                  strokeWidth={isActive ? 2.5 : 2}
                                />
                              )}
                              {/* Expanded touch target */}
                              <circle
                                cx={item.x}
                                cy={activeY}
                                r="15"
                                fill="transparent"
                              />
                            </g>
                          );
                        })}
                      </svg>

                      {/* Anchored Floating Weight Tooltip */}
                      {(() => {
                        const activeItem = activeTooltipDate
                          ? chartData.plotted.find((p) => p.point.date === activeTooltipDate) ??
                            null
                          : null;
                        if (!activeItem) return null;
                        const pct = (activeItem.x / chartData.width) * 100;
                        const alignRight = pct > 52;
                        return (
                          <div
                            role="status"
                            aria-live="polite"
                            className="pointer-events-none absolute top-1 z-20 w-[200px] rounded-xl border p-2.5 shadow-lg backdrop-blur-md"
                            style={{
                              left: alignRight
                                ? `clamp(4px, calc(${pct.toFixed(2)}% - 208px), calc(100% - 204px))`
                                : `clamp(4px, calc(${pct.toFixed(2)}% + 8px), calc(100% - 204px))`,
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--accent-border)',
                            }}
                          >
                            <p className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                              {formatFullDateLabel(activeItem.point.date)}
                            </p>
                            <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                              {activeItem.point.date}
                              {activeItem.point.cyclePhase !== 'Unclassified'
                                ? ` · ${activeItem.point.cyclePhase}${
                                    activeItem.point.cycleDay !== null
                                      ? ` D${activeItem.point.cycleDay}`
                                      : ''
                                  }`
                                : ''}
                            </p>
                            <div className="mt-1.5 pt-1.5 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                              <div>
                                <p className="text-[10px] text-[var(--text-muted)]">Logged</p>
                                <p
                                  className={`font-semibold text-[var(--text-primary)] ${
                                    hideNumbers ? 'blur-[4px]' : ''
                                  }`}
                                >
                                  {hideNumbers
                                    ? '•••'
                                    : formatWeightWithUnit(
                                        activeItem.point.weightKg,
                                        preferredWeightUnit
                                      )}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] text-[var(--text-muted)]">7-Day Avg</p>
                                <p
                                  className={`font-semibold text-[var(--accent-text)] ${
                                    hideNumbers ? 'blur-[4px]' : ''
                                  }`}
                                >
                                  {hideNumbers
                                    ? '•••'
                                    : formatWeightWithUnit(
                                        activeItem.point.rolling7dAvgKg,
                                        preferredWeightUnit
                                      )}
                                </p>
                              </div>
                            </div>
                            {activeItem.point.hasBloatOrFlare && (
                              <p className="mt-1 text-[10px] text-[var(--accent-text)]">
                                Fluid retention / flare logged
                              </p>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    {filteredPoints.length === 1 ? (
                      <p className="text-[11px] text-[var(--text-muted)] text-center pb-1">
                        Hover or tap the dot to inspect · Log 1 more day to draw a trend line
                      </p>
                    ) : (
                      <p className="text-[11px] text-[var(--text-muted)] text-center pb-1">
                        Zoom, pan, or toggle legend series · Hover or tap points to inspect
                      </p>
                    )}

                    {/* Theme-Styled Point Inspection Tooltip Panel */}
                    {selectedPoint && (
                      <div
                        className="rounded-xl p-3 border space-y-2 transition-all"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--accent-border)',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--text-primary)]">
                              {formatFullDateLabel(selectedPoint.date)}
                            </p>
                            <div className="flex items-center gap-1.5 flex-wrap mt-1">
                              {selectedPoint.cyclePhase !== 'Unclassified' && (
                                <span
                                  className="px-2 py-0.5 rounded-lg text-[10px] font-semibold"
                                  style={{
                                    backgroundColor: 'var(--accent-soft-bg)',
                                    color: 'var(--accent-text)',
                                    border: '1px solid var(--accent-border)',
                                  }}
                                >
                                  {selectedPoint.cyclePhase}
                                  {selectedPoint.cycleDay !== null
                                    ? ` · Day ${selectedPoint.cycleDay}`
                                    : ''}
                                </span>
                              )}
                              {selectedPoint.hasBloatOrFlare && (
                                <span
                                  className="px-2 py-0.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1"
                                  style={{
                                    backgroundColor: 'var(--bg-subtle)',
                                    color: 'var(--text-secondary)',
                                    border: '1px solid var(--border-hairline)',
                                  }}
                                >
                                  <Droplets className="w-2.5 h-2.5 text-[var(--accent-text)]" />
                                  Fluid / flare day
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openLogWeightModal(selectedPoint.date)}
                              className="min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--accent-text)]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedPointDate(null)}
                              aria-label="Close entry details"
                              className="min-h-[30px] min-w-[30px] rounded-lg flex items-center justify-center text-[var(--text-muted)]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <div className="rounded-lg px-2.5 py-1.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                            <p className="text-[10px] text-[var(--text-muted)]">Logged Weight</p>
                            <p
                              className={`text-sm font-bold tabular-nums text-[var(--text-primary)] ${
                                hideNumbers ? 'blur-[5px] select-none' : ''
                              }`}
                            >
                              {hideNumbers
                                ? '•••'
                                : formatWeightWithUnit(
                                    selectedPoint.weightKg,
                                    preferredWeightUnit
                                  )}
                            </p>
                          </div>
                          <div className="rounded-lg px-2.5 py-1.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                            <p className="text-[10px] text-[var(--text-muted)]">7-Day Average</p>
                            <p
                              className={`text-sm font-bold tabular-nums text-[var(--accent-text)] ${
                                hideNumbers ? 'blur-[5px] select-none' : ''
                              }`}
                            >
                              {hideNumbers
                                ? '•••'
                                : formatWeightWithUnit(
                                    selectedPoint.rolling7dAvgKg,
                                    preferredWeightUnit
                                  )}
                            </p>
                          </div>
                        </div>

                        {selectedPoint.symptoms.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {selectedPoint.symptoms.map((sym) => (
                              <span
                                key={sym}
                                className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]"
                              >
                                {sym}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center space-y-2">
                    <p className="text-xs text-[var(--text-secondary)]">
                      No weight entries logged between {formatShortDateLabel(windowStartISO)} and{' '}
                      {formatShortDateLabel(windowEndISO)}.
                    </p>
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      {canPanEarlier && (
                        <button
                          type="button"
                          onClick={handlePanEarlier}
                          className="min-h-[36px] px-3 rounded-xl text-xs font-semibold border border-[var(--border-hairline)] text-[var(--text-primary)] bg-[var(--bg-card)]"
                        >
                          Pan Earlier
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setZoomDays(null);
                          setPanEndDaysAgo(0);
                        }}
                        className="min-h-[36px] px-3 rounded-xl text-xs font-semibold border border-[var(--accent-border)] text-[var(--accent-text)] bg-[var(--accent-soft-bg)]"
                      >
                        View All ({totalEntries})
                      </button>
                    </div>
                  </div>
                )}

                {/* Concise Cycle & Symptom Correlation Callout Cards */}
                <div className="grid grid-cols-1 gap-2.5">
                  {/* Callout 1: Latest & Rolling Average */}
                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Latest &amp; 7-Day Rolling Average
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {weightSummary && weightSummary.totalEntries >= 2 && weightSummary.latestDate
                          ? `Latest on ${formatShortDateLabel(weightSummary.latestDate)}`
                          : 'Not enough entries yet'}
                      </p>
                    </div>
                    {weightSummary &&
                    weightSummary.totalEntries >= 2 &&
                    weightSummary.latestWeightKg !== null &&
                    weightSummary.rolling7DayAvgKg !== null ? (
                      <div className="text-right shrink-0">
                        <p
                          className={`text-sm font-bold tabular-nums text-[var(--text-primary)] ${
                            hideNumbers ? 'blur-[5px] select-none' : ''
                          }`}
                        >
                          {hideNumbers
                            ? '•••'
                            : formatWeightWithUnit(
                                weightSummary.latestWeightKg,
                                preferredWeightUnit
                              )}
                        </p>
                        <p
                          className={`text-[11px] tabular-nums text-[var(--accent-text)] font-medium ${
                            hideNumbers ? 'blur-[4px] select-none' : ''
                          }`}
                        >
                          {hideNumbers
                            ? '7d avg •••'
                            : `7d avg ${formatWeightWithUnit(
                                weightSummary.rolling7DayAvgKg,
                                preferredWeightUnit
                              )}`}
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs font-semibold text-[var(--text-muted)] shrink-0">
                        {weightSummary?.latestWeightKg
                          ? hideNumbers
                            ? '•••'
                            : formatWeightWithUnit(
                                weightSummary.latestWeightKg,
                                preferredWeightUnit
                              )
                          : '—'}
                      </span>
                    )}
                  </div>

                  {/* Callout 2: Cycle-Phase Fluctuation */}
                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Cycle-Phase Fluctuation
                      </p>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                      {cyclePhaseInsightText}
                    </p>
                  </div>

                  {/* Callout 3: Bloating / Flare Overlap */}
                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                      <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        Bloating / Flare Overlap
                      </p>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                      {bloatFlareInsightText}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Quick-Entry Log Weight Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            key="log-weight-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsModalOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="log-weight-modal-title"
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-md rounded-t-3xl sm:rounded-2xl card-surface border border-[var(--border-hairline)] shadow-xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="log-weight-modal-title"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Log Body Weight
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Updates your encrypted local daily log immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close Log Weight modal"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              {/* Date Picker + Quick Date Pills */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="modal-weight-date"
                    className="text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Date
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[
                      { label: 'Today', date: todayISO },
                      { label: 'Yesterday', date: yesterdayISO },
                    ].map((opt) => {
                      const active = modalDate === opt.date;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => handleModalDateChange(opt.date)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  borderColor: 'var(--accent-border)',
                                  color: 'var(--accent-text)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-canvas)',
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
                <input
                  id="modal-weight-date"
                  type="date"
                  max={todayISO}
                  value={modalDate}
                  onChange={(e) => handleModalDateChange(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] tabular-nums"
                />
              </div>

              {/* Numeric Input + Unit Switcher */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="modal-weight-input"
                    className="text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Weight ({preferredWeightUnit})
                  </label>
                  <div
                    role="group"
                    aria-label="Modal weight unit"
                    className="inline-flex rounded-xl p-0.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                  >
                    {(['lbs', 'kg'] as WeightUnit[]).map((unit) => {
                      const active = preferredWeightUnit === unit;
                      return (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => handleSwitchUnit(unit)}
                          aria-pressed={active}
                          className="min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  color: 'var(--accent-text)',
                                  border: '1px solid var(--accent-border)',
                                }
                              : {
                                  color: 'var(--text-secondary)',
                                  border: '1px solid transparent',
                                }
                          }
                        >
                          {unit}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="modal-weight-input"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0.1"
                    max={preferredWeightUnit === 'kg' ? 500 : 1100}
                    autoFocus
                    value={modalInput}
                    onChange={(e) => {
                      setModalInput(e.target.value);
                      if (modalError) setModalError(null);
                    }}
                    placeholder={preferredWeightUnit === 'kg' ? 'e.g., 68.0' : 'e.g., 150.0'}
                    className="flex-1 min-h-[48px] rounded-xl px-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-base font-semibold text-[var(--text-primary)] tabular-nums"
                  />
                  <span className="text-sm font-semibold text-[var(--text-muted)] px-1">
                    {preferredWeightUnit}
                  </span>
                </div>

                {modalError && (
                  <p className="text-xs text-[var(--accent-text)] font-medium">
                    {modalError}
                  </p>
                )}
              </div>

              {/* Encryption Note + Action Buttons */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-text)]">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  Encrypted locally
                </span>

                <div className="flex items-center gap-2">
                  {modalHasExistingWeight && (
                    <button
                      type="button"
                      onClick={handleClearModalWeight}
                      className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                  <button
                    type="submit"
                    className="min-h-[42px] px-5 rounded-xl text-white text-xs font-semibold"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    Save Weight
                  </button>
                </div>
              </div>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
