import { describe, expect, it } from 'vitest';
import { DEFAULT_EPISODE_PREFERENCES, localDateKey, seasonForDate, shiftDateKey, suggestQuests, validateEpisodePreferences, validateEpisodeScript } from './seasonalEpisodes';
const script={title:'A quiet light',arc_title:'The lantern trail',arc_summary:'One continuing journey',continuity:'A light waits',pages:[{text:'The path grew quiet.',scene:'A soft forest',evidence_ids:[]},{text:'Tomorrow was still open.',scene:'A lantern',evidence_ids:[]}],choices:[{id:'rest',label:'Stay by the light',consequence:'The next scene stays close to home.'}],evolution_signals:[]};
describe('seasonal Episodes',()=>{
 it('keeps winter identity across the calendar year',()=>{expect(seasonForDate('2026-12-31').key).toBe(seasonForDate('2027-02-28').key);expect(seasonForDate('2027-01-01')).toMatchObject({season:'winter',startsOn:'2026-12-01',endsOn:'2027-03-01'});});
 it('changes only at meteorological boundaries and supports southern seasons',()=>{expect(seasonForDate('2026-03-01').season).toBe('spring');expect(seasonForDate('2026-06-01','south').season).toBe('winter');expect(seasonForDate('2026-09-01','south').season).toBe('spring');expect(seasonForDate('2026-12-01','south').season).toBe('summer');});
 it('uses the chosen timezone and advances calendar dates through DST',()=>{expect(localDateKey(new Date('2026-11-01T06:00:00Z'),'America/Los_Angeles')).toBe('2026-10-31');expect(shiftDateKey('2026-11-01',1)).toBe('2026-11-02');expect(shiftDateKey('2026-12-31',1)).toBe('2027-01-01');});
 it('requires consent and valid distinct clocks',()=>{expect(()=>validateEpisodePreferences({...DEFAULT_EPISODE_PREFERENCES,enabled:true})).toThrow();expect(()=>validateEpisodePreferences({...DEFAULT_EPISODE_PREFERENCES,close_time:'25:00'})).toThrow();expect(()=>validateEpisodePreferences({...DEFAULT_EPISODE_PREFERENCES,start_time:'21:00'})).toThrow();expect(()=>validateEpisodePreferences({...DEFAULT_EPISODE_PREFERENCES,close_time:'01:00'})).not.toThrow();});
 it('rejects invented evidence and strips model-supplied media paths',()=>{expect(()=>validateEpisodeScript({...script,pages:[{...script.pages[0],evidence_ids:['fake']},script.pages[1]]},[])).toThrow('Unverified');expect(validateEpisodeScript({...script,pages:script.pages.map(p=>({...p,image_path:'evil',image_url:'https://example.com'}))},[]).pages[0]).not.toHaveProperty('image_url');});
 it('does not pressure rest days or duplicate an already scheduled campaign quest',()=>{
 const input={date:'2026-10-26',tasks:[{id:'task',task_text:'Take a walk',completed:false,epic_id:'campaign'}],campaigns:[{id:'campaign',title:'Get moving'}],dismissed:[],rest:false};
 expect(suggestQuests(input)).toHaveLength(1);expect(suggestQuests({...input,rest:true})).toEqual([]);expect(suggestQuests({...input,dismissed:['2026-10-26:task:task']})).toEqual([]);
 });
 it('bounds choices, growth paths and story pages',()=>{expect(()=>validateEpisodeScript({...script,pages:[]},[])).toThrow();expect(()=>validateEpisodeScript({...script,choices:[script.choices[0],script.choices[0]]},[])).toThrow('Duplicate');});
});

describe('rolling story outline',()=>{
 const state={location:'At the restored wheel',established_objects:[{name:'Blue pebble',detail:'Pulses near water'}],open_threads:[{id:'door',question:'What does the wheel power?',next_hint:'The channel reaches a door'}],resolved_threads:['The wheel is moving again'],planned_beats:[{id:'channel',setup:'Trace the water channel',possible_payoff:'Find the old bell mechanism'},{id:'bell',setup:'Learn what the bell signals',possible_payoff:'Open the sky garden'}]};
 it('retains established canon separately from future possibilities',()=>{expect(validateEpisodeScript({...script,story_state:state},[]).story_state).toEqual(state);expect(validateEpisodeScript(script,[]).story_state).toBeUndefined();});
 it('rejects unbounded outlines and duplicate thread IDs',()=>{
  for(const changes of [{planned_beats:[]},{planned_beats:[...state.planned_beats,...state.planned_beats]},{open_threads:[state.open_threads[0],state.open_threads[0]]},{planned_beats:[state.planned_beats[0],state.planned_beats[0]]}])expect(()=>validateEpisodeScript({...script,story_state:{...state,...changes}},[])).toThrow();
 });
});
