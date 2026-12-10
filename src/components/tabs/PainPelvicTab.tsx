import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Flame, CopyCheck, Settings2, X } from 'lucide-react';
import {
  FunctionalImpactLevel,
  PainLog,
  PelvicLabelPreferences,
  PelvicPainPin,
  SystemicFlareType,
  SystemicPainPin,
} from '../../types/health';
import {
  SYSTEMIC_BODY_ZONE_LABELS,
  SYSTEMIC_FLARE_LABELS,
} from '../../services/clinicalAnalytics';
import {
  getPelvicRegionLabel,
  loadPelvicLabelPrefs,
  PelvicBodyMapSvg,
  savePelvicLabelPrefs,
  synthesizeLegacyPelvicPins,
} from '../PelvicBodyMapSvg';
import { FullBodyPainMapSvg, synthesizeLegacyPins } from '../FullBodyPainMapSvg';

const VALID_SYSTEMIC_ZONES = new Set<string>(Object.keys(SYSTEMIC_BODY_ZONE_LABELS));

interface PainPelvicTabProps {
  pain: PainLog;
  previousPain?: PainLog;
  onChange: (updated: PainLog) => void;
  showPelvicMap?: boolean;
  showAssociatedPelvic?: boolean;
  showPostBleedSymptoms?: boolean;
  showSystemicFlares?: boolean;
}

const IMPACT_OPTIONS: {
  value: FunctionalImpactLevel;
  label: string;
  shortLabel: string;
  desc: string;
}[] = [
  { value: 0, label: '0 · No impact', shortLabel: 'No impact', desc: 'Normal routine' },
  { value: 1, label: '1 · Mild', shortLabel: 'Mild', desc: 'Discomfort only' },
  { value: 2, label: '2 · OTC / Relief', shortLabel: 'Relief needed', desc: 'Needed relief or pauses' },
  {
    value: 3,
    label: '3 · Missed Day',
    shortLabel: 'Missed Day',
    desc: 'Disrupted work, school, or sleep',
  },
];

// Plain-language daily-reality anchors (0–10)
function getPainScaleAnchor(score: number): { tier: string; description: string } {
  if (score <= 0) {
    return { tier: '0 · Baseline calm', description: 'No active pain or baseline calm' };
  }
  if (score <= 3) {
    return {
      tier: `${score} · Mild`,
      description: 'Easily ignored when focused or distracted',
    };
  }
  if (score <= 6) {
    return {
      tier: `${score} · Moderate`,
      description: 'Distracting; requires pauses, posture shifts, or relief',
    };
  }
  if (score <= 9) {
    return {
      tier: `${score} · Severe`,
      description: 'Hard to concentrate or keep routines; disrupts sleep or movement',
    };
  }
  return {
    tier: '10 · Peak / Crisis',
    description: 'Overwhelming pain; difficult to perform basic activities',
  };
}

const ASSOCIATED_PELVIC_TOGGLES: {
  key: 'painfulBowelMovement' | 'painfulUrination' | 'dyspareunia';
  label: string;
  detail: string;
}[] = [
  {
    key: 'painfulBowelMovement',
    label: 'Painful bowel movement',
    detail: 'Dyschezia or cyclical lower GI discomfort',
  },
  {
    key: 'painfulUrination',
    label: 'Painful urination',
    detail: 'Dysuria or bladder pressure during cycle',
  },
  {
    key: 'dyspareunia',
    label: 'Pain during/after intercourse',
    detail: 'Deep or superficial pelvic pain (dyspareunia)',
  },
];

const POST_BLEED_TOGGLES: {
  key: 'postBleedExhaustion' | 'dizzinessLightheadedness' | 'estrogenSurgeHeadache';
  label: string;
  detail: string;
}[] = [
  {
    key: 'postBleedExhaustion',
    label: 'Post-Bleed Exhaustion / Weakness',
    detail: 'Sudden fatigue, weakness, or heavy limbs right after bleeding ends',
  },
  {
    key: 'dizzinessLightheadedness',
    label: 'Dizziness / Lightheadedness',
    detail: 'Orthostatic dizziness, lightheadedness, or post-bleed wooziness',
  },
  {
    key: 'estrogenSurgeHeadache',
    label: 'Estrogen-Surge Headache / Migraine',
    detail: 'Headache or migraine flaring in the days following menstruation',
  },
];

