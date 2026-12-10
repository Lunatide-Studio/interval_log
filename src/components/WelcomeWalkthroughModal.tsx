import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  X,
} from 'lucide-react';

export interface WalkthroughNavItem {
  id: 'log' | 'meds' | 'insights' | 'export' | 'settings';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface WelcomeWalkthroughModalProps {
  open: boolean;
  navItems: WalkthroughNavItem[];
  onDismiss: () => void;
}

interface WalkthroughDetailBullet {
  title: string;
  description: string;
}

interface WalkthroughTabSectionContent {
  subtitle: string;
  bullets: WalkthroughDetailBullet[];
}

const TAB_SECTIONS: Record<WalkthroughNavItem['id'], WalkthroughTabSectionContent> = {
  log: {
    subtitle: 'Daily sub-tabs (Bleeding, Pain & Pelvic, Mood & PMDD, Journal) & bulk cycle days',
    bullets: [
      {
        title: 'Daily Sub-Tabs',
        description:
          'Switch between Bleeding, Pain & Pelvic, Mood & PMDD, and Journal. Medications live on their own dedicated Meds tab.',
      },
      {
        title: 'Bulk Log Cycle Days',
        description:
          'Apply bleeding flow, cycle context, and optional baseline cramping across a multi-day range without overwriting mood, notes, or custom pain zones.',
      },
    ],
  },
  meds: {
    subtitle: 'Saved Active Regimen, Quick-Log Dose (1-Tap), Bulk Log Doses & reminders',
    bullets: [
      {
        title: 'Saved Active Regimen & Quick-Log',
        description:
          'Add treatments to Saved Active Regimen to unlock Quick-Log Dose (1-Tap) buttons (and remove items anytime) and Log All Daily Treatments.',
      },
      {
        title: 'Bulk Log Doses',
        description:
          'Select one or more treatments and log doses across multiple dates or a date range without overwriting existing entries.',
      },
      {
        title: 'Discreet Reminders',
        description:
          'Schedule daily reminders with custom lock-screen wording that never exposes medication names.',
      },
    ],
  },
  insights: {
    subtitle: 'Customize Insights, reorder cards, toggle screening sections & Reset Default',
    bullets: [
      {
        title: 'Customize Insights & Card Order',
        description:
          'Reorder or show/hide 90-Day Horizontal Timeline, Weight Trends, Clinical Pattern Analysis, Cycle-by-Cycle Breakdown, Medication & Treatment Summary, and Clinical Screening & Provider Notes.',
      },
      {
        title: 'Clinical Screening Sections & Reset Default',
        description:
          'Show or hide individual Clinical Screening Sections inside the screening card, or tap Reset Default anytime to restore the standard layout.',
      },
    ],
  },
  export: {
    subtitle: 'Encrypted Doctor Export, Full Encrypted Vault Backup & local wipe',
    bullets: [
      {
        title: 'Encrypted Doctor Export',
        description:
          'Generate a temporary password-protected clinical PDF report or AES-256 encrypted CSV archive for a clinician.',
      },
      {
        title: 'Full Encrypted Vault Backup',
        description:
          'Export or restore your complete PIN-encrypted .json health vault across devices.',
      },
      {
        title: 'Local Vault Data Management',
        description:
          'Located directly beneath Full Encrypted Vault Backup. Permanently erases all local records while keeping your PIN and module preferences intact—export a backup first.',
      },
    ],
  },
  settings: {
    subtitle: 'Modular Features & Tracking Focus presets, themes, identifier & PIN lock',
    bullets: [
      {
        title: 'Modular Features & Tracking Focus',
        description:
          'Switch presets or toggle individual tabs, sub-tabs, sections, and sliders on or off anytime without losing underlying logged data.',
      },
      {
        title: 'Appearance & Theme Customizer',
        description:
          'Personalize light/dark mode across 8 free color palettes with Balanced intensity, or unlock 16 more palettes and Subtle/Vibrant tints offline with a Supporter Passkey.',
      },
      {
        title: 'Vault Security & Walk-Through',
        description:
          'Manage your optional greeting identifier, PIN lock, instant session lock, or reopen this guide under About & App Info.',
      },
    ],
  },
};

export const WelcomeWalkthroughModal: React.FC<WelcomeWalkthroughModalProps> = ({
  open,
  navItems,
  onDismiss,
}) => {
  const [expandedTabs, setExpandedTabs] = useState<
    Partial<Record<WalkthroughNavItem['id'], boolean>>
  >({});

  useEffect(() => {
    if (!open) {
      setExpandedTabs({});
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  const toggleTabSection = (id: WalkthroughNavItem['id']) => {
    setExpandedTabs((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-walkthrough-title"
      onClick={onDismiss}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88dvh] rounded-3xl card-surface shadow-xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="welcome-walkthrough-title"
                className="text-base font-semibold text-[var(--text-primary)] truncate"
              >
                Welcome to Interval Log
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Tap any tab below to explore key features
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close navigation walk-through"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Tab-by-Tab Collapsible Accordion List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const section = TAB_SECTIONS[item.id];
            const isExpanded = !!expandedTabs[item.id];

            return (
              <section
                key={item.id}
                className="rounded-2xl overflow-hidden border transition-colors"
                style={{
                  backgroundColor: isExpanded ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                  borderColor: isExpanded ? 'var(--accent-border)' : 'var(--border-hairline)',
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleTabSection(item.id)}
                  aria-expanded={isExpanded}
                  className="w-full min-h-[54px] px-3.5 py-3 flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--accent-soft-bg)',
                        color: 'var(--accent-text)',
                        border: '1px solid var(--accent-border)',
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] leading-snug line-clamp-2">
                        {section.subtitle}
                      </p>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>

                {isExpanded && (
                  <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
                    {section.bullets.map((bullet) => (
                      <div
                        key={bullet.title}
                        className="rounded-xl px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-hairline)]"
                      >
                        <p className="text-[11px] font-semibold text-[var(--text-primary)]">
                          {bullet.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                          {bullet.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] shrink-0">
          <button
            type="button"
            onClick={onDismiss}
            className="w-full min-h-[44px] px-4 rounded-2xl text-white text-sm font-semibold active:scale-[0.99] transition-transform"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
