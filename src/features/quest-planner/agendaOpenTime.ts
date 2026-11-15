import { requestedPlanningDate } from './planningDate';
import { addDays, format, parseISO } from 'date-fns';
import { calendarLocalParts } from '@/utils/calendarTime';
import { analyzeQuestSchedule } from '@/utils/questScheduleConflicts';
import type { ScheduleAvailability } from '@/services/questScheduleAvailability';
import { agendaClock, displayAgendaTime, normalizeAgendaClocks } from './agendaScheduleRequest';

type Day = 'today' | 'tomorrow' | 'day after tomorrow';
type Period = 'morning' | 'afternoon' | 'evening';
type Window = { activity: string; duration: number; period?: Period; exactTime?: string; bufferMinutes?: number; afterEvent?: string; finishBy?: string };
export type OpenTimeOffer = Window & { date: string; time: string; proposalId?: string };
const hours = { morning: ['08:00','12:00'], afternoon: ['12:00','17:00'], evening: ['17:00','22:00'], day: ['08:00','22:00'] };

function normalize(message: string) {
  const minutes: Record<string,string> = {ten:'10', fifteen:'15', twenty:'20', thirty:'30', forty:'40', fortyfive:'45', sixty:'60'};
  return message.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ')
    .replace(/\b(?:a |one )?half an hour\b/g,'30 minutes').replace(/\b(?:an|one) hour\b/g,'60 minutes')
    .replace(/\bforty[- ]five\b/g,'fortyfive').replace(/\b(ten|fifteen|twenty|thirty|forty|fortyfive|sixty)(?=[ -](?:min|minute))\b/g,word=>minutes[word]);
}

