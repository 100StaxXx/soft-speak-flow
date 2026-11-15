import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useTaskMutations } from '@/hooks/useTaskMutations';
import { format } from 'date-fns';

/** Resolve the actual occurrence, including recurring quests, under the signed-in owner. */
export function useFocusQuest(taskId?: string | null) {
  const { user } = useAuth(), cache = useQueryClient();
  const query = useQuery({
    queryKey: ['focus-quest', user?.id, taskId], enabled: Boolean(user?.id && taskId),
    queryFn: async () => {
      const { data, error } = await supabase.from('daily_tasks')
        .select('id,task_text,task_date,completed,xp_reward,estimated_duration').eq('user_id', user!.id).eq('id', taskId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const { toggleTaskAsync, isToggling } = useTaskMutations(query.data?.task_date ?? format(new Date(), 'yyyy-MM-dd'));
  return { ...query, isCompleting: isToggling, complete: async () => {
    if (!query.data || query.data.completed || isToggling) return;
    await toggleTaskAsync({ taskId: query.data.id, completed: true, xpReward: query.data.xp_reward });
    await cache.invalidateQueries({ queryKey: ['focus-quest', user?.id, taskId] });
  } };
}
