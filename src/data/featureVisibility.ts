import { FeatureVisibility, TrackingPresetId } from '../types/health';

export const DEFAULT_FEATURE_VISIBILITY: FeatureVisibility = {
  tabs: {
    meds: true,
    insights: true,
    export: true,
  },
  bleeding: {
    enabled: true,
    pads: true,
    tampons: true,
    reusableProducts: true,
    intermenstrualContext: true,
    bulkLogCycleDays: true,
  },
  pain: {
    enabled: true,
    pelvicBodyMap: true,
    associatedPelvicSymptoms: true,
    postBleedSymptoms: true,
    systemicFlares: true,
  },
  mood: {
    enabled: true,
    drspSymptoms: true,
  },
  meds: {
    savedRegimen: true,
    reminders: true,
  },
  journal: {
    enabled: true,
    hormonalClues: true,
    clinicianSafetyNote: true,
    weightTracking: true,
  },
};

export type DailyLogModuleKey = 'bleeding' | 'pain' | 'mood' | 'meds' | 'journal';

type LegacyVisibilityShape = {
  tabs?: Partial<FeatureVisibility['tabs']>;
  bleeding?: Partial<FeatureVisibility['bleeding']>;
  pain?: Partial<FeatureVisibility['pain']>;
  mood?: Partial<FeatureVisibility['mood']>;
  meds?: Partial<FeatureVisibility['meds']> & { enabled?: boolean };
  journal?: Partial<FeatureVisibility['journal']>;
  insights?: { enabled?: boolean };
  export?: { enabled?: boolean };
};

export function countEnabledDailyModules(vis: FeatureVisibility): number {
  return [
    vis.bleeding.enabled,
    vis.pain.enabled,
    vis.mood.enabled,
    vis.tabs.meds,
    vis.journal.enabled,
  ].filter(Boolean).length;
}

export function canDisableDailyModule(
  vis: FeatureVisibility,
  module: DailyLogModuleKey
): boolean {
  const activeCount = countEnabledDailyModules(vis);
  const isCurrentlyEnabled =
    module === 'bleeding'
      ? vis.bleeding.enabled
      : module === 'pain'
      ? vis.pain.enabled
      : module === 'mood'
      ? vis.mood.enabled
      : module === 'meds'
      ? vis.tabs.meds
      : vis.journal.enabled;

  if (!isCurrentlyEnabled) return true;
  return activeCount > 1;
}

