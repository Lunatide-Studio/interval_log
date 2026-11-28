import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  FunctionalImpactLevel,
  PainLog,
  PainQualityType,
  PelvicPainZone,
  SystemicFlareType,
  SystemicPainZone,
} from '../../types/health';
import {
  PAIN_QUALITY_LABELS,
  SYSTEMIC_BODY_ZONE_LABELS,
  SYSTEMIC_FLARE_LABELS,
} from '../../services/clinicalAnalytics';
import { PelvicBodyMapSvg } from '../PelvicBodyMapSvg';
import { FullBodyPainMapSvg } from '../FullBodyPainMapSvg';

const VALID_SYSTEMIC_ZONES = new Set<string>(Object.keys(SYSTEMIC_BODY_ZONE_LABELS));

interface PainPelvicTabProps {
  pain: PainLog;
  onChange: (updated: PainLog) => void;
}

const IMPACT_OPTIONS: {
  value: FunctionalImpactLevel;
  label: string;
  shortLabel: string;
  desc: string;
}[] = [
  { value: 0, label: '0 · No impact', shortLabel: 'No impact', desc: 'Normal routine' },
  { value: 1, label: '1 · Mild', shortLabel: 'Mild', desc: 'Discomfort only' },
  { value: 2, label: '2 · OTC Meds', shortLabel: 'OTC Meds', desc: 'Needed medication' },
  {
    value: 3,
    label: '3 · Missed Day',
    shortLabel: 'Missed Day',
    desc: 'Missed work/school/sleep',
  },
];

const SYSTEMIC_FLARE_OPTIONS: { id: SystemicFlareType; label: string }[] = [
  { id: 'migraine', label: SYSTEMIC_FLARE_LABELS.migraine },
  { id: 'fibromyalgia', label: SYSTEMIC_FLARE_LABELS.fibromyalgia },
  { id: 'joint_arthritis', label: SYSTEMIC_FLARE_LABELS.joint_arthritis },
  { id: 'upper_back_neck', label: SYSTEMIC_FLARE_LABELS.upper_back_neck },
  { id: 'sciatica_nerve', label: SYSTEMIC_FLARE_LABELS.sciatica_nerve },
  { id: 'severe_fatigue', label: SYSTEMIC_FLARE_LABELS.severe_fatigue },
];

const PAIN_QUALITY_OPTIONS: { id: PainQualityType; label: string }[] = [
  { id: 'dull_aching', label: PAIN_QUALITY_LABELS.dull_aching },
  { id: 'sharp_stabbing', label: PAIN_QUALITY_LABELS.sharp_stabbing },
  { id: 'throbbing_pounding', label: PAIN_QUALITY_LABELS.throbbing_pounding },
  { id: 'burning', label: PAIN_QUALITY_LABELS.burning },
  { id: 'shooting_electric', label: PAIN_QUALITY_LABELS.shooting_electric },
  { id: 'tingling_numbness', label: PAIN_QUALITY_LABELS.tingling_numbness },
  { id: 'tight_spasming', label: PAIN_QUALITY_LABELS.tight_spasming },
];

const SYSTEMIC_SEVERITY_ANCHORS: {
  tier: string;
  label: string;
  min: number;
  max: number;
}[] = [
  { tier: '0', label: 'No Pain', min: 0, max: 0 },
  { tier: '1–3', label: "Mild (Noticeable, doesn't stop activities)", min: 1, max: 3 },
  { tier: '4–6', label: 'Moderate (Interferes with focus/tasks)', min: 4, max: 6 },
  { tier: '7–9', label: 'Severe (Dominates senses, limits movement)', min: 7, max: 9 },
  { tier: '10', label: 'Worst Possible (Bedbound / Emergency)', min: 10, max: 10 },
];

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

