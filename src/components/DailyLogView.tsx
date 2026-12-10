import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Droplets,
  Smile,
} from 'lucide-react';
import {
  ClinicPrepChecklistItem,
  DailyLog,
  FeatureVisibility,
  SavedRegimenItem,
} from '../types/health';
import { DEFAULT_FEATURE_VISIBILITY } from '../data/featureVisibility';
import {
  BulkLogCycleDaysOptions,
  addDaysISO,
} from '../services/clinicalAnalytics';
import { DateStrip } from './DateStrip';
import { BleedingTab } from './tabs/BleedingTab';
import { PainPelvicTab } from './tabs/PainPelvicTab';
import { MoodPmddTab } from './tabs/MoodPmddTab';
import { JournalTab } from './tabs/JournalTab';

export type LogSubTab = 'bleeding' | 'pain' | 'mood' | 'journal';

interface DailyLogViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  currentLog: DailyLog;
  allLogs: Record<string, DailyLog>;
  onUpdateLog: (updated: DailyLog) => void;
  onBulkLogCycleDays: (
    options: Omit<BulkLogCycleDaysOptions, 'savedRegimen'>
  ) => Promise<number>;
  loggedDateSet: Set<string>;
  bleedingDateSet: Set<string>;
  savedRegimen: SavedRegimenItem[];
  clinicPrepChecklist?: ClinicPrepChecklistItem[];
  onAddClinicPrepItem?: (text: string) => boolean | void;
  featureVisibility?: FeatureVisibility;
}

const SUB_TABS: {
  id: LogSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'bleeding', label: 'Bleeding', icon: Droplets },
  { id: 'pain', label: 'Pain & Pelvic', icon: Activity },
  { id: 'mood', label: 'Mood & PMDD', icon: Smile },
  { id: 'journal', label: 'Journal', icon: BookOpen },
];

const SUB_TAB_PANEL_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction * 14,
    y: 4,
  }),
  center: {
    opacity: 1,
    x: 0,
    y: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -14,
    y: -2,
  }),
};

