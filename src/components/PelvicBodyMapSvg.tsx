import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';
import {
  PainQualityType,
  PelvicLabelPreferences,
  PelvicPainPin,
  PelvicPainZone,
} from '../types/health';
import {
  isMarkerRadiating,
  PainLoggedSummaryAccordion,
  PainMarkerPin,
  PainQualityPopover,
  PainSymbolGuide,
  PainUndoPill,
  PainUndoToast,
  usePainPinHistory,
} from './painMapShared';

const PELVIC_VIEWBOX_W = 240;
const PELVIC_VIEWBOX_H = 310;

export const PELVIC_LABEL_PREFS_STORAGE_KEY = 'interval_log_pelvic_label_prefs_v1';

export const DEFAULT_PELVIC_LABEL_PREFS: PelvicLabelPreferences = {
  showUterusOvaryRefs: true,
  showVaginalVulvaTerms: true,
  showInternalQuickButtons: true,
};

export function loadPelvicLabelPrefs(): PelvicLabelPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_PELVIC_LABEL_PREFS };
  try {
    const raw = window.localStorage.getItem(PELVIC_LABEL_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PELVIC_LABEL_PREFS };
    const parsed = JSON.parse(raw) as Partial<PelvicLabelPreferences>;
    return {
      showUterusOvaryRefs:
        typeof parsed.showUterusOvaryRefs === 'boolean'
          ? parsed.showUterusOvaryRefs
          : DEFAULT_PELVIC_LABEL_PREFS.showUterusOvaryRefs,
      showVaginalVulvaTerms:
        typeof parsed.showVaginalVulvaTerms === 'boolean'
          ? parsed.showVaginalVulvaTerms
          : DEFAULT_PELVIC_LABEL_PREFS.showVaginalVulvaTerms,
      showInternalQuickButtons:
        typeof parsed.showInternalQuickButtons === 'boolean'
          ? parsed.showInternalQuickButtons
          : DEFAULT_PELVIC_LABEL_PREFS.showInternalQuickButtons,
    };
  } catch {
    return { ...DEFAULT_PELVIC_LABEL_PREFS };
  }
}

