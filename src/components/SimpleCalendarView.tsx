import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Droplets, RotateCcw, ShieldCheck } from 'lucide-react';
import { DailyLog } from '../types/health';
import {
  FLOW_HEAVINESS_SCALE,
  FlowHeavinessLevel,
  applyFlowHeavinessLevel,
  calculateDailyBleedMl,
  createEmptyDailyLog,
  formatLocalDateISO,
  hasAnyLoggedData,
  parseISODateLocal,
  resolveFlowHeavinessLevel,
} from '../services/clinicalAnalytics';

interface SimpleCalendarViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  allLogs: Record<string, DailyLog>;
  onSaveLog: (date: string, updated: DailyLog | null) => void;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const FLOW_OPACITY_MAP: Record<FlowHeavinessLevel, number> = {
  0: 0,
  1: 0.16,
  2: 0.30,
  3: 0.48,
  4: 0.72,
  5: 0.94,
};

function hasOtherSavedModules(log: DailyLog | undefined): boolean {
  if (!log) return false;
  const withoutBleed: DailyLog = {
    ...log,
    bleeding: createEmptyDailyLog(log.date).bleeding,
  };
  return hasAnyLoggedData(withoutBleed);
}

function getMonthGridDates(year: number, monthIndex: number): (string | null)[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (string | null)[] = [];

  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(
      `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    );
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export const SimpleCalendarView: React.FC<SimpleCalendarViewProps> = ({
  selectedDate,
  onSelectDate,
  allLogs,
  onSaveLog,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const todayISO = useMemo(() => formatLocalDateISO(new Date()), []);

  const initialDate = parseISODateLocal(selectedDate || todayISO);
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth());

  const cells = useMemo(() => getMonthGridDates(viewYear, viewMonth), [viewYear, viewMonth]);

  const monthLabel = useMemo(
    () =>
      new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      }),
    [viewYear, viewMonth]
  );

  const monthFlowDaysCount = useMemo(() => {
    let count = 0;
    for (const cell of cells) {
      if (!cell) continue;
      const log = allLogs[cell];
      if (!log) continue;
      if (resolveFlowHeavinessLevel(log.bleeding) > 0 || calculateDailyBleedMl(log.bleeding) > 0) {
        count += 1;
      }
    }
    return count;
  }, [cells, allLogs]);

  const currentLog = allLogs[selectedDate] ?? createEmptyDailyLog(selectedDate);
  const selectedFlowLevel = resolveFlowHeavinessLevel(currentLog.bleeding);
  const selectedScaleEntry = FLOW_HEAVINESS_SCALE[selectedFlowLevel];
  const selectedHasOtherData = hasOtherSavedModules(allLogs[selectedDate]);
  const isFutureDate = selectedDate > todayISO;

  const selectedDateLabel = useMemo(
    () =>
      parseISODateLocal(selectedDate).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    [selectedDate]
  );

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const dt = parseISODateLocal(todayISO);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    onSelectDate(todayISO);
  };

  const handleSelectFlowLevel = (level: FlowHeavinessLevel) => {
    const baseLog = allLogs[selectedDate] ?? createEmptyDailyLog(selectedDate);
    const updatedLog: DailyLog = {
      ...baseLog,
      bleeding: applyFlowHeavinessLevel(baseLog.bleeding, level),
      updatedAt: new Date().toISOString(),
    };
    if (level === 0 && !hasAnyLoggedData(updatedLog)) {
      onSaveLog(selectedDate, null);
      return;
    }
    onSaveLog(selectedDate, updatedLog);
  };

  const isViewingCurrentMonth = (() => {
    const today = parseISODateLocal(todayISO);
    return viewYear === today.getFullYear() && viewMonth === today.getMonth();
  })();

  return (
    <div className="space-y-4">
      {/* Focused Month Calendar Card */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18 }}
        className="card-surface rounded-3xl p-4 sm:p-5 space-y-3.5"
        aria-label="Simple period calendar"
      >
        {/* Month Navigation */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] active:scale-95 transition-transform shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-base font-semibold tracking-tight text-[var(--text-primary)] truncate">
              {monthLabel}
            </h1>
            {!isViewingCurrentMonth && (
              <button
                type="button"
                onClick={handleJumpToday}
                className="min-h-[44px] px-2.5 rounded-xl text-[11px] font-semibold shrink-0 transition-colors"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  color: 'var(--accent-text)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                Today
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)] active:scale-95 transition-transform shrink-0"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Weekday Row */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_HEADERS.map((wd) => (
            <div
              key={wd}
              className="text-[11px] font-semibold text-[var(--text-muted)] py-1"
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Day Grid */}
        <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label={monthLabel}>
          {cells.map((iso, idx) => {
            if (!iso) {
              return <div key={`empty-${idx}`} className="min-h-[48px]" aria-hidden="true" />;
            }

            const dayNumber = Number(iso.slice(8, 10));
            const log = allLogs[iso];
            const flowLevel = log ? resolveFlowHeavinessLevel(log.bleeding) : 0;
            const hasOther = hasOtherSavedModules(log);
            const isSelected = iso === selectedDate;
            const isToday = iso === todayISO;
            const opacity = FLOW_OPACITY_MAP[flowLevel];
            const isHeavyTextContrast = flowLevel >= 4;
            const scaleLabel = FLOW_HEAVINESS_SCALE[flowLevel].label;
            const fullDateLabel = parseISODateLocal(iso).toLocaleDateString(undefined, {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            });

            return (
              <button
                key={iso}
                type="button"
                role="gridcell"
                aria-selected={isSelected}
                aria-label={`${fullDateLabel}${
                  flowLevel > 0 ? ` — ${scaleLabel} flow (${flowLevel} of 5)` : ' — No flow logged'
                }${hasOther ? ', has other saved records' : ''}`}
                onClick={() => onSelectDate(iso)}
                className="relative min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 border transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  backgroundColor:
                    flowLevel > 0
                      ? `color-mix(in srgb, var(--accent-primary) ${Math.round(
                          opacity * 100
                        )}%, var(--bg-canvas))`
                      : isSelected
                        ? 'var(--accent-soft-bg)'
                        : 'var(--bg-canvas)',
                  borderColor: isSelected
                    ? 'var(--accent-primary)'
                    : isToday
                      ? 'var(--accent-border)'
                      : 'var(--border-hairline)',
                  borderWidth: isSelected ? '2px' : isToday ? '1.5px' : '1px',
                  color: isHeavyTextContrast ? '#FFFFFF' : 'var(--text-primary)',
                  outlineColor: 'var(--accent-primary)',
                }}
              >
                <span
                  className={`text-sm leading-none tabular-nums ${
                    isSelected || isToday ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {dayNumber}
                </span>

                {/* Compact Flow Level Dots / Saved Record Dot */}
                <span className="h-2 flex items-center justify-center gap-0.5" aria-hidden="true">
                  {flowLevel > 0 ? (
                    <span
                      className="text-[9px] font-bold leading-none tabular-nums"
                      style={{
                        color: isHeavyTextContrast
                          ? 'rgba(255,255,255,0.95)'
                          : 'var(--accent-text)',
                      }}
                    >
                      {flowLevel}/5
                    </span>
                  ) : hasOther ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--text-muted)' }}
                    />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {/* Flow Legend & Monthly Summary */}
        <div className="pt-2.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5" aria-label="Flow intensity legend 0 to 5">
            <span className="font-medium mr-0.5">Flow:</span>
            {([0, 1, 2, 3, 4, 5] as FlowHeavinessLevel[]).map((lvl) => (
              <span
                key={lvl}
                className="w-4 h-4 rounded-md border flex items-center justify-center text-[9px] font-semibold tabular-nums"
                style={{
                  backgroundColor:
                    lvl === 0
                      ? 'var(--bg-canvas)'
                      : `color-mix(in srgb, var(--accent-primary) ${Math.round(
                          FLOW_OPACITY_MAP[lvl] * 100
                        )}%, var(--bg-canvas))`,
                  borderColor: 'var(--border-hairline)',
                  color: lvl >= 4 ? '#FFFFFF' : 'var(--text-secondary)',
                }}
                title={`${lvl}: ${FLOW_HEAVINESS_SCALE[lvl].label}`}
              >
                {lvl}
              </span>
            ))}
          </div>
          <span className="font-medium tabular-nums">
            {monthFlowDaysCount} flow day{monthFlowDaysCount === 1 ? '' : 's'} this month
          </span>
        </div>
      </motion.section>

      {/* Single 0-5 Flow-Heaviness Slider Card */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2, delay: 0.03 }}
        className="card-surface rounded-3xl p-4 sm:p-5 space-y-4"
        aria-label="Daily flow heaviness"
      >
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Droplets className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {selectedDateLabel}
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {selectedScaleEntry.description}
              {isFutureDate ? ' · Future date' : ''}
            </p>
          </div>

          <span
            className="px-2.5 py-1 rounded-xl text-xs font-semibold tabular-nums shrink-0 whitespace-nowrap"
            style={
              selectedFlowLevel > 0
                ? {
                    backgroundColor: 'var(--accent-primary)',
                    color: '#FFFFFF',
                  }
                : {
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-hairline)',
                  }
            }
          >
            {selectedFlowLevel} · {selectedScaleEntry.label}
          </span>
        </div>

        {/* 0-5 Range Slider */}
        <div className="space-y-2">
          <label htmlFor="simple-flow-slider" className="sr-only">
            Flow heaviness from 0 (None) to 5 (Very Heavy) for {selectedDateLabel}
          </label>
          <input
            id="simple-flow-slider"
            type="range"
            min={0}
            max={5}
            step={1}
            value={selectedFlowLevel}
            onChange={(e) =>
              handleSelectFlowLevel(Number(e.target.value) as FlowHeavinessLevel)
            }
            aria-valuemin={0}
            aria-valuemax={5}
            aria-valuenow={selectedFlowLevel}
            aria-valuetext={`${selectedFlowLevel} of 5 — ${selectedScaleEntry.label}`}
            className="w-full min-h-[44px] cursor-pointer accent-[var(--accent-primary)]"
          />

          {/* Quick-tap 0-5 Buttons for precise Android ergonomics */}
          <div
            className="grid grid-cols-6 gap-1.5"
            role="group"
            aria-label="Quick select flow level 0 to 5"
          >
            {FLOW_HEAVINESS_SCALE.map((entry) => {
              const active = selectedFlowLevel === entry.level;
              return (
                <button
                  key={entry.level}
                  type="button"
                  onClick={() => handleSelectFlowLevel(entry.level)}
                  aria-pressed={active}
                  aria-label={`${entry.level}: ${entry.label}`}
                  className="min-h-[44px] rounded-xl border flex flex-col items-center justify-center transition-colors active:scale-95"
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
                  <span className="text-sm font-bold leading-none tabular-nums">
                    {entry.level}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer actions & non-destructive assurance */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
            <span className="break-words">
              {selectedHasOtherData
                ? 'Other saved records on this day stay safely encrypted.'
                : 'Encrypted locally · Switching modes never deletes data.'}
            </span>
          </div>

          {selectedFlowLevel > 0 && (
            <button
              type="button"
              onClick={() => handleSelectFlowLevel(0)}
              className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear flow
            </button>
          )}
        </div>
      </motion.section>
    </div>
  );
};
