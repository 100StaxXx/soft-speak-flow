import { describe, expect, it } from 'vitest';
import { buildLevelRecap, type RecapEvent } from './levelRecap';
const ref = { companionId: 'c', idempotencyKey: 'finish', startXp: 100 };
const event = (id: string, before: number, after: number, type = 'task_complete', metadata = {}): RecapEvent => ({ id, idempotency_key: id, event_type: type, xp_earned: after-before, event_metadata: { xp_before: before, xp_after: after, ...metadata } });
describe('level recap', () => {
 it('counts only the completed level, excluding its entry award and later activity', () => {
  expect(buildLevelRecap([event('later',250,280), event('finish',140,250), event('q',110,140), event('entry',90,110)], ref)).toEqual({status:'ready',recap:{xp:140,stats:[{label:'Quests',value:2}]}});
 });
 it('includes the entire finishing award even when it crosses multiple levels', () => {
  expect(buildLevelRecap([event('finish',100,900,'epic_complete')],ref)).toEqual({status:'ready',recap:{xp:800,stats:[{label:'Campaigns',value:1}]}});
 });
 it('subtracts undone XP and excludes undone quests', () => {
  expect(buildLevelRecap([event('finish',100,130,'check_in'),event('undo',120,100,'task_undo',{task_id:'q'}),event('q',100,120,'task_complete',{task_id:'q'})],ref)).toEqual({status:'ready',recap:{xp:30,stats:[{label:'Check-ins',value:1}]}});
 });
 it('counts a completed quest only once if completed again after undo', () => {
  const rows=[event('finish',120,140,'check_in'),event('again',100,120,'task_complete',{task_id:'q'}),event('undo',120,100,'task_undo',{task_id:'q'}),event('q',100,120,'task_complete',{task_id:'q'})];
  expect(buildLevelRecap(rows,ref)).toMatchObject({status:'ready',recap:{xp:40,stats:expect.arrayContaining([{label:'Quests',value:1}])}});
 });
 it('keeps at most four contribution totals, with no individual titles', () => {
  const rows=['task_complete','check_in','focus_session','habit_complete','pep_talk_listen'].map((type,i)=>event(i===4?'finish':String(i),100+i*10,110+i*10,type,{title:'Private task title'})).reverse();
  const result=buildLevelRecap(rows,ref);
  expect(result).toMatchObject({status:'ready',recap:{xp:50}});
  if(result.status==='ready') expect(result.recap.stats).toHaveLength(4);
  expect(JSON.stringify(result)).not.toContain('Private task title');
 });
 it('does not count zero XP events as XP contributions', () => {
  expect(buildLevelRecap([event('finish',110,130),event('capped',110,110,'focus_session'),event('q',100,110)],ref)).toEqual({status:'ready',recap:{xp:30,stats:[{label:'Quests',value:2}]}});
 });
 it('requests more history when a boundary or anchor is not found', () => {
  expect(buildLevelRecap([event('finish',140,160)],ref).status).toBe('more');
  expect(buildLevelRecap([],ref).status).toBe('more');
 });
 it('refuses to invent a recap across missing or legacy history', () => {
  expect(buildLevelRecap([event('finish',140,160),event('gap',100,120)],ref).status).toBe('unavailable');
  expect(buildLevelRecap([{...event('finish',100,160),event_metadata:{}}],ref).status).toBe('unavailable');
 });
});

it('counts distinct days with positive progress and leaves unknown dates out of the recap', () => {
 const rows=[{...event('finish',120,140),created_at:'2026-11-02T12:00:00Z'}, {...event('q',110,120),created_at:'2026-11-02T12:00:00Z'}, {...event('first',100,110),created_at:'2026-11-01T12:00:00Z'}];
 expect(buildLevelRecap(rows,ref)).toMatchObject({status:'ready',recap:{activeDays:2}});
 const incomplete=buildLevelRecap(rows.map((row,i)=>i===1?{...row,created_at:undefined}:row),ref);
 if(incomplete.status==='ready') expect(incomplete.recap.activeDays).toBeUndefined();
});