export function resolveFeatureVisibility(
  raw?: LegacyVisibilityShape | null
): FeatureVisibility {
  const tabs = raw?.tabs;
  const bleeding = raw?.bleeding;
  const pain = raw?.pain;
  const mood = raw?.mood;
  const meds = raw?.meds;
  const journal = raw?.journal;

  const resolved: FeatureVisibility = {
    tabs: {
      meds: tabs?.meds ?? meds?.enabled ?? DEFAULT_FEATURE_VISIBILITY.tabs.meds,
      insights:
        tabs?.insights ??
        raw?.insights?.enabled ??
        DEFAULT_FEATURE_VISIBILITY.tabs.insights,
      export:
        tabs?.export ??
        raw?.export?.enabled ??
        DEFAULT_FEATURE_VISIBILITY.tabs.export,
    },
    bleeding: {
      enabled: bleeding?.enabled ?? DEFAULT_FEATURE_VISIBILITY.bleeding.enabled,
      pads: bleeding?.pads ?? DEFAULT_FEATURE_VISIBILITY.bleeding.pads,
      tampons: bleeding?.tampons ?? DEFAULT_FEATURE_VISIBILITY.bleeding.tampons,
      reusableProducts:
        bleeding?.reusableProducts ?? DEFAULT_FEATURE_VISIBILITY.bleeding.reusableProducts,
      intermenstrualContext:
        bleeding?.intermenstrualContext ??
        DEFAULT_FEATURE_VISIBILITY.bleeding.intermenstrualContext,
      bulkLogCycleDays:
        bleeding?.bulkLogCycleDays ?? DEFAULT_FEATURE_VISIBILITY.bleeding.bulkLogCycleDays,
    },
    pain: {
      enabled: pain?.enabled ?? DEFAULT_FEATURE_VISIBILITY.pain.enabled,
      pelvicBodyMap: pain?.pelvicBodyMap ?? DEFAULT_FEATURE_VISIBILITY.pain.pelvicBodyMap,
      associatedPelvicSymptoms:
        pain?.associatedPelvicSymptoms ??
        DEFAULT_FEATURE_VISIBILITY.pain.associatedPelvicSymptoms,
      postBleedSymptoms:
        pain?.postBleedSymptoms ?? DEFAULT_FEATURE_VISIBILITY.pain.postBleedSymptoms,
      systemicFlares:
        pain?.systemicFlares ?? DEFAULT_FEATURE_VISIBILITY.pain.systemicFlares,
    },
    mood: {
      enabled: mood?.enabled ?? DEFAULT_FEATURE_VISIBILITY.mood.enabled,
      drspSymptoms: mood?.drspSymptoms ?? DEFAULT_FEATURE_VISIBILITY.mood.drspSymptoms,
    },
    meds: {
      savedRegimen: meds?.savedRegimen ?? DEFAULT_FEATURE_VISIBILITY.meds.savedRegimen,
      reminders: meds?.reminders ?? DEFAULT_FEATURE_VISIBILITY.meds.reminders,
    },
    journal: {
      enabled: journal?.enabled ?? DEFAULT_FEATURE_VISIBILITY.journal.enabled,
      hormonalClues:
        journal?.hormonalClues ?? DEFAULT_FEATURE_VISIBILITY.journal.hormonalClues,
      clinicianSafetyNote:
        journal?.clinicianSafetyNote ??
        DEFAULT_FEATURE_VISIBILITY.journal.clinicianSafetyNote,
      weightTracking:
        journal?.weightTracking ??
        DEFAULT_FEATURE_VISIBILITY.journal.weightTracking,
    },
  };

  if (countEnabledDailyModules(resolved) === 0) {
    resolved.bleeding.enabled = true;
  }

  return resolved;
}

export function getPresetVisibility(preset: TrackingPresetId): FeatureVisibility {
  switch (preset) {
    case 'full_clinical':
      return resolveFeatureVisibility(DEFAULT_FEATURE_VISIBILITY);

    case 'simple_cycle':
      return {
        tabs: {
          meds: false,
          insights: true,
          export: true,
        },
        bleeding: {
          enabled: true,
          pads: true,
          tampons: true,
          reusableProducts: true,
          intermenstrualContext: true,
          bulkLogCycleDays: true,
        },
        pain: {
          enabled: true,
          pelvicBodyMap: true,
          associatedPelvicSymptoms: true,
          postBleedSymptoms: false,
          systemicFlares: false,
        },
        mood: {
          enabled: false,
          drspSymptoms: false,
        },
        meds: {
          savedRegimen: false,
          reminders: false,
        },
        journal: {
          enabled: true,
          hormonalClues: false,
          clinicianSafetyNote: true,
          weightTracking: false,
        },
      };

    case 'simple_calendar':
      return {
        tabs: {
          meds: false,
          insights: false,
          export: true,
        },
        bleeding: {
          enabled: true,
          pads: false,
          tampons: false,
          reusableProducts: false,
          intermenstrualContext: false,
          bulkLogCycleDays: false,
        },
        pain: {
          enabled: false,
          pelvicBodyMap: false,
          associatedPelvicSymptoms: false,
          postBleedSymptoms: false,
          systemicFlares: false,
        },
        mood: {
          enabled: false,
          drspSymptoms: false,
        },
        meds: {
          savedRegimen: false,
          reminders: false,
        },
        journal: {
          enabled: false,
          hormonalClues: false,
          clinicianSafetyNote: false,
          weightTracking: false,
        },
      };

    case 'pain_meds':
      return {
        tabs: {
          meds: true,
          insights: true,
          export: true,
        },
        bleeding: {
          enabled: false,
          pads: false,
          tampons: false,
          reusableProducts: false,
          intermenstrualContext: false,
          bulkLogCycleDays: false,
        },
        pain: {
          enabled: true,
          pelvicBodyMap: false,
          associatedPelvicSymptoms: false,
          postBleedSymptoms: false,
          systemicFlares: true,
        },
        mood: {
          enabled: false,
          drspSymptoms: false,
        },
        meds: {
          savedRegimen: true,
          reminders: true,
        },
        journal: {
          enabled: true,
          hormonalClues: false,
          clinicianSafetyNote: true,
          weightTracking: true,
        },
      };
  }
}

