import { addDays, format, parseISO } from 'date-fns';
import type { ScheduleAvailability } from '@/services/questScheduleAvailability';
import { calendarLocalParts, calendarZonedDate } from '@/utils/calendarTime';
import { buildScheduleIntervals, linkedScheduleExclusions, type ScheduleCalendarLink } from '@/utils/questScheduleConflicts';
import { requestedPlanningDate } from './planningDate';
import { displayAgendaTime } from './agendaScheduleRequest';

type Outlook = { date:string; part?:'morning'|'afternoon'|'evening'; next:boolean };

export function readDayOutlook(message:string, today:string, previous?:Outlook):Outlook | undefined {
  const text=message.toLowerCase().replace(/[’']/g,'').replace(/[?.!,]+/g,' ').replace(/\by day\b/g,'my day').replace(/\s+/g,' ').trim();
  const day='(?:today|tomorrow|day after tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
  const part='(?:morning|afternoon|evening)';
  const when='(?:'+day+'(?: '+part+')?|(?:this |my )?'+part+'|tonight)';
  const subject='(?:(?:my |the |the rest of (?:my |the )?)(?:day|schedule|calendar)|'+when+')';
  const overview=new RegExp('^(?:how(?:s| is| does) '+subject+'(?: look(?:ing)?| shap(?:ing|e) up| stack up)?|(?:is|will) '+subject+' (?:be )?(?:busy|packed|light|hectic)|(?:whats|what is) (?:on (?:my|the) (?:schedule|calendar|agenda)|my day like)|(?:am i|will i be) (?:busy|booked(?: solid)?)|(?:do i have|have i got) (?:a )?(?:busy|packed|light) day)(?: '+when+')?$');
  const next=new RegExp('^(?:what(?:s| is) (?:up )?next(?: for me| on my (?:calendar|schedule|agenda))?|what do i have (?:next|coming up))(?: '+when+')?$').test(text);
  const follow=!!previous && new RegExp('^(?:and |what about |how about )?'+when+'$').test(text);
  if (!overview.test(text) && !next && !follow) return;
  const namedDay=requestedPlanningDate(text,today);
  return {date:namedDay ?? ((follow || next) && previous ? previous.date : today),
    part:/\bmorning\b/.test(text)?'morning':/\bafternoon\b/.test(text)?'afternoon':/\b(evening|tonight)\b/.test(text)?'evening':undefined,next};
}

export function describeDayOutlook(outlook:Outlook, schedule:ScheduleAvailability, zone:string, links:ScheduleCalendarLink[], now=new Date()) {
  const {date,part,next}=outlook;
  const shift=(days:number)=>format(addDays(parseISO(date),days),'yyyy-MM-dd');
  const tomorrow=shift(1);
  const starts=part==='morning'?'06:00':part==='afternoon'?'12:00':part==='evening'?'17:00':'00:00';
  const start=Math.max(calendarZonedDate(date,starts,zone).getTime(),now.getTime());
  const end=part==='morning'||part==='afternoon'?calendarZonedDate(date,part==='morning'?'12:00':'17:00',zone).getTime():calendarZonedDate(tomorrow,'00:00',zone).getTime();
  const label=format(parseISO(date),'EEE, MMM d')+(part?' '+part:'');
  if (start>=end) return label+' has already passed. Want to check another time?';
  const excluded=linkedScheduleExclusions({id:'agenda-outlook',task_text:'',task_date:date},schedule.tasks,schedule.events,links,zone);
  const blocks=buildScheduleIntervals(schedule.tasks,schedule.events,{startDate:shift(-1),throughDate:date},zone,excluded)
    .concat(schedule.commitments ?? []).filter(b=>b.end>start && b.start<end).sort((a,b)=>a.start-b.start || a.end-b.end);
  const clock=(ms:number)=>displayAgendaTime(calendarLocalParts(new Date(ms),zone).time);
  const unscheduled=schedule.tasks.filter(t=>t.task_date===date && !t.scheduled_time && !t.completed && !t.is_recurring).length;
  const backlog=unscheduled&&!part&&!next?' You also have '+unscheduled+' untimed quest'+(unscheduled===1?'':'s')+'.':'';
  if (!blocks.length) return label+' looks clear. I see no bookings '+(part?'in that window.':'left that day.')+backlog;
  const [first,second]=blocks;
  const describe=(b:typeof first)=>b.start<start ? b.title+' is underway until '+(b.end>=end?'the end of this window':clock(b.end)) : b.title+' at '+clock(b.start);
  if(next) return describe(first)+'.'+(second?' Then '+describe(second)+'.':'');
  const count=blocks.length+' booking'+(blocks.length===1?'':'s');
  const intro=label+' has '+count+'. '+describe(first)+'. ';
  let latest=first;
  let tight:string|undefined;
  for(const b of blocks.slice(1)){
    const gap=Math.floor((b.start-latest.end)/60000);
    if(gap<0) return intro+latest.title+' overlaps '+b.title+'.'+backlog;
    if(gap<=15 && !tight) tight=gap===0?latest.title+' and '+b.title+' are back to back.':'There are only '+gap+' minutes between '+latest.title+' and '+b.title+'.';
    if(b.end>latest.end) latest=b;
  }
  return (intro+(tight ?? (second?'Then '+describe(second)+'.':''))).trim()+backlog;
}
