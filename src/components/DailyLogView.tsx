import React, { useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronRight,
  Droplets,
  Pill,
  Search,
  X,
} from 'lucide-react';
import { DailyLog, MedicationReminder, SavedRegimenItem } from '../types/health';
import {
  BulkLogCycleDaysOptions,
  HORMONAL_CLUE_LABELS,
  PAIN_QUALITY_LABELS,
  PELVIC_ZONE_LABELS,
  POST_BLEED_SYMPTOM_LABELS,
  SYSTEMIC_BODY_ZONE_LABELS,
  SYSTEMIC_FLARE_LABELS,
  TREATMENT_CADENCE_LABELS,
  TREATMENT_CATEGORY_LABELS,
  TREATMENT_ROUTE_LABELS,
  calculateDailyBleedMl,
  calculateDrspMean,
  getNormalizedDayMedications,
  hasAnyLoggedData,
} from '../services/clinicalAnalytics';
import { DateStrip } from './DateStrip';
import { BleedingTab } from './tabs/BleedingTab';
import { PainPelvicTab } from './tabs/PainPelvicTab';
import { MoodPmddTab } from './tabs/MoodPmddTab';
import { MedicationsTab } from './tabs/MedicationsTab';
import { JournalTab } from './tabs/JournalTab';

export type LogSubTab = 'bleeding' | 'pain' | 'mood' | 'meds' | 'journal';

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
  onChangeSavedRegimen: (updated: SavedRegimenItem[]) => void;
  reminders: MedicationReminder[];
  onChangeReminders: (updated: MedicationReminder[]) => void;
  discreetNotificationText: string;
  onChangeDiscreetText: (text: string) => void;
}

const LOG_TABS: {
  id: LogSubTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'bleeding', label: 'Bleeding', shortLabel: 'Bleed', icon: Droplets },
  { id: 'pain', label: 'Pain', shortLabel: 'Pain', icon: Activity },
  { id: 'mood', label: 'Mood', shortLabel: 'Mood', icon: Brain },
  { id: 'meds', label: 'Meds', shortLabel: 'Meds', icon: Pill },
  { id: 'journal', label: 'Journal', shortLabel: 'Journal', icon: BookOpen },
];

