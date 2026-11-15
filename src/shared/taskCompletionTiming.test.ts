import {it,expect} from 'vitest';
import {isTaskCompletionOnTime,getTaskCompletionDisciplineAward} from './taskCompletionTiming';
const schedule={taskDate:'2026-10-27',estimatedDuration:600,scheduleTimezone:'America/Los_Angeles'};
it('credits a long work quest at its end, with a bounded hour grace',()=>{
 expect(isTaskCompletionOnTime('08:00',new Date('2026-10-28T01:00:00Z'),schedule)).toBe(true);
 expect(isTaskCompletionOnTime('08:00',new Date('2026-10-28T02:00:00Z'),schedule)).toBe(true);
 expect(isTaskCompletionOnTime('08:00',new Date('2026-10-28T02:00:01Z'),schedule)).toBe(false);
});
it('does not grant on-time credit for the wrong day or before a quest begins',()=>{
 expect(isTaskCompletionOnTime('08:00',new Date('2026-10-27T14:59:00Z'),schedule)).toBe(false);
 expect(isTaskCompletionOnTime('08:00',new Date('2026-10-28T15:00:00Z'),schedule)).toBe(false);
});
it('supports overnight work, exact minutes and a DST transition',()=>{
 expect(isTaskCompletionOnTime('22:30',new Date('2026-10-28T09:30:00Z'),{...schedule,estimatedDuration:180})).toBe(true);
 expect(isTaskCompletionOnTime('22:00',new Date('2026-11-01T11:00:00Z'),{...schedule,taskDate:'2026-10-31',estimatedDuration:360})).toBe(true);
 expect(isTaskCompletionOnTime('02:30',new Date('2026-03-08T11:00:00Z'),{...schedule,taskDate:'2026-03-08'})).toBeNull();
});
it('preserves habit award identity and refuses malformed scheduled times',()=>{
 expect(getTaskCompletionDisciplineAward({taskId:'task',taskDate:schedule.taskDate,habitSourceId:'habit',scheduledTime:'08:00',completedAt:new Date('2026-10-28T01:00:00Z')})).toEqual({kind:'habit_complete',habitId:'habit',date:'2026-10-27'});
 expect(isTaskCompletionOnTime('bad',new Date(),schedule)).toBeNull();
});
