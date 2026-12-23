import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { jsPDF } from 'jspdf';
import { BlobWriter, TextReader, ZipWriter, configure } from '@zip.js/zip.js';
import {
  AnnotatedDay,
  AppVaultData,
  ClinicalInsightsReport,
  ClinicPrepChecklistItem,
  EncryptedVaultEnvelope,
} from '../types/health';
import { resolveClinicPrepChecklist } from '../data/clinicPrep';
import {
  BLEED_ML_WEIGHTS,
  HORMONAL_CLUE_LABELS,
  PAIN_QUALITY_LABELS,
  PELVIC_ZONE_LABELS,
  POST_BLEED_SYMPTOM_LABELS,
  SYSTEMIC_BODY_ZONE_LABELS,
  SYSTEMIC_FLARE_LABELS,
  TREATMENT_CATEGORY_LABELS,
  TREATMENT_ROUTE_SHORT_LABELS,
  computeDailyMedicationTotals,
  computeEffectiveDoseTotal,
  formatCadenceSummary,
  formatDoseSummaryWithQuantity,
  formatDoseTime24h,
  formatQuantityNumber,
  getNormalizedDayMedications,
  hasAnyLoggedData,
  kgToLbs,
  normalizeMedicationQuantity,
  resolveBleedingContext,
  resolveTreatmentCategory,
  resolveTreatmentRoute,
} from './clinicalAnalytics';

import {
  CapacitorRuntimeStatus,
  formatMissingNativePluginsError,
  getCapacitorPlugins,
  getCapacitorRuntimeStatus,
  getMissingNativeExportPlugins,
} from './capacitorGuard';
import { normalizeVaultSchedulesOnRead } from './storageService';

export { getCapacitorRuntimeStatus };
export type { CapacitorRuntimeStatus };

configure({ useWebWorkers: false });

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode file bytes as base64.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

export type SaveFileOutcome =
  | 'shared'
  | 'downloaded'
  | 'needs_manual_tap'
  | 'cancelled'
  | 'failed';

export type ExportDeliveryMode = 'auto' | 'download' | 'share';

export interface SaveFileResult {
  outcome: SaveFileOutcome;
  blobSize: number;
  method?:
    | 'capacitor_filesystem'
    | 'capacitor_share'
    | 'web_share'
    | 'anchor_blob'
    | 'anchor_data_url';
  savedLocation?: string;
  savedUri?: string;
  sharedFilename?: string;
  missingNativePlugins?: Array<'Filesystem' | 'Share'>;
  errorDetail?: string;
}

function isCapacitorNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function isTextExport(filename: string, mimeType: string): boolean {
  return (
    /\.(json|csv|txt)$/i.test(filename) ||
    /^text\//i.test(mimeType) ||
    /^application\/json\b/i.test(mimeType)
  );
}

export async function shareSavedFile(options: {
  uri: string;
  filename: string;
  title: string;
}): Promise<'shared' | 'cancelled' | 'failed'> {
  if (!options.uri) return 'failed';
  try {
    await Share.share({
      title: options.title,
      url: options.uri,
      dialogTitle: options.title,
    });
    return 'shared';
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/cancel|abort|dismiss/i.test(msg)) {
      return 'cancelled';
    }
    return 'failed';
  }
}

function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Android/i.test(ua) && (/; wv\)/i.test(ua) || /\bwv\b/i.test(ua));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('FileReader produced an invalid data URL'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

function triggerAnchorDownload(href: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    anchor.remove();
  }, 1500);
}

async function triggerWebLocalDownload(
  typedBlob: Blob,
  filename: string,
  priorError?: string
): Promise<SaveFileResult> {
  if (isAndroidWebView()) {
    if (typedBlob.size <= 4 * 1024 * 1024) {
      try {
        const dataUrl = await blobToDataUrl(typedBlob);
        triggerAnchorDownload(dataUrl, filename);
        return {
          outcome: 'downloaded',
          blobSize: typedBlob.size,
          method: 'anchor_data_url',
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          outcome: 'failed',
          blobSize: typedBlob.size,
          errorDetail: priorError ?? `Android WebView download failed: ${msg}`,
        };
      }
    }
    return {
      outcome: 'failed',
      blobSize: typedBlob.size,
      errorDetail:
        priorError ??
        'Android WebView cannot save files over 4 MB without Capacitor Filesystem plugin.',
    };
  }

  try {
    const url = URL.createObjectURL(typedBlob);
    triggerAnchorDownload(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return {
      outcome: 'downloaded',
      blobSize: typedBlob.size,
      method: 'anchor_blob',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      outcome: 'failed',
      blobSize: typedBlob.size,
      errorDetail: priorError ?? `Browser download failed: ${msg}`,
    };
  }
}

export async function saveOrShareFile(
  blob: Blob,
  filename: string,
  title: string,
  mode: ExportDeliveryMode = 'auto'
): Promise<SaveFileResult> {
  if (!blob || blob.size === 0) {
    return {
      outcome: 'failed',
      blobSize: 0,
      errorDetail: 'Generated file was empty (0 bytes).',
    };
  }

  const mimeType =
    blob.type ||
    (filename.endsWith('.pdf')
      ? 'application/pdf'
      : filename.endsWith('.zip')
        ? 'application/zip'
        : 'application/json');

  const typedBlob = blob.type ? blob : new Blob([blob], { type: mimeType });
  const {
    Filesystem: legacyFilesystem,
    Share: legacyShare,
    status: capStatus,
  } = getCapacitorPlugins();
  let lastError: string | undefined;

  // Explicit Local Download path (never opens Share sheet)
  if (mode === 'download') {
    if (isCapacitorNative()) {
      try {
        const writeOptions = isTextExport(filename, mimeType)
          ? {
              path: filename,
              data: await typedBlob.text(),
              directory: Directory.Documents,
              encoding: Encoding.UTF8,
              recursive: true,
            }
          : {
              path: filename,
              data: await blobToBase64(typedBlob),
              directory: Directory.Documents,
              recursive: true,
            };

        if (!writeOptions.data) {
          return {
            outcome: 'failed',
            blobSize: typedBlob.size,
            errorDetail: 'Failed to encode file data for device storage.',
          };
        }

        const written = await Filesystem.writeFile(writeOptions);
        let savedUri = written.uri;
        if (!savedUri) {
          try {
            const uriRes = await Filesystem.getUri({
              path: filename,
              directory: Directory.Documents,
            });
            savedUri = uriRes.uri;
          } catch {
            // Leave savedUri undefined if getUri is unavailable on this platform
          }
        }
        return {
          outcome: 'downloaded',
          blobSize: typedBlob.size,
          method: 'capacitor_filesystem',
          savedLocation: `Documents/${filename}`,
          savedUri,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/not implemented|unavailable|missing/i.test(msg)) {
          const missingDownloadPlugins = getMissingNativeExportPlugins(capStatus, [
            'Filesystem',
          ]);
          const missing =
            missingDownloadPlugins.length > 0 ? missingDownloadPlugins : (['Filesystem'] as Array<'Filesystem' | 'Share'>);
          return {
            outcome: 'failed',
            blobSize: typedBlob.size,
            missingNativePlugins: missing,
            errorDetail: formatMissingNativePluginsError(capStatus, missing),
          };
        }
        return {
          outcome: 'failed',
          blobSize: typedBlob.size,
          errorDetail: `Device storage save failed: ${msg}. Try using Share instead to save to Files or Drive.`,
        };
      }
    }

    // Fallback for legacy injected Capacitor bridges without direct ES module native state
    const missingDownloadPlugins = getMissingNativeExportPlugins(capStatus, ['Filesystem']);
    if (missingDownloadPlugins.length > 0) {
      return {
        outcome: 'failed',
        blobSize: typedBlob.size,
        missingNativePlugins: missingDownloadPlugins,
        errorDetail: formatMissingNativePluginsError(capStatus, missingDownloadPlugins),
      };
    }

    if (legacyFilesystem) {
      try {
        const data = isTextExport(filename, mimeType)
          ? await typedBlob.text()
          : await blobToBase64(typedBlob);
        if (!data) {
          return {
            outcome: 'failed',
            blobSize: typedBlob.size,
            errorDetail: 'Failed to encode file data for device storage.',
          };
        }
        await legacyFilesystem.writeFile({
          path: filename,
          data,
          directory: Directory.Documents,
          ...(isTextExport(filename, mimeType) ? { encoding: Encoding.UTF8 } : {}),
        });
        return {
          outcome: 'downloaded',
          blobSize: typedBlob.size,
          method: 'capacitor_filesystem',
          savedLocation: `Documents/${filename}`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          outcome: 'failed',
          blobSize: typedBlob.size,
          errorDetail: `Device storage save failed: ${msg}. Try using Share instead to save to Files or Drive.`,
        };
      }
    }
    return triggerWebLocalDownload(typedBlob, filename, lastError);
  }

  const missingSharePlugins = getMissingNativeExportPlugins(capStatus, [
    'Filesystem',
    'Share',
  ]);
  if (missingSharePlugins.length > 0) {
    lastError = formatMissingNativePluginsError(capStatus, missingSharePlugins);
  }

  // 1. Native Capacitor Filesystem + Share (Android / iOS APK)
  if (legacyFilesystem && legacyShare) {
    let wroteCacheFile = false;
    try {
      const base64 = await blobToBase64(typedBlob);
      if (!base64) {
        return {
          outcome: 'failed',
          blobSize: typedBlob.size,
          errorDetail: 'Failed to encode file data for sharing.',
        };
      }
      const written = await legacyFilesystem.writeFile({
        path: filename,
        data: base64,
        directory: 'CACHE',
      });
      wroteCacheFile = true;
      await legacyShare.share({
        title,
        url: written.uri,
        dialogTitle: title,
      });

      return {
        outcome: 'shared',
        blobSize: typedBlob.size,
        method: 'capacitor_share',
        sharedFilename: filename,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/cancel|abort|dismiss/i.test(msg)) {
        return { outcome: 'cancelled', blobSize: typedBlob.size };
      }
      lastError = `Native share failed: ${msg}`;
    } finally {
      if (wroteCacheFile) {
        // Delay cache cleanup so Android target apps (Files, Drive, Gmail) finish reading the URI
        setTimeout(() => {
          void legacyFilesystem.deleteFile?.({
            path: filename,
            directory: 'CACHE',
          }).catch(() => {});
        }, 60_000);
      }
    }
  }

  // 2. Web Share API with File (with .json -> .txt canShare fallback for Android WebView / Chrome)
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const shareCandidates: Array<{ file: File; name: string }> = [
      {
        file: new File([typedBlob], filename, { type: mimeType }),
        name: filename,
      },
    ];
    if (/\.json$/i.test(filename)) {
      const txtFilename = filename.replace(/\.json$/i, '.txt');
      const txtBlob = new Blob([typedBlob], { type: 'text/plain' });
      shareCandidates.push({
        file: new File([txtBlob], txtFilename, { type: 'text/plain' }),
        name: txtFilename,
      });
    }

    for (const candidate of shareCandidates) {
      const canShareCandidate =
        typeof navigator.canShare === 'function'
          ? navigator.canShare({ files: [candidate.file] })
          : true;
      if (!canShareCandidate) {
        continue;
      }
      try {
        await navigator.share({
          title,
          files: [candidate.file],
        });
        return {
          outcome: 'shared',
          blobSize: typedBlob.size,
          method: 'web_share',
          sharedFilename: candidate.name,
        };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { outcome: 'cancelled', blobSize: typedBlob.size };
        }
        const msg = err instanceof Error ? err.message : String(err);
        lastError = lastError ?? `Web share failed: ${msg}`;
      }
    }

    if (!lastError) {
      lastError =
        'System Share does not support sharing this file type in this browser. Use Download Locally instead.';
    }
  }

  if (mode === 'share') {
    return {
      outcome: 'failed',
      blobSize: typedBlob.size,
      missingNativePlugins:
        missingSharePlugins.length > 0 ? missingSharePlugins : undefined,
      errorDetail:
        lastError ??
        'System Share is not supported in this browser. Use Download Locally to save the file directly.',
    };
  }

  if (capStatus.isNative || legacyFilesystem) {
    return {
      outcome: 'failed',
      blobSize: typedBlob.size,
      missingNativePlugins:
        missingSharePlugins.length > 0 ? missingSharePlugins : undefined,
      errorDetail: lastError ?? 'Could not share file on this device.',
    };
  }

  // 3 & 4. Auto fallback to local download on Android WebView (without native plugins) or browser
  return triggerWebLocalDownload(typedBlob, filename, lastError);
}

