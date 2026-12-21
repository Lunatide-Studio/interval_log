import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPlus,
  Eraser,
  Info,
  Lock,
  Scale,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  ClinicPrepChecklistItem,
  ClinicianSafetyTag,
  FeatureVisibility,
  HormonalCycleClue,
  WeightUnit,
} from '../../types/health';
import { DEFAULT_FEATURE_VISIBILITY } from '../../data/featureVisibility';
import {
  HORMONAL_CLUE_LABELS,
  kgToLbs,
  lbsToKg,
} from '../../services/clinicalAnalytics';

interface JournalTabProps {
  selectedDate: string;
  notes: string;
  onChange: (notes: string) => void;
  hormonalClues: HormonalCycleClue[];
  onChangeHormonalClues: (clues: HormonalCycleClue[]) => void;
  clinicianSafetyFlag: boolean;
  clinicianSafetyTags: ClinicianSafetyTag[];
  clinicianSafetyNote: string;
  onChangeClinicianSafety: (update: {
    clinicianSafetyFlag: boolean;
    clinicianSafetyTags: ClinicianSafetyTag[];
    clinicianSafetyNote: string;
  }) => void;
  clinicPrepChecklist?: ClinicPrepChecklistItem[];
  onAddClinicPrepItem?: (text: string) => boolean | void;
  weightKg?: number;
  preferredWeightUnit?: WeightUnit;
  onChangeWeightKg?: (weightKg: number | undefined) => void;
  visibility?: FeatureVisibility['journal'];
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
  'Question for doctor: ',
];

const SAFETY_CONTEXT_TAGS: ClinicianSafetyTag[] = [
  'Medication / care interference',
  'Contraceptive coercion',
  'Home / relationship safety concern',
  'Request private room / speak alone',
];

