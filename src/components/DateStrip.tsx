import React, { useMemo, useRef } from 'react';
import { Calendar } from 'lucide-react';
import { addDaysISO, formatLocalDateISO, parseISODateLocal } from '../services/clinicalAnalytics';

interface DateStripProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  loggedDateSet: Set<string>;
  bleedingDateSet?: Set<string>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DateStrip: React.FC<DateStripProps> = ({
  selectedDate,
  onSelectDate,
  loggedDateSet,
  bleedingDateSet,
}) => {
  const todayISO = formatLocalDateISO(new Date());
  const dateInputRef = useRef<HTMLInputElement>(null);

  const days = useMemo(() => {
    // Show 30 days ending around selectedDate or today (keep today reachable)
    const anchor = selectedDate > todayISO ? todayISO : todayISO;
    const list: string[] = [];
    for (let offset = -29; offset <= 0; offset++) {
      list.push(addDaysISO(anchor, offset));
    }
    // If user picked an older backfill date > 29 days ago, include a window around it
    if (selectedDate < list[0]) {
      const custom: string[] = [];
      for (let offset = -7; offset <= 7; offset++) {
        const d = addDaysISO(selectedDate, offset);
        if (d <= todayISO) custom.push(d);
      }
      return custom;
    }
    return list;
  }, [selectedDate, todayISO]);

  const selectedParsed = parseISODateLocal(selectedDate);
  const formattedHeader = `${WEEKDAYS[selectedParsed.getDay()]}, ${MONTHS[selectedParsed.getMonth()]} ${selectedParsed.getDate()}, ${selectedParsed.getFullYear()}`;

  return (
    <div className="card-surface rounded-2xl p-3 mb-4">
      <div className="flex items-center justify-between gap-2 mb-2.5 px-1">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
            {selectedDate === todayISO ? `Today · ${formattedHeader}` : formattedHeader}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedDate !== todayISO && (
            <button
              type="button"
              onClick={() => onSelectDate(todayISO)}
              className="min-h-[44px] px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              Jump to Today
            </button>
          )}

          <label
            className="relative min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent-text)',
            }}
          >
            <Calendar className="w-4 h-4" />
            <input
              ref={dateInputRef}
              type="date"
              max={todayISO}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              aria-label="Pick any past date"
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
          </label>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 flex-row-reverse">
        {[...days].reverse().map((iso) => {
          const dt = parseISODateLocal(iso);
          const isSelected = iso === selectedDate;
          const isBleeding = bleedingDateSet?.has(iso) ?? false;
          const isLogged = loggedDateSet.has(iso);
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              className="min-w-[50px] min-h-[56px] px-2 py-1.5 rounded-2xl flex flex-col items-center justify-center shrink-0 transition-colors border"
              style={
                isSelected
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      borderColor: 'var(--accent-primary)',
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: isBleeding ? 'rgba(225, 29, 72, 0.35)' : 'transparent',
                      color: 'var(--text-primary)',
                    }
              }
            >
              <span
                className="text-[11px] font-medium"
                style={{ opacity: isSelected ? 0.9 : 0.65 }}
              >
                {WEEKDAYS[dt.getDay()].slice(0, 3)}
              </span>
              <span className="text-sm font-semibold tabular-nums mt-0.5">
                {dt.getDate()}
              </span>
              <span
                className="w-4 h-1 rounded-full mt-1"
                style={{
                  backgroundColor: isBleeding
                    ? isSelected
                      ? '#FFFFFF'
                      : '#E11D48'
                    : isLogged
                      ? isSelected
                        ? '#FFFFFF'
                        : 'var(--accent-primary)'
                      : 'transparent',
                }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
