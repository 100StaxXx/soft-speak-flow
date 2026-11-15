import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMainTabVisibility } from "@/contexts/MainTabVisibilityContext";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/components/ui/sonner";
import {
  commandJointCampaign,
  getJointCampaign,
  type JointAction,
} from "./api";

export function useJointCampaign(epicId: string, enabled: boolean) {
  const { user } = useAuth();
  const { isTabActive } = useMainTabVisibility();
  const visible = enabled && isTabActive;
  const client = useQueryClient();
  const key = ["cosmiq-joint-campaign", epicId, user?.id];
  const query = useQuery({
    queryKey: key,
    queryFn: () => getJointCampaign(epicId),
    enabled: visible && !!user,
    staleTime: 15_000,
    refetchInterval: visible ? 30_000 : false,
    refetchIntervalInBackground: false,
    retry: 1,
  });
  const mutation = useMutation({
    onMutate: () => client.cancelQueries({ queryKey: key }),
    mutationFn: ({
      action,
      details,
    }: {
      action: JointAction;
      details?: Record<string, unknown>;
    }) => commandJointCampaign(epicId, action, details),
    onSuccess: (data, { action }) => {
      const previous =
        client.getQueryData<Awaited<ReturnType<typeof getJointCampaign>>>(key);
      client.setQueryData(key, data);
      void client.invalidateQueries({ queryKey: ["epics"] });
      void client.invalidateQueries({ queryKey: ["milestones", epicId] });
      void client.invalidateQueries({
        queryKey: ["shared-campaign-path-markers", epicId],
      });
      if (
        data?.milestones.some(
          (m) =>
            m.celebrated_at &&
            !previous?.milestones.find((old) => old.id === m.id)?.celebrated_at,
        )
      )
        toast.success("Milestone reached together!", {
          description: "Everyone’s contribution made this possible.",
        });
      else if (action === "accept") toast.success("Added to your milestones");
      else if (action === "leave")
        toast.success("You left the group. Your completed work is saved.");
      else if (action === "encourage") toast.success("Encouragement shared");
    },
    onError: (error: Error) => toast.error(error.message),
    retry: false,
  });
  return { ...query, mutation, userId: user?.id };
}