export const PainPelvicTab: React.FC<PainPelvicTabProps> = ({
  pain,
  previousPain,
  onChange,
  showPelvicMap = true,
  showAssociatedPelvic = true,
  showPostBleedSymptoms = true,
  showSystemicFlares = true,
}) => {
  const [labelPrefs, setLabelPrefs] = useState<PelvicLabelPreferences>(() =>
    loadPelvicLabelPrefs()
  );
  const [labelPopoverOpen, setLabelPopoverOpen] = useState<boolean>(false);

  const pelvicPainPins: PelvicPainPin[] =
    pain.pelvicPainPins !== undefined
      ? pain.pelvicPainPins
      : pain.zones.length > 0
        ? synthesizeLegacyPelvicPins(pain.zones, labelPrefs)
        : [];

  const [severityExpanded, setSeverityExpanded] = useState<boolean>(true);
  const [pelvicMapExpanded, setPelvicMapExpanded] = useState<boolean>(
    pelvicPainPins.length > 0 || pain.severity > 0
  );
  const [associatedExpanded, setAssociatedExpanded] = useState<boolean>(
    pain.painfulBowelMovement || pain.painfulUrination || pain.dyspareunia
  );
  const [postBleedExpanded, setPostBleedExpanded] = useState<boolean>(
    Boolean(
      pain.postBleedExhaustion ||
        pain.dizzinessLightheadedness ||
        pain.estrogenSurgeHeadache
    )
  );

  useEffect(() => {
    if (!labelPopoverOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLabelPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [labelPopoverOpen]);

  const systemicFlares = pain.systemicFlares ?? [];
  const systemicSeverity = pain.systemicSeverity ?? 0;
  const systemicFunctionalImpact: FunctionalImpactLevel =
    pain.systemicFunctionalImpact ?? 0;
  const systemicPainZones = (pain.systemicPainZones ?? []).filter((z) =>
    VALID_SYSTEMIC_ZONES.has(z)
  );
  const painQualities = pain.painQualities ?? [];
  const systemicPainPins: SystemicPainPin[] =
    pain.systemicPainPins !== undefined
      ? pain.systemicPainPins
      : systemicPainZones.length > 0
        ? synthesizeLegacyPins(systemicPainZones, painQualities)
        : [];

  const isSystemicFlareDay = Boolean(
    pain.systemicFlareActive ||
      systemicSeverity >= 5 ||
      systemicFlares.length > 0 ||
      systemicPainZones.length > 0 ||
      systemicPainPins.length > 0
  );

  const [systemicExpanded, setSystemicExpanded] = useState<boolean>(true);
  const [flareDetailsExpanded, setFlareDetailsExpanded] =
    useState<boolean>(isSystemicFlareDay);

  const currentImpactOption =
    IMPACT_OPTIONS.find((o) => o.value === pain.functionalImpact) ?? IMPACT_OPTIONS[0];
  const currentSystemicImpactOption =
    IMPACT_OPTIONS.find((o) => o.value === systemicFunctionalImpact) ?? IMPACT_OPTIONS[0];

  const pelvicAnchor = getPainScaleAnchor(pain.severity);
  const systemicAnchor = getPainScaleAnchor(systemicSeverity);

  const activeAssociatedCount = [
    pain.painfulBowelMovement,
    pain.painfulUrination,
    pain.dyspareunia,
  ].filter(Boolean).length;

  const activePostBleedCount = [
    pain.postBleedExhaustion,
    pain.dizzinessLightheadedness,
    pain.estrogenSurgeHeadache,
  ].filter(Boolean).length;

  const handlePelvicSeverityChange = (nextSeverity: number) => {
    if (pain.severity === 0 && nextSeverity >= 1) {
      setPelvicMapExpanded(true);
    }
    onChange({ ...pain, severity: nextSeverity });
  };

  const handleToggleAssociatedSymptom = (
    key: 'painfulBowelMovement' | 'painfulUrination' | 'dyspareunia'
  ) => {
    const nextActive = !pain[key];
    if (nextActive) {
      setPelvicMapExpanded(true);
    }
    onChange({ ...pain, [key]: nextActive });
  };

  const handleChangePelvicPins = (nextPins: PelvicPainPin[]) => {
    const nextZones = Array.from(new Set(nextPins.map((pin) => pin.pelvicZone)));
    onChange({
      ...pain,
      pelvicPainPins: nextPins,
      zones: nextZones,
    });
  };

  const handleToggleLabelPref = (key: keyof PelvicLabelPreferences) => {
    const nextPrefs: PelvicLabelPreferences = {
      ...labelPrefs,
      [key]: !labelPrefs[key],
    };
    setLabelPrefs(nextPrefs);
    savePelvicLabelPrefs(nextPrefs);

    if (pelvicPainPins.length > 0) {
      const relabeledPins = pelvicPainPins.map((pin) => ({
        ...pin,
        regionLabel: getPelvicRegionLabel(pin.regionCode, nextPrefs, pin.regionLabel),
      }));
      onChange({
        ...pain,
        pelvicPainPins: relabeledPins,
        zones: Array.from(new Set(relabeledPins.map((pin) => pin.pelvicZone))),
      });
    }
  };

  const handleSystemicSeverityChange = (nextSeverity: number) => {
    const autoFlare = nextSeverity >= 5 ? true : pain.systemicFlareActive;
    if (nextSeverity >= 5) {
      setFlareDetailsExpanded(true);
    }
    onChange({
      ...pain,
      systemicSeverity: nextSeverity,
      systemicFlareActive: autoFlare,
    });
  };

  const handleToggleFlareToday = () => {
    const nextFlare = !isSystemicFlareDay;
    setFlareDetailsExpanded(nextFlare);
    onChange({
      ...pain,
      systemicFlareActive: nextFlare,
    });
  };

  const toggleSystemicFlareType = (flare: SystemicFlareType) => {
    const exists = systemicFlares.includes(flare);
    const nextFlares = exists
      ? systemicFlares.filter((f) => f !== flare)
      : [...systemicFlares, flare];
    onChange({
      ...pain,
      systemicFlares: nextFlares,
      systemicFlareActive: nextFlares.length > 0 ? true : pain.systemicFlareActive,
    });
  };

  const handleChangeSystemicPins = (nextPins: SystemicPainPin[]) => {
    const nextZones = Array.from(new Set(nextPins.map((pin) => pin.wpiZone)));
    const nextQualities = Array.from(new Set(nextPins.flatMap((pin) => pin.qualities)));
    onChange({
      ...pain,
      systemicPainPins: nextPins,
      systemicPainZones: nextZones,
      painQualities: nextQualities,
      systemicFlareActive: nextPins.length > 0 ? true : pain.systemicFlareActive,
    });
  };

  const handleCopyYesterdaySystemic = () => {
    if (!previousPain) return;
    const prevZones = (previousPain.systemicPainZones ?? []).filter((z) =>
      VALID_SYSTEMIC_ZONES.has(z)
    );
    const prevQualities = previousPain.painQualities ?? [];
    const prevPins = (
      previousPain.systemicPainPins !== undefined
        ? previousPain.systemicPainPins
        : prevZones.length > 0
          ? synthesizeLegacyPins(prevZones, prevQualities)
          : []
    ).map((pin, idx) => ({
      ...pin,
      id: `pin-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      qualities: [...pin.qualities],
    }));
    const prevFlares = previousPain.systemicFlares ?? [];
    const prevSeverity = previousPain.systemicSeverity ?? 0;
    const prevFlareActive = Boolean(
      previousPain.systemicFlareActive ||
        prevSeverity >= 5 ||
        prevFlares.length > 0 ||
        prevZones.length > 0 ||
        prevPins.length > 0
    );
    setFlareDetailsExpanded(prevFlareActive);
    onChange({
      ...pain,
      systemicSeverity: prevSeverity,
      systemicFunctionalImpact: previousPain.systemicFunctionalImpact ?? 0,
      systemicFlareActive: prevFlareActive,
      systemicFlares: [...prevFlares],
      systemicPainPins: prevPins,
      systemicPainZones: [...prevZones],
      painQualities: [...prevQualities],
    });
  };

  const hasYesterdaySystemicData = Boolean(
    previousPain &&
      ((previousPain.systemicSeverity ?? 0) > 0 ||
        (previousPain.systemicFunctionalImpact ?? 0) > 0 ||
        (previousPain.systemicFlares?.length ?? 0) > 0 ||
        (previousPain.systemicPainZones?.length ?? 0) > 0 ||
        (previousPain.systemicPainPins?.length ?? 0) > 0 ||
        (previousPain.painQualities?.length ?? 0) > 0)
  );

  return (
    <div className="flex flex-col gap-4">
      {/* 1 & 2. Pelvic Pain Severity (0–10) & Pelvic Map (Gated together by showPelvicMap) */}
      {showPelvicMap && (
        <>
          <section className="card-surface rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setSeverityExpanded((prev) => !prev)}
              aria-expanded={severityExpanded}
              className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Pelvic Pain Severity (0–10)
                  </h3>
                  {!severityExpanded && (
                    <span
                      className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                      style={{
                        backgroundColor: 'var(--accent-soft-bg)',
                        color: 'var(--accent-text)',
                        border: '1px solid var(--accent-border)',
                      }}
                    >
                      {pain.severity}/10 · {currentImpactOption.shortLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {pelvicAnchor.description}
                </p>
              </div>
              {severityExpanded ? (
                <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
              )}
            </button>

            {severityExpanded && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {pelvicAnchor.tier}
                  </span>
                  <span
                    className="min-w-[56px] text-center px-3 py-1 rounded-xl text-sm font-bold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1.5px solid var(--accent-border)',
                    }}
                  >
                    {pain.severity} / 10
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={pain.severity}
                  onChange={(e) => handlePelvicSeverityChange(Number(e.target.value))}
                  aria-label="Pelvic pain severity from 0 to 10"
                  className="clinical-slider"
                />

                <div className="flex justify-between text-[11px] text-[var(--text-muted)] tabular-nums px-1 mb-4">
                  <span>0</span>
                  <span>2</span>
                  <span>4</span>
                  <span>6</span>
                  <span>8</span>
                  <span>10</span>
                </div>

                <h4 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  Functional Impact
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {IMPACT_OPTIONS.map((opt) => {
                    const active = pain.functionalImpact === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChange({ ...pain, functionalImpact: opt.value })}
                        aria-pressed={active}
                        className="min-h-[52px] p-2.5 rounded-xl text-left border transition-colors"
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
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p
                          className="text-[11px] mt-0.5"
                          style={{ opacity: active ? 0.88 : 0.7 }}
                        >
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section className="card-surface rounded-2xl relative">
            <div className="px-4 py-3.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPelvicMapExpanded((prev) => !prev)}
                aria-expanded={pelvicMapExpanded}
                className="flex-1 min-w-0 min-h-[44px] text-left"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Pelvic &amp; Lower Abdomen Pain Map
                  </h3>
                  {pelvicPainPins.length > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                      style={{
                        backgroundColor: 'var(--accent-soft-bg)',
                        color: 'var(--accent-text)',
                        border: '1px solid var(--accent-border)',
                      }}
                    >
                      {pelvicPainPins.length} marker{pelvicPainPins.length === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {pelvicMapExpanded
                    ? 'Tap spots on the Front or Back pelvic diagram'
                    : 'Map hidden · Tap to show'}
                </p>
              </button>

              <div className="flex items-center gap-1 shrink-0 relative">
                <button
                  type="button"
                  onClick={() => setLabelPopoverOpen((prev) => !prev)}
                  aria-expanded={labelPopoverOpen}
                  aria-label="Customize labels"
                  className="min-h-[36px] px-2.5 py-1 rounded-full text-[11px] font-medium border inline-flex items-center gap-1 transition-colors"
                  style={
                    labelPopoverOpen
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
                  <Settings2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Customize labels</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPelvicMapExpanded((prev) => !prev)}
                  aria-label={pelvicMapExpanded ? 'Collapse pelvic pain map' : 'Expand pelvic pain map'}
                  className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-full"
                >
                  {pelvicMapExpanded ? (
                    <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>

                {/* Customize Pelvic Anatomy Labels Popover */}
                {labelPopoverOpen && (
                  <div
                    role="dialog"
                    aria-label="Customize pelvic anatomy labels"
                    className="absolute right-0 top-[calc(100%+6px)] z-40 w-[290px] max-w-[calc(100vw-2.5rem)] rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-card)] shadow-xl p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-hairline)]">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Customize Pelvic Labels
                      </span>
                      <button
                        type="button"
                        onClick={() => setLabelPopoverOpen(false)}
                        aria-label="Close customize labels popover"
                        className="min-h-[28px] min-w-[28px] rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--accent-text)]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {(
                        [
                          {
                            key: 'showUterusOvaryRefs',
                            label: 'Include Uterus & Ovary references',
                          },
                          {
                            key: 'showVaginalVulvaTerms',
                            label: 'Show Vaginal / Vulva terminology',
                          },
                          {
                            key: 'showInternalQuickButtons',
                            label: 'Show Internal / Pelvic Floor quick buttons',
                          },
                        ] as const
                      ).map((opt) => {
                        const checked = labelPrefs[opt.key];
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            role="switch"
                            aria-checked={checked}
                            onClick={() => handleToggleLabelPref(opt.key)}
                            className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-left"
                          >
                            <span className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                              {opt.label}
                            </span>
                            <span
                              className="w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
                              style={{
                                backgroundColor: checked
                                  ? 'var(--accent-primary)'
                                  : 'var(--bg-subtle)',
                                border: checked
                                  ? '1px solid var(--accent-primary)'
                                  : '1px solid var(--border-hairline)',
                              }}
                            >
                              <span
                                className={`w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                                  checked ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {pelvicMapExpanded && (
              <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
                <PelvicBodyMapSvg
                  pins={pelvicPainPins}
                  labelPrefs={labelPrefs}
                  onChangePins={handleChangePelvicPins}
                />
              </div>
            )}
          </section>
        </>
      )}

      {/* 3. Associated Pelvic Symptoms */}
      {showAssociatedPelvic && (
        <section className="card-surface rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setAssociatedExpanded((prev) => !prev)}
            aria-expanded={associatedExpanded}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Associated Pelvic Symptoms
                </h3>
                {activeAssociatedCount > 0 && (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {activeAssociatedCount} active
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Cyclical bowel, bladder, or intercourse pain
              </p>
            </div>
            {associatedExpanded ? (
              <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            )}
          </button>

          {associatedExpanded && (
            <div className="px-4 pb-2 pt-1 border-t border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
              {ASSOCIATED_PELVIC_TOGGLES.map((item) => {
                const active = pain[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => handleToggleAssociatedSymptom(item.key)}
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
                        backgroundColor: active
                          ? 'var(--accent-primary)'
                          : 'var(--accent-soft-bg)',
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
      )}

      {/* 4. Post-Bleed Physical Symptoms */}
      {showPostBleedSymptoms && (
        <section className="card-surface rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setPostBleedExpanded((prev) => !prev)}
            aria-expanded={postBleedExpanded}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Post-Bleed Physical Check-In
                </h3>
                {activePostBleedCount > 0 && (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {activePostBleedCount} active
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Exhaustion, dizziness, or estrogen-surge headaches after flow stops
              </p>
            </div>
            {postBleedExpanded ? (
              <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            )}
          </button>

          {postBleedExpanded && (
            <div className="px-4 pb-2 pt-1 border-t border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
              {POST_BLEED_TOGGLES.map((item) => {
                const active = Boolean(pain[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => onChange({ ...pain, [item.key]: !active })}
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
                        backgroundColor: active
                          ? 'var(--accent-primary)'
                          : 'var(--accent-soft-bg)',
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
      )}

      {/* 5. General / Systemic Chronic Pain (Baseline + Flare Expansion) */}
      {showSystemicFlares && (
        <section className="card-surface rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setSystemicExpanded((prev) => !prev)}
            aria-expanded={systemicExpanded}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  General / Systemic Pain
                </h3>
                {!systemicExpanded && (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {systemicSeverity}/10 · {currentSystemicImpactOption.shortLabel}
                    {isSystemicFlareDay ? ' · Flare' : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {systemicAnchor.description}
              </p>
            </div>
            {systemicExpanded ? (
              <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
            )}
          </button>

          {systemicExpanded && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
              {/* Quick Actions Bar: "Flare / Spike Today?" + "Same as yesterday" */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleToggleFlareToday}
                  aria-pressed={isSystemicFlareDay}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors"
                  style={
                    isSystemicFlareDay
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
                  <Flame className="w-3.5 h-3.5" />
                  <span>{isSystemicFlareDay ? 'Flare / Spike Active' : 'Flare / Spike Today?'}</span>
                </button>

                {hasYesterdaySystemicData && (
                  <button
                    type="button"
                    onClick={handleCopyYesterdaySystemic}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <CopyCheck className="w-3.5 h-3.5" />
                    <span>Same as yesterday</span>
                  </button>
                )}
              </div>

              {/* Systemic Pain Intensity (0–10) with Plain-Language Anchor */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {systemicAnchor.tier}
                  </span>
                  <span
                    className="min-w-[56px] text-center px-3 py-1 rounded-xl text-sm font-bold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1.5px solid var(--accent-border)',
                    }}
                  >
                    {systemicSeverity} / 10
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={systemicSeverity}
                  onChange={(e) => handleSystemicSeverityChange(Number(e.target.value))}
                  aria-label="General or systemic pain severity from 0 to 10"
                  className="clinical-slider"
                />

                <div className="flex justify-between text-[11px] text-[var(--text-muted)] tabular-nums px-1">
                  <span>0</span>
                  <span>2</span>
                  <span>4</span>
                  <span>6</span>
                  <span>8</span>
                  <span>10</span>
                </div>
              </div>

              {/* Daily Activity & Functional Impact */}
              <div>
                <h4 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  Daily Activity &amp; Functional Impact
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {IMPACT_OPTIONS.map((opt) => {
                    const active = systemicFunctionalImpact === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onChange({ ...pain, systemicFunctionalImpact: opt.value })
                        }
                        aria-pressed={active}
                        className="min-h-[52px] p-2.5 rounded-xl text-left border transition-colors"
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
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p
                          className="text-[11px] mt-0.5"
                          style={{ opacity: active ? 0.88 : 0.7 }}
                        >
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Collapsible Flare Details: Symptom Types, Body Map & Pain Quality Descriptors */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)]">
                <button
                  type="button"
                  onClick={() => setFlareDetailsExpanded((prev) => !prev)}
                  aria-expanded={flareDetailsExpanded}
                  className="w-full min-h-[46px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Flare Details, Body Zones &amp; Pain Qualities
                    </span>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {flareDetailsExpanded
                        ? 'Select flare categories and tap the body diagram to pin pain locations'
                        : `${systemicFlares.length} flare type${
                            systemicFlares.length === 1 ? '' : 's'
                          } · ${systemicPainPins.length} pin${
                            systemicPainPins.length === 1 ? '' : 's'
                          } · ${painQualities.length} descriptor${
                            painQualities.length === 1 ? '' : 's'
                          }`}
                    </p>
                  </div>
                  {flareDetailsExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>

                {flareDetailsExpanded && (
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-hairline)] space-y-4">
                    {/* Systemic Flare Categories */}
                    <div>
                      <h4 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
                        Flare Categories
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {(Object.keys(SYSTEMIC_FLARE_LABELS) as SystemicFlareType[]).map(
                          (flareKey) => {
                            const active = systemicFlares.includes(flareKey);
                            return (
                              <button
                                key={flareKey}
                                type="button"
                                onClick={() => toggleSystemicFlareType(flareKey)}
                                aria-pressed={active}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors"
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
                                {SYSTEMIC_FLARE_LABELS[flareKey]}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>

                    {/* Clinical Anatomical Pain Diagram, Tap-to-Pin & Pain Quality Intake */}
                    <div>
                      <h4 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
                        Body Pain Diagram &amp; Sensory Qualities
                      </h4>
                      <FullBodyPainMapSvg
                        pins={systemicPainPins}
                        onChangePins={handleChangeSystemicPins}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};