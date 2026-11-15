import { normalizeAgendaClocks } from './agendaScheduleRequest';

export function readCombinedEdit(message:string) {
  const words=normalizeAgendaClocks(message).replace(/\btwenty\b/g,'20').replace(/\bforty\b/g,'40').replace(/\s*,\s*/g,' ').replace(/\s+/g,' ').trim();
  const match=/^(?:please )?move (.+?) to (\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s+(?:and )?(?:make it|shorten it to|change it to) (\d+) (?:mins?|minutes?) (?:and )?remind me (\d+) (?:mins?|minutes?) (?:before|beforehand)$/.exec(words);
  if (!match) return;
  const duration=Number(match[3]), reminder=Number(match[4]);
  if (duration<1 || duration>840 || reminder<1 || reminder>10080) return;
  return {title:match[1],clock:match[2].trim(),duration,reminder};
}
export type CombinedOffer={
  operation:string; id:string; date:string; title:string; zone:string; from:string; oldMinutes:number;
  to:string; minutes:number; reminder:number; revision:string; phase:'offered'|'saving'|'cancelling';
};
