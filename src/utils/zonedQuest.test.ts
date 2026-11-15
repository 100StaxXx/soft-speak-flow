import { describe,it,expect } from 'vitest';
import { projectQuest,canonicalQuest,canonicalScheduleChange } from './zonedQuest';
const base={task_date:'2026-10-27',scheduled_time:'22:00',schedule_timezone:'America/Los_Angeles',schedule_end_time:'06:00',estimated_duration:480};
describe('migrated quest time zones',()=>{
 it('projects an overnight quest onto the viewer day without changing its persisted date',()=>{
  const view=projectQuest(base,'UTC');
  expect(view).toMatchObject({task_date:'2026-10-28',scheduled_time:'05:00',estimated_duration:480});
  expect(canonicalQuest(view)).toMatchObject(base);
  expect(projectQuest(view,'UTC')).toEqual(view);
 });
 it('retains the original wall end through spring daylight saving',()=>{
  const spring={...base,task_date:'2026-03-07'};
  expect(projectQuest(spring,'America/Los_Angeles').estimated_duration).toBe(420);
  expect(canonicalQuest(projectQuest(spring,'UTC')).estimated_duration).toBe(480);
 });
 it('retains the original wall end through fall daylight saving',()=>{
  expect(projectQuest({...base,task_date:'2026-10-31'},'America/Los_Angeles').estimated_duration).toBe(540);
 });
 it('saves a dragged local time back into the original time zone',()=>{
  expect(canonicalScheduleChange(base,{scheduled_time:'06:00'},'UTC')).toEqual({task_date:'2026-10-27',scheduled_time:'23:00'});
  expect(canonicalScheduleChange(base,{task_date:'2026-10-29'},'UTC')).toEqual({task_date:'2026-10-28',scheduled_time:'22:00'});
 });
 it('does not convert an edit explicitly made in the original zone or an ordinary unzoned quest',()=>{
  expect(canonicalScheduleChange(base,{scheduled_time:'10:00',schedule_timezone:base.schedule_timezone},'UTC').scheduled_time).toBe('10:00');
  const regular={task_date:'2026-10-27',scheduled_time:'08:00'};
  expect(projectQuest(regular,'UTC')).toEqual(regular);
  expect(canonicalScheduleChange(regular,{scheduled_time:'09:00'},'UTC')).toEqual({scheduled_time:'09:00'});
 });
});
