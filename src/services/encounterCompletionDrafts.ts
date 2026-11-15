import type { EncounterCompletionInput } from './encounterCompletion';
const key = (userId: string) => `cosmiq:encounter-results:${userId}`;
/** Account-scoped, result-only recovery. No habit names or descriptions are stored. */
export function readCompletionDrafts(userId: string): EncounterCompletionInput[] {
  try {
    const values: unknown = JSON.parse(localStorage.getItem(key(userId)) || '[]');
    return Array.isArray(values) ? values.filter((v): v is EncounterCompletionInput =>
      v && typeof v.encounterId === 'string' && Number.isInteger(v.accuracy) && v.accuracy >= 0 && v.accuracy <= 100
      && Number.isInteger(v.phasesCompleted) && v.phasesCompleted >= 0 && typeof v.usedTiltControls === 'boolean'
      && (v.resisted === undefined || typeof v.resisted === 'boolean')) : [];
  } catch { return []; }
}
export function saveCompletionDraft(userId: string, input: EncounterCompletionInput): boolean {
  try {
    const drafts = readCompletionDrafts(userId).filter(d => d.encounterId !== input.encounterId);
    localStorage.setItem(key(userId), JSON.stringify([...drafts, input]));
    return true;
  } catch { return false; }
}
export function removeCompletionDraft(userId: string, encounterId: string) {
  try {
    const remaining = readCompletionDrafts(userId).filter(d => d.encounterId !== encounterId);
    if (remaining.length) localStorage.setItem(key(userId), JSON.stringify(remaining));
    else localStorage.removeItem(key(userId));
  } catch { /* A persisted server receipt still prevents duplicate rewards. */ }
}