export interface TrackingPresetOption {
  id: TrackingPresetId;
  label: string;
  description: string;
  summaryBadges: string[];
}

export const TRACKING_PRESETS: TrackingPresetOption[] = [
  {
    id: 'full_clinical',
    label: 'Full Clinical Suite',
    description:
      'Complete tracking across menstrual/unscheduled bleeding, pelvic & systemic pain maps, DRSP mood/PMDD check-ins, medications & reminders, journal notes, body weight, and clinical pattern insights.',
    summaryBadges: ['Bleeding', 'Pain Maps', 'Mood/PMDD', 'Meds', 'Journal', 'Body Weight', 'Insights', 'Export'],
  },
  {
    id: 'simple_cycle',
    label: 'Simple Cycle Log',
    description:
      'Streamlined period & cycle interval tracker focused on bleeding flow, pelvic pain map & associated pelvic symptoms, cycle regularity, daily notes, and confidential provider notes—hiding systemic flares, mood/PMDD, and medication modules.',
    summaryBadges: ['Bleeding', 'Pelvic Pain', 'Cycle Insights', 'Basic Journal', 'Provider Notes', 'Encrypted Backup'],
  },
  {
    id: 'simple_calendar',
    label: 'Simple Period Calendar',
    description:
      'Focused month calendar with a single 0–5 flow-heaviness slider and a minimal Export & Settings bottom bar. Non-destructive: all saved pain, mood, medication, and journal data stays safely encrypted.',
    summaryBadges: ['Month Calendar', '0–5 Flow Slider', 'Export', 'Settings'],
  },
  {
    id: 'pain_meds',
    label: 'Pain & Meds Focus',
    description:
      'Dedicated chronic pain & treatment tracker with general/systemic flare tracking, full-body pain diagram, pain descriptors, medication/relief logging, and reminders—without period, cycle, or pelvic-specific tracking.',
    summaryBadges: ['Systemic Pain Map', 'Meds & Reminders', 'Provider Notes', 'Body Weight', 'Insights', 'Export'],
  },
];

export function featureVisibilityEquals(
  a: FeatureVisibility,
  b: FeatureVisibility
): boolean {
  return (
    a.tabs.meds === b.tabs.meds &&
    a.tabs.insights === b.tabs.insights &&
    a.tabs.export === b.tabs.export &&
    a.bleeding.enabled === b.bleeding.enabled &&
    a.bleeding.pads === b.bleeding.pads &&
    a.bleeding.tampons === b.bleeding.tampons &&
    a.bleeding.reusableProducts === b.bleeding.reusableProducts &&
    a.bleeding.intermenstrualContext === b.bleeding.intermenstrualContext &&
    a.bleeding.bulkLogCycleDays === b.bleeding.bulkLogCycleDays &&
    a.pain.enabled === b.pain.enabled &&
    a.pain.pelvicBodyMap === b.pain.pelvicBodyMap &&
    a.pain.associatedPelvicSymptoms === b.pain.associatedPelvicSymptoms &&
    a.pain.postBleedSymptoms === b.pain.postBleedSymptoms &&
    a.pain.systemicFlares === b.pain.systemicFlares &&
    a.mood.enabled === b.mood.enabled &&
    a.mood.drspSymptoms === b.mood.drspSymptoms &&
    a.meds.savedRegimen === b.meds.savedRegimen &&
    a.meds.reminders === b.meds.reminders &&
    a.journal.enabled === b.journal.enabled &&
    a.journal.hormonalClues === b.journal.hormonalClues &&
    a.journal.clinicianSafetyNote === b.journal.clinicianSafetyNote &&
    a.journal.weightTracking === b.journal.weightTracking
  );
}

