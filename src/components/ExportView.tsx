import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  HardDriveDownload,
  Info,
  Lock,
  Plus,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppVaultData,
  ClinicalInsightsReport,
  ClinicPrepChecklistItem,
  EncryptedVaultEnvelope,
  FeatureVisibility,
} from '../types/health';
import { DEFAULT_FEATURE_VISIBILITY } from '../data/featureVisibility';
import {
  createClinicPrepChecklistItem,
  createDefaultClinicPrepChecklist,
  resolveClinicPrepChecklist,
} from '../data/clinicPrep';
import {
  ExportDeliveryMode,
  PdfLayoutDensity,
  PdfPaperSize,
  exportEncryptedVaultBackupFile,
  generateEncryptedCsvZipBlob,
  generateEncryptedPdfBlob,
  getSafetyNoteLogs,
  parseEncryptedVaultBackup,
  saveOrShareFile,
  shareSavedFile,
} from '../services/exportService';
import { getCapacitorRuntimeStatus } from '../services/capacitorGuard';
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
  clinicPrepChecklist?: ClinicPrepChecklistItem[];
  onAddClinicPrepItem?: (text: string) => boolean | void;
  onChangeClinicPrepChecklist: (items: ClinicPrepChecklistItem[]) => void;
  onClearAllData: () => Promise<void>;
  featureVisibility?: FeatureVisibility;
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

type ExportBusyAction =
  | 'pdf-download'
  | 'pdf-share'
  | 'csv-download'
  | 'csv-share'
  | 'backup-download'
  | 'backup-share';

interface LastPdfExportInfo {
  password: string;
  filename: string;
  includeSafetyNotes: boolean;
}

