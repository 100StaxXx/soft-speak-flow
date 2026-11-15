import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { safeLocalStorage } from '@/utils/storage';

export interface SecondSession {
  operation: string;
  original: string;
  title: string;
  date: string;
  time: string;
  duration: number;
  zone: string;
  reviewFirst?: boolean;
  phase: 'checking' | 'offered' | 'saving' | 'cancelling' | 'cancelled' | 'reviewing' | 'saved' | 'undoing' | 'undone' | 'edited' | 'removed';
}

const key = (userId:string) => 'agenda-second-session-v1:'+userId;

export function readSecondSession(userId:string):SecondSession | undefined {
  try {
    const data = JSON.parse(safeLocalStorage.getItem(key(userId)) ?? 'null');
    const value=data?.value;
    if (data?.expires > Date.now() && value && typeof value.operation==='string' && typeof value.original==='string'
      && typeof value.title==='string' && value.title.trim() && typeof value.zone==='string'
      && /^\d{4}-\d{2}-\d{2}$/.test(value.date) && Number.isFinite(Date.parse(value.date))
      && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.time) && Number.isInteger(value.duration)
      && value.duration>0 && value.duration<=840 && ['checking','offered','saving','cancelling','cancelled','reviewing','saved','undoing','undone','edited','removed'].includes(value.phase)) return value;
  } catch { /* A missing receipt cannot authorize a write. */ }
}

export function persistSecondSession(userId:string, value:SecondSession) {
  const ttl = ['checking','offered'].includes(value.phase) ? 12*3600000 : 30*86400000;
  if (!safeLocalStorage.setItem(key(userId),JSON.stringify({value,expires:Date.now()+ttl}))) {
    throw new Error('I couldn’t keep a record of this proposal on your device. Please check Agenda.');
  }
}

export function forgetSecondSession(userId:string, operation:string) {
  if (readSecondSession(userId)?.operation === operation) safeLocalStorage.removeItem(key(userId));
}

export class SecondSessionRejected extends Error {}

export async function secondSessionAction(proposal:SecondSession, action:'save'|'undo'|'status'|'cancel'|'review') {
  const {data,error} = await (supabase as SupabaseClient).rpc('companion_second_session',{
    p_operation:proposal.operation, p_action:action, p_original:proposal.original, p_title:proposal.title,
    p_day:proposal.date, p_time:proposal.time, p_minutes:proposal.duration, p_zone:proposal.zone,
  });
  if (error?.code==='P0001') throw new SecondSessionRejected(error.message);
  if (error) throw new Error('I couldn’t verify that change. Say “try again” to check what saved.');
  if (data?.state !== 'saved' && data?.state !== 'undone' && data?.state !== 'missing' && data?.state !== 'edited' && data?.state !== 'removed' && data?.state !== 'reviewing') throw new Error('I couldn’t verify that change. Try again.');
  return data.state as 'saved'|'undone'|'missing'|'edited'|'removed'|'reviewing';
}

export async function lastServerProposal():Promise<SecondSession|undefined> {
  const {data,error}=await (supabase as SupabaseClient).rpc('companion_last_second_session');
  if (error) throw new Error('I couldn’t check the saved proposal. Try again when connected.');
  return data?.operation ? data as SecondSession : undefined;
}
