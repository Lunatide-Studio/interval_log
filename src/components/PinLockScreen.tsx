import React, { useEffect, useState } from 'react';
import { Delete, AlertTriangle } from 'lucide-react';
import { AppIcon } from './AppIcon';

interface PinLockScreenProps {
  mode: 'create' | 'unlock';
  onCreatePin: (pin: string, preferredName?: string) => Promise<void>;
  onUnlockPin: (pin: string) => Promise<boolean>;
  onResetVault: () => Promise<void>;
  lockReason?: string | null;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  mode,
  onCreatePin,
  onUnlockPin,
  onResetVault,
  lockReason,
}) => {
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    setPin('');
    setFirstPin('');
    setPreferredName('');
    setStep('enter');
    setError(null);
  }, [mode]);

  const handleDigit = (digit: string) => {
    if (isBusy) return;
    setError(null);
    setPin((prev) => (prev.length < 6 ? prev + digit : prev));
  };

  const handleBackspace = () => {
    if (isBusy) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async () => {
    if (isBusy || pin.length < 4) return;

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
      setIsBusy(true);
      try {
        await onCreatePin(pin, preferredName.trim());
      } catch {
        setError('Could not initialize encrypted storage.');
      } finally {
        setIsBusy(false);
      }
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
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showResetConfirm) return;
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
  });

  const heading =
    mode === 'create'
      ? step === 'enter'
        ? 'Create a 4–6 digit PIN'
        : 'Confirm your PIN'
      : 'Enter PIN to unlock';

  const subcopy =
    mode === 'create'
      ? 'Derives a local AES-GCM key to encrypt your records on this device.'
      : lockReason || 'Your local records remain encrypted until unlocked.';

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
            {isBusy ? '...' : mode === 'create' && step === 'enter' ? 'Next' : 'Unlock'}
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
