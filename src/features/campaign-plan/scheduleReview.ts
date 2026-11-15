import { normalizeCampaignSchedule } from "@/utils/campaignFrequency";
import { addDays, format, parseISO } from 'date-fns';
import { isHabitScheduledForDate, type HabitSchedule } from '@/utils/habitSchedule';
import { getScheduleCheckRange, type QuestScheduleDraft } from '@/utils/questScheduleConflicts';

export interface CampaignReviewRitual {
 title: string; frequency: string; custom_days?: number[]; custom_month_days?: number[];
 preferred_time?: string | null; estimated_minutes?: number;
}
/** Review exactly the recurrence that will be saved, starting at its first occurrence. */
export function campaignRitualDrafts(rituals: CampaignReviewRitual[], startDate: string, endDate: string): QuestScheduleDraft[] {
 return rituals.map((ritual,index) => {
  const schedule: HabitSchedule = {...ritual,...normalizeCampaignSchedule(ritual.frequency,ritual.custom_days,ritual.custom_month_days)};
  const {frequency}=schedule;
  const month = frequency === 'monthly' || (frequency === 'custom' && !!schedule.custom_month_days?.length);
  let first = startDate;
  for (let offset=0; offset<62; offset++) {
   first=format(addDays(parseISO(startDate),offset),'yyyy-MM-dd');
   const date=parseISO(first);
   if(isHabitScheduledForDate(schedule,date,(date.getDay()+6)%7))break;
   if(offset===61)throw Error(`Choose repeat days for “${ritual.title}”.`);
  }
  return {id:`campaign-draft-${index}`,task_text:ritual.title,task_date:first,
   scheduled_time:ritual.preferred_time ?? null,estimated_duration:ritual.estimated_minutes ?? 30,
   is_recurring:true,recurrence_pattern:frequency==='daily'?'daily':month?'monthly':'weekly',
   recurrence_days:schedule.custom_days?.length?schedule.custom_days:[0],
   recurrence_month_days:schedule.custom_month_days?.length?schedule.custom_month_days:[1],recurrence_end_date:endDate};
 }).filter(draft=>draft.task_date!<=endDate);
}
export function campaignReviewRange(drafts:QuestScheduleDraft[]) {
 const ranges=drafts.filter(d=>d.task_date&&d.scheduled_time).map(getScheduleCheckRange);
 if(!ranges.length)return null;
 return {startDate:ranges.map(r=>r.startDate).sort()[0],throughDate:ranges.map(r=>r.throughDate).sort().at(-1)!};
}
