import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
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
  DailyLog,
  EncryptedVaultEnvelope,
  FeatureVisibility,
  TrackingPresetId,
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
  exportPlainVaultBackupFile,
  generateEncryptedCsvZipBlob,
  generateEncryptedPdfBlob,
  getSafetyNoteLogs,
  parseVaultBackup,
  saveOrShareFile,
  shareSavedFile,
} from '../services/exportService';
import { getCapacitorRuntimeStatus } from '../services/capacitorGuard';
import { decryptVault } from '../services/cryptoService';
import {
  createEmptyDailyLog,
  formatLocalDateISO,
} from '../services/clinicalAnalytics';
import { JournalTab } from './tabs/JournalTab';

interface ExportViewProps {
  report: ClinicalInsightsReport;
  vault: AppVaultData;
  accentHex: string;
  selectedDate?: string;
  onUpdateLog?: (date: string, updated: DailyLog) => void;
  onGetEncryptedEnvelope: () => Promise<EncryptedVaultEnvelope | null>;
  onGetPinEncryptedBackupEnvelope?: (
    overridePin?: string
  ) => Promise<{ envelope: EncryptedVaultEnvelope | null; needsPin?: boolean }>;
  onTryDecryptBackupWithActivePin?: (
    envelope: EncryptedVaultEnvelope
  ) => Promise<{
    data: AppVaultData;
    key: CryptoKey;
    salt: Uint8Array;
    pinUsed: string;
  } | null>;
  onRestoreVault: (
    envelope: EncryptedVaultEnvelope,
    decrypted: { data: AppVaultData; key: CryptoKey; salt: Uint8Array },
    restoredPin?: string
  ) => Promise<void>;
  onRestorePlainVault?: (plainData: AppVaultData) => Promise<void>;
  clinicPrepChecklist?: ClinicPrepChecklistItem[];
  onAddClinicPrepItem?: (text: string) => boolean | void;
  onChangeClinicPrepChecklist: (items: ClinicPrepChecklistItem[]) => void;
  onClearAllData: () => Promise<void>;
  featureVisibility?: FeatureVisibility;
  trackingPreset?: TrackingPresetId | null;
}

interface PendingRestoreBackup {
  filename: string;
  envelope: EncryptedVaultEnvelope;
}

