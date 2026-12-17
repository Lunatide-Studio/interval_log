import { ThemeIntensity, ThemePreference } from '../types/health';

export interface ThemeColorSwatch {
  id: string;
  name: string;
  primary: string;
  hoverLight: string;
  hoverDark: string;
  textLight: string; // >= 4.5:1 against light surfaces
  textDark: string; // >= 4.5:1 against dark surfaces
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return { r, g, b };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex(
    a.r + (b.r - a.r) * weightB,
    a.g + (b.g - a.g) * weightB,
    a.b + (b.b - a.b) * weightB
  );
}

function buildSwatch(id: string, name: string, primary: string): ThemeColorSwatch {
  return {
    id,
    name,
    primary,
    hoverLight: mixHex(primary, '#000000', 0.14),
    hoverDark: mixHex(primary, '#FFFFFF', 0.14),
    textLight: mixHex(primary, '#000000', 0.24),
    textDark: mixHex(primary, '#FFFFFF', 0.58),
  };
}

export const FREE_THEME_SWATCH_IDS = [
  'sage',
  'teal',
  'ocean',
  'lavender',
  'berry',
  'coral',
  'amber',
  'slate',
] as const;

export const SUPPORTER_THEME_SWATCH_IDS = [
  'eucalyptus',
  'cobalt',
  'indigo',
  'plum',
  'mauve',
  'terracotta',
  'ochre',
  'sand',
  'espresso',
  'charcoal',
  'steel',
  'mint',
  'olive',
  'forest',
  'navy',
  'warm-gray',
] as const;

export const FREE_THEME_SWATCHES: ThemeColorSwatch[] = [
  buildSwatch('sage', 'Sage', '#4A7C59'),
  buildSwatch('teal', 'Teal', '#267373'),
  buildSwatch('ocean', 'Ocean', '#2B6CB0'),
  buildSwatch('lavender', 'Lavender', '#6B5B95'),
  buildSwatch('berry', 'Berry', '#88425B'),
  buildSwatch('coral', 'Coral', '#B04A42'),
  buildSwatch('amber', 'Amber', '#945B1E'),
  buildSwatch('slate', 'Slate', '#4A5568'),
];

export const SUPPORTER_THEME_SWATCHES: ThemeColorSwatch[] = [
  buildSwatch('eucalyptus', 'Eucalyptus', '#3D7A6E'),
  buildSwatch('cobalt', 'Cobalt', '#345995'),
  buildSwatch('indigo', 'Indigo', '#4C51BF'),
  buildSwatch('plum', 'Plum', '#744270'),
  buildSwatch('mauve', 'Mauve', '#854D62'),
  buildSwatch('terracotta', 'Terracotta', '#A34F3C'),
  buildSwatch('ochre', 'Ochre', '#8F6024'),
  buildSwatch('sand', 'Sand', '#75664B'),
  buildSwatch('espresso', 'Espresso', '#63483B'),
  buildSwatch('charcoal', 'Charcoal', '#3D4450'),
  buildSwatch('steel', 'Steel', '#46637F'),
  buildSwatch('mint', 'Mint', '#2E785F'),
  buildSwatch('olive', 'Olive', '#5D6E32'),
  buildSwatch('forest', 'Forest', '#2F6644'),
  buildSwatch('navy', 'Navy', '#2C446E'),
  buildSwatch('warm-gray', 'Warm Gray', '#66615C'),
];

export const THEME_SWATCHES: ThemeColorSwatch[] = [
  ...FREE_THEME_SWATCHES,
  ...SUPPORTER_THEME_SWATCHES,
];

export const DEFAULT_THEME_PREFERENCE: ThemePreference = {
  mode: 'light',
  colorId: 'sage',
  intensity: 'balanced',
};

interface IntensityProfile {
  lightAppMix: number;
  lightCardMix: number;
  lightSubtleMix: number;
  lightSoftAlpha: number;
  lightBorderAlpha: number;
  lightChromeMix: number;
  darkAppMix: number;
  darkCardMix: number;
  darkSubtleMix: number;
  darkSoftAlpha: number;
  darkBorderAlpha: number;
  darkChromeMix: number;
  shadowAlpha: number;
}