function buildSearchableText(log: DailyLog): string {
  const normalizedMeds = getNormalizedDayMedications(log);
  const parts: string[] = [
    log.date,
    log.journalNotes ?? '',
    ...normalizedMeds.map(
      (m) =>
        `${m.name} ${m.dosageMg} ${m.relief} ${m.regimenType ?? ''} ${
          m.category ? TREATMENT_CATEGORY_LABELS[m.category] : ''
        } ${m.route ? TREATMENT_ROUTE_LABELS[m.route] : ''} ${
          m.cadence ? TREATMENT_CADENCE_LABELS[m.cadence] : ''
        } ${m.isBreakthrough ? 'breakthrough prn as needed' : ''}`
    ),
    ...log.pain.zones.map((z) => PELVIC_ZONE_LABELS[z]),
    ...(log.pain.systemicFlares ?? []).map((fl) => SYSTEMIC_FLARE_LABELS[fl]),
    ...(log.pain.systemicPainZones ?? []).map((z) => SYSTEMIC_BODY_ZONE_LABELS[z]),
    ...(log.pain.painQualities ?? []).map((q) => PAIN_QUALITY_LABELS[q]),
    ...(log.hormonalClues ?? []).map((c) => HORMONAL_CLUE_LABELS[c]),
  ];
  if (log.bleeding.largeClots) parts.push('large clots');
  if (log.bleeding.intermenstrual) parts.push('intermenstrual spotting');
  if (log.bleeding.postcoital) parts.push('postcoital');
  if (log.pain.painfulBowelMovement) parts.push('painful bowel movement dyschezia');
  if (log.pain.painfulUrination) parts.push('painful urination dysuria');
  if (log.pain.dyspareunia) parts.push('pain intercourse dyspareunia');
  if (log.pain.postBleedExhaustion) parts.push(POST_BLEED_SYMPTOM_LABELS.postBleedExhaustion);
  if (log.pain.dizzinessLightheadedness) {
    parts.push(POST_BLEED_SYMPTOM_LABELS.dizzinessLightheadedness);
  }
  if (log.pain.estrogenSurgeHeadache) parts.push(POST_BLEED_SYMPTOM_LABELS.estrogenSurgeHeadache);
  return parts.join(' ').toLowerCase();
}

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
  onChangeSavedRegimen,
  reminders,
  onChangeReminders,
  discreetNotificationText,
  onChangeDiscreetText,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<LogSubTab>('bleeding');
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkToast, setBulkToast] = useState<string | null>(null);

  React.useEffect(() => {
    if (!bulkToast) return;
    const timer = window.setTimeout(() => setBulkToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [bulkToast]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return Object.values(allLogs)
      .filter((log) => hasAnyLoggedData(log))
      .filter((log) => buildSearchableText(log).includes(normalizedQuery))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [allLogs, normalizedQuery]);

  const handleSelectSearchResult = (log: DailyLog) => {
    onSelectDate(log.date);
    const noteMatches = (log.journalNotes ?? '').toLowerCase().includes(normalizedQuery);
    if (noteMatches) {
      setActiveSubTab('journal');
    }
    setSearchQuery('');
  };

  return (
    <div>
      {/* Historical Logs & Journal Search Input */}
      <div className="card-surface rounded-2xl p-2.5 mb-3">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search historical logs & journal notes..."
            aria-label="Search historical logs and journal notes"
            className="w-full min-h-[44px] pl-10 pr-11 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-2"
            style={{ outlineColor: 'var(--accent-primary)' }}
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="min-h-[44px] min-w-[44px] absolute right-0 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {normalizedQuery && (
          <div className="mt-2.5 pt-2.5 border-t border-[var(--border-hairline)]">
            <p className="text-xs font-medium text-[var(--text-muted)] px-1 mb-2 tabular-nums">
              {searchResults.length === 0
                ? `No historical logs match "${searchQuery.trim()}"`
                : `${searchResults.length} matching ${
                    searchResults.length === 1 ? 'entry' : 'entries'
                  }`}
            </p>

            {searchResults.length > 0 && (
              <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-hairline)]">
                {searchResults.map((log) => {
                  const bleedMl = calculateDailyBleedMl(log.bleeding);
                  const drspMean = calculateDrspMean(log);
                  const note = (log.journalNotes ?? '').trim();
                  return (
                    <button
                      key={log.date}
                      type="button"
                      onClick={() => handleSelectSearchResult(log)}
                      className="w-full min-h-[52px] px-2 py-2.5 text-left hover:bg-[var(--bg-subtle)] rounded-xl flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                            {log.date}
                          </span>
                          <span aria-hidden="true" className="text-[var(--text-muted)]">
                            ·
                          </span>
                          <span className="text-[var(--text-muted)] tabular-nums truncate">
                            {bleedMl} mL · Pain {log.pain.severity}/10 · DRSP {drspMean}
                            {(() => {
                              const medCount = getNormalizedDayMedications(log).length;
                              return medCount > 0
                                ? ` · ${medCount} med${medCount > 1 ? 's' : ''}`
                                : '';
                            })()}
                          </span>
                        </div>
                        {note && (
                          <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                            {note}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <DateStrip
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        loggedDateSet={loggedDateSet}
        bleedingDateSet={bleedingDateSet}
      />

      {/* 5 Clinical Module Tabs */}
      <div
        role="tablist"
        aria-label="Daily logging modules"
        className="card-surface grid grid-cols-5 gap-1 p-1.5 rounded-2xl mb-4"
      >
        {LOG_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSubTab(tab.id)}
              className="min-h-[44px] px-1.5 sm:px-2.5 py-2 rounded-xl flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap"
              style={
                active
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
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline truncate">{tab.label}</span>
              <span className="sm:hidden truncate">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {activeSubTab === 'bleeding' && (
        <BleedingTab
          key={selectedDate}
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
          onBulkLogCycleDays={async (options) => {
            const count = await onBulkLogCycleDays(options);
            if (count > 0) {
              setBulkToast(
                `Updated ${count} cycle ${count === 1 ? 'day' : 'days'}`
              );
            }
            return count;
          }}
        />
      )}

      {activeSubTab === 'pain' && (
        <PainPelvicTab
          key={selectedDate}
          pain={currentLog.pain}
          onChange={(pain) =>
            onUpdateLog({
              ...currentLog,
              pain,
              updatedAt: new Date().toISOString(),
            })
          }
        />
      )}

      {activeSubTab === 'mood' && (
        <MoodPmddTab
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
        />
      )}

      {activeSubTab === 'meds' && (
        <MedicationsTab
          selectedDate={selectedDate}
          medications={currentLog.medications}
          allLogs={allLogs}
          onChangeMedications={(medications) =>
            onUpdateLog({
              ...currentLog,
              medications,
              updatedAt: new Date().toISOString(),
            })
          }
          savedRegimen={savedRegimen}
          onChangeSavedRegimen={onChangeSavedRegimen}
          reminders={reminders}
          onChangeReminders={onChangeReminders}
          discreetNotificationText={discreetNotificationText}
          onChangeDiscreetText={onChangeDiscreetText}
        />
      )}

      {activeSubTab === 'journal' && (
        <JournalTab
          key={selectedDate}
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
          clinicianSafetyFlag={Boolean(currentLog.clinicianSafetyFlag)}
          clinicianSafetyTags={currentLog.clinicianSafetyTags ?? []}
          clinicianSafetyNote={currentLog.clinicianSafetyNote ?? ''}
          onChangeClinicianSafety={(update) =>
            onUpdateLog({
              ...currentLog,
              clinicianSafetyFlag: update.clinicianSafetyFlag,
              clinicianSafetyTags: update.clinicianSafetyTags,
              clinicianSafetyNote: update.clinicianSafetyNote,
              updatedAt: new Date().toISOString(),
            })
          }
        />
      )}
      {bulkToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2.5 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bulkToast}</span>
        </div>
      )}
    </div>
  );
};
