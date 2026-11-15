import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { SeasonalArc } from '@/shared/seasonalEpisodes';
import { useStoryImage } from './useStorybook';

export function useArcArtwork(arc?: SeasonalArc, allowGeneration=false) {
  const { user } = useAuth();
  const art = useQuery({
    queryKey: ['cosmiq-arc-art', user?.id, arc?.id,allowGeneration], enabled: !!user && !!arc && allowGeneration,
    staleTime: Infinity, retry: false,
    refetchInterval: query => query.state.data?.status === 'generating' ? 10_000 : false,
    queryFn: async () => {
      const { data: stored, error } = await (supabase as SupabaseClient).from('cosmiq_seasonal_arcs')
        .select('cover_image_path,cover_status,cover_started_at').eq('id', arc!.id).eq('user_id', user!.id).single();
      if (error) throw error;
      if (stored.cover_image_path) return { status: 'ready', image_path: stored.cover_image_path as string };
      // Another device may already be generating the cover. Poll storage instead of starting another paid request.
      if (stored.cover_status === 'generating' && Date.now() - Date.parse(stored.cover_started_at) < 10 * 60_000) return { status: 'generating', image_path: null };
      const { data, error: invokeError } = await supabase.functions.invoke('cosmiq-arc-art', { body: { arc_id: arc!.id }, signal: AbortSignal.timeout(180_000) });
      if (invokeError || !data?.status) throw new Error('Seasonal artwork is unavailable.');
      return data as { status: string; image_path: string | null };
    },
  });
  const image = useStoryImage(art.data?.image_path || arc?.cover_image_path);
  return { imageUrl: image.data, isLoading: (allowGeneration && art.isLoading) || art.data?.status === 'generating' || (!!art.data?.image_path && image.isLoading),
    isError: art.isError || image.isError, retry: () => image.isError ? image.refetch() : art.refetch() };
}