export function savePelvicLabelPrefs(prefs: PelvicLabelPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PELVIC_LABEL_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export type PelvicInternalRegionCode =
  | 'deep_internal'
  | 'outer_pelvic'
  | 'pelvic_floor';

export function getPelvicRegionLabel(
  regionCode: string | undefined,
  prefs: PelvicLabelPreferences,
  fallbackLabel = 'Pelvic Spot'
): string {
  switch (regionCode) {
    case 'rlq_abdomen':
      return 'Lower Right Abdomen';
    case 'llq_abdomen':
      return 'Lower Left Abdomen';
    case 'lower_center_abdomen':
      return 'Lower Center Abdomen';
    case 'right_pelvic_side':
      return prefs.showUterusOvaryRefs
        ? 'Right Pelvic Side (Right Ovary Area)'
        : 'Right Pelvic Side';
    case 'left_pelvic_side':
      return prefs.showUterusOvaryRefs
        ? 'Left Pelvic Side (Left Ovary Area)'
        : 'Left Pelvic Side';
    case 'center_pelvic':
      return prefs.showUterusOvaryRefs
        ? 'Center Pelvic (Uterus / Bladder Area)'
        : 'Center Pelvic';
    case 'right_groin':
      return 'Right Groin';
    case 'left_groin':
      return 'Left Groin';
    case 'front_right_upper_thigh':
      return 'Front Right Upper Thigh';
    case 'front_left_upper_thigh':
      return 'Front Left Upper Thigh';
    case 'lower_back_right':
      return 'Lower Back (Right)';
    case 'lower_back_left':
      return 'Lower Back (Left)';
    case 'lower_back_center':
      return 'Center Lower Back';
    case 'tailbone_sacrum':
      return 'Tailbone / Sacrum';
    case 'right_hip_glute':
      return 'Right Hip / Glute';
    case 'left_hip_glute':
      return 'Left Hip / Glute';
    case 'back_right_upper_thigh':
      return 'Back Right Upper Thigh';
    case 'back_left_upper_thigh':
      return 'Back Left Upper Thigh';
    case 'deep_internal':
      return prefs.showVaginalVulvaTerms
        ? 'Deep Inside (Vaginal / Internal)'
        : 'Deep Internal Pelvic';
    case 'outer_pelvic':
      return prefs.showVaginalVulvaTerms
        ? 'Outer Pelvic / Vulva Area'
        : 'Outer Pelvic Area';
    case 'pelvic_floor':
      return 'Pelvic Floor (Between Front & Back)';
    default:
      return fallbackLabel;
  }
}

// Gender-neutral lower-ribs-to-mid-thigh anatomical silhouette (240 x 310, center x = 120)
const PELVIC_SILHOUETTE_PATH =
  'M 64 16 ' +
  'C 66 42, 62 66, 56 88 ' +
  'C 48 118, 36 146, 38 184 ' +
  'C 40 218, 46 254, 52 292 ' +
  'L 106 292 ' +
  'C 110 256, 113 224, 115 202 ' +
  'C 117 195, 123 195, 125 202 ' +
  'C 127 224, 130 256, 134 292 ' +
  'L 188 292 ' +
  'C 194 254, 200 218, 202 184 ' +
  'C 204 146, 192 118, 184 88 ' +
  'C 178 66, 174 42, 176 16 ' +
  'Z';

export function detectPelvicRegion(
  view: 'front' | 'back',
  xPct: number,
  yPct: number,
  prefs: PelvicLabelPreferences
): { regionCode: string; regionLabel: string; pelvicZone: PelvicPainZone } {
  const vx = (xPct / 100) * PELVIC_VIEWBOX_W;
  const vy = (yPct / 100) * PELVIC_VIEWBOX_H;

  // Anatomical Right vs Left depends on anterior (viewer left = Right) vs posterior (viewer left = Left)
  const isViewerLeft = vx < 120;
  const side: 'Left' | 'Right' =
    view === 'front' ? (isViewerLeft ? 'Right' : 'Left') : isViewerLeft ? 'Left' : 'Right';
  const distFromMid = Math.abs(vx - 120);

  if (view === 'front') {
    // Lower Abdomen
    if (vy < 116) {
      if (distFromMid <= 20) {
        const regionCode = 'lower_center_abdomen';
        return {
          regionCode,
          regionLabel: getPelvicRegionLabel(regionCode, prefs),
          pelvicZone: 'suprapubic',
        };
      }
      const regionCode = side === 'Right' ? 'rlq_abdomen' : 'llq_abdomen';
      return {
        regionCode,
        regionLabel: getPelvicRegionLabel(regionCode, prefs),
        pelvicZone: side === 'Right' ? 'rlq' : 'llq',
      };
    }

    // Main Pelvic Bowl
    if (vy < 176) {
      if (distFromMid <= 22) {
        const regionCode = 'center_pelvic';
        return {
          regionCode,
          regionLabel: getPelvicRegionLabel(regionCode, prefs),
          pelvicZone: 'suprapubic',
        };
      }
      const regionCode = side === 'Right' ? 'right_pelvic_side' : 'left_pelvic_side';
      return {
        regionCode,
        regionLabel: getPelvicRegionLabel(regionCode, prefs),
        pelvicZone: side === 'Right' ? 'rlq' : 'llq',
      };
    }

    // Groin Crease & Pubic Transition vs Outer Thigh
    if (vy < 214) {
      if (distFromMid <= 17 && vy < 198) {
        const regionCode = 'center_pelvic';
        return {
          regionCode,
          regionLabel: getPelvicRegionLabel(regionCode, prefs),
          pelvicZone: 'suprapubic',
        };
      }
      if (vy < 208 && distFromMid < 44) {
        const regionCode = side === 'Right' ? 'right_groin' : 'left_groin';
        return {
          regionCode,
          regionLabel: getPelvicRegionLabel(regionCode, prefs),
          pelvicZone: side === 'Right' ? 'rlq' : 'llq',
        };
      }
    }

    const regionCode =
      side === 'Right' ? 'front_right_upper_thigh' : 'front_left_upper_thigh';
    return {
      regionCode,
      regionLabel: getPelvicRegionLabel(regionCode, prefs),
      pelvicZone: 'thighs',
    };
  }

  // Posterior (Back)
  if (vy < 118) {
    if (distFromMid <= 18) {
      const regionCode = 'lower_back_center';
      return {
        regionCode,
        regionLabel: getPelvicRegionLabel(regionCode, prefs),
        pelvicZone: 'lower_back',
      };
    }
    const regionCode = side === 'Right' ? 'lower_back_right' : 'lower_back_left';
    return {
      regionCode,
      regionLabel: getPelvicRegionLabel(regionCode, prefs),
      pelvicZone: 'lower_back',
    };
  }

  if (vy < 166 && distFromMid <= 20) {
    const regionCode = 'tailbone_sacrum';
    return {
      regionCode,
      regionLabel: getPelvicRegionLabel(regionCode, prefs),
      pelvicZone: 'lower_back',
    };
  }

  if (vy < 212) {
    const regionCode = side === 'Right' ? 'right_hip_glute' : 'left_hip_glute';
    return {
      regionCode,
      regionLabel: getPelvicRegionLabel(regionCode, prefs),
      pelvicZone: 'lower_back',
    };
  }

  const regionCode =
    side === 'Right' ? 'back_right_upper_thigh' : 'back_left_upper_thigh';
  return {
    regionCode,
    regionLabel: getPelvicRegionLabel(regionCode, prefs),
    pelvicZone: 'thighs',
  };
}

function getLegacyPelvicAnchor(zone: PelvicPainZone): {
  view: 'front' | 'back';
  x: number;
  y: number;
  regionCode: string;
} {
  switch (zone) {
    case 'rlq':
      return { view: 'front', x: 34, y: 31, regionCode: 'rlq_abdomen' };
    case 'llq':
      return { view: 'front', x: 66, y: 31, regionCode: 'llq_abdomen' };
    case 'suprapubic':
      return { view: 'front', x: 50, y: 48, regionCode: 'center_pelvic' };
    case 'lower_back':
      return { view: 'back', x: 50, y: 29, regionCode: 'lower_back_center' };
    case 'thighs':
      return { view: 'front', x: 32, y: 78, regionCode: 'front_right_upper_thigh' };
  }
}

export function synthesizeLegacyPelvicPins(
  zones: PelvicPainZone[],
  prefs: PelvicLabelPreferences = DEFAULT_PELVIC_LABEL_PREFS
): PelvicPainPin[] {
  return zones.map((zone, idx) => {
    const anchor = getLegacyPelvicAnchor(zone);
    return {
      id: `pelvic-legacy-${zone}-${idx}`,
      view: anchor.view,
      x: anchor.x,
      y: anchor.y,
      regionCode: anchor.regionCode,
      regionLabel: getPelvicRegionLabel(anchor.regionCode, prefs),
      pelvicZone: zone,
      qualities: [],
      radiates: false,
      radiating: false,
    };
  });
}

const INTERNAL_QUICK_CODES: PelvicInternalRegionCode[] = [
  'deep_internal',
  'outer_pelvic',
  'pelvic_floor',
];

interface PelvicBodyMapSvgProps {
  pins: PelvicPainPin[];
  labelPrefs: PelvicLabelPreferences;
  onChangePins: (nextPins: PelvicPainPin[]) => void;
}

export const PelvicBodyMapSvg: React.FC<PelvicBodyMapSvgProps> = ({
  pins,
  labelPrefs,
  onChangePins,
}) => {
  const [view, setView] = useState<'front' | 'back'>('front');
  const [eraserMode, setEraserMode] = useState<boolean>(false);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [recentPinId, setRecentPinId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const syncActivePinAfterUndo = useCallback((restoredPins: PelvicPainPin[]) => {
    setActivePinId((curr) =>
      curr && restoredPins.some((p) => p.id === curr) ? curr : null
    );
  }, []);

  const {
    canUndo,
    undoCount,
    undoState,
    commitPins,
    handleUndo,
    handleDismissUndo,
  } = usePainPinHistory(pins, onChangePins, syncActivePinAfterUndo);

  useEffect(() => {
    if (!recentPinId) return;
    const timer = window.setTimeout(() => {
      setRecentPinId((prev) => (prev === recentPinId ? null : prev));
    }, 620);
    return () => window.clearTimeout(timer);
  }, [recentPinId]);

  useEffect(() => {
    if (!activePinId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActivePinId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePinId]);

  const activePin = useMemo(
    () => pins.find((p) => p.id === activePinId) ?? null,
    [pins, activePinId]
  );

  const frontPinCount = useMemo(
    () => pins.filter((p) => p.view === 'front').length,
    [pins]
  );
  const backPinCount = useMemo(
    () => pins.filter((p) => p.view === 'back').length,
    [pins]
  );

  const currentViewPins = useMemo(
    () => pins.filter((p) => p.view === view),
    [pins, view]
  );

  const resolveDisplayLabel = useCallback(
    (pin: PelvicPainPin) =>
      getPelvicRegionLabel(pin.regionCode, labelPrefs, pin.regionLabel),
    [labelPrefs]
  );

  const handleToggleEraser = () => {
    setEraserMode((prev) => {
      const next = !prev;
      if (next) {
        setActivePinId(null);
      }
      return next;
    });
  };

  const handleSilhouetteTap = (e: React.MouseEvent<SVGGElement>) => {
    e.stopPropagation();
    if (eraserMode) {
      // Do not drop new pins when Eraser Mode is active
      return;
    }

    const svgEl = svgRef.current;
    if (!svgEl) return;

    let vx = 120;
    let vy = 135;
    const ctm = svgEl.getScreenCTM();
    if (ctm) {
      const pt = svgEl.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const transformed = pt.matrixTransform(ctm.inverse());
      vx = transformed.x;
      vy = transformed.y;
    } else {
      const rect = svgEl.getBoundingClientRect();
      vx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * PELVIC_VIEWBOX_W;
      vy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * PELVIC_VIEWBOX_H;
    }

    const xPct = Math.max(8, Math.min(92, Number(((vx / PELVIC_VIEWBOX_W) * 100).toFixed(2))));
    const yPct = Math.max(5, Math.min(95, Number(((vy / PELVIC_VIEWBOX_H) * 100).toFixed(2))));
    const detected = detectPelvicRegion(view, xPct, yPct, labelPrefs);

    const newPin: PelvicPainPin = {
      id: `pelvic-pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      view,
      x: xPct,
      y: yPct,
      regionCode: detected.regionCode,
      regionLabel: detected.regionLabel,
      pelvicZone: detected.pelvicZone,
      qualities: [],
      radiates: false,
      radiating: false,
    };

    commitPins([...pins, newPin]);
    setRecentPinId(newPin.id);
    setActivePinId(newPin.id);
  };

  const handleInternalQuickTap = (code: PelvicInternalRegionCode) => {
    const existing = pins.find((p) => p.view === 'internal' && p.regionCode === code);
    if (eraserMode) {
      if (existing) {
        handleRemovePin(existing.id);
      }
      return;
    }

    if (existing) {
      setActivePinId((prev) => (prev === existing.id ? null : existing.id));
      return;
    }

    const newPin: PelvicPainPin = {
      id: `pelvic-pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      view: 'internal',
      x: 50,
      y: 50,
      regionCode: code,
      regionLabel: getPelvicRegionLabel(code, labelPrefs),
      pelvicZone: 'suprapubic',
      qualities: [],
      radiates: false,
      radiating: false,
    };

    commitPins([...pins, newPin]);
    setRecentPinId(newPin.id);
    setActivePinId(newPin.id);
  };

  const handleTogglePinQuality = (pinId: string, quality: PainQualityType) => {
    commitPins(
      pins.map((p) => {
        if (p.id !== pinId) return p;
        const exists = p.qualities.includes(quality);
        return {
          ...p,
          qualities: exists
            ? p.qualities.filter((q) => q !== quality)
            : [...p.qualities, quality],
        };
      })
    );
  };

  const handleTogglePinRadiating = (pinId: string) => {
    commitPins(
      pins.map((p) => {
        if (p.id !== pinId) return p;
        const nextVal = !isMarkerRadiating(p);
        return { ...p, radiates: nextVal, radiating: nextVal };
      })
    );
  };

  const handleRemovePin = (pinId: string) => {
    const remaining = pins.filter((p) => p.id !== pinId);
    commitPins(remaining, 'Marker removed');
    if (activePinId === pinId) {
      setActivePinId(null);
    }
  };

  const handleClearAll = () => {
    if (pins.length === 0) return;
    commitPins([], 'All markers cleared');
    setActivePinId(null);
    setEraserMode(false);
  };

  const handleSelectPinChip = (pin: PelvicPainPin) => {
    setEraserMode(false);
    if (pin.view === 'front' || pin.view === 'back') {
      setView(pin.view);
    }
    setActivePinId((prev) => (prev === pin.id ? null : pin.id));
  };

  const svgPopoverPin =
    !eraserMode && activePin && (activePin.view === 'front' || activePin.view === 'back') && activePin.view === view
      ? activePin
      : null;

  const internalPopoverPin =
    !eraserMode && activePin && activePin.view === 'internal' ? activePin : null;

  const svgPopoverPositionStyle: React.CSSProperties | undefined = svgPopoverPin
    ? svgPopoverPin.y <= 34
      ? { top: `calc(${svgPopoverPin.y}% + 18px)` }
      : svgPopoverPin.y >= 68
        ? { bottom: `calc(${100 - svgPopoverPin.y}% + 18px)` }
        : { top: '50%', transform: 'translateY(-50%)' }
    : undefined;

  return (
    <div className="space-y-3">
      {/* Main Clinical Diagram Container (Adapts dynamically to active theme) */}
      <div
        className="relative rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
        onClick={() => {
          if (activePinId) setActivePinId(null);
        }}
      >
        {/* Header Bar: Anatomical View Label + [Front | Back] + Eraser Pill Toggle */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 mb-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="min-w-0">
            <span className="block text-xs font-semibold text-[var(--text-primary)]">
              {view === 'front' ? 'Front (Anterior)' : 'Back (Posterior)'}
            </span>
            <span
              className={`block text-[11px] ${
                eraserMode
                  ? 'font-medium text-red-600 dark:text-red-400'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {eraserMode
                ? 'Eraser active — tap any marker to remove it'
                : 'Tap anywhere on the pelvic diagram to drop a marker'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Pelvic pain diagram view"
              className="inline-flex items-center p-0.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-hairline)]"
            >
              <button
                type="button"
                onClick={() => setView('front')}
                aria-pressed={view === 'front'}
                className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  view === 'front'
                    ? 'text-white'
                    : 'bg-transparent text-[var(--text-secondary)]'
                }`}
                style={
                  view === 'front'
                    ? { backgroundColor: 'var(--accent-primary)' }
                    : undefined
                }
              >
                Front{frontPinCount > 0 ? ` (${frontPinCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setView('back')}
                aria-pressed={view === 'back'}
                className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  view === 'back'
                    ? 'text-white'
                    : 'bg-transparent text-[var(--text-secondary)]'
                }`}
                style={
                  view === 'back'
                    ? { backgroundColor: 'var(--accent-primary)' }
                    : undefined
                }
              >
                Back{backPinCount > 0 ? ` (${backPinCount})` : ''}
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleEraser}
              aria-pressed={eraserMode}
              aria-label={eraserMode ? 'Turn off eraser mode' : 'Turn on eraser mode'}
              className={`min-h-[38px] px-2.5 py-1 rounded-full text-xs font-semibold border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                eraserMode
                  ? 'text-white'
                  : 'bg-[var(--bg-card)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--accent-border)]'
              }`}
              style={
                eraserMode
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      borderColor: 'var(--accent-primary)',
                    }
                  : undefined
              }
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Eraser</span>
            </button>

            <PainUndoPill
              canUndo={canUndo}
              undoCount={undoCount}
              onUndo={handleUndo}
            />
          </div>
        </div>

        {/* Anatomical SVG Stage + Anchored Clinical Popover */}
        <div className="relative flex justify-center py-1">
          <div className="relative w-full max-w-[250px]">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${PELVIC_VIEWBOX_W} ${PELVIC_VIEWBOX_H}`}
              className="w-full h-auto select-none block"
              role="img"
              aria-label={
                view === 'front'
                  ? 'Anterior pelvic and lower abdomen clinical diagram. Tap directly to mark pain.'
                  : 'Posterior lower back, tailbone, and hip clinical diagram. Tap directly to mark pain.'
              }
            >
              {/* R / L Anatomical Orientation Markers */}
              <g aria-hidden="true">
                <rect
                  x="10"
                  y="10"
                  width="22"
                  height="20"
                  rx="10"
                  fill="var(--bg-card)"
                  stroke="var(--border-hairline)"
                  strokeWidth="1"
                />
                <text
                  x="21"
                  y="23.5"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--accent-text)"
                >
                  {view === 'front' ? 'R' : 'L'}
                </text>

                <rect
                  x="208"
                  y="10"
                  width="22"
                  height="20"
                  rx="10"
                  fill="var(--bg-card)"
                  stroke="var(--border-hairline)"
                  strokeWidth="1"
                />
                <text
                  x="219"
                  y="23.5"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--accent-text)"
                >
                  {view === 'front' ? 'L' : 'R'}
                </text>
              </g>

              {/* Clickable Gender-Neutral Pelvic Silhouette */}
              <g
                onClick={handleSilhouetteTap}
                className={eraserMode ? 'cursor-default' : 'cursor-crosshair'}
                role="button"
                tabIndex={0}
                aria-label={
                  eraserMode
                    ? 'Eraser active. Tap an existing marker to remove it.'
                    : 'Tap pelvic diagram to drop a pain marker'
                }
                onKeyDown={(e) => {
                  if (eraserMode) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const detected = detectPelvicRegion(view, 50, 46, labelPrefs);
                    const pin: PelvicPainPin = {
                      id: `pelvic-pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      view,
                      x: 50,
                      y: 46,
                      regionCode: detected.regionCode,
                      regionLabel: detected.regionLabel,
                      pelvicZone: detected.pelvicZone,
                      qualities: [],
                      radiates: false,
                      radiating: false,
                    };
                    commitPins([...pins, pin]);
                    setRecentPinId(pin.id);
                    setActivePinId(pin.id);
                  }
                }}
              >
                {/* Invisible finger-friendly edge padding */}
                <path
                  d={PELVIC_SILHOUETTE_PATH}
                  fill="transparent"
                  stroke="transparent"
                  strokeWidth="12"
                />

                {/* Visible Gender-Neutral Pelvic Outline */}
                <path
                  d={PELVIC_SILHOUETTE_PATH}
                  fill="var(--bg-card)"
                  stroke="var(--text-muted)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />

                {/* Subtle Anatomical Landmarks (Front vs Back) */}
                {view === 'front' ? (
                  <g
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    opacity="0.45"
                    pointerEvents="none"
                  >
                    {/* Subtle lower ribcage arches */}
                    <path d="M 74 34 Q 98 20 116 32" opacity="0.65" />
                    <path d="M 166 34 Q 142 20 124 32" opacity="0.65" />
                    {/* Subtle abdominal midline */}
                    <line
                      x1="120"
                      y1="30"
                      x2="120"
                      y2="112"
                      strokeDasharray="2 3"
                      opacity="0.45"
                    />
                    {/* Belly button reference */}
                    <circle
                      cx="120"
                      cy="66"
                      r="2.2"
                      fill="var(--text-muted)"
                      stroke="none"
                    />
                    {/* Iliac crest / hip bone contours */}
                    <path d="M 55 114 Q 68 126 78 144" opacity="0.7" />
                    <path d="M 185 114 Q 172 126 162 144" opacity="0.7" />
                    {/* Soft pelvic bowl & groin creases */}
                    <path d="M 60 144 Q 90 176 116 188" opacity="0.8" />
                    <path d="M 180 144 Q 150 176 124 188" opacity="0.8" />
                    <path d="M 102 184 Q 120 192 138 184" opacity="0.55" />
                  </g>
                ) : (
                  <g
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    opacity="0.45"
                    pointerEvents="none"
                  >
                    {/* Subtle lower rib contours */}
                    <path d="M 74 34 Q 96 26 112 34" opacity="0.55" />
                    <path d="M 166 34 Q 144 26 128 34" opacity="0.55" />
                    {/* Lower spine dashed line */}
                    <line
                      x1="120"
                      y1="22"
                      x2="120"
                      y2="132"
                      strokeDasharray="3 3"
                      opacity="0.8"
                    />
                    <path
                      d="M 117 48 L 123 48 M 117 76 L 123 76 M 117 104 L 123 104"
                      opacity="0.6"
                    />
                    {/* Lower back dimples (sacral dimples) */}
                    <circle
                      cx="104"
                      cy="126"
                      r="1.7"
                      fill="var(--text-muted)"
                      stroke="none"
                    />
                    <circle
                      cx="136"
                      cy="126"
                      r="1.7"
                      fill="var(--text-muted)"
                      stroke="none"
                    />
                    {/* Subtle tailbone / sacrum triangle */}
                    <path
                      d="M 108 134 L 132 134 L 120 162 Z"
                      opacity="0.5"
                      strokeDasharray="2 2"
                    />
                    {/* Glute contours */}
                    <path d="M 52 178 Q 84 206 116 190" opacity="0.85" />
                    <path d="M 188 178 Q 156 206 124 190" opacity="0.85" />
                  </g>
                )}
              </g>

              {/* Placed Clinical Pain Pins on Active View */}
              {currentViewPins.map((pin) => {
                const cx = (pin.x / 100) * PELVIC_VIEWBOX_W;
                const cy = (pin.y / 100) * PELVIC_VIEWBOX_H;
                return (
                  <PainMarkerPin
                    key={pin.id}
                    marker={pin}
                    displayLabel={resolveDisplayLabel(pin)}
                    cx={cx}
                    cy={cy}
                    isSelected={!eraserMode && pin.id === activePinId}
                    isJustPlaced={pin.id === recentPinId}
                    eraserMode={eraserMode}
                    onSelect={() => setActivePinId((prev) => (prev === pin.id ? null : pin.id))}
                    onErase={() => handleRemovePin(pin.id)}
                  />
                );
              })}
            </svg>
          </div>

          {/* Anchored Shared Clinical Pain Quality Popover for SVG Pins */}
          {svgPopoverPin && (
            <PainQualityPopover
              marker={svgPopoverPin}
              displayLabel={resolveDisplayLabel(svgPopoverPin)}
              positionStyle={svgPopoverPositionStyle}
              onToggleQuality={(q) => handleTogglePinQuality(svgPopoverPin.id, q)}
              onToggleRadiates={() => handleTogglePinRadiating(svgPopoverPin.id)}
              onRemove={() => handleRemovePin(svgPopoverPin.id)}
              onClose={() => setActivePinId(null)}
            />
          )}
        </div>

        {/* Quick-Tap Internal Pelvic Buttons (Hidden when showInternalQuickButtons is OFF) */}
        {labelPrefs.showInternalQuickButtons && (
          <div
            className="relative mt-2.5 pt-2.5 border-t border-[var(--border-hairline)]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1.5">
              Quick-Tap Internal &amp; Pelvic Floor Spots
            </p>
            <div className="flex flex-wrap gap-1.5">
              {INTERNAL_QUICK_CODES.map((code) => {
                const existing = pins.find(
                  (p) => p.view === 'internal' && p.regionCode === code
                );
                const isSelected = Boolean(existing && existing.id === activePinId);
                const active = Boolean(existing || isSelected);
                const label = getPelvicRegionLabel(code, labelPrefs);
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={Boolean(existing)}
                    onClick={() => handleInternalQuickTap(code)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'text-white'
                        : 'bg-[var(--bg-card)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-primary)',
                            borderColor: 'var(--accent-primary)',
                          }
                        : undefined
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Anchored Popover for Internal Quick-Tap Pins */}
            {internalPopoverPin && (
              <PainQualityPopover
                marker={internalPopoverPin}
                displayLabel={resolveDisplayLabel(internalPopoverPin)}
                positionStyle={{ bottom: 'calc(100% + 8px)' }}
                onToggleQuality={(q) => handleTogglePinQuality(internalPopoverPin.id, q)}
                onToggleRadiates={() => handleTogglePinRadiating(internalPopoverPin.id)}
                onRemove={() => handleRemovePin(internalPopoverPin.id)}
                onClose={() => setActivePinId(null)}
              />
            )}
          </div>
        )}

        {/* Shared Pain Symbol Guide below Diagram */}
        <PainSymbolGuide />
      </div>

      {/* Collapsible Logged Pain Summary Accordion */}
      <PainLoggedSummaryAccordion
        markers={pins}
        activeMarkerId={activePinId}
        getLabel={resolveDisplayLabel}
        onSelectMarker={handleSelectPinChip}
        onRemoveMarker={handleRemovePin}
        onClearAll={handleClearAll}
      />

      {/* 6-second Undo Toast for Accidental Deletes / Clear All */}
      <PainUndoToast
        undoState={undoState}
        onUndo={handleUndo}
        onDismiss={handleDismissUndo}
      />
    </div>
  );
};
