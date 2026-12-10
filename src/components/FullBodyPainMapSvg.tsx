import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';
import {
  PainQualityType,
  SystemicPainPin,
  SystemicPainZone,
} from '../types/health';
import { SYSTEMIC_BODY_ZONE_LABELS } from '../services/clinicalAnalytics';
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

export { SYSTEMIC_BODY_ZONE_LABELS };

const VIEWBOX_W = 240;
const VIEWBOX_H = 420;

// Anatomically proportioned medical silhouette path (240 x 420, center x = 120)
const ANATOMICAL_SILHOUETTE_PATH =
  'M 120 14 ' +
  'C 131 14, 137 21, 137 31 ' +
  'C 137 33, 139 34, 139 37 ' +
  'C 139 40, 137 41, 135 41 ' +
  'C 134 47, 131 51, 127 54 ' +
  'L 128 65 ' +
  'C 129 70, 136 73, 148 76 ' +
  'C 160 79, 168 85, 171 96 ' +
  'L 178 134 ' +
  'C 179 142, 180 149, 181 155 ' +
  'L 188 195 ' +
  'C 190 202, 194 210, 194 218 ' +
  'C 194 224, 190 227, 187 224 ' +
  'C 185 230, 181 230, 180 225 ' +
  'C 178 228, 175 225, 175 219 ' +
  'C 173 219, 171 215, 173 210 ' +
  'C 174 205, 174 200, 173 196 ' +
  'L 164 156 ' +
  'C 163 149, 163 142, 163 135 ' +
  'L 156 112 ' +
  'C 155 123, 152 136, 151 148 ' +
  'C 150 158, 154 170, 158 184 ' +
  'C 161 196, 161 210, 158 225 ' +
  'C 155 250, 153 272, 149 294 ' +
  'C 148 302, 149 309, 151 317 ' +
  'C 154 332, 152 350, 146 374 ' +
  'L 146 385 ' +
  'C 148 393, 154 401, 153 406 ' +
  'C 151 410, 137 410, 134 406 ' +
  'C 132 401, 134 393, 134 385 ' +
  'L 133 374 ' +
  'C 130 354, 129 336, 132 317 ' +
  'C 133 309, 132 302, 132 294 ' +
  'C 129 270, 126 244, 123 220 ' +
  'C 121 216, 119 216, 117 220 ' +
  'C 114 244, 111 270, 108 294 ' +
  'C 108 302, 107 309, 108 317 ' +
  'C 111 336, 110 354, 107 374 ' +
  'L 106 385 ' +
  'C 106 393, 108 401, 106 406 ' +
  'C 103 410, 89 410, 87 406 ' +
  'C 86 401, 92 393, 94 385 ' +
  'L 94 374 ' +
  'C 88 350, 86 332, 89 317 ' +
  'C 91 309, 92 302, 91 294 ' +
  'C 87 272, 85 250, 82 225 ' +
  'C 79 210, 79 196, 82 184 ' +
  'C 86 170, 90 158, 89 148 ' +
  'C 88 136, 85 123, 84 112 ' +
  'L 77 135 ' +
  'C 77 142, 77 149, 76 156 ' +
  'L 67 196 ' +
  'C 66 200, 66 205, 67 210 ' +
  'C 69 215, 67 219, 65 219 ' +
  'C 65 225, 62 228, 60 225 ' +
  'C 59 230, 55 230, 53 224 ' +
  'C 50 227, 46 224, 46 218 ' +
  'C 46 210, 50 202, 52 195 ' +
  'L 59 155 ' +
  'C 60 149, 61 142, 62 134 ' +
  'L 69 96 ' +
  'C 72 85, 80 79, 92 76 ' +
  'C 104 73, 111 70, 112 65 ' +
  'L 113 54 ' +
  'C 109 51, 106 47, 105 41 ' +
  'C 103 41, 101 40, 101 37 ' +
  'C 101 34, 103 33, 103 31 ' +
  'C 103 21, 109 14, 120 14 Z';

