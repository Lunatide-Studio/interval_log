import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Trash2, Undo2, X } from 'lucide-react';
import { PainMarkerBase, PainQualityType } from '../types/health';
import { PAIN_QUALITY_LABELS } from '../services/clinicalAnalytics';

// Exact 3x3 Clinical Pain Descriptor Grid Order
export const CLINICAL_PAIN_QUALITIES: PainQualityType[] = [
  'dull_aching',
  'gnawing_deep',
  'sharp_stabbing',
  'throbbing_pounding',
  'burning',
  'cold_freezing',
  'shooting_electric',
  'tingling_numbness',
  'tight_spasming',
];

// Order for the clinical symbol legend below the body map SVG
export const LEGEND_QUALITIES: PainQualityType[] = [
  'burning',
  'shooting_electric',
  'throbbing_pounding',
  'sharp_stabbing',
  'cold_freezing',
  'tingling_numbness',
  'dull_aching',
  'gnawing_deep',
  'tight_spasming',
];

export function isMarkerRadiating(marker: Pick<PainMarkerBase, 'radiates' | 'radiating'>): boolean {
  return Boolean(marker.radiates ?? marker.radiating);
}

export function formatClinicalMarkerSummary(
  marker: PainMarkerBase,
  labelOverride?: string
): string {
  const displayLabel = labelOverride ?? marker.regionLabel;
  const qualitiesText = marker.qualities
    .map((q) => PAIN_QUALITY_LABELS[q])
    .join(', ');
  const spreads = isMarkerRadiating(marker);
  const spreadSuffix = spreads ? ' (Spreads / Travels)' : '';
  if (qualitiesText) {
    return `${displayLabel} — ${qualitiesText}${spreadSuffix}`;
  }
  if (spreads) {
    return `${displayLabel} (Spreads / Travels)`;
  }
  return displayLabel;
}

export const ClinicalSymbolGlyph: React.FC<{
  quality?: PainQualityType;
  size?: number;
}> = ({ quality, size = 12 }) => {
  switch (quality) {
    case 'burning':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8.6 1.8C8.9 4.2 11.8 5.6 11.8 8.8C11.8 11.4 10 13.5 8 13.8C6 13.5 4.2 11.6 4.2 9.1C4.2 7.3 5.2 5.9 6.2 5.1C6.1 6.5 6.8 7.3 7.5 7.5C6.8 5.6 7.3 3.5 8.6 1.8Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'shooting_electric':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M9.4 1.6L3.6 8.9H7.6L6.6 14.4L12.4 7.1H8.4L9.4 1.6Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'throbbing_pounding':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="8" cy="8" r="2.3" fill="currentColor" />
        </svg>
      );
    case 'sharp_stabbing':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 1.5L9.6 6.4L14.5 8L9.6 9.6L8 14.5L6.4 9.6L1.5 8L6.4 6.4L8 1.5Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'cold_freezing':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 2V14M2.8 5L13.2 11M13.2 5L2.8 11"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'tingling_numbness':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="4.2" r="1.6" fill="currentColor" />
          <circle cx="4.6" cy="10.5" r="1.6" fill="currentColor" />
          <circle cx="11.4" cy="10.5" r="1.6" fill="currentColor" />
        </svg>
      );
    case 'gnawing_deep':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect
            x="3.6"
            y="3.6"
            width="8.8"
            height="8.8"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <circle cx="8" cy="8" r="2" fill="currentColor" />
        </svg>
      );
    case 'tight_spasming':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M2.5 5L5.5 8L2.5 11M13.5 5L10.5 8L13.5 11M6.5 8H9.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'dull_aching':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="4" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="8" cy="8" r="1.2" fill="currentColor" />
        </svg>
      );
  }
};

