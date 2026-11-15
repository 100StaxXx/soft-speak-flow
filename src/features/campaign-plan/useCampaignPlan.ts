import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import type {SupabaseClient} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import {useAuth} from '@/hooks/useAuth';
import {useLocalDay} from '@/hooks/useLocalDay';
import {validateCampaignPlan,type CampaignPlan} from './model';
const db=supabase as SupabaseClient;
export function useCampaignPlan(epicId:string){
 const {user}=useAuth(),date=useLocalDay(true),client=useQueryClient(),key=['campaign-plan',user?.id,epicId,date];
 const query=useQuery({queryKey:key,enabled:!!user,queryFn:async()=>{
  const [p,r]=await Promise.all([db.from('cosmiq_campaign_plans').select('plan').eq('epic_id',epicId).eq('user_id',user!.id).maybeSingle(),db.from('cosmiq_campaign_reflections').select('*').eq('epic_id',epicId).eq('user_id',user!.id).order('local_date',{ascending:false}).limit(7)]);
  if(p.error||r.error)throw Error('Campaign details could not load.');
  return {plan:p.data?.plan as CampaignPlan|undefined,reflections:r.data as {local_date:string;answer:string;skipped:boolean;measured_value:number|null}[]};
 }});
 const refresh=()=>client.invalidateQueries({queryKey:['campaign-plan',user?.id,epicId]});
 const save=useMutation({mutationFn:async(plan:CampaignPlan)=>{if(!user)throw Error('Sign in to save.');validateCampaignPlan(plan);const {error}=await db.from('cosmiq_campaign_plans').upsert({epic_id:epicId,user_id:user.id,plan,updated_at:new Date().toISOString()});if(error)throw Error('Your plan could not save. Your draft is still here.');},onSuccess:refresh});
 const reflect=useMutation({mutationFn:async({answer,value,skip=false}:{answer:string;value:number|null;skip?:boolean})=>{if(!user)throw Error('Sign in to save.');const {error}=await db.rpc('save_cosmiq_campaign_reflection',{p_epic:epicId,p_date:date,p_answer:answer,p_value:value,p_skip:skip});if(error)throw Error('Your answer could not save. Please try again.');},onSuccess:refresh});
 return {...query,date,recentFeedback:query.data?.reflections ?? [],plan:query.data?.plan,today:query.data?.reflections.find(r=>r.local_date===date),save:save.mutateAsync,reflect:reflect.mutateAsync,isSaving:save.isPending||reflect.isPending};
}
