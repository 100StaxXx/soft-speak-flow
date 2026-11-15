import type { EpisodeFact } from './seasonalEpisodes';

export interface StoryOccasion {
  id: string;
  label: string;
  date: string;
  annual: boolean;
  kind: 'holiday' | 'birthday' | 'personal';
}
export function validateStoryOccasions(value: StoryOccasion[]): void {
  if (!Array.isArray(value) || value.length > 12) throw new Error('Choose up to 12 special occasions.');
  const ids = new Set<string>();
  for (const item of value) {
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(item.date) && !Number.isNaN(Date.parse(item.date)) && new Date(item.date).toISOString().slice(0, 10) === item.date;
    if (!/^[a-zA-Z0-9-]{1,40}$/.test(item.id) || ids.has(item.id) || !item.label.trim() || item.label.length > 80 || !validDate || !['holiday','birthday','personal'].includes(item.kind) || typeof item.annual !== 'boolean') {
      throw new Error('Give each occasion a name and a valid date.');
    }
    ids.add(item.id);
  }
}
const priorities: Record<string, number> = { evolution: 0, hatch: 0, campaign_complete: 1, shared_milestone: 2, milestone: 3, occasion: 4 };
/** Stored fact IDs stay intact for receipts and old books. Only new snapshots with proven lineage fold. */
export function episodeFactItems(facts: EpisodeFact[]): EpisodeFact[] {
  const items: EpisodeFact[] = [], indices = new Map<string,number>();
  for (const fact of facts) {
    const key = fact.kind === 'quest' ? fact.task_item_key : undefined;
    const index = key ? indices.get(key) : undefined;
    if (index !== undefined) {
      const prior = items[index];
      items[index] = {...(fact.completed_at > prior.completed_at ? fact : prior), occurrences:(prior.occurrences ?? 1)+1};
    } else {
      if (key) indices.set(key,items.length);
      items.push(fact);
    }
  }
  return items;
}
/** Special moments cannot disappear behind a long day's first sixty routine tasks. */
export function prioritizedEpisodeFacts(facts: EpisodeFact[]): EpisodeFact[] {
  return episodeFactItems(facts).sort((a,b) => (priorities[a.kind] ?? 10) - (priorities[b.kind] ?? 10) || (['evolution','hatch'].includes(a.kind) ? b.completed_at.localeCompare(a.completed_at) : a.completed_at.localeCompare(b.completed_at)) || a.id.localeCompare(b.id)).slice(0,60);
}
export function episodeSpecialMoments(facts: EpisodeFact[]) {
  const sorted = prioritizedEpisodeFacts(facts).filter(f => f.kind in priorities);
  const seenCampaigns = new Set<string>();
  let sawEvolution = false;
  return sorted.filter(f => {
    if (['evolution','hatch'].includes(f.kind)) {
      if (sawEvolution) return false;
      sawEvolution = true;
    }
    if (!f.campaign_id) return true;
    if (seenCampaigns.has(f.campaign_id)) return false;
    seenCampaigns.add(f.campaign_id); return true;
  }).slice(0,3);
}
export function specialEpisodeBadge(facts: EpisodeFact[]): string | null {
  const main = episodeSpecialMoments(facts)[0];
  if (!main) return null;
  return ({ evolution: 'A new form', hatch: 'A new beginning', campaign_complete: 'Campaign complete', shared_milestone: 'A shared milestone', milestone: 'A milestone moment', occasion: 'A special occasion' } as Record<string,string>)[main.kind] ?? null;
}
export const SPECIAL_EPISODE_INSTRUCTIONS = `Special moments are verified source events, not new powers or a list of app updates. specialMoments[0] is the chapter's main event: acknowledge it meaningfully on the pages and cite its evidence ID. Weave at most two supporting special moments into the same small plot. Do not force every daily fact into the story. A revealed evolution or hatch should change a concrete story action using ONLY the approved CURRENT anatomy; never depict an unrevealed form, reenact an unverified transformation, invent abilities, or add a second companion. All illustrations use the frozen current reference; a remembered earlier form may be mentioned in prose only. Evolution completed_at is when the user revealed it; occurred_at may be earlier. carried_forward events must not be claimed as having happened today. Campaign completion means the recorded campaign was completed, not proof of weight loss, muscle gain, a finished book, culinary expertise or any other unrecorded result. A shared_milestone verifies cooperation only: no names, quotes, identities, likenesses, private notes, measurements, or details of friends' individual contributions are supplied or permitted. Celebrate teamwork through the existing party without inventing a human companion or extra animal sidekick. An occasion is a user-chosen calendar date, not an accomplishment or evidence that a party, gifts, religious practice or family visit occurred. Respect the chosen tone; no assumed religion, nationality, age or family relationships. upcomingOccasions are optional atmosphere for the next few chapters, never today's evidence and never a completed event; no evidence ID may be invented for them. Never predict real achievements or unearned evolution in planned_beats. Preserve the existing world, chosen branch and unresolved threads. Special chapters replace the normal nightly chapter, not an extra notification or a reset.`;
