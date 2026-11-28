import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileLock2,
  Pill,
  Stethoscope,
  TrendingUp,
} from 'lucide-react';
import { ClinicalInsightsReport } from '../types/health';
import {
  HORMONAL_CLUE_LABELS,
  PAIN_QUALITY_LABELS,
  PELVIC_ZONE_LABELS,
  SYSTEMIC_BODY_ZONE_LABELS,
  SYSTEMIC_FLARE_LABELS,
} from '../services/clinicalAnalytics';
import { renderTimelineChartDataUrl } from '../services/exportService';

interface InsightsViewProps {
  report: ClinicalInsightsReport;
  accentHex: string;
  onGoToExport: () => void;
}

interface PlainPatternSummary {
  id: string;
  title: string;
  summary: string;
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  report,
  accentHex,
  onGoToExport,
}) => {
  const chartDataUrl = useMemo(
    () =>
      report.annotatedDays.length > 0
        ? renderTimelineChartDataUrl(report.annotatedDays, accentHex)
        : null,
    [report.annotatedDays, accentHex]
  );

  const plainEnglishPatterns = useMemo<PlainPatternSummary[]>(() => {
    const list: PlainPatternSummary[] = [];

    if (report.isIrregularCycleFlag) {
      list.push({
        id: 'irregular',
        title: 'Variable Cycle Lengths',
        summary: `Your completed cycles varied by ${report.cycleVariationDays ?? 0} days (${report.minCycleLengthDays}–${report.maxCycleLengthDays} days). Sharing this timeline with your provider can help explore what is driving the variation.`,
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
        title: 'Heavy & Unscheduled Bleeding Pattern (AUB)',
        summary: `Your logs show both heavy/prolonged bleeding (${report.aubHeavyReasons.join(', ')}) and bleeding outside your regular cycle window (${report.aubIrregularReasons.join(', ')}) — a pattern doctors evaluate as Abnormal Uterine Bleeding (AUB).`,
      });
    }
    if (report.isPmosPatternFlag) {
      list.push({
        id: 'pmos',
        title: 'Extended or Irregular Interval Pattern',
        summary: `Your logs show wider gaps or irregular cycle intervals (${report.pmosReasons.join('; ')}), which can reflect hormonal or metabolic shifts worth reviewing with your doctor.`,
      });
    }
    if (report.isAdenomyosisClusterFlag) {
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
    if (report.isCatamenialMigraineFlag) {
      list.push({
        id: 'migraine',
        title: 'Period-Linked Headaches',
        summary: `Migraines or headaches showed up consistently around the start of bleeding across ${report.catamenialMigraineCyclesCount} cycles.`,
      });
    }
    if (report.isPmddPatternFlag) {
      list.push({
        id: 'pmdd',
        title: 'Pre-Period Mood Shifts',
        summary: `Mood symptoms rose noticeably in the week before your period and eased quickly once bleeding started across ${report.pmddConsecutiveCycles} consecutive cycles.`,
      });
    }
    if (report.isPostBleedPatternFlag) {
      list.push({
        id: 'postbleed',
        title: 'Post-Bleed Energy & Symptom Dip',
        summary: `Fatigue, dizziness, headaches, or mood shifts spiked during the 5 days right after bleeding ended across ${report.postBleedConsecutiveCycles} consecutive cycles. Consider asking your provider about iron/ferritin levels or post-bleed estrogen sensitivity.`,
      });
    }
    if (report.isEndometriosisClusterFlag) {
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
  }, [report]);

  // 5 Uniform Collapsible Accordion States
  const [timelineExpanded, setTimelineExpanded] = useState<boolean>(true);
  const [patternsExpanded, setPatternsExpanded] = useState<boolean>(
    plainEnglishPatterns.length > 0
  );
  const [cyclesExpanded, setCyclesExpanded] = useState<boolean>(false);
  const [medsExpanded, setMedsExpanded] = useState<boolean>(false);
  const [clinicalExpanded, setClinicalExpanded] = useState<boolean>(false);

  if (report.totalDaysLogged === 0) {
    return (
      <div className="max-w-lg mx-auto card-surface rounded-2xl p-6 text-center space-y-3">
        <TrendingUp className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          No Pattern Data Logged Yet
        </h2>
        <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
          Log daily entries across cycles to evaluate interval regularity, estimated blood loss,
          luteal and post-bleed shifts, hormonal clues, and pelvic pain clusters.
        </p>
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
      title: 'Abnormal Uterine Bleeding — Heavy & Irregular / Intermenstrual (FIGO AUB)',
      flagged: report.isAubCombinedFlag,
      summary: report.isAubCombinedFlag
        ? `Pattern consistent with Abnormal Uterine Bleeding — Heavy & Intermenstrual/Irregular (FIGO AUB; formerly termed menometrorrhagia) — recommend structural/endocrine evaluation (PALM-COEIN). Heavy/prolonged: ${report.aubHeavyReasons.join('; ')}. Irregular/unscheduled: ${report.aubIrregularReasons.join('; ')}.`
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

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-4">
      {/* Top Action Banner */}
      <div className="card-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Cycle &amp; Pattern Overview
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
            {report.dateRangeStart} to {report.dateRangeEnd} · {report.totalDaysLogged} logged days
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToExport}
          className="min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <FileLock2 className="w-4 h-4 shrink-0" />
          Encrypted Doctor Export
        </button>
      </div>

      {/* 4 Core KPI Summary Cards (2x2 Compact Grid) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card-surface rounded-2xl p-3.5">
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

        <div className="card-surface rounded-2xl p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Avg Bleed Duration</p>
          <p className="text-xl font-bold tabular-nums mt-1">
            {report.avgBleedDurationDays !== null ? `${report.avgBleedDurationDays} d` : '—'}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
            Max {report.maxBleedDurationDays ?? 0} d
          </p>
        </div>

        <div className="card-surface rounded-2xl p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Avg Cycle Blood Loss</p>
          <p className="text-xl font-bold tabular-nums mt-1">
            {report.avgCycleBleedMl !== null ? `${report.avgCycleBleedMl} mL` : '—'}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
            Peak {report.maxCycleBleedMl ?? 0} mL
          </p>
        </div>

        <div className="card-surface rounded-2xl p-3.5">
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
      </div>

      {/* 1. 90-Day Horizontal Timeline (Default: Expanded) */}
      <section className="card-surface rounded-2xl overflow-hidden">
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

        {timelineExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <p className="text-[11px] text-[var(--text-muted)]">
              Purple shading: Luteal (pre-period) · Amber shading: 5-day post-bleed window
            </p>
            {chartDataUrl ? (
              <div className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-white">
                <img
                  src={chartDataUrl}
                  alt="90-day cycle, bleeding, pain, and DRSP mood timeline chart"
                  className="w-full min-w-[600px] h-auto block"
                />
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Log entries to view your timeline graph.
              </p>
            )}
          </div>
        )}
      </section>

      {/* 2. Clinical Pattern Analysis (Plain English First; Expanded if flagged) */}
      <section className="card-surface rounded-2xl overflow-hidden">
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

        {patternsExpanded && (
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
        )}
      </section>

      {/* 3. Cycle-by-Cycle Breakdown (Default: Collapsed) */}
      <section className="card-surface rounded-2xl overflow-hidden">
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

        {cyclesExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
            {report.cycles.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Log bleeding days to separate cycles automatically.
              </p>
            ) : (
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
                        <td className="py-2.5 pr-2 whitespace-nowrap">
                          {c.bleedDurationDays}d · {c.totalBleedMl} mL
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
            )}
          </div>
        )}
      </section>

      {/* 4. Medication Efficacy Summary (Default: Collapsed) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setMedsExpanded((prev) => !prev)}
          aria-expanded={medsExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Medication Efficacy Summary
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
                  ? `${report.medicationEfficacy.length} ${
                      report.medicationEfficacy.length === 1 ? 'med' : 'meds'
                    } tracked`
                  : 'None tracked'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Simple relief outcomes across your logged medications
            </p>
          </div>
          {medsExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {medsExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
            {report.medicationEfficacy.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No medications logged yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {report.medicationEfficacy.map((row) => (
                  <div
                    key={row.name}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {row.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {row.dosages.length > 0 ? `${row.dosages.join(', ')} · ` : ''}
                        {row.totalLogs} {row.totalLogs === 1 ? 'log' : 'logs'}
                      </p>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] tabular-nums shrink-0">
                      {row.yesCount} Helped · {row.partiallyCount} Partial · {row.noCount} No
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. Consolidated Bottom Clinical Card (Default: Collapsed) */}
      <section className="card-surface rounded-2xl overflow-hidden">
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

        {clinicalExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-5">
            {/* Sub-section A: Clinical Screening Thresholds */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-[var(--text-secondary)]">
                Clinical Screening Thresholds
              </h4>
              <div className="flex flex-col gap-2.5">
                {thresholdCards.map((card) => (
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

            {/* Sub-section B: Breakthrough / Rescue Medication Frequency */}
            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="flex items-center gap-2">
                <Pill className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                  Breakthrough / Rescue Medication Frequency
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
                  <p className="text-[11px] text-[var(--text-muted)]">PRN Doses</p>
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
                Tracks days requiring PRN / breakthrough rescue doses separately from scheduled
                daily medications.
              </p>
            </div>

            {/* Sub-section C: Systemic Flare & Hormonal Clue Correlation */}
            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                  Systemic Flare &amp; Hormonal Clue Correlation
                </h4>
              </div>
              {report.systemicFlareDaysCount === 0 &&
              report.hormonalClueCounts.length === 0 &&
              report.topSystemicBodyZones.length === 0 &&
              report.topPainQualities.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No systemic flares or hormonal clue tags logged yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {report.systemicPhaseCorrelationNote && (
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
                  {report.systemicFlareByPhase.length > 0 && (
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
                  {report.systemicTopFlares.length > 0 && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Top flares:{' '}
                      {report.systemicTopFlares
                        .slice(0, 4)
                        .map((f) => `${SYSTEMIC_FLARE_LABELS[f.flare]} (${f.count}d)`)
                        .join(', ')}
                    </p>
                  )}
                  {report.topSystemicBodyZones.length > 0 && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      WPI body locations:{' '}
                      {report.topSystemicBodyZones
                        .slice(0, 5)
                        .map((z) => `${SYSTEMIC_BODY_ZONE_LABELS[z.zone]} (${z.count}d)`)
                        .join(', ')}
                    </p>
                  )}
                  {report.topPainQualities.length > 0 && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Pain qualities (SF-MPQ):{' '}
                      {report.topPainQualities
                        .slice(0, 5)
                        .map((q) => `${PAIN_QUALITY_LABELS[q.quality]} (${q.count}d)`)
                        .join(', ')}
                    </p>
                  )}
                  {report.hormonalClueCounts.length > 0 && (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Hormonal clues:{' '}
                      {report.hormonalClueCounts
                        .map((c) => `${HORMONAL_CLUE_LABELS[c.clue]} (${c.count}d)`)
                        .join(', ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
