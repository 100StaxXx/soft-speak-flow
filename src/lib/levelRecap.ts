export type LevelRecapReference = { companionId: string; idempotencyKey: string; startXp: number };
export type LevelRecapStat = { label: string; value: number };
export type LevelRecap = { xp: number; activeDays?: number; stats: LevelRecapStat[] };
export type RecapEvent = { id: string; created_at?: string; idempotency_key: string | null; event_type: string; xp_earned: number; event_metadata: unknown };
export type RecapResult = { status: 'ready'; recap: LevelRecap } | { status: 'more' | 'unavailable' };
const number = (value: unknown): number | undefined => typeof value === 'number' && Number.isFinite(value) ? value : undefined;
const metadata = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const categories: Record<string, string> = { task_complete: 'Quests', habit_complete: 'Rituals', check_in: 'Check-ins', focus_session: 'Focus sessions', epic_complete: 'Campaigns', evening_reflection: 'Reflections', pep_talk_listen: 'Pep talks' };

/** Walk a contiguous server XP ledger back to entry into the completed level.
 * Missing history yields no invented totals. The entry award belongs to the prior
 * level; the finishing award (including overflow XP) belongs to this recap. */
export function buildLevelRecap(rowsNewestFirst: RecapEvent[], reference: LevelRecapReference): RecapResult {
  const anchor = rowsNewestFirst.findIndex(row => row.idempotency_key === reference.idempotencyKey);
  if (anchor < 0) return { status: 'more' };
  const included: RecapEvent[] = [];
  let expected: number | undefined;
  let complete = false;
  for (const row of rowsNewestFirst.slice(anchor)) {
    const m = metadata(row.event_metadata), before = number(m.xp_before), after = number(m.xp_after);
    if (before === undefined || after === undefined || (expected !== undefined && after !== expected)) return { status: 'unavailable' };
    if (before < reference.startXp && after >= reference.startXp) { complete = true; break; }
    included.push(row);
    expected = before;
    if (before <= reference.startXp) { complete = true; break; }
  }
  if (!complete) return { status: 'more' };
  const counts = new Map<string, number>();
  const actions = new Map<string, { label: string; active: boolean }>();
  let xp = 0;
  const activeDates = new Set<string>();
  let completeDates = true;
  // Chronological ordering lets an undo cancel a completed quest.
  for (const row of [...included].reverse()) {
    const m = metadata(row.event_metadata);
    xp += (number(m.xp_after) ?? 0) - (number(m.xp_before) ?? 0);
    if (row.xp_earned > 0) {
      const recordedDate = typeof m.local_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.local_date) ? m.local_date : undefined;
      const date = row.created_at ? new Date(row.created_at) : undefined;
      if (recordedDate) activeDates.add(recordedDate);
      else if (date && Number.isFinite(date.getTime())) activeDates.add(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`);
      else completeDates = false;
    }
    const label = categories[row.event_type];
    if (row.event_type === 'task_undo' && typeof m.task_id === 'string') {
      actions.set(`quest:${m.task_id}`, { label: 'Quests', active: false }); continue;
    }
    if (!label || row.xp_earned <= 0) continue;
    const identity = row.event_type === 'task_complete' && m.task_id ? `quest:${m.task_id}`
      : row.event_type === 'habit_complete' && m.habit_id ? `ritual:${m.habit_id}:${m.local_date ?? row.id}`
      : row.event_type === 'focus_session' && m.focus_session_id ? `focus:${m.focus_session_id}`
      : row.event_type === 'epic_complete' && m.epic_id ? `campaign:${m.epic_id}` : row.id;
    actions.set(identity, { label, active: true });
  }
  actions.forEach(action => { if (action.active) counts.set(action.label, (counts.get(action.label) ?? 0) + 1); });
  // Four contributions plus XP: a scorecard, never an activity feed.
  const stats = [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label)).slice(0, 4);
  return { status: 'ready', recap: { xp: Math.max(0, xp), ...(completeDates && activeDates.size ? {activeDays: activeDates.size} : {}), stats } };
}