export const PainPelvicTab: React.FC<PainPelvicTabProps> = ({ pain, onChange }) => {
  const systemicFlares = pain.systemicFlares ?? [];
  const systemicSeverity = pain.systemicSeverity ?? 0;
  const systemicPainZones = (pain.systemicPainZones ?? []).filter((z) =>
    VALID_SYSTEMIC_ZONES.has(z)
  );
  const painQualities = pain.painQualities ?? [];

  const activeAssociatedCount =
    (pain.painfulBowelMovement ? 1 : 0) +
    (pain.painfulUrination ? 1 : 0) +
    (pain.dyspareunia ? 1 : 0);

  const activePostBleedCount =
    (pain.postBleedExhaustion ? 1 : 0) +
    (pain.dizzinessLightheadedness ? 1 : 0) +
    (pain.estrogenSurgeHeadache ? 1 : 0);

  // Uniform accordion expansion state initialized from current day's clinical data
  const [severityExpanded, setSeverityExpanded] = useState<boolean>(true);
  const [pelvicMapExpanded, setPelvicMapExpanded] = useState<boolean>(
    pain.severity > 0 || pain.zones.length > 0 || activeAssociatedCount > 0
  );
  const [associatedExpanded, setAssociatedExpanded] = useState<boolean>(
    activeAssociatedCount > 0
  );
  const [postBleedExpanded, setPostBleedExpanded] = useState<boolean>(
    activePostBleedCount > 0
  );
  const [systemicExpanded, setSystemicExpanded] = useState<boolean>(
    systemicFlares.length > 0 ||
      systemicSeverity > 0 ||
      systemicPainZones.length > 0 ||
      painQualities.length > 0
  );
  const [bodyMapExpanded, setBodyMapExpanded] = useState<boolean>(
    systemicSeverity > 0 || systemicFlares.length > 0 || systemicPainZones.length > 0
  );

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

  const toggleZone = (zone: PelvicPainZone) => {
    const exists = pain.zones.includes(zone);
    const nextZones = exists
      ? pain.zones.filter((z) => z !== zone)
      : [...pain.zones, zone];
    onChange({ ...pain, zones: nextZones });
  };

  const toggleSystemicFlare = (flare: SystemicFlareType) => {
    const exists = systemicFlares.includes(flare);
    const nextFlares = exists
      ? systemicFlares.filter((f) => f !== flare)
      : [...systemicFlares, flare];
    if (!exists) {
      setBodyMapExpanded(true);
    }
    onChange({
      ...pain,
      systemicFlares: nextFlares,
    });
  };

  const handleSystemicSeverityChange = (nextSeverity: number) => {
    if (systemicSeverity === 0 && nextSeverity >= 1) {
      setBodyMapExpanded(true);
    }
    onChange({ ...pain, systemicSeverity: nextSeverity });
  };

  const toggleSystemicBodyZone = (zone: SystemicPainZone) => {
    const exists = systemicPainZones.includes(zone);
    const nextZones = exists
      ? systemicPainZones.filter((z) => z !== zone)
      : [...systemicPainZones, zone];
    onChange({
      ...pain,
      systemicPainZones: nextZones,
    });
  };

  const togglePainQuality = (quality: PainQualityType) => {
    const exists = painQualities.includes(quality);
    const nextQualities = exists
      ? painQualities.filter((q) => q !== quality)
      : [...painQualities, quality];
    onChange({
      ...pain,
      painQualities: nextQualities,
    });
  };

  const currentImpactOption =
    IMPACT_OPTIONS.find((opt) => opt.value === pain.functionalImpact) ?? IMPACT_OPTIONS[0];

  const hasSystemicBadge =
    systemicFlares.length > 0 ||
    systemicSeverity > 0 ||
    systemicPainZones.length > 0 ||
    painQualities.length > 0;

  const badgeParts: string[] = [];
  if (systemicFlares.length > 0) {
    badgeParts.push(`${systemicFlares.length} flare${systemicFlares.length === 1 ? '' : 's'}`);
  }
  if (systemicPainZones.length > 0) {
    badgeParts.push(
      `${systemicPainZones.length} body zone${systemicPainZones.length === 1 ? '' : 's'}`
    );
  }
  if (painQualities.length > 0) {
    badgeParts.push(`${painQualities.length} quality`);
  }
  if (systemicSeverity > 0) {
    badgeParts.push(`${systemicSeverity}/10`);
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Pelvic Pain Severity (0-10) */}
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
              0 = No pain, 10 = Worst imaginable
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
                Current intensity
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

      {/* 2. Pelvic & Lower Abdomen Pain Map (Smart Auto-Expanding) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setPelvicMapExpanded((prev) => !prev)}
          aria-expanded={pelvicMapExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Pelvic &amp; Lower Abdomen Pain Map
              </h3>
              {pain.zones.length > 0 && (
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {pain.zones.length} zone{pain.zones.length === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {pelvicMapExpanded
                ? 'Tap affected regions on the Front or Back diagram'
                : 'Map hidden · Tap to show'}
            </p>
          </div>
          {pelvicMapExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {pelvicMapExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
            <PelvicBodyMapSvg selectedZones={pain.zones} onToggleZone={toggleZone} />
          </div>
        )}
      </section>

      {/* 3. Associated Pelvic Symptoms */}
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
        )}
      </section>

      {/* 4. Post-Bleed Physical Symptoms */}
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
                Post-Bleed Physical Symptoms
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
              Log symptoms on any cycle day, especially 1–6 days right after bleeding ends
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
        )}
      </section>

      {/* 5. General / Systemic Pain Flares (with Smart Auto-Expanding Full-Body Map) */}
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
                General / Systemic Pain Flares
              </h3>
              {hasSystemicBadge && (
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {badgeParts.join(' · ')}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Tracked separately from pelvic pain so endometriosis metrics stay clinically accurate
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
            {/* Systemic Flare Category Pills */}
            <div className="flex flex-wrap gap-2">
              {SYSTEMIC_FLARE_OPTIONS.map((opt) => {
                const active = systemicFlares.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleSystemicFlare(opt.id)}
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

            {/* Collapsible Full-Body Pain Map Toggle (Smart Auto-Expanding) */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setBodyMapExpanded((prev) => !prev)}
                  aria-expanded={bodyMapExpanded}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-2"
                  style={
                    bodyMapExpanded || systemicPainZones.length > 0
                      ? {
                          backgroundColor: 'var(--accent-soft-bg)',
                          borderColor: 'var(--accent-border)',
                          color: 'var(--accent-text)',
                        }
                      : {
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--accent-border)',
                          color: 'var(--text-primary)',
                        }
                  }
                >
                  <span>
                    {bodyMapExpanded
                      ? '− Hide Body Map'
                      : '+ Pinpoint Body Locations (Optional)'}
                  </span>
                  {systemicPainZones.length > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums text-white"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    >
                      {systemicPainZones.length}
                    </span>
                  )}
                </button>
              </div>

              {bodyMapExpanded && (
                <FullBodyPainMapSvg
                  selectedZones={systemicPainZones}
                  onToggleZone={toggleSystemicBodyZone}
                />
              )}
            </div>

            {/* Standardized Systemic Pain Severity Slider + Clinical Anchors */}
            <div className="pt-3 border-t border-[var(--border-hairline)]">
              <div className="flex items-center justify-between mb-1.5">
                <div>
                  <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                    Systemic Pain Severity (0–10)
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Overall intensity of today&apos;s non-pelvic or systemic flare
                  </p>
                </div>
                <span
                  className="min-w-[52px] text-center px-3 py-1 rounded-xl text-sm font-bold tabular-nums"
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
                aria-label="Systemic pain severity from 0 to 10"
                className="clinical-slider"
              />

              <div className="flex justify-between text-[11px] text-[var(--text-muted)] tabular-nums px-1 mb-2.5">
                <span>0</span>
                <span>2</span>
                <span>4</span>
                <span>6</span>
                <span>8</span>
                <span>10</span>
              </div>

              {/* Plain-English Clinical Anchors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {SYSTEMIC_SEVERITY_ANCHORS.map((anchor, idx) => {
                  const active =
                    systemicSeverity >= anchor.min && systemicSeverity <= anchor.max;
                  return (
                    <div
                      key={anchor.tier}
                      className={`rounded-lg px-2.5 py-1.5 border text-[11px] leading-snug transition-colors ${
                        idx === SYSTEMIC_SEVERITY_ANCHORS.length - 1 ? 'sm:col-span-2' : ''
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-soft-bg)',
                              borderColor: 'var(--accent-border)',
                              color: 'var(--accent-text)',
                            }
                          : {
                              backgroundColor: 'var(--bg-app)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-muted)',
                            }
                      }
                    >
                      <span className="font-bold tabular-nums">{anchor.tier}:</span>{' '}
                      <span>{anchor.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* SF-MPQ Aligned Pain Quality Descriptors */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
              <div>
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                  Type of Pain (Quality)
                </h4>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Short-Form McGill Pain Questionnaire (SF-MPQ) descriptors — select all that apply
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {PAIN_QUALITY_OPTIONS.map((opt) => {
                  const active = painQualities.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => togglePainQuality(opt.id)}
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
          </div>
        )}
      </section>
    </div>
  );
};
