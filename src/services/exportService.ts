import { jsPDF } from 'jspdf';
import { BlobWriter, TextReader, ZipWriter, configure } from '@zip.js/zip.js';
import {
  AnnotatedDay,
  AppVaultData,
  ClinicalInsightsReport,
  EncryptedVaultEnvelope,
} from '../types/health';
import {
  HORMONAL_CLUE_LABELS,
  PAIN_QUALITY_LABELS,
  PELVIC_ZONE_LABELS,
  POST_BLEED_SYMPTOM_LABELS,
  SYSTEMIC_BODY_ZONE_LABELS,
  SYSTEMIC_FLARE_LABELS,
} from './clinicalAnalytics';

configure({ useWebWorkers: false });

interface CapacitorFilesystemPlugin {
  writeFile(options: {
    path: string;
    data: string;
    directory?: string;
  }): Promise<{ uri: string }>;
  deleteFile?(options: {
    path: string;
    directory?: string;
  }): Promise<void>;
}

interface CapacitorSharePlugin {
  share(options: {
    title?: string;
    text?: string;
    url?: string;
    dialogTitle?: string;
  }): Promise<void>;
}

function getCapacitorPlugins(): {
  Filesystem?: CapacitorFilesystemPlugin;
  Share?: CapacitorSharePlugin;
} {
  if (typeof window === 'undefined') return {};
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: {
        Filesystem?: CapacitorFilesystemPlugin;
        Share?: CapacitorSharePlugin;
      };
    };
  }).Capacitor;

  const isNative =
    typeof cap?.isNativePlatform === 'function' ? cap.isNativePlatform() : false;
  if (!isNative) return {};
  return cap?.Plugins ?? {};
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function saveOrShareFile(
  blob: Blob,
  filename: string,
  title: string
): Promise<'shared' | 'downloaded'> {
  const { Filesystem, Share } = getCapacitorPlugins();

  if (Filesystem && Share) {
    try {
      const base64 = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: filename,
        data: base64,
        directory: 'CACHE',
      });
      try {
        await Share.share({
          title,
          url: written.uri,
          dialogTitle: title,
        });
      } finally {
        try {
          await Filesystem.deleteFile?.({
            path: filename,
            directory: 'CACHE',
          });
        } catch {
          // Ignore cache cleanup errors
        }
      }
      return 'shared';
    } catch {
      // Fall back to standard browser download
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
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
  filename: string
): Promise<'shared' | 'downloaded'> {
  const jsonContent = buildEncryptedVaultBackupJson(envelope);
  const blob = new Blob([jsonContent], { type: 'application/json' });
  return saveOrShareFile(
    blob,
    filename,
    'Interval Log — Encrypted Vault Backup'
  );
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

export function generateEncryptedPdfBlob(
  report: ClinicalInsightsReport,
  vault: AppVaultData,
  password: string,
  accentHex: string
): Blob {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    encryption: {
      userPassword: password,
      ownerPassword: `${password}_owner_il`,
      userPermissions: ['print', 'copy'],
    },
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = 16;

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

  // Header
  doc.setFillColor(248, 249, 250);
  doc.rect(margin, y - 5, pageW - margin * 2, 22, 'F');
  doc.setDrawColor(210, 214, 220);
  doc.rect(margin, y - 5, pageW - margin * 2, 22, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(17, 24, 39);
  doc.text('Interval Log — Clinical Cycle & Symptom Report', margin + 4, y + 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(75, 85, 99);
  const aliasText = vault.aliasIdentifier.trim() || 'Not specified';
  const dateRangeText =
    report.dateRangeStart && report.dateRangeEnd
      ? `${report.dateRangeStart} to ${report.dateRangeEnd}`
      : 'No logs recorded';
  doc.text(`Identifier: ${aliasText}`, margin + 4, y + 9);
  doc.text(
    `Date Range: ${dateRangeText} (${report.totalDaysLogged} logged days)`,
    margin + 4,
    y + 14
  );
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`, pageW - margin - 42, y + 9);

  y += 24;

  // Cycle Statistics Box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('1. Cycle, Bleeding & Breakthrough Summary', margin, y);
  y += 4;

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

  doc.setFontSize(8.6);
  const colW = (pageW - margin * 2) / 4;
  for (const row of statsRows) {
    doc.setDrawColor(229, 231, 235);
    doc.rect(margin, y, pageW - margin * 2, 8.2, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(75, 85, 99);
    doc.text(row[0], margin + 2, y + 5.3);
    doc.text(row[2], margin + colW * 2 + 2, y + 5.3);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(17, 24, 39);
    doc.text(row[1], margin + colW + 2, y + 5.3, { maxWidth: colW - 3 });
    doc.text(row[3], margin + colW * 3 + 2, y + 5.3, { maxWidth: colW - 3 });
    y += 8.2;
  }

  y += 6;

  // Flagged Clinical Thresholds Box (Page 1)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('2. Flagged Clinical Thresholds', margin, y);
  y += 4;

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
      `[FLAG] Abnormal Uterine Bleeding (FIGO AUB / PALM-COEIN): Pattern consistent with Abnormal Uterine Bleeding — Heavy & Intermenstrual/Irregular (FIGO AUB; formerly termed menometrorrhagia) — recommend structural/endocrine evaluation (PALM-COEIN). (${report.aubHeavyReasons.join('; ')} + ${report.aubIrregularReasons.join('; ')}).`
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
  if (flags.length === 0) {
    flags.push('No clinical threshold flags triggered in the currently logged interval.');
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  const wrappedFlags = flags.map(
    (flagText) => doc.splitTextToSize(flagText, pageW - margin * 2 - 6) as string[]
  );
  const totalLines = wrappedFlags.reduce((sum, lines) => sum + lines.length, 0);
  const boxHeight = Math.max(14, totalLines * 4.0 + wrappedFlags.length * 1.4 + 5);

  doc.setFillColor(250, 248, 246);
  doc.setDrawColor(200, 205, 212);
  doc.rect(margin, y, pageW - margin * 2, boxHeight, 'FD');

  doc.setTextColor(31, 41, 55);
  let fy = y + 4.8;
  for (const lines of wrappedFlags) {
    doc.text(lines, margin + 3, fy);
    fy += lines.length * 4.0 + 1.4;
  }

  y += boxHeight + 6;

  // Embedded 90-day Chart
  const chartW = pageW - margin * 2;
  const chartH = (chartW * 390) / 1200;
  const currentMaxY = () => (doc.getNumberOfPages() === 1 ? page1MaxY : 282);
  if (y + chartH + 14 > currentMaxY()) {
    doc.addPage();
    y = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('3. 90-Day Symptom & Cycle Timeline (Luteal PMDD vs Post-Bleed)', margin, y);
  y += 3;

  const chartUrl = renderTimelineChartDataUrl(report.annotatedDays, accentHex);
  doc.addImage(chartUrl, 'PNG', margin, y, chartW, chartH);
  y += chartH + 8;

  // Medication Efficacy Table
  if (y + 22 > currentMaxY()) {
    doc.addPage();
    y = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('4. Medication, Regimen & Symptom Relief Log', margin, y);
  y += 4;

  if (report.medicationEfficacy.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(75, 85, 99);
    doc.text('No medications logged during this period.', margin, y + 4);
    y += 8;
  } else {
    doc.setFillColor(241, 243, 245);
    doc.rect(margin, y, pageW - margin * 2, 7.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(31, 41, 55);
    doc.text('Medication', margin + 2, y + 5);
    doc.text('Dosage(s)', margin + 60, y + 5);
    doc.text('Daily / PRN', margin + 96, y + 5);
    doc.text('Relief (Yes / Part / No / Early)', margin + 124, y + 5);
    y += 7.5;

    doc.setFont('helvetica', 'normal');
    for (const row of report.medicationEfficacy.slice(0, 14)) {
      if (y + 7 > currentMaxY()) {
        doc.addPage();
        y = 18;
      }
      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, y, pageW - margin * 2, 7, 'S');
      doc.text(row.name.slice(0, 30), margin + 2, y + 4.8);
      doc.text((row.dosages.join(', ') || '—').slice(0, 18), margin + 60, y + 4.8);
      doc.text(`${row.dailyCount}D / ${row.prnCount}P`, margin + 96, y + 4.8);
      doc.text(
        `${row.yesCount} Yes · ${row.partiallyCount} Partial · ${row.noCount} No · ${row.tooSoonCount} Soon`,
        margin + 124,
        y + 4.8
      );
      y += 7;
    }
  }

  // 5. Daily Clinical Journal Notes
  const journalEntries = report.annotatedDays.filter(
    (d) => (d.log.journalNotes?.trim().length ?? 0) > 0
  );
  if (journalEntries.length > 0) {
    y += 6;
    if (y + 18 > currentMaxY()) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39);
    doc.text('5. Daily Clinical Journal Notes', margin, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    for (const entry of journalEntries) {
      const noteText = (entry.log.journalNotes || '').trim().replace(/\s+/g, ' ');
      const header = `${entry.date}${
        entry.cycleDay
          ? ` (Day ${entry.cycleDay} · ${entry.phase}${
              entry.isPostBleedWindow ? ' · Post-Bleed' : ''
            })`
          : ''
      }: `;
      const lines = doc.splitTextToSize(`${header}${noteText}`, pageW - margin * 2 - 4) as string[];
      if (y + lines.length * 4.5 > currentMaxY()) {
        doc.addPage();
        y = 18;
      }
      doc.setTextColor(31, 41, 55);
      doc.text(lines, margin + 2, y);
      y += lines.length * 4.4 + 2;
    }
  }

  // Page 1 Clinical Reference Methodology Footnote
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
  ];

  const lines = [headers.join(',')];

  for (const day of report.annotatedDays) {
    const { log } = day;
    const painZonesStr = log.pain.zones.map((z) => PELVIC_ZONE_LABELS[z]).join('; ');
    const bowelBladder = log.pain.painfulBowelMovement || log.pain.painfulUrination;
    const medsStr = log.medications
      .map((m) => {
        const reg = (m.regimenType ?? 'daily') === 'prn' ? ' [PRN]' : ' [Daily]';
        return m.dosageMg ? `${m.name} (${m.dosageMg} mg)${reg}` : `${m.name}${reg}`;
      })
      .join('; ');
    const reliefStr = log.medications.map((m) => m.relief).join('; ');
    const notesStr = (log.journalNotes ?? '').trim().replace(/\r?\n/g, ' ');
    const systemicPain = log.pain.systemicSeverity ?? 0;
    const systemicFlareStr = (log.pain.systemicFlares ?? [])
      .map((fl) => SYSTEMIC_FLARE_LABELS[fl])
      .join('; ');
    const prnCount = log.medications.filter((m) => m.regimenType === 'prn').length;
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
    const systemicBodyZonesStr = (log.pain.systemicPainZones ?? [])
      .map((z) => SYSTEMIC_BODY_ZONE_LABELS[z])
      .join('; ');
    const painQualitiesStr = (log.pain.painQualities ?? [])
      .map((q) => PAIN_QUALITY_LABELS[q])
      .join('; ');

    const row = [
      log.date,
      day.cycleDay ?? '',
      day.phase,
      day.bleedMl,
      log.bleeding.largeClots ? 'Yes' : 'No',
      log.bleeding.intermenstrual ? 'Yes' : 'No',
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