export interface EncryptedVaultBackupPayload {
  app: 'IntervalLog';
  version: 1;
  exportedAt: string;
  salt: string;
  iv: string;
  ciphertext: string;
}

export function buildEncryptedVaultBackupJson(
  envelope: EncryptedVaultEnvelope
): string {
  const payload: EncryptedVaultBackupPayload = {
    app: 'IntervalLog',
    version: 1,
    exportedAt: new Date().toISOString(),
    salt: envelope.salt,
    iv: envelope.iv,
    ciphertext: envelope.ciphertext,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseEncryptedVaultBackup(
  rawJson: string
): EncryptedVaultEnvelope | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<EncryptedVaultBackupPayload>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof parsed.salt !== 'string' ||
      typeof parsed.iv !== 'string' ||
      typeof parsed.ciphertext !== 'string'
    ) {
      return null;
    }
    const salt = parsed.salt.trim();
    const iv = parsed.iv.trim();
    const ciphertext = parsed.ciphertext.trim();
    if (!salt || !iv || !ciphertext) {
      return null;
    }
    // Validate base64 strings
    atob(salt);
    atob(iv);
    atob(ciphertext);
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      salt,
      iv,
      ciphertext,
    };
  } catch {
    return null;
  }
}

export async function exportEncryptedVaultBackupFile(
  envelope: EncryptedVaultEnvelope,
  filename: string,
  mode: ExportDeliveryMode = 'auto'
): Promise<SaveFileResult> {
  if (
    !envelope ||
    !envelope.salt?.trim() ||
    !envelope.iv?.trim() ||
    !envelope.ciphertext?.trim()
  ) {
    return {
      outcome: 'failed',
      blobSize: 0,
      errorDetail: 'Encrypted vault payload is empty or incomplete.',
    };
  }
  const jsonContent = buildEncryptedVaultBackupJson(envelope);
  const blob = new Blob([jsonContent], { type: 'application/json' });
  return saveOrShareFile(blob, filename, 'Interval Log — Encrypted Vault Backup', mode);
}

export interface PlainVaultBackupPayload {
  app: 'IntervalLog';
  format: 'plain_vault_json';
  version: 1;
  encrypted: false;
  exportedAt: string;
  vault: AppVaultData;
}

export function buildPlainVaultBackupJson(vault: AppVaultData): string {
  const normalizedVault = normalizeVaultSchedulesOnRead(vault);
  const payload: PlainVaultBackupPayload = {
    app: 'IntervalLog',
    format: 'plain_vault_json',
    version: 1,
    encrypted: false,
    exportedAt: new Date().toISOString(),
    vault: normalizedVault,
  };
  return JSON.stringify(payload, null, 2);
}

export async function exportPlainVaultBackupFile(
  vault: AppVaultData,
  filename: string,
  mode: ExportDeliveryMode = 'auto'
): Promise<SaveFileResult> {
  if (!vault || typeof vault.logs !== 'object' || vault.logs === null) {
    return {
      outcome: 'failed',
      blobSize: 0,
      errorDetail: 'Vault data is empty or incomplete.',
    };
  }
  const jsonContent = buildPlainVaultBackupJson(vault);
  const blob = new Blob([jsonContent], { type: 'application/json' });
  return saveOrShareFile(
    blob,
    filename,
    'Interval Log — Vault Backup (Unencrypted JSON)',
    mode
  );
}

export type ParsedVaultBackupResult =
  | { kind: 'encrypted'; envelope: EncryptedVaultEnvelope }
  | { kind: 'plain'; data: AppVaultData }
  | null;

export function parseVaultBackup(rawJson: string): ParsedVaultBackupResult {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown> | null;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }

    const hasAnyEncryptedField =
      'salt' in parsed || 'iv' in parsed || 'ciphertext' in parsed;
    if (hasAnyEncryptedField) {
      const envelope = parseEncryptedVaultBackup(rawJson);
      return envelope ? { kind: 'encrypted', envelope } : null;
    }

    let candidate: Record<string, unknown> | null = null;
    if (
      parsed.app === 'IntervalLog' &&
      typeof parsed.vault === 'object' &&
      parsed.vault !== null &&
      !Array.isArray(parsed.vault)
    ) {
      candidate = parsed.vault as Record<string, unknown>;
    } else if (
      typeof parsed.logs === 'object' &&
      parsed.logs !== null &&
      !Array.isArray(parsed.logs) &&
      Array.isArray(parsed.reminders)
    ) {
      candidate = parsed;
    }

    if (!candidate) return null;

    if (
      typeof candidate.logs !== 'object' ||
      candidate.logs === null ||
      Array.isArray(candidate.logs) ||
      !Array.isArray(candidate.reminders)
    ) {
      return null;
    }
    if (candidate.savedRegimen !== undefined && !Array.isArray(candidate.savedRegimen)) {
      return null;
    }

    const candidateVault: AppVaultData = {
      ...(candidate as unknown as AppVaultData),
      version:
        typeof candidate.version === 'number' && Number.isFinite(candidate.version)
          ? candidate.version
          : 1,
      aliasIdentifier:
        typeof candidate.aliasIdentifier === 'string' ? candidate.aliasIdentifier : '',
      discreetNotificationText:
        typeof candidate.discreetNotificationText === 'string' &&
        candidate.discreetNotificationText.trim().length > 0
          ? candidate.discreetNotificationText
          : 'Health check-in reminder',
      preferredWeightUnit: candidate.preferredWeightUnit === 'kg' ? 'kg' : 'lbs',
      updatedAt:
        typeof candidate.updatedAt === 'string' && candidate.updatedAt.trim().length > 0
          ? candidate.updatedAt
          : new Date().toISOString(),
    };

    return {
      kind: 'plain',
      data: normalizeVaultSchedulesOnRead(candidateVault),
    };
  } catch {
    return null;
  }
}

/**
 * Renders a crisp high-DPI 90-day horizontal timeline chart onto an offscreen canvas:
 * - Shaded Luteal Phases (PMDD pre-bleed)
 * - Shaded Post-Bleed Windows (1-5 days immediately post-bleed)
 * - Bleeding (mL) bars
 * - Pain (0-10) line
 * - DRSP Mood (1-6) line
 */
