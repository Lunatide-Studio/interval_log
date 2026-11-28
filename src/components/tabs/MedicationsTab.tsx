import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import medicationsData from '../../data/medications.json';
import {
  LoggedMedication,
  MedicationCatalogItem,
  MedicationCategory,
  MedicationRegimenType,
  MedicationReminder,
  SavedRegimenItem,
  SymptomReliefOption,
} from '../../types/health';
import {
  DEFAULT_DISCREET_NOTIFICATION_TEXT,
  notificationService,
} from '../../services/notificationService';

interface MedicationsTabProps {
  selectedDate: string;
  medications: LoggedMedication[];
  onChangeMedications: (updated: LoggedMedication[]) => void;
  savedRegimen: SavedRegimenItem[];
  onChangeSavedRegimen: (updated: SavedRegimenItem[]) => void;
  reminders: MedicationReminder[];
  onChangeReminders: (updated: MedicationReminder[]) => void;
  discreetNotificationText: string;
  onChangeDiscreetText: (text: string) => void;
}

const CATALOG = medicationsData as MedicationCatalogItem[];

const RELIEF_OPTIONS: { value: SymptomReliefOption; label: string }[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'partially', label: 'Partially' },
  { value: 'no', label: 'No' },
  { value: 'too_soon', label: 'Too soon to tell' },
];

const CATEGORY_BADGE_STYLES: Record<
  MedicationCategory,
  { bg: string; text: string; border: string }
> = {
  Hormonal: {
    bg: 'rgba(99, 102, 241, 0.14)',
    text: '#4338CA',
    border: 'rgba(99, 102, 241, 0.35)',
  },
  Bleeding: {
    bg: 'rgba(220, 38, 38, 0.12)',
    text: '#B91C1C',
    border: 'rgba(220, 38, 38, 0.32)',
  },
  'Pelvic Pain': {
    bg: 'rgba(217, 119, 6, 0.14)',
    text: '#B45309',
    border: 'rgba(217, 119, 6, 0.35)',
  },
  'General Chronic Pain': {
    bg: 'rgba(13, 148, 136, 0.14)',
    text: '#0F766E',
    border: 'rgba(13, 148, 136, 0.35)',
  },
  'PMDD / Mood': {
    bg: 'rgba(124, 58, 237, 0.14)',
    text: '#6D28D9',
    border: 'rgba(124, 58, 237, 0.35)',
  },
  Fertility: {
    bg: 'rgba(219, 39, 119, 0.12)',
    text: '#BE185D',
    border: 'rgba(219, 39, 119, 0.32)',
  },
  'Vitamin / Supplement': {
    bg: 'rgba(22, 163, 74, 0.13)',
    text: '#15803D',
    border: 'rgba(22, 163, 74, 0.34)',
  },
};

