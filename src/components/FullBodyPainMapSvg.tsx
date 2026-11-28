import React, { useState } from 'react';
import { SystemicPainZone } from '../types/health';

export const SYSTEMIC_BODY_ZONE_LABELS: Record<SystemicPainZone, string> = {
  head_jaw: 'Head / Jaw',
  neck: 'Neck',
  upper_back: 'Upper Back',
  chest: 'Chest',
  left_shoulder_arm: 'Left Shoulder / Arm',
  right_shoulder_arm: 'Right Shoulder / Arm',
  left_hip_glute: 'Left Hip / Glute',
  right_hip_glute: 'Right Hip / Glute',
  left_leg_knee: 'Left Leg / Knee',
  right_leg_knee: 'Right Leg / Knee',
};

const ALL_WPI_ZONES: SystemicPainZone[] = [
  'head_jaw',
  'neck',
  'upper_back',
  'chest',
  'left_shoulder_arm',
  'right_shoulder_arm',
  'left_hip_glute',
  'right_hip_glute',
  'left_leg_knee',
  'right_leg_knee',
];

interface FullBodyPainMapSvgProps {
  selectedZones: SystemicPainZone[];
  onToggleZone: (zone: SystemicPainZone) => void;
}

export const FullBodyPainMapSvg: React.FC<FullBodyPainMapSvgProps> = ({
  selectedZones,
  onToggleZone,
}) => {
  const [view, setView] = useState<'front' | 'back'>('front');

  const isActive = (z: SystemicPainZone) => selectedZones.includes(z);

  const zoneFill = (z: SystemicPainZone) =>
    isActive(z) ? 'var(--accent-primary)' : 'var(--bg-subtle)';
  const zoneOpacity = (z: SystemicPainZone) => (isActive(z) ? 0.85 : 0.72);
  const zoneStroke = (z: SystemicPainZone) =>
    isActive(z) ? 'var(--accent-primary)' : 'var(--border-hairline)';
  const textFill = (z: SystemicPainZone) =>
    isActive(z) ? '#FFFFFF' : 'var(--text-secondary)';

  const handleKeyDown = (e: React.KeyboardEvent, zone: SystemicPainZone) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggleZone(zone);
    }
  };

  return (
    <div className="space-y-3">
      {/* Single-View Full-Body Diagram Card with Top-Right [Front | Back] Toggle Pill */}
      <div className="rounded-2xl bg-[var(--bg-app)] border border-[var(--accent-border)] p-3.5">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {view === 'front' ? 'Front (Anterior)' : 'Back (Posterior)'}
          </span>
          <div
            role="group"
            aria-label="Full-body pain map view"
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
              viewBox="0 0 180 300"
              className="w-full max-w-[195px] h-auto select-none"
              role="img"
              aria-label="Anterior full-body widespread pain index map"
            >
            {/* Base silhouette guide */}
            <path
              d="M90 12 C75 12 68 24 68 38 C68 50 75 58 80 61 L80 71 L52 77 C40 80 34 90 30 112 L22 158 C20 166 28 170 35 164 L48 118 L54 114 L56 172 L52 214 L52 282 C52 289 64 289 67 282 L82 210 C85 202 95 202 98 210 L113 282 C116 289 128 289 128 282 L128 214 L124 172 L126 114 L132 118 L145 164 C152 170 160 166 158 158 L150 112 C146 90 140 80 128 77 L100 71 L100 61 C105 58 112 50 112 38 C112 24 105 12 90 12 Z"
              fill="var(--bg-card)"
              stroke="var(--border-hairline)"
              strokeWidth="1.6"
            />

            {/* Head / Jaw */}
            <g
              onClick={() => onToggleZone('head_jaw')}
              onKeyDown={(e) => handleKeyDown(e, 'head_jaw')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Head / Jaw"
              aria-pressed={isActive('head_jaw')}
            >
              <ellipse
                cx="90"
                cy="35"
                rx="18"
                ry="21"
                fill={zoneFill('head_jaw')}
                fillOpacity={zoneOpacity('head_jaw')}
                stroke={zoneStroke('head_jaw')}
                strokeWidth="1.8"
              />
              <text
                x="90"
                y="38"
                textAnchor="middle"
                fontSize="8"
                fontWeight="600"
                fill={textFill('head_jaw')}
              >
                Head
              </text>
            </g>

            {/* Neck */}
            <g
              onClick={() => onToggleZone('neck')}
              onKeyDown={(e) => handleKeyDown(e, 'neck')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Neck"
              aria-pressed={isActive('neck')}
            >
              <rect
                x="78"
                y="58"
                width="24"
                height="16"
                rx="6"
                fill={zoneFill('neck')}
                fillOpacity={zoneOpacity('neck')}
                stroke={zoneStroke('neck')}
                strokeWidth="1.8"
              />
              <text
                x="90"
                y="69"
                textAnchor="middle"
                fontSize="7"
                fontWeight="600"
                fill={textFill('neck')}
              >
                Neck
              </text>
            </g>

            {/* Chest */}
            <g
              onClick={() => onToggleZone('chest')}
              onKeyDown={(e) => handleKeyDown(e, 'chest')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Chest"
              aria-pressed={isActive('chest')}
            >
              <rect
                x="60"
                y="78"
                width="60"
                height="48"
                rx="12"
                fill={zoneFill('chest')}
                fillOpacity={zoneOpacity('chest')}
                stroke={zoneStroke('chest')}
                strokeWidth="1.8"
              />
              <text
                x="90"
                y="105"
                textAnchor="middle"
                fontSize="9"
                fontWeight="600"
                fill={textFill('chest')}
              >
                Chest
              </text>
            </g>

            {/* Right Shoulder / Arm (Viewer's Left in Anterior View) */}
            <g
              onClick={() => onToggleZone('right_shoulder_arm')}
              onKeyDown={(e) => handleKeyDown(e, 'right_shoulder_arm')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Right Shoulder / Arm"
              aria-pressed={isActive('right_shoulder_arm')}
            >
              <path
                d="M54 78 C40 80 34 90 30 112 L22 158 C20 165 28 169 34 163 L48 118 L54 110 Z"
                fill={zoneFill('right_shoulder_arm')}
                fillOpacity={zoneOpacity('right_shoulder_arm')}
                stroke={zoneStroke('right_shoulder_arm')}
                strokeWidth="1.8"
              />
              <text
                x="37"
                y="122"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="700"
                fill={textFill('right_shoulder_arm')}
              >
                R Arm
              </text>
            </g>

            {/* Left Shoulder / Arm (Viewer's Right in Anterior View) */}
            <g
              onClick={() => onToggleZone('left_shoulder_arm')}
              onKeyDown={(e) => handleKeyDown(e, 'left_shoulder_arm')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Left Shoulder / Arm"
              aria-pressed={isActive('left_shoulder_arm')}
            >
              <path
                d="M126 78 C140 80 146 90 150 112 L158 158 C160 165 152 169 146 163 L132 118 L126 110 Z"
                fill={zoneFill('left_shoulder_arm')}
                fillOpacity={zoneOpacity('left_shoulder_arm')}
                stroke={zoneStroke('left_shoulder_arm')}
                strokeWidth="1.8"
              />
              <text
                x="143"
                y="122"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="700"
                fill={textFill('left_shoulder_arm')}
              >
                L Arm
              </text>
            </g>

            {/* Right Hip / Glute (Viewer's Left in Anterior View) */}
            <g
              onClick={() => onToggleZone('right_hip_glute')}
              onKeyDown={(e) => handleKeyDown(e, 'right_hip_glute')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Right Hip / Glute"
              aria-pressed={isActive('right_hip_glute')}
            >
              <rect
                x="53"
                y="156"
                width="34"
                height="40"
                rx="11"
                fill={zoneFill('right_hip_glute')}
                fillOpacity={zoneOpacity('right_hip_glute')}
                stroke={zoneStroke('right_hip_glute')}
                strokeWidth="1.8"
              />
              <text
                x="70"
                y="179"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="600"
                fill={textFill('right_hip_glute')}
              >
                R Hip
              </text>
            </g>

            {/* Left Hip / Glute (Viewer's Right in Anterior View) */}
            <g
              onClick={() => onToggleZone('left_hip_glute')}
              onKeyDown={(e) => handleKeyDown(e, 'left_hip_glute')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Left Hip / Glute"
              aria-pressed={isActive('left_hip_glute')}
            >
              <rect
                x="93"
                y="156"
                width="34"
                height="40"
                rx="11"
                fill={zoneFill('left_hip_glute')}
                fillOpacity={zoneOpacity('left_hip_glute')}
                stroke={zoneStroke('left_hip_glute')}
                strokeWidth="1.8"
              />
              <text
                x="110"
                y="179"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="600"
                fill={textFill('left_hip_glute')}
              >
                L Hip
              </text>
            </g>

            {/* Right Leg / Knee (Viewer's Left in Anterior View) */}
            <g
              onClick={() => onToggleZone('right_leg_knee')}
              onKeyDown={(e) => handleKeyDown(e, 'right_leg_knee')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Right Leg / Knee"
              aria-pressed={isActive('right_leg_knee')}
            >
              <rect
                x="52"
                y="202"
                width="30"
                height="82"
                rx="12"
                fill={zoneFill('right_leg_knee')}
                fillOpacity={zoneOpacity('right_leg_knee')}
                stroke={zoneStroke('right_leg_knee')}
                strokeWidth="1.8"
              />
              <text
                x="67"
                y="246"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="600"
                fill={textFill('right_leg_knee')}
              >
                R Leg
              </text>
            </g>

            {/* Left Leg / Knee (Viewer's Right in Anterior View) */}
            <g
              onClick={() => onToggleZone('left_leg_knee')}
              onKeyDown={(e) => handleKeyDown(e, 'left_leg_knee')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Left Leg / Knee"
              aria-pressed={isActive('left_leg_knee')}
            >
              <rect
                x="98"
                y="202"
                width="30"
                height="82"
                rx="12"
                fill={zoneFill('left_leg_knee')}
                fillOpacity={zoneOpacity('left_leg_knee')}
                stroke={zoneStroke('left_leg_knee')}
                strokeWidth="1.8"
              />
              <text
                x="113"
                y="246"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="600"
                fill={textFill('left_leg_knee')}
              >
                L Leg
              </text>
            </g>
            </svg>
          ) : (
            <svg
              viewBox="0 0 180 300"
              className="w-full max-w-[195px] h-auto select-none"
              role="img"
              aria-label="Posterior full-body widespread pain index map"
            >
            {/* Base silhouette guide */}
            <path
              d="M90 12 C75 12 68 24 68 38 C68 50 75 58 80 61 L80 71 L52 77 C40 80 34 90 30 112 L22 158 C20 166 28 170 35 164 L48 118 L54 114 L56 172 L52 214 L52 282 C52 289 64 289 67 282 L82 210 C85 202 95 202 98 210 L113 282 C116 289 128 289 128 282 L128 214 L124 172 L126 114 L132 118 L145 164 C152 170 160 166 158 158 L150 112 C146 90 140 80 128 77 L100 71 L100 61 C105 58 112 50 112 38 C112 24 105 12 90 12 Z"
              fill="var(--bg-card)"
              stroke="var(--border-hairline)"
              strokeWidth="1.6"
            />

            {/* Head / Jaw (Occiput) */}
            <g
              onClick={() => onToggleZone('head_jaw')}
              onKeyDown={(e) => handleKeyDown(e, 'head_jaw')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Head / Jaw"
              aria-pressed={isActive('head_jaw')}
            >
              <ellipse
                cx="90"
                cy="35"
                rx="18"
                ry="21"
                fill={zoneFill('head_jaw')}
                fillOpacity={zoneOpacity('head_jaw')}
                stroke={zoneStroke('head_jaw')}
                strokeWidth="1.8"
              />
              <text
                x="90"
                y="38"
                textAnchor="middle"
                fontSize="8"
                fontWeight="600"
                fill={textFill('head_jaw')}
              >
                Head
              </text>
            </g>

            {/* Neck */}
            <g
              onClick={() => onToggleZone('neck')}
              onKeyDown={(e) => handleKeyDown(e, 'neck')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Neck"
              aria-pressed={isActive('neck')}
            >
              <rect
                x="78"
                y="58"
                width="24"
                height="16"
                rx="6"
                fill={zoneFill('neck')}
                fillOpacity={zoneOpacity('neck')}
                stroke={zoneStroke('neck')}
                strokeWidth="1.8"
              />
              <text
                x="90"
                y="69"
                textAnchor="middle"
                fontSize="7"
                fontWeight="600"
                fill={textFill('neck')}
              >
                Neck
              </text>
            </g>

            {/* Upper Back */}
            <g
              onClick={() => onToggleZone('upper_back')}
              onKeyDown={(e) => handleKeyDown(e, 'upper_back')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Upper Back"
              aria-pressed={isActive('upper_back')}
            >
              <rect
                x="60"
                y="78"
                width="60"
                height="56"
                rx="12"
                fill={zoneFill('upper_back')}
                fillOpacity={zoneOpacity('upper_back')}
                stroke={zoneStroke('upper_back')}
                strokeWidth="1.8"
              />
              <text
                x="90"
                y="109"
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="600"
                fill={textFill('upper_back')}
              >
                Upper Back
              </text>
            </g>

            {/* Left Shoulder / Arm (Viewer's Left in Posterior View) */}
            <g
              onClick={() => onToggleZone('left_shoulder_arm')}
              onKeyDown={(e) => handleKeyDown(e, 'left_shoulder_arm')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Left Shoulder / Arm"
              aria-pressed={isActive('left_shoulder_arm')}
            >
              <path
                d="M54 78 C40 80 34 90 30 112 L22 158 C20 165 28 169 34 163 L48 118 L54 110 Z"
                fill={zoneFill('left_shoulder_arm')}
                fillOpacity={zoneOpacity('left_shoulder_arm')}
                stroke={zoneStroke('left_shoulder_arm')}
                strokeWidth="1.8"
              />
              <text
                x="37"
                y="122"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="700"
                fill={textFill('left_shoulder_arm')}
              >
                L Arm
              </text>
            </g>

            {/* Right Shoulder / Arm (Viewer's Right in Posterior View) */}
            <g
              onClick={() => onToggleZone('right_shoulder_arm')}
              onKeyDown={(e) => handleKeyDown(e, 'right_shoulder_arm')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Right Shoulder / Arm"
              aria-pressed={isActive('right_shoulder_arm')}
            >
              <path
                d="M126 78 C140 80 146 90 150 112 L158 158 C160 165 152 169 146 163 L132 118 L126 110 Z"
                fill={zoneFill('right_shoulder_arm')}
                fillOpacity={zoneOpacity('right_shoulder_arm')}
                stroke={zoneStroke('right_shoulder_arm')}
                strokeWidth="1.8"
              />
              <text
                x="143"
                y="122"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="700"
                fill={textFill('right_shoulder_arm')}
              >
                R Arm
              </text>
            </g>

            {/* Left Hip / Glute (Viewer's Left in Posterior View) */}
            <g
              onClick={() => onToggleZone('left_hip_glute')}
              onKeyDown={(e) => handleKeyDown(e, 'left_hip_glute')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Left Hip / Glute"
              aria-pressed={isActive('left_hip_glute')}
            >
              <rect
                x="53"
                y="156"
                width="34"
                height="40"
                rx="11"
                fill={zoneFill('left_hip_glute')}
                fillOpacity={zoneOpacity('left_hip_glute')}
                stroke={zoneStroke('left_hip_glute')}
                strokeWidth="1.8"
              />
              <text
                x="70"
                y="179"
                textAnchor="middle"
                fontSize="7.2"
                fontWeight="600"
                fill={textFill('left_hip_glute')}
              >
                L Glute
              </text>
            </g>

            {/* Right Hip / Glute (Viewer's Right in Posterior View) */}
            <g
              onClick={() => onToggleZone('right_hip_glute')}
              onKeyDown={(e) => handleKeyDown(e, 'right_hip_glute')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Right Hip / Glute"
              aria-pressed={isActive('right_hip_glute')}
            >
              <rect
                x="93"
                y="156"
                width="34"
                height="40"
                rx="11"
                fill={zoneFill('right_hip_glute')}
                fillOpacity={zoneOpacity('right_hip_glute')}
                stroke={zoneStroke('right_hip_glute')}
                strokeWidth="1.8"
              />
              <text
                x="110"
                y="179"
                textAnchor="middle"
                fontSize="7.2"
                fontWeight="600"
                fill={textFill('right_hip_glute')}
              >
                R Glute
              </text>
            </g>

            {/* Left Leg / Knee (Viewer's Left in Posterior View) */}
            <g
              onClick={() => onToggleZone('left_leg_knee')}
              onKeyDown={(e) => handleKeyDown(e, 'left_leg_knee')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Left Leg / Knee"
              aria-pressed={isActive('left_leg_knee')}
            >
              <rect
                x="52"
                y="202"
                width="30"
                height="82"
                rx="12"
                fill={zoneFill('left_leg_knee')}
                fillOpacity={zoneOpacity('left_leg_knee')}
                stroke={zoneStroke('left_leg_knee')}
                strokeWidth="1.8"
              />
              <text
                x="67"
                y="246"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="600"
                fill={textFill('left_leg_knee')}
              >
                L Leg
              </text>
            </g>

            {/* Right Leg / Knee (Viewer's Right in Posterior View) */}
            <g
              onClick={() => onToggleZone('right_leg_knee')}
              onKeyDown={(e) => handleKeyDown(e, 'right_leg_knee')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Right Leg / Knee"
              aria-pressed={isActive('right_leg_knee')}
            >
              <rect
                x="98"
                y="202"
                width="30"
                height="82"
                rx="12"
                fill={zoneFill('right_leg_knee')}
                fillOpacity={zoneOpacity('right_leg_knee')}
                stroke={zoneStroke('right_leg_knee')}
                strokeWidth="1.8"
              />
              <text
                x="113"
                y="246"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="600"
                fill={textFill('right_leg_knee')}
              >
                R Leg
              </text>
            </g>
            </svg>
          )}
        </div>
      </div>

      {/* Compact, Uniform Rounded Pill Chips for Widespread Pain Index (WPI) Regions */}
      <div className="flex flex-wrap gap-2">
        {ALL_WPI_ZONES.map((zone) => {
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
              {SYSTEMIC_BODY_ZONE_LABELS[zone]}
            </button>
          );
        })}
      </div>
    </div>
  );
};
