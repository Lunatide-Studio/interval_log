import React, { useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  GitBranch,
  Heart,
  KeyRound,
  Lock,
  Moon,
  Share,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  FREE_THEME_SWATCHES,
  SUPPORTER_THEME_SWATCHES,
  getSwatchById,
  isFreeThemeIntensity,
  isFreeThemeSwatch,
} from '../data/themes';
import {
  TRACKING_PRESETS,
  canDisableDailyModule,
  countEnabledFeatureToggles,
  getPresetVisibility,
  inferActivePreset,
  updateBleedingModuleEnabled,
  updateBleedingSubSection,
  updateJournalModuleEnabled,
  updateJournalSubSection,
  updateMedsModuleEnabled,
  updateMedsSubSection,
  updateMoodModuleEnabled,
  updateMoodSubSection,
  updatePainModuleEnabled,
  updatePainSubSection,
} from '../data/featureVisibility';
import {
  FeatureVisibility,
  ThemeIntensity,
  ThemePreference,
  TrackingPresetId,
} from '../types/health';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { screenSecurityService } from '../services/screenSecurityService';

const INTENSITY_OPTIONS: { id: ThemeIntensity; label: string; desc: string }[] = [
  { id: 'subtle', label: 'Subtle', desc: 'Minimal tint' },
  { id: 'balanced', label: 'Balanced (Default)', desc: 'Soft atmospheric wash' },
  { id: 'vibrant', label: 'Vibrant', desc: 'Richer tinted surfaces' },
];

const INTENSITY_SHORT_LABELS: Record<ThemeIntensity, string> = {
  subtle: 'Subtle',
  balanced: 'Balanced',
  vibrant: 'Vibrant',
};

interface SettingsViewProps {
  themePref: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  aliasIdentifier: string;
  onChangeAlias: (alias: string) => void;
  onChangePin: (currentPin: string, newPin: string) => Promise<boolean>;
  onQuickLock: () => void;
  featureVisibility: FeatureVisibility;
  onChangeFeatureVisibility: (
    next: FeatureVisibility,
    presetId?: TrackingPresetId
  ) => void;
  activePreset?: TrackingPresetId;
  isSupporterUnlocked?: boolean;
  onUnlockSupporter?: (passkey: string) => Promise<boolean>;
  onOpenWalkthrough?: () => void;
  androidFlagSecure?: boolean;
  onChangeAndroidFlagSecure?: (enabled: boolean) => Promise<void> | void;
}

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  indented?: boolean;
  onToggle: () => void;
}

