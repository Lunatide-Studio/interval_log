import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  HardDriveDownload,
  Lock,
  Upload,
} from 'lucide-react';
import {
  AppVaultData,
  ClinicalInsightsReport,
  EncryptedVaultEnvelope,
} from '../types/health';
import {
  exportEncryptedVaultBackupFile,
  generateEncryptedCsvZipBlob,
  generateEncryptedPdfBlob,
  getSafetyNoteLogs,
  parseEncryptedVaultBackup,
  saveOrShareFile,
} from '../services/exportService';
import { decryptVault } from '../services/cryptoService';
import { formatLocalDateISO } from '../services/clinicalAnalytics';

interface ExportViewProps {
  report: ClinicalInsightsReport;
  vault: AppVaultData;
  accentHex: string;
  onGetEncryptedEnvelope: () => Promise<EncryptedVaultEnvelope | null>;
  onRestoreVault: (
    envelope: EncryptedVaultEnvelope,
    decrypted: { data: AppVaultData; key: CryptoKey; salt: Uint8Array }
  ) => Promise<void>;
}

interface PendingRestoreBackup {
  filename: string;
  envelope: EncryptedVaultEnvelope;
}

interface VerifiedRestorePayload {
  filename: string;
  envelope: EncryptedVaultEnvelope;
  decrypted: { data: AppVaultData; key: CryptoKey; salt: Uint8Array };
  logCount: number;
}

