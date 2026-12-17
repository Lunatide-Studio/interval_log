import { MedicationReminder } from '../types/health';
import {
  computeReminderNextDueMs,
  computeReminderNotificationId,
  hasActiveReminderSnooze,
  parseHHMM,
  resolveReminderRepeatRule,
  resolveReminderScheduleMode,
} from './clinicalAnalytics';

export const DEFAULT_DISCREET_NOTIFICATION_TEXT = 'Interval Log: Daily Check-in';

export { computeReminderNotificationId };

interface CapacitorLocalNotificationsPlugin {
  requestPermissions(): Promise<{ display: string }>;
  schedule(options: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule?: {
        on?: { hour: number; minute: number };
        at?: Date;
        repeats?: boolean;
        allowWhileIdle?: boolean;
      };
    }>;
  }): Promise<void>;
  cancel(options: { notifications: Array<{ id: number }> }): Promise<void>;
  getPending(): Promise<{ notifications: Array<{ id: number }> }>;
}

function getCapacitorNotifications(): CapacitorLocalNotificationsPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: { LocalNotifications?: CapacitorLocalNotificationsPlugin };
    };
  }).Capacitor;

  const isNative =
    typeof cap?.isNativePlatform === 'function' ? cap.isNativePlatform() : false;
  if (isNative && cap?.Plugins?.LocalNotifications) {
    return cap.Plugins.LocalNotifications;
  }
  return null;
}

let lastSyncedScheduleSignature: string | null = null;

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

export function buildReminderScheduleSignature(
  reminders: MedicationReminder[],
  discreetLockScreenText: string
): string {
  const bodyText = discreetLockScreenText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT;
  const normalized = reminders
    .map((r) => ({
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
    }))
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

  async requestPermission(): Promise<'granted' | 'denied' | 'default'> {
    const nativePlugin = getCapacitorNotifications();
    if (nativePlugin) {
      const res = await nativePlugin.requestPermissions();
      return res.display === 'granted' ? 'granted' : 'denied';
    }
    if (this.isWebNotificationSupported()) {
      return await Notification.requestPermission();
    }
    return 'denied';
  },

  async syncScheduledReminders(
    reminders: MedicationReminder[],
    discreetLockScreenText: string
  ): Promise<void> {
    const bodyText = discreetLockScreenText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT;
    const signature = buildReminderScheduleSignature(reminders, bodyText);
    if (signature === lastSyncedScheduleSignature) return;

    const nativePlugin = getCapacitorNotifications();
    if (!nativePlugin) {
      lastSyncedScheduleSignature = signature;
      return;
    }

    try {
      const pending = await nativePlugin.getPending();
      if (pending.notifications.length > 0) {
        await nativePlugin.cancel({ notifications: pending.notifications });
      }

      const enabled = reminders.filter((r) => r.enabled);
      if (enabled.length === 0) {
        lastSyncedScheduleSignature = signature;
        return;
      }

      const nowMs = Date.now();
      const usedIds = new Set<number>();
      const notifications: Array<{
        id: number;
        title: string;
        body: string;
        schedule: {
          on?: { hour: number; minute: number };
          at?: Date;
          repeats?: boolean;
          allowWhileIdle?: boolean;
        };
      }> = [];

      for (const reminder of enabled) {
        const id = computeReminderNotificationId(reminder, usedIds);
        const mode = resolveReminderScheduleMode(reminder);
        const rule = resolveReminderRepeatRule(reminder);
        const snoozed = hasActiveReminderSnooze(reminder);

        if (mode === 'fixed_time' && rule === 'daily' && !snoozed) {
          const parsed = parseHHMM(reminder.time);
          if (!parsed) continue;
          notifications.push({
            id,
            title: 'Interval Log',
            body: bodyText, // Never include medication names or conditions on lock screen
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
          id,
          title: 'Interval Log',
          body: bodyText, // Never include medication names or conditions on lock screen
          schedule: {
            at: new Date(Math.max(nextDueMs, nowMs + 1000)),
            allowWhileIdle: true,
          },
        });
      }

      if (notifications.length > 0) {
        await nativePlugin.schedule({ notifications });
      }
      lastSyncedScheduleSignature = signature;
    } catch {
      // Safe fallback when running outside native container
    }
  },

  triggerDiscreetBrowserAlert(discreetLockScreenText: string): void {
    const body = discreetLockScreenText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT;
    if (this.isWebNotificationSupported() && Notification.permission === 'granted') {
      try {
        new Notification('Interval Log', {
          body,
          tag: 'interval-log-checkin',
        });
      } catch {
        // Ignore browser notification exceptions in restricted WebViews
      }
    }
  },
};
