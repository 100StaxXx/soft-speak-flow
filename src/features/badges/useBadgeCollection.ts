import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { BadgeCollection } from '@/shared/badgeActivity';

type BadgeRpc=(name:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:{message:string}|null}>;
export function useBadgeCollection(){
 const {user}=useAuth(); const client=useQueryClient();
 const query=useQuery({queryKey:['badge-collection',user?.id],enabled:!!user,staleTime:60000,retry:1,queryFn:async()=>{
  const {data,error}=await supabase.functions.invoke('cosmiq-badges',{body:{}});
  if(error||!Array.isArray(data?.items))throw Error('Your collection could not refresh. Your earned badges are saved.');
  return data as BadgeCollection;
 }});
 async function act(action:string,payload:Record<string,unknown>){
  if(!user)throw Error('Please sign in.');
  const {data,error}=await (supabase.rpc as unknown as BadgeRpc)('cosmiq_badge_activity_action',{p_action:action,p_payload:payload});
  if(error)throw Error(error.message);
  await client.invalidateQueries({queryKey:['badge-collection',user.id]});
  return data;
 }
 return {...query,act};
}