const INTENSITY_PROFILES: Record<ThemeIntensity, IntensityProfile> = {
  subtle: {
    lightAppMix: 0.04,
    lightCardMix: 0.01,
    lightSubtleMix: 0.05,
    lightSoftAlpha: 0.09,
    lightBorderAlpha: 0.22,
    lightChromeMix: 0.06,
    darkAppMix: 0.06,
    darkCardMix: 0.05,
    darkSubtleMix: 0.08,
    darkSoftAlpha: 0.16,
    darkBorderAlpha: 0.28,
    darkChromeMix: 0.08,
    shadowAlpha: 0.06,
  },
  balanced: {
    lightAppMix: 0.10,
    lightCardMix: 0.025,
    lightSubtleMix: 0.09,
    lightSoftAlpha: 0.14,
    lightBorderAlpha: 0.30,
    lightChromeMix: 0.11,
    darkAppMix: 0.13,
    darkCardMix: 0.10,
    darkSubtleMix: 0.14,
    darkSoftAlpha: 0.24,
    darkBorderAlpha: 0.36,
    darkChromeMix: 0.16,
    shadowAlpha: 0.10,
  },
  vibrant: {
    lightAppMix: 0.15,
    lightCardMix: 0.045,
    lightSubtleMix: 0.13,
    lightSoftAlpha: 0.20,
    lightBorderAlpha: 0.40,
    lightChromeMix: 0.16,
    darkAppMix: 0.18,
    darkCardMix: 0.14,
    darkSubtleMix: 0.19,
    darkSoftAlpha: 0.30,
    darkBorderAlpha: 0.48,
    darkChromeMix: 0.22,
    shadowAlpha: 0.15,
  },
};

export function isFreeThemeSwatch(colorId: string): boolean {
  return (FREE_THEME_SWATCH_IDS as readonly string[]).includes(colorId);
}

export function isFreeThemeIntensity(intensity: ThemeIntensity): boolean {
  return intensity === 'balanced';
}

export function sanitizeThemePreference(
  pref: ThemePreference,
  isSupporterUnlocked: boolean
): ThemePreference {
  const validColorExists = THEME_SWATCHES.some((s) => s.id === pref.colorId);
  const safeColorId =
    validColorExists && (isSupporterUnlocked || isFreeThemeSwatch(pref.colorId))
      ? pref.colorId
      : DEFAULT_THEME_PREFERENCE.colorId;

  const rawIntensity: ThemeIntensity =
    pref.intensity === 'subtle' ||
    pref.intensity === 'balanced' ||
    pref.intensity === 'vibrant'
      ? pref.intensity
      : 'balanced';
  const safeIntensity: ThemeIntensity =
    isSupporterUnlocked || isFreeThemeIntensity(rawIntensity)
      ? rawIntensity
      : 'balanced';

  return {
    mode: pref.mode === 'dark' ? 'dark' : 'light',
    colorId: safeColorId,
    intensity: safeIntensity,
  };
}

/**
 * Offline SHA-256 verification for Supporter Passkeys (plain-text codes are never stored in source).
 *
 * To generate a SHA-256 hex digest for a new Ko-fi supporter passkey:
 *   In Node.js:
 *   node -e "const c=require('crypto');console.log(c.createHash('sha256').update('your-passkey'.trim().toLowerCase()).digest('hex'))"
 *
 * Add resulting 64-char lowercase hex digests below or via VITE_SUPPORTER_PASSKEY_HASHES (comma-separated).
 */
export const ALLOWED_PASSKEY_HASHES = new Set<string>([
  '0d8def675b03970f2cf71c3a1018403f7f04060bc852a12292bd20e466aae08b',
  'bb78550b59c1258c6ceddad12dc2cc8821b7fe54b78a4bfd85b19fbf5324a0b7',
  'decb80093ce25792bb77ef1857373628f5481e7935b081abd7055d2b8b3f01e6',
]);