export function inferActivePreset(vis: FeatureVisibility): TrackingPresetId | null {
  for (const preset of TRACKING_PRESETS) {
    if (featureVisibilityEquals(vis, getPresetVisibility(preset.id))) {
      return preset.id;
    }
  }
  return null;
}

export function countEnabledFeatureToggles(vis: FeatureVisibility): {
  enabled: number;
  total: number;
} {
  const flags: boolean[] = [
    vis.tabs.meds,
    vis.tabs.insights,
    vis.tabs.export,
    vis.bleeding.enabled,
    vis.bleeding.pads,
    vis.bleeding.tampons,
    vis.bleeding.reusableProducts,
    vis.bleeding.intermenstrualContext,
    vis.bleeding.bulkLogCycleDays,
    vis.pain.enabled,
    vis.pain.pelvicBodyMap,
    vis.pain.associatedPelvicSymptoms,
    vis.pain.postBleedSymptoms,
    vis.pain.systemicFlares,
    vis.mood.enabled,
    vis.mood.drspSymptoms,
    vis.meds.savedRegimen,
    vis.meds.reminders,
    vis.journal.enabled,
    vis.journal.hormonalClues,
    vis.journal.clinicianSafetyNote,
    vis.journal.weightTracking,
  ];
  return {
    enabled: flags.filter(Boolean).length,
    total: flags.length,
  };
}

/**
 * Guardrail helpers:
 * - At least one daily logging module (Bleeding, Pain, Mood, Meds, Journal) must remain enabled.
 * - Turning on any sub-section enables its parent module.
 * - Turning on a module whose sub-sections are all off enables its default sub-sections.
 */
export function updateBleedingModuleEnabled(
  vis: FeatureVisibility,
  enabled: boolean
): FeatureVisibility {
  if (!enabled) {
    if (!canDisableDailyModule(vis, 'bleeding')) return vis;
    return { ...vis, bleeding: { ...vis.bleeding, enabled: false } };
  }
  const hasAnySub =
    vis.bleeding.pads ||
    vis.bleeding.tampons ||
    vis.bleeding.reusableProducts ||
    vis.bleeding.intermenstrualContext ||
    vis.bleeding.bulkLogCycleDays;
  return {
    ...vis,
    bleeding: hasAnySub
      ? { ...vis.bleeding, enabled: true }
      : { ...DEFAULT_FEATURE_VISIBILITY.bleeding, enabled: true },
  };
}

export function updateBleedingSubSection(
  vis: FeatureVisibility,
  key: Exclude<keyof FeatureVisibility['bleeding'], 'enabled'>,
  value: boolean
): FeatureVisibility {
  const nextBleeding = { ...vis.bleeding, [key]: value };
  const anyOn =
    nextBleeding.pads ||
    nextBleeding.tampons ||
    nextBleeding.reusableProducts ||
    nextBleeding.intermenstrualContext ||
    nextBleeding.bulkLogCycleDays;

  if (!value && !anyOn && canDisableDailyModule(vis, 'bleeding')) {
    return {
      ...vis,
      bleeding: { ...nextBleeding, enabled: false },
    };
  }

  return {
    ...vis,
    bleeding: {
      ...nextBleeding,
      enabled: value ? true : vis.bleeding.enabled,
    },
  };
}

export function updatePainModuleEnabled(
  vis: FeatureVisibility,
  enabled: boolean
): FeatureVisibility {
  if (!enabled) {
    if (!canDisableDailyModule(vis, 'pain')) return vis;
    return { ...vis, pain: { ...vis.pain, enabled: false } };
  }
  const hasAnySub =
    vis.pain.pelvicBodyMap ||
    vis.pain.associatedPelvicSymptoms ||
    vis.pain.postBleedSymptoms ||
    vis.pain.systemicFlares;
  return {
    ...vis,
    pain: hasAnySub
      ? { ...vis.pain, enabled: true }
      : { ...DEFAULT_FEATURE_VISIBILITY.pain, enabled: true },
  };
}