export function renderSvgPinGlyph(quality: PainQualityType | undefined, color: string) {
  switch (quality) {
    case 'burning':
      return (
        <g transform="translate(-5.5, -5.5) scale(0.6875)">
          <path
            d="M8.6 1.8C8.9 4.2 11.8 5.6 11.8 8.8C11.8 11.4 10 13.5 8 13.8C6 13.5 4.2 11.6 4.2 9.1C4.2 7.3 5.2 5.9 6.2 5.1C6.1 6.5 6.8 7.3 7.5 7.5C6.8 5.6 7.3 3.5 8.6 1.8Z"
            fill={color}
          />
        </g>
      );
    case 'shooting_electric':
      return (
        <g transform="translate(-5.5, -5.5) scale(0.6875)">
          <path
            d="M9.4 1.6L3.6 8.9H7.6L6.6 14.4L12.4 7.1H8.4L9.4 1.6Z"
            fill={color}
          />
        </g>
      );
    case 'throbbing_pounding':
      return (
        <>
          <circle cx="0" cy="0" r="3.9" fill="none" stroke={color} strokeWidth="1.25" />
          <circle cx="0" cy="0" r="1.7" fill={color} />
        </>
      );
    case 'sharp_stabbing':
      return (
        <g transform="translate(-5.5, -5.5) scale(0.6875)">
          <path
            d="M8 1.5L9.6 6.4L14.5 8L9.6 9.6L8 14.5L6.4 9.6L1.5 8L6.4 6.4L8 1.5Z"
            fill={color}
          />
        </g>
      );
    case 'cold_freezing':
      return (
        <g transform="translate(-5.5, -5.5) scale(0.6875)">
          <path
            d="M8 2V14M2.8 5L13.2 11M13.2 5L2.8 11"
            stroke={color}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </g>
      );
    case 'tingling_numbness':
      return (
        <>
          <circle cx="0" cy="-2.4" r="1.25" fill={color} />
          <circle cx="-2.3" cy="1.8" r="1.25" fill={color} />
          <circle cx="2.3" cy="1.8" r="1.25" fill={color} />
        </>
      );
    case 'gnawing_deep':
      return (
        <>
          <rect
            x="-3.4"
            y="-3.4"
            width="6.8"
            height="6.8"
            rx="1.4"
            fill="none"
            stroke={color}
            strokeWidth="1.25"
          />
          <circle cx="0" cy="0" r="1.5" fill={color} />
        </>
      );
    case 'tight_spasming':
      return (
        <g transform="translate(-5.5, -5.5) scale(0.6875)">
          <path
            d="M2.5 5L5.5 8L2.5 11M13.5 5L10.5 8L13.5 11M6.5 8H9.5"
            stroke={color}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>
      );
    case 'dull_aching':
      return <circle cx="0" cy="0" r="3" fill={color} />;
    default:
      return (
        <>
          <circle cx="0" cy="0" r="2.6" fill="none" stroke={color} strokeWidth="1.35" />
          <circle cx="0" cy="0" r="1" fill={color} />
        </>
      );
  }
}

interface PainMarkerPinProps {
  marker: PainMarkerBase;
  displayLabel: string;
  cx: number;
  cy: number;
  isSelected: boolean;
  isJustPlaced: boolean;
  eraserMode: boolean;
  onSelect: () => void;
  onErase: () => void;
}