type VerifiedRestorePayload =
  | {
      kind: 'encrypted';
      filename: string;
      envelope: EncryptedVaultEnvelope;
      decrypted: { data: AppVaultData; key: CryptoKey; salt: Uint8Array };
      usedPin?: string;
      decryptedWithActivePin?: boolean;
      logCount: number;
    }
  | {
      kind: 'plain';
      filename: string;
      plainData: AppVaultData;
      logCount: number;
    };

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
  selectedDate,
  onUpdateLog,
  onGetEncryptedEnvelope,
  onGetPinEncryptedBackupEnvelope,
  onTryDecryptBackupWithActivePin,
  onRestoreVault,
  onRestorePlainVault,
  clinicPrepChecklist,
  onAddClinicPrepItem,
  onChangeClinicPrepChecklist,
  onClearAllData,
  featureVisibility = DEFAULT_FEATURE_VISIBILITY,
  trackingPreset = null,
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
  const [exportExpanded, setExportExpanded] = useState(false);
  const [backupExpanded, setBackupExpanded] = useState(false);
  const [newPrepItemText, setNewPrepItemText] = useState('');
  const [prepAddFeedback, setPrepAddFeedback] = useState<string | null>(null);
  const todayISO = formatLocalDateISO(new Date());
  const defaultJournalDate = useMemo(() => {
    if (selectedDate) return selectedDate;
    const sortedDates = Object.keys(vault.logs).sort();
    return sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : todayISO;
  }, [selectedDate, vault.logs, todayISO]);
  const [journalDate, setJournalDate] = useState<string>(defaultJournalDate);

  useEffect(() => {
    if (selectedDate) {
      setJournalDate(selectedDate);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (!prepAddFeedback) return;
    const timer = window.setTimeout(() => setPrepAddFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [prepAddFeedback]);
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

  const [journalSubBlockVisible, setJournalSubBlockVisible] = useState(true);

  const isSimpleCalendarMode = trackingPreset === 'simple_calendar';
  const exportJournalAvailable = isSimpleCalendarMode || featureVisibility.journal.enabled;
  const showJournalInExport = exportJournalAvailable && journalSubBlockVisible;

  const effectiveJournalVisibility = useMemo<FeatureVisibility['journal']>(
    () =>
      isSimpleCalendarMode
        ? {
            enabled: true,
            hormonalClues: true,
            clinicianSafetyNote: true,
            weightTracking: featureVisibility.journal.weightTracking,
          }
        : featureVisibility.journal,
    [isSimpleCalendarMode, featureVisibility.journal]
  );

  const safetyNoteAllowed =
    isSimpleCalendarMode ||
    (featureVisibility.journal.enabled && featureVisibility.journal.clinicianSafetyNote);

  useEffect(() => {
    if ((safetyEntriesCount === 0 || !safetyNoteAllowed) && includeSafetyNotes) {
      setIncludeSafetyNotes(false);
    }
  }, [safetyEntriesCount, safetyNoteAllowed, includeSafetyNotes]);

  // Encrypted / Plain .json Vault Backup & Restore state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [encryptBackupWithPin, setEncryptBackupWithPin] = useState(true);
  const [pendingExportPinMode, setPendingExportPinMode] =
    useState<ExportDeliveryMode | null>(null);
  const [exportAuthPin, setExportAuthPin] = useState('');
  const [showExportAuthPin, setShowExportAuthPin] = useState(false);
  const [exportAuthPinError, setExportAuthPinError] = useState<string | null>(null);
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

  // Auto-expand Encrypted Doctor Export when feedback, errors, or a generated PDF password card is active
  useEffect(() => {
    if (statusMsg || errorMsg || lastPdfExport) {
      setExportExpanded(true);
    }
  }, [statusMsg, errorMsg, lastPdfExport]);

  // Auto-expand Full Encrypted Vault Backup when a restore flow or error is active
  useEffect(() => {
    if (pendingBackup || verifiedRestore || backupErrorMsg || pinVerifyError) {
      setBackupExpanded(true);
    }
  }, [pendingBackup, verifiedRestore, backupErrorMsg, pinVerifyError]);

  const totalLogCount = useMemo(() => Object.keys(vault.logs).length, [vault.logs]);

  const prepItems = useMemo<ClinicPrepChecklistItem[]>(() => {
    if (Array.isArray(clinicPrepChecklist)) {
      return clinicPrepChecklist;
    }
    return resolveClinicPrepChecklist(vault.clinicPrepChecklist);
  }, [clinicPrepChecklist, vault.clinicPrepChecklist]);

  const checkedPrepCount = prepItems.filter((item) => item.checked).length;
  const uncheckedPrepCount = prepItems.length - checkedPrepCount;

  // Exclude clinicianSafetyNote/Tags/Flag counts so confidential entries never leak on collapsed badges
  const journalEntriesCount = useMemo(() => {
    let count = 0;
    for (const log of Object.values(vault.logs)) {
      if (
        (log.journalNotes?.trim().length ?? 0) > 0 ||
        (log.hormonalClues?.length ?? 0) > 0
      ) {
        count += 1;
      }
    }
    return count;
  }, [vault.logs]);

  const journalDateLog = useMemo<DailyLog>(
    () => vault.logs[journalDate] ?? createEmptyDailyLog(journalDate),
    [vault.logs, journalDate]
  );

  const handleUpdateJournalLog = (patch: Partial<DailyLog>) => {
    if (!onUpdateLog) return;
    onUpdateLog(journalDate, {
      ...journalDateLog,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const addPrepItemDeduped = (rawText: string): boolean => {
    const trimmed = rawText.trim();
    if (!trimmed) return false;
    const normalized = trimmed.toLowerCase();
    const exists = prepItems.some(
      (item) => item.text.trim().toLowerCase() === normalized
    );
    if (exists) return false;
    if (onAddClinicPrepItem) {
      const added = onAddClinicPrepItem(trimmed);
      return added !== false;
    }
    onChangeClinicPrepChecklist([
      ...prepItems,
      createClinicPrepChecklistItem(trimmed),
    ]);
    return true;
  };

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
    const added = addPrepItemDeduped(trimmed);
    if (added) {
      setPrepAddFeedback(null);
      setNewPrepItemText('');
    } else {
      setPrepAddFeedback('Already in Visit Prep Checklist');
    }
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

  const beginRestoreFromRawJson = async (rawText: string, filename: string): Promise<boolean> => {
    const parsed = parseVaultBackup(rawText);
    if (!parsed) {
      setBackupErrorMsg(
        'Invalid backup format. Provide a valid Interval Log .json backup (PIN-encrypted or unencrypted vault JSON).'
      );
      return false;
    }

    if (parsed.kind === 'plain') {
      if (
        typeof parsed.data !== 'object' ||
        parsed.data === null ||
        typeof parsed.data.logs !== 'object' ||
        parsed.data.logs === null
      ) {
        setBackupErrorMsg('Backup payload structure is invalid.');
        return false;
      }
      const logCount = Object.keys(parsed.data.logs).length;
      setVerifiedRestore({
        kind: 'plain',
        filename,
        plainData: parsed.data,
        logCount,
      });
      return true;
    }

    if (onTryDecryptBackupWithActivePin) {
      const autoDecrypted = await onTryDecryptBackupWithActivePin(parsed.envelope);
      if (
        autoDecrypted &&
        typeof autoDecrypted.data === 'object' &&
        autoDecrypted.data !== null &&
        typeof autoDecrypted.data.logs === 'object' &&
        autoDecrypted.data.logs !== null
      ) {
        const logCount = Object.keys(autoDecrypted.data.logs).length;
        setVerifiedRestore({
          kind: 'encrypted',
          filename,
          envelope: parsed.envelope,
          decrypted: {
            data: autoDecrypted.data,
            key: autoDecrypted.key,
            salt: autoDecrypted.salt,
          },
          usedPin: autoDecrypted.pinUsed,
          decryptedWithActivePin: true,
          logCount,
        });
        return true;
      }
    }

    setPendingBackup({ filename, envelope: parsed.envelope });
    return true;
  };

  const handleRestorePastedText = async () => {
    setBackupErrorMsg(null);
    setBackupStatusMsg(null);
    setPinVerifyError(null);
    setBackupPin('');
    setShowBackupPin(false);
    setVerifiedRestore(null);

    const accepted = await beginRestoreFromRawJson(pastedBackupText, 'pasted-backup.json');
    if (accepted) {
      setShowPasteRestore(false);
      setPastedBackupText('');
    }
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
            pdfIncludeJournalNotes && exportJournalAvailable,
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

  const handleExportVaultBackup = async (
    mode: ExportDeliveryMode,
    overridePin?: string
  ) => {
    setBackupErrorMsg(null);
    setBackupNativeDiagnostic(null);
    setBackupStatusMsg(null);
    setExportAuthPinError(null);
    setLastSavedBackup(null);
    setBusyAction(mode === 'share' ? 'backup-share' : 'backup-download');
    try {
      const dateStamp = formatLocalDateISO(new Date());
      let filename: string;
      let title: string;
      let result;

      if (encryptBackupWithPin) {
        let envelope: EncryptedVaultEnvelope | null = null;
        if (onGetPinEncryptedBackupEnvelope) {
          const res = await onGetPinEncryptedBackupEnvelope(overridePin);
          if (res.needsPin) {
            setPendingExportPinMode(mode);
            return;
          }
          envelope = res.envelope;
        } else {
          envelope = await onGetEncryptedEnvelope();
        }
        if (!envelope) {
          setBackupErrorMsg('No encrypted vault found in local storage.');
          return;
        }
        setPendingExportPinMode(null);
        setExportAuthPin('');
        setShowExportAuthPin(false);
        filename = `interval-log-backup-${dateStamp}.json`;
        title = 'Interval Log — Encrypted Vault Backup';
        result = await exportEncryptedVaultBackupFile(envelope, filename, mode);
      } else {
        filename = `interval-log-plain-backup-${dateStamp}.json`;
        title = 'Interval Log — Vault Backup (Unencrypted JSON)';
        result = await exportPlainVaultBackupFile(vault, filename, mode);
      }

      if (result.outcome === 'downloaded') {
        const sizeKb = Math.max(1, Math.round(result.blobSize / 1024));
        setBackupStatusTone('success');
        setBackupStatusMsg(
          encryptBackupWithPin
            ? `Saved ${filename} (${sizeKb} KB)${
                result.savedLocation ? ` to ${result.savedLocation}` : ' locally'
              }. Encrypted with your active App PIN — restoring it requires that PIN.`
            : `Saved unencrypted ${filename} (${sizeKb} KB)${
                result.savedLocation ? ` to ${result.savedLocation}` : ' locally'
              }. Handle carefully since this JSON file is not encrypted.`
        );
        setLastSavedBackup(
          result.savedUri
            ? {
                uri: result.savedUri,
                filename,
                title,
              }
            : null
        );
      } else if (result.outcome === 'shared') {
        const sizeKb = Math.max(1, Math.round(result.blobSize / 1024));
        const sharedName = result.sharedFilename ?? filename;
        setBackupStatusTone('success');
        setBackupStatusMsg(
          encryptBackupWithPin
            ? `Encrypted vault backup shared (${sharedName}, ${sizeKb} KB). Restoring it requires the App PIN active at export time.`
            : `Unencrypted vault backup shared (${sharedName}, ${sizeKb} KB). Handle carefully.`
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
          result.errorDetail || 'Could not save or share the vault backup.'
        );
        setBackupNativeDiagnostic(
          resolveMissingPluginDiagnostic(result.missingNativePlugins)
        );
      }
    } catch (err) {
      if (pendingExportPinMode) {
        setExportAuthPinError(
          err instanceof Error ? err.message : 'Incorrect App PIN.'
        );
      } else {
        setBackupErrorMsg(
          err instanceof Error
            ? `Backup export error: ${err.message}`
            : 'Could not export vault backup.'
        );
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmExportWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingExportPinMode) return;
    const trimmed = exportAuthPin.trim();
    if (trimmed.length < 4) {
      setExportAuthPinError('Enter your active App PIN to encrypt this backup.');
      return;
    }
    await handleExportVaultBackup(pendingExportPinMode, trimmed);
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
      await beginRestoreFromRawJson(rawText, file.name);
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
      setPinVerifyError('Enter the PIN that was active when this backup was exported.');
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
        kind: 'encrypted',
        filename: pendingBackup.filename,
        envelope: pendingBackup.envelope,
        decrypted,
        usedPin: trimmedPin,
        decryptedWithActivePin: false,
        logCount,
      });
      setPendingBackup(null);
      setBackupPin('');
    } catch {
      setPinVerifyError(
        'Incorrect PIN for this backup file, or the backup file was modified or corrupted.'
      );
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!verifiedRestore) return;
    setIsApplyingRestore(true);
    try {
      if (verifiedRestore.kind === 'plain') {
        if (!onRestorePlainVault) {
          throw new Error('Plain backup restore handler is unavailable.');
        }
        await onRestorePlainVault(verifiedRestore.plainData);
      } else {
        await onRestoreVault(
          verifiedRestore.envelope,
          verifiedRestore.decrypted,
          verifiedRestore.usedPin
        );
      }
      const countText = `${verifiedRestore.logCount} daily log${
        verifiedRestore.logCount === 1 ? '' : 's'
      }`;
      setVerifiedRestore(null);
      setBackupStatusTone('success');
      setBackupStatusMsg(
        `Backup restored (${countText}). Local encrypted storage has been updated.`
      );
      setRestoreToast(`Vault backup restored (${countText}).`);
    } catch (err) {
      setBackupErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to save the restored backup to local storage.'
      );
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

      {/* 1. Clinic Visit Prep (Collapsible Accordion: Journal + Clinic Visit Prep Checklist; auto-expands after PDF export) */}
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
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Clinic Visit Prep
                </h2>
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {showJournalInExport
                    ? `${journalEntriesCount} ${journalEntriesCount === 1 ? 'note' : 'notes'} · ${uncheckedPrepCount} open`
                    : `${uncheckedPrepCount} open`}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {showJournalInExport
                  ? 'Journal notes, hormonal clues & appointment checklist encrypted in your vault'
                  : 'Editable appointment checklist & questions stored encrypted in your vault'}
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
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-5">
            {/* Journal (all sections, placed directly above Clinic Visit Prep Checklist; defaults expanded/visible including in Simple Period Calendar mode) */}
            {exportJournalAvailable && onUpdateLog ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Calendar
                      className="w-4 h-4 shrink-0"
                      style={{ color: 'var(--accent-text)' }}
                    />
                    {journalSubBlockVisible ? (
                      <label
                        htmlFor="export-journal-date"
                        className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap"
                      >
                        Journal &amp; Notes
                      </label>
                    ) : (
                      <span className="text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        Journal &amp; Notes
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    {journalSubBlockVisible && (
                      <>
                        <input
                          id="export-journal-date"
                          type="date"
                          aria-label="Journal date"
                          value={journalDate}
                          onChange={(e) => {
                            if (e.target.value) setJournalDate(e.target.value);
                          }}
                          className="min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)]"
                        />
                        {journalDate !== todayISO && (
                          <button
                            type="button"
                            onClick={() => setJournalDate(todayISO)}
                            className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)] text-xs font-semibold text-[var(--accent-text)] shrink-0"
                          >
                            Today
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setJournalSubBlockVisible((v) => !v)}
                      aria-pressed={journalSubBlockVisible}
                      className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] shrink-0"
                    >
                      {journalSubBlockVisible ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                {journalSubBlockVisible && (
                  <JournalTab
                    key={`export-journal-${journalDate}`}
                    selectedDate={journalDate}
                    notes={journalDateLog.journalNotes ?? ''}
                    onChange={(journalNotes) => handleUpdateJournalLog({ journalNotes })}
                    hormonalClues={journalDateLog.hormonalClues ?? []}
                    onChangeHormonalClues={(hormonalClues) =>
                      handleUpdateJournalLog({ hormonalClues })
                    }
                    clinicianSafetyFlag={journalDateLog.clinicianSafetyFlag ?? false}
                    clinicianSafetyTags={journalDateLog.clinicianSafetyTags ?? []}
                    clinicianSafetyNote={journalDateLog.clinicianSafetyNote ?? ''}
                    onChangeClinicianSafety={(safetyUpdate) =>
                      handleUpdateJournalLog(safetyUpdate)
                    }
                    clinicPrepChecklist={prepItems}
                    onAddClinicPrepItem={addPrepItemDeduped}
                    weightKg={journalDateLog.weightKg}
                    preferredWeightUnit={vault.preferredWeightUnit ?? 'lbs'}
                    onChangeWeightKg={(weightKg) => handleUpdateJournalLog({ weightKg })}
                    visibility={effectiveJournalVisibility}
                  />
                )}
              </div>
            ) : !exportJournalAvailable && journalEntriesCount > 0 ? (
              <p className="text-xs text-[var(--text-muted)] rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2.5 leading-relaxed">
                Journal notes stay safely encrypted in your vault. Enable{' '}
                <span className="font-semibold text-[var(--text-secondary)]">
                  Journal &amp; Notes
                </span>{' '}
                in Settings to view or edit them here.
              </p>
            ) : null}

            {/* Clinic Visit Prep Checklist (directly below Journal) */}
            <div
              className={`space-y-3 ${
                exportJournalAvailable && onUpdateLog
                  ? 'pt-4 border-t border-[var(--border-hairline)]'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                    Clinic Visit Prep Checklist
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Questions &amp; tasks to review at your appointment
                  </p>
                </div>
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {checkedPrepCount}/{prepItems.length}
                </span>
              </div>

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
                          className={`text-xs leading-snug break-words min-w-0 ${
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

              <form onSubmit={handleAddPrepItem} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newPrepItemText}
                    onChange={(e) => {
                      setNewPrepItemText(e.target.value);
                      if (prepAddFeedback) setPrepAddFeedback(null);
                    }}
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
                </div>
                {prepAddFeedback && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="text-[11px] font-medium text-[var(--text-muted)] px-1"
                  >
                    {prepAddFeedback}
                  </p>
                )}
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
          </div>
        )}
      </section>

      {/* 2. Encrypted Doctor Export (Collapsible Accordion) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setExportExpanded((prev) => !prev)}
          aria-expanded={exportExpanded}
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
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Encrypted Doctor Export
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums border ${
                    errorMsg
                      ? 'bg-red-600/10 text-red-600 dark:text-red-400 border-red-500/35'
                      : ''
                  }`}
                  style={
                    errorMsg
                      ? undefined
                      : {
                          backgroundColor: 'var(--accent-soft-bg)',
                          color: 'var(--accent-text)',
                          borderColor: 'var(--accent-border)',
                        }
                  }
                >
                  {errorMsg
                    ? 'Action needed'
                    : lastPdfExport
                      ? 'PDF ready'
                      : totalLogCount > 0
                        ? `${totalLogCount} ${totalLogCount === 1 ? 'day' : 'days'}`
                        : 'Ready'}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Password-protected clinical PDF &amp; AES-256 ZIP spreadsheet reports
              </p>
            </div>
          </div>
          {exportExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {exportExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Set a temporary password to encrypt your clinical report locally before sharing.
              You can give this password verbally to your clinician during your visit.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                            label: 'Journal & Notes',
                            checked: pdfIncludeJournalNotes,
                            onToggle: () => setPdfIncludeJournalNotes((v) => !v),
                            visible: exportJournalAvailable,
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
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

            {/* Post-PDF 1-Tap Copy PDF Password Card */}
            {lastPdfExport && (
              <div className="rounded-2xl p-4 bg-[var(--bg-canvas)] border border-[var(--accent-border)] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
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

                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)]">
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
                  Give this password verbally at your appointment or send it separately from the PDF
                  file.
                </p>
              </div>
            )}

            {/* Report Contents & CSV Format Reference Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 items-start">
              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setPdfContentsExpanded((prev) => !prev)}
                  aria-expanded={pdfContentsExpanded}
                  className="w-full min-h-[50px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      Encrypted PDF Contents (Clinical Report)
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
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
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-hairline)]">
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
                          Cycle Stats &amp; Flagged Clinical Thresholds (AUB, HMB, PMOS [formerly
                          PCOS], Adenomyosis, Perimenopause, Catamenial Migraine, PMDD, Post-Bleed
                          Flare, Endo)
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
                        exportJournalAvailable ||
                        featureVisibility.journal.weightTracking) && (
                        <li>
                          {[
                            featureVisibility.tabs.meds
                              ? 'Breakthrough PRN Rescue frequency & Medication Efficacy'
                              : null,
                            featureVisibility.pain.enabled
                              ? 'Pelvic, Systemic Flare & WPI Body Map locations + SF-MPQ Qualities'
                              : null,
                            exportJournalAvailable ? 'Journal Notes' : null,
                            featureVisibility.journal.weightTracking ? 'Body Weight Trends' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setCsvSchemaExpanded((prev) => !prev)}
                  aria-expanded={csvSchemaExpanded}
                  className="w-full min-h-[50px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      CSV Spreadsheet Fields
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                      Encrypted CSV file · Tap to view columns
                    </p>
                  </div>
                  {csvSchemaExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>

                {csvSchemaExpanded && (
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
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
                        exportJournalAvailable ? 'Journal_Notes' : null,
                        featureVisibility.pain.enabled && featureVisibility.pain.systemicFlares
                          ? 'Systemic_Pain_0_10, Systemic_Flare_Types, Systemic_Body_Zones, Pain_Qualities'
                          : null,
                        featureVisibility.bleeding.enabled &&
                        (featureVisibility.mood.enabled || featureVisibility.pain.postBleedSymptoms)
                          ? 'Post_Bleed_Window, Post_Bleed_Symptoms'
                          : null,
                        exportJournalAvailable && (isSimpleCalendarMode || featureVisibility.journal.hormonalClues)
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
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. Full Encrypted Vault Backup (Collapsible Accordion; includes Local Vault Data Management directly underneath) */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setBackupExpanded((prev) => !prev)}
          aria-expanded={backupExpanded}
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
              <HardDriveDownload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Full Encrypted Vault Backup
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums border ${
                    backupErrorMsg || pinVerifyError
                      ? 'bg-red-600/10 text-red-600 dark:text-red-400 border-red-500/35'
                      : ''
                  }`}
                  style={
                    backupErrorMsg || pinVerifyError
                      ? undefined
                      : {
                          backgroundColor: 'var(--accent-soft-bg)',
                          color: 'var(--accent-text)',
                          borderColor: 'var(--accent-border)',
                        }
                  }
                >
                  {pendingBackup || verifiedRestore
                    ? 'Restore pending'
                    : backupErrorMsg || pinVerifyError
                      ? 'Error'
                      : `${totalLogCount} ${totalLogCount === 1 ? 'log' : 'logs'}`}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Export or restore encrypted .json vault backups &amp; manage local data
              </p>
            </div>
          </div>
          {backupExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {backupExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Transfer or restore your complete offline health vault across devices via{' '}
              <span className="font-mono">.json</span> backup files.
            </p>

            {/* Optional PIN-Matched Encryption Toggle */}
            <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Encrypt with App PIN
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                    {encryptBackupWithPin
                      ? 'Exports AES-256-GCM encrypted .json using a fresh per-backup salt derived from your active App PIN.'
                      : 'Exports unencrypted plain .json (readable without a PIN).'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={encryptBackupWithPin}
                  aria-label="Encrypt with App PIN"
                  onClick={() => setEncryptBackupWithPin((prev) => !prev)}
                  className="min-h-[44px] min-w-[56px] px-1.5 flex items-center justify-center shrink-0"
                >
                  <span
                    className="w-11 h-6 rounded-full p-0.5 transition-colors flex items-center"
                    style={{
                      backgroundColor: encryptBackupWithPin
                        ? 'var(--accent-primary)'
                        : 'var(--border-hairline)',
                      justifyContent: encryptBackupWithPin ? 'flex-end' : 'flex-start',
                    }}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed pt-1 border-t border-[var(--border-hairline)]">
                {encryptBackupWithPin
                  ? 'Note: Restoring a PIN-encrypted backup requires the App PIN that was active when that backup was exported.'
                  : 'Warning: Anyone with this plain .json file can read your health logs without a PIN. If restored later, records are re-encrypted under your active device PIN.'}
              </p>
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

            <div className="space-y-2.5">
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
                      : encryptBackupWithPin
                        ? 'Download Encrypted (.json)'
                        : 'Download Plain (.json)'}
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
                    : 'Or paste backup JSON text'}
                </button>

                {showPasteRestore && (
                  <div className="rounded-xl p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
                    <textarea
                      value={pastedBackupText}
                      onChange={(e) => setPastedBackupText(e.target.value)}
                      placeholder='Paste your Interval Log backup JSON text here (encrypted or plain)...'
                      aria-label="Paste backup JSON text"
                      rows={4}
                      className="w-full p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] font-mono text-[11px] text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleRestorePastedText()}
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

            {/* Local Vault Data Management (Directly underneath Full Encrypted Vault Backup, collapsed by default) */}
            <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
              <button
                type="button"
                onClick={() => setDataExpanded((prev) => !prev)}
                aria-expanded={dataExpanded}
                className="w-full min-h-[52px] px-3.5 py-3 flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    Local Vault Data Management
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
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
                <div className="px-3.5 pb-3.5 pt-3 border-t border-[var(--border-hairline)] space-y-3">
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    Permanently wipe all logged records, saved regimens, reminders, and alias
                    settings from your encrypted vault while keeping your current PIN and module
                    preferences active.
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
            </div>
          </div>
        )}
      </section>

      {/* Optional Export PIN Verification Modal (Fallback if session PIN unavailable) */}
      {pendingExportPinMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-pin-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={(e) => void handleConfirmExportWithPin(e)}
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
                  id="export-pin-title"
                  className="text-sm font-semibold text-[var(--text-primary)]"
                >
                  Confirm App PIN for Backup
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Enter your active App PIN to encrypt this backup with a fresh salt.
                </p>
              </div>
            </div>

            <div className="relative flex items-center">
              <input
                type={showExportAuthPin ? 'text' : 'password'}
                inputMode="numeric"
                autoFocus
                value={exportAuthPin}
                onChange={(e) => setExportAuthPin(e.target.value)}
                placeholder="Active App PIN"
                aria-label="Active App PIN"
                className="w-full min-h-[46px] pl-3.5 pr-12 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowExportAuthPin((s) => !s)}
                aria-label={showExportAuthPin ? 'Hide PIN' : 'Show PIN'}
                className="min-h-[44px] min-w-[44px] absolute right-0.5 flex items-center justify-center text-[var(--text-muted)]"
              >
                {showExportAuthPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {exportAuthPinError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {exportAuthPinError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  setPendingExportPinMode(null);
                  setExportAuthPin('');
                  setExportAuthPinError(null);
                  setShowExportAuthPin(false);
                }}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction !== null}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {busyAction !== null ? 'Encrypting...' : 'Encrypt & Export'}
              </button>
            </div>
          </form>
        </div>
      )}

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
                  Enter the PIN that was active when{' '}
                  <span className="font-mono text-[var(--text-secondary)]">
                    {pendingBackup.filename}
                  </span>{' '}
                  was exported.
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
                  {verifiedRestore.kind === 'plain'
                    ? 'This will replace your current local records with the unencrypted JSON backup and encrypt them under your active device PIN. Continue?'
                    : verifiedRestore.decryptedWithActivePin
                      ? 'Encrypted backup verified with your active App PIN. Replacing local records cannot be undone. Continue?'
                      : 'This will replace your current local records with the restored backup. Continue?'}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-2 tabular-nums">
                  Verified {verifiedRestore.kind === 'plain' ? 'plain JSON' : 'encrypted'} backup:{' '}
                  {verifiedRestore.logCount} daily log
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