export const JournalTab: React.FC<JournalTabProps> = ({
  selectedDate,
  notes,
  onChange,
  hormonalClues,
  onChangeHormonalClues,
  clinicianSafetyFlag,
  clinicianSafetyTags,
  clinicianSafetyNote,
  onChangeClinicianSafety,
  clinicPrepChecklist,
  onAddClinicPrepItem,
  weightKg,
  preferredWeightUnit = 'lbs',
  onChangeWeightKg,
  visibility = DEFAULT_FEATURE_VISIBILITY.journal,
}) => {
  const [journalExpanded, setJournalExpanded] = useState(true);
  const [cluesExpanded, setCluesExpanded] = useState(true);
  const [weightExpanded, setWeightExpanded] = useState(true);
  const [safetyExpanded, setSafetyExpanded] = useState(false);
  const [weightInput, setWeightInput] = useState<string>(() => {
    if (typeof weightKg !== 'number' || !Number.isFinite(weightKg) || weightKg <= 0) {
      return '';
    }
    const display = preferredWeightUnit === 'kg' ? weightKg : kgToLbs(weightKg);
    return display.toFixed(1);
  });
  const [activeSnippet, setActiveSnippet] = useState('');
  const [visitPrepFeedback, setVisitPrepFeedback] = useState<{
    message: string;
    tone: 'added' | 'exists';
  } | null>(null);

  // Always re-collapse sensitive safety note and sync weight input on date/unit change
  useEffect(() => {
    setSafetyExpanded(false);
    setActiveSnippet('');
    setVisitPrepFeedback(null);
  }, [selectedDate]);

  useEffect(() => {
    if (typeof weightKg !== 'number' || !Number.isFinite(weightKg) || weightKg <= 0) {
      setWeightInput('');
      return;
    }
    const display = preferredWeightUnit === 'kg' ? weightKg : kgToLbs(weightKg);
    setWeightInput(display.toFixed(1));
  }, [selectedDate, weightKg, preferredWeightUnit]);

  useEffect(() => {
    if (!visitPrepFeedback) return;
    const timer = window.setTimeout(() => setVisitPrepFeedback(null), 3500);
    return () => window.clearTimeout(timer);
  }, [visitPrepFeedback]);

  const hasSavedSafetyEntry =
    clinicianSafetyFlag ||
    clinicianSafetyTags.length > 0 ||
    clinicianSafetyNote.trim().length > 0;

  const toggleSafetyTag = (tag: ClinicianSafetyTag) => {
    const exists = clinicianSafetyTags.includes(tag);
    const nextTags = exists
      ? clinicianSafetyTags.filter((t) => t !== tag)
      : [...clinicianSafetyTags, tag];
    const nextFlag = nextTags.length > 0 || clinicianSafetyNote.trim().length > 0;
    onChangeClinicianSafety({
      clinicianSafetyFlag: nextFlag,
      clinicianSafetyTags: nextTags,
      clinicianSafetyNote,
    });
  };

  const handleSafetyNoteChange = (nextNote: string) => {
    const nextFlag = clinicianSafetyTags.length > 0 || nextNote.trim().length > 0;
    onChangeClinicianSafety({
      clinicianSafetyFlag: nextFlag,
      clinicianSafetyTags,
      clinicianSafetyNote: nextNote,
    });
  };

  const handleClearSafetyNote = () => {
    onChangeClinicianSafety({
      clinicianSafetyFlag: false,
      clinicianSafetyTags: [],
      clinicianSafetyNote: '',
    });
    setSafetyExpanded(false);
  };

  const appendPrompt = (phrase: string) => {
    setActiveSnippet(phrase.trim());
    const trimmed = notes.trim();
    const next = trimmed ? `${trimmed}; ${phrase}` : phrase;
    onChange(next.slice(0, MAX_JOURNAL_CHARS));
  };

  const visitPrepCandidate = notes.trim() || activeSnippet;

  const handleSendToVisitPrep = () => {
    if (!onAddClinicPrepItem) return;
    const candidate = visitPrepCandidate.trim();
    if (!candidate) return;
    const normalized = candidate.toLowerCase();
    const alreadyExists = (clinicPrepChecklist ?? []).some(
      (item) => item.text.trim().toLowerCase() === normalized
    );
    if (alreadyExists) {
      setVisitPrepFeedback({
        message: 'Already in Visit Prep Checklist',
        tone: 'exists',
      });
      return;
    }
    const added = onAddClinicPrepItem(candidate);
    if (added === false) {
      setVisitPrepFeedback({
        message: 'Already in Visit Prep Checklist',
        tone: 'exists',
      });
      return;
    }
    setVisitPrepFeedback({
      message: clinicPrepChecklist
        ? `Added to Visit Prep (${clinicPrepChecklist.length + 1} items)`
        : 'Added to Visit Prep',
      tone: 'added',
    });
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
      {/* 1. Daily Journal (Collapsible, placed above Hormonal & Cycle Clues) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setJournalExpanded((prev) => !prev)}
          aria-expanded={journalExpanded}
          className="w-full min-h-[44px] p-4 flex items-center justify-between gap-3 text-left"
        >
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

          <div className="flex items-center gap-2 shrink-0">
            {notes.trim().length > 0 && (
              <span
                className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  color: 'var(--accent-text)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                {notes.length} chars
              </span>
            )}
            {journalExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </div>
        </button>

        {journalExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="daily-journal-textarea"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Encrypted daily notes
                </label>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onAddClinicPrepItem && (
                    <button
                      type="button"
                      onClick={handleSendToVisitPrep}
                      disabled={!visitPrepCandidate}
                      aria-label="Send current journal note or active snippet to Clinic Visit Prep Checklist"
                      className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--accent-soft-bg)',
                        borderColor: 'var(--accent-border)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      <ClipboardPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>Send to Visit Prep</span>
                    </button>
                  )}
                  {notes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange('');
                        setActiveSnippet('');
                      }}
                      aria-label="Clear journal note"
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)] text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 shrink-0"
                    >
                      <Eraser className="w-3.5 h-3.5 shrink-0" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
              </div>
              {visitPrepFeedback && (
                <p
                  role="status"
                  aria-live="polite"
                  className="mb-2 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border"
                  style={
                    visitPrepFeedback.tone === 'exists'
                      ? {
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-secondary)',
                        }
                      : {
                          backgroundColor: 'var(--accent-soft-bg)',
                          borderColor: 'var(--accent-border)',
                          color: 'var(--accent-text)',
                        }
                  }
                >
                  {visitPrepFeedback.tone === 'exists' ? (
                    <Info className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{visitPrepFeedback.message}</span>
                </p>
              )}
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

            <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Quick Context Snippets
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  Tap any snippet to insert or append starter text into today&apos;s journal note so
                  you can add your own details right away.
                </p>
              </div>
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
                    + {phrase.trimEnd()}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. Hormonal & Cycle Clues (Collapsible, below Daily Journal) */}
      {visibility.hormonalClues && (
        <section className="card-surface rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setCluesExpanded((prev) => !prev)}
            aria-expanded={cluesExpanded}
            className="w-full min-h-[44px] p-4 flex items-center justify-between gap-3 text-left"
          >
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

            <div className="flex items-center gap-2 shrink-0">
              {hormonalClues.length > 0 && (
                <span
                  className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {hormonalClues.length} active
                </span>
              )}
              {cluesExpanded ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </div>
          </button>

          {cluesExpanded && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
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
            </div>
          )}
        </section>
      )}

      {/* 2b. Weight & Vitals (Collapsible, shown only when enabled) */}
      {visibility.weightTracking && onChangeWeightKg && (
        <section className="card-surface rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setWeightExpanded((prev) => !prev)}
            aria-expanded={weightExpanded}
            className="w-full min-h-[44px] p-4 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  border: '1px solid var(--accent-border)',
                  color: 'var(--accent-text)',
                }}
              >
                <Scale className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Weight &amp; Vitals ({selectedDate})
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Optional body weight entry synced with Insights trends
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {typeof weightKg === 'number' && weightKg > 0 && (
                <span
                  className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {(preferredWeightUnit === 'kg' ? weightKg : kgToLbs(weightKg)).toFixed(1)}{' '}
                  {preferredWeightUnit}
                </span>
              )}
              {weightExpanded ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </div>
          </button>

          {weightExpanded && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
              <div className="flex items-center gap-2">
                <label htmlFor="journal-weight-input" className="sr-only">
                  Body weight in {preferredWeightUnit}
                </label>
                <input
                  id="journal-weight-input"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min="0"
                  max={preferredWeightUnit === 'kg' ? 500 : 1100}
                  value={weightInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setWeightInput(raw);
                    if (!raw.trim()) {
                      onChangeWeightKg(undefined);
                      return;
                    }
                    const parsed = Number(raw);
                    if (!Number.isFinite(parsed) || parsed <= 0) return;
                    const kgVal =
                      preferredWeightUnit === 'kg' ? parsed : lbsToKg(parsed);
                    onChangeWeightKg(Math.round(kgVal * 100) / 100);
                  }}
                  placeholder={`Weight (${preferredWeightUnit})`}
                  className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] tabular-nums"
                />
                <span className="text-xs font-semibold text-[var(--text-secondary)] shrink-0">
                  {preferredWeightUnit}
                </span>
                {typeof weightKg === 'number' && weightKg > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setWeightInput('');
                      onChangeWeightKg(undefined);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Low-visibility Confidential Provider Note Accordion (Collapsed & masked by default) */}
      {visibility.clinicianSafetyNote && (
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] overflow-hidden">
          <button
            type="button"
            onClick={() => setSafetyExpanded((prev) => !prev)}
            aria-expanded={safetyExpanded}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Shield className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                    Confidential Provider Note
                  </h3>
                  {hasSavedSafetyEntry && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--text-muted)]">
                      Saved
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Optional note included only in exported provider reports
                </p>
              </div>
            </div>
            {safetyExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
          </button>

          {safetyExpanded && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] space-y-3">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                If you ever feel unsafe at home or in a relationship, or someone is interfering with
                your medications or care, you can privately note it here for your doctor. This note
                stays hidden from the Insights dashboard and is only included if you check the box
                when exporting a password-protected Doctor PDF.
              </p>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Optional context tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SAFETY_CONTEXT_TAGS.map((tag) => {
                    const active = clinicianSafetyTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleSafetyTag(tag)}
                        aria-pressed={active}
                        className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors text-left"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--accent-primary)',
                                borderColor: 'var(--accent-primary)',
                                color: '#FFFFFF',
                              }
                            : {
                                backgroundColor: 'var(--bg-subtle)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-secondary)',
                              }
                        }
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="confidential-provider-note" className="sr-only">
                  Confidential provider note
                </label>
                <textarea
                  id="confidential-provider-note"
                  rows={3}
                  maxLength={MAX_JOURNAL_CHARS}
                  value={clinicianSafetyNote}
                  onChange={(e) => handleSafetyNoteChange(e.target.value)}
                  placeholder="Optional note for your clinician..."
                  className="w-full p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] leading-relaxed resize-y"
                />
                <div className="flex items-center justify-between gap-2 mt-2">
                  <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[var(--text-muted)]" />
                    Hidden from Insights &amp; CSV exports
                  </span>
                  <div className="flex items-center gap-2">
                    {hasSavedSafetyEntry && (
                      <button
                        type="button"
                        onClick={handleClearSafetyNote}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSafetyExpanded(false)}
                      className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Hide
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
