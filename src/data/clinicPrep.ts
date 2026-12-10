import { ClinicPrepChecklistItem } from '../types/health';

export const DEFAULT_CLINIC_PREP_CHECKLIST: ClinicPrepChecklistItem[] = [
  {
    id: 'share-password',
    text: 'Share the temporary PDF password verbally or separately from the exported file.',
    checked: false,
  },
  {
    id: 'confirm-scope',
    text: "Confirm the report's date range and whether confidential provider notes were included.",
    checked: false,
  },
  {
    id: 'top-patterns',
    text: 'Pick your top 2–3 patterns, flagged thresholds, or questions to raise first.',
    checked: false,
  },
  {
    id: 'treatment-questions',
    text: 'Note questions about treatments, labs/imaging, or regimen adjustments.',
    checked: false,
  },
  {
    id: 'med-reconciliation',
    text: 'Optionally bring physical medication bottles/labels or an updated medication list if doing a medication reconciliation or seeing a new clinician (app tracking already covers routine symptom and relief history).',
    checked: false,
  },
];

export function createDefaultClinicPrepChecklist(): ClinicPrepChecklistItem[] {
  return DEFAULT_CLINIC_PREP_CHECKLIST.map((item) => ({ ...item, checked: false }));
}

export function resolveClinicPrepChecklist(
  items?: ClinicPrepChecklistItem[]
): ClinicPrepChecklistItem[] {
  if (Array.isArray(items)) {
    return items;
  }
  return createDefaultClinicPrepChecklist();
}

export function createClinicPrepChecklistItem(text: string): ClinicPrepChecklistItem {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `prep-${crypto.randomUUID()}`
      : `prep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    text: text.trim(),
    checked: false,
  };
}
