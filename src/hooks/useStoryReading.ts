import { useCallback, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export interface StoryReading { user_id: string; companion_id: string; source_type: 'story' | 'postcard'; source_id: string; position: number; finished_at: string | null; last_opened_at: string; pending?: boolean; }
// Serialize writes per chapter across mounted readers so late requests cannot undo progress.
const writes = new Map<string, Promise<void>>();
const keyFor = (user: string, companion: string) => `cosmiq:reading:${user}:${companion}`;
export function loadLocalReading(user?: string, companion?: string): StoryReading[] {
  if (!user || !companion) return [];
  try {
    const rows = JSON.parse(localStorage.getItem(keyFor(user, companion)) || '[]');
    return Array.isArray(rows) ? rows.filter(r => r.user_id === user && r.companion_id === companion && ['story','postcard'].includes(r.source_type) && typeof r.source_id === 'string' && Number.isFinite(r.position) && r.position >= 0 && r.position <= 1) : [];
  } catch { return []; }
}
function persist(rows: StoryReading[], user?: string, companion?: string) {
  if (!user || !companion) return;
  try { localStorage.setItem(keyFor(user, companion), JSON.stringify(rows.slice(-500))); } catch { /* Reading still works if storage is full. */ }
}
export function mergeReading(remote: StoryReading[], local: StoryReading[]) {
  const map = new Map(remote.map(r => [`${r.source_type}:${r.source_id}`,r]));
  for (const row of local) {
    const key = `${row.source_type}:${row.source_id}`, prior = map.get(key);
    if (!prior || (row.pending && row.last_opened_at > prior.last_opened_at)) map.set(key,{...row,finished_at:prior?.finished_at || row.finished_at});
  }
  return [...map.values()];
}
export function useStoryReading(companionId?: string, userId?: string) {
  const client = useQueryClient();
  const key = ['cosmiq-story-reading',userId,companionId];
  const query = useQuery({ queryKey:key, enabled: Boolean(userId && companionId), staleTime:30_000, retry:1,
    queryFn: async () => {
      const {data,error} = await supabase.from('cosmiq_story_reading').select('*').eq('user_id',userId!).eq('companion_id',companionId!);
      if(error) throw error;
      const rows = mergeReading(data as StoryReading[], loadLocalReading(userId,companionId));
      persist(rows,userId,companionId); return rows;
    },
  });
  const save = useCallback(async (type: 'story'|'postcard', id: string, position: number, finished = false) => {
    if(!userId || !companionId) return;
    const queryKey = ['cosmiq-story-reading',userId,companionId];
    const rows = client.getQueryData<StoryReading[]>(queryKey) || loadLocalReading(userId,companionId);
    const previous = rows.find(r=>r.source_type===type && r.source_id===id);
    const next: StoryReading = {user_id:userId, companion_id:companionId, source_type:type,source_id:id,position:Math.max(0,Math.min(1,position)),finished_at:previous?.finished_at || (finished ? new Date().toISOString():null),last_opened_at:new Date(Math.max(Date.now(), Date.parse(previous?.last_opened_at || '') + 1 || 0)).toISOString(),pending:true};
    const updated = [...rows.filter(r=>r.source_type!==type || r.source_id!==id),next];
    client.setQueryData(queryKey,updated); persist(updated,userId,companionId);
    if(navigator.onLine===false) return;
    const writeKey = `${userId}:${type}:${id}`;
    const request = (writes.get(writeKey) || Promise.resolve()).then(async () => {
      try {
        const {data,error} = await supabase.rpc('save_cosmiq_story_reading',{p_source_type:type,p_source_id:id,p_position:next.position,p_finished:!!next.finished_at});
        if(error || !data) return;
        client.setQueryData<StoryReading[]>(queryKey,current=>{
          const merged = (current || updated).map(row=>row.source_type===type && row.source_id===id && row.last_opened_at===next.last_opened_at ? {...data,source_type:type,finished_at:row.finished_at || data.finished_at,pending:false}:row);
          persist(merged,userId,companionId);return merged;
        });
      } catch { /* Keep pending position locally; retry when the reader reconnects. */ }
    });
    writes.set(writeKey,request);
    try { await request; } finally { if(writes.get(writeKey)===request)writes.delete(writeKey); }
  },[client,userId,companionId]);
  useEffect(()=>{
    const retry=()=>{ for(const row of loadLocalReading(userId,companionId).filter(r=>r.pending)) void save(row.source_type,row.source_id,row.position,!!row.finished_at); };
    retry(); window.addEventListener('online',retry);return()=>window.removeEventListener('online',retry);
  },[userId,companionId,save]);
  return {...query, data:query.data || loadLocalReading(userId,companionId),save};
}
