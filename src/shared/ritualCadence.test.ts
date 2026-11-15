import {expect,it} from 'vitest';
import {ritualCadence} from './ritualCadence';
import {normalizeCampaignSchedule} from '../utils/campaignFrequency';
import {ritualScheduledOnDate} from './ritualSchedule';
import {campaignRitualDrafts} from '../features/campaign-plan/scheduleReview';
for(const [raw,count] of [['twice a week',2],['2x/week',2],['three times per week',3],['4x_week',4],['four days a week',4]] as const)it(`preserves ${raw} through review and saved schedule`,()=>{
 const schedule=normalizeCampaignSchedule(raw);
 expect(schedule.frequency).not.toBe('daily');expect(schedule.custom_days).toHaveLength(count);
 const dates=Array.from({length:7},(_,i)=>`2026-11-${String(2+i).padStart(2,'0')}`);
 expect(dates.filter(d=>ritualScheduledOnDate(schedule,d))).toHaveLength(count);
 expect(campaignRitualDrafts([{title:'Practice',frequency:raw}],'2026-11-02','2026-11-30')[0].recurrence_days).toEqual(schedule.custom_days);
});
it('keeps chosen weekdays and weekends and does not silently assume daily',()=>{
 expect(normalizeCampaignSchedule('4x/week',[1,2,4,6]).custom_days).toEqual([1,2,4,6]);
 expect(ritualCadence('Mondays and Thursdays').days).toEqual([0,3]);
 expect(normalizeCampaignSchedule('weekends').custom_days).toEqual([5,6]);
 expect(ritualCadence(undefined).frequency).toBe('3x_week');
 expect(()=>ritualCadence('random nonsense')).toThrow();
 expect(()=>ritualCadence('biweekly')).toThrow();
});