export function updatePainSubSection(
  vis: FeatureVisibility,
  key: Exclude<keyof FeatureVisibility['pain'], 'enabled'>,
  value: boolean
): FeatureVisibility {
  const nextPain = { ...vis.pain, [key]: value };
  const anyOn =
    nextPain.pelvicBodyMap ||
    nextPain.associatedPelvicSymptoms ||
    nextPain.postBleedSymptoms ||
    nextPain.systemicFlares;

  if (!value && !anyOn && canDisableDailyModule(vis, 'pain')) {
    return {
      ...vis,
      pain: { ...nextPain, enabled: false },
    };
  }

  return {
    ...vis,
    pain: {
      ...nextPain,
      enabled: value ? true : vis.pain.enabled,
    },
  };
}

export function updateMoodModuleEnabled(
  vis: FeatureVisibility,
  enabled: boolean
): FeatureVisibility {
  if (!enabled) {
    if (!canDisableDailyModule(vis, 'mood')) return vis;
    return { ...vis, mood: { ...vis.mood, enabled: false } };
  }
  return {
    ...vis,
    mood: {
      enabled: true,
      drspSymptoms: true,
    },
  };
}

export function updateMoodSubSection(
  vis: FeatureVisibility,
  value: boolean
): FeatureVisibility {
  if (!value && !canDisableDailyModule(vis, 'mood')) {
    return {
      ...vis,
      mood: {
        enabled: true,
        drspSymptoms: false,
      },
    };
  }
  return {
    ...vis,
    mood: {
      enabled: value,
      drspSymptoms: value,
    },
  };
}

export function updateMedsModuleEnabled(
  vis: FeatureVisibility,
  enabled: boolean
): FeatureVisibility {
  if (!enabled) {
    if (!canDisableDailyModule(vis, 'meds')) return vis;
    return {
      ...vis,
      tabs: { ...vis.tabs, meds: false },
    };
  }
  const hasAnySub = vis.meds.savedRegimen || vis.meds.reminders;
  return {
    ...vis,
    tabs: { ...vis.tabs, meds: true },
    meds: hasAnySub ? { ...vis.meds } : { ...DEFAULT_FEATURE_VISIBILITY.meds },
  };
}

export function updateMedsSubSection(
  vis: FeatureVisibility,
  key: keyof FeatureVisibility['meds'],
  value: boolean
): FeatureVisibility {
  const nextMeds = { ...vis.meds, [key]: value };
  const anyOn = nextMeds.savedRegimen || nextMeds.reminders;

  if (!value && !anyOn && canDisableDailyModule(vis, 'meds')) {
    return {
      ...vis,
      tabs: { ...vis.tabs, meds: false },
      meds: nextMeds,
    };
  }

  return {
    ...vis,
    tabs: {
      ...vis.tabs,
      meds: value ? true : vis.tabs.meds,
    },
    meds: nextMeds,
  };
}

export function updateJournalModuleEnabled(
  vis: FeatureVisibility,
  enabled: boolean
): FeatureVisibility {
  if (!enabled) {
    if (!canDisableDailyModule(vis, 'journal')) return vis;
    return { ...vis, journal: { ...vis.journal, enabled: false } };
  }
  return {
    ...vis,
    journal: {
      ...vis.journal,
      enabled: true,
    },
  };
}

export function updateJournalSubSection(
  vis: FeatureVisibility,
  key: Exclude<keyof FeatureVisibility['journal'], 'enabled'>,
  value: boolean
): FeatureVisibility {
  const nextJournal = { ...vis.journal, [key]: value };
  return {
    ...vis,
    journal: {
      ...nextJournal,
      enabled: key === 'weightTracking' ? vis.journal.enabled : value ? true : vis.journal.enabled,
    },
  };
}
