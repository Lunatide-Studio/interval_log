import { Capacitor } from '@capacitor/core';

export type ScreenSecurityStatus =
  | 'applied'
  | 'unsupported_web'
  | 'plugin_unavailable'
  | 'error';

interface ScreenSecurityBridgePlugin {
  setFlagSecure?: (options: { enabled: boolean }) => Promise<void> | void;
  setEnabled?: (options: { enabled: boolean }) => Promise<void> | void;
  enable?: () => Promise<void> | void;
  disable?: () => Promise<void> | void;
}

function getCapacitorPlugins(): Record<string, ScreenSecurityBridgePlugin | undefined> {
  const cap = (
    window as unknown as {
      Capacitor?: {
        Plugins?: Record<string, ScreenSecurityBridgePlugin | undefined>;
      };
    }
  )?.Capacitor;
  return cap?.Plugins ?? {};
}

export function isNativeAndroidDevice(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

/**
 * Applies optional Android FLAG_SECURE (prevents screenshots, screen recording,
 * and app-switcher previews) via a native Capacitor plugin bridge when available.
 * Safe no-op on web/PWA/iOS or when the native wrapper omits a security plugin.
 */
export const screenSecurityService = {
  isNativeAndroid(): boolean {
    return isNativeAndroidDevice();
  },

  async setFlagSecure(enabled: boolean): Promise<ScreenSecurityStatus> {
    if (!isNativeAndroidDevice()) {
      return 'unsupported_web';
    }

    const plugins = getCapacitorPlugins();
    const screenSecurity = plugins.ScreenSecurity;
    const flagSecure = plugins.FlagSecure;
    const privacyScreen = plugins.PrivacyScreen;

    try {
      if (typeof screenSecurity?.setFlagSecure === 'function') {
        await screenSecurity.setFlagSecure({ enabled });
        return 'applied';
      }
      if (typeof flagSecure?.setEnabled === 'function') {
        await flagSecure.setEnabled({ enabled });
        return 'applied';
      }
      if (enabled && typeof flagSecure?.enable === 'function') {
        await flagSecure.enable();
        return 'applied';
      }
      if (!enabled && typeof flagSecure?.disable === 'function') {
        await flagSecure.disable();
        return 'applied';
      }
      if (enabled && typeof privacyScreen?.enable === 'function') {
        await privacyScreen.enable();
        return 'applied';
      }
      if (!enabled && typeof privacyScreen?.disable === 'function') {
        await privacyScreen.disable();
        return 'applied';
      }
      return 'plugin_unavailable';
    } catch {
      return 'error';
    }
  },
};
