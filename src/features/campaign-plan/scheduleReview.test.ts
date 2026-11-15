import {describe,it,expect} from 'vitest';
import {campaignRitualDrafts,campaignReviewRange} from './scheduleReview';
import {analyzeQuestSchedule} from '@/utils/questScheduleConflicts';
const ritual={title:'Read',frequency:'weekly',custom_days:[0],preferred_time:'09:00',estimated_minutes:30};
describe('campaign schedules',()=>{
 it('starts weekly routines on a real occurrence, not the campaign’s creation day',()=>{
  const [draft]=campaignRitualDrafts([ritual],'2026-10-28','2026-11-25');
  expect(draft.task_date).toBe('2026-11-02');expect(draft.recurrence_days).toEqual([0]);
  expect(analyzeQuestSchedule(draft,[{id:'w',task_text:'Wednesday appointment',task_date:'2026-10-28',scheduled_time:'09:00',estimated_duration:60}],[],'UTC').conflicts).toHaveLength(0);
 });
 it('catches a recurring conflict on a later week and excludes dates after the end',()=>{
  const [draft]=campaignRitualDrafts([ritual],'2026-10-28','2026-11-10');
  const tasks=['2026-11-09','2026-11-16'].map(date=>({id:date,task_text:'Appointment',task_date:date,scheduled_time:'09:10',estimated_duration:20}));
  expect(analyzeQuestSchedule(draft,tasks,[],'UTC').conflicts.map(c=>c.date)).toEqual(['2026-11-09']);
 });
 it('handles month-end routines and excludes a first occurrence after the campaign end',()=>{
  expect(campaignRitualDrafts([{...ritual,frequency:'monthly',custom_days:[],custom_month_days:[31]}],'2027-02-01','2027-03-15')[0].task_date).toBe('2027-02-28');
  expect(campaignRitualDrafts([ritual],'2026-10-28','2026-10-30')).toEqual([]);
 });
 it('preserves untimed routines and builds a range spanning manual tasks',()=>{
  expect(campaignRitualDrafts([{...ritual,preferred_time:null}],'2026-10-28','2026-11-25')[0].scheduled_time).toBeNull();
  expect(campaignReviewRange([{id:'a',task_text:'A',task_date:'2026-10-28',scheduled_time:'09:00'}, {id:'b',task_text:'B',task_date:'2027-01-04',scheduled_time:'09:00'}])).toEqual({startDate:'2026-10-27',throughDate:'2027-01-04'});
 });
 it('detects overnight overlaps and nonexistent DST times',()=>{
  const [draft]=campaignRitualDrafts([{...ritual,frequency:'daily',preferred_time:'00:15'}],'2026-10-28','2026-11-25');
  expect(analyzeQuestSchedule(draft,[{id:'late',task_text:'Late shift',task_date:'2026-10-27',scheduled_time:'23:30',estimated_duration:90}],[],'America/Los_Angeles').conflicts).toHaveLength(1);
  const [spring]=campaignRitualDrafts([{...ritual,frequency:'daily',preferred_time:'02:30'}],'2027-03-14','2027-03-14');
  expect(analyzeQuestSchedule(spring,[],[],'America/Los_Angeles').invalidTime).toBe(true);
 });
});

it('uses the same normalized recurrence as campaign persistence',()=>{
 const [weekly]=campaignRitualDrafts([{...ritual,custom_days:[0,2]}],'2026-10-28','2026-11-25');
 expect(weekly.task_date).toBe('2026-10-28');expect(weekly.recurrence_days).toEqual([0,2]);
 const [weekdays]=campaignRitualDrafts([{...ritual,frequency:'Weekdays',custom_days:[6]}],'2026-10-28','2026-11-25');
 expect(weekdays.recurrence_days).toEqual([0,1,2,3,4]);
 const [daily]=campaignRitualDrafts([{...ritual,frequency:'Every day',custom_month_days:[31]}],'2026-10-28','2026-11-25');expect(daily.recurrence_pattern).toBe('daily');
});
