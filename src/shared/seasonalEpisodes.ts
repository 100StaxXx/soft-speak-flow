import { isEpisodeStoryStyle, type EpisodeStoryStyle, type StoryRelationship } from './episodeStoryStyle.ts';
import { validateStoryOccasions, type StoryOccasion } from './episodeSpecialEvents.ts';
/** Shared browser/worker contract. Episode clocks never redefine quest/streak days. */
export type Hemisphere = 'north' | 'south';
export type Season = 'winter' | 'spring' | 'summer' | 'fall';
export interface EpisodePreferences {
  notification_previews?: boolean;
  relationship_preference?: StoryRelationship;
  story_style?: EpisodeStoryStyle | null;
  shared_milestones?: boolean;
  special_occasions?: StoryOccasion[];
  character_setup_complete?: boolean;
  enabled: boolean; ai_consent: boolean; close_time: string; start_time: string | null;
  timezone: string; hemisphere: Hemisphere; tone: 'gentle' | 'adventurous' | 'playful'; notifications: boolean; suggestions: boolean;
  rest_until: string | null; character_mode: 'companion' | 'avatar' | 'photo';
  next_close_at?: string; next_start_at?: string; tutorial_seen?: boolean;
}
export const DEFAULT_EPISODE_PREFERENCES: EpisodePreferences = {
  relationship_preference: 'friendship', character_setup_complete: false, enabled: false, ai_consent: false, close_time: '21:00', start_time: null,
  timezone: 'UTC', hemisphere: 'north', tone: 'adventurous', notifications: true, suggestions: true, shared_milestones: true,
  rest_until: null, character_mode: 'companion',
};
export interface EpisodeFact { task_item_key?: string; occurrences?: number; id: string; kind: 'quest' | 'milestone' | 'commitment' | 'evolution' | 'hatch' | 'campaign_complete' | 'shared_milestone' | 'occasion'; occurred_at?: string; from_stage?: number | null; to_stage?: number; occasion_id?: string; shared_milestone_id?: string; title: string; completed_at: string; campaign_id?: string | null }
export interface EpisodeChoice { id: string; label: string; consequence: string }
export interface EpisodePage { text: string; scene: string; evidence_ids: string[]; image_path?: string; image_url?: string; identity_verified?: boolean }
export interface GrowthPath { id: string; label: string; description: string; visual_motif: string }
export interface EpisodeStoryState {
  location: string;
  established_objects: {name:string;detail:string}[];
  open_threads: {id:string;question:string;next_hint:string}[];
  resolved_threads: string[];
  planned_beats: {id:string;setup:string;possible_payoff:string}[];
}
export interface EpisodeScript { story_state?: EpisodeStoryState; title: string; pages: EpisodePage[]; continuity: string; choices: EpisodeChoice[]; arc_title: string; arc_summary: string; evolution_signals: string[]; growth_paths?: GrowthPath[] }
export interface Episode {
  arc_cast?: unknown;
  companion_name?: string | null;
  reader_requested_at?: string | null;
  repair_of?: string | null; superseded_by?: string | null;
  id: string; arc_id: string; kind: 'prologue' | 'daily'; status: 'queued' | 'writing' | 'illustrating' | 'ready' | 'error';
  title: string; cycle_key: string; window_start: string; window_end: string; facts: EpisodeFact[];
  script: EpisodeScript | null; pages: EpisodePage[]; finished_at?: string | null; position: number;
  choice_id?: string | null; correction?: string | null; error_code?: string | null; character_id?: string | null;
}
export interface SeasonalArc { journey_title?: string | null;
  title_origin?: 'custom' | 'generated'; story_setting?: string; story_intention?: string; setup_completed?: boolean; id: string; season_key: string; season: Season; title: string; summary: string; starts_on: string; ends_on: string; cover_image_path?: string | null; cover_status?: 'idle' | 'generating' | 'ready' | 'error' }
