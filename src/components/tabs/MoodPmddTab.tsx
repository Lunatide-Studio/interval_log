import React from 'react';
import { FeatureVisibility, MoodDrspLog, PainLog } from '../../types/health';
import { DEFAULT_FEATURE_VISIBILITY } from '../../data/featureVisibility';

interface MoodPmddTabProps {
  mood: MoodDrspLog;
  onChange: (updated: MoodDrspLog) => void;
  pain?: PainLog;
  onChangePain?: (updated: PainLog) => void;
  visibility?: FeatureVisibility['mood'];
  showPostBleedSymptoms?: boolean;
}

const DRSP_CLUSTERS: {
  key: keyof Omit<MoodDrspLog, 'interferedWithDailyLife'>;
  title: string;
  anchorLow: string;
  anchorHigh: string;
}[] = [
  {
    key: 'depression',
    title: 'Felt depressed, sad, or hopeless',
    anchorLow: '1 · Not at all',
    anchorHigh: '6 · Extreme',
  },
  {
    key: 'anxiety',
    title: 'Felt anxious, tense, or "on edge"',
    anchorLow: '1 · Not at all',
    anchorHigh: '6 · Extreme',
  },
  {
    key: 'moodSwings',
    title: 'Had sudden mood swings or felt overly sensitive',
    anchorLow: '1 · Not at all',
    anchorHigh: '6 · Extreme',
  },
  {
    key: 'irritability',
    title: 'Felt persistent anger or irritability',
    anchorLow: '1 · Not at all',
    anchorHigh: '6 · Extreme',
  },
];

const POST_BLEED_PHYSICAL_TOGGLES: {
  key: 'postBleedExhaustion' | 'dizzinessLightheadedness' | 'estrogenSurgeHeadache';
  label: string;
  detail: string;
}[] = [
  {
    key: 'postBleedExhaustion',
    label: 'Post-Bleed Exhaustion / Weakness',
    detail: 'Marked post-menstrual fatigue or physical weakness after flow stops',
  },
  {
    key: 'dizzinessLightheadedness',
    label: 'Dizziness / Lightheadedness',
    detail: 'Lightheadedness, wooziness, or orthostatic dips after bleeding',
  },
  {
    key: 'estrogenSurgeHeadache',
    label: 'Estrogen-Surge Headache / Migraine',
    detail: 'Headache or migraine emerging in the 1–6 days after bleeding ends',
  },
];

const SEVERITY_LABELS: Record<number, string> = {
  1: 'Not at all',
  2: 'Minimal',
  3: 'Mild',
  4: 'Moderate',
  5: 'Severe',
  6: 'Extreme',
};

export const MoodPmddTab: React.FC<MoodPmddTabProps> = ({
  mood,
  onChange,
  pain,
  onChangePain,
  visibility = DEFAULT_FEATURE_VISIBILITY.mood,
  showPostBleedSymptoms = true,
}) => {
  const meanScore = (
    (mood.depression + mood.anxiety + mood.moodSwings + mood.irritability) /
    4
  ).toFixed(2);
  const showDrsp = visibility.drspSymptoms;
  const showPostBleed = showPostBleedSymptoms && Boolean(pain && onChangePain);

  return (
    <div className="space-y-4">
      {!showDrsp && !showPostBleed && (
        <div className="card-surface rounded-2xl p-4 text-xs text-[var(--text-muted)]">
          Mood and post-bleed check-in sections are currently hidden in Settings &rarr; Modular
          Features &amp; Tabs.
        </div>
      )}

      {showDrsp && (
      <>
      <div
        className="rounded-2xl p-4 flex items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--accent-soft-bg)',
          border: '1.5px solid var(--accent-border)',
          boxShadow: 'var(--card-shadow)',
        }}
      >
        <div>
          <p className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
            Daily DRSP Composite Mean (1–6)
          </p>
          <p className="text-2xl font-bold tabular-nums mt-0.5">{meanScore}</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Log on every cycle day (pre-bleed &amp; post-bleed) to separate luteal PMDD and
            post-bleed flare shifts
          </p>
        </div>
        <span
          className="px-3 py-1.5 rounded-xl text-xs font-semibold tabular-nums shrink-0"
          style={{
            backgroundColor: Number(meanScore) >= 4.0 ? 'var(--accent-primary)' : 'var(--bg-card)',
            color: Number(meanScore) >= 4.0 ? '#FFFFFF' : 'var(--accent-text)',
            border: '1.5px solid var(--accent-border)',
          }}
        >
          {Number(meanScore) >= 4.0 ? 'Elevated (>= 4.0)' : 'Baseline / Mild'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {DRSP_CLUSTERS.map((cluster) => {
          const val = mood[cluster.key];
          return (
            <section key={cluster.key} className="card-surface rounded-2xl p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                  {cluster.title}
                </h3>
                <span className="text-xs font-semibold tabular-nums text-[var(--accent-text)] whitespace-nowrap shrink-0">
                  {val} · {SEVERITY_LABELS[val]}
                </span>
              </div>

              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={val}
                onChange={(e) =>
                  onChange({ ...mood, [cluster.key]: Number(e.target.value) })
                }
                aria-label={cluster.title}
                className="clinical-slider"
              />

              {/* Quick 1-6 Touch Buttons (>=44px) */}
              <div className="grid grid-cols-6 gap-1.5 mt-1">
                {[1, 2, 3, 4, 5, 6].map((score) => {
                  const active = val === score;
                  return (
                    <button
                      key={score}
                      type="button"
                      onClick={() => onChange({ ...mood, [cluster.key]: score })}
                      aria-pressed={active}
                      className="min-h-[44px] rounded-xl text-xs font-semibold tabular-nums border transition-colors"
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
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      {score}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-between text-[11px] text-[var(--text-muted)] mt-2">
                <span>{cluster.anchorLow}</span>
                <span>{cluster.anchorHigh}</span>
              </div>
            </section>
          );
        })}
      </div>
      </>
      )}

      {/* Post-Bleed Physical Symptoms Check-In */}
      {showPostBleed && pain && onChangePain && (
        <section className="card-surface rounded-2xl p-4">
          <div className="mb-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Post-Bleed Physical Check-In
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Track neurological &amp; exhaustion flares occurring in the 1–6 days immediately after bleeding ends
            </p>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {POST_BLEED_PHYSICAL_TOGGLES.map((item) => {
              const active = Boolean(pain[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => onChangePain({ ...pain, [item.key]: !active })}
                  className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {item.label}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">{item.detail}</p>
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
        </section>
      )}

      {showDrsp && (
      <section className="card-surface rounded-2xl p-4">
        <button
          type="button"
          role="switch"
          aria-checked={mood.interferedWithDailyLife}
          onClick={() =>
            onChange({
              ...mood,
              interferedWithDailyLife: !mood.interferedWithDailyLife,
            })
          }
          className="w-full min-h-[56px] flex items-center justify-between gap-4 text-left"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Did these symptoms interfere with relationships or daily tasks?
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Functional impairment criterion for pre-bleed (PMDD) &amp; post-bleed pattern
              correlation
            </p>
          </div>
          <span
            className="w-12 h-7 rounded-full p-1 transition-colors shrink-0 flex items-center"
            style={{
              backgroundColor: mood.interferedWithDailyLife
                ? 'var(--accent-primary)'
                : 'var(--accent-soft-bg)',
              border: mood.interferedWithDailyLife
                ? '1px solid var(--accent-primary)'
                : '1px solid var(--accent-border)',
            }}
          >
            <span
              className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                mood.interferedWithDailyLife ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </span>
        </button>
      </section>
      )}
    </div>
  );
};
