import React from 'react';
import { BookOpen, Eraser, Lock, Sparkles } from 'lucide-react';
import { HormonalCycleClue } from '../../types/health';
import { HORMONAL_CLUE_LABELS } from '../../services/clinicalAnalytics';

interface JournalTabProps {
  selectedDate: string;
  notes: string;
  onChange: (notes: string) => void;
  hormonalClues: HormonalCycleClue[];
  onChangeHormonalClues: (clues: HormonalCycleClue[]) => void;
}

const MAX_JOURNAL_CHARS = 1000;

const HORMONAL_CLUE_OPTIONS: {
  id: HormonalCycleClue;
  label: string;
  hint: string;
}[] = [
  {
    id: 'hyperandrogenism',
    label: HORMONAL_CLUE_LABELS.hyperandrogenism,
    hint: 'Androgen clue',
  },
  {
    id: 'metabolic_fatigue',
    label: HORMONAL_CLUE_LABELS.metabolic_fatigue,
    hint: 'Metabolic clue',
  },
  {
    id: 'pelvic_heaviness',
    label: HORMONAL_CLUE_LABELS.pelvic_heaviness,
    hint: 'Uterine / pelvic clue',
  },
  {
    id: 'vasomotor_hot_flashes',
    label: HORMONAL_CLUE_LABELS.vasomotor_hot_flashes,
    hint: 'Vasomotor clue',
  },
  {
    id: 'ovulation_pain',
    label: HORMONAL_CLUE_LABELS.ovulation_pain,
    hint: 'Mid-cycle clue',
  },
];

const QUICK_PROMPTS = [
  'Sleep disrupted',
  'Fatigue / brain fog',
  'Bloating / GI discomfort',
  'Heating pad helped',
  'Missed work / rest needed',
];

export const JournalTab: React.FC<JournalTabProps> = ({
  selectedDate,
  notes,
  onChange,
  hormonalClues,
  onChangeHormonalClues,
}) => {
  const appendPrompt = (phrase: string) => {
    const trimmed = notes.trim();
    const next = trimmed ? `${trimmed}; ${phrase}` : phrase;
    onChange(next.slice(0, MAX_JOURNAL_CHARS));
  };

  const toggleClue = (clue: HormonalCycleClue) => {
    const exists = hormonalClues.includes(clue);
    const next = exists
      ? hormonalClues.filter((c) => c !== clue)
      : [...hormonalClues, clue];
    onChangeHormonalClues(next);
  };

  return (
    <div className="space-y-4">
      {/* Hormonal & Cycle Clues Quick-Tag Pill Group */}
      <section className="card-surface rounded-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                border: '1px solid var(--accent-border)',
                color: 'var(--accent-text)',
              }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Hormonal &amp; Cycle Clues ({selectedDate})
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Optional daily indicators used for PMOS (formerly PCOS), adenomyosis, and cycle variability screening
              </p>
            </div>
          </div>
          {hormonalClues.length > 0 && (
            <span
              className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              {hormonalClues.length} active
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {HORMONAL_CLUE_OPTIONS.map((opt) => {
            const active = hormonalClues.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggleClue(opt.id)}
                aria-pressed={active}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors text-left"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent-primary)',
                        borderColor: 'var(--accent-primary)',
                        color: '#FFFFFF',
                      }
                    : {
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--text-primary)',
                      }
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card-surface rounded-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                border: '1px solid var(--accent-border)',
                color: 'var(--accent-text)',
              }}
            >
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Daily Journal ({selectedDate})
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Encrypted locally and included in your clinician export reports
              </p>
            </div>
          </div>

          {notes.length > 0 && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Clear journal note"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)] text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 shrink-0"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div>
          <label htmlFor="daily-journal-textarea" className="sr-only">
            Daily encrypted clinical notes
          </label>
          <textarea
            id="daily-journal-textarea"
            rows={6}
            maxLength={MAX_JOURNAL_CHARS}
            value={notes}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Record brief clinical context, triggers, sleep quality, GI symptoms, or medication timing..."
            className="w-full p-3.5 rounded-2xl bg-[var(--bg-app)] border text-sm text-[var(--text-primary)] leading-relaxed resize-y focus:outline-2"
            style={{
              borderColor: 'var(--accent-border)',
              outlineColor: 'var(--accent-primary)',
            }}
          />
          <div className="flex items-center justify-between gap-2 mt-2">
            <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
              <Lock className="w-3 h-3 text-[var(--accent-text)]" />
              AES-GCM encrypted on device
            </span>
            <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
              {notes.length} / {MAX_JOURNAL_CHARS}
            </span>
          </div>
        </div>
      </section>

      <section className="card-surface rounded-2xl p-4 space-y-2.5">
        <p className="text-xs font-semibold text-[var(--text-secondary)]">
          Quick Context Snippets
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => appendPrompt(phrase)}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-text)',
              }}
            >
              + {phrase}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
