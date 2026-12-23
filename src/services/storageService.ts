import {
  AppVaultData,
  DosageUnit,
  EncryptedVaultEnvelope,
  MedicationReminder,
  SavedRegimenItem,
  ScheduledDoseSlot,
  ThemePreference,
  TreatmentRoute,
} from '../types/health';
import { DEFAULT_THEME_PREFERENCE } from '../data/themes';

const VALID_DOSAGE_UNITS = new Set<DosageUnit>([
  'mg',
  'mcg',
  'g',
  'mL',
  'IU',
  'units',
  'patch',
  'gummy',
  'drops',
  'other',
]);

const VALID_TREATMENT_ROUTES = new Set<TreatmentRoute>([
  'oral_pill',
  'oral_liquid',
  'gummy',
  'oral',
  'inhaler',
  'injection',
  'infusion',
  'patch',
  'topical',
  'suppository',
  'other',
]);

function sanitizeOptionalQuantity(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return undefined;
  return Math.round(raw * 1000) / 1000;
}

function sanitizeOptionalString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function sanitizeOptionalDosageUnit(raw: unknown): DosageUnit | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (VALID_DOSAGE_UNITS.has(trimmed as DosageUnit)) return trimmed as DosageUnit;
  const lower = trimmed.toLowerCase();
  if (lower === 'gummy' || lower === 'gummies') return 'gummy';
  if (lower === 'ml') return 'mL';
  if (lower === 'iu') return 'IU';
  if (lower === 'patches') return 'patch';
  if (lower === 'drop') return 'drops';
  if (lower === 'unit') return 'units';
  return undefined;
}

function sanitizeOptionalTreatmentRoute(raw: unknown): TreatmentRoute | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (VALID_TREATMENT_ROUTES.has(trimmed as TreatmentRoute)) {
    return trimmed as TreatmentRoute;
  }
  const lower = trimmed.toLowerCase();
  if (lower === 'gummy' || lower === 'gummies' || lower === 'oral_gummy' || lower === 'chewable_gummy') {
    return 'gummy';
  }
  return 'other';
}

/**
 * Normalizes a legacy string time slot (e.g. "09:00") or partial ScheduledDoseSlot
 * without mutating the source object. Missing overrides inherit parent defaults on read.
 */
export function normalizeScheduledDoseSlot(
  slot: string | ScheduledDoseSlot | null | undefined,
  parent?: Partial<Pick<SavedRegimenItem, 'quantity' | 'dosageAmount' | 'dosageUnit' | 'dosageMg'>>
): ScheduledDoseSlot | null {
  if (typeof slot === 'string') {
    const time = slot.trim();
    if (!time) return null;
    return {
      time,
      quantity: sanitizeOptionalQuantity(parent?.quantity),
      doseAmount: sanitizeOptionalString(parent?.dosageAmount),
      doseUnit: sanitizeOptionalDosageUnit(parent?.dosageUnit),
      doseStrength: sanitizeOptionalString(parent?.dosageMg),
    };
  }
  if (!slot || typeof slot !== 'object') return null;
  const time = sanitizeOptionalString(slot.time);
  if (!time) return null;
  const quantity =
    sanitizeOptionalQuantity(slot.quantity) ?? sanitizeOptionalQuantity(parent?.quantity);
  const rawSlotDoseAmount = sanitizeOptionalString(slot.doseAmount);
  const rawSlotDoseUnit = sanitizeOptionalDosageUnit(slot.doseUnit);
  const rawSlotDoseStrength = sanitizeOptionalString(slot.doseStrength);
  const doseAmount = rawSlotDoseAmount ?? sanitizeOptionalString(parent?.dosageAmount);
  const doseUnit = rawSlotDoseUnit ?? sanitizeOptionalDosageUnit(parent?.dosageUnit);
  const composedFromSlotAmount = rawSlotDoseAmount
    ? doseUnit && doseUnit !== 'other'
      ? `${rawSlotDoseAmount} ${doseUnit}`
      : rawSlotDoseAmount
    : undefined;
  const doseStrength =
    rawSlotDoseStrength ?? composedFromSlotAmount ?? sanitizeOptionalString(parent?.dosageMg);
  const label = sanitizeOptionalString(slot.label);
  return {
    time,
    quantity,
    doseAmount,
    doseUnit,
    doseStrength,
    ...(label ? { label } : {}),
  };
}