export const ExportView: React.FC<ExportViewProps> = ({
  report,
  vault,
  accentHex,
  onGetEncryptedEnvelope,
  onRestoreVault,
}) => {
  const [exportPassword, setExportPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [includeSafetyNotes, setIncludeSafetyNotes] = useState(false);
  const [busyType, setBusyType] = useState<'pdf' | 'csv' | 'backup' | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const safetyEntriesCount = useMemo(
    () => getSafetyNoteLogs(vault.logs).length,
    [vault.logs]
  );

  useEffect(() => {
    if (safetyEntriesCount === 0 && includeSafetyNotes) {
      setIncludeSafetyNotes(false);
    }
  }, [safetyEntriesCount, includeSafetyNotes]);

  // Encrypted Vault Backup & Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupStatusMsg, setBackupStatusMsg] = useState<string | null>(null);
  const [backupErrorMsg, setBackupErrorMsg] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<PendingRestoreBackup | null>(null);
  const [backupPin, setBackupPin] = useState('');
  const [showBackupPin, setShowBackupPin] = useState(false);
  const [pinVerifyError, setPinVerifyError] = useState<string | null>(null);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);
  const [verifiedRestore, setVerifiedRestore] = useState<VerifiedRestorePayload | null>(
    null
  );
  const [isApplyingRestore, setIsApplyingRestore] = useState(false);
  const [restoreToast, setRestoreToast] = useState<string | null>(null);

  useEffect(() => {
    if (!restoreToast) return;
    const timer = window.setTimeout(() => setRestoreToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [restoreToast]);

  const validatePassword = (): boolean => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (exportPassword.length < 4) {
      setErrorMsg('Please set a temporary export password of at least 4 characters.');
      return false;
    }
    if (exportPassword !== confirmPassword) {
      setErrorMsg('Export passwords do not match.');
      return false;
    }
    return true;
  };

  const handleExportPdf = async () => {
    if (!validatePassword()) return;
    setBusyType('pdf');
    try {
      const blob = generateEncryptedPdfBlob(
        report,
        vault,
        exportPassword,
        accentHex,
        includeSafetyNotes
      );
      const filename = `Interval_Log_Clinical_Report_${formatLocalDateISO(new Date())}.pdf`;
      const outcome = await saveOrShareFile(
        blob,
        filename,
        'Interval Log — Encrypted Clinical Report'
      );
      setStatusMsg(
        `Encrypted PDF ${outcome === 'shared' ? 'ready to share' : 'downloaded'} (${filename}). Share the temporary password verbally with your clinician.`
      );
    } catch {
      setErrorMsg('Could not generate encrypted PDF.');
    } finally {
      setBusyType(null);
    }
  };

  const handleExportCsvZip = async () => {
    if (!validatePassword()) return;
    setBusyType('csv');
    try {
      const blob = await generateEncryptedCsvZipBlob(report, exportPassword);
      const filename = `Interval_Log_Clinical_CSV_${formatLocalDateISO(new Date())}.zip`;
      const outcome = await saveOrShareFile(
        blob,
        filename,
        'Interval Log — Encrypted Clinical CSV (AES-256 ZIP)'
      );
      setStatusMsg(
        `AES-256 encrypted ZIP containing standardized CSV ${outcome === 'shared' ? 'ready to share' : 'downloaded'} (${filename}).`
      );
    } catch {
      setErrorMsg('Could not generate encrypted ZIP archive.');
    } finally {
      setBusyType(null);
    }
  };

  const handleExportVaultBackup = async () => {
    setBackupErrorMsg(null);
    setBackupStatusMsg(null);
    setBusyType('backup');
    try {
      const envelope = await onGetEncryptedEnvelope();
      if (!envelope) {
        setBackupErrorMsg('No encrypted vault found in local storage.');
        return;
      }
      const filename = `interval-log-backup-${formatLocalDateISO(new Date())}.json`;
      const outcome = await exportEncryptedVaultBackupFile(envelope, filename);
      setBackupStatusMsg(
        `Encrypted vault backup ${outcome === 'shared' ? 'ready to share' : 'downloaded'} (${filename}). Your PIN is required to restore it.`
      );
    } catch {
      setBackupErrorMsg('Could not export encrypted vault backup.');
    } finally {
      setBusyType(null);
    }
  };

  const handleBackupFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupErrorMsg(null);
    setBackupStatusMsg(null);
    setPinVerifyError(null);
    setBackupPin('');
    setShowBackupPin(false);
    setVerifiedRestore(null);

    try {
      const rawText = await file.text();
      const envelope = parseEncryptedVaultBackup(rawText);
      if (!envelope) {
        setBackupErrorMsg(
          'Invalid backup file. Please select an Interval Log .json backup containing salt, iv, and ciphertext.'
        );
        return;
      }
      setPendingBackup({ filename: file.name, envelope });
    } catch {
      setBackupErrorMsg('Could not read the selected backup file.');
    }
  };

  const handleVerifyBackupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingBackup) return;
    setPinVerifyError(null);

    const trimmedPin = backupPin.trim();
    if (trimmedPin.length < 4) {
      setPinVerifyError('Enter the PIN that was used to create this backup.');
      return;
    }

    setIsVerifyingPin(true);
    try {
      const decrypted = await decryptVault(pendingBackup.envelope, trimmedPin);
      if (
        typeof decrypted.data !== 'object' ||
        decrypted.data === null ||
        typeof decrypted.data.logs !== 'object' ||
        decrypted.data.logs === null
      ) {
        setPinVerifyError('Backup payload structure is invalid.');
        return;
      }
      const logCount = Object.keys(decrypted.data.logs).length;
      setVerifiedRestore({
        filename: pendingBackup.filename,
        envelope: pendingBackup.envelope,
        decrypted,
        logCount,
      });
      setPendingBackup(null);
      setBackupPin('');
    } catch {
      setPinVerifyError(
        'Incorrect PIN for this backup file, or the backup file is corrupted.'
      );
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!verifiedRestore) return;
    setIsApplyingRestore(true);
    try {
      await onRestoreVault(verifiedRestore.envelope, verifiedRestore.decrypted);
      const countText = `${verifiedRestore.logCount} daily log${
        verifiedRestore.logCount === 1 ? '' : 's'
      }`;
      setVerifiedRestore(null);
      setBackupStatusMsg(
        `Backup restored (${countText}). Local encrypted storage has been updated.`
      );
      setRestoreToast(`Encrypted backup restored (${countText}).`);
    } catch {
      setBackupErrorMsg('Failed to save the restored backup to local storage.');
      setVerifiedRestore(null);
    } finally {
      setIsApplyingRestore(false);
    }
  };

  const closeRestoreModals = () => {
    setPendingBackup(null);
    setVerifiedRestore(null);
    setBackupPin('');
    setPinVerifyError(null);
    setShowBackupPin(false);
  };

  return (
    <div className="space-y-4">
      {/* Confirmation Toast */}
      {restoreToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2.5 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{restoreToast}</span>
        </div>
      )}

      {/* Encrypted Doctor Export Card */}
      <section className="card-surface rounded-2xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              color: 'var(--accent-text)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Encrypted Doctor Export
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              Set a temporary password to encrypt your clinical report locally before sharing.
              You can give this password verbally to your clinician during your visit.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Temporary Export Password
            </label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
                placeholder="Min 4 characters"
                className="w-full min-h-[46px] pl-3.5 pr-12 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="min-h-[44px] min-w-[44px] absolute right-0.5 flex items-center justify-center text-[var(--text-muted)]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Confirm Export Password
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
            />
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
            {errorMsg}
          </p>
        )}

        {statusMsg && (
          <div
            className="p-3 rounded-xl text-xs flex items-start gap-2"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent-text)',
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusMsg}</span>
          </div>
        )}

        {safetyEntriesCount > 0 && (
          <button
            type="button"
            role="checkbox"
            aria-checked={includeSafetyNotes}
            onClick={() => setIncludeSafetyNotes((prev) => !prev)}
            className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-start gap-3 text-left"
          >
            <span
              className="w-5 h-5 mt-0.5 rounded-md flex items-center justify-center border shrink-0"
              style={
                includeSafetyNotes
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      borderColor: 'var(--accent-primary)',
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                    }
              }
            >
              {includeSafetyNotes && <Check className="w-3.5 h-3.5" />}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--text-primary)] tabular-nums">
                Include confidential provider notes ({safetyEntriesCount}{' '}
                {safetyEntriesCount === 1 ? 'entry' : 'entries'})
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                Unchecked by default. Included only inside the password-protected Doctor PDF.
              </p>
            </div>
          </button>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            disabled={busyType !== null}
            onClick={() => void handleExportPdf()}
            className="min-h-[54px] px-4 py-3 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-2.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <FileText className="w-5 h-5 shrink-0" />
            <span>{busyType === 'pdf' ? 'Encrypting PDF...' : 'Export Encrypted PDF Report'}</span>
          </button>

          <button
            type="button"
            disabled={busyType !== null}
            onClick={() => void handleExportCsvZip()}
            className="min-h-[54px] px-4 py-3 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-sm font-semibold flex items-center justify-center gap-2.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
          >
            <FileSpreadsheet className="w-5 h-5 shrink-0" />
            <span>
              {busyType === 'csv' ? 'Encrypting CSV ZIP...' : 'Export Encrypted CSV (AES ZIP)'}
            </span>
          </button>
        </div>
      </section>

      {/* Full Encrypted Vault Backup & Restore Card */}
      <section className="card-surface rounded-2xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              color: 'var(--accent-text)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <HardDriveDownload className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Full Encrypted Vault Backup
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              Transfer or restore your complete offline health vault across devices. The exported{' '}
              <span className="font-mono">.json</span> file preserves your AES-GCM encrypted payload
              and remains unreadable without your PIN.
            </p>
          </div>
        </div>

        {backupErrorMsg && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
            {backupErrorMsg}
          </p>
        )}

        {backupStatusMsg && (
          <div
            className="p-3 rounded-xl text-xs flex items-start gap-2"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent-text)',
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{backupStatusMsg}</span>
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled={busyType !== null}
            onClick={() => void handleExportVaultBackup()}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-2.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Download className="w-5 h-5 shrink-0" />
            <span>
              {busyType === 'backup'
                ? 'Preparing Encrypted Backup...'
                : 'Export Encrypted Backup'}
            </span>
          </button>

          <div className="pt-1">
            <input
              ref={fileInputRef}
              id="restore-vault-file-input"
              type="file"
              accept=".json"
              onChange={(e) => void handleBackupFileSelected(e)}
              className="sr-only"
            />
            <button
              type="button"
              disabled={busyType !== null}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[50px] px-4 py-3 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-sm font-semibold flex items-center justify-center gap-2.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Restore From Backup (.json)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Report Contents Manifest */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="card-surface rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Encrypted PDF Contents (1–2 Pages)
          </h3>
          <ul className="text-xs text-[var(--text-secondary)] space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>Header: &ldquo;Interval Log — Clinical Cycle &amp; Symptom Report&rdquo;</li>
            <li>
              Identifier: {vault.aliasIdentifier.trim() || 'Not specified'} · Range:{' '}
              {report.dateRangeStart && report.dateRangeEnd
                ? `${report.dateRangeStart} to ${report.dateRangeEnd}`
                : 'No logs yet'}
            </li>
            <li>
              Cycle Stats &amp; Flagged Clinical Thresholds box (AUB, HMB, PMOS [formerly PCOS],
              Adenomyosis, Perimenopause, Catamenial Migraine, PMDD, Post-Bleed Flare, Endo)
            </li>
            <li>
              Embedded 90-day timeline chart (Bleed mL, Pain 0–10, DRSP 1–6, Luteal &amp; Post-Bleed
              shading)
            </li>
            <li>
              Breakthrough PRN Rescue frequency, Systemic Flare &amp; WPI Body Map locations,
              SF-MPQ Pain Qualities, Medication Efficacy &amp; Journal Notes
            </li>
          </ul>
        </section>

        <section className="card-surface rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Standardized CSV Schema (AES-256 ZIP)
          </h3>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Packaged inside a password-protected AES-256 ZIP archive with columns:
          </p>
          <p className="text-[11px] font-mono text-[var(--text-muted)] bg-[var(--bg-app)] border border-[var(--accent-border)] rounded-xl p-2.5 break-all leading-relaxed">
            Date, Cycle_Day, Phase, Bleed_mL, Large_Clots, Intermenstrual, Postcoital, Pain_0_10,
            Pain_Zones, Functional_Impact_0_3, Bowel_Bladder_Pain, Dyspareunia, DRSP_Depression,
            DRSP_Anxiety, DRSP_MoodSwings, DRSP_Irritability, Medications, Relief, Journal_Notes,
            Systemic_Pain_0_10, Systemic_Flare_Types, PRN_Rescue_Med_Count, Post_Bleed_Window,
            Post_Bleed_Symptoms, Hormonal_Cycle_Clues, Systemic_Body_Zones, Pain_Qualities
          </p>
        </section>
      </div>

      {/* Step 1 Modal: Verify Backup PIN before Overwriting Storage */}
      {pendingBackup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-pin-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={(e) => void handleVerifyBackupPin(e)}
            className="card-surface w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  color: 'var(--accent-text)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <Lock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="restore-pin-title"
                  className="text-sm font-semibold text-[var(--text-primary)]"
                >
                  Enter Backup PIN
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 break-all">
                  Enter the PIN that was used to create{' '}
                  <span className="font-mono text-[var(--text-secondary)]">
                    {pendingBackup.filename}
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="relative flex items-center">
              <input
                type={showBackupPin ? 'text' : 'password'}
                inputMode="numeric"
                autoFocus
                value={backupPin}
                onChange={(e) => setBackupPin(e.target.value)}
                placeholder="Backup PIN"
                aria-label="Backup PIN"
                className="w-full min-h-[46px] pl-3.5 pr-12 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowBackupPin((s) => !s)}
                aria-label={showBackupPin ? 'Hide PIN' : 'Show PIN'}
                className="min-h-[44px] min-w-[44px] absolute right-0.5 flex items-center justify-center text-[var(--text-muted)]"
              >
                {showBackupPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {pinVerifyError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {pinVerifyError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isVerifyingPin}
                onClick={closeRestoreModals}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isVerifyingPin}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {isVerifyingPin ? 'Verifying...' : 'Verify & Continue'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Step 2 Modal: Replace Current Local Records Confirmation Dialog */}
      {verifiedRestore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-confirm-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="card-surface w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  color: 'var(--accent-text)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="restore-confirm-title"
                  className="text-sm font-semibold text-[var(--text-primary)]"
                >
                  Replace Local Records?
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  This will replace your current local records with the restored backup. Continue?
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-2 tabular-nums">
                  Verified backup: {verifiedRestore.logCount} daily log
                  {verifiedRestore.logCount === 1 ? '' : 's'} ({verifiedRestore.filename})
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isApplyingRestore}
                onClick={closeRestoreModals}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isApplyingRestore}
                onClick={() => void handleConfirmRestore()}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {isApplyingRestore ? 'Restoring...' : 'Continue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