function computeNextReminderCountdown(reminders: MedicationReminder[]): {
  label: string;
  countdown: string;
  nextTime: string;
} | null {
  const enabled = reminders.filter((r) => r.enabled);
  if (enabled.length === 0) return null;

  const now = new Date();
  let bestDiffMs = Infinity;
  let bestReminder: MedicationReminder | null = null;

  for (const r of enabled) {
    const [hh, mm] = r.time.split(':').map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
    const target = new Date(now);
    target.setHours(hh, mm, 0, 0);
    if (target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    const diff = target.getTime() - now.getTime();
    if (diff < bestDiffMs) {
      bestDiffMs = diff;
      bestReminder = r;
    }
  }

  if (!bestReminder) return null;
  const totalSec = Math.max(0, Math.floor(bestDiffMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return {
    label: bestReminder.label,
    nextTime: bestReminder.time,
    countdown: `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
  };
}

export const MedicationsTab: React.FC<MedicationsTabProps> = ({
  selectedDate,
  medications,
  onChangeMedications,
  savedRegimen,
  onChangeSavedRegimen,
  reminders,
  onChangeReminders,
  discreetNotificationText,
  onChangeDiscreetText,
}) => {
  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState('');
  const [dosageMg, setDosageMg] = useState('');
  const [relief, setRelief] = useState<SymptomReliefOption>('too_soon');
  const [regimenType, setRegimenType] = useState<MedicationRegimenType>('daily');
  const [showDropdown, setShowDropdown] = useState(false);
  const [regimenNotice, setRegimenNotice] = useState<string | null>(null);

  // Uniform accordion expansion state matching PainPelvicTab
  const [regimenExpanded, setRegimenExpanded] = useState<boolean>(savedRegimen.length > 0);
  const [logMedExpanded, setLogMedExpanded] = useState<boolean>(true);
  const [remindersExpanded, setRemindersExpanded] = useState<boolean>(reminders.length > 0);

  // Reminder states
  const [newReminderTime, setNewReminderTime] = useState('09:00');
  const [newReminderLabel, setNewReminderLabel] = useState('');
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const nextCountdown = useMemo(
    () => computeNextReminderCountdown(reminders),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reminders, tick]
  );

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATALOG.slice(0, 12);
    return CATALOG.filter(
      (item) =>
        item.genericName.toLowerCase().includes(q) ||
        item.brandNames.some((b) => b.toLowerCase().includes(q)) ||
        item.category.toLowerCase().includes(q) ||
        (item.keywords ?? []).some((k) => k.toLowerCase().includes(q))
    ).slice(0, 18);
  }, [query]);

  const handleSelectCatalogItem = (item: MedicationCatalogItem) => {
    const formatted =
      item.brandNames.length > 0
        ? `${item.genericName} (${item.brandNames[0]})`
        : item.genericName;
    setSelectedName(formatted);
    setQuery(formatted);
    setDosageMg(item.typicalDosageMg);
    setShowDropdown(false);
  };

  const handleAddMedication = () => {
    const nameToUse = (selectedName || query).trim();
    if (!nameToUse) return;
    const entry: LoggedMedication = {
      id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: nameToUse,
      dosageMg: dosageMg.trim(),
      relief,
      regimenType,
    };
    onChangeMedications([...medications, entry]);
    setQuery('');
    setSelectedName('');
    setDosageMg('');
    setRelief('too_soon');
  };

  const handleUpdateRelief = (id: string, nextRelief: SymptomReliefOption) => {
    onChangeMedications(
      medications.map((m) => (m.id === id ? { ...m, relief: nextRelief } : m))
    );
  };

  const handleUpdateLoggedRegimen = (id: string, nextType: MedicationRegimenType) => {
    onChangeMedications(
      medications.map((m) => (m.id === id ? { ...m, regimenType: nextType } : m))
    );
  };

  const handleRemoveMedication = (id: string) => {
    onChangeMedications(medications.filter((m) => m.id !== id));
  };

  const isPinnedInRegimen = (name: string, dosage: string) =>
    savedRegimen.some(
      (item) =>
        item.name.trim().toLowerCase() === name.trim().toLowerCase() &&
        item.dosageMg.trim().toLowerCase() === dosage.trim().toLowerCase()
    );

  const handleTogglePinRegimen = (
    name: string,
    dosage: string,
    type: MedicationRegimenType
  ) => {
    const trimmedName = name.trim();
    const trimmedDosage = dosage.trim();
    if (!trimmedName) return;

    const existing = savedRegimen.find(
      (item) =>
        item.name.trim().toLowerCase() === trimmedName.toLowerCase() &&
        item.dosageMg.trim().toLowerCase() === trimmedDosage.toLowerCase()
    );
    if (existing) {
      onChangeSavedRegimen(savedRegimen.filter((item) => item.id !== existing.id));
    } else {
      const next: SavedRegimenItem = {
        id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmedName,
        dosageMg: trimmedDosage,
        regimenType: type,
      };
      onChangeSavedRegimen([...savedRegimen, next]);
      setRegimenExpanded(true);
    }
  };

  const handleLogAllDailyRegimen = () => {
    const dailyItems = savedRegimen.filter((r) => r.regimenType === 'daily');
    if (dailyItems.length === 0) {
      setRegimenNotice('Pin at least one Scheduled Daily medication to use quick-log.');
      return;
    }

    const toAdd: LoggedMedication[] = [];
    for (const item of dailyItems) {
      const alreadyLogged = medications.some(
        (m) =>
          m.name.trim().toLowerCase() === item.name.trim().toLowerCase() &&
          m.dosageMg.trim().toLowerCase() === item.dosageMg.trim().toLowerCase()
      );
      if (!alreadyLogged) {
        toAdd.push({
          id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: item.name,
          dosageMg: item.dosageMg,
          relief: 'too_soon',
          regimenType: 'daily',
        });
      }
    }

    if (toAdd.length === 0) {
      setRegimenNotice(`All ${dailyItems.length} daily regimen meds are already logged for ${selectedDate}.`);
      return;
    }

    onChangeMedications([...medications, ...toAdd]);
    setRegimenNotice(`Logged ${toAdd.length} daily regimen medication${toAdd.length > 1 ? 's' : ''} for ${selectedDate}.`);
  };

  const handleAddReminder = () => {
    setReminderError(null);
    if (!newReminderTime) return;

    if (reminders.length >= 12) {
      setReminderError('Maximum of 12 scheduled reminders reached.');
      return;
    }

    const normalizedLabel = newReminderLabel.trim() || 'Daily Dose';
    const duplicateExists = reminders.some(
      (r) =>
        r.time.trim() === newReminderTime.trim() &&
        r.label.trim().toLowerCase() === normalizedLabel.toLowerCase()
    );
    if (duplicateExists) {
      setReminderError('Reminder already exists for this time');
      return;
    }

    const item: MedicationReminder = {
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time: newReminderTime.trim(),
      label: normalizedLabel,
      enabled: true,
    };
    onChangeReminders([...reminders, item]);
    setNewReminderLabel('');
  };

  const handleClearAllReminders = () => {
    setReminderError(null);
    onChangeReminders([]);
  };

  const handleToggleReminder = (id: string) => {
    setReminderError(null);
    onChangeReminders(
      reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleRemoveReminder = (id: string) => {
    setReminderError(null);
    onChangeReminders(reminders.filter((r) => r.id !== id));
  };

  const handleTestDiscreetAlert = async () => {
    const perm = await notificationService.requestPermission();
    notificationService.triggerDiscreetBrowserAlert(discreetNotificationText);
    if (perm === 'granted') {
      setNotifStatus(
        `Sent discreet alert: "${discreetNotificationText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT}"`
      );
    } else {
      setNotifStatus(
        `In-app alert active. Lock-screen preview: "${discreetNotificationText.trim() || DEFAULT_DISCREET_NOTIFICATION_TEXT}"`
      );
    }
  };

  const dailySavedCount = savedRegimen.filter((r) => r.regimenType === 'daily').length;
  const activeRemindersCount = reminders.filter((r) => r.enabled).length;

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Saved Active Regimen Quick-Log Accordion */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setRegimenExpanded((prev) => !prev)}
          aria-expanded={regimenExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Saved Active Regimen
                </h3>
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {savedRegimen.length} pinned
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Pin recurring daily prescriptions or vitamins for one-tap logging
              </p>
            </div>
          </div>
          {regimenExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {regimenExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-3">
            <button
              type="button"
              onClick={handleLogAllDailyRegimen}
              disabled={dailySavedCount === 0}
              className="w-full min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-45 active:scale-[0.99] transition-transform"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Check className="w-4 h-4 shrink-0" />
              Log All Daily Regimen Meds ({dailySavedCount})
            </button>

            {regimenNotice && (
              <p className="text-xs font-medium text-[var(--accent-text)]">{regimenNotice}</p>
            )}

            {savedRegimen.length === 0 ? (
              <div className="rounded-xl p-3 bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)]">
                No pinned regimen medications yet. Search a medication below and tap{' '}
                <span className="font-semibold text-[var(--text-primary)]">Pin to Regimen</span> to
                save it for daily one-tap logging.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {savedRegimen.map((item) => (
                  <div
                    key={item.id}
                    className="min-h-[48px] pl-3 pr-1.5 py-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--accent-border)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums truncate">
                        {item.dosageMg || 'Standard'} ·{' '}
                        {item.regimenType === 'daily' ? 'Scheduled Daily' : 'PRN Rescue'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSavedRegimen(savedRegimen.filter((r) => r.id !== item.id))
                      }
                      aria-label={`Unpin ${item.name} from regimen`}
                      className="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Log Medication for Selected Date Accordion */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setLogMedExpanded((prev) => !prev)}
          aria-expanded={logMedExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Log Medication ({selectedDate})
              </h3>
              {!logMedExpanded && (
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {medications.length > 0 ? `${medications.length} logged today` : 'None logged'}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Offline catalog of {CATALOG.length} medications, therapies &amp; supplements + custom entry
            </p>
          </div>
          {logMedExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {logMedExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
            {/* Autocomplete Search */}
            <div className="relative">
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Search generic, brand, category, or keyword (e.g., migraine, fertility, vitamin)
              </label>
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onFocus={() => setShowDropdown(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSelectedName('');
                    setShowDropdown(true);
                  }}
                  placeholder="e.g., Sumatriptan, Zoloft, Letrozole, Ferrous..."
                  className="w-full min-h-[46px] pl-10 pr-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm text-[var(--text-primary)] focus:outline-2"
                  style={{ outlineColor: 'var(--accent-primary)' }}
                />
              </div>

              {showDropdown && (
                <div className="mt-1.5 max-h-64 overflow-y-auto rounded-xl bg-[var(--bg-card)] border border-[var(--border-hairline)] shadow-lg divide-y divide-[var(--border-hairline)]">
                  {filteredCatalog.map((item) => {
                    const badge = CATEGORY_BADGE_STYLES[item.category];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectCatalogItem(item)}
                        className="w-full min-h-[48px] px-3 py-2 text-left hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {item.genericName}
                            {item.brandNames.length > 0 && (
                              <span className="font-normal text-[var(--text-muted)]">
                                {' '}
                                · {item.brandNames.join(', ')}
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {item.typicalDosageMg}
                          </p>
                        </div>
                        <span
                          className="px-2 py-0.5 rounded-lg text-[10px] font-semibold shrink-0 whitespace-nowrap"
                          style={{
                            backgroundColor: badge.bg,
                            color: badge.text,
                            border: `1px solid ${badge.border}`,
                          }}
                        >
                          {item.category}
                        </span>
                      </button>
                    );
                  })}
                  {query.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedName(query.trim());
                        setShowDropdown(false);
                      }}
                      className="w-full min-h-[44px] px-3 py-2 text-left text-xs font-semibold text-[var(--accent-text)] bg-[var(--accent-soft-bg)]"
                    >
                      + Add Custom Medication / Dosage: &ldquo;{query.trim()}&rdquo;
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Dosage (mg / strength) */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Dosage / Strength (mg, mcg, IU, %, mL, or session)
              </label>
              <input
                type="text"
                value={dosageMg}
                onChange={(e) => setDosageMg(e.target.value)}
                placeholder="e.g., 400 mg, 50 mcg, 2000 IU"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm tabular-nums"
              />
            </div>

            {/* Regimen Type: Scheduled Daily vs PRN / Breakthrough Rescue */}
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Dosing Schedule Type
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'daily' as const, label: 'Scheduled Daily' },
                  { value: 'prn' as const, label: 'PRN / Breakthrough Rescue Dose' },
                ].map((opt) => {
                  const active = regimenType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRegimenType(opt.value)}
                      aria-pressed={active}
                      className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors leading-snug"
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
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Symptom Relief Selector (2x2 Grid) */}
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Symptom Relief
              </p>
              <div className="grid grid-cols-2 gap-2">
                {RELIEF_OPTIONS.map((opt) => {
                  const active = relief === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRelief(opt.value)}
                      aria-pressed={active}
                      className="min-h-[44px] px-2.5 rounded-xl text-xs font-medium border transition-colors"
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
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleAddMedication}
                disabled={!query.trim() && !selectedName.trim()}
                className="w-full min-h-[46px] px-4 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.99] transition-transform"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Plus className="w-4 h-4 shrink-0" />
                Add Medication to {selectedDate}
              </button>

              <button
                type="button"
                onClick={() =>
                  handleTogglePinRegimen(selectedName || query, dosageMg, regimenType)
                }
                disabled={!query.trim() && !selectedName.trim()}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--accent-border)] text-xs font-semibold text-[var(--accent-text)] flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                {isPinnedInRegimen(selectedName || query, dosageMg) ? (
                  <>
                    <BookmarkCheck className="w-4 h-4 shrink-0" />
                    Pinned to Saved Regimen
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4 shrink-0" />
                    Pin to Regimen
                  </>
                )}
              </button>
            </div>

            {/* Logged Medications for this Date */}
            {medications.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Logged on {selectedDate}
                </p>
                {medications.map((m) => {
                  const currentRegimen = m.regimenType ?? 'daily';
                  const pinned = isPinnedInRegimen(m.name, m.dosageMg);
                  return (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {m.name}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] tabular-nums">
                            {m.dosageMg ? m.dosageMg : 'Dosage not specified'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 -mt-1 -mr-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleTogglePinRegimen(m.name, m.dosageMg, currentRegimen)
                            }
                            aria-label={pinned ? `Unpin ${m.name}` : `Pin ${m.name} to regimen`}
                            title={pinned ? 'Pinned to Saved Regimen' : 'Pin to Saved Regimen'}
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--accent-text)]"
                          >
                            {pinned ? (
                              <BookmarkCheck className="w-4 h-4" />
                            ) : (
                              <Bookmark className="w-4 h-4 text-[var(--text-muted)]" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveMedication(m.id)}
                            aria-label={`Remove ${m.name}`}
                            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Daily vs PRN Rescue Toggle on Logged Item */}
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { value: 'daily' as const, label: 'Scheduled Daily' },
                          { value: 'prn' as const, label: 'PRN / Breakthrough Rescue' },
                        ].map((opt) => {
                          const active = currentRegimen === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleUpdateLoggedRegimen(m.id, opt.value)}
                              className="min-h-[38px] px-2 rounded-lg text-[11px] font-semibold border transition-colors leading-snug"
                              style={
                                active
                                  ? {
                                      backgroundColor: 'var(--accent-primary)',
                                      borderColor: 'var(--accent-primary)',
                                      color: '#FFFFFF',
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-card)',
                                      borderColor: 'var(--border-hairline)',
                                      color: 'var(--text-muted)',
                                    }
                              }
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        {RELIEF_OPTIONS.map((opt) => {
                          const active = m.relief === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleUpdateRelief(m.id, opt.value)}
                              className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium border"
                              style={
                                active
                                  ? {
                                      backgroundColor: 'var(--accent-soft-bg)',
                                      borderColor: 'var(--accent-primary)',
                                      color: 'var(--accent-text)',
                                    }
                                  : {
                                      backgroundColor: 'var(--bg-card)',
                                      borderColor: 'var(--border-hairline)',
                                      color: 'var(--text-muted)',
                                    }
                              }
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Discreet Medication Reminders Accordion */}
      <section className="card-surface rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setRemindersExpanded((prev) => !prev)}
          aria-expanded={remindersExpanded}
          className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Discreet Reminders
                </h3>
                {!remindersExpanded && (
                  <span
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: 'var(--accent-soft-bg)',
                      color: 'var(--accent-text)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    {reminders.length > 0 ? `${activeRemindersCount} active` : '0 scheduled'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Lock-screen notifications never expose medication or health terms
              </p>
            </div>
          </div>
          {remindersExpanded ? (
            <ChevronUp className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          )}
        </button>

        {remindersExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[var(--border-hairline)] space-y-4">
            {/* Live Next Reminder Countdown */}
            {nextCountdown ? (
              <div
                className="rounded-xl p-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Clock className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--accent-text)] truncate">
                      Next: {nextCountdown.label} ({nextCountdown.nextTime})
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Discreet alert scheduled locally
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold tabular-nums text-[var(--accent-text)] shrink-0">
                  {nextCountdown.countdown}
                </span>
              </div>
            ) : (
              <div className="rounded-xl p-3 bg-[var(--bg-subtle)] text-xs text-[var(--text-muted)]">
                {reminders.length === 0
                  ? 'No reminders scheduled'
                  : 'All scheduled reminders are currently paused.'}
              </div>
            )}

            {/* Customizable Discreet Lock-Screen Text */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Discreet Lock-Screen Text
              </label>
              <input
                type="text"
                value={discreetNotificationText}
                onChange={(e) => onChangeDiscreetText(e.target.value)}
                placeholder={DEFAULT_DISCREET_NOTIFICATION_TEXT}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 min-w-0">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  Shown on lock screen instead of drug names
                </span>
                <button
                  type="button"
                  onClick={() => void handleTestDiscreetAlert()}
                  className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
                >
                  Test Alert
                </button>
              </div>
              {notifStatus && (
                <p className="text-xs text-[var(--accent-text)] mt-1.5">{notifStatus}</p>
              )}
            </div>

            {/* Add New Daily Reminder */}
            <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Schedule Daily Time
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {reminders.length} / 12 scheduled
                  </span>
                  {reminders.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllReminders}
                      className="min-h-[36px] px-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--accent-border)] text-[11px] font-medium text-red-600 dark:text-red-400 whitespace-nowrap"
                    >
                      Clear All Reminders
                    </button>
                  )}
                </div>
              </div>

              {/* Cleanly stacked Time Picker, Private Label, and full-width Add Time */}
              <div className="flex flex-col gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                    Reminder Time
                  </label>
                  <input
                    type="time"
                    value={newReminderTime}
                    onChange={(e) => {
                      setNewReminderTime(e.target.value);
                      setReminderError(null);
                    }}
                    aria-label="Reminder time"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">
                    Private In-App Label
                  </label>
                  <input
                    type="text"
                    value={newReminderLabel}
                    onChange={(e) => {
                      setNewReminderLabel(e.target.value);
                      setReminderError(null);
                    }}
                    placeholder="Private in-app label (e.g., Morning Dose)"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-app)] border border-[var(--accent-border)] text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddReminder}
                  disabled={reminders.length >= 12}
                  className="w-full min-h-[44px] px-4 rounded-xl text-white text-xs font-semibold disabled:opacity-45 active:scale-[0.99] transition-transform"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  Add Time
                </button>
              </div>

              {reminderError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {reminderError}
                </p>
              )}

              {reminders.length > 0 && (
                <div className="space-y-2 pt-2">
                  {reminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="min-h-[52px] px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleToggleReminder(rem.id)}
                          aria-label={`Toggle ${rem.label}`}
                          className="min-h-[44px] min-w-[44px] -ml-1 flex items-center justify-center shrink-0"
                        >
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center border"
                            style={
                              rem.enabled
                                ? {
                                    backgroundColor: 'var(--accent-primary)',
                                    borderColor: 'var(--accent-primary)',
                                    color: '#FFFFFF',
                                  }
                                : {
                                    backgroundColor: 'var(--bg-subtle)',
                                    borderColor: 'var(--border-hairline)',
                                  }
                            }
                          >
                            {rem.enabled && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                            {rem.time}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] truncate">{rem.label}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveReminder(rem.id)}
                        aria-label={`Delete reminder ${rem.label}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-red-600 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

