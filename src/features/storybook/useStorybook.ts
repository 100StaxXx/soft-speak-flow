import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { Episode, StoryCharacter, StoryState } from '@/shared/seasonalEpisodes';
const db = supabase as SupabaseClient;
const episodeColumns = 'id,arc_id,kind,status,title,cycle_key,window_start,window_end,reader_requested_at,facts,script,pages,position,finished_at,choice_id,correction,error_code,character_id,repair_of,superseded_by,arc_cast:appearance->arc_cast,companion_name:appearance->>name';
export const STORY_BUCKET = 'cosmiq-storybook';
export async function storyAction(action: string, payload: Record<string, unknown> = {}) {
  const {data,error}=await (action === 'continue' ? db.rpc('cosmiq_continue_story') : action === 'repair' ? db.rpc('cosmiq_repair_episode',{p_episode:payload.id,p_use_current_character:payload.use_current_character===true}) : action === 'arc_setup'
    ? db.rpc('cosmiq_set_arc_setup', {p_arc:payload.arc_id,p_title:payload.title,p_setting:payload.setting,p_intention:payload.intention,p_title_origin:payload.title_origin || 'custom'})
    : db.rpc('cosmiq_story_action',{p_action:action,p_payload:payload})).abortSignal(AbortSignal.timeout(20_000));
  if(error) throw error;
  // The legacy RPC may return success after updating zero rows. Confirm the job
  // actually left error before claiming the retry started (RLS scopes this read).
  if(action === 'retry') {
    const {data: episode,error: readError}=await db.from('cosmiq_episodes').select('status').eq('id',payload.id).abortSignal(AbortSignal.timeout(20_000)).maybeSingle();
    if(readError || !episode || !['queued','writing','illustrating','ready'].includes(episode.status)) throw new Error('Episode retry was not confirmed');
  }
  return data;
}
export async function storyImage(path:string): Promise<string> {
  const {data,error}=await db.storage.from(STORY_BUCKET).createSignedUrl(path,3600);
  if(error) throw error; return data.signedUrl;
}
export async function loadBooks(userId:string,before?:string): Promise<Episode[]> {
  let q=db.from('cosmiq_episodes').select(episodeColumns)
    .eq('user_id',userId).is('superseded_by',null)
    .or('status.eq.ready,reader_requested_at.not.is.null,repair_of.not.is.null,status.eq.error').order('window_end',{ascending:false}).order('id',{ascending:false}).limit(60);
  if(before) q=q.lt('window_end',before);
  const {data,error}=await q.abortSignal(AbortSignal.timeout(20_000)); if(error) throw error; return data || [];
}
/** A failed run can fill a whole shelf page. Look beyond it without starting a job. */
export async function loadLastReadableChapter(userId:string):Promise<Episode|null> {
 const {data,error}=await db.from('cosmiq_episodes')
  .select(episodeColumns)
  .eq('user_id',userId).eq('status','ready').is('superseded_by',null).not('pages->0','is',null)
  .order('window_end',{ascending:false}).order('id',{ascending:false}).limit(1).abortSignal(AbortSignal.timeout(20000)).maybeSingle();
 if(error)throw error;
 return data;
}
export function useStorybook(enabled=true) {
  const {user}=useAuth(),client=useQueryClient(),key=['cosmiq-storybook',user?.id];
  const query=useQuery<StoryState & {lastReadable?:Episode|null}>({queryKey:key,enabled:enabled&&!!user,staleTime:30_000,
    refetchInterval: q=>q.state.data?.episodes.some(e=>['queued','writing','illustrating'].includes(e.status))?15_000:60_000,
    refetchIntervalInBackground:false,
    queryFn:async()=>{
      const state=await storyAction('load');
      const [arcs,episodes,characters]=await Promise.all([
        db.from('cosmiq_seasonal_arcs').select('*').eq('user_id',user!.id).order('starts_on',{ascending:false}),
        loadBooks(user!.id),
        db.from('cosmiq_story_characters').select('*').eq('user_id',user!.id).order('approved_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).limit(12),
      ]);
      if(arcs.error) throw arcs.error; if(characters.error) throw characters.error;
      const readable=episodes.find(e=>e.status==='ready'&&!e.superseded_by&&e.pages?.length);
      const lastReadable=readable ?? (episodes.length===60 && episodes.some(e=>e.status==='error') ? await loadLastReadableChapter(user!.id) : null);
      return {lastReadable,preferences:state.preferences,arcs:arcs.data||[],episodes,characters:characters.data as StoryCharacter[]};
    }});
  const mutation=useMutation({mutationFn:({action,payload}:{action:string;payload?:Record<string,unknown>})=>storyAction(action,payload),
    onSuccess:(result)=>{ if(result?.preferences) client.setQueryData<StoryState>(key,old=>old?{...old,preferences:result.preferences}:old); return client.invalidateQueries({queryKey:key}); }});
  return {...query,user,act:mutation.mutateAsync,isSaving:mutation.isPending,saveError:mutation.error};
}
export function useStoryImage(path?:string) {
  const {user}=useAuth();
  return useQuery({queryKey:['cosmiq-story-image',user?.id,path],queryFn:()=>storyImage(path!),enabled:!!path&&!!user,staleTime:45*60_000,gcTime:50*60_000});
}

export async function loadOriginalBook(id:string):Promise<Episode> {
 const {data,error}=await db.from('cosmiq_episodes').select(episodeColumns).eq('id',id).single();
 if(error)throw error; return data;
}

/** Published neighbors across the whole library, scoped to the owner by RLS. */
export async function loadAdjacentChapter(episode:Episode,direction:'previous'|'next'):Promise<Episode|null> {
 if(episode.superseded_by || episode.status!=='ready') return null;
 const ascending=direction==='next',op=ascending?'gt':'lt';
 // Use both sort keys so chapters sharing a timestamp are not skipped.
 const time=JSON.stringify(episode.window_end),id=JSON.stringify(episode.id);
 const {data,error}=await db.from('cosmiq_episodes')
  .select(episodeColumns)
  .eq('status','ready').is('superseded_by',null)
  .or(`window_end.${op}.${time},and(window_end.eq.${time},id.${op}.${id})`)
  .order('window_end',{ascending}).order('id',{ascending}).limit(1)
  .abortSignal(AbortSignal.timeout(20_000)).maybeSingle();
 if(error)throw error;
 return data;
}
