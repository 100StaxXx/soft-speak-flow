/** Shared story rules: no browser or provider dependencies. Earned prose is immutable. */
export interface StoryChoiceOption {
  key: string; label: string; detail: string; memoryType: 'choice' | 'discovery' | 'promise' | 'reflection' | 'item' | 'relationship';
  memorySummary: string; consequenceTags: string[]; companionReply: string;
}
export interface StoryMetadata {
  version: 1;
  reading_order?: number;
  milestone_id?: string;
  recap?: string;
  emotional_beat?: string;
  choices?: { question: string; options: StoryChoiceOption[] };
  consequences?: { memory_id: string; summary: string; evidence: string; resolved: boolean }[];
}
const clean = (value: unknown, limit: number) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, limit) : '';
export function storyExcerpt(value: unknown, limit = 220): string {
  const text = clean(value, 10000);
  if (text.length <= limit) return text;
  const candidate = text.slice(0, limit);
  const sentence = candidate.match(/^.*[.!?](?=\s|$)/)?.[0];
  return sentence || `${candidate.slice(0, candidate.lastIndexOf(' ') > 0 ? candidate.lastIndexOf(' ') : limit)}…`;
}
export function readStoryMetadata(value: unknown): StoryMetadata {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { version: 1 };
  const input = value as Record<string, unknown>;
  return { version: 1,
    ...(Number.isFinite(input.reading_order) && Number(input.reading_order) > 0 ? { reading_order: Number(input.reading_order) } : {}),
    ...(typeof input.milestone_id === 'string' ? { milestone_id: input.milestone_id } : {}),
    ...(clean(input.recap, 400) ? { recap: clean(input.recap, 400) } : {}),
    ...(clean(input.emotional_beat, 40) ? { emotional_beat: clean(input.emotional_beat, 40) } : {}),
    ...(validSceneChoices(input.choices) ? { choices: validSceneChoices(input.choices)! } : {}),
    consequences: Array.isArray(input.consequences) ? input.consequences.filter((c): c is NonNullable<StoryMetadata['consequences']>[number] => Boolean(c && typeof c.memory_id === 'string' && typeof c.summary === 'string' && typeof c.evidence === 'string')).slice(0, 3) : [],
  };
}
export function validSceneChoices(value: unknown): StoryMetadata['choices'] | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  if (!clean(input.question, 220) || !Array.isArray(input.options)) return null;
  const options: StoryChoiceOption[] = [];
  const types = new Set(['choice', 'discovery', 'promise', 'reflection', 'item', 'relationship']);
  for (const candidate of input.options.slice(0, 3)) {
    if (!candidate || typeof candidate !== 'object') return null;
    const key = clean(candidate.key, 60);
    if (!/^[a-z][a-z0-9_-]*$/.test(key) || options.some(o => o.key === key)) return null;
    if (![candidate.label, candidate.detail, candidate.memorySummary].every(x => clean(x, 500))) return null;
    options.push({ key, label: clean(candidate.label, 100), detail: clean(candidate.detail, 260),
      memoryType: types.has(candidate.memoryType) ? candidate.memoryType : 'choice',
      memorySummary: clean(candidate.memorySummary, 850),
      consequenceTags: Array.isArray(candidate.consequenceTags) ? candidate.consequenceTags.filter((t: unknown) => typeof t === 'string').slice(0, 8).map((t: string) => t.slice(0, 60)) : [],
      companionReply: 'Your choice is remembered.',
    });
  }
  return options.length >= 2 ? { question: clean(input.question, 220), options } : null;
}
export function verifiedStoryConsequences(value: unknown, prose: string, memories: { id: string; summary: string }[]): NonNullable<StoryMetadata['consequences']> {
  if (!Array.isArray(value)) return [];
  const normalized = clean(prose, 25000).toLowerCase();
  const seen = new Set<string>();
  return value.flatMap(item => {
    const memory = memories.find(m => m.id === item?.memory_id);
    const evidence = clean(item?.evidence, 350);
    if (!memory || seen.has(memory.id) || evidence.length < 20 || !normalized.includes(evidence.toLowerCase())) return [];
    seen.add(memory.id);
    return [{ memory_id: memory.id, summary: memory.summary, evidence, resolved: item.resolved === true }];
  }).slice(0, 3);
}
export interface StoryMilestone { id: string; title: string; milestone_percent: number; completed_at: string | null; sort_order?: number | null; phase_order?: number | null; chapter_number?: number | null; }
export interface EarnedChapter { id: string; chapter_number?: number | null; generated_at?: string; story_metadata?: unknown; is_finale?: boolean | null; }
export function orderEarnedChapters<T extends EarnedChapter>(chapters: T[]): T[] {
  return [...chapters].sort((a, b) => (readStoryMetadata(a.story_metadata).reading_order ?? a.chapter_number ?? 0) - (readStoryMetadata(b.story_metadata).reading_order ?? b.chapter_number ?? 0) || (a.generated_at || '').localeCompare(b.generated_at || '') || a.id.localeCompare(b.id));
}
export function planEarnedChapter(milestones: StoryMilestone[], percent: number, existing: EarnedChapter[], goalComplete: boolean) {
  const ordered = [...milestones].sort((a, b) => (a.sort_order ?? a.phase_order ?? a.milestone_percent) - (b.sort_order ?? b.phase_order ?? b.milestone_percent) || a.id.localeCompare(b.id));
  const milestone = ordered.find(m => m.milestone_percent === percent);
  if (!milestone?.completed_at) throw new Error('Complete this milestone before revealing its chapter.');
  const lastCompleted = [...ordered].filter(m => m.completed_at).sort((a,b) => a.completed_at!.localeCompare(b.completed_at!) || ordered.indexOf(a) - ordered.indexOf(b)).at(-1);
  const allComplete = ordered.length > 0 && ordered.every(m => m.completed_at);
  const readingOrder = Math.max(0, ...existing.map(c => readStoryMetadata(c.story_metadata).reading_order ?? c.chapter_number ?? 0)) + 1;
  return { milestone, readingOrder, blueprintChapter: milestone.chapter_number,
    isFinale: goalComplete && allComplete && lastCompleted?.id === milestone.id && !existing.some(c => c.is_finale),
    earlierChapters: orderEarnedChapters(existing),
  };
}
export const STORY_BEATS = ['discovery', 'quiet companionship', 'humor', 'tension', 'resolution'] as const;
export function storyBeat(index: number, finale = false): string { return finale ? 'resolution' : STORY_BEATS[Math.abs(Math.floor(index)) % STORY_BEATS.length]; }
export function narrativeDirection(index: number, finale = false): string {
  return `Emotional rhythm: ${storyBeat(index, finale)}. A chapter needs one specific scene, not a mandatory lesson and cliffhanger. Allow warmth, wit and ordinary details. Resolve an existing question before adding another. Quiet chapters may end in rest or understanding. Never punish an absence or invent lost progress. The Guide may speak; the companion remains nonverbal.`;
}
export const STORY_METADATA_CONTRACT = `Also return recap (one factual sentence summarizing this chapter), choices ({question, options: 2 or 3 objects with key, label, detail, memoryType, memorySummary, consequenceTags}). Choices must be plausible next actions rooted in THIS scene, not generic wisdom/bond buttons, and must not claim the action already happened. Do not create real-world tasks. Return consequences as an array of {memory_id, evidence, resolved}: only acknowledge supplied memories actually developed in the prose; evidence must quote an exact sentence from your story, and resolved may be true only when that thread reaches a concrete conclusion. Never invent memory IDs or merely repeat a preference to call it resolved.`;

/** Recaps draw only from earlier, explicitly read chapters in this same adventure. */
export function previousReadPostcard<T extends EarnedChapter & {epic_id:string|null;companion_id:string;story_content?:string|null}>(current:T,chapters:T[],readIds:Set<string>): string|undefined {
 const ordered=orderEarnedChapters(chapters.filter(c=>c.epic_id===current.epic_id && c.companion_id===current.companion_id));
 const index=ordered.findIndex(c=>c.id===current.id);
 if(index<1)return undefined;
 const prior=ordered.slice(0,index).filter(c=>readIds.has(c.id)).at(-1);
 return prior ? readStoryMetadata(prior.story_metadata).recap || storyExcerpt(prior.story_content) || undefined : undefined;
}