export const PainMarkerPin: React.FC<PainMarkerPinProps> = ({
  marker,
  displayLabel,
  cx,
  cy,
  isSelected,
  isJustPlaced,
  eraserMode,
  onSelect,
  onErase,
}) => {
  const primaryQuality = marker.qualities[0];
  const spreads = isMarkerRadiating(marker);

  const handleActivate = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    if (eraserMode) {
      onErase();
    } else {
      onSelect();
    }
  };

  return (
    <g
      transform={`translate(${cx}, ${cy})`}
      onClick={handleActivate}
      className="cursor-pointer group"
      role="button"
      tabIndex={0}
      aria-label={
        eraserMode
          ? `Remove ${displayLabel} pain marker`
          : `${displayLabel} pain pin${
              marker.qualities.length > 0
                ? `: ${marker.qualities.map((q) => PAIN_QUALITY_LABELS[q]).join(', ')}`
                : ''
            }`
      }
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleActivate(e);
        }
      }}
    >
      {/* Subtle Tactile Ping Ripple on Newly Placed Marker */}
      {isJustPlaced && (
        <circle
          cx="0"
          cy="0"
          r="9.5"
          fill="var(--accent-soft-bg)"
          stroke="var(--accent-primary)"
          className="clinical-pin-ping pointer-events-none"
          strokeWidth="1.5"
        />
      )}

      {/* Scale-Up Pop Group for Immediate Tap Feedback */}
      <g className={`clinical-pin-pop ${eraserMode ? 'text-red-600 dark:text-red-400' : ''}`}>
        {/* Spreading / Travelling Outer Tick Rays */}
        {spreads && (
          <g
            stroke="var(--accent-text)"
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.9"
          >
            <line x1="0" y1="-11.5" x2="0" y2="-14.2" />
            <line x1="0" y1="11.5" x2="0" y2="14.2" />
            <line x1="-11.5" y1="0" x2="-14.2" y2="0" />
            <line x1="11.5" y1="0" x2="14.2" y2="0" />
            <line x1="8.2" y1="-8.2" x2="10.2" y2="-10.2" />
            <line x1="-8.2" y1="-8.2" x2="-10.2" y2="-10.2" />
            <line x1="8.2" y1="8.2" x2="10.2" y2="10.2" />
            <line x1="-8.2" y1="8.2" x2="-10.2" y2="10.2" />
          </g>
        )}

        {/* Active Selection Halo (or subtle Eraser target ring) */}
        {(isSelected || eraserMode) && (
          <circle
            cx="0"
            cy="0"
            r="12.5"
            fill={eraserMode ? 'rgba(220, 38, 38, 0.10)' : 'var(--accent-soft-bg)'}
            stroke={eraserMode ? 'currentColor' : 'var(--accent-primary)'}
            strokeWidth="1.4"
            strokeDasharray="2.5 2"
          />
        )}

        {/* Invisible 28px SVG touch target around marker */}
        <circle cx="0" cy="0" r="14" fill="transparent" />

        {/* Marker Badge */}
        <circle
          cx="0"
          cy="0"
          r="8.5"
          fill={isSelected ? 'var(--accent-primary)' : 'var(--bg-card)'}
          stroke={eraserMode ? 'currentColor' : 'var(--accent-primary)'}
          strokeWidth="1.75"
        />

        {/* Clinical Chart Symbol Glyph */}
        {renderSvgPinGlyph(
          primaryQuality,
          isSelected ? '#FFFFFF' : eraserMode ? 'currentColor' : 'var(--accent-text)'
        )}
      </g>
    </g>
  );
};

interface PainQualityPopoverProps {
  marker: PainMarkerBase;
  displayLabel: string;
  positionStyle?: React.CSSProperties;
  onToggleQuality: (quality: PainQualityType) => void;
  onToggleRadiates: () => void;
  onRemove: () => void;
  onClose: () => void;
}