export function detectAnatomicalRegion(
  view: 'front' | 'back',
  xPct: number,
  yPct: number
): { regionLabel: string; regionCode: string; wpiZone: SystemicPainZone } {
  const vx = (xPct / 100) * VIEWBOX_W;
  const vy = (yPct / 100) * VIEWBOX_H;

  // Anatomical Right vs Left depends on anterior (viewer left = Right) vs posterior (viewer left = Left)
  const isViewerLeft = vx < 120;
  const side: 'Left' | 'Right' =
    view === 'front' ? (isViewerLeft ? 'Right' : 'Left') : isViewerLeft ? 'Left' : 'Right';
  const sideKey = side.toLowerCase();
  const distFromMid = Math.abs(vx - 120);
  const hasSide = distFromMid > 10;
  const sideSuffix = hasSide ? ` (${side})` : '';
  const sideCodeSuffix = hasSide ? `_${sideKey}` : '';

  // 1. Head / Jaw
  if (vy < 57) {
    if (vy >= 43 && distFromMid > 9) {
      return {
        regionLabel: `Jaw (${side})`,
        regionCode: `jaw_${sideKey}`,
        wpiZone: 'head_jaw',
      };
    }
    return {
      regionLabel: 'Head / Jaw',
      regionCode: 'head_jaw',
      wpiZone: 'head_jaw',
    };
  }

  // 2. Neck
  if (vy < 74) {
    return {
      regionLabel: distFromMid > 9 ? `Neck (${side})` : 'Neck',
      regionCode: distFromMid > 9 ? `neck_${sideKey}` : 'neck',
      wpiZone: 'neck',
    };
  }

  // 3. Shoulders & Upper Extremities
  const isShoulderCap = vy >= 74 && vy < 103 && distFromMid > 29;
  const isOuterArm = vy >= 103 && vy < 236 && distFromMid > 36;

  if (isShoulderCap || isOuterArm) {
    const wpiZone: SystemicPainZone =
      side === 'Left' ? 'left_shoulder_arm' : 'right_shoulder_arm';
    if (vy < 103) {
      return {
        regionLabel: `${side} Shoulder`,
        regionCode: `${sideKey}_shoulder`,
        wpiZone,
      };
    }
    if (vy < 143) {
      return {
        regionLabel: `${side} Upper Arm`,
        regionCode: `${sideKey}_upper_arm`,
        wpiZone,
      };
    }
    if (vy < 162) {
      return {
        regionLabel: `${side} Elbow`,
        regionCode: `${sideKey}_elbow`,
        wpiZone,
      };
    }
    if (vy < 199) {
      return {
        regionLabel: `${side} Forearm`,
        regionCode: `${sideKey}_forearm`,
        wpiZone,
      };
    }
    return {
      regionLabel: `${side} Hand`,
      regionCode: `${sideKey}_hand`,
      wpiZone,
    };
  }

  // 4. Torso (Front vs Back)
  if (vy < 186) {
    if (view === 'front') {
      if (vy < 128) {
        return {
          regionLabel: `Chest${sideSuffix}`,
          regionCode: `chest${sideCodeSuffix}`,
          wpiZone: 'chest',
        };
      }
      return {
        regionLabel: `Abdomen${sideSuffix}`,
        regionCode: `abdomen${sideCodeSuffix}`,
        wpiZone: 'chest',
      };
    } else {
      if (vy < 120) {
        return {
          regionLabel: `Upper Back${sideSuffix}`,
          regionCode: `upper_back${sideCodeSuffix}`,
          wpiZone: 'upper_back',
        };
      }
      if (vy < 153) {
        return {
          regionLabel: `Mid Back${sideSuffix}`,
          regionCode: `mid_back${sideCodeSuffix}`,
          wpiZone: 'upper_back',
        };
      }
      return {
        regionLabel: `Lower Back${sideSuffix}`,
        regionCode: `lower_back${sideCodeSuffix}`,
        wpiZone: 'upper_back',
      };
    }
  }

  // 5. Pelvis / Hips / Glutes
  if (vy < 224) {
    const hipZone: SystemicPainZone =
      side === 'Left' ? 'left_hip_glute' : 'right_hip_glute';
    if (view === 'front') {
      if (distFromMid <= 13) {
        return {
          regionLabel: 'Pelvis (Center)',
          regionCode: 'pelvis_center',
          wpiZone: hipZone,
        };
      }
      return {
        regionLabel: `${side} Hip`,
        regionCode: `${sideKey}_hip`,
        wpiZone: hipZone,
      };
    }
    if (distFromMid <= 9 && vy < 198) {
      return {
        regionLabel: 'Lower Back / Sacrum',
        regionCode: 'lower_back_sacrum',
        wpiZone: hipZone,
      };
    }
    return {
      regionLabel: `${side} Hip / Glute`,
      regionCode: `${sideKey}_hip_glute`,
      wpiZone: hipZone,
    };
  }

  // 6. Lower Extremities
  const legZone: SystemicPainZone =
    side === 'Left' ? 'left_leg_knee' : 'right_leg_knee';
  if (vy < 292) {
    return {
      regionLabel: `${side} Thigh`,
      regionCode: `${sideKey}_thigh`,
      wpiZone: legZone,
    };
  }
  if (vy < 319) {
    return {
      regionLabel: `${side} Knee`,
      regionCode: `${sideKey}_knee`,
      wpiZone: legZone,
    };
  }
  if (vy < 382) {
    return {
      regionLabel: view === 'front' ? `${side} Shin` : `${side} Calf`,
      regionCode: view === 'front' ? `${sideKey}_shin` : `${sideKey}_calf`,
      wpiZone: legZone,
    };
  }
  return {
    regionLabel: `${side} Foot / Ankle`,
    regionCode: `${sideKey}_foot_ankle`,
    wpiZone: legZone,
  };
}

