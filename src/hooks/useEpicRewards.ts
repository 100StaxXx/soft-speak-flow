/**
 * Hook for managing epic completion rewards
 * Handles fetching and atomically equipping earned cosmetics
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/components/ui/sonner";
import type { UserEpicReward, EquippedRewards } from "@/types/epicRewards";

export const useEpicRewards = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch user's unlocked rewards, including older or disabled catalog items.
  const { data: userRewards = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['user-epic-rewards', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from('user_epic_rewards')
        .select('*, epic_rewards(*)')
        .eq('user_id', user.id)
        .order('unlocked_at', { ascending: false });
      
      if (error) throw error;
      return data as UserEpicReward[];
    },
    enabled: !!user?.id,
  });

  // Get equipped rewards by type
  const equippedRewards: EquippedRewards = {
    background: userRewards.find(r => r.is_equipped && r.epic_rewards?.reward_type === 'background') || null,
    frame: userRewards.find(r => r.is_equipped && r.epic_rewards?.reward_type === 'frame') || null,
    effect: userRewards.find(r => r.is_equipped && r.epic_rewards?.reward_type === 'effect') || null,
  };

  // Equip/unequip reward mutation
  const equipMutation = useMutation({
    mutationFn: async ({ rewardId, equip }: { rewardId: string; equip: boolean }) => {
      if (!user?.id) throw new Error('Not authenticated');
      
      const reward = userRewards.find(r => r.reward_id === rewardId);
      if (!reward) throw new Error('Reward not found');
      
      if (equip && reward.epic_rewards?.reward_type === 'artifact') throw new Error('Artifacts are keepsakes');
      const { error } = await supabase.rpc('set_equipped_collection_reward', {
        p_reward_id: rewardId, p_equip: equip,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-epic-rewards'] });
    },
    onError: (error) => {
      console.error('Failed to equip reward:', error);
      toast.error('Failed to update equipped item');
    },
  });

  return {
    userRewards, equippedRewards, isLoading, isError, retry: refetch,
    equipReward: equipMutation.mutate,
    isEquipping: equipMutation.isPending,
  };
};
