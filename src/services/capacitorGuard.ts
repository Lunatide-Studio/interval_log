export interface CapacitorFilesystemPlugin {
  writeFile(options: {
    path: string;
    data: string;
    directory?: string;
    encoding?: string;
  }): Promise<{ uri: string }>;
  deleteFile?(options: {
    path: string;
    directory?: string;
  }): Promise<void>;
}

export interface CapacitorSharePlugin {
  share(options: {
    title?: string;
    text?: string;
    url?: string;
    dialogTitle?: string;
  }): Promise<void>;
}

export interface CapacitorRuntimeStatus {
  isNative: boolean;
  platform: string;
  plugins: string[];
  hasFilesystem: boolean;
  hasShare: boolean;
  hasLocalNotifications: boolean;
}

interface CapacitorBridgeLike {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: Record<string, unknown> & {
    Filesystem?: CapacitorFilesystemPlugin;
    Share?: CapacitorSharePlugin;
    LocalNotifications?: { schedule?: unknown };
  };
}

function getCapacitorBridge(): CapacitorBridgeLike | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Capacitor?: CapacitorBridgeLike }).Capacitor;
}

export function getCapacitorRuntimeStatus(): CapacitorRuntimeStatus {
  const cap = getCapacitorBridge();
  const isNative =
    typeof cap?.isNativePlatform === 'function' ? Boolean(cap.isNativePlatform()) : false;
  const rawPlatform =
    typeof cap?.getPlatform === 'function' ? cap.getPlatform() : undefined;
  const platform =
    typeof rawPlatform === 'string' && rawPlatform.trim()
      ? rawPlatform.trim()
      : isNative
        ? 'native'
        : 'web';

  const rawPlugins = cap?.Plugins;
  const plugins =
    rawPlugins && typeof rawPlugins === 'object'
      ? Object.keys(rawPlugins)
          .filter((key) => rawPlugins[key] !== undefined && rawPlugins[key] !== null)
          .sort()
      : [];

  const hasFilesystem = Boolean(
    rawPlugins?.Filesystem && typeof rawPlugins.Filesystem.writeFile === 'function'
  );
  const hasShare = Boolean(
    rawPlugins?.Share && typeof rawPlugins.Share.share === 'function'
  );
  const hasLocalNotifications = Boolean(
    rawPlugins?.LocalNotifications &&
      typeof rawPlugins.LocalNotifications.schedule === 'function'
  );

  return {
    isNative,
    platform,
    plugins,
    hasFilesystem,
    hasShare,
    hasLocalNotifications,
  };
}

export function getCapacitorPlugins(): {
  Filesystem?: CapacitorFilesystemPlugin;
  Share?: CapacitorSharePlugin;
  status: CapacitorRuntimeStatus;
} {
  const status = getCapacitorRuntimeStatus();
  if (!status.isNative) {
    return { status };
  }
  const rawPlugins = getCapacitorBridge()?.Plugins;
  return {
    Filesystem: status.hasFilesystem ? rawPlugins?.Filesystem : undefined,
    Share: status.hasShare ? rawPlugins?.Share : undefined,
    status,
  };
}

export function getMissingNativeExportPlugins(
  status: CapacitorRuntimeStatus,
  required: Array<'Filesystem' | 'Share'>
): Array<'Filesystem' | 'Share'> {
  if (!status.isNative) return [];
  const missing: Array<'Filesystem' | 'Share'> = [];
  if (required.includes('Filesystem') && !status.hasFilesystem) {
    missing.push('Filesystem');
  }
  if (required.includes('Share') && !status.hasShare) {
    missing.push('Share');
  }
  return missing;
}

export function formatMissingNativePluginsError(
  status: CapacitorRuntimeStatus,
  missing: Array<'Filesystem' | 'Share'>
): string {
  const label = missing.length === 1 ? 'plugin' : 'plugins';
  const registered = status.plugins.length > 0 ? status.plugins.join(', ') : 'none';
  return `Native Capacitor ${label} missing on ${status.platform}: ${missing.join(', ')} (registered: ${registered}).`;
}
