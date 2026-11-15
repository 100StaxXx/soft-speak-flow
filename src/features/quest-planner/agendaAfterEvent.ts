import { format, parseISO } from 'date-fns';
import { calendarLocalParts, calendarZonedDate } from '@/utils/calendarTime';
import { buildScheduleIntervals, getScheduleCheckRange, linkedScheduleExclusions, type ScheduleCalendarLink, type ScheduleInterval } from '@/utils/questScheduleConflicts';
import { externalCalendarEventKey } from '@/types/externalCalendar';
import type { ScheduleAvailability } from '@/services/questScheduleAvailability';
import { agendaClock, displayAgendaTime } from './agendaScheduleRequest';
import { windowHours, type OpenTimeOffer } from './agendaOpenTime';

type Window = Omit<OpenTimeOffer,'time'>;
export type AnchorChoice = { id:string; title:string; time:string };
type Result = { reply:string; choices?:AnchorChoice[]; anchorId?:string; slot?:OpenTimeOffer };

function words(text:string) {
  return text.toLowerCase().replace(/\bpick(?:ing)?[ -]*up\b/g,'pickup')
    .replace(/[^\p{L}\p{N} ]/gu,' ').split(/\s+/).filter(Boolean);
}

export function chooseAnchor(answer:string, choices:AnchorChoice[]) {
  const text = answer.toLowerCase().replace(/\bpick[ -]+up\b/g,'pickup').replace(/[?.!]+$/, '').replace(/^the /,'').replace(/ (?:one|pickup)$/,'').trim();
  const ordinal = ['first','second','third','fourth'].indexOf(text);
  if (ordinal >= 0) return choices[ordinal]?.id;
  if (choices.length === 2 && (text === 'earlier' || text === 'later') && choices[0].time !== choices[1].time) return choices[text === 'earlier' ? 0 : 1].id;
  const numbers:Record<string,string>={one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',eleven:'11',twelve:'12'};
  const clock = text.replace(/^at /,'').replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,w=>numbers[w]).replace(/\s*o['’]?clock/,'').replace(/\s+/g,'');
  const matches = choices.filter(c => {
    const time = displayAgendaTime(c.time).toLowerCase().replace(/\s+/g,'');
    return [time,time.replace(':00',''),time.replace(/[ap]m$/,''),time.replace(/:00[ap]m$/,'')].includes(clock)
      || (text.length > 0 && words(text).every(word=>words(c.title).includes(word)));
  });
  return matches.length === 1 ? matches[0].id : undefined;
}

export function checkAfterEvent(window:Window, availability:ScheduleAvailability, zone:string, links:ScheduleCalendarLink[] = [], selectedId?:string, offeredTime?:string, explicitChoice = false):Result {
  const {date, duration, activity, afterEvent} = window;
  const day = format(parseISO(date),'EEE, MMM d');
  const draft = {id:'agenda-open-window',task_date:date,task_text:activity};
  const range = getScheduleCheckRange(draft);
  const mirrors = linkedScheduleExclusions(draft,availability.tasks,availability.events,links,zone);
  const intervals = buildScheduleIntervals(availability.tasks,availability.events,range,zone,mirrors)
    .concat(availability.commitments ?? []).sort((a,b)=>a.start-b.start);
  const parts = (ms:number)=>calendarLocalParts(new Date(ms),zone);
  const clock = (ms:number)=>displayAgendaTime(parts(ms).time);
  const wanted = words(afterEvent!);
  // Free appointments can anchor “after” even though they do not block a gap.
  const freeEvents:ScheduleInterval[] = availability.events.filter(e=>!e.isAllDay && e.availability?.toLowerCase()==='free' && !mirrors.has(externalCalendarEventKey(e)))
    .map(e=>({id:'external:'+externalCalendarEventKey(e),title:e.title,date,start:Date.parse(e.startDate),end:Date.parse(e.endDate),source:'calendar'}));
  const allDayIds = new Set(availability.events.filter(e=>e.isAllDay).map(e=>'external:'+externalCalendarEventKey(e)));
  const matches = [...new Map([...intervals,...freeEvents]
    .filter(i=>Number.isFinite(i.start) && i.end>i.start && parts(i.start).date===date && !allDayIds.has(i.id) && wanted.every(w=>words(i.title).includes(w)))
    .map(i=>[i.id,i])).values()].sort((a,b)=>a.start-b.start);
  if (selectedId && !matches.some(i=>i.id===selectedId)) return {reply:`The booking you chose has changed. Ask me to check after ${afterEvent} again.`};
  if (!matches.length) return {reply:`I couldn’t find a timed booking for ${afterEvent} on ${day}. Try the name shown on your calendar.`};
  if (matches.length>1 && !(selectedId && explicitChoice)) {
    const choices = matches.map(i=>({id:i.id,title:i.title,time:parts(i.start).time}));
    const labels = choices.map(c=>`${c.title} at ${displayAgendaTime(c.time)}`);
    return {reply:`Which one on ${day}? ${labels.join(' or ')}?`,choices};
  }
  const anchor = matches.find(i=>i.id===selectedId) ?? matches[0];
  const task=availability.tasks.find(t=>t.id===anchor.id);
  if(task && !task.schedule_end_time && !(Number(task.estimated_duration)>0)) {
    return {reply:`I found ${anchor.title} at ${clock(anchor.start)}, but it has no end time. Add an end time in Agenda so I can check the gap.`,anchorId:anchor.id};
  }
  const [from,periodEnd] = windowHours(window.period);
  const endTime=parts(anchor.end).time;
  let deadline=window.finishBy && agendaClock(window.finishBy,endTime);
  if (deadline && deadline<=endTime && window.finishBy && /^(?:[1-9]|1[0-2])(?::[0-5]\d)?$/.test(window.finishBy)) {
    deadline=agendaClock(window.finishBy,'12:00');
  }
  const to=deadline && deadline<periodEnd ? deadline : periodEnd;
  const limit = calendarZonedDate(date,to,zone).getTime();
  const remaining = intervals.filter(i=>i.id!==anchor.id && i.end>anchor.end && i.start<calendarZonedDate(date,'23:59',zone).getTime()+60000);
  const next = remaining[0];
  const travel = (window.bufferMinutes ?? 0) * 60000;
  let departure = anchor.end;
  for (const booking of remaining) {
    if (departure + travel <= booking.start) break;
    departure = Math.max(departure, booking.end);
  }
  const earliest = Math.max(departure + travel, Date.now(), calendarZonedDate(date,from,zone).getTime(),
    offeredTime ? calendarZonedDate(date,offeredTime,zone).getTime() : 0);
  let start = Math.ceil(earliest / 60000) * 60000;
  for (const booking of remaining) {
    if (start + duration*60000 <= booking.start) break;
    if (booking.end>start) start=Math.ceil(booking.end/60000)*60000;
  }
  const intro = `${anchor.title} ends at ${clock(anchor.end)}. ` + (next ? next.start<anchor.end
    ? `${next.title} is already underway until ${clock(next.end)}. ` : `${next.title} starts at ${clock(next.start)}. ` : 'Your calendar is clear after that. ');
  if(start + duration*60000 > limit) return {reply:intro+`I couldn’t fit ${duration} minutes for ${activity} before ${displayAgendaTime(to)} on ${day}. Would a shorter session work?`,anchorId:anchor.id};
  const buffer = window.bufferMinutes ? `${departure > anchor.end ? `You can leave at ${clock(departure)}. ` : ''}That leaves your ${window.bufferMinutes} minutes to get home. ` : '';
  return {reply:intro+buffer+`You have ${duration} minutes for ${activity} from ${clock(start)} to ${clock(start+duration*60000)} on ${day}. Want me to schedule it?`,
    anchorId:anchor.id,slot:{...window,time:parts(start).time}};
}
