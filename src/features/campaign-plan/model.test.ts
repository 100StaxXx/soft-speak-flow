import {describe,it,expect} from 'vitest';
import {emptyCampaignPlan,validateCampaignPlan,measuredProgress,campaignQuestion} from './model';
describe('campaign plans',()=>{
 const plan=()=>({...emptyCampaignPlan(),outcome:'Finish my book'});
 it('keeps unmeasured goals valid and progress unknown',()=>{expect(validateCampaignPlan(plan())).toBeTruthy();expect(measuredProgress(plan())).toBeNull();});
 it('measures increasing and decreasing targets against the starting point',()=>{
  expect(measuredProgress({...plan(),baseline:20,current:60,target:100})).toBe(50);
  expect(measuredProgress({...plan(),baseline:100,current:95,target:90})).toBe(50);
  expect(measuredProgress({...plan(),baseline:20,current:10,target:100})).toBe(0);
 });
 it('rejects incomplete or invalid target and schedule data',()=>{
  for(const patch of [{target:30},{baseline:0,current:10,target:30},{minutes:0},{minutes:NaN},{days:[1,1]},{days:[7]},{preferred_time:'25:90'},{current:-1,unit:'pages'},{baseline:10,current:10,target:10,unit:'pages'}])expect(()=>validateCampaignPlan({...plan(),...patch})).toThrow();
 });
 it('accepts fractional measurements without converting activity into outcomes',()=>expect(validateCampaignPlan({...plan(),baseline:70,current:70.5,target:75,unit:'kg'}).current).toBe(70.5));
 it('offers relevant questions and a free-text hint for each campaign type',()=>{expect(campaignQuestion({...plan(),kind:'reading'}).hint).toContain('page');expect(campaignQuestion({...plan(),kind:'training'}).choices).toContain('Too much');expect(campaignQuestion(plan()).choices).toHaveLength(3);});
});

describe('contextual campaign questions',()=>{
 const plan={...emptyCampaignPlan(),kind:'reading' as const,subject:'A book I chose'};
 it('varies over consecutive days while remaining stable throughout each day',()=>{
  const prompts=['2026-10-28','2026-10-29','2026-10-30'].map(date=>campaignQuestion(plan,{date}).prompt);
  expect(new Set(prompts).size).toBe(3);expect(campaignQuestion(plan,{date:'2026-10-28'}).prompt).toBe(prompts[0]);expect(prompts.some(p=>p.includes(plan.subject))).toBe(true);
 });
 it('follows up on recent difficulty, without rescheduling or assuming completion',()=>{
  const original=structuredClone(plan);const question=campaignQuestion(plan,{date:'2026-10-29',recentFeedback:[{local_date:'2026-10-28',answer:'How was it?\nTaking it slowly',skipped:false,measured_value:null}]});
  expect(question.prompt).toContain('different pace');expect(question.hint).toContain('Nothing is rescheduled');expect(plan).toEqual(original);
 });
 it('ignores old feedback and skipped replies',()=>{
  for(const feedback of [{local_date:'2026-10-20',skipped:false},{local_date:'2026-10-28',skipped:true}])expect(campaignQuestion(plan,{date:'2026-10-29',recentFeedback:[{...feedback,answer:'Too much',measured_value:null}]})).toEqual(campaignQuestion(plan,{date:'2026-10-29'}));
 });
 it('uses the next unfinished milestone without claiming it was accomplished',()=>{
  const questions=['2026-10-28','2026-10-29','2026-10-30'].map(date=>campaignQuestion(plan,{date,nextMilestone:'Finish chapter one'}));
  expect(questions.some(q=>q.prompt.includes('move toward “Finish chapter one”'))).toBe(true);
 });
 it('recognizes a reached target without automatically completing the campaign',()=>{
  const question=campaignQuestion({...plan,baseline:0,current:200,target:200,unit:'pages'},{date:'2026-10-28'});
  expect(question.prompt).toContain('recorded target is reached');expect(question.hint).toContain('stays open');expect(question.choices).toHaveLength(3);
 });
});