export const SEASONAL_ARC_NAMES: Record<Season, string> = {
  fall: 'The Emberlight Trail', winter: 'The Northern Lantern', spring: 'The First Bloom', summer: 'The Sunlit Horizon',
};
export const ARC_SETTINGS = [
  { id: 'starlit_trail', label: 'Starlit trails', description: 'Enchanted forests, old gateways, and paths beneath the stars.' },
  { id: 'floating_isles', label: 'Floating islands', description: 'Sky islands, cloud bridges, and distant celestial horizons.' },
  { id: 'lantern_harbor', label: 'Lantern harbor', description: 'A welcoming coastal town, glowing lanterns, and quiet discoveries.' },
] as const;
export function seasonalArcTitle(arc: Pick<SeasonalArc, 'season' | 'title' | 'journey_title'>): string {
  return arc.journey_title?.trim() || (/^(winter|spring|summer|fall) arc$/i.test((arc.title || '').trim()) || !(arc.title || '').trim()
    ? SEASONAL_ARC_NAMES[arc.season] : arc.title);
}
export interface StoryCharacter { character_class?: import('./characterClass').CharacterClassId | null; id: string; mode: 'avatar' | 'photo'; description: string; image_path: string; image_url?: string; approved_at: string | null }
export interface StoryState { preferences: EpisodePreferences; arcs: SeasonalArc[]; episodes: Episode[]; characters: StoryCharacter[] }
export function localDateKey(now: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year','month','day'].map(key => parts.find(p => p.type === key)!.value).join('-');
}
export function shiftDateKey(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0,10);
}
export function seasonForDate(date: string, hemisphere: Hemisphere = 'north') {
  const [year, month] = date.split('-').map(Number);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || month < 1 || month > 12) throw new Error('Invalid season date');
  const quarter = Math.floor((month % 12) / 3), startYear = month < 3 ? year - 1 : year;
  const startMonth = quarter === 0 ? 12 : quarter * 3;
  const season: Season = (hemisphere === 'north' ? ['winter','spring','summer','fall'] : ['summer','fall','winter','spring'])[quarter] as Season;
  const startsOn = `${startYear}-${String(startMonth).padStart(2,'0')}-01`;
  const endsOn = new Date(Date.UTC(startYear,startMonth + 2,1)).toISOString().slice(0,10);
  return { season, key: `${hemisphere}-${startsOn}`, startsOn, endsOn,
    label: `${season[0].toUpperCase()}${season.slice(1)} Arc ${startYear}${quarter === 0 ? `–${String(startYear+1).slice(-2)}` : ''}` };
}
export function validateEpisodePreferences(p: EpisodePreferences): void {
  if(p.relationship_preference != null && !['friendship','romance'].includes(p.relationship_preference)) throw new Error('Choose a valid relationship direction.');
  validateStoryOccasions(p.special_occasions ?? []);
  if (p.story_style != null && !isEpisodeStoryStyle(p.story_style)) throw new Error('Choose a valid story style.');
  const time = /^([01]\d|2[0-3]):[0-5]\d(:00)?$/;
  if (!time.test(p.close_time) || (p.start_time !== null && !time.test(p.start_time))) throw new Error('Choose a valid time.');
  if (p.start_time?.slice(0,5) === p.close_time.slice(0,5)) throw new Error('Choose “Immediately” to begin at your Episode time.');
  new Intl.DateTimeFormat('en', {timeZone:p.timezone}).format();
  if (!['north','south'].includes(p.hemisphere)) throw new Error('Choose your hemisphere.');
  if (p.enabled && !p.ai_consent) throw new Error('Allow story creation before enabling Episodes.');
}
const bounded = (v: unknown, max: number) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error('Invalid story text');
  return v.trim();
};
/** Only factual IDs from the frozen snapshot may enter the book. Provider URLs are discarded. */
export function validateEpisodeScript(value: unknown, facts: EpisodeFact[]): EpisodeScript {
  const v = value as EpisodeScript, ids = new Set(facts.map(f => f.id));
  if (!v || !Array.isArray(v.pages) || v.pages.length < 2 || v.pages.length > 6) throw new Error('Invalid page count');
  const pages = v.pages.map(p => {
    if (!Array.isArray(p.evidence_ids) || p.evidence_ids.some(id => !ids.has(id))) throw new Error('Unverified story evidence');
    return {text:bounded(p.text,1600),scene:bounded(p.scene,2200),evidence_ids:[...new Set(p.evidence_ids)]};
  });
  if (!Array.isArray(v.choices) || v.choices.length > 3) throw new Error('Invalid choices');
  const choices = v.choices.map(c => ({id:bounded(c.id,40),label:bounded(c.label,100),consequence:bounded(c.consequence,400)}));
  if (new Set(choices.map(c=>c.id)).size !== choices.length) throw new Error('Duplicate choices');
  const growth_paths = Array.isArray(v.growth_paths) ? v.growth_paths.slice(0,3).map(g=>({id:bounded(g.id,40),label:bounded(g.label,100),description:bounded(g.description,500),visual_motif:bounded(g.visual_motif,500)})) : [];
  if(new Set(growth_paths.map(g=>g.id)).size!==growth_paths.length) throw new Error('Duplicate growth paths');
  let story_state: EpisodeStoryState | undefined;
  if(v.story_state !== undefined) {
    const state=v.story_state;
    if(!state || !Array.isArray(state.established_objects) || state.established_objects.length>8
      || !Array.isArray(state.open_threads) || state.open_threads.length>2
      || !Array.isArray(state.resolved_threads) || state.resolved_threads.length>5
      || !Array.isArray(state.planned_beats) || state.planned_beats.length<2 || state.planned_beats.length>3)throw new Error('Invalid story state');
    story_state={location:bounded(state.location,300),
      established_objects:state.established_objects.map(o=>({name:bounded(o.name,100),detail:bounded(o.detail,300)})),
      open_threads:state.open_threads.map(t=>({id:bounded(t.id,40),question:bounded(t.question,300),next_hint:bounded(t.next_hint,300)})),
      resolved_threads:state.resolved_threads.map(t=>bounded(t,300)),
      planned_beats:state.planned_beats.map(b=>({id:bounded(b.id,40),setup:bounded(b.setup,300),possible_payoff:bounded(b.possible_payoff,300)}))};
    if(new Set(story_state.open_threads.map(t=>t.id)).size!==story_state.open_threads.length
      || new Set(story_state.planned_beats.map(b=>b.id)).size!==story_state.planned_beats.length)throw new Error('Duplicate story threads');
  }
  return {...(story_state?{story_state}:{}),growth_paths,title:bounded(v.title,140),pages,choices,continuity:bounded(v.continuity,2000),arc_title:bounded(v.arc_title,140),
    arc_summary:bounded(v.arc_summary,1000),evolution_signals:Array.isArray(v.evolution_signals) ? v.evolution_signals.slice(0,5).map(s=>bounded(s,80)) : []};
}
export interface SuggestedQuest { id: string; title: string; reason: string; duration: number; taskId?: string; campaignId?: string }
export function suggestQuests(input: { date: string; tasks: {id:string;task_text:string;completed:boolean;estimated_duration?:number|null;scheduled_time?:string|null;epic_id?:string|null}[]; campaigns:{id:string;title:string}[]; dismissed:string[]; rest:boolean }): SuggestedQuest[] {
  if (input.rest) return [];
  const items: SuggestedQuest[] = input.tasks.filter(t=>!t.completed&&!t.scheduled_time).slice(0,2).map(t=>({id:`${input.date}:task:${t.id}`,title:t.task_text,reason:'Already in your plan. Pick a moment that fits.',duration:t.estimated_duration || 15,taskId:t.id}));
  for (const c of input.campaigns) if (!input.tasks.some(t=>t.epic_id===c.id)) items.push({id:`${input.date}:campaign:${c.id}`,title:`A small step toward ${c.title}`,reason:'Ask your Guide for one concrete next step before adding it.',duration:15,campaignId:c.id});
  if (input.tasks.filter(t=>t.completed).length >= 2) items.push({id:`${input.date}:rest`,title:'Take a quiet ten-minute break',reason:'Recovery belongs in the story, too.',duration:10});
  return items.filter(i=>!input.dismissed.includes(i.id)).slice(0,3);
}
