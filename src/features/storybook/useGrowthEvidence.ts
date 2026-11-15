import {TASK_ITEM_FIELDS} from '@/shared/taskItems';
import {useQuery} from '@tanstack/react-query';
import type {SupabaseClient} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import {useAuth} from '@/hooks/useAuth';
import {growthWindow,summarizeGrowth,type GrowthEvent,type GrowthQuest} from './growthEvidence';
export function useGrowthEvidence(enabled=true){
 const {user}=useAuth(),window=growthWindow();
 return useQuery({queryKey:['companion-growth',user?.id,window.start],enabled:enabled&&!!user,staleTime:30000,refetchInterval:60000,queryFn:async()=>{
  const window=growthWindow();
  const db=supabase as SupabaseClient;
  const companion=await db.from('user_companion').select('id').eq('user_id',user!.id).maybeSingle();if(companion.error)throw companion.error;
  if(!companion.data)throw Error('Your companion could not be loaded.');
  const [awards,quests,milestones]=await Promise.all([
   db.from('companion_attribute_events').select('id,attribute,amount_awarded,source_event,source_key,created_at').eq('user_id',user!.id).eq('companion_id',companion.data.id).gte('created_at',window.start).lte('created_at',window.end).order('created_at',{ascending:false}).limit(1001),
   db.from('daily_tasks').select(`${TASK_ITEM_FIELDS},completed_at`).eq('user_id',user!.id).eq('completed',true).gte('completed_at',window.start).lte('completed_at',window.end).order('completed_at',{ascending:false}).limit(1001),
   db.from('epic_milestones').select('id,title,completed_at').eq('user_id',user!.id).gte('completed_at',window.start).lte('completed_at',window.end).order('completed_at',{ascending:false}).limit(1001),
  ]);
  if(awards.error||quests.error||milestones.error)throw Error('Your recorded growth could not load.');
  if([awards,quests,milestones].some(r=>(r.data?.length||0)>=1000))throw Error('There is too much activity to summarize reliably. Your records are safe.');
  return {...summarizeGrowth(awards.data as GrowthEvent[],quests.data as GrowthQuest[]),milestones:milestones.data as {id:string;title:string;completed_at:string}[],window};
 }});
}
