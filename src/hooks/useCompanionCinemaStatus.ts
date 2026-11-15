import {useQuery} from '@tanstack/react-query';
import {supabase} from '@/integrations/supabase/client';
export function useCompanionCinemaStatus(userId?:string,companionId?:string,boundary?:number|null,enabled=true){
  return useQuery({
    queryKey:['companion-cinema-status',userId,companionId,boundary],
    enabled:enabled&&!!userId&&!!companionId&&boundary!=null,
    staleTime:10000,refetchInterval:15000,refetchIntervalInBackground:false,
    queryFn:async()=>{
      const {data,error}=await supabase.rpc('get_companion_cinema_statuses',{p_companion_id:companionId!});
      if(error)throw error;
      return data?.find(event=>event.event_type==='evolution'&&event.boundary_level===boundary)?.status??null;
    },
  });
}