function getAllowedSupporterPasskeyHashes(): Set<string> {
  const hashes = new Set<string>(ALLOWED_PASSKEY_HASHES);
  const envHashes =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_SUPPORTER_PASSKEY_HASHES === 'string'
      ? import.meta.env.VITE_SUPPORTER_PASSKEY_HASHES
      : '';
  if (envHashes) {
    for (const part of envHashes.split(',')) {
      const normalized = part.trim().toLowerCase();
      if (/^[a-f0-9]{64}$/.test(normalized)) {
        hashes.add(normalized);
      }
    }
  }
  return hashes;
}

export async function verifySupporterPasskeyOffline(
  rawPasskey: string
): Promise<boolean> {
  const normalized = rawPasskey.trim().toLowerCase();
  if (!normalized) return false;
  if (typeof crypto === 'undefined' || !crypto.subtle?.digest) {
    return false;
  }
  try {
    const encoded = new TextEncoder().encode(normalized);
    const digestBuffer = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digestBuffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
    return getAllowedSupporterPasskeyHashes().has(hex);
  } catch {
    return false;
  }
}

export function getSwatchById(colorId: string): ThemeColorSwatch {
  return THEME_SWATCHES.find((s) => s.id === colorId) ?? THEME_SWATCHES[0];
}

export function applyThemeToDocument(pref: ThemePreference): void {
  const root = document.documentElement;
  const swatch = getSwatchById(pref.colorId);
  const intensity: ThemeIntensity = pref.intensity ?? 'balanced';
  const profile = INTENSITY_PROFILES[intensity];
  const { r, g, b } = hexToRgb(swatch.primary);
  const isDark = pref.mode === 'dark';

  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  // Tinted App Background & Card Surfaces
  const bgApp = isDark
    ? mixHex('#121417', swatch.primary, profile.darkAppMix)
    : mixHex('#F8F9FA', swatch.primary, profile.lightAppMix);

  const bgCard = isDark
    ? mixHex('#1B1E23', swatch.primary, profile.darkCardMix)
    : mixHex('#FFFFFF', swatch.primary, profile.lightCardMix);

  const bgSubtle = isDark
    ? mixHex('#232830', swatch.primary, profile.darkSubtleMix)
    : mixHex('#F1F3F5', swatch.primary, profile.lightSubtleMix);

  const chromeBg = isDark
    ? mixHex('#16191E', swatch.primary, profile.darkChromeMix)
    : mixHex('#FFFFFF', swatch.primary, profile.lightChromeMix);

  const softBg = `rgba(${r}, ${g}, ${b}, ${
    isDark ? profile.darkSoftAlpha : profile.lightSoftAlpha
  })`;
  const borderAccent = `rgba(${r}, ${g}, ${b}, ${
    isDark ? profile.darkBorderAlpha : profile.lightBorderAlpha
  })`;
  const cardShadow = isDark
    ? `0 4px 16px -4px rgba(0, 0, 0, 0.45), 0 2px 8px -2px rgba(${r}, ${g}, ${b}, ${profile.shadowAlpha})`
    : `0 4px 14px -4px rgba(${r}, ${g}, ${b}, ${profile.shadowAlpha}), 0 1px 3px rgba(17, 24, 39, 0.04)`;

  root.style.setProperty('--bg-app', bgApp);
  root.style.setProperty('--bg-canvas', bgApp);
  root.style.setProperty('--bg-card', bgCard);
  root.style.setProperty('--bg-subtle', bgSubtle);
  root.style.setProperty('--chrome-bg', chromeBg);
  root.style.setProperty('--border-hairline', borderAccent);
  root.style.setProperty('--card-shadow', cardShadow);

  root.style.setProperty('--accent-primary', swatch.primary);
  root.style.setProperty(
    '--accent-primary-hover',
    isDark ? swatch.hoverDark : swatch.hoverLight
  );
  root.style.setProperty('--accent-soft-bg', softBg);
  root.style.setProperty('--accent-border', borderAccent);
  root.style.setProperty(
    '--accent-text',
    isDark ? swatch.textDark : swatch.textLight
  );
  root.style.setProperty(
    '--accent-nav-active',
    isDark ? swatch.textDark : swatch.primary
  );

  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.content = chromeBg;
  }
}
