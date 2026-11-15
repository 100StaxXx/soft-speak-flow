import { safeLocalStorage } from '@/utils/storage';
import type { CombinedOffer } from './agendaCombinedEdit';
import type { SecondSession } from './agendaQuestProposal';

export type Move = {date?:string; firstSession?:boolean; id:string; from:string; to:string; parentId?:string; title?:string; duration?:number; offerCopyAfterUndo?:boolean};
type Booking = {id:string; name:string; date:string; time:string; duration:number};
export type AgendaChange =
  | {kind:'move'; key:string; move:Move}
  | {kind:'booking'; key:string; booking:Booking}
  | {kind:'second'; key:string; proposal:SecondSession}
  | {kind:'schedule'; key:string; offer:CombinedOffer}
  | {kind:'reminder'; key:string; title:string; date:string; taskId:string};

const storageKey=(user:string)=>'agenda-change-history-v1:'+user;
export function recentChanges(user:string):AgendaChange[] {
  try {
    const stored=JSON.parse(safeLocalStorage.getItem(storageKey(user)) ?? '[]');
    if (Array.isArray(stored)) return stored.filter(item=>item && typeof item.key==='string' &&
      ((item.kind==='move' && item.move?.id) || (item.kind==='booking' && item.booking?.id) ||
       (item.kind==='schedule' && item.offer?.id) || (item.kind==='second' && item.proposal?.operation) || (item.kind==='reminder' && item.taskId)));
  } catch { /* A damaged history cannot identify a quest to undo. */ }
  return [];
}

export function recordChange(user:string, change:AgendaChange) {
  const entries=recentChanges(user);
  if (entries.some(item=>item.key===change.key)) return;
  safeLocalStorage.setItem(storageKey(user),JSON.stringify([...entries.slice(-39),change]));
}

export function forgetChange(user:string,key:string) {
  safeLocalStorage.setItem(storageKey(user),JSON.stringify(recentChanges(user).filter(item=>item.key!==key)));
}

export type ReminderAttempt={operation:string; taskId:string; title:string; date:string; time:string; minutes:number; zone:string; cancelling?:boolean};
const reminderKey=(user:string)=>'agenda-pending-reminder-v1:'+user;
export function pendingReminder(user:string):ReminderAttempt|undefined {
  try {
    const value=JSON.parse(safeLocalStorage.getItem(reminderKey(user)) ?? 'null');
    if (value?.operation && value.taskId && value.date && value.time && value.minutes>0) return value;
  } catch { /* An incomplete local record cannot authorize an edit. */ }
}
export function keepReminder(user:string, value?:ReminderAttempt) {
  if (!value) safeLocalStorage.removeItem(reminderKey(user));
  else if (!safeLocalStorage.setItem(reminderKey(user),JSON.stringify(value))) throw new Error('I couldn’t keep a record of this reminder.');
}
