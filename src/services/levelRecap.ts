import { supabase } from '@/integrations/supabase/client';
import { buildLevelRecap, type LevelRecapReference, type RecapEvent, type LevelRecap } from '@/lib/levelRecap';

/** Read only the signed-in user's companion ledger. Never changes progress. */
export async function loadLevelRecap(userId: string, reference: LevelRecapReference, signal: AbortSignal): Promise<LevelRecap> {
  const { data: anchor, error } = await supabase.from('xp_events').select('created_at')
    .eq('user_id', userId).eq('companion_id', reference.companionId)
    .eq('idempotency_key', reference.idempotencyKey).abortSignal(signal).maybeSingle();
  if (error || !anchor) throw new Error('Recap unavailable');
  const rows: RecapEvent[] = [];
  for (let page = 0; page < 10; page++) {
    const { data, error: pageError } = await supabase.from('xp_events')
      .select('id,created_at,idempotency_key,event_type,xp_earned,event_metadata')
      .eq('user_id', userId).eq('companion_id', reference.companionId).lte('created_at', anchor.created_at)
      .order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(page * 100, page * 100 + 99).abortSignal(signal);
    if (pageError || !data || signal.aborted) throw new Error('Recap unavailable');
    rows.push(...data);
    const result = buildLevelRecap(rows, reference);
    if (result.status === 'ready') return result.recap;
    if (result.status === 'unavailable' || data.length < 100) break;
  }
  throw new Error('Recap unavailable');
}
