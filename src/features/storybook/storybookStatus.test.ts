import { describe, expect, it } from 'vitest';
import { DEFAULT_EPISODE_PREFERENCES, type Episode } from '@/shared/seasonalEpisodes';
import { canContinueStory, currentStoryEpisode, earlierUnfinishedChapters, episodeTimeLabel, storybookStatus } from './storybookStatus';
const preferences={...DEFAULT_EPISODE_PREFERENCES,enabled:true,ai_consent:true,character_setup_complete:true};
const episode=(status:Episode['status'],extras:Partial<Episode>={})=>({id:'episode',status,kind:'daily',...extras}) as Episode;
describe('shared Journey and Storybook status',()=>{
 it('does not classify a new account as an error',()=>expect(storybookStatus(preferences,[])).toMatchObject({title:'Your next chapter',action:'continue'}));
 it('ignores replaced failed chapters',()=>expect(storybookStatus(preferences,[episode('error',{superseded_by:'replacement'}),episode('ready')]).title).toBe('Your next chapter'));
 it('requires consent before offering retries',()=>expect(storybookStatus({...preferences,ai_consent:false},[episode('error')]).action).toBe('settings'));
 it('explains incomplete character setup',()=>expect(storybookStatus({...preferences,character_setup_complete:false},[]).title).toBe('One more step before your story'));
 it('does not call an access hold active generation',()=>expect(storybookStatus(preferences,[episode('queued',{error_code:'access_required'})])).toMatchObject({title:'Your story is on hold',action:'settings'}));
 it('keeps a real error visible even before the first daily boundary',()=>expect(storybookStatus(preferences,[episode('error',{kind:'prologue'})])).toMatchObject({title:'We couldn’t finish your opening chapter',action:'retry'}));
 it.each([['21:00','9 PM'],['19:30:00','7:30 PM'],['00:00','12 AM'],['12:00','12 PM']])('formats %s as %s',(time,expected)=>expect(episodeTimeLabel(time)).toBe(expected));
});

describe('old chapter failures versus tonight’s schedule',()=>{
 const old=episode('error',{id:'old',window_end:'2026-10-30T04:15:00Z',error_code:'validation_story_identity_mismatch'});
 const latest=episode('ready',{id:'latest',window_end:'2026-11-02T05:15:00Z'});
 it('shows the normal schedule when an earlier chapter failed but newer chapters are ready',()=>{
  expect(storybookStatus({...preferences,close_time:'21:15:00'},[old,latest])).toMatchObject({title:'Your next chapter',action:'continue'});
  expect(storybookStatus({...preferences,close_time:'21:15:00'},[latest,old]).description).toContain('when you want to read');
  expect(earlierUnfinishedChapters([latest,old])).toEqual([old]);
 });
 it('shows a real failure of the latest chapter regardless of the next nightly schedule',()=>{
  expect(storybookStatus(preferences,[{...latest,status:'error'},old])).toMatchObject({action:'retry',episodeId:'latest'});
 });
 it('keeps an active latest chapter ahead of older failures',()=>{
  expect(storybookStatus(preferences,[old,{...latest,status:'writing'}])).toMatchObject({title:'Writing your episode',action:null});
 });
 it('keeps a legacy automatic failure in history without blocking a new reader request',()=>{
  const automatic={...old,reader_requested_at:null,window_end:'2026-11-03T18:45:00Z'};
  expect(storybookStatus(preferences,[latest,automatic]).action).toBe('continue');
  expect(earlierUnfinishedChapters([latest,automatic])).toEqual([automatic]);
 });
 it('keeps book repairs separate from the upcoming chapter',()=>{
  const repair=episode('error',{id:'repair',repair_of:'latest',window_end:latest.window_end});
  expect(currentStoryEpisode([repair,latest])).toEqual(latest);
  expect(storybookStatus(preferences,[repair,latest]).action).toBe('continue');
  expect(earlierUnfinishedChapters([repair,latest])).toEqual([repair]);
 });
});

describe('truthful preparation, scheduling and next actions',()=>{
 const now=new Date('2026-11-06T04:00:00Z');
 const p={...preferences,timezone:'America/Los_Angeles',next_close_at:'2026-11-06T05:00:00Z'};
 it('only offers creation by request even after a scheduled boundary',()=>{
  expect(storybookStatus(p,[],now)).toMatchObject({state:'waiting',action:'continue'});
  expect(storybookStatus(p,[episode('ready',{pages:[{text:'opening'}] as Episode['pages']})],now)).toMatchObject({state:'ready',action:null});
 });
 it.each(['invalid','2026-11-05T05:00:00Z'])('does not show stale or invalid schedule %s as upcoming',next_close_at=>{
  expect(storybookStatus({...p,next_close_at},[],now).state).toBe('waiting');
 });
 it.each(['generation_budget_hold','provider_quota_unavailable','paid_correction_paused','identity_companion_reference_not_ready'])('keeps %s out of active preparation and manual generation',error_code=>{
  const chapters=[episode('illustrating',{error_code})];
  expect(storybookStatus(p,chapters,now)).toMatchObject({state:'hold',action:null});
  expect(canContinueStory(p,chapters,now)).toBe(false);
 });
 it('does not interpret an old error code on a published chapter as a hold',()=>{
  expect(storybookStatus(p,[episode('ready',{error_code:'generation_budget_hold',window_end:'2026-11-06T03:00:00Z'})],now).state).toBe('ready');
 });
 it('shows transient retries as delayed rather than actively writing',()=>{
  expect(storybookStatus(p,[episode('writing',{error_code:'provider_rate_limited'})],now)).toMatchObject({state:'queued',title:'Your chapter is delayed',action:null});
 });
 it('does not offer Continue story for today’s published daily chapter',()=>{
  const chapters=[episode('ready',{window_end:'2026-11-06T03:00:00Z'})];
  expect(storybookStatus(p,chapters,now)).toMatchObject({state:'ready',description:expect.stringContaining("after midnight in America/Los Angeles")});
  expect(canContinueStory(p,chapters,now)).toBe(false);
  expect(canContinueStory(p,chapters,new Date('2026-11-06T08:01:00Z'))).toBe(true);
 });
 it('keeps illustration progress distinct from writing',()=>{
  expect(storybookStatus(p,[episode('illustrating')],now).title).toBe('Adding the illustrations');
 });
 it('blocks manual generation for an older active job even if a newer chapter is ready',()=>{
  const chapters=[episode('queued',{window_end:'2026-11-01T00:00:00Z'}),episode('ready',{window_end:'2026-11-02T00:00:00Z'})];
  expect(canContinueStory(p,chapters,now)).toBe(false);
 });
});
