import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import {
  BarChart3,
  Bell,
  CalendarDays,
  FileLock2,
  Lock,
  Pill,
  Settings,
  X,
} from 'lucide-react';
import {
  AppVaultData,
  ClinicPrepChecklistItem,
  DailyLog,
  EncryptedVaultEnvelope,
  FeatureVisibility,
  MedicationReminder,
  ThemePreference,
  TrackingPresetId,
  WeightUnit,
} from './types/health';
import {
  createClinicPrepChecklistItem,
  createDefaultClinicPrepChecklist,
  resolveClinicPrepChecklist,
} from './data/clinicPrep';
import {
  DEFAULT_THEME_PREFERENCE,
  applyThemeToDocument,
  getSwatchById,
  sanitizeThemePreference,
  verifySupporterPasskeyOffline,
} from './data/themes';
import {
  DEFAULT_FEATURE_VISIBILITY,
  inferActivePreset,
  resolveFeatureVisibility,
} from './data/featureVisibility';
import { normalizeVaultSchedulesOnRead, storageService } from './services/storageService';
import {
  decryptVault,
  deriveKeyFromPin,
  encryptVault,
  generateSalt,
} from './services/cryptoService';
import {
  DEFAULT_DISCREET_NOTIFICATION_TEXT,
  notificationService,
} from './services/notificationService';
import {
  BulkLogCycleDaysOptions,
  BulkLogDosesOptions,
  BulkLogDosesResult,
  analyzeClinicalInsights,
  buildBulkMedicationLogs,
  buildBulkUpdatedLogs,
  calculateDailyBleedMl,
  createEmptyDailyLog,
  deduplicateReminders,
  formatLocalDateISO,
  hasAnyLoggedData,
  isReminderDueForTrigger,
  resolveReminderScheduleMode,
} from './services/clinicalAnalytics';
import { PinLockScreen, OnboardingSetupOptions } from './components/PinLockScreen';
import { DailyLogView } from './components/DailyLogView';
import { SimpleCalendarView } from './components/SimpleCalendarView';
import { InsightsView } from './components/InsightsView';
import { MedicationsTab } from './components/tabs/MedicationsTab';
import { ExportView } from './components/ExportView';
import { SettingsView } from './components/SettingsView';
import { WelcomeWalkthroughModal } from './components/WelcomeWalkthroughModal';
import { AppIcon, installAppFavicons } from './components/AppIcon';
import { screenSecurityService } from './services/screenSecurityService';

type BottomTab = 'log' | 'insights' | 'meds' | 'export' | 'settings';