const FeatureToggleRow: React.FC<ToggleRowProps> = ({
  label,
  description,
  checked,
  disabled = false,
  indented = false,
  onToggle,
}) => {
  const effectiveChecked = checked && !disabled;
  return (
    <div
      className={`flex items-center justify-between gap-3 py-2 ${
        indented ? 'pl-3.5 border-l-2 border-[var(--accent-border)]' : ''
      } ${disabled ? 'opacity-55' : ''}`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[var(--text-primary)]">{label}</p>
        {description && (
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={effectiveChecked}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
        className="relative inline-flex items-center shrink-0 min-h-[44px] px-1 cursor-pointer disabled:cursor-not-allowed"
      >
        <span
          className="w-11 h-6 rounded-full transition-colors flex items-center px-0.5 border"
          style={
            effectiveChecked
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  borderColor: 'var(--accent-primary)',
                }
              : {
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }
          }
        >
          <span
            className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
              effectiveChecked ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </span>
      </button>
    </div>
  );
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  themePref,
  onChangeTheme,
  aliasIdentifier,
  onChangeAlias,
  onChangePin,
  onQuickLock,
  featureVisibility,
  onChangeFeatureVisibility,
  isSupporterUnlocked = false,
  onUnlockSupporter,
  onOpenWalkthrough,
  androidFlagSecure = false,
  onChangeAndroidFlagSecure,
}) => {
  const [flagSecureMsg, setFlagSecureMsg] = useState<string | null>(null);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [supporterPasskey, setSupporterPasskey] = useState('');
  const [showPasskeyText, setShowPasskeyText] = useState(false);
  const [isVerifyingPasskey, setIsVerifyingPasskey] = useState(false);
  const [passkeyHighlighted, setPasskeyHighlighted] = useState(false);
  const [supporterMsg, setSupporterMsg] = useState<{
    type: 'ok' | 'err' | 'hint';
    text: string;
  } | null>(null);
  const passkeyInputRef = useRef<HTMLInputElement | null>(null);

  // All Settings accordion cards start collapsed by default
  const [featuresExpanded, setFeaturesExpanded] = useState(false);
  const [appearanceExpanded, setAppearanceExpanded] = useState(false);
  const [aliasExpanded, setAliasExpanded] = useState(false);
  const [securityExpanded, setSecurityExpanded] = useState(false);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [iphoneInstallExpanded, setIphoneInstallExpanded] = useState(false);

  // Nested per-module accordions inside Modular Features
  const [openModuleGroup, setOpenModuleGroup] = useState<
    'tabs' | 'bleeding' | 'pain' | 'mood' | 'meds' | 'journal' | null
  >('pain');

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const activeSwatch = getSwatchById(themePref.colorId);
  const activeIntensity = themePref.intensity ?? 'balanced';
  const toggleCounts = countEnabledFeatureToggles(featureVisibility);
  const matchedPresetId = inferActivePreset(featureVisibility);
  const activePresetOption = TRACKING_PRESETS.find((p) => p.id === matchedPresetId);

  const promptPasskeyUnlock = (featureLabel: string) => {
    setSupporterMsg({
      type: 'hint',
      text: `${featureLabel} unlocks with a Supporter Passkey below. Core tracking features and the 8 free palettes remain 100% free forever.`,
    });
    setPasskeyHighlighted(true);
    window.setTimeout(() => {
      passkeyInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      passkeyInputRef.current?.focus();
    }, 30);
    window.setTimeout(() => setPasskeyHighlighted(false), 1800);
  };

  const handleSupporterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupporterMsg(null);
    const trimmed = supporterPasskey.trim();
    if (!trimmed) {
      setSupporterMsg({
        type: 'err',
        text: 'Invalid passkey. Please check the code from your Ko-fi receipt.',
      });
      return;
    }
    if (!onUnlockSupporter) {
      setSupporterMsg({ type: 'err', text: 'Supporter unlock is unavailable while locked.' });
      return;
    }
    setIsVerifyingPasskey(true);
    try {
      const ok = await onUnlockSupporter(trimmed);
      if (!ok) {
        setSupporterMsg({
          type: 'err',
          text: 'Invalid passkey. Please check the code from your Ko-fi receipt.',
        });
        return;
      }
      setSupporterPasskey('');
      setPasskeyHighlighted(false);
      setSupporterMsg({
        type: 'ok',
        text: 'Supporter themes unlocked and saved in your encrypted vault (travels with .json backups).',
      });
    } finally {
      setIsVerifyingPasskey(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinMsg({ type: 'err', text: 'New PIN must be 4 to 6 digits.' });
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinMsg({ type: 'err', text: 'New PIN entries do not match.' });
      return;
    }
    const ok = await onChangePin(currentPin, newPin);
    if (!ok) {
      setPinMsg({ type: 'err', text: 'Current PIN is incorrect.' });
      return;
    }
    setCurrentPin('');
    setNewPin('');
    setConfirmNewPin('');
    setPinMsg({
      type: 'ok',
      text: 'PIN updated and encrypted vault re-keyed locally.',
    });
  };

  return (
    <div className="space-y-3">
      {/* 1. Modular Features & Tracking Focus (Collapsible, collapsed by default) */}
      <section className="w-full card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setFeaturesExpanded((prev) => !prev)}
          aria-expanded={featuresExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Modular Features &amp; Tracking Focus
              </h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {activePresetOption
                ? `${activePresetOption.label} · Non-destructive UI visibility`
                : `Custom focus · ${toggleCounts.enabled}/${toggleCounts.total} sections active`}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              {toggleCounts.enabled}/{toggleCounts.total} on
            </span>
            {featuresExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </div>
        </button>

        {featuresExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
            {/* 3 Tracking Focus Presets */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Tracking Focus Presets
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Saved encrypted · Never deletes logged data
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {TRACKING_PRESETS.map((preset) => {
                  const isActive = matchedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onChangeFeatureVisibility(
                          getPresetVisibility(preset.id),
                          preset.id
                        )
                      }
                      aria-pressed={isActive}
                      className="min-h-[52px] px-3.5 py-2.5 rounded-xl text-left border transition-colors"
                      style={
                        isActive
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
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold">{preset.label}</p>
                        {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </div>
                      <p
                        className="text-[11px] mt-1 leading-relaxed"
                        style={{ opacity: isActive ? 0.92 : 0.78 }}
                      >
                        {preset.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-module collapsible switches */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
              <p className="text-[11px] text-[var(--text-muted)]">
                Fine-tune individual tabs or cards. At least one daily logging module stays
                enabled; turning on any sub-section re-enables its parent module, and turning
                off the last active sub-section of a module automatically turns off that parent
                module (as long as at least one other daily logging module remains enabled).
              </p>

              {/* Module A: Top-Level Navigation Tabs */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenModuleGroup((prev) => (prev === 'tabs' ? null : 'tabs'))
                  }
                  aria-expanded={openModuleGroup === 'tabs'}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Navigation Tabs (Meds, Insights, Export)
                  </span>
                  {openModuleGroup === 'tabs' ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                  )}
                </button>
                {openModuleGroup === 'tabs' && (
                  <div className="px-3.5 pb-2.5 pt-1 border-t border-[var(--border-hairline)] space-y-0.5">
                    <p className="text-[11px] text-[var(--text-muted)] py-1">
                      Log and Settings remain visible so you can always manage your tracker.
                    </p>
                    <FeatureToggleRow
                      label="Medications Tab"
                      description="Dedicated Meds tab for dose logging, Saved Active Regimen, and reminders"
                      checked={featureVisibility.tabs.meds}
                      disabled={
                        featureVisibility.tabs.meds &&
                        !canDisableDailyModule(featureVisibility, 'meds')
                      }
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateMedsModuleEnabled(
                            featureVisibility,
                            !featureVisibility.tabs.meds
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      label="Insights Tab"
                      description="Cycle stats, correlations, and clinical screening cards"
                      checked={featureVisibility.tabs.insights}
                      onToggle={() =>
                        onChangeFeatureVisibility({
                          ...featureVisibility,
                          tabs: {
                            ...featureVisibility.tabs,
                            insights: !featureVisibility.tabs.insights,
                          },
                        })
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Weight Trends & Quick-Log (kg / lbs)"
                      description="Optional body weight chart, 7-day rolling avg, and quick-log modal in Insights"
                      checked={featureVisibility.journal.weightTracking}
                      onToggle={() =>
                        onChangeFeatureVisibility({
                          ...featureVisibility,
                          journal: {
                            ...featureVisibility.journal,
                            weightTracking: !featureVisibility.journal.weightTracking,
                          },
                        })
                      }
                    />
                    <FeatureToggleRow
                      label="Export & Backup Tab"
                      description="Password-protected Doctor PDF/CSV and encrypted .json backups"
                      checked={featureVisibility.tabs.export}
                      onToggle={() =>
                        onChangeFeatureVisibility({
                          ...featureVisibility,
                          tabs: {
                            ...featureVisibility.tabs,
                            export: !featureVisibility.tabs.export,
                          },
                        })
                      }
                    />
                  </div>
                )}
              </div>

              {/* Module B: Bleeding & Flow */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenModuleGroup((prev) => (prev === 'bleeding' ? null : 'bleeding'))
                  }
                  aria-expanded={openModuleGroup === 'bleeding'}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Bleeding &amp; Flow ({featureVisibility.bleeding.enabled ? 'On' : 'Off'})
                  </span>
                  {openModuleGroup === 'bleeding' ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                  )}
                </button>
                {openModuleGroup === 'bleeding' && (
                  <div className="px-3.5 pb-2.5 pt-1 border-t border-[var(--border-hairline)] space-y-0.5">
                    <FeatureToggleRow
                      label="Bleeding Sub-Tab"
                      description="Estimated blood loss, quick flow level, and cycle day dots"
                      checked={featureVisibility.bleeding.enabled}
                      disabled={
                        featureVisibility.bleeding.enabled &&
                        !canDisableDailyModule(featureVisibility, 'bleeding')
                      }
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateBleedingModuleEnabled(
                            featureVisibility,
                            !featureVisibility.bleeding.enabled
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Pads & Liners"
                      checked={featureVisibility.bleeding.pads}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateBleedingSubSection(
                            featureVisibility,
                            'pads',
                            !featureVisibility.bleeding.pads
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Tampons"
                      checked={featureVisibility.bleeding.tampons}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateBleedingSubSection(
                            featureVisibility,
                            'tampons',
                            !featureVisibility.bleeding.tampons
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Reusable Cup, Disc & Underwear"
                      checked={featureVisibility.bleeding.reusableProducts}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateBleedingSubSection(
                            featureVisibility,
                            'reusableProducts',
                            !featureVisibility.bleeding.reusableProducts
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Spotting / Intermenstrual Context"
                      checked={featureVisibility.bleeding.intermenstrualContext}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateBleedingSubSection(
                            featureVisibility,
                            'intermenstrualContext',
                            !featureVisibility.bleeding.intermenstrualContext
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Multi-Day Cycle Backfill"
                      checked={featureVisibility.bleeding.bulkLogCycleDays}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateBleedingSubSection(
                            featureVisibility,
                            'bulkLogCycleDays',
                            !featureVisibility.bleeding.bulkLogCycleDays
                          )
                        )
                      }
                    />
                  </div>
                )}
              </div>

              {/* Module C: Pain & Pelvic Symptoms */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenModuleGroup((prev) => (prev === 'pain' ? null : 'pain'))
                  }
                  aria-expanded={openModuleGroup === 'pain'}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Pain &amp; Pelvic Symptoms ({featureVisibility.pain.enabled ? 'On' : 'Off'})
                  </span>
                  {openModuleGroup === 'pain' ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                  )}
                </button>
                {openModuleGroup === 'pain' && (
                  <div className="px-3.5 pb-2.5 pt-1 border-t border-[var(--border-hairline)] space-y-0.5">
                    <FeatureToggleRow
                      label="Pain Sub-Tab"
                      description="General & systemic pain flares, body map, and pain quality tags"
                      checked={featureVisibility.pain.enabled}
                      disabled={
                        featureVisibility.pain.enabled &&
                        !canDisableDailyModule(featureVisibility, 'pain')
                      }
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updatePainModuleEnabled(
                            featureVisibility,
                            !featureVisibility.pain.enabled
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Pelvic & Lower Abdomen Pain Map"
                      description="Pelvic pain severity (0–10), functional impact, and front/back map"
                      checked={featureVisibility.pain.pelvicBodyMap}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updatePainSubSection(
                            featureVisibility,
                            'pelvicBodyMap',
                            !featureVisibility.pain.pelvicBodyMap
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Associated Pelvic Symptoms"
                      description="Bowel, bladder, and intimacy pain toggles"
                      checked={featureVisibility.pain.associatedPelvicSymptoms}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updatePainSubSection(
                            featureVisibility,
                            'associatedPelvicSymptoms',
                            !featureVisibility.pain.associatedPelvicSymptoms
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Post-Bleed Physical Check-In"
                      checked={featureVisibility.pain.postBleedSymptoms}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updatePainSubSection(
                            featureVisibility,
                            'postBleedSymptoms',
                            !featureVisibility.pain.postBleedSymptoms
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="General / Systemic Pain Flares & Body Map"
                      checked={featureVisibility.pain.systemicFlares}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updatePainSubSection(
                            featureVisibility,
                            'systemicFlares',
                            !featureVisibility.pain.systemicFlares
                          )
                        )
                      }
                    />
                  </div>
                )}
              </div>

              {/* Module D: Mood & PMDD */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenModuleGroup((prev) => (prev === 'mood' ? null : 'mood'))
                  }
                  aria-expanded={openModuleGroup === 'mood'}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Mood &amp; PMDD ({featureVisibility.mood.enabled ? 'On' : 'Off'})
                  </span>
                  {openModuleGroup === 'mood' ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                  )}
                </button>
                {openModuleGroup === 'mood' && (
                  <div className="px-3.5 pb-2.5 pt-1 border-t border-[var(--border-hairline)] space-y-0.5">
                    <FeatureToggleRow
                      label="Mood Sub-Tab"
                      checked={featureVisibility.mood.enabled}
                      disabled={
                        featureVisibility.mood.enabled &&
                        !canDisableDailyModule(featureVisibility, 'mood')
                      }
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateMoodModuleEnabled(
                            featureVisibility,
                            !featureVisibility.mood.enabled
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="DRSP Symptom Sliders"
                      description="4-cluster clinical PMDD rating scales and composite score"
                      checked={featureVisibility.mood.drspSymptoms}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateMoodSubSection(
                            featureVisibility,
                            !featureVisibility.mood.drspSymptoms
                          )
                        )
                      }
                    />
                  </div>
                )}
              </div>

              {/* Module E: Medications & Reminders */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenModuleGroup((prev) => (prev === 'meds' ? null : 'meds'))
                  }
                  aria-expanded={openModuleGroup === 'meds'}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Medications &amp; Treatments ({featureVisibility.tabs.meds ? 'On' : 'Off'})
                  </span>
                  {openModuleGroup === 'meds' ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                  )}
                </button>
                {openModuleGroup === 'meds' && (
                  <div className="px-3.5 pb-2.5 pt-1 border-t border-[var(--border-hairline)] space-y-0.5">
                    <FeatureToggleRow
                      label="Medications Module & Tab"
                      checked={featureVisibility.tabs.meds}
                      disabled={
                        featureVisibility.tabs.meds &&
                        !canDisableDailyModule(featureVisibility, 'meds')
                      }
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateMedsModuleEnabled(
                            featureVisibility,
                            !featureVisibility.tabs.meds
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Saved Active Regimen & Pinning"
                      checked={featureVisibility.meds.savedRegimen}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateMedsSubSection(
                            featureVisibility,
                            'savedRegimen',
                            !featureVisibility.meds.savedRegimen
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Discreet Reminders"
                      checked={featureVisibility.meds.reminders}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateMedsSubSection(
                            featureVisibility,
                            'reminders',
                            !featureVisibility.meds.reminders
                          )
                        )
                      }
                    />
                  </div>
                )}
              </div>

              {/* Module F: Journal & Notes */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenModuleGroup((prev) => (prev === 'journal' ? null : 'journal'))
                  }
                  aria-expanded={openModuleGroup === 'journal'}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Journal &amp; Notes ({featureVisibility.journal.enabled ? 'On' : 'Off'})
                  </span>
                  {openModuleGroup === 'journal' ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
                  )}
                </button>
                {openModuleGroup === 'journal' && (
                  <div className="px-3.5 pb-2.5 pt-1 border-t border-[var(--border-hairline)] space-y-0.5">
                    <FeatureToggleRow
                      label="Journal & Notes (in Export)"
                      checked={featureVisibility.journal.enabled}
                      disabled={
                        featureVisibility.journal.enabled &&
                        !canDisableDailyModule(featureVisibility, 'journal')
                      }
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateJournalModuleEnabled(
                            featureVisibility,
                            !featureVisibility.journal.enabled
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Hormonal & Cycle Clues"
                      checked={featureVisibility.journal.hormonalClues}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateJournalSubSection(
                            featureVisibility,
                            'hormonalClues',
                            !featureVisibility.journal.hormonalClues
                          )
                        )
                      }
                    />
                    <FeatureToggleRow
                      indented
                      label="Confidential Provider Note"
                      checked={featureVisibility.journal.clinicianSafetyNote}
                      onToggle={() =>
                        onChangeFeatureVisibility(
                          updateJournalSubSection(
                            featureVisibility,
                            'clinicianSafetyNote',
                            !featureVisibility.journal.clinicianSafetyNote
                          )
                        )
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 2. Appearance & Theme Customizer (Collapsible, collapsed by default) */}
      <section className="w-full card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setAppearanceExpanded((prev) => !prev)}
          aria-expanded={appearanceExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Appearance &amp; Theme Customizer
              </h2>
              {isSupporterUnlocked && (
                <span
                  className="px-2 py-0.5 rounded-md text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  Supporter
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {isSupporterUnlocked
                ? 'Light/Dark mode, 24 palettes & 3 tint intensities'
                : 'Light/Dark mode, 8 free palettes & Balanced intensity (+16 Supporter)'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/40"
              style={{ backgroundColor: activeSwatch.primary }}
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap">
              {activeSwatch.name} · {themePref.mode === 'dark' ? 'Dark' : 'Light'} ·{' '}
              {INTENSITY_SHORT_LABELS[activeIntensity]}
            </span>
            {appearanceExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </div>
        </button>

        {appearanceExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Color Mode
                </span>
                <p className="text-[11px] text-[var(--text-muted)]">Always free</p>
              </div>
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)]">
                <button
                  type="button"
                  onClick={() => onChangeTheme({ ...themePref, mode: 'light' })}
                  aria-pressed={themePref.mode === 'light'}
                  className="min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  style={
                    themePref.mode === 'light'
                      ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Sun className="w-4 h-4" />
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme({ ...themePref, mode: 'dark' })}
                  aria-pressed={themePref.mode === 'dark'}
                  className="min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  style={
                    themePref.mode === 'dark'
                      ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Moon className="w-4 h-4" />
                  Dark
                </button>
              </div>
            </div>

            {/* Free 8 Palettes First */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Free Color Palettes (8)
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Always free
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {FREE_THEME_SWATCHES.map((swatch) => {
                  const active = themePref.colorId === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => onChangeTheme({ ...themePref, colorId: swatch.id })}
                      aria-label={`${swatch.name} theme`}
                      aria-pressed={active}
                      className="relative min-h-[54px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors"
                      style={
                        active
                          ? {
                              borderColor: swatch.primary,
                              backgroundColor: 'var(--accent-soft-bg)',
                            }
                          : {
                              borderColor: 'var(--border-hairline)',
                              backgroundColor: 'var(--bg-app)',
                            }
                      }
                    >
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: swatch.primary }}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-[10px] leading-tight font-medium text-[var(--text-secondary)] text-center break-words max-w-full">
                        {swatch.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 16 Supporter Palettes */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  {!isSupporterUnlocked && (
                    <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  )}
                  <span>Supporter Color Palettes (16)</span>
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {isSupporterUnlocked ? 'Unlocked' : 'Requires Supporter Passkey'}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {SUPPORTER_THEME_SWATCHES.map((swatch) => {
                  const locked = !isSupporterUnlocked && !isFreeThemeSwatch(swatch.id);
                  const active = !locked && themePref.colorId === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      aria-disabled={locked}
                      onClick={() => {
                        if (locked) {
                          promptPasskeyUnlock(`${swatch.name} palette`);
                          return;
                        }
                        onChangeTheme({ ...themePref, colorId: swatch.id });
                      }}
                      aria-label={
                        locked
                          ? `${swatch.name} theme (locked — Supporter Passkey required)`
                          : `${swatch.name} theme`
                      }
                      aria-pressed={active}
                      className={`relative min-h-[54px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors ${
                        locked ? 'opacity-75' : ''
                      }`}
                      style={
                        active
                          ? {
                              borderColor: swatch.primary,
                              backgroundColor: 'var(--accent-soft-bg)',
                            }
                          : {
                              borderColor: 'var(--border-hairline)',
                              backgroundColor: 'var(--bg-app)',
                            }
                      }
                    >
                      {locked && (
                        <span
                          className="absolute top-1 right-1 text-[var(--text-muted)]"
                          aria-hidden="true"
                        >
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: swatch.primary }}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span className="text-[10px] leading-tight font-medium text-[var(--text-secondary)] text-center break-words max-w-full">
                        {swatch.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3-Step Theme Intensity Selector */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                  Theme Intensity
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {isSupporterUnlocked
                    ? 'Adjust surface & card tint strength'
                    : 'Balanced free · Subtle & Vibrant Supporter'}
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Theme intensity"
                className="grid grid-cols-3 gap-2"
              >
                {INTENSITY_OPTIONS.map((opt) => {
                  const locked =
                    !isSupporterUnlocked && !isFreeThemeIntensity(opt.id);
                  const active = !locked && activeIntensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-disabled={locked}
                      onClick={() => {
                        if (locked) {
                          promptPasskeyUnlock(`${opt.label} intensity`);
                          return;
                        }
                        onChangeTheme({ ...themePref, intensity: opt.id });
                      }}
                      className={`min-h-[48px] px-2.5 py-2 rounded-xl text-left border transition-colors ${
                        locked ? 'opacity-75' : ''
                      }`}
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
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-semibold truncate">{opt.label}</p>
                        {locked && (
                          <Lock className="w-3 h-3 shrink-0 text-[var(--text-muted)]" />
                        )}
                      </div>
                      <p
                        className="text-[10px] mt-0.5 truncate"
                        style={{ opacity: active ? 0.9 : 0.7 }}
                      >
                        {locked ? 'Supporter only' : opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Offline Supporter Passkey Unlock Control */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    Offline Supporter Passkey
                  </h3>
                </div>
                {isSupporterUnlocked ? (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    Supporter Unlocked
                  </span>
                ) : (
                  <span className="text-[11px] text-[var(--text-muted)]">
                    100% offline verification
                  </span>
                )}
              </div>

              {isSupporterUnlocked ? (
                <div
                  className="p-3 rounded-xl border flex items-start gap-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">
                      Supporter Unlocked
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                      All 24 palettes and Subtle / Vibrant tint intensities are enabled and stored
                      encrypted in your vault so they travel automatically with your .json backups.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSupporterSubmit(e)} className="space-y-2.5">
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    Enter your offline Supporter Passkey to unlock 16 additional palettes plus
                    Subtle and Vibrant tint intensities. Core cycle/symptom tracking, AES-GCM
                    encryption, Doctor PDF/CSV exports, .json backups, and 8 palettes + Balanced
                    intensity remain 100% free forever.
                  </p>
                  <div
                    className={`flex items-center gap-2 rounded-2xl transition-all ${
                      passkeyHighlighted ? 'p-1.5 ring-2' : ''
                    }`}
                    style={
                      passkeyHighlighted
                        ? ({
                            backgroundColor: 'var(--accent-soft-bg)',
                            ['--tw-ring-color' as string]: 'var(--accent-primary)',
                          } as React.CSSProperties)
                        : undefined
                    }
                  >
                    <div className="relative flex-1 min-w-0 flex items-center">
                      <input
                        ref={passkeyInputRef}
                        type={showPasskeyText ? 'text' : 'password'}
                        value={supporterPasskey}
                        onChange={(e) => {
                          setSupporterPasskey(e.target.value);
                          if (supporterMsg?.type === 'err') setSupporterMsg(null);
                        }}
                        placeholder="Enter Supporter Passkey"
                        aria-label="Supporter Passkey"
                        className="w-full min-h-[44px] pl-3 pr-11 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasskeyText((prev) => !prev)}
                        aria-label={showPasskeyText ? 'Hide passkey' : 'Show passkey'}
                        className="min-h-[44px] min-w-[44px] absolute right-0 flex items-center justify-center text-[var(--text-muted)]"
                      >
                        {showPasskeyText ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={isVerifyingPasskey || !supporterPasskey.trim()}
                      className="min-h-[44px] px-3.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-45 active:scale-[0.99] transition-transform whitespace-nowrap"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span>{isVerifyingPasskey ? 'Checking...' : 'Verify & Unlock'}</span>
                    </button>
                  </div>
                </form>
              )}

              {supporterMsg && (
                <p
                  role={supporterMsg.type === 'err' ? 'alert' : 'status'}
                  className={`text-xs font-medium leading-snug ${
                    supporterMsg.type === 'err'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-[var(--accent-text)]'
                  }`}
                >
                  {supporterMsg.text}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 3. Clinician Report Identifier (Collapsible, collapsed by default) */}
      <section className="w-full card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setAliasExpanded((prev) => !prev)}
          aria-expanded={aliasExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Clinician Report Identifier
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Optional alias for exported reports only — zero demographic data stored
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-medium text-[var(--text-muted)] max-w-[110px] truncate">
              {aliasIdentifier.trim() || 'Not set'}
            </span>
            {aliasExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </div>
        </button>

        {aliasExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
            <input
              type="text"
              value={aliasIdentifier}
              onChange={(e) => onChangeAlias(e.target.value)}
              aria-label="Clinician Report Identifier (Optional)"
              placeholder="e.g., Patient A or Initials"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
            />
          </div>
        )}
      </section>

      {/* 4. Local Encryption & PIN Lock (Collapsible, Quick Lock stays 1-tap accessible) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSecurityExpanded((prev) => !prev)}
            aria-expanded={securityExpanded}
            className="min-h-[44px] min-w-0 flex-1 flex items-center justify-between gap-2 text-left"
          >
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Local Encryption &amp; PIN Lock
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Auto-locks after 2 min inactive or background · Change PIN
              </p>
            </div>
            {securityExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={onQuickLock}
            className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            Quick Lock
          </button>
        </div>

        {securityExpanded && (
          <div className="px-4 pb-4 pt-3 space-y-4 border-t border-[var(--border-hairline)]">
            {/* Optional Native Android FLAG_SECURE Toggle */}
            <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-1.5">
              <FeatureToggleRow
                label="Prevent Screenshots (Android FLAG_SECURE)"
                description="Blocks screenshots, screen recordings, and app-switcher previews on Android APKs with the native ScreenSecurity / PrivacyScreen bridge. Saved encrypted in your vault."
                checked={androidFlagSecure}
                onToggle={() => {
                  const next = !androidFlagSecure;
                  setFlagSecureMsg(null);
                  void onChangeAndroidFlagSecure?.(next);
                  void screenSecurityService.setFlagSecure(next).then((status) => {
                    if (status === 'applied') {
                      setFlagSecureMsg(
                        next
                          ? 'Android FLAG_SECURE enabled — screenshots and app-switcher previews are blocked.'
                          : 'Android FLAG_SECURE disabled.'
                      );
                    } else if (status === 'plugin_unavailable') {
                      setFlagSecureMsg(
                        'Preference saved encrypted. Install/register the native ScreenSecurity or PrivacyScreen bridge in your Android APK wrapper to enforce FLAG_SECURE.'
                      );
                    } else if (status === 'unsupported_web') {
                      setFlagSecureMsg(
                        'Preference saved encrypted — enforced automatically inside compatible Android APK builds.'
                      );
                    } else {
                      setFlagSecureMsg(
                        'Preference saved encrypted, but the native Android window flag could not be updated.'
                      );
                    }
                  });
                }}
              />
              {flagSecureMsg && (
                <p
                  role="status"
                  className="text-[11px] font-medium text-[var(--accent-text)] pb-2 leading-snug"
                >
                  {flagSecureMsg}
                </p>
              )}
            </div>

            <form
              onSubmit={(e) => void handlePinSubmit(e)}
              className="space-y-2.5 pt-3 border-t border-[var(--border-hairline)]"
            >
              <div className="flex flex-col gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Current PIN"
                  aria-label="Current PIN"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm tabular-nums"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="New PIN (4–6 digits)"
                  aria-label="New PIN"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm tabular-nums"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={confirmNewPin}
                  onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Confirm PIN"
                  aria-label="Confirm PIN"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm tabular-nums"
                />
              </div>

              {pinMsg && (
                <p
                  className={`text-xs font-medium ${
                    pinMsg.type === 'ok'
                      ? 'text-[var(--accent-text)]'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {pinMsg.text}
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                Update PIN &amp; Re-Encrypt Vault
              </button>
            </form>
          </div>
        )}
      </section>

      {/* 5. About & App Info / Offline PWA Installation (Collapsible, collapsed by default) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setAboutExpanded((prev) => !prev)}
          aria-expanded={aboutExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              About &amp; App Info
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
              Interval Log · v1.5.1 (10501) · 100% Offline Encrypted Vault
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isInstalled && (
              <span
                className="px-2 py-0.5 rounded-lg text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  color: 'var(--accent-text)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                Installed
              </span>
            )}
            {aboutExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </div>
        </button>

        {aboutExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3">
            {onOpenWalkthrough && (
              <button
                type="button"
                onClick={onOpenWalkthrough}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-2"
              >
                <Compass className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                View Navigation Walk-Through
              </button>
            )}

            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={() => void install()}
                className="w-full min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Download className="w-4 h-4 shrink-0" />
                Install App for Offline Use
              </button>
            )}

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
              <button
                type="button"
                onClick={() => setIphoneInstallExpanded((prev) => !prev)}
                aria-expanded={iphoneInstallExpanded}
                className="w-full min-h-[48px] px-3.5 py-3 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Smartphone className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Install on iPhone (Free Offline App)
                  </span>
                </div>
                {iphoneInstallExpanded ? (
                  <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                )}
              </button>

              {iphoneInstallExpanded && (
                <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-hairline)] space-y-2.5">
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Open this page in Safari, tap the Share button, and choose &apos;Add to Home
                    Screen&apos; for full-screen offline use.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <a
                      href={
                        typeof window !== 'undefined' && window.location.href
                          ? window.location.href
                          : 'https://lunatide-studio.github.io/interval_log/'
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--accent-text)] font-medium underline underline-offset-2 hover:opacity-80 transition-opacity inline-flex items-center"
                    >
                      1. Open in Safari
                    </a>
                    <span className="px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] inline-flex items-center gap-1">
                      2. Tap <Share className="w-3 h-3 text-[var(--accent-text)]" /> Share
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] inline-flex items-center">
                      3. Add to Home Screen
                    </span>
                  </div>
                </div>
              )}
            </div>

            <a
              href="https://github.com/Lunatide-Studio/interval_log"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2.5 text-left hover:opacity-90 transition-opacity"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <GitBranch className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    GitHub Repository &amp; Releases
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    Check for updates &amp; release notes · External link only
                  </p>
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            </a>

            <a
              href="https://ko-fi.com/lunatidestudio"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2.5 text-left hover:opacity-90 transition-opacity"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Heart className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    Support Interval Log on Ko-fi (Optional)
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    Core tracking stays 100% free · External link only
                  </p>
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            </a>
          </div>
        )}
      </section>
    </div>
  );
};