/**
 * Returns normalized read-time view of a SavedRegimenItem's scheduleSlots,
 * converting any legacy HH:MM string entries into ScheduledDoseSlot objects
 * inheriting parent medication defaults.
 */
export function getNormalizedRegimenSlots(item: SavedRegimenItem): ScheduledDoseSlot[] {
  if (!Array.isArray(item.scheduleSlots) || item.scheduleSlots.length === 0) return [];
  const normalized: ScheduledDoseSlot[] = [];
  for (const raw of item.scheduleSlots) {
    const slot = normalizeScheduledDoseSlot(raw, item);
    if (slot) normalized.push(slot);
  }
  return normalized;
}

function sanitizeOptionalHHMM(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return undefined;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return undefined;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function parseHHMMTodayMs(hhmm: string): number {
  const [hh, mm] = hhmm.split(':').map(Number);
  const dt = new Date();
  dt.setHours(hh, mm, 0, 0);
  return dt.getTime();
}

function formatLocalHHMM(ms: number): string {
  const dt = new Date(ms);
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

/**
 * Non-destructively normalizes optional per-slot override fields and interval anchor metadata
 * on a MedicationReminder while preserving compatibility with v1.4.4/v1.4.5 vaults.
 * Anchor fallback order when anchorTimestampMs is missing on interval reminders:
 *   startTime (today local) -> lastTriggeredMs - intervalMinutes -> time (today local).
 */
export function normalizeReminderSlotOverrides(rem: MedicationReminder): MedicationReminder {
  const quantity = sanitizeOptionalQuantity(rem.quantity);
  const doseAmount = sanitizeOptionalString(rem.doseAmount);
  const doseUnit = sanitizeOptionalDosageUnit(rem.doseUnit);
  const doseStrength = sanitizeOptionalString(rem.doseStrength);

  const isInterval =
    rem.scheduleMode === 'interval' ||
    (rem.scheduleMode === undefined &&
      ((typeof rem.intervalMinutes === 'number' &&
        Number.isFinite(rem.intervalMinutes) &&
        rem.intervalMinutes > 0) ||
        (typeof rem.intervalHours === 'number' &&
          Number.isFinite(rem.intervalHours) &&
          rem.intervalHours > 0)));

  let intervalMinutes = rem.intervalMinutes;
  let intervalHours = rem.intervalHours;
  let startTime = rem.startTime;
  let anchorTimestampMs = rem.anchorTimestampMs;

  if (isInterval) {
    const rawMins =
      typeof rem.intervalMinutes === 'number' &&
      Number.isFinite(rem.intervalMinutes) &&
      rem.intervalMinutes > 0
        ? rem.intervalMinutes
        : typeof rem.intervalHours === 'number' &&
            Number.isFinite(rem.intervalHours) &&
            rem.intervalHours > 0
          ? rem.intervalHours * 60
          : 60;
    const clampedMins = Math.max(1, Math.min(10080, Math.round(rawMins)));
    intervalMinutes = clampedMins;
    intervalHours = Math.round((clampedMins / 60) * 100) / 100;

    const cleanStartTime = sanitizeOptionalHHMM(rem.startTime);
    const cleanTime = sanitizeOptionalHHMM(rem.time);
    const hasValidAnchor =
      typeof rem.anchorTimestampMs === 'number' && Number.isFinite(rem.anchorTimestampMs);

    if (hasValidAnchor) {
      anchorTimestampMs = rem.anchorTimestampMs;
      startTime = cleanStartTime ?? formatLocalHHMM(rem.anchorTimestampMs!);
    } else if (cleanStartTime) {
      anchorTimestampMs = parseHHMMTodayMs(cleanStartTime);
      startTime = cleanStartTime;
    } else if (
      typeof rem.lastTriggeredMs === 'number' &&
      Number.isFinite(rem.lastTriggeredMs)
    ) {
      anchorTimestampMs = rem.lastTriggeredMs - clampedMins * 60_000;
      startTime = formatLocalHHMM(anchorTimestampMs);
    } else if (cleanTime) {
      anchorTimestampMs = parseHHMMTodayMs(cleanTime);
      startTime = cleanTime;
    } else {
      startTime = undefined;
      anchorTimestampMs = undefined;
    }
  }

  if (
    quantity === rem.quantity &&
    doseAmount === rem.doseAmount &&
    doseUnit === rem.doseUnit &&
    doseStrength === rem.doseStrength &&
    intervalMinutes === rem.intervalMinutes &&
    intervalHours === rem.intervalHours &&
    startTime === rem.startTime &&
    anchorTimestampMs === rem.anchorTimestampMs
  ) {
    return rem;
  }
  return {
    ...rem,
    quantity,
    doseAmount,
    doseUnit,
    doseStrength,
    ...(isInterval
      ? {
          intervalMinutes,
          intervalHours,
          startTime,
          anchorTimestampMs,
        }
      : {}),
  };
}

/**
 * Read-time normalization for v1.4.4 -> v1.4.5 vault compatibility.
 * Preserves existing encrypted vault data without wiping or mutating missing fields.
 */
export function normalizeVaultSchedulesOnRead(data: AppVaultData): AppVaultData {
  const rawRegimen = Array.isArray(data.savedRegimen) ? data.savedRegimen : undefined;
  let regimenChanged = false;
  const savedRegimen = rawRegimen?.map((item) => {
    if (!item || typeof item !== 'object') return item;

    const normalizedRoute =
      item.route !== undefined ? sanitizeOptionalTreatmentRoute(item.route) : undefined;
    const normalizedUnit =
      item.dosageUnit !== undefined ? sanitizeOptionalDosageUnit(item.dosageUnit) : undefined;
    const routeChanged = item.route !== undefined && normalizedRoute !== item.route;
    const unitChanged =
      item.dosageUnit !== undefined &&
      normalizedUnit !== undefined &&
      normalizedUnit !== item.dosageUnit;

    let nextSlots = item.scheduleSlots;
    let slotsChanged = false;
    if (Array.isArray(item.scheduleSlots)) {
      const hasStringSlot = item.scheduleSlots.some((s) => typeof s === 'string');
      const hasAliasSlotUnit = item.scheduleSlots.some(
        (s) =>
          typeof s === 'object' &&
          s !== null &&
          s.doseUnit !== undefined &&
          sanitizeOptionalDosageUnit(s.doseUnit) !== undefined &&
          sanitizeOptionalDosageUnit(s.doseUnit) !== s.doseUnit
      );
      if (hasStringSlot || hasAliasSlotUnit) {
        slotsChanged = true;
        const normalizedSlots: ScheduledDoseSlot[] = [];
        for (const raw of item.scheduleSlots) {
          const slot = normalizeScheduledDoseSlot(raw);
          if (slot) normalizedSlots.push(slot);
        }
        nextSlots = normalizedSlots;
      }
    }

    if (!routeChanged && !unitChanged && !slotsChanged) return item;
    regimenChanged = true;
    return {
      ...item,
      ...(routeChanged ? { route: normalizedRoute } : {}),
      ...(unitChanged ? { dosageUnit: normalizedUnit } : {}),
      ...(slotsChanged ? { scheduleSlots: nextSlots } : {}),
    };
  });

  const rawReminders = Array.isArray(data.reminders) ? data.reminders : [];
  let remindersChanged = false;
  const reminders = rawReminders.map((rem) => {
    const next = normalizeReminderSlotOverrides(rem);
    if (next !== rem) remindersChanged = true;
    return next;
  });

  if (!regimenChanged && !remindersChanged) {
    return data;
  }
  return {
    ...data,
    ...(savedRegimen !== undefined ? { savedRegimen } : {}),
    reminders,
  };
}

const VAULT_STORAGE_KEY = 'interval_log_encrypted_vault_v1';
const THEME_STORAGE_KEY = 'interval_log_theme_pref_v1';

interface CapacitorPreferencesPlugin {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
}

function getCapacitorPreferences(): CapacitorPreferencesPlugin | null {
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: { Preferences?: CapacitorPreferencesPlugin };
    };
  }).Capacitor;

  if (cap?.Plugins?.Preferences) {
    return cap.Plugins.Preferences;
  }
  return null;
}

