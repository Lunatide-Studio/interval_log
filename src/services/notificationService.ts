import { MedicationReminder } from '../types/health';

export const DEFAULT_DISCREET_NOTIFICATION_TEXT = 'Interval Log: Daily Check-in';

interface CapacitorLocalNotificationsPlugin {
  requestPermissions(): Promise<{ display: string }>;
  schedule(options: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule?: { on?: { hour: number; minute: number }; repeats?: boolean; allowWhileIdle?: boolean };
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

export function computeReminderNotificationId(
  reminder: Pick<MedicationReminder, 'id' | 'time' | 'label' | 'notificationId'>,
  usedIds?: Set<number>
): number {
  const MIN_ID = 10000;
  const RANGE = 2000000000;

  if (
    typeof reminder.notificationId === 'number' &&
    Number.isSafeInteger(reminder.notificationId) &&
    reminder.notificationId > 0 &&
    (!usedIds || !usedIds.has(reminder.notificationId))
  ) {
    usedIds?.add(reminder.notificationId);
    return reminder.notificationId;
  }

  const seed = `${reminder.id}|${reminder.time}|${reminder.label}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let candidate = MIN_ID + ((hash >>> 0) % RANGE);
  if (usedIds) {
    while (usedIds.has(candidate)) {
      candidate = candidate + 1 >= MIN_ID + RANGE ? MIN_ID : candidate + 1;
    }
    usedIds.add(candidate);
  }
  return candidate;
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
    const nativePlugin = getCapacitorNotifications();
    if (!nativePlugin) return;

    try {
      const pending = await nativePlugin.getPending();
      if (pending.notifications.length > 0) {
        await nativePlugin.cancel({ notifications: pending.notifications });
      }
      const enabled = reminders
        .filter((r) => r.enabled)
        .slice()
        .sort((a, b) => a.time.localeCompare(b.time));
      if (enabled.length === 0) return;

      const usedIds = new Set<number>();
      await nativePlugin.schedule({
        notifications: enabled.map((reminder) => {
          const [hourStr, minStr] = reminder.time.split(':');
          const id = computeReminderNotificationId(reminder, usedIds);
          return {
            id,
            title: 'Interval Log',
            body: bodyText, // Never include medication names on lock screen
            schedule: {
              on: {
                hour: Number(hourStr) || 9,
                minute: Number(minStr) || 0,
              },
              repeats: true,
              allowWhileIdle: true,
            },
          };
        }),
      });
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
