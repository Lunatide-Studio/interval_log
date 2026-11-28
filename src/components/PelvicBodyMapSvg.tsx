import React, { useState } from 'react';
import { PelvicPainZone } from '../types/health';
import { PELVIC_ZONE_LABELS } from '../services/clinicalAnalytics';

interface PelvicBodyMapSvgProps {
  selectedZones: PelvicPainZone[];
  onToggleZone: (zone: PelvicPainZone) => void;
}

const ALL_ZONES: PelvicPainZone[] = [
  'llq',
  'rlq',
  'suprapubic',
  'lower_back',
  'thighs',
];

export const PelvicBodyMapSvg: React.FC<PelvicBodyMapSvgProps> = ({
  selectedZones,
  onToggleZone,
}) => {
  const [view, setView] = useState<'front' | 'back'>('front');

  const isActive = (z: PelvicPainZone) => selectedZones.includes(z);

  const zoneFill = (z: PelvicPainZone) =>
    isActive(z) ? 'var(--accent-primary)' : 'var(--bg-subtle)';
  const zoneOpacity = (z: PelvicPainZone) => (isActive(z) ? 0.78 : 0.65);
  const zoneStroke = (z: PelvicPainZone) =>
    isActive(z) ? 'var(--accent-primary)' : 'var(--border-hairline)';

  return (
    <div className="space-y-3">
      {/* Single-View Diagram Card with Top-Right [Front | Back] Toggle Pill */}
      <div className="rounded-2xl bg-[var(--bg-app)] border border-[var(--accent-border)] p-3.5">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {view === 'front' ? 'Front (Anterior)' : 'Back (Posterior)'}
          </span>
          <div
            role="group"
            aria-label="Pelvic body map view"
            className="inline-flex items-center p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
          >
            <button
              type="button"
              onClick={() => setView('front')}
              aria-pressed={view === 'front'}
              className="px-3 py-1 rounded-full text-xs font-semibold transition-colors"
              style={
                view === 'front'
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              Front
            </button>
            <button
              type="button"
              onClick={() => setView('back')}
              aria-pressed={view === 'back'}
              className="px-3 py-1 rounded-full text-xs font-semibold transition-colors"
              style={
                view === 'back'
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              Back
            </button>
          </div>
        </div>

        <div className="flex justify-center">
          {view === 'front' ? (
            <svg
              viewBox="0 0 180 230"
              className="w-full max-w-[205px] h-auto select-none"
              role="img"
              aria-label="Anterior pelvic and lower abdomen body map"
            >
              {/* Torso & Hip Anatomical Outline */}
              <path
                d="M45 14 C48 48, 42 74, 30 105 C22 126, 26 156, 36 218 L76 218 L84 148 C87 142, 93 142, 96 148 L104 218 L144 218 C154 156, 158 126, 150 105 C138 74, 132 48, 135 14 Z"
                fill="var(--bg-card)"
                stroke="var(--border-hairline)"
                strokeWidth="2"
              />
              {/* Navel reference marker */}
              <circle cx="90" cy="46" r="2.2" fill="var(--text-muted)" opacity="0.5" />

              {/* RLQ (Patient's Right = Viewer's Left) */}
              <g
                onClick={() => onToggleZone('rlq')}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label="Right Lower Quadrant"
                aria-pressed={isActive('rlq')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleZone('rlq');
                  }
                }}
              >
                <rect
                  x="35"
                  y="62"
                  width="44"
                  height="48"
                  rx="14"
                  fill={zoneFill('rlq')}
                  fillOpacity={zoneOpacity('rlq')}
                  stroke={zoneStroke('rlq')}
                  strokeWidth="2"
                />
                <text
                  x="57"
                  y="90"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill={isActive('rlq') ? '#FFFFFF' : 'var(--text-secondary)'}
                >
                  RLQ
                </text>
              </g>

              {/* LLQ (Patient's Left = Viewer's Right) */}
              <g
                onClick={() => onToggleZone('llq')}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label="Left Lower Quadrant"
                aria-pressed={isActive('llq')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleZone('llq');
                  }
                }}
              >
                <rect
                  x="101"
                  y="62"
                  width="44"
                  height="48"
                  rx="14"
                  fill={zoneFill('llq')}
                  fillOpacity={zoneOpacity('llq')}
                  stroke={zoneStroke('llq')}
                  strokeWidth="2"
                />
                <text
                  x="123"
                  y="90"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill={isActive('llq') ? '#FFFFFF' : 'var(--text-secondary)'}
                >
                  LLQ
                </text>
              </g>

              {/* Suprapubic / Center */}
              <g
                onClick={() => onToggleZone('suprapubic')}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label="Suprapubic / Center"
                aria-pressed={isActive('suprapubic')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleZone('suprapubic');
                  }
                }}
              >
                <ellipse
                  cx="90"
                  cy="112"
                  rx="30"
                  ry="24"
                  fill={zoneFill('suprapubic')}
                  fillOpacity={zoneOpacity('suprapubic')}
                  stroke={zoneStroke('suprapubic')}
                  strokeWidth="2"
                />
                <text
                  x="90"
                  y="115"
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="600"
                  fill={isActive('suprapubic') ? '#FFFFFF' : 'var(--text-secondary)'}
                >
                  Center
                </text>
              </g>

              {/* Anterior Thighs */}
              <g
                onClick={() => onToggleZone('thighs')}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label="Radiating to Thighs"
                aria-pressed={isActive('thighs')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleZone('thighs');
                  }
                }}
              >
                <rect
                  x="35"
                  y="152"
                  width="39"
                  height="56"
                  rx="12"
                  fill={zoneFill('thighs')}
                  fillOpacity={zoneOpacity('thighs')}
                  stroke={zoneStroke('thighs')}
                  strokeWidth="2"
                />
                <rect
                  x="106"
                  y="152"
                  width="39"
                  height="56"
                  rx="12"
                  fill={zoneFill('thighs')}
                  fillOpacity={zoneOpacity('thighs')}
                  stroke={zoneStroke('thighs')}
                  strokeWidth="2"
                />
                <text
                  x="54.5"
                  y="183"
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="600"
                  fill={isActive('thighs') ? '#FFFFFF' : 'var(--text-secondary)'}
                >
                  Thigh
                </text>
                <text
                  x="125.5"
                  y="183"
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="600"
                  fill={isActive('thighs') ? '#FFFFFF' : 'var(--text-secondary)'}
                >
                  Thigh
                </text>
              </g>
            </svg>
          ) : (
            <svg
              viewBox="0 0 180 230"
              className="w-full max-w-[205px] h-auto select-none"
              role="img"
              aria-label="Posterior lower back and thigh pain map"
            >
              {/* Posterior Torso & Hip Outline */}
              <path
                d="M45 14 C48 48, 42 74, 30 105 C22 126, 26 156, 36 218 L76 218 L84 148 C87 142, 93 142, 96 148 L104 218 L144 218 C154 156, 158 126, 150 105 C138 74, 132 48, 135 14 Z"
                fill="var(--bg-card)"
                stroke="var(--border-hairline)"
                strokeWidth="2"
              />
              {/* Spine midline subtle reference */}
              <line
                x1="90"
                y1="20"
                x2="90"
                y2="115"
                stroke="var(--border-hairline)"
                strokeDasharray="3 3"
                strokeWidth="1.5"
              />

              {/* Lower Back / Lumbar-Sacral Zone */}
              <g
                onClick={() => onToggleZone('lower_back')}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label="Lower Back"
                aria-pressed={isActive('lower_back')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleZone('lower_back');
                  }
                }}
              >
                <rect
                  x="44"
                  y="46"
                  width="92"
                  height="58"
                  rx="18"
                  fill={zoneFill('lower_back')}
                  fillOpacity={zoneOpacity('lower_back')}
                  stroke={zoneStroke('lower_back')}
                  strokeWidth="2"
                />
                <text
                  x="90"
                  y="78"
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill={isActive('lower_back') ? '#FFFFFF' : 'var(--text-secondary)'}
                >
                  Lower Back
                </text>
              </g>

              {/* Posterior Thighs */}
              <g
                onClick={() => onToggleZone('thighs')}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label="Radiating to Thighs"
                aria-pressed={isActive('thighs')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleZone('thighs');
                  }
                }}
              >
                <rect
                  x="35"
                  y="152"
                  width="39"
                  height="56"
                  rx="12"
                  fill={zoneFill('thighs')}
                  fillOpacity={zoneOpacity('thighs')}
                  stroke={zoneStroke('thighs')}
                  strokeWidth="2"
                />
                <rect
                  x="106"
                  y="152"
                  width="39"
                  height="56"
                  rx="12"
                  fill={zoneFill('thighs')}
                  fillOpacity={zoneOpacity('thighs')}
                  stroke={zoneStroke('thighs')}
                  strokeWidth="2"
                />
                <text
                  x="54.5"
                  y="183"
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="600"
                  fill={isActive('thighs') ? '#FFFFFF' : 'var(--text-secondary)'}
                >
                  Thigh
                </text>
                <text
                  x="125.5"
                  y="183"
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="600"
                  fill={isActive('thighs') ? '#FFFFFF' : 'var(--text-secondary)'}
                >
                  Thigh
                </text>
              </g>
            </svg>
          )}
        </div>
      </div>

      {/* Compact, Uniform Rounded Pill Chips */}
      <div className="flex flex-wrap gap-2">
        {ALL_ZONES.map((zone) => {
          const active = isActive(zone);
          return (
            <button
              key={zone}
              type="button"
              onClick={() => onToggleZone(zone)}
              aria-pressed={active}
              className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors border"
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      borderColor: 'var(--accent-primary)',
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }
              }
            >
              {PELVIC_ZONE_LABELS[zone]}
            </button>
          );
        })}
      </div>
    </div>
  );
};
