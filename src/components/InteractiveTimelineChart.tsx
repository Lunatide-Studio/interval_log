import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AnnotatedDay,
  FeatureVisibility,
  WeightUnit,
} from '../types/health';
import {
  getNormalizedDayMedications,
  kgToLbs,
  parseISODateLocal,
} from '../services/clinicalAnalytics';

const ZOOM_STEPS = [7, 14, 30, 60, 90, 180, 365] as const;

type SeriesKey = 'luteal' | 'postBleed' | 'bleeding' | 'pain' | 'mood';

interface InteractiveTimelineChartProps {
  annotatedDays: AnnotatedDay[];
  accentHex: string;
  featureVisibility: FeatureVisibility;
  preferredWeightUnit?: WeightUnit;
}

function formatReadableDate(iso: string): string {
  const dt = parseISODateLocal(iso);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortAxisDate(iso: string): string {
  const dt = parseISODateLocal(iso);
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export const InteractiveTimelineChart: React.FC<InteractiveTimelineChartProps> = ({
  annotatedDays,
  accentHex,
  featureVisibility,
  preferredWeightUnit = 'lbs',
}) => {
  const totalDays = annotatedDays.length;

  // Window size in days (null means show full history up to totalDays)
  const [windowDays, setWindowDays] = useState<number>(90);
  // Pan end index (inclusive, defaults to latest day = totalDays - 1)
  const [panEndOffsetFromLatest, setPanEndOffsetFromLatest] = useState<number>(0);

  // Interactive legend toggles
  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    luteal: true,
    postBleed: true,
    bleeding: true,
    pain: true,
    mood: true,
  });

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const effectiveWindow = useMemo(() => {
    if (totalDays === 0) return 0;
    return Math.min(totalDays, Math.max(3, windowDays));
  }, [totalDays, windowDays]);

  const maxOffset = Math.max(0, totalDays - effectiveWindow);
  const clampedOffset = Math.min(maxOffset, Math.max(0, panEndOffsetFromLatest));

  useEffect(() => {
    if (panEndOffsetFromLatest > maxOffset) {
      setPanEndOffsetFromLatest(maxOffset);
    }
  }, [maxOffset, panEndOffsetFromLatest]);

  const sliceStartIdx = Math.max(0, totalDays - clampedOffset - effectiveWindow);
  const sliceEndIdx = Math.max(sliceStartIdx, totalDays - clampedOffset);

  const slice = useMemo(
    () => annotatedDays.slice(sliceStartIdx, sliceEndIdx),
    [annotatedDays, sliceStartIdx, sliceEndIdx]
  );

  const featureBleedingEnabled = featureVisibility.bleeding.enabled;
  const featurePainEnabled = featureVisibility.pain.enabled;
  const featureMoodEnabled = featureVisibility.mood.enabled;
  const showMeds = featureVisibility.tabs.meds;
  const showWeight = featureVisibility.journal.weightTracking;

  const showLuteal = visibleSeries.luteal;
  const showPostBleed = visibleSeries.postBleed;
  const showBleeding = featureBleedingEnabled && visibleSeries.bleeding;
  const showPain = featurePainEnabled && visibleSeries.pain;
  const showMood = featureMoodEnabled && visibleSeries.mood;

  // Keep inspected index inside visible slice bounds
  useEffect(() => {
    setHoveredIdx((prev) => (prev !== null && prev >= slice.length ? null : prev));
    setPinnedIdx((prev) => (prev !== null && prev >= slice.length ? null : prev));
  }, [slice.length]);

  const activeIdx = hoveredIdx ?? pinnedIdx;
  const activeDay = activeIdx !== null ? slice[activeIdx] ?? null : null;

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const applyZoom = (nextDays: number, anchorFraction = 0.5) => {
    if (totalDays === 0) return;
    const clampedNext = Math.min(totalDays, Math.max(7, nextDays));
    if (clampedNext === totalDays) {
      setWindowDays(totalDays);
      setPanEndOffsetFromLatest(0);
      setPinnedIdx(null);
      setHoveredIdx(null);
      return;
    }

    // Keep anchor point stable while zooming
    const currentEnd = sliceEndIdx;
    const currentStart = sliceStartIdx;
    const currentSpan = Math.max(1, currentEnd - currentStart);
    const anchorGlobalIdx = currentStart + anchorFraction * currentSpan;
    const newStart = Math.round(anchorGlobalIdx - anchorFraction * clampedNext);
    const newEnd = Math.min(totalDays, Math.max(clampedNext, newStart + clampedNext));
    const nextOffset = Math.max(0, totalDays - newEnd);

    setWindowDays(nextDays);
    setPanEndOffsetFromLatest(nextOffset);
    setPinnedIdx(null);
    setHoveredIdx(null);
  };

  const canZoomIn = effectiveWindow > Math.min(7, totalDays);
  const canZoomOut = effectiveWindow < totalDays;
  const canPanEarlier = sliceStartIdx > 0;
  const canPanLater = clampedOffset > 0;
  const isDefaultView =
    clampedOffset === 0 &&
    (windowDays === 90 || (totalDays <= 90 && effectiveWindow === totalDays));

  const handleZoomIn = () => {
    if (!canZoomIn) return;
    const smallerSteps = ZOOM_STEPS.filter((s) => s < effectiveWindow);
    const next =
      smallerSteps.length > 0
        ? smallerSteps[smallerSteps.length - 1]
        : Math.max(7, Math.floor(effectiveWindow / 2));
    applyZoom(next, activeIdx !== null ? activeIdx / Math.max(1, slice.length - 1) : 0.75);
  };

  const handleZoomOut = () => {
    if (!canZoomOut) return;
    const largerSteps = ZOOM_STEPS.filter((s) => s > effectiveWindow && s <= totalDays);
    const next = largerSteps.length > 0 ? largerSteps[0] : totalDays;
    applyZoom(next, activeIdx !== null ? activeIdx / Math.max(1, slice.length - 1) : 0.75);
  };

  const panStepDays = Math.max(1, Math.round(effectiveWindow * 0.5));

  const handlePanEarlier = () => {
    if (!canPanEarlier) return;
    setPanEndOffsetFromLatest((prev) => Math.min(maxOffset, prev + panStepDays));
    setPinnedIdx(null);
    setHoveredIdx(null);
  };

  const handlePanLater = () => {
    if (!canPanLater) return;
    setPanEndOffsetFromLatest((prev) => Math.max(0, prev - panStepDays));
    setPinnedIdx(null);
    setHoveredIdx(null);
  };

  const handleResetView = () => {
    setWindowDays(90);
    setPanEndOffsetFromLatest(0);
    setPinnedIdx(null);
    setHoveredIdx(null);
  };

  const chart = useMemo(() => {
    const width = 680;
    const height = 250;
    const padLeft = showPain || showMood ? 36 : 18;
    const padRight = showBleeding ? 44 : 18;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const count = Math.max(1, slice.length);
    const stepX = plotW / count;
    const maxBleed = Math.max(80, ...slice.map((d) => d.bleedMl));

    const painPoints: string[] = [];
    const drspPoints: string[] = [];

    const items = slice.map((day, idx) => {
      const xStart = padLeft + idx * stepX;
      const xCenter = xStart + stepX / 2;
      const bleedH = day.bleedMl > 0 ? (day.bleedMl / maxBleed) * plotH : 0;
      const bleedY = padTop + plotH - bleedH;
      const painVal = Math.max(0, Math.min(10, day.log.pain.severity));
      const painY = padTop + plotH - (painVal / 10) * plotH;
      const drspNorm = Math.max(0, Math.min(1, (day.drspMean - 1) / 5));
      const drspY = padTop + plotH - drspNorm * plotH;

      painPoints.push(`${idx === 0 ? 'M' : 'L'} ${xCenter.toFixed(1)} ${painY.toFixed(1)}`);
      drspPoints.push(`${idx === 0 ? 'M' : 'L'} ${xCenter.toFixed(1)} ${drspY.toFixed(1)}`);

      const medsCount = getNormalizedDayMedications(day.log).length;
      const hasData =
        day.bleedMl > 0 ||
        painVal > 0 ||
        day.drspMean > 1 ||
        medsCount > 0 ||
        typeof day.log.weightKg === 'number';

      return {
        idx,
        day,
        xStart,
        xCenter,
        stepX,
        barW: Math.max(1.5, stepX - (count > 60 ? 1 : count > 30 ? 2 : 4)),
        bleedH,
        bleedY,
        painVal,
        painY,
        drspY,
        medsCount,
        hasData,
      };
    });

    const tickCount = Math.min(6, slice.length);
    const xTicks: { idx: number; x: number; label: string }[] = [];
    if (slice.length > 0) {
      const seenIdx = new Set<number>();
      for (let t = 0; t < tickCount; t++) {
        const idx = Math.min(
          slice.length - 1,
          Math.round((t * (slice.length - 1)) / Math.max(1, tickCount - 1))
        );
        if (seenIdx.has(idx)) continue;
        seenIdx.add(idx);
        xTicks.push({
          idx,
          x: padLeft + idx * stepX + stepX / 2,
          label: formatShortAxisDate(slice[idx].date),
        });
      }
    }

    const yGrid = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padTop + plotH * t,
      painTick: Math.round(10 - 10 * t),
      bleedTick: Math.round(maxBleed - maxBleed * t),
    }));

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      stepX,
      maxBleed,
      items,
      painPath: painPoints.join(' '),
      drspPath: drspPoints.join(' '),
      xTicks,
      yGrid,
    };
  }, [slice, showBleeding, showPain, showMood]);

  const resolveIdxFromClientX = (clientX: number): number | null => {
    const svg = svgRef.current;
    if (!svg || slice.length === 0) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const svgX = ((clientX - rect.left) / rect.width) * chart.width;
    const relX = svgX - chart.padLeft;
    if (relX < -10 || relX > chart.plotW + 10) return null;
    const rawIdx = Math.floor(relX / chart.stepX);
    return Math.max(0, Math.min(slice.length - 1, rawIdx));
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch' && pinnedIdx === null) return;
    const idx = resolveIdxFromClientX(e.clientX);
    if (idx !== null) {
      setHoveredIdx(idx);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const idx = resolveIdxFromClientX(e.clientX);
    if (idx === null) return;
    if (e.pointerType === 'touch') {
      setPinnedIdx(idx);
      setHoveredIdx(null);
    } else {
      setPinnedIdx((prev) => (prev === idx ? null : idx));
      setHoveredIdx(idx);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Ctrl/Meta + wheel zooms; horizontal trackpad swipe pans when zoomed
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (e.deltaY < 0) handleZoomIn();
      else if (e.deltaY > 0) handleZoomOut();
      return;
    }
    if (maxOffset > 0 && Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 12) {
      e.preventDefault();
      const shift = Math.max(1, Math.round(effectiveWindow * 0.15));
      if (e.deltaX < 0) {
        setPanEndOffsetFromLatest((prev) => Math.min(maxOffset, prev + shift));
      } else {
        setPanEndOffsetFromLatest((prev) => Math.max(0, prev - shift));
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (slice.length === 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const base = activeIdx ?? -1;
      if (base + 1 >= slice.length && canPanLater) {
        setPanEndOffsetFromLatest((prev) => Math.max(0, prev - 1));
      } else {
        const next = Math.min(slice.length - 1, base + 1);
        setPinnedIdx(next);
        setHoveredIdx(next);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const base = activeIdx ?? slice.length;
      if (base - 1 < 0 && canPanEarlier) {
        setPanEndOffsetFromLatest((prev) => Math.min(maxOffset, prev + 1));
      } else {
        const next = Math.max(0, base - 1);
        setPinnedIdx(next);
        setHoveredIdx(next);
      }
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      handleZoomIn();
    } else if (e.key === '-') {
      e.preventDefault();
      handleZoomOut();
    } else if (e.key === 'Escape') {
      setPinnedIdx(null);
      setHoveredIdx(null);
    }
  };

  const activeItem = activeIdx !== null ? chart.items[activeIdx] ?? null : null;
  const activeMedsCount = activeDay ? getNormalizedDayMedications(activeDay.log).length : 0;
  const activeSystemicSeverity = activeDay?.log.pain.systemicSeverity ?? 0;
  const activeWeightDisplay =
    showWeight &&
    activeDay &&
    typeof activeDay.log.weightKg === 'number' &&
    activeDay.log.weightKg > 0
      ? preferredWeightUnit === 'kg'
        ? `${activeDay.log.weightKg.toFixed(1)} kg`
        : `${kgToLbs(activeDay.log.weightKg).toFixed(1)} lbs`
      : null;

  const tooltipAlignStyle = useMemo(() => {
    if (!activeItem) return undefined;
    const pct = (activeItem.xCenter / chart.width) * 100;
    const alignLeftOfCursor = pct > 56;
    return {
      left: alignLeftOfCursor
        ? `clamp(4px, calc(${pct.toFixed(2)}% - 216px), calc(100% - 212px))`
        : `clamp(4px, calc(${pct.toFixed(2)}% + 10px), calc(100% - 212px))`,
    };
  }, [activeItem, chart.width]);

  if (annotatedDays.length === 0) {
    return (
      <p className="text-xs text-[var(--text-muted)]">
        Log entries to view your timeline graph.
      </p>
    );
  }

  const quickPresets: { label: string; days: number }[] = [
    { label: '14D', days: 14 },
    { label: '30D', days: 30 },
    { label: '90D', days: 90 },
    ...(totalDays > 90 ? [{ label: 'All', days: totalDays }] : []),
  ];

  const anySeriesVisible =
    showLuteal || showPostBleed || showBleeding || showPain || showMood;

  return (
    <div className="space-y-2.5">
      {/* Zoom Presets + Pan & Zoom Toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          role="group"
          aria-label="Timeline zoom presets"
          className="inline-flex rounded-xl p-0.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
        >
          {quickPresets.map((preset) => {
            const isAllPreset = preset.label === 'All';
            const active = isAllPreset
              ? effectiveWindow === totalDays && windowDays >= totalDays
              : windowDays === preset.days && effectiveWindow <= preset.days;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyZoom(preset.days, 1)}
                aria-pressed={active}
                className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors tabular-nums whitespace-nowrap shrink-0"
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
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Pan & Zoom Steppers */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handlePanEarlier}
            disabled={!canPanEarlier}
            aria-label="Pan timeline earlier"
            title="Pan earlier"
            className="min-h-[36px] min-w-[36px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35 transition-opacity"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handlePanLater}
            disabled={!canPanLater}
            aria-label="Pan timeline later"
            title="Pan later"
            className="min-h-[36px] min-w-[36px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35 transition-opacity"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={!canZoomIn}
            aria-label="Zoom in to fewer days"
            title="Zoom in"
            className="min-h-[36px] min-w-[36px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35 transition-opacity"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={!canZoomOut}
            aria-label="Zoom out to more days"
            title="Zoom out"
            className="min-h-[36px] min-w-[36px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35 transition-opacity"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          {!isDefaultView && (
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Reset timeline zoom and pan"
              title="Reset to latest 90 days"
              className="min-h-[36px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-text)] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Latest
            </button>
          )}
        </div>
      </div>

      {/* Visible Interval Range Summary */}
      {slice.length > 0 && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
          <span>
            {formatShortAxisDate(slice[0].date)} – {formatShortAxisDate(slice[slice.length - 1].date)}
          </span>
          <span>
            {slice.length} of {totalDays} {totalDays === 1 ? 'day' : 'days'}
          </span>
        </div>
      )}

      {/* Interactive Legend Item Toggles */}
      <div
        role="group"
        aria-label="Toggle timeline data series"
        className="flex items-center flex-wrap gap-1.5"
      >
        <button
          type="button"
          onClick={() => toggleSeries('luteal')}
          aria-pressed={showLuteal}
          className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
            showLuteal ? '' : 'opacity-50'
          }`}
          style={{
            backgroundColor: showLuteal ? 'rgba(124, 58, 237, 0.12)' : 'var(--bg-canvas)',
            borderColor: showLuteal ? 'rgba(124, 58, 237, 0.35)' : 'var(--border-hairline)',
            color: showLuteal ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          <span
            className="w-2.5 h-2.5 rounded-xs inline-block shrink-0"
            style={{ backgroundColor: 'rgba(124, 58, 237, 0.42)' }}
          />
          <span className={showLuteal ? '' : 'line-through'}>Luteal</span>
        </button>

        <button
          type="button"
          onClick={() => toggleSeries('postBleed')}
          aria-pressed={showPostBleed}
          className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
            showPostBleed ? '' : 'opacity-50'
          }`}
          style={{
            backgroundColor: showPostBleed ? 'rgba(217, 119, 6, 0.12)' : 'var(--bg-canvas)',
            borderColor: showPostBleed ? 'rgba(217, 119, 6, 0.35)' : 'var(--border-hairline)',
            color: showPostBleed ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          <span
            className="w-2.5 h-2.5 rounded-xs inline-block shrink-0"
            style={{ backgroundColor: 'rgba(217, 119, 6, 0.45)' }}
          />
          <span className={showPostBleed ? '' : 'line-through'}>Post-Bleed</span>
        </button>

        {featureBleedingEnabled && (
          <button
            type="button"
            onClick={() => toggleSeries('bleeding')}
            aria-pressed={showBleeding}
            className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              showBleeding ? '' : 'opacity-50'
            }`}
            style={{
              backgroundColor: showBleeding ? 'var(--accent-soft-bg)' : 'var(--bg-canvas)',
              borderColor: showBleeding ? 'var(--accent-border)' : 'var(--border-hairline)',
              color: showBleeding ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <span
              className="w-2.5 h-2.5 rounded-xs inline-block shrink-0"
              style={{ backgroundColor: accentHex, opacity: 0.85 }}
            />
            <span className={showBleeding ? '' : 'line-through'}>Bleed (mL)</span>
          </button>
        )}

        {featurePainEnabled && (
          <button
            type="button"
            onClick={() => toggleSeries('pain')}
            aria-pressed={showPain}
            className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              showPain ? '' : 'opacity-50'
            }`}
            style={{
              backgroundColor: showPain ? 'rgba(194, 65, 59, 0.10)' : 'var(--bg-canvas)',
              borderColor: showPain ? 'rgba(194, 65, 59, 0.35)' : 'var(--border-hairline)',
              color: showPain ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <span className="w-3 h-0.5 rounded-full inline-block bg-[#C2413B] shrink-0" />
            <span className={showPain ? '' : 'line-through'}>Pain (0–10)</span>
          </button>
        )}

        {featureMoodEnabled && (
          <button
            type="button"
            onClick={() => toggleSeries('mood')}
            aria-pressed={showMood}
            className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              showMood ? '' : 'opacity-50'
            }`}
            style={{
              backgroundColor: showMood ? 'rgba(37, 99, 235, 0.10)' : 'var(--bg-canvas)',
              borderColor: showMood ? 'rgba(37, 99, 235, 0.35)' : 'var(--border-hairline)',
              color: showMood ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <span className="w-3 h-0.5 rounded-full inline-block bg-[#2563EB] shrink-0" />
            <span className={showMood ? '' : 'line-through'}>DRSP (1–6)</span>
          </button>
        )}
      </div>

      {/* Interactive SVG Timeline Canvas with Floating Tooltip */}
      <div
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
        onMouseLeave={() => {
          if (pinnedIdx === null) setHoveredIdx(null);
        }}
        aria-label="Interactive cycle timeline chart. Use left and right arrow keys to step days, plus or minus keys to zoom, or hover and tap days to inspect exact dates and metrics."
        className="relative rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
      >
        <div className="overflow-x-auto no-scrollbar">
          <div className="relative min-w-[540px] sm:min-w-0">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${chart.width} ${chart.height}`}
              className="w-full h-auto block select-none touch-pan-y cursor-crosshair"
              role="img"
              aria-label="Cycle bleeding, pelvic pain, and DRSP mood timeline"
              onPointerMove={handlePointerMove}
              onPointerDown={handlePointerDown}
              onPointerLeave={() => {
                if (pinnedIdx === null) setHoveredIdx(null);
              }}
            >
              {/* Horizontal Gridlines & Axis Ticks */}
              {chart.yGrid.map((g, i) => (
                <g key={i}>
                  <line
                    x1={chart.padLeft}
                    y1={g.y}
                    x2={chart.padLeft + chart.plotW}
                    y2={g.y}
                    stroke="var(--border-hairline)"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  {(showPain || showMood) && (
                    <text
                      x={chart.padLeft - 6}
                      y={g.y + 3.5}
                      textAnchor="end"
                      fontSize="10"
                      fill="var(--text-muted)"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {g.painTick}
                    </text>
                  )}
                  {showBleeding && (
                    <text
                      x={chart.padLeft + chart.plotW + 6}
                      y={g.y + 3.5}
                      textAnchor="start"
                      fontSize="10"
                      fill="var(--text-muted)"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {g.bleedTick}mL
                    </text>
                  )}
                </g>
              ))}

              {/* Axis Headers */}
              {(showPain || showMood) && (
                <text
                  x={4}
                  y={chart.padTop - 5}
                  fontSize="9.5"
                  fontWeight="600"
                  fill="var(--text-muted)"
                >
                  Pain / Mood
                </text>
              )}
              {showBleeding && (
                <text
                  x={chart.padLeft + chart.plotW + 4}
                  y={chart.padTop - 5}
                  fontSize="9.5"
                  fontWeight="600"
                  fill="var(--text-muted)"
                >
                  Bleed mL
                </text>
              )}

              {/* Phase Shading: Luteal & 5-Day Post-Bleed */}
              {(showLuteal || showPostBleed) &&
                chart.items.map((item) => (
                  <g key={`shade-${item.day.date}`}>
                    {showLuteal && item.day.phase === 'Luteal' && (
                      <rect
                        x={item.xStart}
                        y={chart.padTop}
                        width={Math.ceil(item.stepX)}
                        height={chart.plotH}
                        fill="rgba(124, 58, 237, 0.14)"
                      />
                    )}
                    {showPostBleed && item.day.isPostBleedWindow && (
                      <>
                        <rect
                          x={item.xStart}
                          y={chart.padTop}
                          width={Math.ceil(item.stepX)}
                          height={chart.plotH}
                          fill="rgba(217, 119, 6, 0.16)"
                        />
                        <rect
                          x={item.xStart}
                          y={chart.padTop}
                          width={Math.ceil(item.stepX)}
                          height={3.5}
                          fill="rgba(217, 119, 6, 0.65)"
                        />
                      </>
                    )}
                  </g>
                ))}

              {/* Active Day Highlight Column */}
              {activeItem && (
                <rect
                  x={activeItem.xStart}
                  y={chart.padTop}
                  width={Math.max(3, activeItem.stepX)}
                  height={chart.plotH}
                  fill="var(--accent-soft-bg)"
                />
              )}

              {/* Bleeding Bars */}
              {showBleeding &&
                chart.items.map((item) => {
                  if (item.bleedH <= 0) return null;
                  const isActive = activeIdx === item.idx;
                  const barX = item.xCenter - item.barW / 2;
                  return (
                    <rect
                      key={`bar-${item.day.date}`}
                      x={barX}
                      y={item.bleedY}
                      width={item.barW}
                      height={item.bleedH}
                      rx={Math.min(2, item.barW / 2)}
                      fill={accentHex}
                      opacity={isActive ? 0.96 : 0.72}
                    />
                  );
                })}

              {/* Pelvic Pain Line (0–10) */}
              {showPain && slice.length >= 2 && (
                <path
                  d={chart.painPath}
                  fill="none"
                  stroke="#C2413B"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {showPain &&
                slice.length === 1 &&
                chart.items[0] && (
                  <circle
                    cx={chart.items[0].xCenter}
                    cy={chart.items[0].painY}
                    r="4"
                    fill="#C2413B"
                  />
                )}

              {/* DRSP Mood Line (1–6) */}
              {showMood && slice.length >= 2 && (
                <path
                  d={chart.drspPath}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {showMood &&
                slice.length === 1 &&
                chart.items[0] && (
                  <circle
                    cx={chart.items[0].xCenter}
                    cy={chart.items[0].drspY}
                    r="4"
                    fill="#2563EB"
                  />
                )}

              {/* Subtle Base Plot Frame */}
              <rect
                x={chart.padLeft}
                y={chart.padTop}
                width={chart.plotW}
                height={chart.plotH}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="1"
              />

              {/* X-Axis Dates */}
              {chart.xTicks.map((t, idx) => (
                <text
                  key={t.idx}
                  x={t.x}
                  y={chart.height - 9}
                  textAnchor={
                    idx === 0
                      ? 'start'
                      : idx === chart.xTicks.length - 1
                        ? 'end'
                        : 'middle'
                  }
                  fontSize="10"
                  fill="var(--text-muted)"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {t.label}
                </text>
              ))}

              {/* Active Crosshair & Nodes */}
              {activeItem && (
                <g pointerEvents="none">
                  <line
                    x1={activeItem.xCenter}
                    y1={chart.padTop}
                    x2={activeItem.xCenter}
                    y2={chart.padTop + chart.plotH}
                    stroke="var(--text-primary)"
                    strokeOpacity="0.45"
                    strokeDasharray="3 3"
                    strokeWidth="1.25"
                  />
                  {showPain && (
                    <circle
                      cx={activeItem.xCenter}
                      cy={activeItem.painY}
                      r="4.5"
                      fill="#C2413B"
                      stroke="var(--bg-card)"
                      strokeWidth="1.75"
                    />
                  )}
                  {showMood && (
                    <circle
                      cx={activeItem.xCenter}
                      cy={activeItem.drspY}
                      r="4.5"
                      fill="#2563EB"
                      stroke="var(--bg-card)"
                      strokeWidth="1.75"
                    />
                  )}
                  {showBleeding && activeItem.bleedH > 0 && (
                    <circle
                      cx={activeItem.xCenter}
                      cy={activeItem.bleedY}
                      r="4"
                      fill={accentHex}
                      stroke="var(--bg-card)"
                      strokeWidth="1.75"
                    />
                  )}
                </g>
              )}
            </svg>

            {/* Empty Series Overlay Hint */}
            {!anySeriesVisible && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[11px] text-[var(--text-muted)]">
                  All chart series hidden — tap a legend item above to show
                </span>
              </div>
            )}

            {/* Anchored Floating Tooltip */}
            {activeDay && activeItem && tooltipAlignStyle && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute top-2 z-20 w-[208px] rounded-xl border p-2.5 shadow-lg backdrop-blur-md transition-opacity duration-150"
                style={{
                  ...tooltipAlignStyle,
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--accent-border)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
                      {formatReadableDate(activeDay.date)}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                      {activeDay.date}
                      {activeDay.cycleNumber !== null
                        ? ` · C#${activeDay.cycleNumber} D${activeDay.cycleDay}`
                        : ''}
                    </p>
                  </div>
                </div>

                {(activeDay.phase !== 'Unclassified' || activeDay.isPostBleedWindow) && (
                  <p className="text-[10px] font-medium text-[var(--accent-text)] mt-1">
                    {activeDay.phase !== 'Unclassified' ? `${activeDay.phase} Phase` : ''}
                    {activeDay.isPostBleedWindow
                      ? activeDay.phase !== 'Unclassified'
                        ? ' · Post-Bleed Window'
                        : 'Post-Bleed Window'
                      : ''}
                  </p>
                )}

                <div className="mt-1.5 pt-1.5 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] tabular-nums">
                  {showBleeding && (
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)]">Bleed</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {activeDay.bleedMl} mL
                      </span>
                    </div>
                  )}
                  {showPain && (
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)]">Pain</span>
                      <span className="font-semibold text-[#C2413B]">
                        {activeDay.log.pain.severity}/10
                      </span>
                    </div>
                  )}
                  {showMood && (
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)]">DRSP</span>
                      <span className="font-semibold text-[#2563EB]">
                        {activeDay.drspMean.toFixed(2)}/6
                      </span>
                    </div>
                  )}
                  {showMeds && activeMedsCount > 0 && (
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)]">Meds</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {activeMedsCount} {activeMedsCount === 1 ? 'dose' : 'doses'}
                      </span>
                    </div>
                  )}
                  {showPain &&
                    featureVisibility.pain.systemicFlares &&
                    activeSystemicSeverity > 0 && (
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[var(--text-muted)]">Systemic</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {activeSystemicSeverity}/10
                        </span>
                      </div>
                    )}
                  {activeWeightDisplay && (
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[var(--text-muted)]">Weight</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {activeWeightDisplay}
                      </span>
                    </div>
                  )}
                </div>

                {(activeDay.log.bleeding.largeClots ||
                  activeDay.log.bleeding.intermenstrual ||
                  activeDay.log.bleeding.bleedingContext === 'intermenstrual' ||
                  activeDay.log.bleeding.postcoital) && (
                  <p className="mt-1.5 text-[10px] text-[var(--text-secondary)]">
                    {[
                      activeDay.log.bleeding.largeClots ? 'Large clots' : null,
                      activeDay.log.bleeding.bleedingContext === 'intermenstrual' ||
                      activeDay.log.bleeding.intermenstrual
                        ? 'Intermenstrual'
                        : null,
                      activeDay.log.bleeding.postcoital ? 'Postcoital' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pan Scrub Slider when Zoomed into a Sub-Range */}
      {maxOffset > 0 && (
        <div className="flex items-center gap-2.5 px-1">
          <span className="text-[10px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
            Earlier
          </span>
          <input
            type="range"
            min={0}
            max={maxOffset}
            value={maxOffset - clampedOffset}
            onChange={(e) => {
              const sliderVal = Number(e.target.value);
              setPanEndOffsetFromLatest(maxOffset - sliderVal);
              setPinnedIdx(null);
              setHoveredIdx(null);
            }}
            aria-label="Pan timeline date range"
            className="clinical-slider flex-1"
          />
          <span className="text-[10px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
            Latest
          </span>
        </div>
      )}

      {/* Synchronized Mobile-Friendly Day Readout & Stepper Bar */}
      {activeDay && activeIdx !== null ? (
        <div
          className="rounded-xl p-2.5 border flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() => {
                const next = Math.max(0, activeIdx - 1);
                setPinnedIdx(next);
                setHoveredIdx(next);
              }}
              aria-label="Inspect previous day"
              className="min-h-[38px] min-w-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={activeIdx >= slice.length - 1}
              onClick={() => {
                const next = Math.min(slice.length - 1, activeIdx + 1);
                setPinnedIdx(next);
                setHoveredIdx(next);
              }}
              aria-label="Inspect next day"
              className="min-h-[38px] min-w-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-[11px] font-semibold text-[var(--text-primary)] truncate tabular-nums">
              {activeDay.date}
              {activeDay.cycleDay !== null ? ` · CD ${activeDay.cycleDay}` : ''}
              {activeDay.phase !== 'Unclassified' ? ` (${activeDay.phase})` : ''}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)] truncate tabular-nums">
              {[
                showBleeding ? `Bleed ${activeDay.bleedMl} mL` : null,
                showPain ? `Pain ${activeDay.log.pain.severity}/10` : null,
                showMood ? `DRSP ${activeDay.drspMean.toFixed(2)}/6` : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'No visible series selected'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setPinnedIdx(null);
              setHoveredIdx(null);
            }}
            aria-label="Clear selected timeline day"
            className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[var(--text-muted)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-[var(--text-muted)] text-center">
          Zoom, pan, or toggle legend series above · Hover or tap any day for exact values
        </p>
      )}
    </div>
  );
};