const NAV_ITEMS: {
  id: BottomTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'log', label: 'Log', icon: CalendarDays },
  { id: 'meds', label: 'Meds', icon: Pill },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
  { id: 'export', label: 'Export', icon: FileLock2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const AUTO_LOCK_MS = 2 * 60 * 1000; // 2 minutes

export { deduplicateReminders };

function createInitialVault(
  aliasIdentifier = '',
  setupOptions?: OnboardingSetupOptions
): AppVaultData {
  return {
    version: 1,
    aliasIdentifier: aliasIdentifier.trim(),
    logs: {},
    reminders: [],
    savedRegimen: [],
    discreetNotificationText: DEFAULT_DISCREET_NOTIFICATION_TEXT,
    preferredWeightUnit: 'lbs',
    featureVisibility: setupOptions?.featureVisibility ?? DEFAULT_FEATURE_VISIBILITY,
    activePreset: setupOptions?.presetId ?? 'full_clinical',
    isSupporterUnlocked: Boolean(setupOptions?.isSupporterUnlocked),
    hasSeenWalkthrough: false,
    clinicPrepChecklist: createDefaultClinicPrepChecklist(),
    androidFlagSecure: false,
    updatedAt: new Date().toISOString(),
  };
}

function getTimeOfDayGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function App() {
  const [isBooting, setIsBooting] = useState(true);
  const [hasVault, setHasVault] = useState(false);
  const [isLocked, setIsLocked] = useState(true);
  const [lockReason, setLockReason] = useState<string | null>(null);

  const [themePref, setThemePref] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const [vaultData, setVaultData] = useState<AppVaultData | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<BottomTab>('log');
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatLocalDateISO(new Date())
  );
  const [greeting, setGreeting] = useState<string>(() =>
    getTimeOfDayGreeting(new Date())
  );
  const [activeReminderBanner, setActiveReminderBanner] = useState<string | null>(null);
  const [showWelcomeWalkthrough, setShowWelcomeWalkthrough] = useState(false);

  // Decrypted key, salt & active PIN held strictly in memory; wiped immediately on lock
  const cryptoKeyRef = useRef<CryptoKey | null>(null);
  const saltRef = useRef<Uint8Array | null>(null);
  const activePinRef = useRef<string | null>(null);
  const vaultDataRef = useRef<AppVaultData | null>(null);
  const themePrefRef = useRef<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const persistSeqRef = useRef<number>(0);
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  const inMemoryFiredIdsRef = useRef<Map<string, number>>(new Map());
  const inactivityTimerRef = useRef<number | null>(null);

  vaultDataRef.current = vaultData;
  themePrefRef.current = themePref;

  // Boot: load non-sensitive theme preference + check vault existence + install icons
  useEffect(() => {
    installAppFavicons();
    let mounted = true;
    (async () => {
      const [pref, vaultExists] = await Promise.all([
        storageService.loadThemePreference(),
        storageService.hasEncryptedVault(),
      ]);
      if (!mounted) return;
      setThemePref(pref);
      applyThemeToDocument(pref);
      setHasVault(vaultExists);
      setIsBooting(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const lockApp = useCallback((reason?: string) => {
    persistSeqRef.current += 1;
    cryptoKeyRef.current = null;
    saltRef.current = null;
    activePinRef.current = null;
    vaultDataRef.current = null;
    setVaultData(null);
    setIsLocked(true);
    setActiveReminderBanner(null);
    setShowWelcomeWalkthrough(false);
    if (reason) setLockReason(reason);
  }, []);

  // Auto-lock after 2 minutes of inactivity & on background transition
  useEffect(() => {
    if (isLocked) return;

    const resetInactivityTimer = () => {
      if (inactivityTimerRef.current !== null) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      inactivityTimerRef.current = window.setTimeout(() => {
        lockApp('Locked automatically after 2 minutes of inactivity.');
      }, AUTO_LOCK_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        lockApp('Locked automatically when moved to background.');
      }
    };

    const handlePageHide = () => {
      lockApp('Locked automatically.');
    };

    resetInactivityTimer();
    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'touchstart',
      'scroll',
    ];
    for (const ev of events) {
      window.addEventListener(ev, resetInactivityTimer, { passive: true });
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    // Native Capacitor App background listener (only when running inside native shell)
    let capHandle: { remove?: () => Promise<void> | void } | null = null;
    let isCleanedUp = false;
    const cap = (window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
        Plugins?: {
          App?: {
            addListener?: (
              event: string,
              cb: (state: { isActive: boolean }) => void
            ) => Promise<{ remove: () => Promise<void> | void }> | { remove: () => Promise<void> | void };
          };
        };
      };
    }).Capacitor;

    const isNative =
      typeof cap?.isNativePlatform === 'function' ? cap.isNativePlatform() : false;
    if (isNative && cap?.Plugins?.App?.addListener) {
      try {
        const res = cap.Plugins.App.addListener('appStateChange', (state) => {
          if (!state.isActive) {
            lockApp('Locked automatically when moved to background.');
          }
        });
        Promise.resolve(res)
          .then((handle) => {
            if (isCleanedUp) {
              void handle?.remove?.();
            } else {
              capHandle = handle ?? null;
            }
          })
          .catch(() => {
            // Ignore listener errors in restricted WebViews
          });
      } catch {
        // Ignore if plugin unavailable
      }
    }

    return () => {
      isCleanedUp = true;
      if (inactivityTimerRef.current !== null) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      for (const ev of events) {
        window.removeEventListener(ev, resetInactivityTimer);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      if (capHandle?.remove) {
        void capHandle.remove();
      }
    };
  }, [isLocked, lockApp]);

  // Persist encrypted vault deterministically outside React state updaters,
  // serialized & coalesced so rapid updates never write out of order.
  const persistVault = useCallback((seq: number): Promise<void> => {
    const run = persistQueueRef.current
      .catch(() => {})
      .then(async () => {
        if (seq !== persistSeqRef.current) return;
        const key = cryptoKeyRef.current;
        const salt = saltRef.current;
        const latestData = vaultDataRef.current;
        if (!key || !salt || !latestData) return;
        const envelope = await encryptVault(latestData, key, salt);
        if (seq !== persistSeqRef.current || !cryptoKeyRef.current) return;
        await storageService.saveEncryptedVault(envelope);
      });
    persistQueueRef.current = run;
    return run;
  }, []);

  const updateVault = useCallback(
    (updater: (prev: AppVaultData) => AppVaultData): Promise<void> => {
      const prev = vaultDataRef.current;
      if (!prev || !cryptoKeyRef.current || !saltRef.current) {
        return Promise.resolve();
      }
      const next = updater(prev);
      vaultDataRef.current = next;
      setVaultData(next);
      const nextSeq = ++persistSeqRef.current;
      return persistVault(nextSeq);
    },
    [persistVault]
  );

  // Sync strictly discreet Capacitor local notifications when reminders or discreet text change
  useEffect(() => {
    if (!vaultData) return;
    void notificationService.syncScheduledReminders(
      vaultData.reminders,
      vaultData.discreetNotificationText
    );
  }, [vaultData?.reminders, vaultData?.discreetNotificationText]);

  // Apply optional native Android FLAG_SECURE preference when vault unlocks or setting changes
  useEffect(() => {
    if (isLocked || !vaultData) return;
    void screenSecurityService.setFlagSecure(Boolean(vaultData.androidFlagSecure));
  }, [isLocked, vaultData?.androidFlagSecure]);

  // In-app discreet reminder & timer check (every 15s + on foreground/unlock/focus)
  useEffect(() => {
    if (isLocked || !vaultData) return;
    const checkReminders = () => {
      const currentVault = vaultDataRef.current;
      if (!currentVault) return;
      const nowMs = Date.now();
      const dueIds = new Set<string>();
      const activeIds = new Set(currentVault.reminders.map((rem) => rem.id));

      for (const cachedId of inMemoryFiredIdsRef.current.keys()) {
        if (!activeIds.has(cachedId)) {
          inMemoryFiredIdsRef.current.delete(cachedId);
        }
      }

      for (const r of currentVault.reminders) {
        let prevMem = inMemoryFiredIdsRef.current.get(r.id);
        if (
          prevMem !== undefined &&
          resolveReminderScheduleMode(r) === 'interval' &&
          typeof r.anchorTimestampMs === 'number' &&
          prevMem < r.anchorTimestampMs
        ) {
          inMemoryFiredIdsRef.current.delete(r.id);
          prevMem = undefined;
        }
        const effectiveReminder: MedicationReminder =
          prevMem !== undefined && prevMem > (r.lastTriggeredMs ?? -Infinity)
            ? { ...r, lastTriggeredMs: prevMem }
            : r;
        const { due, triggerTimeMs } = isReminderDueForTrigger(effectiveReminder, nowMs);
        if (due) {
          dueIds.add(r.id);
          inMemoryFiredIdsRef.current.set(r.id, triggerTimeMs);
        }
      }

      if (dueIds.size > 0) {
        const text =
          currentVault.discreetNotificationText.trim() ||
          DEFAULT_DISCREET_NOTIFICATION_TEXT;
        setActiveReminderBanner(text);
        notificationService.triggerDiscreetBrowserAlert(text);

        void updateVault((prev) => ({
          ...prev,
          reminders: prev.reminders.map((r) =>
            dueIds.has(r.id)
              ? {
                  ...r,
                  lastTriggeredMs: nowMs,
                  snoozedUntilMs: undefined,
                }
              : r
          ),
          updatedAt: new Date().toISOString(),
        }));
      }
    };
    checkReminders();
    setGreeting(getTimeOfDayGreeting(new Date()));
    window.addEventListener('focus', checkReminders);
    const id = window.setInterval(() => {
      checkReminders();
      setGreeting(getTimeOfDayGreeting(new Date()));
    }, 15000);
    return () => {
      window.removeEventListener('focus', checkReminders);
      window.clearInterval(id);
    };
  }, [isLocked, vaultData, updateVault]);

  // PIN handlers
  const handleCreatePin = async (
    pin: string,
    preferredName?: string,
    setupOptions?: OnboardingSetupOptions
  ) => {
    const salt = generateSalt();
    const key = await deriveKeyFromPin(pin, salt);
    const initial = createInitialVault(preferredName ?? '', setupOptions);
    const envelope = await encryptVault(initial, key, salt);
    await storageService.saveEncryptedVault(envelope);

    if (setupOptions?.themePref) {
      const safeTheme = sanitizeThemePreference(
        setupOptions.themePref,
        Boolean(initial.isSupporterUnlocked)
      );
      setThemePref(safeTheme);
      applyThemeToDocument(safeTheme);
      await storageService.saveThemePreference(safeTheme);
    }

    cryptoKeyRef.current = key;
    saltRef.current = salt;
    activePinRef.current = pin;
    vaultDataRef.current = initial;
    setVaultData(initial);
    setHasVault(true);
    setActiveTab('log');
    setIsLocked(false);
    setLockReason(null);
    setShowWelcomeWalkthrough(initial.hasSeenWalkthrough !== true);
  };

  const handleUnlockPin = async (pin: string): Promise<boolean> => {
    const envelope = await storageService.loadEncryptedVault();
    if (!envelope) return false;
    try {
      const { data, key, salt } = await decryptVault(envelope, pin);
      const normalizedData = normalizeVaultSchedulesOnRead(data);
      const rawReminders = Array.isArray(normalizedData.reminders)
        ? normalizedData.reminders
        : [];
      const dedupedReminders = deduplicateReminders(rawReminders);
      const needsChecklistInit = !Array.isArray(normalizedData.clinicPrepChecklist);
      const needsReminderDedup = dedupedReminders.length !== rawReminders.length;
      const cleanedData: AppVaultData =
        needsReminderDedup || needsChecklistInit
          ? {
              ...normalizedData,
              reminders: dedupedReminders,
              clinicPrepChecklist: resolveClinicPrepChecklist(
                normalizedData.clinicPrepChecklist
              ),
              updatedAt: new Date().toISOString(),
            }
          : normalizedData;

      if (needsReminderDedup || needsChecklistInit) {
        const cleanedEnvelope = await encryptVault(cleanedData, key, salt);
        await storageService.saveEncryptedVault(cleanedEnvelope);
      }

      const supporterUnlocked = Boolean(cleanedData.isSupporterUnlocked);
      const safeTheme = sanitizeThemePreference(
        themePrefRef.current,
        supporterUnlocked
      );
      if (
        safeTheme.colorId !== themePrefRef.current.colorId ||
        safeTheme.intensity !== themePrefRef.current.intensity
      ) {
        setThemePref(safeTheme);
        applyThemeToDocument(safeTheme);
        void storageService.saveThemePreference(safeTheme);
      }

      cryptoKeyRef.current = key;
      saltRef.current = salt;
      activePinRef.current = pin;
      vaultDataRef.current = cleanedData;
      setVaultData(cleanedData);
      setIsLocked(false);
      setLockReason(null);
      setShowWelcomeWalkthrough(cleanedData.hasSeenWalkthrough !== true);
      return true;
    } catch {
      return false;
    }
  };

  const handleResetVault = async () => {
    persistSeqRef.current += 1;
    await storageService.clearEncryptedVault();
    cryptoKeyRef.current = null;
    saltRef.current = null;
    activePinRef.current = null;
    vaultDataRef.current = null;
    const safeTheme = sanitizeThemePreference(themePrefRef.current, false);
    if (
      safeTheme.colorId !== themePrefRef.current.colorId ||
      safeTheme.intensity !== themePrefRef.current.intensity
    ) {
      setThemePref(safeTheme);
      applyThemeToDocument(safeTheme);
      await storageService.saveThemePreference(safeTheme);
    }
    setVaultData(null);
    setHasVault(false);
    setIsLocked(true);
    setShowWelcomeWalkthrough(false);
    setLockReason(null);
  };

  const handleChangePin = async (
    currentPin: string,
    newPin: string
  ): Promise<boolean> => {
    const envelope = await storageService.loadEncryptedVault();
    if (!envelope) return false;
    try {
      const { data } = await decryptVault(envelope, currentPin);
      const newSalt = generateSalt();
      const newKey = await deriveKeyFromPin(newPin, newSalt);
      const newEnvelope = await encryptVault(data, newKey, newSalt);
      persistSeqRef.current += 1;
      await storageService.saveEncryptedVault(newEnvelope);
      cryptoKeyRef.current = newKey;
      saltRef.current = newSalt;
      activePinRef.current = newPin;
      return true;
    } catch {
      return false;
    }
  };

  const handleGetEncryptedEnvelope =
    useCallback(async (): Promise<EncryptedVaultEnvelope | null> => {
      await persistQueueRef.current.catch(() => {});
      if (vaultDataRef.current && cryptoKeyRef.current && saltRef.current) {
        const envelope = await encryptVault(
          vaultDataRef.current,
          cryptoKeyRef.current,
          saltRef.current
        );
        await storageService.saveEncryptedVault(envelope);
        return envelope;
      }
      return storageService.loadEncryptedVault();
    }, []);

  const handleGetPinEncryptedBackupEnvelope = useCallback(
    async (
      overridePin?: string
    ): Promise<{ envelope: EncryptedVaultEnvelope | null; needsPin?: boolean }> => {
      await persistQueueRef.current.catch(() => {});
      const latestData = vaultDataRef.current;
      if (!latestData) return { envelope: null };
      const pinToUse = overridePin?.trim() || activePinRef.current;
      if (!pinToUse) {
        return { envelope: null, needsPin: true };
      }
      if (overridePin?.trim()) {
        const stored = await storageService.loadEncryptedVault();
        if (stored) {
          try {
            await decryptVault(stored, pinToUse);
            activePinRef.current = pinToUse;
          } catch {
            throw new Error('Incorrect App PIN.');
          }
        }
      }
      // Fresh per-backup random 16-byte salt + fresh IV via encryptVault; never mutates local vault/session keys
      const freshSalt = generateSalt();
      const freshKey = await deriveKeyFromPin(pinToUse, freshSalt);
      const envelope = await encryptVault(latestData, freshKey, freshSalt);
      return { envelope };
    },
    []
  );

  const handleTryDecryptBackupWithActivePin = useCallback(
    async (
      envelope: EncryptedVaultEnvelope
    ): Promise<{
      data: AppVaultData;
      key: CryptoKey;
      salt: Uint8Array;
      pinUsed: string;
    } | null> => {
      const pin = activePinRef.current;
      if (!pin) return null;
      try {
        const decrypted = await decryptVault(envelope, pin);
        return { ...decrypted, pinUsed: pin };
      } catch {
        return null;
      }
    },
    []
  );

  const handleRestoreVault = useCallback(
    async (
      envelope: EncryptedVaultEnvelope,
      decrypted: { data: AppVaultData; key: CryptoKey; salt: Uint8Array },
      restoredPin?: string
    ): Promise<void> => {
      persistSeqRef.current += 1;
      inMemoryFiredIdsRef.current.clear();
      await storageService.saveEncryptedVault(envelope);
      const normalizedData = normalizeVaultSchedulesOnRead(decrypted.data);
      const rawReminders = Array.isArray(normalizedData.reminders)
        ? normalizedData.reminders
        : [];
      const cleanedData: AppVaultData = {
        ...normalizedData,
        reminders: deduplicateReminders(rawReminders),
        clinicPrepChecklist: resolveClinicPrepChecklist(
          normalizedData.clinicPrepChecklist
        ),
      };
      const safeTheme = sanitizeThemePreference(
        themePrefRef.current,
        Boolean(cleanedData.isSupporterUnlocked)
      );
      if (
        safeTheme.colorId !== themePrefRef.current.colorId ||
        safeTheme.intensity !== themePrefRef.current.intensity
      ) {
        setThemePref(safeTheme);
        applyThemeToDocument(safeTheme);
        void storageService.saveThemePreference(safeTheme);
      }
      cryptoKeyRef.current = decrypted.key;
      saltRef.current = decrypted.salt;
      if (restoredPin) {
        activePinRef.current = restoredPin;
      }
      vaultDataRef.current = cleanedData;
      setVaultData(cleanedData);
      setHasVault(true);
      setShowWelcomeWalkthrough(cleanedData.hasSeenWalkthrough !== true);
    },
    []
  );

  const handleRestorePlainVault = useCallback(
    async (plainData: AppVaultData): Promise<void> => {
      const activeKey = cryptoKeyRef.current;
      const activeSalt = saltRef.current;
      if (!activeKey || !activeSalt) {
        throw new Error('Unlock vault with your PIN before restoring an unencrypted backup.');
      }
      persistSeqRef.current += 1;
      inMemoryFiredIdsRef.current.clear();
      const normalizedData = normalizeVaultSchedulesOnRead(plainData);
      const rawReminders = Array.isArray(normalizedData.reminders)
        ? normalizedData.reminders
        : [];
      const cleanedData: AppVaultData = {
        ...normalizedData,
        reminders: deduplicateReminders(rawReminders),
        clinicPrepChecklist: resolveClinicPrepChecklist(
          normalizedData.clinicPrepChecklist
        ),
        updatedAt: new Date().toISOString(),
      };
      const envelope = await encryptVault(cleanedData, activeKey, activeSalt);
      await storageService.saveEncryptedVault(envelope);
      const safeTheme = sanitizeThemePreference(
        themePrefRef.current,
        Boolean(cleanedData.isSupporterUnlocked)
      );
      if (
        safeTheme.colorId !== themePrefRef.current.colorId ||
        safeTheme.intensity !== themePrefRef.current.intensity
      ) {
        setThemePref(safeTheme);
        applyThemeToDocument(safeTheme);
        void storageService.saveThemePreference(safeTheme);
      }
      vaultDataRef.current = cleanedData;
      setVaultData(cleanedData);
      setHasVault(true);
      setShowWelcomeWalkthrough(cleanedData.hasSeenWalkthrough !== true);
    },
    []
  );

  const handleBulkLogCycleDays = useCallback(
    async (
      options: Omit<BulkLogCycleDaysOptions, 'savedRegimen'>
    ): Promise<number> => {
      const currentVault = vaultDataRef.current;
      if (!currentVault || !cryptoKeyRef.current || !saltRef.current) {
        return 0;
      }
      const { nextLogs, updatedCount } = buildBulkUpdatedLogs(currentVault.logs, {
        ...options,
        savedRegimen: currentVault.savedRegimen ?? [],
      });
      if (updatedCount === 0) return 0;

      const nextVault: AppVaultData = {
        ...currentVault,
        logs: nextLogs,
        updatedAt: new Date().toISOString(),
      };
      const seq = ++persistSeqRef.current;
      const envelope = await encryptVault(
        nextVault,
        cryptoKeyRef.current,
        saltRef.current
      );
      if (seq === persistSeqRef.current && cryptoKeyRef.current) {
        await storageService.saveEncryptedVault(envelope);
      }
      vaultDataRef.current = nextVault;
      setVaultData(nextVault);
      return updatedCount;
    },
    []
  );

  const handleBulkLogDoses = useCallback(
    async (
      options: BulkLogDosesOptions
    ): Promise<Omit<BulkLogDosesResult, 'nextLogs'>> => {
      const currentVault = vaultDataRef.current;
      if (!currentVault || !cryptoKeyRef.current || !saltRef.current) {
        return { updatedDaysCount: 0, addedDosesCount: 0, skippedDosesCount: 0 };
      }
      const { nextLogs, updatedDaysCount, addedDosesCount, skippedDosesCount } =
        buildBulkMedicationLogs(currentVault.logs, options);
      if (addedDosesCount === 0) {
        return { updatedDaysCount: 0, addedDosesCount: 0, skippedDosesCount };
      }

      const nextVault: AppVaultData = {
        ...currentVault,
        logs: nextLogs,
        updatedAt: new Date().toISOString(),
      };
      const seq = ++persistSeqRef.current;
      const envelope = await encryptVault(
        nextVault,
        cryptoKeyRef.current,
        saltRef.current
      );
      if (seq === persistSeqRef.current && cryptoKeyRef.current) {
        await storageService.saveEncryptedVault(envelope);
      }
      vaultDataRef.current = nextVault;
      setVaultData(nextVault);
      return { updatedDaysCount, addedDosesCount, skippedDosesCount };
    },
    []
  );

  const handleChangeTheme = (
    nextPref: ThemePreference,
    supporterUnlockedOverride?: boolean
  ) => {
    const supporterAllowed =
      vaultDataRef.current !== null
        ? Boolean(vaultDataRef.current.isSupporterUnlocked)
        : Boolean(supporterUnlockedOverride);
    const safePref = sanitizeThemePreference(nextPref, supporterAllowed);
    setThemePref(safePref);
    applyThemeToDocument(safePref);
    void storageService.saveThemePreference(safePref);
  };

  const handleUnlockSupporter = useCallback(
    async (passkey: string): Promise<boolean> => {
      const ok = await verifySupporterPasskeyOffline(passkey);
      if (!ok) return false;
      await updateVault((prev) => ({
        ...prev,
        isSupporterUnlocked: true,
        updatedAt: new Date().toISOString(),
      }));
      return true;
    },
    [updateVault]
  );

  const handleDismissWalkthrough = useCallback(() => {
    setShowWelcomeWalkthrough(false);
    void updateVault((prev) =>
      prev.hasSeenWalkthrough === true
        ? prev
        : {
            ...prev,
            hasSeenWalkthrough: true,
            updatedAt: new Date().toISOString(),
          }
    );
  }, [updateVault]);

  const clinicPrepChecklist = useMemo<ClinicPrepChecklistItem[]>(
    () => resolveClinicPrepChecklist(vaultData?.clinicPrepChecklist),
    [vaultData?.clinicPrepChecklist]
  );

  const handleAddClinicPrepItem = useCallback(
    (rawText: string): boolean => {
      const trimmed = rawText.trim();
      if (!trimmed) return false;
      const normalized = trimmed.toLowerCase();
      const existing = resolveClinicPrepChecklist(
        vaultDataRef.current?.clinicPrepChecklist
      );
      if (existing.some((item) => item.text.trim().toLowerCase() === normalized)) {
        return false;
      }
      const newItem = createClinicPrepChecklistItem(trimmed);
      void updateVault((prev) => {
        const current = resolveClinicPrepChecklist(prev.clinicPrepChecklist);
        if (current.some((item) => item.text.trim().toLowerCase() === normalized)) {
          return prev;
        }
        return {
          ...prev,
          clinicPrepChecklist: [...current, newItem],
          updatedAt: new Date().toISOString(),
        };
      });
      return true;
    },
    [updateVault]
  );

  const currentLog: DailyLog = useMemo(() => {
    if (!vaultData) return createEmptyDailyLog(selectedDate);
    return vaultData.logs[selectedDate] ?? createEmptyDailyLog(selectedDate);
  }, [vaultData, selectedDate]);

  const loggedDateSet = useMemo(() => {
    const set = new Set<string>();
    if (!vaultData) return set;
    for (const [date, log] of Object.entries(vaultData.logs)) {
      if (hasAnyLoggedData(log)) set.add(date);
    }
    return set;
  }, [vaultData]);

  const featureVisibility = useMemo(
    () => resolveFeatureVisibility(vaultData?.featureVisibility),
    [vaultData?.featureVisibility]
  );

  const bleedingDateSet = useMemo(() => {
    const set = new Set<string>();
    if (!vaultData || !featureVisibility.bleeding.enabled) return set;
    for (const [date, log] of Object.entries(vaultData.logs)) {
      const bleedMl = calculateDailyBleedMl(log.bleeding);
      if (
        bleedMl > 0 ||
        log.bleeding.largeClots ||
        log.bleeding.intermenstrual ||
        log.bleeding.bleedingContext === 'intermenstrual' ||
        log.bleeding.postcoital
      ) {
        set.add(date);
      }
    }
    return set;
  }, [vaultData, featureVisibility.bleeding.enabled]);

  const clinicalReport = useMemo(() => {
    return analyzeClinicalInsights(vaultData?.logs ?? {});
  }, [vaultData?.logs]);

  const activeSwatch = useMemo(
    () => getSwatchById(themePref.colorId),
    [themePref.colorId]
  );

  const trackingPreset = useMemo<TrackingPresetId | null>(
    () => inferActivePreset(featureVisibility),
    [featureVisibility]
  );

  const isSimpleCalendarMode = trackingPreset === 'simple_calendar';

  const visibleNavItems = useMemo(
    () =>
      isSimpleCalendarMode
        ? NAV_ITEMS.filter((item) => item.id === 'export' || item.id === 'settings')
        : NAV_ITEMS.filter((item) => {
            if (item.id === 'log' || item.id === 'settings') return true;
            if (item.id === 'meds') return featureVisibility.tabs.meds;
            if (item.id === 'insights') return featureVisibility.tabs.insights;
            if (item.id === 'export') return featureVisibility.tabs.export;
            return true;
          }),
    [isSimpleCalendarMode, featureVisibility]
  );

  const handleSelectTab = useCallback(
    (nextTab: BottomTab) => {
      if (isSimpleCalendarMode && nextTab === activeTab) {
        setTabDirection(-1);
        setActiveTab('log');
        return;
      }
      if (nextTab === activeTab) return;
      const prevIdx = visibleNavItems.findIndex((item) => item.id === activeTab);
      const nextIdx = visibleNavItems.findIndex((item) => item.id === nextTab);
      if (prevIdx !== -1 && nextIdx !== -1) {
        setTabDirection(nextIdx > prevIdx ? 1 : -1);
      } else if (nextTab === 'log') {
        setTabDirection(-1);
      }
      setActiveTab(nextTab);
    },
    [activeTab, isSimpleCalendarMode, visibleNavItems]
  );

  useEffect(() => {
    if (
      (activeTab === 'meds' && !featureVisibility.tabs.meds) ||
      (activeTab === 'insights' && !featureVisibility.tabs.insights) ||
      (activeTab === 'export' && !featureVisibility.tabs.export)
    ) {
      setTabDirection(-1);
      setActiveTab('log');
    }
  }, [
    activeTab,
    featureVisibility.tabs.meds,
    featureVisibility.tabs.insights,
    featureVisibility.tabs.export,
  ]);

  if (isBooting) {
    return (
      <div className="min-h-dvh bg-[var(--bg-canvas)] flex items-center justify-center">
        <p className="text-sm text-[var(--text-muted)]">Loading Interval Log...</p>
      </div>
    );
  }

  if (isLocked || !vaultData) {
    return (
      <MotionConfig reducedMotion="user">
        <PinLockScreen
          mode={hasVault ? 'unlock' : 'create'}
          onCreatePin={handleCreatePin}
          onUnlockPin={handleUnlockPin}
          onResetVault={handleResetVault}
          lockReason={lockReason}
          themePref={themePref}
          onChangeTheme={handleChangeTheme}
          isSupporterUnlocked={Boolean(vaultData?.isSupporterUnlocked)}
          onVerifySupporterPasskey={verifySupporterPasskeyOffline}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Compact Discreet Sticky Top Header with Tinted Wash & Colored Border */}
      <header
        className="sticky top-0 z-30 pt-safe backdrop-blur-md border-b"
        style={{
          backgroundColor: 'var(--chrome-bg)',
          borderColor: 'var(--accent-border)',
          paddingTop: 'env(safe-area-inset-top, 0px)',
        }}
      >
        <div className="max-w-lg mx-auto w-full h-14 px-4 flex items-center justify-between gap-4">
          <div className="min-w-0 flex items-center gap-2.5">
            {isSimpleCalendarMode && activeTab !== 'log' ? (
              <button
                type="button"
                onClick={() => handleSelectTab('log')}
                aria-label="Back to Period Calendar"
                className="min-h-[44px] -ml-1 px-2.5 rounded-xl flex items-center gap-2 hover:opacity-90 active:scale-95 transition-transform shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  border: '1px solid var(--accent-border)',
                  color: 'var(--accent-text)',
                }}
              >
                <CalendarDays className="w-4 h-4 shrink-0" />
                <span className="text-xs font-semibold whitespace-nowrap">Calendar</span>
              </button>
            ) : (
              <>
                <div
                  className="rounded-lg overflow-hidden shrink-0"
                  style={{ border: '1px solid var(--accent-border)' }}
                >
                  <AppIcon size={30} />
                </div>
                <div className="min-w-0 flex items-baseline gap-2">
                  <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
                    Interval Log
                  </span>
                  {vaultData.aliasIdentifier.trim() && (
                    <span
                      className="text-xs font-medium text-[var(--text-secondary)] truncate max-w-[160px] sm:max-w-[220px]"
                      title={`${greeting}, ${vaultData.aliasIdentifier.trim()}`}
                    >
                      {greeting}, {vaultData.aliasIdentifier.trim()}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => lockApp('Session locked.')}
            aria-label="Lock Now"
            title="Lock Now"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold hover:opacity-90 active:scale-95 transition-transform shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              border: '1.5px solid var(--accent-border)',
              color: 'var(--accent-text)',
            }}
          >
            <Lock className="w-4 h-4" />
            <span className="hidden sm:inline">Lock Now</span>
          </button>
        </div>
      </header>

      {/* Discreet In-App Reminder Banner */}
      {activeReminderBanner && (
        <div className="max-w-lg w-full mx-auto px-4 pt-3">
          <div
            className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              border: '1.5px solid var(--accent-border)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <p className="text-xs font-semibold text-[var(--accent-text)] truncate">
                {activeReminderBanner}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveReminderBanner(null)}
              aria-label="Dismiss reminder"
              className="min-h-[44px] min-w-[44px] -my-2 -mr-2 flex items-center justify-center text-[var(--accent-text)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Scrollable Content */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-nav-safe overflow-x-clip">
        <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
          <motion.div
            key={activeTab}
            custom={tabDirection}
            variants={{
              enter: (dir: 1 | -1) =>
                prefersReducedMotion
                  ? { opacity: 0, x: 0 }
                  : { opacity: 0, x: dir * 16 },
              center: {
                opacity: 1,
                x: 0,
                transition: prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      x: { type: 'spring', stiffness: 420, damping: 36, mass: 0.7 },
                      opacity: { duration: 0.16, ease: 'easeOut' },
                    },
              },
              exit: (dir: 1 | -1) =>
                prefersReducedMotion
                  ? { opacity: 0, x: 0, transition: { duration: 0 } }
                  : {
                      opacity: 0,
                      x: dir * -12,
                      transition: { duration: 0.12, ease: 'easeIn' },
                    },
            }}
            initial="enter"
            animate="center"
            exit="exit"
            className="min-w-0 w-full"
          >
        {activeTab === 'log' &&
          (isSimpleCalendarMode ? (
            <SimpleCalendarView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              allLogs={vaultData.logs}
              onSaveLog={(targetDate, updated) =>
                updateVault((prev) => {
                  const nextLogs = { ...prev.logs };
                  if (updated === null) {
                    delete nextLogs[targetDate];
                  } else {
                    nextLogs[targetDate] = updated;
                  }
                  return {
                    ...prev,
                    logs: nextLogs,
                    updatedAt: new Date().toISOString(),
                  };
                })
              }
            />
          ) : (
            <DailyLogView
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              currentLog={currentLog}
              allLogs={vaultData.logs}
              onUpdateLog={(updated) =>
                updateVault((prev) => ({
                  ...prev,
                  logs: { ...prev.logs, [selectedDate]: updated },
                  updatedAt: new Date().toISOString(),
                }))
              }
              onBulkLogCycleDays={handleBulkLogCycleDays}
              loggedDateSet={loggedDateSet}
              bleedingDateSet={bleedingDateSet}
              savedRegimen={vaultData.savedRegimen ?? []}
              featureVisibility={featureVisibility}
            />
          ))}

        {activeTab === 'insights' && featureVisibility.tabs.insights && (
          <InsightsView
            report={clinicalReport}
            accentHex={activeSwatch.primary}
            featureVisibility={featureVisibility}
            allLogs={vaultData.logs}
            selectedDate={selectedDate}
            preferredWeightUnit={vaultData.preferredWeightUnit ?? 'lbs'}
            onChangePreferredWeightUnit={(preferredWeightUnit: WeightUnit) =>
              updateVault((prev) => ({
                ...prev,
                preferredWeightUnit,
                updatedAt: new Date().toISOString(),
              }))
            }
            onSaveWeightForDate={(targetDate, weightKg) =>
              updateVault((prev) => {
                const existing = prev.logs[targetDate] ?? createEmptyDailyLog(targetDate);
                const nextLog: DailyLog = {
                  ...existing,
                  weightKg,
                  updatedAt: new Date().toISOString(),
                };
                const nextLogs = { ...prev.logs };
                if (weightKg === undefined && !hasAnyLoggedData(nextLog)) {
                  delete nextLogs[targetDate];
                } else {
                  nextLogs[targetDate] = nextLog;
                }
                return {
                  ...prev,
                  logs: nextLogs,
                  updatedAt: new Date().toISOString(),
                };
              })
            }
          />
        )}

        {activeTab === 'meds' && featureVisibility.tabs.meds && (
          <MedicationsTab
            selectedDate={selectedDate}
            medications={currentLog.medications}
            allLogs={vaultData.logs}
            onChangeMedications={(medications) =>
              updateVault((prev) => ({
                ...prev,
                logs: {
                  ...prev.logs,
                  [selectedDate]: {
                    ...(prev.logs[selectedDate] ?? createEmptyDailyLog(selectedDate)),
                    medications,
                    updatedAt: new Date().toISOString(),
                  },
                },
                updatedAt: new Date().toISOString(),
              }))
            }
            savedRegimen={vaultData.savedRegimen ?? []}
            onChangeSavedRegimen={(savedRegimen) =>
              updateVault((prev) => ({
                ...prev,
                savedRegimen,
                updatedAt: new Date().toISOString(),
              }))
            }
            hiddenQuickLogKeys={vaultData.hiddenQuickLogKeys ?? []}
            onChangeHiddenQuickLogKeys={(hiddenQuickLogKeys) =>
              updateVault((prev) => ({
                ...prev,
                hiddenQuickLogKeys,
                updatedAt: new Date().toISOString(),
              }))
            }
            reminders={vaultData.reminders}
            onChangeReminders={(reminders) =>
              updateVault((prev) => ({
                ...prev,
                reminders: deduplicateReminders(reminders),
                updatedAt: new Date().toISOString(),
              }))
            }
            discreetNotificationText={vaultData.discreetNotificationText}
            onChangeDiscreetText={(discreetNotificationText) =>
              updateVault((prev) => ({
                ...prev,
                discreetNotificationText,
                updatedAt: new Date().toISOString(),
              }))
            }
            onBulkLogDoses={handleBulkLogDoses}
            visibility={featureVisibility.meds}
          />
        )}

        {activeTab === 'export' && featureVisibility.tabs.export && (
          <ExportView
            report={clinicalReport}
            vault={vaultData}
            accentHex={activeSwatch.primary}
            selectedDate={selectedDate}
            onUpdateLog={(targetDate, updated) =>
              updateVault((prev) => ({
                ...prev,
                logs: { ...prev.logs, [targetDate]: updated },
                updatedAt: new Date().toISOString(),
              }))
            }
            onGetEncryptedEnvelope={handleGetEncryptedEnvelope}
            onGetPinEncryptedBackupEnvelope={handleGetPinEncryptedBackupEnvelope}
            onTryDecryptBackupWithActivePin={handleTryDecryptBackupWithActivePin}
            onRestoreVault={handleRestoreVault}
            onRestorePlainVault={handleRestorePlainVault}
            clinicPrepChecklist={clinicPrepChecklist}
            onAddClinicPrepItem={handleAddClinicPrepItem}
            onChangeClinicPrepChecklist={(nextChecklist) =>
              updateVault((prev) => ({
                ...prev,
                clinicPrepChecklist: nextChecklist,
                updatedAt: new Date().toISOString(),
              }))
            }
            onClearAllData={() =>
              updateVault((prev) => ({
                ...prev,
                aliasIdentifier: '',
                logs: {},
                reminders: [],
                savedRegimen: [],
                hiddenQuickLogKeys: [],
                clinicPrepChecklist: createDefaultClinicPrepChecklist(),
                discreetNotificationText: DEFAULT_DISCREET_NOTIFICATION_TEXT,
                updatedAt: new Date().toISOString(),
              }))
            }
            featureVisibility={featureVisibility}
            trackingPreset={trackingPreset}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            themePref={themePref}
            onChangeTheme={handleChangeTheme}
            aliasIdentifier={vaultData.aliasIdentifier}
            onChangeAlias={(aliasIdentifier) =>
              updateVault((prev) => ({
                ...prev,
                aliasIdentifier,
                updatedAt: new Date().toISOString(),
              }))
            }
            onChangePin={handleChangePin}
            onQuickLock={() => lockApp('Session locked.')}
            featureVisibility={featureVisibility}
            activePreset={vaultData.activePreset}
            isSupporterUnlocked={Boolean(vaultData.isSupporterUnlocked)}
            onUnlockSupporter={handleUnlockSupporter}
            onOpenWalkthrough={() => setShowWelcomeWalkthrough(true)}
            androidFlagSecure={Boolean(vaultData.androidFlagSecure)}
            onChangeAndroidFlagSecure={(androidFlagSecure) =>
              updateVault((prev) => ({
                ...prev,
                androidFlagSecure,
                updatedAt: new Date().toISOString(),
              }))
            }
            onChangeFeatureVisibility={(
              nextVisibility: FeatureVisibility,
              presetId?: TrackingPresetId
            ) =>
              updateVault((prev) => ({
                ...prev,
                featureVisibility: nextVisibility,
                activePreset: presetId ?? prev.activePreset,
                updatedAt: new Date().toISOString(),
              }))
            }
          />
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Initial Sign-In Navigation Walk-Through Modal */}
      <WelcomeWalkthroughModal
        open={showWelcomeWalkthrough}
        navItems={visibleNavItems}
        onDismiss={handleDismissWalkthrough}
      />

      {/* Native Mobile Bottom Tab Bar with Tinted Wash & Active Pill Highlight */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 pb-safe backdrop-blur-md border-t"
        style={{
          backgroundColor: 'var(--chrome-bg)',
          borderColor: 'var(--accent-border)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div
          className="max-w-lg mx-auto w-full grid h-16 px-2 items-center gap-1"
          style={{
            gridTemplateColumns: `repeat(${visibleNavItems.length}, minmax(0, 1fr))`,
          }}
        >
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className="min-h-[44px] py-1.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent-soft-bg)',
                        border: '1px solid var(--accent-border)',
                        color: 'var(--accent-nav-active)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        border: '1px solid transparent',
                        color: 'var(--text-muted)',
                      }
                }
              >
                <Icon className="w-[20px] h-[20px]" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
    </MotionConfig>
  );
}