export function readOpenTimeQuestion(message: string): (Window & {day:Day}) | undefined {
  const text = normalize(message).replace(/\btonight\b/g,'today evening');
  const days = [...text.matchAll(/\b(day after tomorrow|today|tomorrow)(?: (morning|afternoon|evening))?\b/g)];
  if (days.length !== 1) return;
  let phrase = text.replace(days[0][0], '').replace(/\s+/g, ' ').trim();
  let finishBy: string | undefined;
  let bufferMinutes: number | undefined;
  if (/\bafter\b/.test(phrase)) {
    const deadline = /(?:,? and|,| to) (?:finish|be done|wrap up) by (.+)$/.exec(phrase);
    if (deadline) {
      finishBy=readOfferClock(deadline[1],'it');
      if (!finishBy) return;
      phrase=phrase.slice(0,deadline.index);
    }
    const travel=/(?:,? if (?:i have|i get)|,? with) (\d+) minutes? to get (?:home|there)$/.exec(phrase);
    if (travel) {
      bufferMinutes=Number(travel[1]);
      if (bufferMinutes>240) return;
      phrase=phrase.slice(0,travel.index);
    }
  }
  const match = /^(?:do i have|is there|can i find|have i got) (?:any |some |enough |free |open )*(?:time|room|space) (?:for|to) (.+)$/.exec(phrase)
    ?? /^(?:(?:could|can) i (?:squeeze in|fit in|make time for)|when (?:can|could) i (?:fit in|squeeze in)|(?:could|can) i fit) (.+?)(?: in)?$/.exec(phrase);
  if (!match) return;
  let activity = match[1].replace(/^(?:some|a|an) /,'');
  const after = /^(.+?) (?:right )?after (?:my |the )?([\p{L}\p{N}][\p{L}\p{N} ’'-]{0,70})$/u.exec(activity);
  if (after && !/\b(?:if|and|or|before|until|unless|except|after|when|at|but|by|from|without|not|ends? at)\b/.test(after[2])) activity = after[1];
  const prefix = /^(\d+)[ -]*(?:minutes?|mins?)\s+(?:of |to )?(.+)$/.exec(activity);
  const suffix = /^(.+?) for (\d+) (?:minutes?|mins?)$/.exec(activity);
  const duration = Number(prefix?.[1] ?? suffix?.[2] ?? 30);
  activity = prefix?.[2] ?? suffix?.[1] ?? activity;
  if (!duration || duration > 840 || activity.length > 80 || /\b(?:at|by|before|after|between|except|and|or|if|unless|without|only|until|from|around|but|not|morning|evening|afternoon|night|hours?|minutes?)\b|\d/.test(activity)) return;
  return { activity, duration, ...(after ? {afterEvent:after[2]} : {}), ...(finishBy ? {finishBy} : {}), ...(bufferMinutes!==undefined ? {bufferMinutes} : {}), day:days[0][1] as Day, period:days[0][2] as Period | undefined };
}

// A terse Quick Add is a draft. Require a date and an unambiguous clock,
 // and consume every word so an alert, repeat rule or condition is never lost.
export function readQuickAdd(message: string, defaultDuration = 30): (Window & {day:Day}) | undefined {
  const normalized = normalize(message).replace(/[’]/g, "'");
  if (/^(?:i|we) (?:might|may|could|was thinking|were thinking|haven't decided)\b/.test(normalized)) return;
  const text = normalized.replace(/^(?:add|schedule|plan) /, '');
  const match = /^(.{1,80}?) (day after tomorrow|tomorrow|tmrw|today) (?:at )?(noon|midnight|(?:1[0-2]|[1-9])(?::[0-5]\d)? ?[ap]\.?m\.?|(?:[01]\d|2[0-3]):[0-5]\d)(?: (?:for )?(\d+) ?(?:m|min|mins|minutes?))?$/.exec(text);
  if (!match || /[?!]|\b(?:move|shift|cancel|undo|remind|could|can|if|unless|except|every|don't|do not|not|instead|maybe|and|or)\b/.test(match[1])) return;
  const clock = match[3];
  const exactTime = clock === 'noon' ? '12:00' : clock === 'midnight' ? '00:00' :
    /^\d{2}:\d{2}$/.test(clock) ? clock : agendaClock(clock,'00:00');
  const duration = Number(match[4] ?? defaultDuration);
  if (!exactTime || !duration || duration > 840) return;
  return {activity:match[1],day:(match[2] === 'tmrw' ? 'tomorrow' : match[2]) as Day,duration,exactTime};
}

export function travelRule(message: string) {
  const match = /^(?:always|usually) (?:leave|give)(?: me)? (\d+) (?:minutes?|mins?) to get home after (.+)$/.exec(normalize(message));
  if (!match || +match[1] > 240 || /\b(?:today|tomorrow|unless|except|and|or|if|only)\b/.test(match[2])) return;
  return {activity:match[2], minutes:+match[1]};
}

export function preferredTravelMinutes(preferences: string[], anchor: string) {
  const key = (value:string) => value.toLowerCase().replace(/pick[ -]?up/g,'pickup').replace(/^(?:my |the )/,'').trim();
  const applicable = preferences.map(text=>({rule:travelRule(text),required:/^always /i.test(text)}))
    .filter(entry=>entry.rule && key(entry.rule.activity) === key(anchor));
  const rules = applicable.filter(entry=>entry.required);
  const choices = rules.length ? rules : applicable;
  return choices.length ? Math.max(...choices.map(entry=>entry.rule!.minutes)) : undefined;
}

// Bind the clock to the current proposal only when the whole reply refers to it.
export function readOfferClock(message: string, activity?: string, offeredTime?: string) {
  const text = normalizeAgendaClocks(message)
    .replace(/^(?:i said[, ]+)?(?:i want to |let's |please )?/, '')
    .replace(/^(?:actually|no)[, ]+/, '')
    .replace(/^i meant /, '')
    .replace(/ instead$/, '');
  if (activity && offeredTime && /^[ap]\.?m\.?$/.test(text)) {
    const [hour,minute] = offeredTime.split(':');
    return (Number(hour)%12 || 12)+':'+minute+' '+text.replace(/\./g,'');
  }
  const command = /^(?:schedule|book|move|shift|set|make|(?:can|could) we (?:do|try)) (.+?) (?:for|to|at) (.+)$/.exec(text);
  const question = /^(?:does|would|will) (.+?) (?:work|fit)(?: for (.+))?$/.exec(text)
    ?? /^is (.+?) (?:free|open|available)(?: for (.+))?$/.exec(text);
  if (!activity && (!command || !/^(?:schedule|book) /.test(text))) return;
  const subject = command?.[1] ?? question?.[2];
  if (subject && !['it','that','this',activity && normalizeAgendaClocks(activity)].includes(subject.replace(/^(?:the|my) /,''))) return;
  const clock = command?.[2] ?? question?.[1] ?? text.replace(/^(?:what about |how about |(?:can|could) we (?:do|try) |at )/, '');
  if (clock === 'noon') return '12 pm';
  if (clock === 'midnight') return '12 am';
  if (!/^(?:[01]?\d|2[0-3])(?::[0-5]\d)?(?:\s*[ap]\.?m\.?)?$/.test(clock)) return;
  return clock;
}

export function clarifyOfferActivity(message: string, clock: string, date: string): (Window & {date:string}) | undefined {
  const activity = message.trim().replace(/[.!]+$/, '').replace(/^the /i, '')
    .replace(/ we were (?:just )?(?:talking|speaking) about$/i, '').trim();
  if (!/^[\p{L}][\p{L} ’'-]{0,60}$/u.test(activity)
    || /\b(?:cancel|never|forget|thanks|instead|not|no|yes|tomorrow|today|tonight|on|at|after|before|and|if|or|what|when|how|why|can|could|should|don't)\b/i.test(activity)) return;
  const exactTime = agendaClock(clock, '12:00');
  if (exactTime) return {activity,date,duration:30,exactTime};
}

export function readOfferDay(message:string, today:string) {
  const text = normalize(message).replace(/^(?:actually[, ]+|what about |how about |try )/, '').replace(/ instead$/, '');
  const sameTime = /^(?:the )?same time /.test(text);
  const dayPhrase = text.replace(/^(?:the )?same time /, '').replace(/^on /,'');
  const match = /^(today|tomorrow|tmrw|day after tomorrow|(?:(?:this|next) )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|\d{4}-\d{2}-\d{2})(?: (morning|afternoon|evening)| at (.+))?$/.exec(dayPhrase);
  if (!match) return;
  const date = requestedPlanningDate(match[1],today);
  const clock = match[3] && readOfferClock(match[3],'it');
  if (date && (!match[3] || clock)) return {date,period:match[2] as Period | undefined,clock,sameTime};

}

export function readWindowRevision(message: string, activity?: string): Partial<Pick<Window,'duration'|'period'|'bufferMinutes'>> | undefined {
  const text = normalize(message);
  const buffer = /^(?:give me|leave(?: me)?|allow(?: me)?|i need|add) (\d+) (?:minutes?|mins?) (?:to get home|to get there|for travel|to travel|after pickup)$/.exec(text);
  if (buffer && Number(buffer[1]) <= 240) return {bufferMinutes:Number(buffer[1])};
  const change = /^(?:actually[, ]*|please )?(?:change|make|shorten|cut) (?:the |my )?(.+?) (?:to |just )?(\d+)[ -](?:minutes?|mins?)(?: instead)?$/.exec(text);
  if (change && (change[1] === 'it' || change[1] === activity?.toLowerCase()) && +change[2] > 0 && +change[2] <= 840) return {duration:+change[2]};
  const shorter = /^(?:actually[, ]*)?(?:just |only )?(?:a |an )?(\d+)[ -](?:minutes?|mins?) (.+)$/.exec(text);
  if (shorter && shorter[2] === activity && +shorter[1] > 0 && +shorter[1] <= 840) return {duration:+shorter[1]};
  const duration = /^(?:what if i (?:only )?have |(?:i (?:only )?have|make it|what about|how about|actually|just) )?(\d+) (?:minutes?|mins?)(?: instead)?$/.exec(text);
  if (duration && Number(duration[1]) > 0 && Number(duration[1]) <= 840) return {duration:Number(duration[1])};
  const period = /^(?:(?:what about|how about|actually|try) )?(?:in the |the )?(morning|afternoon|evening)(?: instead)?$/.exec(text);
  if (period) return {period:period[1] as Period};
}

export function openTimeDate(day: Day, timezone: string, now = new Date()) {
  const today = calendarLocalParts(now, timezone).date;
  return day === 'today' ? today : format(addDays(parseISO(today), day === 'day after tomorrow' ? 2 : 1), 'yyyy-MM-dd');
}

export function windowHours(period?: Period) { return hours[period ?? 'day']; }

export function findOpenTime(window: Window & {date:string}, availability: ScheduleAvailability, timezone: string, preferred?: string): OpenTimeOffer | undefined {
  const {activity,date,duration,period} = window;
  const [earliest, latest] = window.exactTime && !period ? ['00:00','24:00'] : windowHours(period);
  const local = calendarLocalParts(new Date(), timezone);
  const start = [earliest, preferred ?? window.exactTime ?? earliest, local.date === date ? local.time : earliest].sort().at(-1)!;
  if (date < local.date || start >= latest) return;
  const draft = { id: 'agenda-open-window', task_text: activity, task_date: date, scheduled_time: start, estimated_duration: duration };
  const result = analyzeQuestSchedule(draft, availability.tasks, availability.events, timezone, undefined, availability.commitments);
  const time = result.conflicts.length || result.invalidTime ? result.nextTime : start;
  if (!time) return;
  const [hour, minute] = time.split(':').map(Number);
  const [endHour, endMinute] = latest.split(':').map(Number);
  if (hour * 60 + minute + duration > endHour * 60 + endMinute) return;
  return {...window,time};
}

export function describeOpenTime(offer: OpenTimeOffer) {
  const day = format(parseISO(offer.date), 'EEE, MMM d');
  return `${day} is open from ${displayAgendaTime(offer.time)} to ${displayAgendaTime(offer.time, offer.duration)}. That gives you ${offer.duration} minutes for ${offer.activity}. Want to review it as a quest?`;
}