export const DailyLogView: React.FC<DailyLogViewProps> = ({
  selectedDate,
  onSelectDate,
  currentLog,
  allLogs,
  onUpdateLog,
  onBulkLogCycleDays,
  loggedDateSet,
  bleedingDateSet,
  savedRegimen,
  clinicPrepChecklist,
  onAddClinicPrepItem,
  featureVisibility = DEFAULT_FEATURE_VISIBILITY,
}) => {
  const visibleSubTabs = useMemo(
    () =>
      SUB_TABS.filter((tab) => {
        if (tab.id === 'bleeding') return featureVisibility.bleeding.enabled;
        if (tab.id === 'pain') return featureVisibility.pain.enabled;
        if (tab.id === 'mood') return featureVisibility.mood.enabled;
        if (tab.id === 'journal') return featureVisibility.journal.enabled;
        return true;
      }),
    [featureVisibility]
  );

  const fallbackSubTab: LogSubTab = visibleSubTabs[0]?.id ?? 'bleeding';
  const [subTab, setSubTab] = useState<LogSubTab>(fallbackSubTab);
  const [slideDirection, setSlideDirection] = useState<number>(1);
  const prevSubTabRef = useRef<LogSubTab>(subTab);

  const selectSubTab = (nextTab: LogSubTab) => {
    if (nextTab === subTab) return;
    const prevIdx = SUB_TABS.findIndex((t) => t.id === prevSubTabRef.current);
    const nextIdx = SUB_TABS.findIndex((t) => t.id === nextTab);
    setSlideDirection(nextIdx >= prevIdx ? 1 : -1);
    prevSubTabRef.current = nextTab;
    setSubTab(nextTab);
  };

  useEffect(() => {
    if (visibleSubTabs.length > 0 && !visibleSubTabs.some((t) => t.id === subTab)) {
      const prevIdx = SUB_TABS.findIndex((t) => t.id === prevSubTabRef.current);
      const nextIdx = SUB_TABS.findIndex((t) => t.id === fallbackSubTab);
      setSlideDirection(nextIdx >= prevIdx ? 1 : -1);
      prevSubTabRef.current = fallbackSubTab;
      setSubTab(fallbackSubTab);
    }
  }, [visibleSubTabs, subTab, fallbackSubTab]);

  // Derive yesterday's log (or the most recent prior log if yesterday has no entry)
  const previousDayLog = useMemo<DailyLog | undefined>(() => {
    const yesterdayKey = addDaysISO(selectedDate, -1);
    if (allLogs[yesterdayKey]) {
      return allLogs[yesterdayKey];
    }
    const priorKeys = Object.keys(allLogs)
      .filter((k) => k < selectedDate)
      .sort()
      .reverse();
    for (const k of priorKeys) {
      if (allLogs[k]) return allLogs[k];
    }
    return undefined;
  }, [allLogs, selectedDate]);

  const activePelvicSeverity =
    featureVisibility.pain.enabled && featureVisibility.pain.pelvicBodyMap
      ? currentLog.pain.severity
      : 0;
  const activeSystemicSeverity =
    featureVisibility.pain.enabled && featureVisibility.pain.systemicFlares
      ? (currentLog.pain.systemicSeverity ?? 0)
      : 0;
  const highSeverityActive = activePelvicSeverity >= 8 || activeSystemicSeverity >= 8;

  const renderActiveSubTabContent = () => {
    if (subTab === 'bleeding' && featureVisibility.bleeding.enabled) {
      return (
        <BleedingTab
          key={`bleed-${selectedDate}`}
          selectedDate={selectedDate}
          bleeding={currentLog.bleeding}
          onChange={(bleeding) =>
            onUpdateLog({
              ...currentLog,
              bleeding,
              updatedAt: new Date().toISOString(),
            })
          }
          savedRegimen={savedRegimen}
          onBulkLogCycleDays={onBulkLogCycleDays}
          visibility={featureVisibility.bleeding}
        />
      );
    }

    if (subTab === 'pain' && featureVisibility.pain.enabled) {
      return (
        <PainPelvicTab
          key={`pain-${selectedDate}`}
          pain={currentLog.pain}
          previousPain={previousDayLog?.pain}
          onChange={(pain) =>
            onUpdateLog({
              ...currentLog,
              pain,
              updatedAt: new Date().toISOString(),
            })
          }
          showPelvicMap={featureVisibility.pain.pelvicBodyMap}
          showAssociatedPelvic={featureVisibility.pain.associatedPelvicSymptoms}
          showPostBleedSymptoms={featureVisibility.pain.postBleedSymptoms}
          showSystemicFlares={featureVisibility.pain.systemicFlares}
        />
      );
    }

    if (subTab === 'mood' && featureVisibility.mood.enabled) {
      return (
        <MoodPmddTab
          key={`mood-${selectedDate}`}
          mood={currentLog.mood}
          onChange={(mood) =>
            onUpdateLog({
              ...currentLog,
              mood,
              updatedAt: new Date().toISOString(),
            })
          }
          pain={currentLog.pain}
          onChangePain={(pain) =>
            onUpdateLog({
              ...currentLog,
              pain,
              updatedAt: new Date().toISOString(),
            })
          }
          visibility={featureVisibility.mood}
          showPostBleedSymptoms={featureVisibility.pain.postBleedSymptoms}
        />
      );
    }

    if (subTab === 'journal' && featureVisibility.journal.enabled) {
      return (
        <JournalTab
          key={`journal-${selectedDate}`}
          selectedDate={selectedDate}
          notes={currentLog.journalNotes ?? ''}
          onChange={(journalNotes) =>
            onUpdateLog({
              ...currentLog,
              journalNotes,
              updatedAt: new Date().toISOString(),
            })
          }
          hormonalClues={currentLog.hormonalClues ?? []}
          onChangeHormonalClues={(hormonalClues) =>
            onUpdateLog({
              ...currentLog,
              hormonalClues,
              updatedAt: new Date().toISOString(),
            })
          }
          clinicianSafetyFlag={currentLog.clinicianSafetyFlag ?? false}
          clinicianSafetyTags={currentLog.clinicianSafetyTags ?? []}
          clinicianSafetyNote={currentLog.clinicianSafetyNote ?? ''}
          onChangeClinicianSafety={(safetyUpdate) =>
            onUpdateLog({
              ...currentLog,
              ...safetyUpdate,
              updatedAt: new Date().toISOString(),
            })
          }
          clinicPrepChecklist={clinicPrepChecklist}
          onAddClinicPrepItem={onAddClinicPrepItem}
          visibility={featureVisibility.journal}
        />
      );
    }

    return null;
  };

  return (
    <div className="space-y-4">
      <DateStrip
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        loggedDateSet={loggedDateSet}
        bleedingDateSet={featureVisibility.bleeding.enabled ? bleedingDateSet : undefined}
      />

      {/* Horizontal Sub-Tab Bar (>=44px touch targets) */}
      {visibleSubTabs.length > 0 ? (
        <div
          className="relative flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          role="tablist"
          aria-label="Daily logging sections"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {visibleSubTabs.map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <motion.button
                  key={tab.id}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectSubTab(tab.id)}
                  className="relative min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap overflow-hidden transition-colors"
                  style={
                    active
                      ? {
                          color: '#FFFFFF',
                          border: '1px solid var(--accent-primary)',
                        }
                      : {
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--accent-border)',
                        }
                  }
                >
                  {active && (
                    <motion.span
                      layoutId="daily-log-active-subtab"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-[11px]"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4 shrink-0" />
                  <span className="relative z-10">{tab.label}</span>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      ) : (
        <div className="card-surface rounded-2xl p-4 text-xs text-[var(--text-secondary)] leading-relaxed">
          All Daily Log sections (Bleeding, Pain &amp; Pelvic, Mood &amp; PMDD, Journal) are
          currently hidden in Settings. Medications and reminders are managed on the dedicated{' '}
          <span className="font-semibold text-[var(--text-primary)]">Meds</span> tab.
        </div>
      )}

      {/* High-Severity Medical Guidance Notice */}
      <AnimatePresence initial={false}>
        {highSeverityActive && (
          <motion.div
            key="high-severity-alert"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div
              role="alert"
              className="rounded-2xl p-3.5 border flex items-start gap-2.5 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                borderColor: 'var(--accent-border)',
                color: 'var(--text-primary)',
              }}
            >
              <AlertTriangle
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--accent-text)' }}
              />
              <div>
                <p className="font-semibold">
                  Severe Pain Logged ({Math.max(activePelvicSeverity, activeSystemicSeverity)}/10)
                </p>
                <p className="text-[var(--text-secondary)] mt-0.5">
                  If pain is sudden, rapidly worsening, or paired with fever, fainting, or heavy
                  bleeding, consider seeking timely medical evaluation.
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Sub-Tab Panel with Smooth Enter & Exit Layout Transitions */}
      <div className="relative overflow-x-clip">
        <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
          {visibleSubTabs.length > 0 && (
            <motion.div
              key={subTab}
              custom={slideDirection}
              variants={SUB_TAB_PANEL_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.17, ease: [0.22, 1, 0.36, 1] }}
            >
              {renderActiveSubTabContent()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};