export const ExportView: React.FC<ExportViewProps> = ({
  report,
  vault,
  accentHex,
  onGetEncryptedEnvelope,
  onRestoreVault,
  clinicPrepChecklist,
  onAddClinicPrepItem,
  onChangeClinicPrepChecklist,
  onClearAllData,
  featureVisibility = DEFAULT_FEATURE_VISIBILITY,
}) => {
  const [exportPassword, setExportPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [includeSafetyNotes, setIncludeSafetyNotes] = useState(false);
  const [pdfOptionsExpanded, setPdfOptionsExpanded] = useState(false);
  const [pdfPaperSize, setPdfPaperSize] = useState<PdfPaperSize>('a4');
  const [pdfLayoutDensity, setPdfLayoutDensity] = useState<PdfLayoutDensity>('detailed');
  const [pdfIncludeChart, setPdfIncludeChart] = useState(true);
  const [pdfIncludeTimestampedDoses, setPdfIncludeTimestampedDoses] = useState(true);
  const [pdfIncludeJournalNotes, setPdfIncludeJournalNotes] = useState(true);
  const [pdfIncludeClinicPrep, setPdfIncludeClinicPrep] = useState(false);
  const [pdfCustomIdentifier, setPdfCustomIdentifier] = useState<string | null>(null);
  const [pdfNotesHeading, setPdfNotesHeading] = useState(
    'Patient Visit Note & Appointment Goals'
  );
  const [pdfPatientNote, setPdfPatientNote] = useState('');
  const [busyAction, setBusyAction] = useState<ExportBusyAction | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'success' | 'cancelled'>('success');
  const [lastSavedFile, setLastSavedFile] = useState<{
    uri: string;
    filename: string;
    title: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nativeExportDiagnostic, setNativeExportDiagnostic] = useState<string | null>(null);
  const [lastPdfExport, setLastPdfExport] = useState<LastPdfExportInfo | null>(null);
  const [copiedPdfPassword, setCopiedPdfPassword] = useState(false);
  const [prepExpanded, setPrepExpanded] = useState(false);
  const [newPrepItemText, setNewPrepItemText] = useState('');
  const [pdfContentsExpanded, setPdfContentsExpanded] = useState(false);
  const [csvSchemaExpanded, setCsvSchemaExpanded] = useState(false);
  const [dataExpanded, setDataExpanded] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isClearingData, setIsClearingData] = useState(false);
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const [dataErrorMsg, setDataErrorMsg] = useState<string | null>(null);

  const safetyEntriesCount = useMemo(
    () => getSafetyNoteLogs(vault.logs).length,
    [vault.logs]
  );

  const safetyNoteAllowed =
    featureVisibility.journal.enabled && featureVisibility.journal.clinicianSafetyNote;

  useEffect(() => {
    if ((safetyEntriesCount === 0 || !safetyNoteAllowed) && includeSafetyNotes) {
      setIncludeSafetyNotes(false);
    }
  }, [safetyEntriesCount, safetyNoteAllowed, includeSafetyNotes]);

  // Encrypted Vault Backup & Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupStatusMsg, setBackupStatusMsg] = useState<string | null>(null);
  const [backupStatusTone, setBackupStatusTone] = useState<'success' | 'cancelled'>('success');
  const [lastSavedBackup, setLastSavedBackup] = useState<{
    uri: string;
    filename: string;
    title: string;
  } | null>(null);
  const [backupErrorMsg, setBackupErrorMsg] = useState<string | null>(null);
  const [backupNativeDiagnostic, setBackupNativeDiagnostic] = useState<string | null>(null);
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
  const [showPasteRestore, setShowPasteRestore] = useState(false);
  const [pastedBackupText, setPastedBackupText] = useState('');

  useEffect(() => {
    if (!restoreToast) return;
    const timer = window.setTimeout(() => setRestoreToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [restoreToast]);

  useEffect(() => {
    if (!copiedPdfPassword) return;
    const timer = window.setTimeout(() => setCopiedPdfPassword(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copiedPdfPassword]);

  const prepItems = useMemo<ClinicPrepChecklistItem[]>(() => {
    if (Array.isArray(clinicPrepChecklist)) {
      return clinicPrepChecklist;
    }
    return resolveClinicPrepChecklist(vault.clinicPrepChecklist);
  }, [clinicPrepChecklist, vault.clinicPrepChecklist]);

  const checkedPrepCount = prepItems.filter((item) => item.checked).length;

  const handleTogglePrepItem = (id: string) => {
    const next = prepItems.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    );
    onChangeClinicPrepChecklist(next);
  };

  const handleAddPrepItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPrepItemText.trim();
    if (!trimmed) return;
    if (onAddClinicPrepItem) {
      onAddClinicPrepItem(trimmed);
    } else {
      onChangeClinicPrepChecklist([
        ...prepItems,
        createClinicPrepChecklistItem(trimmed),
      ]);
    }
    setNewPrepItemText('');
  };

  const handleRemovePrepItem = (id: string) => {
    onChangeClinicPrepChecklist(prepItems.filter((item) => item.id !== id));
  };

  const handleResetDefaultPrepChecklist = () => {
    onChangeClinicPrepChecklist(createDefaultClinicPrepChecklist());
  };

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

  const handleCopyPdfPassword = async () => {
    if (!lastPdfExport?.password) return;
    const text = lastPdfExport.password;
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedPdfPassword(true);
    }
  };

  const handleRestorePastedText = () => {
    setBackupErrorMsg(null);
    setBackupStatusMsg(null);
    setPinVerifyError(null);
    setBackupPin('');
    setShowBackupPin(false);
    setVerifiedRestore(null);

    const envelope = parseEncryptedVaultBackup(pastedBackupText);
    if (!envelope) {
      setBackupErrorMsg(
        'Invalid backup text. Paste the full Interval Log JSON backup containing salt, iv, and ciphertext.'
      );
      return;
    }
    setPendingBackup({ filename: 'pasted-backup.json', envelope });
    setShowPasteRestore(false);
    setPastedBackupText('');
  };

  const resolveMissingPluginDiagnostic = (
    missingPlugins?: Array<'Filesystem' | 'Share'>
  ): string | null => {
    const runtime = getCapacitorRuntimeStatus();
    if (!runtime.isNative) return null;
    const missing =
      missingPlugins && missingPlugins.length > 0
        ? missingPlugins
        : [
            ...(!runtime.hasFilesystem ? (['Filesystem'] as const) : []),
            ...(!runtime.hasShare ? (['Share'] as const) : []),
          ];
    if (missing.length === 0) return null;
    const registeredLabel =
      runtime.plugins.length > 0 ? runtime.plugins.join(', ') : 'none';
    return `Diagnostic (${runtime.platform} native bridge): missing ${missing.join(
      ' / '
    )} plugin${missing.length > 1 ? 's' : ''} (detected: ${registeredLabel}).`;
  };

  const handleExportPdf = async (mode: ExportDeliveryMode) => {
    if (!validatePassword()) return;
    setErrorMsg(null);
    setNativeExportDiagnostic(null);
    setStatusMsg(null);
    setLastSavedFile(null);
    setBusyAction(mode === 'share' ? 'pdf-share' : 'pdf-download');
    try {
      const blob = generateEncryptedPdfBlob(
        report,
        vault,
        exportPassword,
        accentHex,
        {
          paperSize: pdfPaperSize,
          layoutDensity: pdfLayoutDensity,
          includeTimelineChart: pdfIncludeChart,
          includeTimestampedDoses: pdfIncludeTimestampedDoses,
          includeJournalNotes:
            pdfIncludeJournalNotes && featureVisibility.journal.enabled,
          includeClinicPrepQuestions: pdfIncludeClinicPrep,
          includeSafetyNotes,
          customIdentifier: pdfCustomIdentifier ?? vault.aliasIdentifier,
          patientNotesHeading: pdfNotesHeading,
          patientVisitNote: pdfPatientNote,
          clinicPrepItems: prepItems,
        }
      );
      if (!blob || blob.size === 0) {
        setErrorMsg('Encrypted PDF generation returned an empty file.');
        return;
      }

      const filename = `Interval_Log_Clinical_Report_${formatLocalDateISO(new Date())}.pdf`;
      const result = await saveOrShareFile(
        blob,
        filename,
        'Interval Log — Encrypted Clinical Report',
        mode
      );

      if (result.outcome === 'downloaded') {
        const sizeKb = Math.max(1, Math.round(result.blobSize / 1024));
        setStatusTone('success');
        setStatusMsg(
          `Saved ${filename} (${sizeKb} KB)${
            result.savedLocation ? ` to ${result.savedLocation}` : ' locally'
          }.`
        );
        setLastSavedFile(
          result.savedUri
            ? {
                uri: result.savedUri,
                filename,
                title: 'Interval Log — Encrypted Clinical Report',
              }
            : null
        );
        setLastPdfExport({
          password: exportPassword,
          filename,
          includeSafetyNotes,
        });
        setCopiedPdfPassword(false);
        setPrepExpanded(true);
      } else if (result.outcome === 'shared') {
        const sizeKb = Math.max(1, Math.round(result.blobSize / 1024));
        const sharedName = result.sharedFilename ?? filename;
        setStatusTone('success');
        setStatusMsg(
          `Encrypted PDF shared (${sharedName}, ${sizeKb} KB). Share the temporary password verbally or separately.`
        );
        setLastPdfExport({
          password: exportPassword,
          filename: sharedName,
          includeSafetyNotes,
        });
        setCopiedPdfPassword(false);
        setPrepExpanded(true);
      } else if (result.outcome === 'cancelled') {
        setStatusTone('cancelled');
        setStatusMsg('PDF share sheet was cancelled — file was not shared.');
      } else if (result.outcome === 'needs_manual_tap') {
        setStatusTone('cancelled');
        setStatusMsg(
          result.errorDetail || 'Tap Share or Download Locally again to finish saving the PDF.'
        );
      } else {
        setErrorMsg(
          result.errorDetail ||
            'Could not save or share the encrypted PDF on this device.'
        );
        setNativeExportDiagnostic(
          resolveMissingPluginDiagnostic(result.missingNativePlugins)
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? `PDF export error: ${err.message}` : 'Could not generate encrypted PDF.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportCsvZip = async (mode: ExportDeliveryMode) => {
    if (!validatePassword()) return;
    setErrorMsg(null);
    setNativeExportDiagnostic(null);
    setStatusMsg(null);
    setLastSavedFile(null);
    setBusyAction(mode === 'share' ? 'csv-share' : 'csv-download');
    try {
      const blob = await generateEncryptedCsvZipBlob(report, exportPassword);
      if (!blob || blob.size === 0) {
        setErrorMsg('Encrypted ZIP generation returned an empty file.');
        return;
      }

      const filename = `Interval_Log_Clinical_CSV_${formatLocalDateISO(new Date())}.zip`;
      const result = await saveOrShareFile(
        blob,
        filename,
        'Interval Log — Encrypted Clinical CSV (AES-256 ZIP)',
        mode
      );

      if (result.outcome === 'downloaded') {
        const sizeKb = Math.max(1, Math.round(result.blobSize / 1024));
        setStatusTone('success');
        setStatusMsg(
          `Saved ${filename} (${sizeKb} KB)${
            result.savedLocation ? ` to ${result.savedLocation}` : ' locally'
          }.`
        );
        setLastSavedFile(
          result.savedUri
            ? {
                uri: result.savedUri,
                filename,
                title: 'Interval Log — Encrypted Clinical CSV (AES-256 ZIP)',
              }
            : null
        );
      } else if (result.outcome === 'shared') {
        const sizeKb = Math.max(1, Math.round(result.blobSize / 1024));
        const sharedName = result.sharedFilename ?? filename;
        setStatusTone('success');
        setStatusMsg(
          `AES-256 encrypted CSV ZIP shared (${sharedName}, ${sizeKb} KB).`
        );
      } else if (result.outcome === 'cancelled') {
        setStatusTone('cancelled');
        setStatusMsg('CSV ZIP share sheet was cancelled — file was not shared.');
      } else if (result.outcome === 'needs_manual_tap') {
        setStatusTone('cancelled');
        setStatusMsg(
          result.errorDetail || 'Tap Share or Download Locally again to finish saving the CSV ZIP.'
        );
      } else {
        setErrorMsg(
          result.errorDetail ||
            'Could not save or share the encrypted CSV ZIP on this device.'
        );
        setNativeExportDiagnostic(
          resolveMissingPluginDiagnostic(result.missingNativePlugins)
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `CSV ZIP export error: ${err.message}`
          : 'Could not generate encrypted ZIP archive.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportVaultBackup = async (mode: ExportDeliveryMode) => {
    setBackupErrorMsg(null);
    setBackupNativeDiagnostic(null);
    setBackupStatusMsg(null);
    setLastSavedBackup(null);
    setBusyAction(mode === 'share' ? 'backup-share' : 'backup-download');
    try {
      const envelope = await onGetEncryptedEnvelope();
      if (!envelope) {
        setBackupErrorMsg('No encrypted vault found in local storage.');
        return;
      }
      const filename = `interval-log-backup-${formatLocalDateISO(new Date())}.json`;
      const result = await exportEncryptedVaultBackupFile(envelope, filename, mode);

      if (result.outcome === 'downloaded') {
        const sizeKb = Math.max(1, Math.round(result.blobSize / 1024));
        setBackupStatusTone('success');
        setBackupStatusMsg(
          `Saved ${filename} (${sizeKb} KB)${
            result.savedLocation ? ` to ${result.savedLocation}` : ' locally'
          }. Your PIN is required to restore it.`
        );
        setLastSavedBackup(
          result.savedUri
            ? {
                uri: result.savedUri,
                filename,
                title: 'Interval Log — Encrypted Vault Backup',
              }
            : null
        );
      } else if (result.outcome === 'shared') {
        const sizeKb = Math.max(1, Math.round(result.blobSize / 1024));
        const sharedName = result.sharedFilename ?? filename;
        setBackupStatusTone('success');
        setBackupStatusMsg(
          `Encrypted vault backup shared (${sharedName}, ${sizeKb} KB). Your PIN is required to restore it.`
        );
      } else if (result.outcome === 'cancelled') {
        setBackupStatusTone('cancelled');
        setBackupStatusMsg('Backup share sheet was cancelled — file was not shared.');
      } else if (result.outcome === 'needs_manual_tap') {
        setBackupStatusTone('cancelled');
        setBackupStatusMsg(
          result.errorDetail || 'Tap Share Backup or Download Locally again to finish saving.'
        );
      } else {
        setBackupErrorMsg(
          result.errorDetail || 'Could not save or share the encrypted vault backup.'
        );
        setBackupNativeDiagnostic(
          resolveMissingPluginDiagnostic(result.missingNativePlugins)
        );
      }
    } catch (err) {
      setBackupErrorMsg(
        err instanceof Error
          ? `Backup export error: ${err.message}`
          : 'Could not export encrypted vault backup.'
      );
    } finally {
      setBusyAction(null);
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
      setBackupStatusTone('success');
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
          <div className="space-y-1" role="alert">
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {errorMsg}
            </p>
            {nativeExportDiagnostic && (
              <p className="text-[11px] font-mono text-[var(--text-secondary)] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-1.5">
                {nativeExportDiagnostic}
              </p>
            )}
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            className="p-3 rounded-xl text-xs space-y-2"
            style={
              statusTone === 'cancelled'
                ? {
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }
                : {
                    backgroundColor: 'var(--accent-soft-bg)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--accent-text)',
                  }
            }
          >
            <div className="flex items-start gap-2">
              {statusTone === 'cancelled' ? (
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-words min-w-0">{statusMsg}</span>
            </div>
            {statusTone === 'success' && lastSavedFile && (
              <button
                type="button"
                onClick={() => void shareSavedFile(lastSavedFile)}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--accent-text)] inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>Share / Open File</span>
              </button>
            )}
          </div>
        )}

        {/* Collapsible PDF Formatting & Patient Notes Customization */}
        <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
          <button
            type="button"
            onClick={() => setPdfOptionsExpanded((prev) => !prev)}
            aria-expanded={pdfOptionsExpanded}
            className="w-full min-h-[50px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <SlidersHorizontal className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  PDF Formatting &amp; Patient Notes
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {pdfPaperSize === 'letter' ? 'US Letter' : 'A4'} ·{' '}
                  {pdfLayoutDensity === 'summary' ? 'Compact Summary' : 'Full Report'} ·{' '}
                  {pdfPatientNote.trim() ? 'Patient Note Added' : 'Customize sections & notes'}
                </p>
              </div>
            </div>
            {pdfOptionsExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
          </button>

          {pdfOptionsExpanded && (
            <div className="px-3.5 pb-3.5 pt-3 border-t border-[var(--border-hairline)] space-y-3.5">
              {/* Paper Size & Report Layout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                    Paper Size
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'a4', label: 'A4' },
                        { id: 'letter', label: 'US Letter' },
                      ] as const
                    ).map((opt) => {
                      const active = pdfPaperSize === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPdfPaperSize(opt.id)}
                          aria-pressed={active}
                          className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold border transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  borderColor: 'var(--accent-primary)',
                                  color: 'var(--accent-text)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-subtle)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-secondary)',
                                }
                          }
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                    Report Format
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'detailed', label: 'Full Report' },
                        { id: 'summary', label: 'Compact Summary' },
                      ] as const
                    ).map((opt) => {
                      const active = pdfLayoutDensity === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setPdfLayoutDensity(opt.id);
                            if (opt.id === 'summary') {
                              setPdfIncludeTimestampedDoses(false);
                              setPdfIncludeJournalNotes(false);
                            } else {
                              setPdfIncludeTimestampedDoses(true);
                              setPdfIncludeJournalNotes(true);
                            }
                          }}
                          aria-pressed={active}
                          className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold border transition-colors"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent-soft-bg)',
                                  borderColor: 'var(--accent-primary)',
                                  color: 'var(--accent-text)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-subtle)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-secondary)',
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

              {/* PDF Header Identifier Override */}
              <div>
                <label
                  htmlFor="pdf-custom-identifier"
                  className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
                >
                  Identifier on Exported PDF (Optional)
                </label>
                <input
                  id="pdf-custom-identifier"
                  type="text"
                  maxLength={80}
                  value={pdfCustomIdentifier ?? vault.aliasIdentifier}
                  onChange={(e) => setPdfCustomIdentifier(e.target.value)}
                  placeholder="Initials, alias, or leave blank for 'Not specified'"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
                />
              </div>

              {/* Section Toggles */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Included Sections
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {(
                    [
                      {
                        label: '90-Day Timeline Chart',
                        checked: pdfIncludeChart,
                        onToggle: () => setPdfIncludeChart((v) => !v),
                        visible: true,
                      },
                      {
                        label: 'Timestamped Dose Log',
                        checked: pdfIncludeTimestampedDoses,
                        onToggle: () => setPdfIncludeTimestampedDoses((v) => !v),
                        visible: featureVisibility.tabs.meds,
                      },
                      {
                        label: 'Daily Journal & Weight Notes',
                        checked: pdfIncludeJournalNotes,
                        onToggle: () => setPdfIncludeJournalNotes((v) => !v),
                        visible: featureVisibility.journal.enabled,
                      },
                      {
                        label: `Clinic Visit Prep (${prepItems.length})`,
                        checked: pdfIncludeClinicPrep,
                        onToggle: () => setPdfIncludeClinicPrep((v) => !v),
                        visible: prepItems.length > 0,
                      },
                    ] as const
                  )
                    .filter((item) => item.visible)
                    .map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        role="checkbox"
                        aria-checked={item.checked}
                        onClick={item.onToggle}
                        className="min-h-[44px] px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] flex items-center gap-2.5 text-left"
                      >
                        <span
                          className="w-4 h-4 rounded flex items-center justify-center border shrink-0"
                          style={
                            item.checked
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
                          {item.checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {item.label}
                        </span>
                      </button>
                    ))}
                </div>
              </div>

              {/* Patient Visit Note Customization */}
              <div className="space-y-2 pt-1 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pdf-patient-note-heading"
                    className="text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    Custom Patient Note for Clinician (Top of Page 1)
                  </label>
                  {pdfPatientNote.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPdfPatientNote('')}
                      className="text-[11px] font-medium text-[var(--text-muted)] underline underline-offset-2"
                    >
                      Clear note
                    </button>
                  )}
                </div>
                <input
                  id="pdf-patient-note-heading"
                  type="text"
                  maxLength={80}
                  value={pdfNotesHeading}
                  onChange={(e) => setPdfNotesHeading(e.target.value)}
                  placeholder="Section heading (e.g., Patient Visit Note & Appointment Goals)"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)]"
                />
                <textarea
                  id="pdf-patient-note-body"
                  rows={3}
                  maxLength={1500}
                  value={pdfPatientNote}
                  onChange={(e) => setPdfPatientNote(e.target.value)}
                  placeholder="Optional note to highlight at the top of the PDF (e.g., primary concerns, recent med changes, or specific questions for this visit)..."
                  aria-label="Custom patient visit note for PDF"
                  className="w-full p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)] leading-relaxed"
                />
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums text-right">
                  {pdfPatientNote.length}/1500
                </p>
              </div>
            </div>
          )}
        </div>

        {safetyEntriesCount > 0 && safetyNoteAllowed && (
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
          <div className="rounded-2xl p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Encrypted PDF Report
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleExportPdf('download')}
                className="min-h-[46px] px-3 py-2.5 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>
                  {busyAction === 'pdf-download' ? 'Encrypting...' : 'Download Locally'}
                </span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleExportPdf('share')}
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>{busyAction === 'pdf-share' ? 'Sharing...' : 'Share'}</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Encrypted CSV (AES-256 ZIP)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleExportCsvZip('download')}
                className="min-h-[46px] px-3 py-2.5 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>
                  {busyAction === 'csv-download' ? 'Encrypting...' : 'Download Locally'}
                </span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleExportCsvZip('share')}
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>{busyAction === 'csv-share' ? 'Sharing...' : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Post-PDF 1-Tap Copy PDF Password Card */}
      {lastPdfExport && (
        <section className="card-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                1-Tap Copy PDF Password
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 break-all">
                {lastPdfExport.filename}
              </p>
            </div>
            <span
              className="px-2 py-0.5 rounded-lg text-[10px] font-semibold shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              Temporary key
            </span>
          </div>

          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
            <code className="flex-1 min-w-0 font-mono text-sm font-semibold text-[var(--text-primary)] truncate select-all px-1">
              {lastPdfExport.password}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyPdfPassword()}
              className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 active:scale-[0.99] transition-transform"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              {copiedPdfPassword ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            Give this password verbally at your appointment or send it separately from the PDF file.
          </p>
        </section>
      )}

      {/* Clinic Visit Prep Checklist (Editable, persisted in vault.clinicPrepChecklist; auto-expands after PDF export) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setPrepExpanded((prev) => !prev)}
          aria-expanded={prepExpanded}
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
              <ClipboardCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Clinic Visit Prep Checklist
                </h3>
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {checkedPrepCount}/{prepItems.length}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Editable appointment checklist &amp; questions stored encrypted in your vault
              </p>
            </div>
          </div>
          {prepExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {prepExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3">
            {prepItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No checklist items left. Add a question below or click Reset Default.
              </p>
            ) : (
              <div className="space-y-1.5">
                {prepItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-stretch overflow-hidden"
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={item.checked}
                      onClick={() => handleTogglePrepItem(item.id)}
                      className="flex-1 min-w-0 min-h-[44px] px-3 py-2.5 flex items-start gap-2.5 text-left"
                    >
                      <span
                        className="w-4 h-4 mt-0.5 rounded flex items-center justify-center border shrink-0"
                        style={
                          item.checked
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
                        {item.checked && <Check className="w-3 h-3" />}
                      </span>
                      <span
                        className={`text-xs leading-snug ${
                          item.checked
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {item.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemovePrepItem(item.id);
                      }}
                      aria-label={`Remove checklist item: ${item.text}`}
                      title="Remove item"
                      className="min-h-[44px] min-w-[44px] px-2 flex items-center justify-center border-l border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddPrepItem} className="flex items-center gap-2">
              <input
                type="text"
                value={newPrepItemText}
                onChange={(e) => setNewPrepItemText(e.target.value)}
                placeholder="Add custom question or checklist item..."
                aria-label="Add custom clinic prep checklist item"
                maxLength={240}
                className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--text-primary)]"
              />
              <button
                type="submit"
                disabled={!newPrepItemText.trim()}
                className="min-h-[44px] px-3.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-45 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add</span>
              </button>
            </form>

            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={handleResetDefaultPrepChecklist}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Reset Default</span>
              </button>
            </div>
          </div>
        )}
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
          <div className="space-y-1" role="alert">
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {backupErrorMsg}
            </p>
            {backupNativeDiagnostic && (
              <p className="text-[11px] font-mono text-[var(--text-secondary)] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-1.5">
                {backupNativeDiagnostic}
              </p>
            )}
          </div>
        )}

        {backupStatusMsg && (
          <div
            role="status"
            className="p-3 rounded-xl text-xs space-y-2"
            style={
              backupStatusTone === 'cancelled'
                ? {
                    backgroundColor: 'var(--bg-subtle)',
                    border: '1px solid var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }
                : {
                    backgroundColor: 'var(--accent-soft-bg)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--accent-text)',
                  }
            }
          >
            <div className="flex items-start gap-2">
              {backupStatusTone === 'cancelled' ? (
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-words min-w-0">{backupStatusMsg}</span>
            </div>
            {backupStatusTone === 'success' && lastSavedBackup && (
              <button
                type="button"
                onClick={() => void shareSavedFile(lastSavedBackup)}
                className="min-h-[44px] px-3 rounded-xl border border-[var(--accent-border)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--accent-text)] inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>Share / Open Backup</span>
              </button>
            )}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleExportVaultBackup('download')}
              className="min-h-[48px] px-4 py-3 rounded-2xl text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-transform"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>
                {busyAction === 'backup-download'
                  ? 'Downloading Backup...'
                  : 'Download Locally'}
              </span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleExportVaultBackup('share')}
              className="min-h-[48px] px-4 py-3 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-transform"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>
                {busyAction === 'backup-share' ? 'Sharing Backup...' : 'Share Backup'}
              </span>
            </button>
          </div>

          <div className="pt-1 space-y-2">
            <input
              ref={fileInputRef}
              id="restore-vault-file-input"
              type="file"
              accept=".json,.txt,application/json,text/plain"
              onChange={(e) => void handleBackupFileSelected(e)}
              className="sr-only"
            />
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[50px] px-4 py-3 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-sm font-semibold flex items-center justify-center gap-2.5 disabled:opacity-50 active:scale-[0.99] transition-transform"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Restore From Backup (.json / .txt)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPasteRestore((s) => !s)}
              className="w-full min-h-[44px] px-3 text-xs font-medium text-[var(--text-secondary)] underline underline-offset-2"
            >
              {showPasteRestore
                ? 'Hide pasted backup box'
                : 'Or paste encrypted backup text'}
            </button>

            {showPasteRestore && (
              <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
                <textarea
                  value={pastedBackupText}
                  onChange={(e) => setPastedBackupText(e.target.value)}
                  placeholder='Paste your Interval Log backup JSON text here...'
                  aria-label="Paste encrypted backup JSON text"
                  rows={4}
                  className="w-full p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={handleRestorePastedText}
                  disabled={!pastedBackupText.trim()}
                  className="w-full min-h-[44px] px-4 rounded-xl text-xs font-semibold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  Verify &amp; Restore Pasted Backup
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Local Vault Data Management (Directly beneath Full Encrypted Vault Backup, collapsed by default) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setDataExpanded((prev) => !prev)}
          aria-expanded={dataExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Local Vault Data Management
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              100% offline local storage · Erase all logged records
            </p>
          </div>
          {dataExpanded ? (
            <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {dataExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3">
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Permanently wipe all logged records, saved regimens, reminders, and alias settings
              from your encrypted vault while keeping your current PIN and module preferences active.
            </p>

            <div className="pt-1 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                disabled={busyAction !== null || isClearingData}
                onClick={() => {
                  setDataErrorMsg(null);
                  setShowClearConfirm(true);
                }}
                className="w-full min-h-[46px] mt-2 px-4 rounded-xl bg-red-600/10 border border-red-500/35 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 hover:bg-red-600/15 transition-colors"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Erase All Local Data</span>
              </button>
            </div>

            {dataErrorMsg && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {dataErrorMsg}
              </p>
            )}

            {dataMsg && (
              <p className="text-xs text-[var(--accent-text)] font-medium" role="status">
                {dataMsg}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Report Contents Manifest (Collapsible, collapsed by default) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <section className="card-surface rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setPdfContentsExpanded((prev) => !prev)}
            aria-expanded={pdfContentsExpanded}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Encrypted PDF Contents (Clinical Report)
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                {report.dateRangeStart && report.dateRangeEnd
                  ? `${report.dateRangeStart} to ${report.dateRangeEnd} · Tap to view sections`
                  : 'No logs yet · Tap for details'}
              </p>
            </div>
            {pdfContentsExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
          </button>

          {pdfContentsExpanded && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)]">
              <ul className="text-xs text-[var(--text-secondary)] space-y-1.5 list-disc pl-4 leading-relaxed">
                <li>Header: &ldquo;Interval Log — Clinical Cycle &amp; Symptom Report&rdquo;</li>
                <li>
                  Identifier: {vault.aliasIdentifier.trim() || 'Not specified'} · Range:{' '}
                  {report.dateRangeStart && report.dateRangeEnd
                    ? `${report.dateRangeStart} to ${report.dateRangeEnd}`
                    : 'No logs yet'}
                </li>
                {featureVisibility.bleeding.enabled && (
                  <li>
                    Cycle Stats &amp; Flagged Clinical Thresholds (AUB, HMB, PMOS [formerly PCOS],
                    Adenomyosis, Perimenopause, Catamenial Migraine, PMDD, Post-Bleed Flare, Endo)
                  </li>
                )}
                <li>
                  Embedded 90-day timeline chart (
                  {[
                    featureVisibility.bleeding.enabled ? 'Bleed mL' : null,
                    featureVisibility.pain.enabled ? 'Pain 0–10' : null,
                    featureVisibility.mood.enabled ? 'DRSP 1–6' : null,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'Logged metrics'}
                  )
                </li>
                {(featureVisibility.tabs.meds ||
                  featureVisibility.pain.enabled ||
                  featureVisibility.journal.enabled ||
                  featureVisibility.journal.weightTracking) && (
                  <li>
                    {[
                      featureVisibility.tabs.meds
                        ? 'Breakthrough PRN Rescue frequency & Medication Efficacy'
                        : null,
                      featureVisibility.pain.enabled
                        ? 'Pelvic, Systemic Flare & WPI Body Map locations + SF-MPQ Qualities'
                        : null,
                      featureVisibility.journal.enabled ? 'Journal Notes' : null,
                      featureVisibility.journal.weightTracking ? 'Body Weight Trends' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </li>
                )}
              </ul>
            </div>
          )}
        </section>

        <section className="card-surface rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setCsvSchemaExpanded((prev) => !prev)}
            aria-expanded={csvSchemaExpanded}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                CSV Spreadsheet Fields
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                Encrypted CSV file · View fields · Tap to view columns
              </p>
            </div>
            {csvSchemaExpanded ? (
              <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
          </button>

          {csvSchemaExpanded && (
            <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-2">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Packaged inside a password-protected AES-256 ZIP archive with columns:
              </p>
              <p className="text-[11px] font-mono text-[var(--text-muted)] bg-[var(--bg-app)] border border-[var(--accent-border)] rounded-xl p-2.5 break-all leading-relaxed">
                {[
                  'Date',
                  featureVisibility.bleeding.enabled
                    ? 'Cycle_Day, Phase, Bleed_mL, Bleeding_Context, Large_Clots, Intermenstrual, Postcoital'
                    : null,
                  featureVisibility.pain.enabled
                    ? 'Pain_0_10, Pain_Zones, Functional_Impact_0_3, Bowel_Bladder_Pain, Dyspareunia'
                    : null,
                  featureVisibility.mood.enabled
                    ? 'DRSP_Depression, DRSP_Anxiety, DRSP_MoodSwings, DRSP_Irritability'
                    : null,
                  featureVisibility.tabs.meds
                    ? 'Medications, Category, Route, Dose_Unit, Timestamp, Breakthrough_As_Needed, Relief, PRN_Rescue_Med_Count'
                    : null,
                  featureVisibility.journal.enabled ? 'Journal_Notes' : null,
                  featureVisibility.pain.enabled && featureVisibility.pain.systemicFlares
                    ? 'Systemic_Pain_0_10, Systemic_Flare_Types, Systemic_Body_Zones, Pain_Qualities'
                    : null,
                  featureVisibility.bleeding.enabled &&
                  (featureVisibility.mood.enabled || featureVisibility.pain.postBleedSymptoms)
                    ? 'Post_Bleed_Window, Post_Bleed_Symptoms'
                    : null,
                  featureVisibility.journal.enabled && featureVisibility.journal.hormonalClues
                    ? 'Hormonal_Cycle_Clues'
                    : null,
                  featureVisibility.journal.weightTracking
                    ? 'Weight_kg, Weight_lbs'
                    : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
          )}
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

      {/* Confirmation Modal: Erase All Local Data */}
      {showClearConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-vault-confirm-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[var(--bg-card)] border border-[var(--border-hairline)] p-6 shadow-xl">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 id="clear-vault-confirm-title" className="text-base font-semibold">
                Erase All Local Data?
              </h3>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-5">
              This will permanently remove all logged days, saved regimens, reminders, and alias
              settings from your encrypted vault while keeping your current PIN active.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isClearingData}
                onClick={() => setShowClearConfirm(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-subtle)] text-sm font-medium text-[var(--text-primary)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isClearingData}
                onClick={async () => {
                  setIsClearingData(true);
                  setDataErrorMsg(null);
                  try {
                    await onClearAllData();
                    setShowClearConfirm(false);
                    setDataMsg('All logged data erased from encrypted storage.');
                  } catch {
                    setShowClearConfirm(false);
                    setDataErrorMsg('Could not erase local encrypted storage.');
                  } finally {
                    setIsClearingData(false);
                  }
                }}
                className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-sm font-medium disabled:opacity-50"
              >
                {isClearingData ? 'Erasing...' : 'Erase All Local Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