export function renderTimelineChartDataUrl(
  annotatedDays: AnnotatedDay[],
  accentHex = '#4A7C59'
): string {
  const slice = annotatedDays.slice(-90);
  const width = 1200;
  const height = 390;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const padLeft = 58;
  const padRight = 56;
  const padTop = 48;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  // Title & Legend
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
  ctx.fillText('90-Day Cycle, Bleeding, Pain & DRSP Mood Timeline', padLeft, 24);

  const legendItems = [
    { color: 'rgba(107, 91, 149, 0.22)', label: 'Luteal (PMDD)', box: true },
    { color: 'rgba(217, 119, 6, 0.22)', label: 'Post-Bleed', box: true },
    { color: accentHex, label: 'Bleed (mL)', box: true },
    { color: '#B8534B', label: 'Pain (0-10)', box: false },
    { color: '#2B6CB0', label: 'DRSP (1-6)', box: false },
  ];

  let lx = 525;
  ctx.font = '11.5px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
  for (const item of legendItems) {
    if (item.box) {
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, 12, 13, 12);
      ctx.strokeStyle = '#D1D5DB';
      ctx.strokeRect(lx, 12, 13, 12);
    } else {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx, 18);
      ctx.lineTo(lx + 14, 18);
      ctx.stroke();
    }
    ctx.fillStyle = '#374151';
    ctx.fillText(item.label, lx + 18, 22);
    lx += ctx.measureText(item.label).width + 32;
  }

  if (slice.length === 0) {
    ctx.fillStyle = '#6B7280';
    ctx.font = '14px sans-serif';
    ctx.fillText('No logged data available for chart.', padLeft, padTop + plotH / 2);
    return canvas.toDataURL('image/png');
  }

  const maxBleed = Math.max(80, ...slice.map((d) => d.bleedMl));
  const stepX = plotW / Math.max(1, slice.length);

  // Gridlines
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padTop + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + plotW, y);
    ctx.stroke();

    const painTick = Math.round(10 - (10 * i) / 4);
    ctx.fillStyle = '#6B7280';
    ctx.font = '11px monospace';
    ctx.fillText(String(painTick), 24, y + 4);

    const bleedTick = Math.round(maxBleed - (maxBleed * i) / 4);
    ctx.fillText(`${bleedTick}mL`, padLeft + plotW + 6, y + 4);
  }

  ctx.fillStyle = '#4B5563';
  ctx.font = '10px sans-serif';
  ctx.fillText('Pain/DRSP', 4, padTop - 10);
  ctx.fillText('Bleed mL', padLeft + plotW + 4, padTop - 10);

  // 1a. Shaded Luteal Phases (Pre-bleed PMDD window)
  ctx.fillStyle = 'rgba(107, 91, 149, 0.14)';
  slice.forEach((day, idx) => {
    if (day.phase === 'Luteal') {
      const x = padLeft + idx * stepX;
      ctx.fillRect(x, padTop, Math.ceil(stepX), plotH);
    }
  });

  // 1b. Shaded Post-Bleed Windows (5 days immediately post-bleed)
  ctx.fillStyle = 'rgba(217, 119, 6, 0.17)';
  slice.forEach((day, idx) => {
    if (day.isPostBleedWindow) {
      const x = padLeft + idx * stepX;
      ctx.fillRect(x, padTop, Math.ceil(stepX), plotH);
      ctx.fillStyle = 'rgba(217, 119, 6, 0.65)';
      ctx.fillRect(x, padTop, Math.ceil(stepX), 4);
      ctx.fillStyle = 'rgba(217, 119, 6, 0.17)';
    }
  });

  // 2. Bleeding Bars
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.72;
  slice.forEach((day, idx) => {
    if (day.bleedMl > 0) {
      const barH = (day.bleedMl / maxBleed) * plotH;
      const x = padLeft + idx * stepX + 1;
      const barW = Math.max(2, stepX - 2);
      ctx.fillRect(x, padTop + plotH - barH, barW, barH);
    }
  });
  ctx.globalAlpha = 1;

  // 3. Pain Line (0-10)
  ctx.strokeStyle = '#B8534B';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  slice.forEach((day, idx) => {
    const x = padLeft + idx * stepX + stepX / 2;
    const y = padTop + plotH - (day.log.pain.severity / 10) * plotH;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // 4. DRSP Mood Line (1-6)
  ctx.strokeStyle = '#2B6CB0';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  slice.forEach((day, idx) => {
    const x = padLeft + idx * stepX + stepX / 2;
    const norm = Math.max(0, Math.min(1, (day.drspMean - 1) / 5));
    const y = padTop + plotH - norm * plotH;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Plot border
  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = 1;
  ctx.strokeRect(padLeft, padTop, plotW, plotH);

  // X-axis date ticks
  const tickCount = Math.min(8, slice.length);
  ctx.fillStyle = '#4B5563';
  ctx.font = '11px monospace';
  for (let t = 0; t < tickCount; t++) {
    const idx = Math.min(
      slice.length - 1,
      Math.round((t * (slice.length - 1)) / Math.max(1, tickCount - 1))
    );
    const x = padLeft + idx * stepX;
    const label = slice[idx].date.slice(5);
    ctx.fillText(label, Math.min(x, width - padRight - 36), padTop + plotH + 20);
  }

  return canvas.toDataURL('image/png');
}

export function getSafetyNoteLogs(logs: AppVaultData['logs']) {
  return Object.values(logs)
    .filter(
      (log) =>
        Boolean(log.clinicianSafetyFlag) ||
        (log.clinicianSafetyTags?.length ?? 0) > 0 ||
        (log.clinicianSafetyNote?.trim().length ?? 0) > 0
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

export type PdfPaperSize = 'a4' | 'letter';
export type PdfLayoutDensity = 'detailed' | 'summary';

export interface PdfExportOptions {
  paperSize?: PdfPaperSize;
  layoutDensity?: PdfLayoutDensity;
  includeTimelineChart?: boolean;
  includeTimestampedDoses?: boolean;
  includeJournalNotes?: boolean;
  includeClinicPrepQuestions?: boolean;
  includeSafetyNotes?: boolean;
  customIdentifier?: string;
  patientNotesHeading?: string;
  patientVisitNote?: string;
  clinicPrepItems?: ClinicPrepChecklistItem[];
}

function parseAccentHexRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      Number.parseInt(clean.slice(0, 2), 16),
      Number.parseInt(clean.slice(2, 4), 16),
      Number.parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [74, 124, 89];
}

export function generateEncryptedPdfBlob(
  report: ClinicalInsightsReport,
  vault: AppVaultData,
  password: string,
  accentHex: string,
  optionsOrIncludeSafetyNotes: boolean | PdfExportOptions = false
): Blob {
  const opts: PdfExportOptions =
    typeof optionsOrIncludeSafetyNotes === 'boolean'
      ? { includeSafetyNotes: optionsOrIncludeSafetyNotes }
      : (optionsOrIncludeSafetyNotes ?? {});

  const paperSize: PdfPaperSize = opts.paperSize === 'letter' ? 'letter' : 'a4';
  const layoutDensity: PdfLayoutDensity = opts.layoutDensity === 'summary' ? 'summary' : 'detailed';
  const isCompact = layoutDensity === 'summary';
  const includeTimelineChart = opts.includeTimelineChart ?? true;
  const includeTimestampedDoses =
    opts.includeTimestampedDoses ?? (layoutDensity === 'detailed');
  const includeJournalNotes =
    opts.includeJournalNotes ?? (layoutDensity === 'detailed');
  const includeClinicPrepQuestions = opts.includeClinicPrepQuestions ?? false;
  const includeSafetyNotes = opts.includeSafetyNotes ?? false;
  const customPatientNote = (opts.patientVisitNote ?? '').trim();
  const customPatientHeading =
    (opts.patientNotesHeading ?? '').trim() || 'Patient Visit Note & Appointment Goals';
  const [accentR, accentG, accentB] = parseAccentHexRgb(accentHex);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: paperSize,
    encryption: {
      userPassword: password,
      ownerPassword: `${password}_owner_il`,
      userPermissions: ['print', 'copy'],
    },
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = isCompact ? 12 : 14;
  let y = isCompact ? 14 : 16;
  let sectionNum = 1;

  // Pre-calculate Page 1 bottom footnote dimensions so Page 1 content never overlaps it
  const methodologyTitle = 'Clinical Reference Methodology';
  const methodologyBody =
    'Clinical thresholds aligned with FIGO AUB / PALM-COEIN & menstrual parameter guidelines, DSM-5 / DRSP criteria (PMDD), ACOG/ESHRE symptom clusters (Endometriosis/Adenomyosis), 2026 International PMOS (formerly PCOS) criteria, ICHD-3 (Catamenial Migraine), and SF-MPQ / WPI pain standards. For clinical review only; not a standalone medical diagnosis.';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  const methodologyLines = doc.splitTextToSize(
    methodologyBody,
    pageW - margin * 2
  ) as string[];
  const footnoteHeight = 4.2 + methodologyLines.length * 3.1;
  const footnoteTopY = pageH - 9 - footnoteHeight;
  const page1MaxY = footnoteTopY - 5;
  const subPageMaxY = pageH - 14;
  const currentMaxY = () => (doc.getNumberOfPages() === 1 ? page1MaxY : subPageMaxY);

  // Header
  doc.setFillColor(248, 249, 250);
  doc.rect(margin, y - 5, pageW - margin * 2, 22, 'F');
  doc.setDrawColor(210, 214, 220);
  doc.rect(margin, y - 5, pageW - margin * 2, 22, 'S');
  doc.setFillColor(accentR, accentG, accentB);
  doc.rect(margin, y - 5, 1.8, 22, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isCompact ? 13 : 14);
  doc.setTextColor(17, 24, 39);
  doc.text('Interval Log — Clinical Cycle & Symptom Report', margin + 5, y + 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isCompact ? 9 : 9.5);
  doc.setTextColor(75, 85, 99);
  const rawIdentifier =
    opts.customIdentifier !== undefined ? opts.customIdentifier : vault.aliasIdentifier;
  const aliasText = rawIdentifier.trim() || 'Not specified';
  const dateRangeText =
    report.dateRangeStart && report.dateRangeEnd
      ? `${report.dateRangeStart} to ${report.dateRangeEnd}`
      : 'No logs recorded';
  doc.text(`Identifier: ${aliasText}`, margin + 5, y + 9);
  doc.text(
    `Date Range: ${dateRangeText} (${report.totalDaysLogged} logged days)`,
    margin + 5,
    y + 14
  );
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`, pageW - margin - 42, y + 9);

  y += isCompact ? 22 : 24;

  // Optional Custom Patient Visit Note Callout (top of report for immediate clinician visibility)
  if (customPatientNote) {
    const paragraphs = customPatientNote
      .split(/\r?\n/)
      .map((p) => p.trim())
      .filter((p, idx, arr) => p.length > 0 || (idx > 0 && idx < arr.length - 1));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isCompact ? 8.3 : 8.8);
    const wrappedParagraphs = paragraphs.map((p) =>
      p.length > 0 ? (doc.splitTextToSize(p, pageW - margin * 2 - 10) as string[]) : ['']
    );
    const noteLineH = isCompact ? 3.9 : 4.2;
    const totalNoteLines = wrappedParagraphs.reduce((sum, lines) => sum + lines.length, 0);
    const noteBoxH = Math.max(15, 10 + totalNoteLines * noteLineH + 3);

    if (y + Math.min(noteBoxH, 28) > currentMaxY()) {
      doc.addPage();
      y = 16;
    }

    const renderNoteChunk = (
      chunkLines: string[],
      isContinuation: boolean
    ) => {
      const boxH = 9.5 + chunkLines.length * noteLineH + 3;
      doc.setFillColor(246, 249, 247);
      doc.setDrawColor(200, 210, 204);
      doc.rect(margin, y, pageW - margin * 2, boxH, 'FD');
      doc.setFillColor(accentR, accentG, accentB);
      doc.rect(margin, y, 1.8, boxH, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isCompact ? 9.2 : 9.8);
      doc.setTextColor(17, 24, 39);
      doc.text(
        isContinuation ? `${customPatientHeading} (cont.)` : customPatientHeading,
        margin + 4.5,
        y + 5.5
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isCompact ? 8.3 : 8.8);
      doc.setTextColor(31, 41, 55);
      let ny = y + 10;
      for (const line of chunkLines) {
        if (line) {
          doc.text(line, margin + 4.5, ny);
        }
        ny += noteLineH;
      }
      y += boxH + (isCompact ? 4 : 5.5);
    };

    const flatLines = wrappedParagraphs.flat();
    let idx = 0;
    let firstChunk = true;
    while (idx < flatLines.length) {
      const availH = currentMaxY() - y - 13;
      const maxLines = Math.max(1, Math.floor(availH / noteLineH));
      const slice = flatLines.slice(idx, idx + maxLines);
      renderNoteChunk(slice, !firstChunk);
      idx += slice.length;
      firstChunk = false;
      if (idx < flatLines.length) {
        doc.addPage();
        y = 16;
      }
    }
  }

  // Cycle Statistics Box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isCompact ? 10.2 : 11);
  doc.setTextColor(17, 24, 39);
  doc.text(`${sectionNum++}. Cycle, Bleeding & Breakthrough Summary`, margin, y);
  y += isCompact ? 3.5 : 4;

  const statsRows = [
    [
      'Cycles Detected',
      `${report.totalCyclesDetected} (${report.completedCyclesCount} completed)`,
      'Avg Cycle Length',
      report.avgCycleLengthDays !== null ? `${report.avgCycleLengthDays} days` : 'Insufficient data',
    ],
    [
      'Cycle Variation',
      report.cycleVariationDays !== null ? `${report.cycleVariationDays} days` : 'N/A',
      'Avg Bleed Duration',
      report.avgBleedDurationDays !== null
        ? `${report.avgBleedDurationDays} days (max ${report.maxBleedDurationDays}d)`
        : 'N/A',
    ],
    [
      'Avg Cycle Blood Loss',
      report.avgCycleBleedMl !== null
        ? `${report.avgCycleBleedMl} mL (max ${report.maxCycleBleedMl} mL)`
        : 'N/A',
      'Top Pelvic Pain Zones',
      report.topPainZones.length > 0
        ? report.topPainZones
            .slice(0, 2)
            .map((z) => `${PELVIC_ZONE_LABELS[z.zone]} (${z.count}d)`)
            .join(', ')
        : 'None reported',
    ],
    [
      'PRN Rescue Frequency',
      `${report.prnRescueDaysCount}d (${report.avgPrnRescueDaysPerCycle ?? 0}d/cycle)`,
      'Systemic Flare Days',
      report.systemicFlareDaysCount > 0
        ? `${report.systemicFlareDaysCount} days logged`
        : 'None logged',
    ],
  ];

  const statRowH = isCompact ? 7.2 : 8.2;
  const statTextOffsetY = isCompact ? 4.8 : 5.3;
  doc.setFontSize(isCompact ? 8.1 : 8.6);
  const colW = (pageW - margin * 2) / 4;
  for (const row of statsRows) {
    if (y + statRowH > currentMaxY()) {
      doc.addPage();
      y = 16;
    }
    doc.setDrawColor(229, 231, 235);
    doc.rect(margin, y, pageW - margin * 2, statRowH, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(75, 85, 99);
    doc.text(row[0], margin + 2, y + statTextOffsetY);
    doc.text(row[2], margin + colW * 2 + 2, y + statTextOffsetY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(17, 24, 39);
    doc.text(row[1], margin + colW + 2, y + statTextOffsetY, { maxWidth: colW - 3 });
    doc.text(row[3], margin + colW * 3 + 2, y + statTextOffsetY, { maxWidth: colW - 3 });
    y += statRowH;
  }

  // Full-width Bleeding Product Breakdown row in Section 1
  const totalLinersCount = report.annotatedDays.reduce(
    (sum, d) => sum + (d.log.bleeding.liners ?? 0),
    0
  );
  const totalRegPads = report.annotatedDays.reduce((s, d) => s + d.log.bleeding.padsRegular, 0);
  const totalSuperPads = report.annotatedDays.reduce((s, d) => s + d.log.bleeding.padsSuper, 0);
  const totalOvernightPads = report.annotatedDays.reduce(
    (s, d) => s + d.log.bleeding.padsOvernight,
    0
  );
  const totalTamponsCount = report.annotatedDays.reduce(
    (s, d) =>
      s +
      d.log.bleeding.tamponsLight +
      d.log.bleeding.tamponsRegular +
      d.log.bleeding.tamponsSuper +
      d.log.bleeding.tamponsSuperPlus,
    0
  );
  const totalCupMlCount = report.annotatedDays.reduce((s, d) => s + d.log.bleeding.cupDiscMl, 0);
  const totalReusLight = report.annotatedDays.reduce(
    (s, d) => s + (d.log.bleeding.reusablePadLight ?? 0),
    0
  );
  const totalReusRegular = report.annotatedDays.reduce(
    (s, d) => s + (d.log.bleeding.reusablePadRegular ?? 0),
    0
  );
  const totalReusHeavy = report.annotatedDays.reduce(
    (s, d) => s + (d.log.bleeding.reusablePadHeavy ?? 0),
    0
  );
  const totalUnderwearLight = report.annotatedDays.reduce(
    (s, d) => s + (d.log.bleeding.periodUnderwearLight ?? 0),
    0
  );
  const totalUnderwearHeavy = report.annotatedDays.reduce(
    (s, d) => s + (d.log.bleeding.periodUnderwearHeavy ?? 0),
    0
  );
  const totalPadsCount = totalRegPads + totalSuperPads + totalOvernightPads;
  const totalReusablePadsCount = totalReusLight + totalReusRegular + totalReusHeavy;
  const totalReusablePadsMl =
    totalReusLight * BLEED_ML_WEIGHTS.reusablePadLight +
    totalReusRegular * BLEED_ML_WEIGHTS.reusablePadRegular +
    totalReusHeavy * BLEED_ML_WEIGHTS.reusablePadHeavy;
  const totalUnderwearCount = totalUnderwearLight + totalUnderwearHeavy;
  const totalUnderwearMl =
    totalUnderwearLight * BLEED_ML_WEIGHTS.periodUnderwearLight +
    totalUnderwearHeavy * BLEED_ML_WEIGHTS.periodUnderwearHeavy;

  const breakdownParts: string[] = [];
  if (totalLinersCount > 0) {
    breakdownParts.push(
      `Liners: ${totalLinersCount} (${totalLinersCount * BLEED_ML_WEIGHTS.liners} mL)`
    );
  }
  if (totalPadsCount > 0) {
    breakdownParts.push(
      `Pads: ${totalPadsCount} (Reg ${totalRegPads}, Sup ${totalSuperPads}, Ovn ${totalOvernightPads})`
    );
  }
  if (totalTamponsCount > 0) {
    breakdownParts.push(`Tampons: ${totalTamponsCount}`);
  }
  if (totalCupMlCount > 0) {
    breakdownParts.push(`Cup/Disc: ${totalCupMlCount} mL`);
  }
  if (totalReusablePadsCount > 0) {
    breakdownParts.push(
      `Cloth Pads: ${totalReusablePadsCount} (Lt ${totalReusLight}, Reg ${totalReusRegular}, Hvy ${totalReusHeavy} · ${totalReusablePadsMl} mL)`
    );
  }
  if (totalUnderwearCount > 0) {
    breakdownParts.push(
      `Period Underwear: ${totalUnderwearCount} (Lt ${totalUnderwearLight}, Hvy ${totalUnderwearHeavy} · ${totalUnderwearMl} mL)`
    );
  }
  const breakdownSummary =
    breakdownParts.length > 0 ? breakdownParts.join(' · ') : 'No bleeding products logged';

  const breakdownLines = doc.splitTextToSize(
    breakdownSummary,
    colW * 3 - 4
  ) as string[];
  const breakdownRowH = Math.max(statRowH, breakdownLines.length * 3.8 + 4.0);
  if (y + breakdownRowH > currentMaxY()) {
    doc.addPage();
    y = 16;
  }

  doc.setDrawColor(229, 231, 235);
  doc.rect(margin, y, pageW - margin * 2, breakdownRowH, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(75, 85, 99);
  doc.text('Bleeding Breakdown', margin + 2, y + statTextOffsetY);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(17, 24, 39);
  doc.text(breakdownLines, margin + colW + 2, y + statTextOffsetY);
  y += breakdownRowH;

  // Full-width Unscheduled / Intermenstrual Bleeding row in Section 1
  const unscheduledSummary =
    report.unscheduledBleedDays.length > 0
      ? `${report.unscheduledBleedDays.length} ${
          report.unscheduledBleedDays.length === 1 ? 'day' : 'days'
        }: ${report.unscheduledBleedDays
          .map(
            (d) =>
              `${d.date} (${d.cycleDay !== null ? `CD ${d.cycleDay}` : 'Unassigned'}${
                d.bleedMl > 0 ? `, ${d.bleedMl} mL` : ''
              })`
          )
          .join(', ')}`
      : 'None logged';
  const unscheduledLines = doc.splitTextToSize(
    unscheduledSummary,
    colW * 3 - 4
  ) as string[];
  const unscheduledRowH = Math.max(statRowH, unscheduledLines.length * 3.8 + 4.0);
  if (y + unscheduledRowH > currentMaxY()) {
    doc.addPage();
    y = 16;
  }

  doc.setDrawColor(229, 231, 235);
  doc.rect(margin, y, pageW - margin * 2, unscheduledRowH, 'S');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(75, 85, 99);
  doc.text('Unscheduled Bleeds', margin + 2, y + statTextOffsetY);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(17, 24, 39);
  doc.text(unscheduledLines, margin + colW + 2, y + statTextOffsetY);
  y += unscheduledRowH;

  y += isCompact ? 4.5 : 6;

  // Flagged Clinical Thresholds Box
  if (y + 18 > currentMaxY()) {
    doc.addPage();
    y = 16;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isCompact ? 10.2 : 11);
  doc.setTextColor(17, 24, 39);
  doc.text(`${sectionNum++}. Flagged Clinical Thresholds`, margin, y);
  y += isCompact ? 3.5 : 4;

  const flags: string[] = [];
  if (report.isIrregularCycleFlag) {
    flags.push(
      `[FLAG] Cycle Regularity: Variation of ${report.cycleVariationDays} days (> 8 days FIGO threshold).`
    );
  }
  if (report.isProlongedBleedFlag) {
    flags.push(
      `[FLAG] Prolonged Bleeding: Episode up to ${report.maxBleedDurationDays} days (> 8 days).`
    );
  }
  if (report.isHmbFlag) {
    flags.push(`[FLAG] Heavy Menstrual Bleeding (HMB): ${report.hmbReason}.`);
  }
  if (report.isAubCombinedFlag) {
    flags.push(
      `[FLAG] Abnormal Uterine Bleeding (FIGO AUB-IMB / PALM-COEIN): Pattern consistent with Abnormal Uterine Bleeding — Heavy & Intermenstrual/Irregular (FIGO AUB-IMB; formerly termed menometrorrhagia) — recommend structural/endocrine evaluation (PALM-COEIN). (${report.aubHeavyReasons.join('; ')} + ${report.aubIrregularReasons.join('; ')}).`
    );
  }
  if (report.isPmosPatternFlag) {
    flags.push(
      `[FLAG] PMOS (formerly PCOS) Pattern Alert: Pattern consistent with ovulatory/metabolic dysfunction — evaluate for PMOS (formerly PCOS) (${report.pmosReasons.join('; ')}).`
    );
  }
  if (report.isAdenomyosisClusterFlag) {
    flags.push(
      `[FLAG] Adenomyosis Cluster Alert: Heavy Menstrual Bleeding paired with severe central/suprapubic pelvic pain (>= 7/10) and pelvic heaviness/bloating during bleeding across ${report.adenomyosisCyclesCount} cycle(s) — evaluate for adenomyosis.`
    );
  }
  if (report.isPerimenopauseVariabilityFlag) {
    flags.push(
      `[FLAG] Perimenopause / Cycle Variability Alert: ${report.perimenopauseReasons.join('; ')} — evaluate for perimenopausal cycle transition or luteal instability.`
    );
  }
  if (report.isCatamenialMigraineFlag) {
    flags.push(
      `[FLAG] Catamenial (Menstrual) Migraine Correlation: Migraine / headache flares logged within perimenstrual window (Days -2 to +3) across ${report.catamenialMigraineCyclesCount} cycles.`
    );
  }
  if (report.isPmddPatternFlag) {
    flags.push(
      `[FLAG] PMDD Luteal Pattern: Luteal DRSP >= 4.0 with >= 50% drop within 3 days of bleeding across ${report.pmddConsecutiveCycles} consecutive cycles.`
    );
  }
  if (report.isPostBleedPatternFlag) {
    const symptomNote =
      report.postBleedTopSymptoms.length > 0
        ? ` Symptoms: ${report.postBleedTopSymptoms.join(', ')}.`
        : '';
    flags.push(
      `[FLAG] Post-Bleed Flare Pattern: Days 1-5 after bleeding averaged ${report.postBleedAvgScore ?? 'N/A'}/6 (Mood ${report.postBleedAvgMoodScore ?? 'N/A'}/6, Physical ${report.postBleedAvgPhysicalScore ?? 'N/A'}/6) vs Mid-Follicular baseline ${report.postBleedBaselineScore ?? 'N/A'}/6 across ${report.postBleedConsecutiveCycles} consecutive cycles.${symptomNote} Consider evaluation for post-menstrual estrogen sensitivity or menstrual iron/ferritin depletion.`
    );
  } else if (report.postBleedAvgScore !== null) {
    flags.push(
      `[INFO] Post-Bleed Window (5d after flow ends): Avg severity ${report.postBleedAvgScore}/6 vs Mid-Follicular baseline ${report.postBleedBaselineScore ?? 'N/A'}/6.`
    );
  }
  if (report.isEndometriosisClusterFlag) {
    flags.push(
      `[FLAG] Endometriosis Symptom Cluster: ${report.endoHighPainDaysCount} days with pelvic pain >= 7/10 & impact >= 2, plus ${report.endoCyclicalSymptoms.join(', ')}.`
    );
  }
  if (
    report.systemicPhaseCorrelationNote ||
    report.topSystemicBodyZones.length > 0 ||
    report.topPainQualities.length > 0
  ) {
    const topStr = report.systemicTopFlares
      .slice(0, 3)
      .map((f) => `${SYSTEMIC_FLARE_LABELS[f.flare]} (${f.count}d)`)
      .join(', ');
    const zonesStr = report.topSystemicBodyZones
      .slice(0, 5)
      .map((z) => `${SYSTEMIC_BODY_ZONE_LABELS[z.zone]} (${z.count}d)`)
      .join(', ');
    const qualitiesStr = report.topPainQualities
      .slice(0, 5)
      .map((q) => `${PAIN_QUALITY_LABELS[q.quality]} (${q.count}d)`)
      .join(', ');

    const segments: string[] = [];
    if (report.systemicPhaseCorrelationNote) {
      segments.push(report.systemicPhaseCorrelationNote);
    }
    if (topStr) {
      segments.push(`Top flares: ${topStr}.`);
    }
    if (zonesStr) {
      segments.push(`WPI body locations: ${zonesStr}.`);
    }
    if (qualitiesStr) {
      segments.push(`Pain qualities (SF-MPQ): ${qualitiesStr}.`);
    }
    flags.push(`[NOTE] Systemic Pain & Flare Profile: ${segments.join(' ')}`);
  }
  if (report.weightSummary && report.weightSummary.totalEntries > 0) {
    const ws = report.weightSummary;
    const wSegments: string[] = [`${ws.totalEntries} logged entries.`];
    if (ws.latestWeightKg !== null) {
      wSegments.push(
        `Latest (${ws.latestDate}): ${ws.latestWeightKg.toFixed(1)} kg / ${kgToLbs(ws.latestWeightKg).toFixed(1)} lbs.`
      );
    }
    if (ws.rolling7DayAvgKg !== null && ws.totalEntries >= 2) {
      wSegments.push(
        `7d rolling avg: ${ws.rolling7DayAvgKg.toFixed(1)} kg / ${kgToLbs(ws.rolling7DayAvgKg).toFixed(1)} lbs.`
      );
    }
    if (ws.lutealDeltaKg !== null) {
      const sign = ws.lutealDeltaKg >= 0 ? '+' : '-';
      const absKg = Math.abs(ws.lutealDeltaKg);
      const absLbs = Math.abs(ws.lutealDeltaKg * 2.2046226218);
      wSegments.push(
        `Luteal vs. baseline shift: ${sign}${absKg.toFixed(1)} kg (${sign}${absLbs.toFixed(1)} lbs).`
      );
    }
    if (ws.bloatingFlareCorrelationNote) {
      wSegments.push(ws.bloatingFlareCorrelationNote);
    }
    flags.push(`[NOTE] Body Weight & Cycle Pattern Summary: ${wSegments.join(' ')}`);
  }
  if (flags.length === 0) {
    flags.push('No clinical threshold flags triggered in the currently logged interval.');
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isCompact ? 7.9 : 8.2);
  const flagLineH = isCompact ? 3.7 : 4.0;
  const wrappedFlags = flags.map(
    (flagText) => doc.splitTextToSize(flagText, pageW - margin * 2 - 6) as string[]
  );
  const totalLines = wrappedFlags.reduce((sum, lines) => sum + lines.length, 0);
  const boxHeight = Math.max(13, totalLines * flagLineH + wrappedFlags.length * 1.2 + 4.5);

  if (y + boxHeight > currentMaxY()) {
    doc.addPage();
    y = 16;
  }

  doc.setFillColor(250, 248, 246);
  doc.setDrawColor(200, 205, 212);
  doc.rect(margin, y, pageW - margin * 2, boxHeight, 'FD');

  doc.setTextColor(31, 41, 55);
  let fy = y + 4.5;
  for (const lines of wrappedFlags) {
    doc.text(lines, margin + 3, fy);
    fy += lines.length * flagLineH + 1.2;
  }

  y += boxHeight + (isCompact ? 4.5 : 6);

  // Embedded 90-day Chart (optional)
  if (includeTimelineChart) {
    const chartW = pageW - margin * 2;
    const chartH = (chartW * 390) / 1200;
    if (y + chartH + 12 > currentMaxY()) {
      doc.addPage();
      y = 16;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isCompact ? 10.2 : 11);
    doc.setTextColor(17, 24, 39);
    doc.text(
      `${sectionNum++}. 90-Day Symptom & Cycle Timeline (Luteal PMDD vs Post-Bleed)`,
      margin,
      y
    );
    y += 3;

    const chartUrl = renderTimelineChartDataUrl(report.annotatedDays, accentHex);
    doc.addImage(chartUrl, 'PNG', margin, y, chartW, chartH);
    y += chartH + (isCompact ? 5.5 : 8);
  }

  // Medication Efficacy Table
  if (y + 20 > currentMaxY()) {
    doc.addPage();
    y = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isCompact ? 10.2 : 11);
  doc.setTextColor(17, 24, 39);
  doc.text(`${sectionNum++}. Medications, Treatments & Symptom Relief`, margin, y);
  y += isCompact ? 3.5 : 4;

  if (report.medicationEfficacy.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(75, 85, 99);
    doc.text('No medications or treatments logged during this period.', margin, y + 4);
    y += 8;
  } else {
    const drawMedicationTableHeader = () => {
      doc.setFillColor(241, 243, 245);
      doc.setDrawColor(200, 205, 212);
      doc.rect(margin, y, pageW - margin * 2, 7.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(31, 41, 55);
      doc.text('Rank & Medication', margin + 2, y + 5);
      doc.text('Dosage(s)', margin + 62, y + 5);
      doc.text('Sched / AN', margin + 94, y + 5);
      doc.text('Relief Score & Breakdown', margin + 120, y + 5);
      y += 7.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(31, 41, 55);
    };

    drawMedicationTableHeader();

    for (const row of report.medicationEfficacy) {
      if (y + 7 > currentMaxY()) {
        doc.addPage();
        y = 18;
        drawMedicationTableHeader();
      }
      const scoreLabel =
        row.avgReliefScore !== null ? `${row.avgReliefScore}%` : 'Pending';
      const dosageCellText = row.dosages.join(', ') || '—';
      const dosageLines = doc.splitTextToSize(dosageCellText, 30) as string[];
      const rowHeight = Math.max(7, dosageLines.length * 3.5 + 3.2);
      if (y + rowHeight > currentMaxY()) {
        doc.addPage();
        y = 18;
        drawMedicationTableHeader();
      }
      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, y, pageW - margin * 2, rowHeight, 'S');
      doc.text(`#${row.reliefRank} ${row.name}`.slice(0, 30), margin + 2, y + 4.8);
      doc.text(dosageLines, margin + 62, y + 4.6);
      doc.text(`${row.dailyCount}S / ${row.prnCount}AN`, margin + 94, y + 4.8);
      doc.text(
        `${scoreLabel} (${row.yesCount}Y · ${row.partiallyCount}P · ${row.noCount}N · ${row.tooSoonCount}S)`,
        margin + 120,
        y + 4.8
      );
      y += rowHeight;
    }

    if (includeTimestampedDoses && report.timestampedDoses.length > 0) {
      y += 5;
      if (y + 14 > currentMaxY()) {
        doc.addPage();
        y = 16;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(17, 24, 39);
      doc.text('Grouped Treatment & Timestamped Dose Log', margin, y);
      y += 4.5;

      const reliefLabels: Record<string, string> = {
        yes: 'Helped',
        partially: 'Partial',
        no: 'No relief',
        too_soon: 'Pending',
      };

      type DoseGroupKey = 'prescriptions' | 'infusions' | 'supplements' | 'breakthrough';
      const groupDefs: { key: DoseGroupKey; title: string }[] = [
        { key: 'prescriptions', title: 'Prescriptions' },
        { key: 'infusions', title: 'Infusions & Injections' },
        { key: 'supplements', title: 'Vitamins & Supplements' },
        { key: 'breakthrough', title: 'Breakthrough / As-Needed (PRN) Doses' },
      ];

      const groupedByCat: Record<DoseGroupKey, typeof report.timestampedDoses> = {
        prescriptions: [],
        infusions: [],
        supplements: [],
        breakthrough: [],
      };

      for (const dose of report.timestampedDoses) {
        const resolvedCat = resolveTreatmentCategory({
          category: dose.category,
          isBreakthrough: dose.isBreakthrough,
          route: dose.route,
        });
        const resolvedRoute = resolveTreatmentRoute({
          route: dose.route,
          category: resolvedCat,
        });
        if (dose.isBreakthrough || resolvedCat === 'as_needed') {
          groupedByCat.breakthrough.push(dose);
        } else if (
          resolvedCat === 'infusion' ||
          resolvedRoute === 'infusion' ||
          resolvedRoute === 'injection'
        ) {
          groupedByCat.infusions.push(dose);
        } else if (resolvedCat === 'supplement') {
          groupedByCat.supplements.push(dose);
        } else {
          groupedByCat.prescriptions.push(dose);
        }
      }

      for (const grp of groupDefs) {
        const items = groupedByCat[grp.key];
        if (items.length === 0) continue;

        if (y + 10 > currentMaxY()) {
          doc.addPage();
          y = 18;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(55, 65, 81);
        doc.text(`${grp.title} (${items.length})`, margin + 2, y);
        y += 4;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.1);
        doc.setTextColor(31, 41, 55);

        for (const d of items) {
          const time24 = formatDoseTime24h(d.timestamp) || 'Time N/A';
          const formattedDose = formatDoseSummaryWithQuantity(d);
          const dosePart = formattedDose ? ` ${formattedDose}` : '';
          const routeLabel =
            TREATMENT_ROUTE_SHORT_LABELS[
              resolveTreatmentRoute({ route: d.route, category: d.category })
            ];
          const cadenceLabel =
            d.cadence && d.cadence !== 'daily' && d.cadence !== 'as_needed'
              ? ` · ${formatCadenceSummary(d.cadence, d.intervalDays, d.cycleDays, d.intervalHours)}`
              : '';
          const contextParts: string[] = [];
          if (d.cycleDay !== null) contextParts.push(`CD ${d.cycleDay}`);
          if (d.painSeverity > 0) contextParts.push(`Pelvic ${d.painSeverity}/10`);
          if (d.systemicSeverity > 0) contextParts.push(`Systemic ${d.systemicSeverity}/10`);
          const contextSuffix =
            contextParts.length > 0 ? ` [${contextParts.join(' · ')}]` : '';
          const reliefNote =
            d.relief !== 'too_soon' ? ` · Relief: ${reliefLabels[d.relief] ?? d.relief}` : '';

          const lineText = `${d.date} · ${time24} — ${d.medicationName}${dosePart} (${routeLabel}${cadenceLabel})${reliefNote}${contextSuffix}`;
          const wrapped = doc.splitTextToSize(lineText, pageW - margin * 2 - 8) as string[];
          if (y + wrapped.length * 4 > currentMaxY()) {
            doc.addPage();
            y = 18;
          }
          doc.text(wrapped, margin + 5, y);
          y += wrapped.length * 3.9 + 1;
        }
        y += 2;
      }

      // Daily effective dose totals (captures split-strength regimens such as 1×100mg + 2×100mg + 3×300mg = 1,200 mg)
      const dailyTotalLines: string[] = [];
      for (const day of report.annotatedDays) {
        if (!hasAnyLoggedData(day.log)) continue;
        const dayMeds = getNormalizedDayMedications(day.log);
        if (dayMeds.length === 0) continue;
        const totals = computeDailyMedicationTotals(dayMeds).filter(
          (t) => t.totalDoseLabel !== null && (t.doseCount > 1 || t.totalQuantity !== null)
        );
        if (totals.length === 0) continue;
        const parts = totals.map((t) => {
          const qtySuffix =
            t.totalQuantity !== null ? `Qty ${formatQuantityNumber(t.totalQuantity)}, ` : '';
          return `${t.name}: ${t.totalDoseLabel} (${qtySuffix}${t.doseCount} ${
            t.doseCount === 1 ? 'dose' : 'doses'
          })`;
        });
        dailyTotalLines.push(`${day.date} — ${parts.join(' · ')}`);
      }

      if (dailyTotalLines.length > 0) {
        if (y + 10 > currentMaxY()) {
          doc.addPage();
          y = 18;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(55, 65, 81);
        doc.text('Daily Effective Dose Totals', margin + 2, y);
        y += 4;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.1);
        doc.setTextColor(31, 41, 55);
        for (const line of dailyTotalLines) {
          const wrapped = doc.splitTextToSize(line, pageW - margin * 2 - 8) as string[];
          if (y + wrapped.length * 4 > currentMaxY()) {
            doc.addPage();
            y = 18;
          }
          doc.text(wrapped, margin + 5, y);
          y += wrapped.length * 3.9 + 1;
        }
        y += 2;
      }
    }
  }

  // Daily Clinical Journal Notes & Weight (optional, strictly logged dates with journal/weight entries)
  const journalEntries = includeJournalNotes
    ? report.annotatedDays.filter(
        (d) =>
          hasAnyLoggedData(d.log) &&
          ((d.log.journalNotes?.trim().length ?? 0) > 0 ||
            (typeof d.log.weightKg === 'number' && d.log.weightKg > 0))
      )
    : [];
  if (journalEntries.length > 0) {
    y += isCompact ? 4.5 : 6;
    if (y + 18 > currentMaxY()) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isCompact ? 10.2 : 11);
    doc.setTextColor(17, 24, 39);
    doc.text(`${sectionNum++}. Daily Clinical Journal Notes & Weight`, margin, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isCompact ? 8.1 : 8.5);
    for (const entry of journalEntries) {
      const noteText = (entry.log.journalNotes || '').trim().replace(/\s+/g, ' ');
      const weightText =
        typeof entry.log.weightKg === 'number' && entry.log.weightKg > 0
          ? `[Weight: ${entry.log.weightKg.toFixed(1)} kg / ${kgToLbs(entry.log.weightKg).toFixed(1)} lbs]`
          : '';
      const combinedText = [weightText, noteText].filter(Boolean).join(' ');
      const header = `${entry.date}${
        entry.cycleDay
          ? ` (Day ${entry.cycleDay} · ${entry.phase}${
              entry.isPostBleedWindow ? ' · Post-Bleed' : ''
            })`
          : ''
      }: `;
      const lines = doc.splitTextToSize(`${header}${combinedText}`, pageW - margin * 2 - 4) as string[];
      if (y + lines.length * 4.5 > currentMaxY()) {
        doc.addPage();
        y = 16;
      }
      doc.setTextColor(31, 41, 55);
      doc.text(lines, margin + 2, y);
      y += lines.length * 4.4 + 2;
    }
  }

  // Optional Clinic Visit Questions & Prep Checklist
  if (includeClinicPrepQuestions) {
    const prepList = (
      Array.isArray(opts.clinicPrepItems)
        ? opts.clinicPrepItems
        : resolveClinicPrepChecklist(vault.clinicPrepChecklist)
    ).filter((item) => item.text.trim().length > 0);
    if (prepList.length > 0) {
      y += isCompact ? 4.5 : 6;
      if (y + 18 > currentMaxY()) {
        doc.addPage();
        y = 16;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isCompact ? 10.2 : 11);
      doc.setTextColor(17, 24, 39);
      doc.text(`${sectionNum++}. Patient Clinic Visit Questions & Prep Checklist`, margin, y);
      y += 5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isCompact ? 8.1 : 8.5);
      doc.setTextColor(31, 41, 55);
      for (const item of prepList) {
        const prefix = item.checked ? '[x] ' : '[ ] ';
        const lines = doc.splitTextToSize(
          `${prefix}${item.text.trim()}`,
          pageW - margin * 2 - 4
        ) as string[];
        if (y + lines.length * 4.4 > currentMaxY()) {
          doc.addPage();
          y = 16;
        }
        doc.text(lines, margin + 2, y);
        y += lines.length * 4.3 + 1.6;
      }
    }
  }

  // Opt-in Confidential Patient-Flagged Notes for Clinician Review (only when explicitly checked)
  if (includeSafetyNotes) {
    const safetyEntries = getSafetyNoteLogs(vault.logs);
    if (safetyEntries.length > 0) {
      const annotatedByDate = new Map(report.annotatedDays.map((d) => [d.date, d]));
      const formattedItems = safetyEntries.map((entry) => {
        const ann = annotatedByDate.get(entry.date);
        const dateLabel = ann?.cycleDay
          ? `${entry.date} (Day ${ann.cycleDay} · ${ann.phase})`
          : entry.date;
        const tags = entry.clinicianSafetyTags ?? [];
        const noteText = (entry.clinicianSafetyNote ?? '').trim().replace(/\s+/g, ' ');
        const parts: string[] = [];
        if (tags.length > 0) parts.push(`Tags: ${tags.join(', ')}`);
        if (noteText) parts.push(noteText);
        if (parts.length === 0) parts.push('Flagged for private clinician discussion.');
        return `${dateLabel} — ${parts.join(' | ')}`;
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      const wrappedItems = formattedItems.map(
        (txt) => doc.splitTextToSize(txt, pageW - margin * 2 - 8) as string[]
      );
      const estimatedBoxH =
        11 +
        wrappedItems.reduce((sum, lines) => sum + lines.length * 4.2 + 2.2, 0) +
        4;

      y += 6;
      if (y + Math.min(estimatedBoxH, 34) > currentMaxY()) {
        doc.addPage();
        y = 16;
      }

      const boxStartY = y;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(17, 24, 39);
      doc.text('Confidential Patient-Flagged Notes for Clinician Review', margin + 3, y + 6);
      y += 10.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      doc.setTextColor(31, 41, 55);

      let segmentStartY = boxStartY;
      for (const lines of wrappedItems) {
        const entryH = lines.length * 4.2 + 2.2;
        if (y + entryH + 3 > currentMaxY()) {
          // Close box on current page and continue cleanly on next page
          doc.setDrawColor(180, 188, 198);
          doc.rect(margin, segmentStartY, pageW - margin * 2, y - segmentStartY + 2, 'S');
          doc.addPage();
          y = 16;
          segmentStartY = y;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10.5);
          doc.setTextColor(17, 24, 39);
          doc.text(
            'Confidential Patient-Flagged Notes for Clinician Review (cont.)',
            margin + 3,
            y + 6
          );
          y += 10.5;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.3);
          doc.setTextColor(31, 41, 55);
        }
        doc.text(lines, margin + 4, y);
        y += entryH;
      }

      doc.setDrawColor(180, 188, 198);
      doc.rect(margin, segmentStartY, pageW - margin * 2, y - segmentStartY + 2.5, 'S');
      y += 5;
    }
  }

  // Page 1 Clinical Reference Methodology Footnote & Page Numbers
  doc.setPage(1);
  doc.setDrawColor(215, 220, 226);
  doc.setLineWidth(0.3);
  doc.line(margin, footnoteTopY, pageW - margin, footnoteTopY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(75, 85, 99);
  doc.text(methodologyTitle, margin, footnoteTopY + 3.4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(107, 114, 128);
  doc.text(methodologyLines, margin, footnoteTopY + 6.8, { lineHeightFactor: 1.22 });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageW - margin,
      pageH - 4.5,
      { align: 'right' }
    );
  }

  return doc.output('blob');
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildStandardizedCsv(report: ClinicalInsightsReport): string {
  const headers = [
    'Date',
    'Cycle_Day',
    'Phase',
    'Bleed_mL',
    'Bleeding_Context',
    'Panty_Liners',
    'Reusable_Cloth_Pads',
    'Period_Underwear',
    'Bleeding_Breakdown',
    'Large_Clots',
    'Intermenstrual',
    'Postcoital',
    'Pain_0_10',
    'Pain_Zones',
    'Functional_Impact_0_3',
    'Bowel_Bladder_Pain',
    'Dyspareunia',
    'DRSP_Depression',
    'DRSP_Anxiety',
    'DRSP_MoodSwings',
    'DRSP_Irritability',
    'Medications',
    'Category',
    'Route',
    'Dose_Unit',
    'Dose_Quantity',
    'Timestamp',
    'Breakthrough_As_Needed',
    'Medication_Time',
    'Breakthrough_PRN',
    'Relief',
    'Journal_Notes',
    'Systemic_Pain_0_10',
    'Systemic_Flare_Types',
    'PRN_Rescue_Med_Count',
    'Post_Bleed_Window',
    'Post_Bleed_Symptoms',
    'Hormonal_Cycle_Clues',
    'Systemic_Body_Zones',
    'Pain_Qualities',
    'Weight_kg',
    'Weight_lbs',
    'Dose_Total_Per_Entry',
    'Medication_Daily_Totals',
  ];

  const lines = [headers.join(',')];
  const loggedDays = report.annotatedDays.filter((day) => hasAnyLoggedData(day.log));

  for (const day of loggedDays) {
    const { log } = day;
    const b = log.bleeding;
    const linersCount = b.liners ?? 0;
    const reusLight = b.reusablePadLight ?? 0;
    const reusReg = b.reusablePadRegular ?? 0;
    const reusHeavy = b.reusablePadHeavy ?? 0;
    const uwLight = b.periodUnderwearLight ?? 0;
    const uwHeavy = b.periodUnderwearHeavy ?? 0;
    const reusablePadsDayCount = reusLight + reusReg + reusHeavy;
    const periodUnderwearDayCount = uwLight + uwHeavy;
    const dayBreakdownParts: string[] = [];
    if (linersCount > 0) dayBreakdownParts.push(`Liners:${linersCount}`);
    if (b.padsRegular > 0) dayBreakdownParts.push(`RegPad:${b.padsRegular}`);
    if (b.padsSuper > 0) dayBreakdownParts.push(`SuperPad:${b.padsSuper}`);
    if (b.padsOvernight > 0) dayBreakdownParts.push(`OvernightPad:${b.padsOvernight}`);
    if (b.tamponsLight > 0) dayBreakdownParts.push(`LightTampon:${b.tamponsLight}`);
    if (b.tamponsRegular > 0) dayBreakdownParts.push(`RegTampon:${b.tamponsRegular}`);
    if (b.tamponsSuper > 0) dayBreakdownParts.push(`SuperTampon:${b.tamponsSuper}`);
    if (b.tamponsSuperPlus > 0) dayBreakdownParts.push(`SuperPlusTampon:${b.tamponsSuperPlus}`);
    if (b.cupDiscMl > 0) dayBreakdownParts.push(`CupDisc:${b.cupDiscMl}mL`);
    if (reusLight > 0) dayBreakdownParts.push(`ClothLinerLight:${reusLight}`);
    if (reusReg > 0) dayBreakdownParts.push(`ClothPadReg:${reusReg}`);
    if (reusHeavy > 0) dayBreakdownParts.push(`ClothPadHeavy:${reusHeavy}`);
    if (uwLight > 0) dayBreakdownParts.push(`UnderwearLight:${uwLight}`);
    if (uwHeavy > 0) dayBreakdownParts.push(`UnderwearHeavy:${uwHeavy}`);
    const dayBleedBreakdownStr = dayBreakdownParts.join('; ');
    const pelvicPins = log.pain.pelvicPainPins ?? [];
    const painZonesStr =
      pelvicPins.length > 0
        ? pelvicPins
            .map((pin) => {
              const code = pin.regionCode ?? pin.pelvicZone;
              const coord = `${pin.view}@(${Math.round(pin.x)},${Math.round(pin.y)})`;
              const qStr = pin.qualities.map((q) => PAIN_QUALITY_LABELS[q]).join(', ');
              const spreadStr =
                pin.radiates ?? pin.radiating ? 'Spreads / Travels' : '';
              const detail = [`${code} ${coord}`, qStr, spreadStr]
                .filter(Boolean)
                .join('; ');
              return `${pin.regionLabel} [${detail}]`;
            })
            .join('; ')
        : log.pain.zones.map((z) => PELVIC_ZONE_LABELS[z]).join('; ');
    const bowelBladder = log.pain.painfulBowelMovement || log.pain.painfulUrination;
    const normalizedMeds = getNormalizedDayMedications(log);
    const medsStr = normalizedMeds
      .map((m) => {
        const isBreakthrough = m.isBreakthrough === true || m.regimenType === 'prn';
        const reg = isBreakthrough ? ' [Breakthrough/As-Needed]' : ' [Scheduled]';
        const formattedDose = formatDoseSummaryWithQuantity(m);
        return formattedDose ? `${m.name} (${formattedDose})${reg}` : `${m.name}${reg}`;
      })
      .join('; ');
    const medCategoryStr = normalizedMeds
      .map((m) => TREATMENT_CATEGORY_LABELS[resolveTreatmentCategory(m)])
      .join('; ');
    const medRouteStr = normalizedMeds
      .map(
        (m) =>
          TREATMENT_ROUTE_SHORT_LABELS[
            resolveTreatmentRoute({ route: m.route, category: m.category })
          ]
      )
      .join('; ');
    const medDoseUnitStr = normalizedMeds
      .map((m) => m.dosageMg || (m.dosageAmount ? `${m.dosageAmount} ${m.dosageUnit ?? ''}`.trim() : 'Unrecorded'))
      .join('; ');
    const medQuantityStr = normalizedMeds
      .map((m) => {
        const qty = normalizeMedicationQuantity(m.quantity);
        return qty !== undefined ? formatQuantityNumber(qty) : 'Unrecorded';
      })
      .join('; ');
    const medDoseTotalPerEntryStr = normalizedMeds
      .map((m) => {
        const calc = computeEffectiveDoseTotal(m);
        return calc.totalDoseText ?? (calc.unitDoseText || 'Unrecorded');
      })
      .join('; ');
    const medDailyTotalsStr = computeDailyMedicationTotals(normalizedMeds)
      .map((row) => {
        const details: string[] = [];
        if (row.totalDoseLabel) details.push(row.totalDoseLabel);
        if (row.totalQuantity !== null) details.push(`Qty ${formatQuantityNumber(row.totalQuantity)}`);
        details.push(`${row.doseCount} ${row.doseCount === 1 ? 'dose' : 'doses'}`);
        return `${row.name}: ${details.join(', ')}`;
      })
      .join('; ');
    const medTimestampStr = normalizedMeds
      .map((m) => m.timestamp || formatDoseTime24h(m.timestamp) || 'Unrecorded')
      .join('; ');
    const medTimesStr = normalizedMeds
      .map((m) => formatDoseTime24h(m.timestamp) || 'Unrecorded')
      .join('; ');
    const medBreakthroughStr = normalizedMeds
      .map((m) => (m.isBreakthrough === true || m.regimenType === 'prn' ? 'Yes' : 'No'))
      .join('; ');
    const reliefStr = normalizedMeds.map((m) => m.relief).join('; ');
    const notesStr = (log.journalNotes ?? '').trim().replace(/\r?\n/g, ' ');
    const systemicPain = log.pain.systemicSeverity ?? 0;
    const systemicFlareStr = (log.pain.systemicFlares ?? [])
      .map((fl) => SYSTEMIC_FLARE_LABELS[fl])
      .join('; ');
    const prnCount = normalizedMeds.filter(
      (m) => m.isBreakthrough === true || m.regimenType === 'prn'
    ).length;
    const postBleedWindowStr = day.isPostBleedWindow ? 'Yes' : 'No';
    const postBleedSympList: string[] = [];
    if (log.pain.postBleedExhaustion) {
      postBleedSympList.push(POST_BLEED_SYMPTOM_LABELS.postBleedExhaustion);
    }
    if (log.pain.dizzinessLightheadedness) {
      postBleedSympList.push(POST_BLEED_SYMPTOM_LABELS.dizzinessLightheadedness);
    }
    if (log.pain.estrogenSurgeHeadache) {
      postBleedSympList.push(POST_BLEED_SYMPTOM_LABELS.estrogenSurgeHeadache);
    }
    const hormonalCluesStr = (log.hormonalClues ?? [])
      .map((c) => HORMONAL_CLUE_LABELS[c])
      .join('; ');
    const systemicPins = log.pain.systemicPainPins ?? [];
    const systemicBodyZonesStr =
      systemicPins.length > 0
        ? systemicPins
            .map((pin) => {
              const code = pin.regionCode ?? pin.wpiZone;
              const coord = `${pin.view}@(${Math.round(pin.x)},${Math.round(pin.y)})`;
              const qStr = pin.qualities.map((q) => PAIN_QUALITY_LABELS[q]).join(', ');
              const spreadStr =
                pin.radiates ?? pin.radiating ? 'Spreads / Travels' : '';
              const detail = [`${code} ${coord}`, qStr, spreadStr]
                .filter(Boolean)
                .join('; ');
              return `${pin.regionLabel} [${detail}]`;
            })
            .join('; ')
        : (log.pain.systemicPainZones ?? [])
            .map((z) => SYSTEMIC_BODY_ZONE_LABELS[z])
            .join('; ');
    const resolvedQualities = Array.from(
      new Set([
        ...(log.pain.painQualities ?? []),
        ...systemicPins.flatMap((pin) => pin.qualities),
        ...pelvicPins.flatMap((pin) => pin.qualities),
      ])
    );
    const painQualitiesStr = resolvedQualities
      .map((q) => PAIN_QUALITY_LABELS[q])
      .join('; ');

    const bleedingContextLabel =
      resolveBleedingContext(b) === 'intermenstrual' ? 'Between Cycles' : 'Period';
    const isIntermenstrualExport =
      resolveBleedingContext(b) === 'intermenstrual' || log.bleeding.intermenstrual;

    const row = [
      log.date,
      day.cycleDay ?? '',
      day.phase,
      day.bleedMl,
      bleedingContextLabel,
      linersCount,
      reusablePadsDayCount,
      periodUnderwearDayCount,
      dayBleedBreakdownStr,
      log.bleeding.largeClots ? 'Yes' : 'No',
      isIntermenstrualExport ? 'Yes' : 'No',
      log.bleeding.postcoital ? 'Yes' : 'No',
      log.pain.severity,
      painZonesStr,
      log.pain.functionalImpact,
      bowelBladder ? 'Yes' : 'No',
      log.pain.dyspareunia ? 'Yes' : 'No',
      log.mood.depression,
      log.mood.anxiety,
      log.mood.moodSwings,
      log.mood.irritability,
      medsStr,
      medCategoryStr,
      medRouteStr,
      medDoseUnitStr,
      medQuantityStr,
      medTimestampStr,
      medBreakthroughStr,
      medTimesStr,
      medBreakthroughStr,
      reliefStr,
      notesStr,
      systemicPain,
      systemicFlareStr,
      prnCount,
      postBleedWindowStr,
      postBleedSympList.join('; '),
      hormonalCluesStr,
      systemicBodyZonesStr,
      painQualitiesStr,
      typeof log.weightKg === 'number' && log.weightKg > 0 ? log.weightKg : '',
      typeof log.weightKg === 'number' && log.weightKg > 0 ? kgToLbs(log.weightKg) : '',
      medDoseTotalPerEntryStr,
      medDailyTotalsStr,
    ].map(escapeCsvCell);

    lines.push(row.join(','));
  }

  return lines.join('\n');
}

export async function generateEncryptedCsvZipBlob(
  report: ClinicalInsightsReport,
  password: string
): Promise<Blob> {
  const csvContent = buildStandardizedCsv(report);
  const blobWriter = new BlobWriter('application/zip');
  const zipWriter = new ZipWriter(blobWriter, {
    password,
    encryptionStrength: 3, // AES-256
  });
  await zipWriter.add('interval_log_clinical_data.csv', new TextReader(csvContent));
  return await zipWriter.close();
}