async function readRaw(key: string): Promise<string | null> {
  const prefs = getCapacitorPreferences();
  if (prefs) {
    const res = await prefs.get({ key });
    return res.value ?? null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function formatLocalStorageError(action: 'save' | 'remove', err: unknown): Error {
  const domErr = err as { name?: string; code?: number; message?: string } | null;
  const isQuotaError =
    domErr?.name === 'QuotaExceededError' ||
    domErr?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    domErr?.code === 22 ||
    domErr?.code === 1014;

  if (isQuotaError) {
    return new Error(
      'Local device storage quota exceeded. Export an encrypted backup and clear unused browser or app storage before saving more data.'
    );
  }

  if (domErr?.name === 'SecurityError') {
    return new Error(
      `Unable to ${action} local data because storage access is restricted in this sandboxed WebView or browser.`
    );
  }

  const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
  return new Error(
    `Unable to ${action} local data in browser storage. Storage may be restricted or unavailable in this WebView${detail}.`
  );
}

async function writeRaw(key: string, value: string): Promise<void> {
  const prefs = getCapacitorPreferences();
  if (prefs) {
    await prefs.set({ key, value });
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch (err) {
    throw formatLocalStorageError('save', err);
  }
}

async function removeRaw(key: string): Promise<void> {
  const prefs = getCapacitorPreferences();
  if (prefs) {
    await prefs.remove({ key });
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch (err) {
    throw formatLocalStorageError('remove', err);
  }
}

export const storageService = {
  async hasEncryptedVault(): Promise<boolean> {
    const raw = await readRaw(VAULT_STORAGE_KEY);
    return raw !== null && raw.length > 0;
  },

  async loadEncryptedVault(): Promise<EncryptedVaultEnvelope | null> {
    const raw = await readRaw(VAULT_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<EncryptedVaultEnvelope>;
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof parsed.salt !== 'string' ||
        typeof parsed.iv !== 'string' ||
        typeof parsed.ciphertext !== 'string'
      ) {
        return null;
      }
      if (
        parsed.version !== undefined &&
        (typeof parsed.version !== 'number' ||
          !Number.isInteger(parsed.version) ||
          parsed.version < 1)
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
  },

  async saveEncryptedVault(envelope: EncryptedVaultEnvelope): Promise<void> {
    await writeRaw(VAULT_STORAGE_KEY, JSON.stringify(envelope));
  },

  async clearEncryptedVault(): Promise<void> {
    await removeRaw(VAULT_STORAGE_KEY);
  },

  async loadThemePreference(): Promise<ThemePreference> {
    const raw = await readRaw(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_PREFERENCE;
    try {
      const parsed = JSON.parse(raw) as Partial<ThemePreference>;
      if (
        (parsed.mode === 'light' || parsed.mode === 'dark') &&
        typeof parsed.colorId === 'string'
      ) {
        const intensity =
          parsed.intensity === 'subtle' ||
          parsed.intensity === 'balanced' ||
          parsed.intensity === 'vibrant'
            ? parsed.intensity
            : 'balanced';
        return {
          mode: parsed.mode,
          colorId: parsed.colorId,
          intensity,
        };
      }
      return DEFAULT_THEME_PREFERENCE;
    } catch {
      return DEFAULT_THEME_PREFERENCE;
    }
  },

  async saveThemePreference(pref: ThemePreference): Promise<void> {
    await writeRaw(THEME_STORAGE_KEY, JSON.stringify(pref));
  },
};
