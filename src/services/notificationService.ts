import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
  type Weekday,
} from '@capacitor/local-notifications';
import { MedicationReminder, SavedRegimenItem } from '../types/health';
import {
  computeReminderNextDueMs,
  computeReminderNotificationId,
  formatCompactSlotDose,
  hasActiveReminderSnooze,
  parseHHMM,
  resolveReminderEffectiveDose,
  resolveReminderRepeatRule,
  resolveReminderScheduleMode,
} from './clinicalAnalytics';

export const DEFAULT_DISCREET_NOTIFICATION_TEXT = 'Interval Log: Daily Check-in';
export const DISCREET_NOTIFICATION_CHANNEL_ID = 'interval_log_discreet_alerts';
const TEST_ALERT_NOTIFICATION_ID = 900_000_001;

export { computeReminderNotificationId };

// Capacitor Weekday enum values: Sunday = 1 .. Saturday = 7
const WEEKDAY_NUMBERS: Weekday[] = [2, 3, 4, 5, 6];
const WEEKEND_NUMBERS: Weekday[] = [1, 7];

function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

let lastSyncedScheduleSignature: string | null = null;
let channelEnsured = false;

async function ensureDiscreetAndroidChannel(): Promise<void> {
  if (!isNativeAndroid() || channelEnsured) return;
  try {
    await LocalNotifications.createChannel({
      id: DISCREET_NOTIFICATION_CHANNEL_ID,
      name: 'Medication & Check-in Alerts',
      description:
        'Scheduled dose alerts with slot-specific count and strength, plus generic check-in notifications.',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
    channelEnsured = true;
  } catch {
    // Allow retry on next call if channel creation failed transiently
  }
}

function allocateDistinctId(baseId: number, offset: number, usedIds: Set<number>): number {
  let candidate = Math.max(1, (baseId + offset) % 2_000_000_000);
  while (candidate === TEST_ALERT_NOTIFICATION_ID || usedIds.has(candidate)) {
    candidate = candidate >= 1_999_999_999 ? 1 : candidate + 1;
  }
  usedIds.add(candidate);
  return candidate;
}

function isIntervalCycleAlreadyTriggered(reminder: MedicationReminder): boolean {
  if (resolveReminderScheduleMode(reminder) !== 'interval') return false;
  if (hasActiveReminderSnooze(reminder)) return false;
  if (
    typeof reminder.lastTriggeredMs !== 'number' ||
    typeof reminder.anchorTimestampMs !== 'number' ||
    typeof reminder.intervalMinutes !== 'number'
  ) {
    return false;
  }
  const dueMs =
    reminder.anchorTimestampMs + Math.max(1, Math.round(reminder.intervalMinutes)) * 60_000;
  return reminder.lastTriggeredMs >= dueMs;
}

function findParentRegimenItem(
  reminder: MedicationReminder,
  savedRegimen?: SavedRegimenItem[]
): SavedRegimenItem | undefined {
  if (!savedRegimen || savedRegimen.length === 0) return undefined;
  if (reminder.regimenId) {
    const byId = savedRegimen.find((item) => item.id === reminder.regimenId);
    if (byId) return byId;
  }
  if (reminder.medicationName) {
    const target = reminder.medicationName.trim().toLowerCase();
    const byName = savedRegimen.find((item) => item.name.trim().toLowerCase() === target);
    if (byName) return byName;
  }
  return undefined;
}

export function buildScheduledNotificationPayload(
  reminder: MedicationReminder,
  discreetLockScreenText: string,
  savedRegimen?: SavedRegimenItem[]
): {
  title: string;
  body: string;
  extra: Record<string, string | number | undefined>;
} {
  const fallbackBody =
    discreetLockScreenText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT;
  const parent = findParentRegimenItem(reminder, savedRegimen);
  const medName = reminder.medicationName?.trim() || parent?.name.trim() || '';

  if (!medName) {
    return {
      title: 'Interval Log',
      body: fallbackBody,
      extra: {
        reminderId: reminder.id,
      },
    };
  }

  const effective = resolveReminderEffectiveDose(reminder, parent);
  const compactDose = formatCompactSlotDose(effective);
  const compactTotal = effective.totalDoseText
    ? effective.totalDoseText.replace(/\s+(mg|mcg|g|mL|IU|drops?)\b/gi, '$1')
    : null;
  const showTotalParen =
    compactTotal !== null &&
    effective.quantity !== undefined &&
    effective.quantity !== 1;
  const doseDetail = compactDose
    ? showTotalParen
      ? `${compactDose} (${compactTotal})`
      : compactDose
    : '';
  const body = doseDetail ? `${medName} — ${doseDetail}` : medName;

  return {
    title: 'Interval Log',
    body,
    extra: {
      reminderId: reminder.id,
      regimenId: parent?.id ?? reminder.regimenId,
      medicationName: medName,
      quantity: effective.quantity,
      doseStrength: effective.unitDoseText || undefined,
    },
  };
}

export function buildReminderScheduleSignature(
  reminders: MedicationReminder[],
  discreetLockScreenText: string,
  savedRegimen?: SavedRegimenItem[]
): string {
  const bodyText = discreetLockScreenText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT;
  const normalized = reminders
    .map((r) => {
      const payload = buildScheduledNotificationPayload(r, bodyText, savedRegimen);
      return {
        id: r.id,
        enabled: r.enabled,
        mode: resolveReminderScheduleMode(r),
        time: r.time,
        rule: resolveReminderRepeatRule(r),
        days: r.repeatIntervalDays ?? null,
        anchorDate: r.repeatAnchorDate ?? null,
        intervalMinutes: r.intervalMinutes ?? null,
        anchorMs: r.anchorTimestampMs ?? null,
        snoozedUntilMs: hasActiveReminderSnooze(r) ? r.snoozedUntilMs ?? null : null,
        firedIntervalCycle: isIntervalCycleAlreadyTriggered(r),
        nid: r.notificationId ?? null,
        payloadBody: payload.body,
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  return JSON.stringify({ bodyText, normalized });
}

export const notificationService = {
  isWebNotificationSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window;
  },

  getWebPermissionState(): NotificationPermission | 'unsupported' {
    if (!this.isWebNotificationSupported()) return 'unsupported';
    return Notification.permission;
  },

  async checkPermission(): Promise<'granted' | 'denied' | 'default'> {
    if (isNativePlatform()) {
      try {
        const res = await LocalNotifications.checkPermissions();
        if (res.display === 'granted') return 'granted';
        if (res.display === 'denied') return 'denied';
        return 'default';
      } catch {
        return 'denied';
      }
    }
    if (this.isWebNotificationSupported()) {
      return Notification.permission;
    }
    return 'denied';
  },

  async requestPermission(): Promise<'granted' | 'denied' | 'default'> {
    if (isNativePlatform()) {
      try {
        // Handles Android 13+ POST_NOTIFICATIONS runtime permission prompt
        const current = await LocalNotifications.checkPermissions();
        if (current.display === 'granted') {
          await ensureDiscreetAndroidChannel();
          return 'granted';
        }
        const res = await LocalNotifications.requestPermissions();
        if (res.display === 'granted') {
          await ensureDiscreetAndroidChannel();
          // Clear cached signature so previously skipped reminders schedule immediately
          lastSyncedScheduleSignature = null;
          return 'granted';
        }
        return 'denied';
      } catch {
        return 'denied';
      }
    }
    if (this.isWebNotificationSupported()) {
      return await Notification.requestPermission();
    }
    return 'denied';
  },

  async syncScheduledReminders(
    reminders: MedicationReminder[],
    discreetLockScreenText: string,
    savedRegimen?: SavedRegimenItem[]
  ): Promise<void> {
    const bodyText = discreetLockScreenText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT;
    const signature = buildReminderScheduleSignature(reminders, bodyText, savedRegimen);
    if (signature === lastSyncedScheduleSignature) return;

    if (!isNativePlatform()) {
      lastSyncedScheduleSignature = signature;
      return;
    }

    try {
      await ensureDiscreetAndroidChannel();

      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        // Do not cache signature so reminders sync automatically once POST_NOTIFICATIONS is granted
        return;
      }

      const pending = await LocalNotifications.getPending();
      const toCancel = pending.notifications.filter(
        (n) => n.id !== TEST_ALERT_NOTIFICATION_ID
      );
      if (toCancel.length > 0) {
        await LocalNotifications.cancel({ notifications: toCancel });
      }

      const enabled = reminders.filter((r) => r.enabled);
      if (enabled.length === 0) {
        lastSyncedScheduleSignature = signature;
        return;
      }

      const nowMs = Date.now();
      const usedIds = new Set<number>([TEST_ALERT_NOTIFICATION_ID]);
      const notifications: LocalNotificationSchema[] = [];

      for (const reminder of enabled) {
        const baseId = computeReminderNotificationId(reminder, usedIds);
        const mode = resolveReminderScheduleMode(reminder);
        const rule = resolveReminderRepeatRule(reminder);
        const snoozed = hasActiveReminderSnooze(reminder);
        const payload = buildScheduledNotificationPayload(
          reminder,
          bodyText,
          savedRegimen
        );

        if (mode === 'fixed_time' && rule === 'daily' && !snoozed) {
          const parsed = parseHHMM(reminder.time);
          if (!parsed) continue;
          notifications.push({
            id: baseId,
            title: payload.title,
            body: payload.body,
            extra: payload.extra,
            channelId: DISCREET_NOTIFICATION_CHANNEL_ID,
            schedule: {
              on: {
                hour: parsed.hours,
                minute: parsed.minutes,
              },
              repeats: true,
              allowWhileIdle: true,
            },
          });
          continue;
        }

        if (
          mode === 'fixed_time' &&
          (rule === 'weekdays' || rule === 'weekends') &&
          !snoozed
        ) {
          const parsed = parseHHMM(reminder.time);
          if (!parsed) continue;
          const targetDays = rule === 'weekdays' ? WEEKDAY_NUMBERS : WEEKEND_NUMBERS;
          targetDays.forEach((weekday, idx) => {
            const notifId =
              idx === 0 ? baseId : allocateDistinctId(baseId, idx * 97, usedIds);
            notifications.push({
              id: notifId,
              title: payload.title,
              body: payload.body,
              extra: payload.extra,
              channelId: DISCREET_NOTIFICATION_CHANNEL_ID,
              schedule: {
                on: {
                  weekday,
                  hour: parsed.hours,
                  minute: parsed.minutes,
                },
                repeats: true,
                allowWhileIdle: true,
              },
            });
          });
          continue;
        }

        const nextDueMs = computeReminderNextDueMs(reminder, nowMs);
        if (nextDueMs === null) continue;

        // If an overdue interval timer already fired for its current cycle and is not snoozed,
        // keep it in overdue state without re-scheduling another immediate alert.
        if (
          mode === 'interval' &&
          !snoozed &&
          nextDueMs <= nowMs &&
          typeof reminder.lastTriggeredMs === 'number' &&
          reminder.lastTriggeredMs >= nextDueMs
        ) {
          continue;
        }

        notifications.push({
          id: baseId,
          title: payload.title,
          body: payload.body,
          extra: payload.extra,
          channelId: DISCREET_NOTIFICATION_CHANNEL_ID,
          schedule: {
            at: new Date(Math.max(nextDueMs, nowMs + 1000)),
            allowWhileIdle: true,
          },
        });
      }

      if (notifications.length > 0) {
        await LocalNotifications.schedule({ notifications });
      }
      lastSyncedScheduleSignature = signature;
    } catch {
      // Allow retry on subsequent reminder/permission updates
    }
  },

  async triggerDiscreetBrowserAlert(
    discreetLockScreenText: string
  ): Promise<'native' | 'web' | 'none'> {
    const body = discreetLockScreenText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT;

    if (isNativePlatform()) {
      try {
        await ensureDiscreetAndroidChannel();
        const perm = await LocalNotifications.checkPermissions();
        if (perm.display === 'granted') {
          await LocalNotifications.schedule({
            notifications: [
              {
                id: TEST_ALERT_NOTIFICATION_ID,
                title: 'Interval Log',
                body, // Strictly neutral text — never expose medication names or dosages
                channelId: DISCREET_NOTIFICATION_CHANNEL_ID,
                schedule: {
                  at: new Date(Date.now() + 1000),
                  allowWhileIdle: true,
                },
              },
            ],
          });
          return 'native';
        }
      } catch {
        // Fall through to web notification fallback if native call fails
      }
    }

    if (this.isWebNotificationSupported() && Notification.permission === 'granted') {
      try {
        new Notification('Interval Log', {
          body,
          tag: 'interval-log-checkin',
        });
        return 'web';
      } catch {
        // Ignore browser notification exceptions in restricted WebViews
      }
    }

    return 'none';
  },
};
