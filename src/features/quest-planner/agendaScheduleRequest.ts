import { MAX_QUEST_REMINDER_MINUTES } from '@/utils/questReminders';

export type AgendaRequest =
  | { kind: 'fit' | 'move'; clock: string; nextTitle?: string }
  | { kind: 'shift'; subject:string; minutes:number }
  | { kind: 'remind'; minutes: number; subject?: string }
  | { kind: 'scheduledFit' } | { kind: 'undo' } | { kind: 'help' };

export function normalizeAgendaClocks(input: string) {
  const words:Record<string,string>={one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',eleven:'11',twelve:'12',fifteen:'15',thirty:'30'};
  return input.toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|thirty)\b/g,w=>words[w]).replace(/\s+o['’]?clock/g,'').replace(/[’]/g, "'").replace(/[.!?]+$/g, '').trim();
}

export function readAgendaRequest(input: string): AgendaRequest {
  const text = normalizeAgendaClocks(input);
  const tentative = /\?\s*$/.test(input);
  if (tentative && /^(?:please )?(?:undo|remind|add|set)\b/.test(text)) return {kind:'help'};
  if (/^(?:please )?undo(?: (?:the |that |last )?(?:move|time change))?$/.test(text)) return {kind:'undo'};
  // A question about a change must never become a write. Compound requests need separate turns.
  if (/\b(?:and|then|except|unless|if|only when|instead of|tomorrow|yesterday|today|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(text)) return {kind:'help'};
  if (/^does (?:it|the scheduled time) (?:work|fit) for .+$/.test(text) && !/\d/.test(text)) return {kind:'scheduledFit'};
  const relativeMove = text.replace(/^actually[, ]+/, '').replace(/ instead$/, '');
  const shift = /^(?:please )?(?:move|push|shift) (.+?) (back|later|earlier) (?:by )?(half an hour|half-hour|(?:a |one |1 )?half hour|(?:an|1) hour|\d{1,3} (?:minutes?|mins?))$/.exec(relativeMove);
  if (shift && !/^(?:everything|both|all|every|the rest)\b/.test(shift[1])) {
    const minutes = shift[3].includes('half') ? 30 : shift[3].includes('hour') ? 60 : parseInt(shift[3],10);
    if (minutes > 0) return {kind:'shift',subject:shift[1],minutes:shift[2] === 'earlier' ? -minutes : minutes};
  }
  const reminder = text.match(/^(?:please )?(?:add (?:a )?reminder|set (?:a )?reminder|remind me)(?: for)? (\d+) (?:minutes?|mins?) (?:before|beforehand|early)(?: (.+))?$/);
  if (reminder && Number(reminder[1]) <= MAX_QUEST_REMINDER_MINUTES) {
    const subject = reminder[2];
    return subject && !['it','that','this','the quest'].includes(subject)
      ? {kind:'remind',minutes:Number(reminder[1]),subject}
      : {kind:'remind',minutes:Number(reminder[1])};
  }
  const shortReminder = /^(?:!|alert |remind me )(\d+)\s*(?:m|min|mins|minutes?)(?: before)?$/.exec(text);
  if (!tentative && shortReminder && Number(shortReminder[1]) > 0 && Number(shortReminder[1]) <= MAX_QUEST_REMINDER_MINUTES) return {kind:'remind',minutes:Number(shortReminder[1])};
  const move = /^(?:please )?(?:move|reschedule|shift)\s+.+?\s+(?:to|at)\s+/.test(text);
  if (move && tentative && /\b(?:if|unless|except|not|instead of)\b/.test(text)) return {kind:'help'};
  const question = /\b(?:work|works|fit|fits|free|available|open|schedule|room)\b/.test(text);
  const times = [...text.matchAll(/\b(?:[01]?\d|2[0-3])(?::[0-5]\d)?\s*(?:[ap]\.?m\.?)?(?![\d:])/g)];
  if (times.length !== 1 || (!move && !question)) return {kind:'help'};
  const token = times[0];
  const clock = token[0].trim();
  if (!move) {
    const before = text.slice(0,token.index).trim();
    const after = text.slice(token.index! + token[0].length).trim();
    // A number in ordinary conversation ("my schedule with two kids") is not a clock.
    const asksAboutClock = /(?:^| )(?:does|would|will|is|at|for|around|about|to)$/.test(before)
      || (!before && /^(?:work|fit|free|open|available)\b/.test(after));
    if (!asksAboutClock || /^(?:minutes?|hours?|days?|weeks?|times?|kids?|sessions?)\b/.test(after)) return {kind:'help'};
  }
  if (move && (!text.endsWith(clock) || /\b(?:not|don't|never|if|unless)\b/.test(text))) return {kind:'help'};
  const nextTitle = move && /^(?:please )?(?:move|reschedule|shift) (?:(?:my|the) )?next (.+?) (?:to|at) /i.exec(input.trim())?.[1];
  return {kind:move && !tentative ? 'move' : 'fit',clock,...(nextTitle ? {nextTitle} : {})};
}

export function agendaClock(input: string, reference: string) {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*([ap])?m?$/i.exec(input.replace(/\./g,''));
  if (!match) return null;
  let hour=Number(match[1]);
  if(hour > 23 || Number(match[2] ?? 0) > 59) return null;
  if(match[3] && (hour<1 || hour>12)) return null;
  if(match[3]) hour=hour%12+(match[3].toLowerCase()==='p'?12:0);
  else if(hour>=1 && hour<=12) {
    // An unqualified evening follow-up inherits the selected quest's half of the day.
    hour=hour%12+(Number(reference.slice(0,2))>=12?12:0);
  }
  return String(hour).padStart(2,'0')+':'+(match[2]??'00');
}

export function shiftAgendaClock(time:string, offset:number) {
  const [hour,minute] = time.split(':').map(Number);
  const target = hour * 60 + minute + offset;
  if (target < 0 || target >= 1440) return;
  return String(Math.floor(target/60)).padStart(2,'0')+':'+String(target%60).padStart(2,'0');
}

export function displayAgendaTime(time:string, offset=0) {
  const [h,m]=time.split(':').map(Number);
  const minute=((h*60+m+offset)%1440+1440)%1440;
  return `${Math.floor(minute/60)%12||12}:${String(minute%60).padStart(2,'0')} ${minute>=720?'PM':'AM'}`;
}
