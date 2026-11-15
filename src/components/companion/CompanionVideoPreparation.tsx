import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useCompanion, requestCompanionAnimationPrewarm } from "@/hooks/useCompanion";
import { supabase } from "@/integrations/supabase/client";
import { useAccessState } from "@/hooks/useAccessState";
import { getCurrentVisualStageBoundaryLevel } from "@/config/progression";
import { COMPANION_VIDEO_CATEGORIES, WELLBEING_PROMPT_VERSION } from "@/shared/companionWellbeing";
import { companionVideoQueryKey } from "@/lib/companionVideoQueries";
import { requestWellbeingClip, type WellbeingClip } from "@/services/companionWellbeingVideo";

/** Mounted globally: preparation never depends on opening the companion tab.
 * Existing accounts are handled on their next app visit. The server owns the
 * unique appearance/category key, access checks and paid-generation limits.
 */
export function CompanionVideoPreparation() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { companion } = useCompanion();
  const { accessState, isLoading } = useAccessState();
  const isEgg = companion?.current_stage === 0;
  // Retry idempotent preparation while the hidden hatch portrait is still being
  // generated. This also resumes preparation after closing/reopening the app.
  const { data: hatchPortrait } = useQuery({
    queryKey: ["companion-tutorial-hatch-portrait", user?.id, companion?.id],
    enabled: Boolean(user && companion && isEgg && !isLoading && accessState.has_access),
    queryFn: async ({ signal }) => {
      await requestCompanionAnimationPrewarm({ companionId: companion!.id, stage: 1 });
      signal.throwIfAborted();
      const { data, error } = await supabase.from("companion_evolutions")
        .select("image_url").eq("companion_id", companion!.id).eq("stage", 1).maybeSingle();
      signal.throwIfAborted();
      if (error) throw error;
      return data?.image_url ?? null;
    },
    refetchInterval: (query) => query.state.data ? false : 15_000,
    staleTime: 60_000,
  });
  const stage = isEgg ? 1 : getCurrentVisualStageBoundaryLevel(companion?.current_stage ?? 0);
  const sourceImageUrl = isEgg ? hatchPortrait ?? "" : companion?.current_image_url ?? "";
  useQuery({
    queryKey: ["companion-video-preparation", WELLBEING_PROMPT_VERSION, user?.id, companion?.id, stage, sourceImageUrl],
    enabled: Boolean(user && companion && stage > 0 && sourceImageUrl && !isLoading && accessState.has_access),
    queryFn: async ({ signal }) => {
      // Reserve the reveal's three moments before optional actions reach the daily cap.
      const required = ['focus_settle', 'focus_idle', 'idle_greet'] as const;
      const prepare = async (category: typeof COMPANION_VIDEO_CATEGORIES[number]) => {
        signal.throwIfAborted();
        const clip = await requestWellbeingClip({ action: "prepare", companionId: companion!.id, category, stage, sourceImageUrl });
        // A completed request may belong to a session that has since left.
        signal.throwIfAborted();
        queryClient.setQueryData<WellbeingClip>(
          companionVideoQueryKey(user!.id, companion!.id, stage, sourceImageUrl, category),
          // A slower preparation response must not replace an already-ready status.
          (previous) => previous?.status === "succeeded" && clip.status !== "succeeded" ? previous : clip,
        );
        return clip;
      };
      const first = await Promise.allSettled(required.map(prepare));
      // Do not start the optional batch after the account/appearance changes
      // or this observer leaves. Already submitted durable jobs can still finish.
      signal.throwIfAborted();
      const rest = await Promise.allSettled(COMPANION_VIDEO_CATEGORIES.filter(category => !required.includes(category as typeof required[number])).map(prepare));
      const results = [...first, ...rest];
      // A temporary connection failure should not permanently suppress prewarming.
      // Repeating prepare only looks up the same durable jobs; it never retries paid failures.
      const failure = results.find((result) => result.status === "rejected");
      if (failure?.status === "rejected") throw failure.reason;
      // A successful HTTP response can still mean the hatch portrait isn't
      // available yet. Keep that handoff alive instead of caching it as done.
      // Queued, ready and failed jobs already exist durably; prepare never
      // retries their provider generation, and we do not issue a retry action.
      return results.every(result => result.status === "fulfilled" &&
        !["awaiting_portrait", "not_generated"].includes(result.value.status));
    },
    refetchInterval: query => query.state.data === false ? 15_000 : false,
    refetchIntervalInBackground: false,
    staleTime: 15 * 60_000,
    gcTime: 30 * 60_000,
    retry: 1,
    retryDelay: 60_000,
  });
  return null;
}