function getLegacyAnchorForZone(zone: SystemicPainZone): {
  view: 'front' | 'back';
  x: number;
  y: number;
  regionLabel: string;
  regionCode: string;
} {
  switch (zone) {
    case 'head_jaw':
      return { view: 'front', x: 50, y: 8.5, regionLabel: 'Head / Jaw', regionCode: 'head_jaw' };
    case 'neck':
      return { view: 'front', x: 50, y: 15.2, regionLabel: 'Neck', regionCode: 'neck' };
    case 'upper_back':
      return { view: 'back', x: 50, y: 24.5, regionLabel: 'Upper Back', regionCode: 'upper_back' };
    case 'chest':
      return { view: 'front', x: 50, y: 24.5, regionLabel: 'Chest', regionCode: 'chest' };
    case 'left_shoulder_arm':
      return {
        view: 'front',
        x: 67.5,
        y: 22.5,
        regionLabel: 'Left Shoulder',
        regionCode: 'left_shoulder',
      };
    case 'right_shoulder_arm':
      return {
        view: 'front',
        x: 32.5,
        y: 22.5,
        regionLabel: 'Right Shoulder',
        regionCode: 'right_shoulder',
      };
    case 'left_hip_glute':
      return {
        view: 'back',
        x: 42.5,
        y: 47.5,
        regionLabel: 'Left Hip / Glute',
        regionCode: 'left_hip_glute',
      };
    case 'right_hip_glute':
      return {
        view: 'back',
        x: 57.5,
        y: 47.5,
        regionLabel: 'Right Hip / Glute',
        regionCode: 'right_hip_glute',
      };
    case 'left_leg_knee':
      return { view: 'front', x: 58.3, y: 72.5, regionLabel: 'Left Knee', regionCode: 'left_knee' };
    case 'right_leg_knee':
      return {
        view: 'front',
        x: 41.7,
        y: 72.5,
        regionLabel: 'Right Knee',
        regionCode: 'right_knee',
      };
  }
}

export function synthesizeLegacyPins(
  zones: SystemicPainZone[],
  qualities: PainQualityType[]
): SystemicPainPin[] {
  return zones.map((zone, idx) => {
    const anchor = getLegacyAnchorForZone(zone);
    return {
      id: `pin-legacy-${zone}-${idx}`,
      view: anchor.view,
      x: anchor.x,
      y: anchor.y,
      regionLabel: anchor.regionLabel,
      regionCode: anchor.regionCode,
      wpiZone: zone,
      qualities: [...qualities],
      radiates: false,
      radiating: false,
    };
  });
}

