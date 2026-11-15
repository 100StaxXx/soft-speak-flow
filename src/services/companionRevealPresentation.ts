import type { Companion } from "@/hooks/useCompanion";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentVisualStageBoundaryLevel } from "@/config/progression";
import { wasEvolutionPresentedLocally } from "@/lib/evolutionPresentation";
import { getUniversalEggAssetUrl } from "@/lib/companionAssetResolver";

// Read presentation state before exposing a newly claimed form, including after reload.
// A failed read retries through the companion query instead of flashing the final art.
export async function loadCompanionRevealPresentation(companion: Companion | null): Promise<Companion | null> {
  if (!companion || companion.current_stage <= 0) return companion;
  const { data: evolution, error } = await supabase.from("companion_evolutions")
    .select("id, stage, image_url, animation_presented_at, animation_status, animation_video_url, evolved_at")
    .eq("companion_id", companion.id).eq("stage", companion.current_stage).maybeSingle();
  if (error) throw error;
  const evolvedAt = evolution?.evolved_at ? Date.parse(evolution.evolved_at) : NaN;
  const recentEvolution = Number.isFinite(evolvedAt) && Date.now() - evolvedAt < 24 * 60 * 60 * 1000;
  if (!evolution?.id || evolution.stage !== companion.current_stage || evolution.animation_presented_at
    || wasEvolutionPresentedLocally(companion.user_id, evolution.id)
    || (!evolution.animation_status && !evolution.animation_video_url && !recentEvolution)) {
    return { ...companion, pending_reveal: null };
  }
  const previousStage = getCurrentVisualStageBoundaryLevel(companion.current_stage - 1);
  let previousImageUrl = getUniversalEggAssetUrl(companion.core_element || "fire");
  if (previousStage > 0) {
    const { data: previous, error: previousError } = await supabase.from("companion_evolutions")
      .select("image_url").eq("companion_id", companion.id).eq("stage", previousStage).maybeSingle();
    if (previousError) throw previousError;
    previousImageUrl = previous?.image_url || companion.initial_image_url || previousImageUrl;
  }
  // Recheck after the read: the cinematic may have finished while it was in flight.
  if (wasEvolutionPresentedLocally(companion.user_id, evolution.id)) return { ...companion, pending_reveal: null };
  return { ...companion, pending_reveal: {
    status: "preparing", evolutionId: evolution.id, companionId: companion.id,
    previousStage, newStage: companion.current_stage, previousImageUrl,
    newImageUrl: evolution.image_url || companion.current_image_url,
    animationVideoUrl: evolution.animation_video_url,
    presetId: companion.preset_id, element: companion.core_element,
  } };
}
