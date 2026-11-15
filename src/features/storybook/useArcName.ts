import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { SeasonalArc } from '@/shared/seasonalEpisodes';
export async function generateArcName(arcId: string, input?: { setting: string; intention: string }) {
  const { data, error } = await supabase.functions.invoke('cosmiq-arc-name', {
    body: { arc_id: arcId, mode: input ? 'preview' : 'automatic', ...input }, signal: AbortSignal.timeout(60000),
  });
  if (error || !data || !['ready','preview','generating','changed'].includes(data.status)) throw new Error('Your arc name could not be created. Try again or type your own.');
  if (['ready','preview'].includes(data.status) && (typeof data.title !== 'string' || !data.title.trim())) throw new Error('No arc name was returned. Try again.');
  return data as { status: string; title?: string };
}
export function useArcName(arc: SeasonalArc | undefined, consent: boolean) {
  const { user } = useAuth(), client = useQueryClient();
  return useQuery({queryKey:['cosmiq-arc-name',user?.id,arc?.id],enabled:!!user && !!arc && !arc.journey_title && consent,
    staleTime:Infinity,retry:false,refetchOnWindowFocus:false,
    refetchInterval:q=>q.state.data?.status === 'generating' ? 15000 : false,
    queryFn:async()=>{
      const result=await generateArcName(arc!.id);
      if (result.status === 'ready' || result.status === 'changed') await client.invalidateQueries({queryKey:['cosmiq-storybook',user?.id]});
      return result;
    },
  });
}
