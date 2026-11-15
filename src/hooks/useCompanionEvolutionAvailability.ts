import { useQuery } from "@tanstack/react-query";
import { fetchCompanionEvolutionAvailability } from "@/services/companionEvolutionAvailability";
import { getEvolutionAvailabilityMessage } from "@/lib/companionEvolutionAvailability";

export const useCompanionEvolutionAvailability = ({
  userId, companionId, claimedStage, enabled,
}: { userId?: string | null; companionId?: string | null; claimedStage?: number; enabled: boolean }) => {
  const shouldCheck = enabled && Boolean(userId && companionId);
  const query = useQuery({
    queryKey: ["companion-evolution-availability", userId, companionId, claimedStage],
    queryFn: fetchCompanionEvolutionAvailability,
    enabled: shouldCheck,
    staleTime: 30_000,
    retry: 1,
    refetchInterval: shouldCheck ? 60_000 : false,
    refetchOnWindowFocus: "always",
  });
  const status = !enabled ? "available"
    : query.isError || query.isPaused || !shouldCheck ? "unavailable"
    : !query.data ? "checking"
    : query.data.available ? "available" : "paused";
  return {
    status,
    message: status === "checking" ? "Checking evolution availability…"
      : getEvolutionAvailabilityMessage(status === "unavailable" ? null : query.data?.reason),
    isChecking: query.isFetching,
    refetch: query.refetch,
  };
};
