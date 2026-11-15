import { wasEvolutionPresentedLocally } from "@/lib/evolutionPresentation";
import {
  getProgressionThreshold,
  resolveProgressionLevelFromXp,
} from "@/config/progression";
import type { PendingEvolutionReveal } from "@/contexts/EvolutionContext";
import type { Companion } from "@/hooks/useCompanion";
import { getUniversalEggAssetUrl } from "@/lib/companionAssetResolver";
import { getBundledCompanionImageFocalPoint } from "@/lib/companionImageFocal";

export interface CompanionDisplayStateInput {
  companion: Companion | null | undefined;
  nextEvolutionXP: number | null;
  progressToNext: number;
  canEvolve: boolean;
  forcePreHatchDisplay?: boolean;
  pendingEvolutionReveal?: PendingEvolutionReveal | null;
}

export interface CompanionDisplayState {
  displayCompanion: Companion | null;
  displayNextEvolutionXP: number;
  displayProgressToNext: number;
  displayCanEvolve: boolean;
  isPreHatchDisplay: boolean;
  isPendingRevealDisplay: boolean;
}

const STAGE_ZERO = 0;
const LEVEL_ONE_THRESHOLD = getProgressionThreshold(1) ?? 10;

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));

const resolvePreHatchEggImageUrl = (companion: Companion): string =>
  getUniversalEggAssetUrl(companion.core_element || "fire");

const buildPreHatchCompanionSnapshot = (companion: Companion): Companion => {
  const eggImageUrl = resolvePreHatchEggImageUrl(companion);
  const eggImageFocal = getBundledCompanionImageFocalPoint(eggImageUrl);

  return {
    ...companion,
    current_stage: STAGE_ZERO,
    current_image_url: eggImageUrl,
    current_image_focal_x:
      companion.initial_image_focal_x ??
      eggImageFocal?.x ??
      companion.current_image_focal_x ??
      null,
    current_image_focal_y:
      companion.initial_image_focal_y ??
      eggImageFocal?.y ??
      companion.current_image_focal_y ??
      null,
    cached_creature_name: null,
  };
};

export const deriveCompanionDisplayState = ({
  companion,
  nextEvolutionXP,
  progressToNext,
  canEvolve,
  forcePreHatchDisplay = false,
  pendingEvolutionReveal = null,
}: CompanionDisplayStateInput): CompanionDisplayState => {
  pendingEvolutionReveal = pendingEvolutionReveal ?? companion?.pending_reveal ?? null;
  if (companion && pendingEvolutionReveal?.evolutionId &&
    wasEvolutionPresentedLocally(companion.user_id, pendingEvolutionReveal.evolutionId)) pendingEvolutionReveal = null;
  if (
    companion &&
    pendingEvolutionReveal &&
    pendingEvolutionReveal.companionId === companion.id &&
    pendingEvolutionReveal.newStage === companion.current_stage
  ) {
    const previous = pendingEvolutionReveal.previousStage === STAGE_ZERO
      ? buildPreHatchCompanionSnapshot(companion)
      : { ...companion, current_stage: pendingEvolutionReveal.previousStage,
          current_image_url: pendingEvolutionReveal.previousImageUrl,
          current_image_focal_x: null, current_image_focal_y: null, cached_creature_name: null };
    return {
      displayCompanion: { ...previous, launcher_image_url: null, launcher_image_source_url: null,
        launcher_image_focal_x: null, launcher_image_focal_y: null,
        dormant_image_url: null, neglected_image_url: null },
      displayNextEvolutionXP: nextEvolutionXP ?? 0,
      displayProgressToNext: progressToNext,
      displayCanEvolve: true,
      isPreHatchDisplay: previous.current_stage === STAGE_ZERO,
      isPendingRevealDisplay: true,
    };
  }

  // An old tutorial checkpoint must never turn an already-hatched companion
  // back into an egg. The egg belongs only to an actual stage-zero record.
  if (!companion || !forcePreHatchDisplay || companion.current_stage > STAGE_ZERO) {
    return {
      displayCompanion: companion ?? null,
      displayNextEvolutionXP: nextEvolutionXP ?? 0,
      displayProgressToNext: progressToNext,
      displayCanEvolve: canEvolve,
      isPreHatchDisplay: false,
      isPendingRevealDisplay: false,
    };
  }

  const displayCompanion = buildPreHatchCompanionSnapshot(companion);
  const stageProgressRange = Math.max(LEVEL_ONE_THRESHOLD, 1);
  const displayProgressToNext = clampPercent(
    (Math.max(displayCompanion.current_xp, 0) / stageProgressRange) * 100,
  );

  return {
    displayCompanion,
    displayNextEvolutionXP: LEVEL_ONE_THRESHOLD,
    displayProgressToNext,
    displayCanEvolve: resolveProgressionLevelFromXp(displayCompanion.current_xp, displayCompanion) > STAGE_ZERO,
    isPreHatchDisplay: true,
    isPendingRevealDisplay: false,
  };
};
