import { EncryptedVaultEnvelope, ThemePreference } from '../types/health';
import { DEFAULT_THEME_PREFERENCE } from '../data/themes';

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

async function writeRaw(key: string, value: string): Promise<void> {
  const prefs = getCapacitorPreferences();
  if (prefs) {
    await prefs.set({ key, value });
    return;
  }
  window.localStorage.setItem(key, value);
}

async function removeRaw(key: string): Promise<void> {
  const prefs = getCapacitorPreferences();
  if (prefs) {
    await prefs.remove({ key });
    return;
  }
  window.localStorage.removeItem(key);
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
      const parsed = JSON.parse(raw) as EncryptedVaultEnvelope;
      if (
        typeof parsed.salt === 'string' &&
        typeof parsed.iv === 'string' &&
        typeof parsed.ciphertext === 'string'
      ) {
        return parsed;
      }
      return null;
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
