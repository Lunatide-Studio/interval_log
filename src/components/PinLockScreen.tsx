import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Delete,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AppIcon } from './AppIcon';
import {
  DEFAULT_THEME_PREFERENCE,
  FREE_THEME_SWATCHES,
  SUPPORTER_THEME_SWATCHES,
  applyThemeToDocument,
  isFreeThemeIntensity,
  isFreeThemeSwatch,
  sanitizeThemePreference,
  verifySupporterPasskeyOffline,
} from '../data/themes';
import {
  TRACKING_PRESETS,
  getPresetVisibility,
} from '../data/featureVisibility';
import {
  FeatureVisibility,
  ThemeIntensity,
  ThemePreference,
  TrackingPresetId,
} from '../types/health';

export interface OnboardingSetupOptions {
  presetId: TrackingPresetId;
  featureVisibility: FeatureVisibility;
  themePref: ThemePreference;
  isSupporterUnlocked?: boolean;
}

interface PinLockScreenProps {
  mode: 'create' | 'unlock';
  onCreatePin: (
    pin: string,
    preferredName?: string,
    setupOptions?: OnboardingSetupOptions
  ) => Promise<void>;
  onUnlockPin: (pin: string) => Promise<boolean>;
  onResetVault: () => Promise<void>;
  lockReason?: string | null;
  themePref?: ThemePreference;
  onChangeTheme?: (pref: ThemePreference, supporterUnlockedOverride?: boolean) => void;
  isSupporterUnlocked?: boolean;
  onVerifySupporterPasskey?: (passkey: string) => Promise<boolean>;
}