export const PainQualityPopover: React.FC<PainQualityPopoverProps> = ({
  marker,
  displayLabel,
  positionStyle,
  onToggleQuality,
  onToggleRadiates,
  onRemove,
  onClose,
}) => {
  const spreads = isMarkerRadiating(marker);

  return (
    <div
      role="dialog"
      aria-label={`Pain qualities for ${displayLabel}`}
      onClick={(e) => e.stopPropagation()}
      className="absolute left-1/2 -translate-x-1/2 z-30 w-full max-w-[320px] rounded-2xl border border-[var(--accent-border)] bg-[var(--bg-card)] shadow-xl p-3 space-y-2.5"
      style={positionStyle}
    >
      {/* Popover Header */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--accent-soft-bg)] border border-[var(--accent-border)] text-[var(--accent-text)] shrink-0">
              <ClinicalSymbolGlyph quality={marker.qualities[0]} size={11} />
            </span>
            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {displayLabel}
            </p>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Select all sensations felt at this spot
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close pain descriptor popover"
          className="min-h-[32px] min-w-[32px] rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--accent-text)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3x3 Grid of 9 Plain-English Pain Descriptors (No Intensity Slider) */}
      <div className="grid grid-cols-3 gap-1.5">
        {CLINICAL_PAIN_QUALITIES.map((qualityKey) => {
          const selected = marker.qualities.includes(qualityKey);
          return (
            <button
              key={qualityKey}
              type="button"
              aria-pressed={selected}
              onClick={() => onToggleQuality(qualityKey)}
              className={`min-h-[44px] px-1.5 py-1.5 rounded-xl border text-[11px] leading-tight font-medium flex flex-col items-center justify-center gap-1 text-center transition-colors ${
                selected
                  ? 'text-white'
                  : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
              }`}
              style={
                selected
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      borderColor: 'var(--accent-primary)',
                    }
                  : undefined
              }
            >
              <ClinicalSymbolGlyph quality={qualityKey} size={13} />
              <span>{PAIN_QUALITY_LABELS[qualityKey]}</span>
            </button>
          );
        })}
      </div>

      {/* Spreads / Travels Toggle Switch */}
      <button
        type="button"
        role="switch"
        aria-checked={spreads}
        onClick={onToggleRadiates}
        className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-between gap-2 text-left"
      >
        <span className="text-xs font-medium text-[var(--text-primary)]">
          Spreads / Travels to another spot
        </span>
        <span
          className="w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
          style={{
            backgroundColor: spreads ? 'var(--accent-primary)' : 'var(--bg-subtle)',
            border: spreads
              ? '1px solid var(--accent-primary)'
              : '1px solid var(--border-hairline)',
          }}
        >
          <span
            className={`w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
              spreads ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </span>
      </button>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onRemove}
          className="min-h-[38px] px-3 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Remove</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[38px] px-4 rounded-full text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          Done
        </button>
      </div>
    </div>
  );
};

export const PainSymbolGuide: React.FC = () => (
  <div
    className="mt-3 pt-2.5 border-t border-[var(--border-hairline)]"
    onClick={(e) => e.stopPropagation()}
  >
    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-2">
      Pain Symbol Guide
    </p>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5">
      {LEGEND_QUALITIES.map((qualityKey) => (
        <span
          key={qualityKey}
          className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] min-w-0"
        >
          <span className="w-4 h-4 rounded-full bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--accent-text)] inline-flex items-center justify-center shrink-0">
            <ClinicalSymbolGlyph quality={qualityKey} size={10} />
          </span>
          <span className="truncate">{PAIN_QUALITY_LABELS[qualityKey]}</span>
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] min-w-0">
        <span className="w-4 h-4 rounded-full bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--accent-text)] inline-flex items-center justify-center shrink-0">
          <svg width={10} height={10} viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="3" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M8 1.5V3.5M8 12.5V14.5M1.5 8H3.5M12.5 8H14.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <span className="truncate">Spreads / Travels</span>
      </span>
    </div>
  </div>
);

export interface PainUndoState {
  message: string;
  timestamp: number;
}

export function usePainPinHistory<T extends PainMarkerBase>(
  pins: T[],
  onChangePins: (nextPins: T[]) => void,
  onSyncActivePin?: (restoredPins: T[]) => void
) {
  const [historyStack, setHistoryStack] = useState<T[][]>([]);
  const [undoState, setUndoState] = useState<PainUndoState | null>(null);

  const commitPins = useCallback(
    (nextPins: T[], toastMessage?: string) => {
      const snapshot = pins.map((p) => ({
        ...p,
        qualities: [...p.qualities],
      }));
      setHistoryStack((prev) => [...prev.slice(-49), snapshot]);
      onChangePins(nextPins);
      if (toastMessage) {
        setUndoState({
          message: toastMessage,
          timestamp: Date.now(),
        });
      } else {
        setUndoState(null);
      }
    },
    [pins, onChangePins]
  );

  const handleUndo = useCallback(() => {
    if (historyStack.length === 0) return;
    const previousPins = historyStack[historyStack.length - 1];
    setHistoryStack((prev) => prev.slice(0, -1));
    onChangePins(previousPins);
    onSyncActivePin?.(previousPins);
    setUndoState(null);
  }, [historyStack, onChangePins, onSyncActivePin]);

  const handleDismissUndo = useCallback(() => {
    setUndoState(null);
  }, []);

  return {
    canUndo: historyStack.length > 0,
    undoCount: historyStack.length,
    undoState,
    commitPins,
    handleUndo,
    handleDismissUndo,
  };
}

interface PainUndoPillProps {
  canUndo: boolean;
  undoCount: number;
  onUndo: () => void;
}

export const PainUndoPill: React.FC<PainUndoPillProps> = ({
  canUndo,
  undoCount,
  onUndo,
}) => (
  <button
    type="button"
    disabled={!canUndo}
    onClick={onUndo}
    aria-label={
      canUndo
        ? `Undo last pain map action (${undoCount} ${undoCount === 1 ? 'step' : 'steps'} available)`
        : 'Undo (no actions to undo)'
    }
    className={`min-h-[38px] px-2.5 py-1 rounded-full text-xs font-semibold border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
      canUndo
        ? 'bg-[var(--bg-card)] border-[var(--accent-border)] text-[var(--text-primary)] hover:bg-[var(--accent-soft-bg)] hover:border-[var(--accent-primary)]'
        : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-muted)] opacity-55 cursor-not-allowed'
    }`}
  >
    <Undo2 className="w-3.5 h-3.5" />
    <span>Undo</span>
  </button>
);

interface PainUndoToastProps {
  undoState: PainUndoState | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export const PainUndoToast: React.FC<PainUndoToastProps> = ({
  undoState,
  onUndo,
  onDismiss,
}) => {
  useEffect(() => {
    if (!undoState) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [undoState, onDismiss]);

  if (!undoState) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 bottom-[calc(4.9rem+env(safe-area-inset-bottom,0px))] z-50 w-[calc(100%-2rem)] max-w-sm rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xl border-2 border-[var(--accent-primary)] px-3.5 py-2 flex items-center justify-between gap-2"
    >
      <span className="text-xs font-medium truncate">{undoState.message}</span>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          className="min-h-[32px] px-2.5 rounded-full text-white text-xs font-semibold inline-flex items-center gap-1"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Undo2 className="w-3 h-3" />
          <span>Undo</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="min-h-[32px] min-w-[32px] rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

interface PainLoggedSummaryAccordionProps<T extends PainMarkerBase> {
  markers: T[];
  activeMarkerId: string | null;
  getLabel?: (marker: T) => string;
  onSelectMarker: (marker: T) => void;
  onRemoveMarker: (markerId: string) => void;
  onClearAll: () => void;
}

export function PainLoggedSummaryAccordion<T extends PainMarkerBase>({
  markers,
  activeMarkerId,
  getLabel,
  onSelectMarker,
  onRemoveMarker,
  onClearAll,
}: PainLoggedSummaryAccordionProps<T>) {
  // Default expanded when 1–3 markers exist; allow manual collapse/expand anytime.
  // Also auto-expand on 0 -> 1 transition.
  const [expanded, setExpanded] = useState<boolean>(
    () => markers.length >= 1 && markers.length <= 3
  );
  const prevCountRef = useRef<number>(markers.length);

  useEffect(() => {
    const prevCount = prevCountRef.current;
    if (prevCount === 0 && markers.length >= 1) {
      setExpanded(true);
    }
    prevCountRef.current = markers.length;
  }, [markers.length]);

  const countLabel =
    markers.length === 1 ? '1 marker' : `${markers.length} markers`;

  return (
    <div className="pt-3 border-t border-[var(--border-hairline)]">
      {/* Accordion Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="min-h-[36px] flex items-center gap-2 text-left min-w-0 flex-1 py-0.5"
        >
          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
            Logged Pain Summary
          </span>
          <span
            className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent-text)',
            }}
          >
            {countLabel}
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {markers.length >= 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClearAll();
            }}
            className="min-h-[32px] px-2.5 rounded-full text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Collapsible Content */}
      {expanded && (
        <div className="mt-2">
          {markers.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-1">
              No pain markers logged yet
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {markers.map((marker) => {
                const isSelected = marker.id === activeMarkerId;
                const displayLabel = getLabel ? getLabel(marker) : marker.regionLabel;
                const summaryText = formatClinicalMarkerSummary(marker, displayLabel);
                return (
                  <div
                    key={marker.id}
                    className={`inline-flex items-center rounded-full border transition-colors max-w-full ${
                      isSelected
                        ? 'text-white'
                        : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                    }`}
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--accent-primary)',
                            borderColor: 'var(--accent-primary)',
                          }
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      onClick={() => onSelectMarker(marker)}
                      className="min-h-[38px] pl-3 pr-2 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 text-left"
                    >
                      <span
                        className={`shrink-0 inline-flex ${
                          isSelected ? 'text-white' : 'text-[var(--accent-text)]'
                        }`}
                      >
                        <ClinicalSymbolGlyph quality={marker.qualities[0]} size={12} />
                      </span>
                      <span className="leading-snug">{summaryText}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveMarker(marker.id)}
                      aria-label={`Remove ${displayLabel} pain marker`}
                      className="min-h-[38px] min-w-[34px] pr-2.5 pl-1 flex items-center justify-center rounded-r-full opacity-80 hover:opacity-100"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