interface FullBodyPainMapSvgProps {
  pins: SystemicPainPin[];
  onChangePins: (nextPins: SystemicPainPin[]) => void;
}

export const FullBodyPainMapSvg: React.FC<FullBodyPainMapSvgProps> = ({
  pins,
  onChangePins,
}) => {
  const [view, setView] = useState<'front' | 'back'>('front');
  const [eraserMode, setEraserMode] = useState<boolean>(false);
  const [activePinId, setActivePinId] = useState<string | null>(null);
  const [recentPinId, setRecentPinId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const syncActivePinAfterUndo = useCallback((restoredPins: SystemicPainPin[]) => {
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
    let vy = 120;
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
      vx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * VIEWBOX_W;
      vy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * VIEWBOX_H;
    }

    const xPct = Math.max(4, Math.min(96, Number(((vx / VIEWBOX_W) * 100).toFixed(2))));
    const yPct = Math.max(3, Math.min(97, Number(((vy / VIEWBOX_H) * 100).toFixed(2))));
    const { regionLabel, regionCode, wpiZone } = detectAnatomicalRegion(view, xPct, yPct);

    const newPin: SystemicPainPin = {
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      view,
      x: xPct,
      y: yPct,
      regionLabel,
      regionCode,
      wpiZone,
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

  const handleSelectPinChip = (pin: SystemicPainPin) => {
    setEraserMode(false);
    setView(pin.view);
    setActivePinId((prev) => (prev === pin.id ? null : pin.id));
  };

  // Show popover only when the active pin is on the currently viewed side
  const popoverPin = !eraserMode && activePin && activePin.view === view ? activePin : null;
  const popoverPositionStyle: React.CSSProperties | undefined = popoverPin
    ? popoverPin.y <= 32
      ? { top: `calc(${popoverPin.y}% + 18px)` }
      : popoverPin.y >= 68
        ? { bottom: `calc(${100 - popoverPin.y}% + 18px)` }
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
                : 'Tap anywhere on the body to drop a pain marker'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Clinical pain diagram view"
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
          <div className="relative w-full max-w-[260px]">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
              className="w-full h-auto select-none block"
              role="img"
              aria-label={
                view === 'front'
                  ? 'Anterior clinical anatomical pain diagram. Tap directly on body to mark pain.'
                  : 'Posterior clinical anatomical pain diagram. Tap directly on body to mark pain.'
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

              {/* Clickable Medical Mannequin Silhouette */}
              <g
                onClick={handleSilhouetteTap}
                className={eraserMode ? 'cursor-default' : 'cursor-crosshair'}
                role="button"
                tabIndex={0}
                aria-label={
                  eraserMode
                    ? 'Eraser active. Tap an existing marker to remove it.'
                    : 'Tap body diagram to add pain pin'
                }
                onKeyDown={(e) => {
                  if (eraserMode) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const centerRegion = detectAnatomicalRegion(view, 50, 38);
                    const pin: SystemicPainPin = {
                      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      view,
                      x: 50,
                      y: 38,
                      regionLabel: centerRegion.regionLabel,
                      regionCode: centerRegion.regionCode,
                      wpiZone: centerRegion.wpiZone,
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
                  d={ANATOMICAL_SILHOUETTE_PATH}
                  fill="transparent"
                  stroke="transparent"
                  strokeWidth="12"
                />

                {/* Visible Medical Outline */}
                <path
                  d={ANATOMICAL_SILHOUETTE_PATH}
                  fill="var(--bg-card)"
                  stroke="var(--text-muted)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />

                {/* Subtle Anatomical Reference Contours */}
                {view === 'front' ? (
                  <g
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="1"
                    strokeLinecap="round"
                    opacity="0.45"
                    pointerEvents="none"
                  >
                    <path d="M 111 45 Q 120 53 129 45" />
                    <path d="M 113 59 L 119 76 M 127 59 L 121 76" opacity="0.65" />
                    <path d="M 94 81 Q 108 77 118 81 M 146 81 Q 132 77 122 81" />
                    <path d="M 92 115 Q 105 122 117 114 M 148 115 Q 135 122 123 114" />
                    <path d="M 95 138 Q 120 124 145 138" opacity="0.55" />
                    <line x1="120" y1="86" x2="120" y2="162" strokeDasharray="2 3" opacity="0.5" />
                    <circle
                      cx="120"
                      cy="166"
                      r="1.4"
                      fill="var(--text-muted)"
                      stroke="none"
                    />
                    <path d="M 88 188 Q 102 204 117 210 M 152 188 Q 138 204 123 210" opacity="0.7" />
                    <path d="M 62 146 Q 69 149 76 146 M 178 146 Q 171 149 164 146" opacity="0.6" />
                    <path d="M 54 196 L 66 196 M 186 196 L 174 196" opacity="0.5" />
                    <path d="M 93 298 Q 99 294 105 298 M 94 307 Q 99 310 104 307" />
                    <path d="M 147 298 Q 141 294 135 298 M 146 307 Q 141 310 136 307" />
                    <path d="M 95 385 Q 100 383 105 385 M 145 385 Q 140 383 135 385" opacity="0.55" />
                  </g>
                ) : (
                  <g
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="1"
                    strokeLinecap="round"
                    opacity="0.45"
                    pointerEvents="none"
                  >
                    <path d="M 109 48 Q 120 53 131 48" opacity="0.7" />
                    <line x1="120" y1="64" x2="120" y2="184" strokeDasharray="3 3" opacity="0.75" />
                    <path d="M 118 76 L 122 76 M 118 118 L 122 118 M 118 158 L 122 158" opacity="0.6" />
                    <path d="M 92 92 Q 104 94 109 112 Q 100 119 92 110 Z" opacity="0.6" />
                    <path d="M 148 92 Q 136 94 131 112 Q 140 119 148 110 Z" opacity="0.6" />
                    <circle
                      cx="111"
                      cy="176"
                      r="1.2"
                      fill="var(--text-muted)"
                      stroke="none"
                    />
                    <circle
                      cx="129"
                      cy="176"
                      r="1.2"
                      fill="var(--text-muted)"
                      stroke="none"
                    />
                    <path d="M 85 198 Q 102 214 118 206 M 155 198 Q 138 214 122 206" opacity="0.85" />
                    <path d="M 63 148 Q 69 152 75 148 M 177 148 Q 171 152 165 148" opacity="0.6" />
                    <path d="M 92 303 Q 99 306 106 303 M 148 303 Q 141 306 134 303" />
                    <path d="M 93 330 Q 98 344 99 362 M 147 330 Q 142 344 141 362" opacity="0.6" />
                    <path d="M 100 368 L 100 388 M 140 368 L 140 388" opacity="0.55" />
                  </g>
                )}
              </g>

              {/* Placed Clinical Pain Pins on Active View */}
              {currentViewPins.map((pin) => {
                const cx = (pin.x / 100) * VIEWBOX_W;
                const cy = (pin.y / 100) * VIEWBOX_H;
                return (
                  <PainMarkerPin
                    key={pin.id}
                    marker={pin}
                    displayLabel={pin.regionLabel}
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

          {/* Anchored Shared Clinical Pain Quality Popover (No Intensity Slider) */}
          {popoverPin && (
            <PainQualityPopover
              marker={popoverPin}
              displayLabel={popoverPin.regionLabel}
              positionStyle={popoverPositionStyle}
              onToggleQuality={(q) => handleTogglePinQuality(popoverPin.id, q)}
              onToggleRadiates={() => handleTogglePinRadiating(popoverPin.id)}
              onRemove={() => handleRemovePin(popoverPin.id)}
              onClose={() => setActivePinId(null)}
            />
          )}
        </div>

        {/* Shared Pain Symbol Guide below SVG */}
        <PainSymbolGuide />
      </div>

      {/* Collapsible Logged Pain Summary Accordion */}
      <PainLoggedSummaryAccordion
        markers={pins}
        activeMarkerId={activePinId}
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
