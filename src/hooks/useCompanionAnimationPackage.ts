import { useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { animationPackageClip, animationVisualStage, parseAnimationPackage, type CompanionAnimationPackage } from "@/shared/companionAnimationPackage";

type AnimationCompanion = {
  id: string; user_id: string; current_image_url?: string | null; current_stage: number;
} | null | undefined;

export function useCompanionAnimationPackage(companion: AnimationCompanion, enabled: boolean) {
  return useCompanionAnimationPackageState(companion, enabled).clip;
}

/** Distinguish an unresolved first lookup from a confirmed static/legacy fallback. */
export function useCompanionAnimationPackageState(companion: AnimationCompanion, enabled: boolean) {
  const source = companion?.current_image_url ?? "";
  const stage = animationVisualStage(companion?.current_stage ?? 0);
  const query = useQuery({
    queryKey: ["companion-animation-package", companion?.user_id, companion?.id, source, stage],
    enabled: enabled && Boolean(companion?.id && source && stage),
    staleTime: 60_000, gcTime: 10 * 60_000, refetchInterval: enabled ? 60_000 : false,
    retry: false, refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      // Read-only, owner-scoped RPC. Missing deployment/offline never alters auth or queues paid work.
      const db = supabase as SupabaseClient;
      const { data, error } = await db.rpc("get_companion_animation_package", { p_companion_id: companion!.id })
        .abortSignal(AbortSignal.any([signal, AbortSignal.timeout(10_000)]));
      if (error) throw error;
      if (data == null) return null;
      const pack = parseAnimationPackage(data, { sourceImageUrl: source, stage,
        storageOrigin: new URL(import.meta.env.VITE_SUPABASE_URL).origin, userId: companion!.user_id });
      // Malformed updates are failures, not revocations: retain a known-good
      // cached package instead of discarding it because a replacement is bad.
      if (!pack) throw new Error("Animation package validation failed");
      return pack;
    },
  });
  // Pin a valid package for this mounted appearance, including app background/resume.
  // Disabling network/playback must not change the chosen visual assets.
  // A successful null response is a deliberate revocation. Network failures keep cached data.
  const pinned = useRef<{ key: string; pack: CompanionAnimationPackage } | null>(null);
  const key = `${companion?.user_id}:${companion?.id}:${stage}:${source}`;
  if (pinned.current?.key !== key || query.data === null) pinned.current = null;
  if (!pinned.current && query.data) pinned.current = { key, pack: query.data };
  const pack = pinned.current?.pack ?? null;
  const clip = useMemo(() => pack ? animationPackageClip(pack) : null, [pack]);
  // A paused offline query must not hide the available portrait indefinitely.
  const isResolving = !clip && enabled && Boolean(companion?.id && source && stage)
    && query.isPending && query.fetchStatus === "fetching";
  return { clip, isResolving };
}
