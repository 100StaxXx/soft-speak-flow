import { markEvolutionPresentedLocally, clearLocalEvolutionPresentationGuards } from "./evolutionPresentation";
import { beforeEach, describe, expect, it } from "vitest";
import type { Companion } from "@/hooks/useCompanion";
import type { PendingEvolutionReveal } from "@/contexts/EvolutionContext";
import { deriveCompanionDisplayState } from "./companionDisplayState";

const savedCompanion = (stage: number) => ({
  id: "companion-1", user_id: "user-1", current_stage: stage,
  current_xp: 18, current_image_url: `https://example.com/form-${stage}.png`,
  cached_creature_name: "Cindralis", core_element: "fire",
}) as Companion;

const display = (companion: Companion, pending: PendingEvolutionReveal | null, tutorial = false) =>
  deriveCompanionDisplayState({ companion, nextEvolutionXP: 40, progressToNext: 45,
    canEvolve: false, pendingEvolutionReveal: pending, forcePreHatchDisplay: tutorial });

describe("confirmed companion form stability", () => {
  beforeEach(() => { localStorage.clear(); clearLocalEvolutionPresentationGuards(); });
  it.each([1, 5, 13])("holds stage %i behind its unwatched cinematic without changing saved progress", stage => {
    const companion = savedCompanion(stage);
    const pending: PendingEvolutionReveal = {
      companionId: companion.id, evolutionId: `evo-${stage}`, previousStage: stage === 1 ? 0 : stage === 5 ? 1 : 5,
      newStage: stage, previousImageUrl: "https://example.com/old-form.png",
      newImageUrl: companion.current_image_url, status: "preparing",
    };
    for (const status of ["preparing", "ready"] as const) {
      const result = display(companion, { ...pending, status });
      expect(result.displayCompanion?.current_stage).toBe(pending.previousStage);
      expect(result.displayCompanion?.current_image_url).not.toBe(companion.current_image_url);
      expect(result.isPendingRevealDisplay).toBe(true);
      expect(companion.current_stage).toBe(stage);
      expect(companion.current_xp).toBe(18);
    }
    expect(display(companion, null, true).displayCompanion).toBe(companion);
    markEvolutionPresentedLocally(companion.user_id, pending.evolutionId!);
    expect(display(companion, pending).displayCompanion).toBe(companion);
    expect(display({...companion, pending_reveal: pending}, null).displayCompanion?.current_stage).toBe(stage);
  });

  it("holds the egg on reload before the global reveal listener hydrates", () => {
    const companion = savedCompanion(1);
    const pending: PendingEvolutionReveal = { status:"preparing", companionId:companion.id,
      evolutionId:"new-hatch", previousStage:0, newStage:1, previousImageUrl:"egg.png", newImageUrl:companion.current_image_url };
    const result=display({...companion,pending_reveal:pending,launcher_image_url:"new-launcher.png"},null);
    expect(result.displayCompanion?.current_stage).toBe(0);
    expect(result.displayCompanion?.launcher_image_url).toBeNull();
    expect(result.isPendingRevealDisplay).toBe(true);
  });

  it("still shows a real unhatched egg and never promotes it from a pending video", () => {
    const egg = savedCompanion(0);
    const result = display(egg, { status: "ready", companionId: egg.id, previousStage: 0,
      newStage: 1, previousImageUrl: egg.current_image_url, newImageUrl: "https://example.com/hatchling.png" }, true);
    expect(result.displayCompanion?.current_stage).toBe(0);
    expect(result.isPreHatchDisplay).toBe(true);
    expect(result.isPendingRevealDisplay).toBe(false);
  });

  it("ignores another companion's pending movie", () => {
    const companion = savedCompanion(1);
    const result = display(companion, { status: "ready", companionId: "other-companion", previousStage: 0,
      newStage: 1, previousImageUrl: "egg.png", newImageUrl: "other.png" });
    expect(result.displayCompanion).toBe(companion);
    expect(result.isPendingRevealDisplay).toBe(false);
  });
});
