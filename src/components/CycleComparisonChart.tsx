import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CycleSummary, FeatureVisibility } from '../types/health';
import { parseISODateLocal } from '../services/clinicalAnalytics';

type CycleChartMetric = 'length' | 'volume';
type CycleSeriesKey = 'bars' | 'reference' | 'pain' | 'mood';

interface CycleComparisonChartProps {
  cycles: CycleSummary[];
  avgCycleLengthDays: number | null;
  accentHex: string;
  featureVisibility: FeatureVisibility;
}

function formatCompactDate(iso: string): string {
  const dt = parseISODateLocal(iso);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const CycleComparisonChart: React.FC<CycleComparisonChartProps> = ({
  cycles,
  avgCycleLengthDays,
  accentHex,
  featureVisibility,
}) => {
  const totalCycles = cycles.length;
  const [metric, setMetric] = useState<CycleChartMetric>('length');
  const [zoomCycles, setZoomCycles] = useState<number>(12);
  const [panOffsetFromLatest, setPanOffsetFromLatest] = useState<number>(0);

  const [visibleSeries, setVisibleSeries] = useState<Record<CycleSeriesKey, boolean>>({
    bars: true,
    reference: true,
    pain: true,
    mood: true,
  });

  const [hoveredCycleNum, setHoveredCycleNum] = useState<number | null>(null);
  const [pinnedCycleNum, setPinnedCycleNum] = useState<number | null>(null);

  const effectiveZoom = Math.min(totalCycles, Math.max(1, zoomCycles));
  const maxOffset = Math.max(0, totalCycles - effectiveZoom);
  const clampedOffset = Math.min(maxOffset, Math.max(0, panOffsetFromLatest));

  useEffect(() => {
    if (panOffsetFromLatest > maxOffset) {
      setPanOffsetFromLatest(maxOffset);
    }
  }, [maxOffset, panOffsetFromLatest]);

  const visibleCycles = useMemo(() => {
    if (totalCycles === 0) return [];
    const endIdx = totalCycles - clampedOffset;
    const startIdx = Math.max(0, endIdx - effectiveZoom);
    return cycles.slice(startIdx, endIdx);
  }, [cycles, totalCycles, clampedOffset, effectiveZoom]);

  const featurePainEnabled =
    featureVisibility.pain.enabled &&
    visibleCycles.some((c) => typeof c.avgPainSeverity === 'number');
  const featureMoodEnabled =
    featureVisibility.mood.enabled &&
    visibleCycles.some((c) => typeof c.avgDrspMean === 'number');

  const showBars = visibleSeries.bars;
  const showRefLine = visibleSeries.reference;
  const showPainOverlay = featurePainEnabled && visibleSeries.pain;
  const showMoodOverlay = featureMoodEnabled && visibleSeries.mood;

  useEffect(() => {
    if (
      pinnedCycleNum !== null &&
      !visibleCycles.some((c) => c.cycleNumber === pinnedCycleNum)
    ) {
      setPinnedCycleNum(null);
    }
    if (
      hoveredCycleNum !== null &&
      !visibleCycles.some((c) => c.cycleNumber === hoveredCycleNum)
    ) {
      setHoveredCycleNum(null);
    }
  }, [visibleCycles, pinnedCycleNum, hoveredCycleNum]);

  const activeCycleNum = hoveredCycleNum ?? pinnedCycleNum;

  const canZoomIn = totalCycles > 3 && effectiveZoom > 3;
  const canZoomOut = effectiveZoom < totalCycles;
  const canPanEarlier = clampedOffset < maxOffset;
  const canPanLater = clampedOffset > 0;
  const isDefaultView =
    clampedOffset === 0 && (zoomCycles === 12 || (totalCycles <= 12 && effectiveZoom === totalCycles));

  const handleZoomIn = () => {
    if (!canZoomIn) return;
    const steps = [3, 6, 12, totalCycles].filter((s) => s < effectiveZoom);
    const next = steps.length > 0 ? steps[steps.length - 1] : Math.max(3, Math.floor(effectiveZoom / 2));
    setZoomCycles(next);
  };

  const handleZoomOut = () => {
    if (!canZoomOut) return;
    const steps = [3, 6, 12, totalCycles].filter((s) => s > effectiveZoom);
    const next = steps.length > 0 ? steps[0] : totalCycles;
    setZoomCycles(next);
  };

  const panStep = Math.max(1, Math.round(effectiveZoom / 2));

  const handlePanEarlier = () => {
    if (!canPanEarlier) return;
    setPanOffsetFromLatest((prev) => Math.min(maxOffset, prev + panStep));
  };

  const handlePanLater = () => {
    if (!canPanLater) return;
    setPanOffsetFromLatest((prev) => Math.max(0, prev - panStep));
  };

  const handleReset = () => {
    setZoomCycles(12);
    setPanOffsetFromLatest(0);
  };

  const toggleSeries = (key: CycleSeriesKey) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const chart = useMemo(() => {
    const width = 560;
    const height = 190;
    const padLeft = 42;
    const padRight = showPainOverlay || showMoodOverlay ? 28 : 16;
    const padTop = 20;
    const padBottom = 28;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const rawValues = visibleCycles.map((c) =>
      metric === 'length' ? c.lengthDays ?? c.loggedDaysCount ?? 0 : c.totalBleedMl
    );
    const maxVal =
      metric === 'length'
        ? Math.max(35, avgCycleLengthDays ?? 0, ...rawValues)
        : Math.max(80, ...rawValues);

    const stepX = plotW / Math.max(1, visibleCycles.length);
    const barW = Math.max(12, Math.min(34, stepX * 0.58));

    const painCoords: { x: number; y: number; cycleNumber: number }[] = [];
    const moodCoords: { x: number; y: number; cycleNumber: number }[] = [];

    const bars = visibleCycles.map((c, idx) => {
      const value =
        metric === 'length' ? c.lengthDays ?? c.loggedDaysCount ?? 0 : c.totalBleedMl;
      const barH = Math.max(value > 0 ? 4 : 0, (value / maxVal) * plotH);
      const xCenter = padLeft + idx * stepX + stepX / 2;
      const x = xCenter - barW / 2;
      const y = padTop + plotH - barH;
      const isInProgress = metric === 'length' && c.lengthDays === null;

      let painY: number | null = null;
      if (typeof c.avgPainSeverity === 'number') {
        const normPain = Math.max(0, Math.min(1, c.avgPainSeverity / 10));
        painY = padTop + plotH - normPain * plotH;
        painCoords.push({ x: xCenter, y: painY, cycleNumber: c.cycleNumber });
      }

      let moodY: number | null = null;
      if (typeof c.avgDrspMean === 'number') {
        const normMood = Math.max(0, Math.min(1, (c.avgDrspMean - 1) / 5));
        moodY = padTop + plotH - normMood * plotH;
        moodCoords.push({ x: xCenter, y: moodY, cycleNumber: c.cycleNumber });
      }

      return {
        cycle: c,
        value,
        isInProgress,
        xCenter,
        x,
        y,
        barW,
        barH,
        painY,
        moodY,
      };
    });

    const yTicks = [0, 0.5, 1].map((t) => ({
      y: padTop + plotH * t,
      label:
        metric === 'length'
          ? `${Math.round(maxVal - maxVal * t)}d`
          : `${Math.round(maxVal - maxVal * t)}`,
    }));

    const avgLineY =
      metric === 'length' && avgCycleLengthDays !== null
        ? padTop + plotH - (avgCycleLengthDays / maxVal) * plotH
        : null;

    const threshold80Y =
      metric === 'volume' ? padTop + plotH - (80 / maxVal) * plotH : null;

    const painPath =
      painCoords.length >= 2
        ? painCoords
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ')
        : '';

    const moodPath =
      moodCoords.length >= 2
        ? moodCoords
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ')
        : '';

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      plotW,
      plotH,
      bars,
      yTicks,
      avgLineY,
      threshold80Y,
      painCoords,
      moodCoords,
      painPath,
      moodPath,
    };
  }, [visibleCycles, metric, avgCycleLengthDays, showPainOverlay, showMoodOverlay]);

  const activeBar =
    activeCycleNum !== null
      ? chart.bars.find((b) => b.cycle.cycleNumber === activeCycleNum) ?? null
      : null;

  const tooltipAlignStyle = useMemo(() => {
    if (!activeBar) return undefined;
    const pct = (activeBar.xCenter / chart.width) * 100;
    const alignLeftOfBar = pct > 52;
    return {
      left: alignLeftOfBar
        ? `clamp(4px, calc(${pct.toFixed(2)}% - 216px), calc(100% - 212px))`
        : `clamp(4px, calc(${pct.toFixed(2)}% + 8px), calc(100% - 212px))`,
    };
  }, [activeBar, chart.width]);

  if (visibleCycles.length === 0) return null;

  const firstCycle = visibleCycles[0];
  const lastCycle = visibleCycles[visibleCycles.length - 1];
  const refLabel =
    metric === 'length' && avgCycleLengthDays !== null
      ? `Avg ${avgCycleLengthDays}d`
      : '80 mL HMB';
  const showRefToggle =
    (metric === 'length' && chart.avgLineY !== null) ||
    (metric === 'volume' && chart.threshold80Y !== null);

  return (
    <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
      {/* Header + Metric Switcher + Pan/Zoom Controls */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Cycle History Chart
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {visibleCycles.length === totalCycles
              ? `${totalCycles} ${totalCycles === 1 ? 'cycle' : 'cycles'} (${formatCompactDate(firstCycle.startDate)} – ${lastCycle.endDate ? formatCompactDate(lastCycle.endDate) : 'Ongoing'})`
              : `Cycles #${firstCycle.cycleNumber}–#${lastCycle.cycleNumber} of ${totalCycles} (${formatCompactDate(firstCycle.startDate)} – ${lastCycle.endDate ? formatCompactDate(lastCycle.endDate) : 'Ongoing'})`}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div
            role="group"
            aria-label="Cycle comparison chart metric"
            className="inline-flex rounded-xl p-0.5 bg-[var(--bg-card)] border border-[var(--border-hairline)]"
          >
            <button
              type="button"
              onClick={() => setMetric('length')}
              aria-pressed={metric === 'length'}
              className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
              style={
                metric === 'length'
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
              Length (d)
            </button>
            <button
              type="button"
              onClick={() => setMetric('volume')}
              aria-pressed={metric === 'volume'}
              className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
              style={
                metric === 'volume'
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
              Bleed (mL)
            </button>
          </div>

          {totalCycles > 3 && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handlePanEarlier}
                disabled={!canPanEarlier}
                aria-label="Pan to earlier cycles"
                title="Earlier cycles"
                className="min-h-[34px] min-w-[34px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handlePanLater}
                disabled={!canPanLater}
                aria-label="Pan to recent cycles"
                title="Recent cycles"
                className="min-h-[34px] min-w-[34px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={!canZoomIn}
                aria-label="Zoom in to fewer cycles"
                title="Zoom in"
                className="min-h-[34px] min-w-[34px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={!canZoomOut}
                aria-label="Zoom out to more cycles"
                title="Zoom out"
                className="min-h-[34px] min-w-[34px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              {!isDefaultView && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset cycle chart zoom and pan"
                  className="min-h-[34px] px-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-text)] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Legend Toggles */}
      <div
        role="group"
        aria-label="Toggle cycle chart series"
        className="flex items-center flex-wrap gap-1.5"
      >
        <button
          type="button"
          onClick={() => toggleSeries('bars')}
          aria-pressed={showBars}
          className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
            showBars ? '' : 'opacity-50'
          }`}
          style={{
            backgroundColor: showBars ? 'var(--accent-soft-bg)' : 'var(--bg-card)',
            borderColor: showBars ? 'var(--accent-border)' : 'var(--border-hairline)',
            color: showBars ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
        >
          <span
            className="w-2.5 h-2.5 rounded-xs inline-block shrink-0"
            style={{ backgroundColor: accentHex, opacity: 0.85 }}
          />
          <span className={showBars ? '' : 'line-through'}>
            {metric === 'length' ? 'Cycle Length' : 'Bleed Volume'}
          </span>
        </button>

        {showRefToggle && (
          <button
            type="button"
            onClick={() => toggleSeries('reference')}
            aria-pressed={showRefLine}
            className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              showRefLine ? '' : 'opacity-50'
            }`}
            style={{
              backgroundColor: showRefLine ? 'var(--bg-card)' : 'var(--bg-canvas)',
              borderColor: showRefLine ? 'var(--accent-border)' : 'var(--border-hairline)',
              color: showRefLine ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <span
              className="w-3 border-t-2 border-dashed inline-block shrink-0"
              style={{ borderColor: metric === 'volume' ? '#C2413B' : 'var(--accent-primary)' }}
            />
            <span className={showRefLine ? '' : 'line-through'}>{refLabel}</span>
          </button>
        )}

        {featurePainEnabled && (
          <button
            type="button"
            onClick={() => toggleSeries('pain')}
            aria-pressed={showPainOverlay}
            className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              showPainOverlay ? '' : 'opacity-50'
            }`}
            style={{
              backgroundColor: showPainOverlay ? 'rgba(194, 65, 59, 0.10)' : 'var(--bg-card)',
              borderColor: showPainOverlay ? 'rgba(194, 65, 59, 0.35)' : 'var(--border-hairline)',
              color: showPainOverlay ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <span className="w-3 h-0.5 rounded-full inline-block bg-[#C2413B] shrink-0" />
            <span className={showPainOverlay ? '' : 'line-through'}>Avg Pain</span>
          </button>
        )}

        {featureMoodEnabled && (
          <button
            type="button"
            onClick={() => toggleSeries('mood')}
            aria-pressed={showMoodOverlay}
            className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              showMoodOverlay ? '' : 'opacity-50'
            }`}
            style={{
              backgroundColor: showMoodOverlay ? 'rgba(37, 99, 235, 0.10)' : 'var(--bg-card)',
              borderColor: showMoodOverlay ? 'rgba(37, 99, 235, 0.35)' : 'var(--border-hairline)',
              color: showMoodOverlay ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <span className="w-3 h-0.5 rounded-full inline-block bg-[#2563EB] shrink-0" />
            <span className={showMoodOverlay ? '' : 'line-through'}>Avg DRSP</span>
          </button>
        )}
      </div>

      <div
        className="relative"
        onMouseLeave={() => {
          if (pinnedCycleNum === null) setHoveredCycleNum(null);
        }}
      >
        <svg
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          className="w-full h-auto block select-none overflow-visible"
          role="img"
          aria-label={
            metric === 'length'
              ? 'Cycle lengths comparison bar chart'
              : 'Cycle bleed volume comparison bar chart'
          }
        >
          {/* Gridlines */}
          {chart.yTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={chart.padLeft}
                y1={t.y}
                x2={chart.padLeft + chart.plotW}
                y2={t.y}
                stroke="var(--border-hairline)"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <text
                x={chart.padLeft - 6}
                y={t.y + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="var(--text-muted)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {t.label}
              </text>
            </g>
          ))}

          {/* Right overlay scale hint when Pain or Mood overlay is active */}
          {(showPainOverlay || showMoodOverlay) && (
            <>
              <text
                x={chart.padLeft + chart.plotW + 4}
                y={chart.padTop + 4}
                fontSize="9"
                fill="var(--text-muted)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {showPainOverlay && !showMoodOverlay ? '10' : showMoodOverlay && !showPainOverlay ? '6' : 'Max'}
              </text>
              <text
                x={chart.padLeft + chart.plotW + 4}
                y={chart.padTop + chart.plotH}
                fontSize="9"
                fill="var(--text-muted)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {showPainOverlay && !showMoodOverlay ? '0' : showMoodOverlay && !showPainOverlay ? '1' : 'Min'}
              </text>
            </>
          )}

          {/* Reference Dashed Line: Avg Cycle Length or 80mL HMB Threshold */}
          {showRefLine && chart.avgLineY !== null && avgCycleLengthDays !== null && (
            <g>
              <line
                x1={chart.padLeft}
                y1={chart.avgLineY}
                x2={chart.padLeft + chart.plotW}
                y2={chart.avgLineY}
                stroke="var(--accent-primary)"
                strokeDasharray="4 3"
                strokeWidth="1.3"
                opacity="0.7"
              />
              <text
                x={chart.padLeft + chart.plotW}
                y={chart.avgLineY - 4}
                textAnchor="end"
                fontSize="9.5"
                fontWeight="600"
                fill="var(--accent-text)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                Avg {avgCycleLengthDays}d
              </text>
            </g>
          )}

          {showRefLine && chart.threshold80Y !== null && (
            <g>
              <line
                x1={chart.padLeft}
                y1={chart.threshold80Y}
                x2={chart.padLeft + chart.plotW}
                y2={chart.threshold80Y}
                stroke="#C2413B"
                strokeDasharray="4 3"
                strokeWidth="1.3"
                opacity="0.65"
              />
              <text
                x={chart.padLeft + chart.plotW}
                y={chart.threshold80Y - 4}
                textAnchor="end"
                fontSize="9.5"
                fontWeight="600"
                fill="#C2413B"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                80 mL HMB
              </text>
            </g>
          )}

          {/* Cycle Bars & Interactive Hit Targets */}
          {chart.bars.map((bar) => {
            const isActive = activeCycleNum === bar.cycle.cycleNumber;
            return (
              <g
                key={bar.cycle.cycleNumber}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Inspect Cycle #${bar.cycle.cycleNumber} starting ${bar.cycle.startDate}`}
                onPointerEnter={() => setHoveredCycleNum(bar.cycle.cycleNumber)}
                onFocus={() => setHoveredCycleNum(bar.cycle.cycleNumber)}
                onBlur={() => setHoveredCycleNum(null)}
                onClick={() =>
                  setPinnedCycleNum((prev) =>
                    prev === bar.cycle.cycleNumber ? null : bar.cycle.cycleNumber
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setPinnedCycleNum((prev) =>
                      prev === bar.cycle.cycleNumber ? null : bar.cycle.cycleNumber
                    );
                  } else if (e.key === 'Escape') {
                    setPinnedCycleNum(null);
                    setHoveredCycleNum(null);
                  }
                }}
              >
                {/* Invisible wider hitbox */}
                <rect
                  x={bar.x - 4}
                  y={chart.padTop}
                  width={bar.barW + 8}
                  height={chart.plotH + 22}
                  fill="transparent"
                />
                {showBars && (
                  <>
                    <rect
                      x={bar.x}
                      y={bar.y}
                      width={bar.barW}
                      height={bar.barH}
                      rx="4"
                      fill={accentHex}
                      opacity={
                        bar.isInProgress
                          ? isActive
                            ? 0.55
                            : 0.36
                          : isActive
                            ? 1
                            : 0.72
                      }
                      stroke={isActive ? 'var(--text-primary)' : 'none'}
                      strokeWidth={isActive ? 1.5 : 0}
                      strokeDasharray={bar.isInProgress && !isActive ? '3 2' : undefined}
                    />
                    <text
                      x={bar.xCenter}
                      y={bar.y - 5}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight={isActive ? '700' : '600'}
                      fill={isActive ? 'var(--text-primary)' : 'var(--text-secondary)'}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {metric === 'length'
                        ? bar.cycle.lengthDays !== null
                          ? `${bar.cycle.lengthDays}d`
                          : `${bar.value}d*`
                        : `${bar.value}`}
                    </text>
                  </>
                )}
                <text
                  x={bar.xCenter}
                  y={chart.height - 9}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={isActive ? '700' : '500'}
                  fill={isActive ? 'var(--accent-text)' : 'var(--text-muted)'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  #{bar.cycle.cycleNumber}
                </text>
              </g>
            );
          })}

          {/* Avg Pain Overlay Line */}
          {showPainOverlay && chart.painPath && (
            <path
              d={chart.painPath}
              fill="none"
              stroke="#C2413B"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
          {showPainOverlay &&
            chart.painCoords.map((pt) => {
              const isActive = activeCycleNum === pt.cycleNumber;
              return (
                <circle
                  key={`pain-${pt.cycleNumber}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 4.5 : 3}
                  fill="#C2413B"
                  stroke="var(--bg-card)"
                  strokeWidth="1.5"
                  pointerEvents="none"
                />
              );
            })}

          {/* Avg Mood Overlay Line */}
          {showMoodOverlay && chart.moodPath && (
            <path
              d={chart.moodPath}
              fill="none"
              stroke="#2563EB"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
          {showMoodOverlay &&
            chart.moodCoords.map((pt) => {
              const isActive = activeCycleNum === pt.cycleNumber;
              return (
                <circle
                  key={`mood-${pt.cycleNumber}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 4.5 : 3}
                  fill="#2563EB"
                  stroke="var(--bg-card)"
                  strokeWidth="1.5"
                  pointerEvents="none"
                />
              );
            })}
        </svg>

        {/* Interactive Floating Tooltip */}
        {activeBar && tooltipAlignStyle && (
          <div
            role="status"
            aria-live="polite"
            className="absolute top-1 z-20 w-[208px] rounded-xl border p-2.5 shadow-lg backdrop-blur-md"
            style={{
              ...tooltipAlignStyle,
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <div className="flex items-start justify-between gap-1.5">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[var(--text-primary)] tabular-nums">
                  Cycle #{activeBar.cycle.cycleNumber}
                  {activeBar.cycle.lengthDays === null ? ' · Active' : ''}
                </p>
                <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                  {activeBar.cycle.startDate}
                  {activeBar.cycle.endDate
                    ? ` → ${formatCompactDate(activeBar.cycle.endDate)}`
                    : ' → Ongoing'}
                </p>
              </div>
              {pinnedCycleNum !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setPinnedCycleNum(null);
                    setHoveredCycleNum(null);
                  }}
                  aria-label="Close cycle tooltip"
                  className="min-h-[28px] min-w-[28px] rounded-lg flex items-center justify-center text-[var(--text-muted)] shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="mt-1.5 pt-1.5 border-t border-[var(--border-hairline)] space-y-1 text-[11px] tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Length</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {activeBar.cycle.lengthDays !== null
                    ? `${activeBar.cycle.lengthDays} days`
                    : `${activeBar.cycle.loggedDaysCount ?? 0}d logged`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Bleed</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {activeBar.cycle.bleedDurationDays}d · {activeBar.cycle.totalBleedMl} mL
                </span>
              </div>
              {featureVisibility.pain.enabled &&
                activeBar.cycle.avgPainSeverity !== null &&
                activeBar.cycle.avgPainSeverity !== undefined && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Avg Pain</span>
                    <span className="font-semibold text-[#C2413B]">
                      {activeBar.cycle.avgPainSeverity}/10
                    </span>
                  </div>
                )}
              {featureVisibility.mood.enabled &&
                activeBar.cycle.avgDrspMean !== null &&
                activeBar.cycle.avgDrspMean !== undefined && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Avg DRSP</span>
                    <span className="font-semibold text-[#2563EB]">
                      {activeBar.cycle.avgDrspMean.toFixed(2)}/6
                    </span>
                  </div>
                )}
              {featureVisibility.mood.enabled &&
                activeBar.cycle.drspDropPercent !== null && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Mood Drop</span>
                    <span className="font-semibold text-[#2563EB]">
                      {activeBar.cycle.drspDropPercent}%
                    </span>
                  </div>
                )}
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[var(--text-muted)] text-center">
        Toggle legend series or hover and tap any cycle bar to inspect exact metrics
      </p>
    </div>
  );
};