const INTENSITY_CHOICES: {
  id: ThemeIntensity;
  label: string;
  desc: string;
}[] = [
  { id: 'subtle', label: 'Subtle', desc: 'Minimal tint' },
  { id: 'balanced', label: 'Balanced (Default)', desc: 'Soft atmospheric wash' },
  { id: 'vibrant', label: 'Vibrant', desc: 'Richer tinted surfaces' },
];

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  mode,
  onCreatePin,
  onUnlockPin,
  onResetVault,
  lockReason,
  themePref = DEFAULT_THEME_PREFERENCE,
  onChangeTheme,
  isSupporterUnlocked = false,
  onVerifySupporterPasskey,
}) => {
  const [step, setStep] = useState<'enter' | 'confirm' | 'customize'>('enter');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<TrackingPresetId>('full_clinical');
  const [localSupporterUnlocked, setLocalSupporterUnlocked] = useState<boolean>(
    isSupporterUnlocked
  );
  const [localTheme, setLocalTheme] = useState<ThemePreference>(() =>
    sanitizeThemePreference(
      {
        mode: themePref.mode,
        colorId: themePref.colorId || DEFAULT_THEME_PREFERENCE.colorId,
        intensity: themePref.intensity ?? 'balanced',
      },
      isSupporterUnlocked
    )
  );
  const [showPasskeyBox, setShowPasskeyBox] = useState(false);
  const [passkeyInput, setPasskeyInput] = useState('');
  const [showPasskeyText, setShowPasskeyText] = useState(false);
  const [passkeyHint, setPasskeyHint] = useState<string | null>(null);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const [isCheckingPasskey, setIsCheckingPasskey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    setPin('');
    setFirstPin('');
    setPreferredName('');
    setStep('enter');
    setSelectedPreset('full_clinical');
    setLocalSupporterUnlocked(isSupporterUnlocked);
    setShowPasskeyBox(false);
    setPasskeyInput('');
    setPasskeyHint(null);
    setPasskeyError(null);
    setError(null);
  }, [mode, isSupporterUnlocked]);

  useEffect(() => {
    setLocalTheme((prev) =>
      sanitizeThemePreference(
        {
          mode: themePref.mode,
          colorId: themePref.colorId || prev.colorId,
          intensity: themePref.intensity ?? prev.intensity,
        },
        localSupporterUnlocked
      )
    );
  }, [themePref, localSupporterUnlocked]);

  const applyLiveTheme = (
    next: ThemePreference,
    supporterOverride = localSupporterUnlocked
  ) => {
    const safeNext = sanitizeThemePreference(next, supporterOverride);
    setLocalTheme(safeNext);
    applyThemeToDocument(safeNext);
    onChangeTheme?.(safeNext, supporterOverride);
  };

  const handleDigit = useCallback(
    (digit: string) => {
      if (isBusy || step === 'customize') return;
      setError(null);
      setPin((prev) => (prev.length < 6 ? prev + digit : prev));
    },
    [isBusy, step]
  );

  const handleBackspace = useCallback(() => {
    if (isBusy || step === 'customize') return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, [isBusy, step]);

  const handleSubmit = useCallback(async () => {
    if (isBusy || step === 'customize' || pin.length < 4) return;

    if (mode === 'create') {
      if (step === 'enter') {
        setFirstPin(pin);
        setPin('');
        setStep('confirm');
        return;
      }
      if (pin !== firstPin) {
        setError('PINs do not match. Try again.');
        setPin('');
        setFirstPin('');
        setStep('enter');
        return;
      }
      // Step 1 confirmed -> Advance to Step 2 (Tracking Preset & Theme)
      setError(null);
      setStep('customize');
      return;
    }

    // Unlock mode
    setIsBusy(true);
    try {
      const ok = await onUnlockPin(pin);
      if (!ok) {
        setError('Incorrect PIN. Please try again.');
        setPin('');
      }
    } catch {
      setError('Unable to unlock local storage.');
      setPin('');
    } finally {
      setIsBusy(false);
    }
  }, [isBusy, step, mode, pin, firstPin, onUnlockPin]);

  const handleUnlockPasskeyDuringSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasskeyError(null);
    setPasskeyHint(null);
    const trimmed = passkeyInput.trim();
    if (!trimmed) {
      setPasskeyError('Enter your supporter passkey.');
      return;
    }
    setIsCheckingPasskey(true);
    try {
      const verifier = onVerifySupporterPasskey ?? verifySupporterPasskeyOffline;
      const valid = await verifier(trimmed);
      if (!valid) {
        setPasskeyError('Invalid passkey. Please check the code from your Ko-fi receipt.');
        return;
      }
      setLocalSupporterUnlocked(true);
      setPasskeyInput('');
      setPasskeyHint('Supporter palettes & intensities unlocked for this vault.');
      applyLiveTheme(localTheme, true);
    } finally {
      setIsCheckingPasskey(false);
    }
  };

  const promptSupporterUnlock = (itemName: string) => {
    setShowPasskeyBox(true);
    setPasskeyError(null);
    setPasskeyHint(
      `${itemName} unlocks with a Supporter Passkey. Enter it below or anytime in Settings.`
    );
  };

  const handleFinishSetup = async () => {
    if (isBusy || !firstPin) return;
    setError(null);
    setIsBusy(true);
    try {
      const featureVisibility = getPresetVisibility(selectedPreset);
      const safeTheme = sanitizeThemePreference(localTheme, localSupporterUnlocked);
      await onCreatePin(firstPin, preferredName.trim(), {
        presetId: selectedPreset,
        featureVisibility,
        themePref: safeTheme,
        isSupporterUnlocked: localSupporterUnlocked,
      });
    } catch {
      setError('Could not initialize encrypted storage.');
      setIsBusy(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showResetConfirm || step === 'customize') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter' && pin.length >= 4) {
        void handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showResetConfirm, step, pin.length, handleDigit, handleBackspace, handleSubmit]);

  const heading =
    mode === 'create'
      ? step === 'enter'
        ? 'Create a 4–6 digit PIN'
        : step === 'confirm'
        ? 'Confirm your PIN'
        : 'Customize Your Tracker'
      : 'Enter PIN to unlock';

  const subcopy =
    mode === 'create'
      ? step === 'customize'
        ? 'You can change any of these modules or colors anytime in Settings.'
        : 'Derives a local AES-GCM key to encrypt your records on this device.'
      : lockReason || 'Your local records remain encrypted until unlocked.';

  // Step 2: Tracking Preset + Theme Customizer (12 Free Palettes + Balanced free; 12 Supporter + Subtle/Vibrant gated)
  if (mode === 'create' && step === 'customize') {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center px-4 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] bg-[var(--bg-app)] text-[var(--text-primary)]">
        <div className="w-full max-w-lg rounded-3xl card-surface p-5 sm:p-6 space-y-5">
          {/* Header & Step Progress */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setPin('');
                setFirstPin('');
                setError(null);
                setStep('enter');
              }}
              className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            <span
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              Step 2 of 2
            </span>
          </div>

          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              {heading}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
              {subcopy}
            </p>
          </div>

          {/* 1. Tracking Focus Presets */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Tracking Focus Preset
              </h2>
              <span className="text-[11px] text-[var(--text-muted)]">
                Non-destructive · Change anytime
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Tracking focus preset"
              className="space-y-2"
            >
              {TRACKING_PRESETS.map((preset) => {
                const active = selectedPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={isBusy}
                    onClick={() => setSelectedPreset(preset.id)}
                    className="w-full min-h-[56px] p-3.5 rounded-2xl border text-left transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-soft-bg)',
                            borderColor: 'var(--accent-primary)',
                          }
                        : {
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {preset.label}
                      </span>
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center border shrink-0"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--accent-primary)',
                                borderColor: 'var(--accent-primary)',
                                color: '#FFFFFF',
                              }
                            : {
                                backgroundColor: 'transparent',
                                borderColor: 'var(--border-hairline)',
                              }
                        }
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {preset.description}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {preset.summaryBadges.map((badge) => (
                        <span
                          key={badge}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        >
                          {badge}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Appearance & Theme Customizer */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Appearance &amp; Theme
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {localSupporterUnlocked
                    ? 'Supporter unlocked · 24 palettes & 3 tint intensities'
                    : 'Free Light/Dark mode, 8 color palettes & Balanced intensity'}
                </p>
              </div>

              {/* Light / Dark segmented toggle (Always Free) */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)]">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => applyLiveTheme({ ...localTheme, mode: 'light' })}
                  aria-pressed={localTheme.mode === 'light'}
                  className="min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  style={
                    localTheme.mode === 'light'
                      ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Sun className="w-3.5 h-3.5" />
                  Light
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => applyLiveTheme({ ...localTheme, mode: 'dark' })}
                  aria-pressed={localTheme.mode === 'dark'}
                  className="min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  style={
                    localTheme.mode === 'dark'
                      ? { backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <Moon className="w-3.5 h-3.5" />
                  Dark
                </button>
              </div>
            </div>

            {/* 8 Free Palettes First */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Free Palettes (8)
                </span>
                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                  Always free
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {FREE_THEME_SWATCHES.map((swatch) => {
                  const active = localTheme.colorId === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => applyLiveTheme({ ...localTheme, colorId: swatch.id })}
                      aria-label={`${swatch.name} theme`}
                      aria-pressed={active}
                      className="min-h-[52px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors"
                      style={
                        active
                          ? {
                              borderColor: swatch.primary,
                              backgroundColor: 'var(--accent-soft-bg)',
                            }
                          : {
                              borderColor: 'var(--border-hairline)',
                              backgroundColor: 'var(--bg-canvas)',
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
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                  {!localSupporterUnlocked && (
                    <Lock className="w-3 h-3 text-[var(--text-muted)]" />
                  )}
                  Supporter Palettes (16)
                </span>
                <span className="text-[10px] font-medium text-[var(--text-muted)]">
                  {localSupporterUnlocked ? 'Unlocked' : 'Supporter Passkey'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {SUPPORTER_THEME_SWATCHES.map((swatch) => {
                  const locked = !localSupporterUnlocked && !isFreeThemeSwatch(swatch.id);
                  const active = !locked && localTheme.colorId === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      disabled={isBusy}
                      aria-disabled={locked}
                      onClick={() => {
                        if (locked) {
                          promptSupporterUnlock(`${swatch.name} palette`);
                          return;
                        }
                        applyLiveTheme({ ...localTheme, colorId: swatch.id });
                      }}
                      aria-label={
                        locked
                          ? `${swatch.name} theme (locked — Supporter Passkey required)`
                          : `${swatch.name} theme`
                      }
                      aria-pressed={active}
                      className={`relative min-h-[52px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors ${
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
                              backgroundColor: 'var(--bg-canvas)',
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

            {/* Theme Intensity (Balanced free; Subtle & Vibrant gated) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  Theme Intensity
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {localSupporterUnlocked
                    ? 'All 3 unlocked'
                    : 'Balanced free · Subtle/Vibrant Supporter'}
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Theme intensity"
                className="grid grid-cols-3 gap-2"
              >
                {INTENSITY_CHOICES.map((opt) => {
                  const locked =
                    !localSupporterUnlocked && !isFreeThemeIntensity(opt.id);
                  const active = !locked && localTheme.intensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-disabled={locked}
                      disabled={isBusy}
                      onClick={() => {
                        if (locked) {
                          promptSupporterUnlock(`${opt.label} intensity`);
                          return;
                        }
                        applyLiveTheme({ ...localTheme, intensity: opt.id });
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
                        style={{ opacity: active ? 0.9 : 0.75 }}
                      >
                        {locked ? 'Supporter only' : opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Offline Supporter Passkey Unlock in Onboarding */}
            <div className="pt-2 border-t border-[var(--border-hairline)]">
              {localSupporterUnlocked ? (
                <div
                  className="px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Supporter Passkey active — saved inside your encrypted vault.
                  </span>
                </div>
              ) : !showPasskeyBox ? (
                <button
                  type="button"
                  onClick={() => setShowPasskeyBox(true)}
                  className="min-h-[44px] text-xs font-medium text-[var(--accent-text)] underline underline-offset-2 flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  <span>Have a Supporter Passkey? Unlock extra themes offline</span>
                </button>
              ) : (
                <form
                  onSubmit={(e) => void handleUnlockPasskeyDuringSetup(e)}
                  className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Offline Supporter Passkey
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPasskeyBox(false)}
                      className="text-[11px] text-[var(--text-muted)] underline"
                    >
                      Hide
                    </button>
                  </div>
                  {passkeyHint && (
                    <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                      {passkeyHint}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0 flex items-center">
                      <input
                        type={showPasskeyText ? 'text' : 'password'}
                        value={passkeyInput}
                        onChange={(e) => {
                          setPasskeyInput(e.target.value);
                          setPasskeyError(null);
                        }}
                        placeholder="Enter Supporter Passkey"
                        aria-label="Supporter Passkey"
                        className="w-full min-h-[44px] pl-3 pr-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasskeyText((s) => !s)}
                        aria-label={showPasskeyText ? 'Hide passkey' : 'Show passkey'}
                        className="min-h-[44px] min-w-[40px] absolute right-0 flex items-center justify-center text-[var(--text-muted)]"
                      >
                        {showPasskeyText ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={isCheckingPasskey || !passkeyInput.trim()}
                      className="min-h-[44px] px-3.5 rounded-xl text-white text-xs font-semibold shrink-0 disabled:opacity-45"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    >
                      {isCheckingPasskey ? 'Checking...' : 'Verify & Unlock'}
                    </button>
                  </div>
                  {passkeyError && (
                    <p
                      className="text-[11px] font-medium text-red-600 dark:text-red-400"
                      role="alert"
                    >
                      {passkeyError}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          {/* Finish Setup CTA */}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleFinishSetup()}
            className="w-full min-h-[50px] px-4 py-3 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-transform"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{isBusy ? 'Encrypting Local Vault...' : 'Finish Setup & Enter Vault'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-4 pt-[max(1.5rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] bg-[var(--bg-app)] text-[var(--text-primary)]">
      <div className="w-full max-w-sm rounded-3xl card-surface p-6">
        {/* Discreet Header — zero clinical terminology */}
        <div className="flex flex-col items-center text-center mb-6">
          <div
            className="rounded-2xl overflow-hidden mb-3 shadow-xs"
            style={{ border: '1px solid var(--accent-border)' }}
          >
            <AppIcon size={64} />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">Interval Log</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Personal Pattern &amp; Interval Tracker
          </p>
          {mode === 'create' && (
            <span
              className="mt-2 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              Step 1 of 2
            </span>
          )}
        </div>

        {/* Optional Name/Initials during initial vault setup */}
        {mode === 'create' && (
          <div className="mb-5 text-left">
            <label
              htmlFor="initial-preferred-name"
              className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
            >
              Preferred Name or Initials (Optional)
            </label>
            <input
              id="initial-preferred-name"
              type="text"
              maxLength={40}
              value={preferredName}
              onChange={(e) => setPreferredName(e.target.value)}
              disabled={isBusy}
              placeholder="e.g., Alex or A.M."
              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
              Encrypted locally on your device. Leave blank to stay anonymous.
            </p>
          </div>
        )}

        {/* Prompt & PIN dots */}
        <div className="text-center mb-5">
          <p className="text-sm font-medium text-[var(--text-primary)]">{heading}</p>
          <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">{subcopy}</p>

          <div
            className="flex items-center justify-center gap-3 mt-5 h-8"
            aria-label={`${pin.length} digits entered`}
          >
            {[0, 1, 2, 3, 4, 5].map((slot) => {
              const filled = slot < pin.length;
              const isOptionalSlot = slot >= 4;
              return (
                <span
                  key={slot}
                  className={`rounded-full transition-transform duration-150 ${
                    filled ? 'w-3.5 h-3.5 scale-110' : 'w-3 h-3'
                  }`}
                  style={{
                    backgroundColor: filled ? 'var(--accent-primary)' : 'transparent',
                    border: filled
                      ? '2px solid var(--accent-primary)'
                      : isOptionalSlot
                      ? '1.5px dashed var(--border-hairline)'
                      : '2px solid var(--border-hairline)',
                  }}
                />
              );
            })}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 mt-3" role="alert">
              {error}
            </p>
          )}
        </div>

        {/* Mobile Numeric Keypad (>= 44x44px targets) */}
        <div className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              disabled={isBusy}
              className="min-h-[54px] min-w-[54px] rounded-2xl bg-[var(--bg-subtle)] hover:opacity-90 active:scale-95 text-lg font-semibold tabular-nums transition-transform focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ outlineColor: 'var(--accent-primary)' }}
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={handleBackspace}
            disabled={isBusy || pin.length === 0}
            aria-label="Delete digit"
            className="min-h-[54px] min-w-[54px] rounded-2xl bg-transparent hover:bg-[var(--bg-subtle)] active:scale-95 flex items-center justify-center text-[var(--text-secondary)] disabled:opacity-35 transition-transform"
          >
            <Delete className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            disabled={isBusy}
            className="min-h-[54px] min-w-[54px] rounded-2xl bg-[var(--bg-subtle)] hover:opacity-90 active:scale-95 text-lg font-semibold tabular-nums transition-transform"
          >
            0
          </button>

          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isBusy || pin.length < 4}
            className="min-h-[54px] min-w-[54px] rounded-2xl text-sm font-semibold text-white active:scale-95 disabled:opacity-40 transition-transform whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            {isBusy ? '...' : mode === 'create' ? 'Next' : 'Unlock'}
          </button>
        </div>

        {mode === 'unlock' && (
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="min-h-[44px] px-3 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline underline-offset-2"
            >
              Forgot PIN? Reset local storage
            </button>
          </div>
        )}
      </div>

      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--bg-card)] border border-[var(--border-hairline)] p-6 shadow-xl">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="text-base font-semibold">Erase Encrypted Local Data?</h2>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-5">
              Because your entries are encrypted locally with your PIN, resetting cannot recover
              previous records. This will permanently clear the local vault so you can set a new PIN.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-subtle)] text-sm font-medium text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onResetVault();
                  setShowResetConfirm(false);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-sm font-medium"
              >
                Erase &amp; Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
