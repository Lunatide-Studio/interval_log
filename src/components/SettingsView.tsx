import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  KeyRound,
  Lock,
  Moon,
  Share,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import { THEME_SWATCHES } from '../data/themes';
import { ThemeIntensity, ThemePreference } from '../types/health';
import { usePWAInstall } from '../hooks/usePWAInstall';

const INTENSITY_OPTIONS: { id: ThemeIntensity; label: string; desc: string }[] = [
  { id: 'subtle', label: 'Subtle', desc: 'Minimal tint' },
  { id: 'balanced', label: 'Balanced (Default)', desc: 'Soft atmospheric wash' },
  { id: 'vibrant', label: 'Vibrant', desc: 'Richer tinted surfaces' },
];

interface SettingsViewProps {
  themePref: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  aliasIdentifier: string;
  onChangeAlias: (alias: string) => void;
  onChangePin: (currentPin: string, newPin: string) => Promise<boolean>;
  onClearAllData: () => Promise<void>;
  onQuickLock: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  themePref,
  onChangeTheme,
  aliasIdentifier,
  onChangeAlias,
  onChangePin,
  onClearAllData,
  onQuickLock,
}) => {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [iphoneInstallExpanded, setIphoneInstallExpanded] = useState(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();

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
    <div className="space-y-4">
      {/* 1. Top Full-Width Compact Banner: Clinician Report Identifier */}
      <section className="w-full card-surface rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Clinician Report Identifier
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Optional alias for exported reports only — zero demographic data stored.
            </p>
          </div>

          <div className="w-full sm:w-52 shrink-0">
            <input
              type="text"
              value={aliasIdentifier}
              onChange={(e) => onChangeAlias(e.target.value)}
              aria-label="Clinician Report Identifier (Optional)"
              placeholder="e.g., Patient A or Initials"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
            />
          </div>
        </div>
      </section>

      {/* 2. Middle Full-Width Card: Appearance & Theme Customizer */}
      <section className="w-full card-surface rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Appearance &amp; Theme Customizer
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Atmospheric tinted surfaces with 24 WCAG AA accent themes
            </p>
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

        {/* 24-Color Swatch Grid (4 cols mobile / 6 cols sm+ so names never truncate) */}
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {THEME_SWATCHES.map((swatch) => {
            const active = themePref.colorId === swatch.id;
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => onChangeTheme({ ...themePref, colorId: swatch.id })}
                aria-label={`${swatch.name} theme`}
                aria-pressed={active}
                className="min-h-[54px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors"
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

        {/* 3-Step Theme Intensity Selector */}
        <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">
              Theme Intensity
            </h3>
            <span className="text-[11px] text-[var(--text-muted)]">
              Adjust surface &amp; card tint strength
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Theme intensity"
            className="grid grid-cols-3 gap-2"
          >
            {INTENSITY_OPTIONS.map((opt) => {
              const active = (themePref.intensity ?? 'balanced') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeTheme({ ...themePref, intensity: opt.id })}
                  className="min-h-[48px] px-2.5 py-2 rounded-xl text-left border transition-colors"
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
                  <p className="text-xs font-semibold truncate">{opt.label}</p>
                  <p
                    className="text-[10px] mt-0.5 truncate"
                    style={{ opacity: active ? 0.9 : 0.7 }}
                  >
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Bottom Single-Column Stack: Security & Local Data */}
      <div className="flex flex-col gap-4">
        {/* Privacy, Auto-Lock & PIN Management */}
        <section className="card-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Local Encryption &amp; PIN Lock
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Auto-locks after 2 minutes of inactivity or when moved to background.
              </p>
            </div>

            <button
              type="button"
              onClick={onQuickLock}
              className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              Quick Lock
            </button>
          </div>

          <form
            onSubmit={(e) => void handlePinSubmit(e)}
            className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]"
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
        </section>

        {/* Data Management (Erase All Local Data) */}
        <section className="card-surface rounded-2xl p-4 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Local Vault Data Management
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              100% offline local storage. Permanently wipe all logged records from your encrypted
              vault if needed.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-red-600 dark:text-red-400 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            Erase All Local Data
          </button>

          {dataMsg && <p className="text-xs text-[var(--accent-text)] font-medium">{dataMsg}</p>}
        </section>

        {/* About / App Info & Offline PWA Installation */}
        <section className="card-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                About &amp; App Info
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                Interval Log · v1.3.0 · 100% Offline Encrypted Vault
              </p>
            </div>
            {isInstalled && (
              <span
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  color: 'var(--accent-text)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                Offline App Installed
              </span>
            )}
          </div>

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
                  <span className="px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)]">
                    1. Open in Safari
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] inline-flex items-center gap-1">
                    2. Tap <Share className="w-3 h-3 text-[var(--accent-text)]" /> Share
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)]">
                    3. Add to Home Screen
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {showClearConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--bg-card)] border border-[var(--border-hairline)] p-6 shadow-xl">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-base font-semibold">Erase All Local Data?</h3>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-5">
              This will permanently remove all logged days, medications, reminders, and alias
              settings from your encrypted vault while keeping your current PIN active.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-subtle)] text-sm font-medium text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onClearAllData();
                  setShowClearConfirm(false);
                  setDataMsg('All logged data erased from encrypted storage.');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-sm font-medium"
              >
                Erase All Local Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
