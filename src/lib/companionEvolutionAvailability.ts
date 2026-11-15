import { COMPANION_EVOLUTION_WAIT_MESSAGE } from "./companionPreparationCopy";

export interface CompanionEvolutionAvailability {
  available: boolean;
  reason: string | null;
}

export const getEvolutionAvailabilityMessage = (reason?: string | null): string => {
  switch (reason) {
    case "cosmiq_cinema_disabled":
      return "Evolution is temporarily paused. Your XP and earned form are safe.";
    case "cosmiq_cinema_rollout_ineligible":
      return "Evolution is not available for this account yet. Your XP and earned form are safe.";
    case "companion_not_found":
      return "Your companion could not be found. Reopen the Companion page to refresh it.";
    default:
      return "Evolution availability could not be checked. Your progress is safe. Try again when connected.";
  }
};

export const getEvolutionFailureMessage = (code: string | null): string => {
  switch (code) {
    case "cosmiq_cinema_disabled":
    case "cosmiq_cinema_rollout_ineligible":
      return getEvolutionAvailabilityMessage(code);
    case "not_enough_xp":
      return "Your companion is not ready to evolve yet.";
    case "rate_limit_exceeded": // Older deployed workers persisted this alias.
    case "rate_limited":
      return "Evolution is on cooldown. Please try again in a little while.";
    case "premade_asset_unavailable":
      return "This companion form is not available yet. Your companion and progress are safe. Please check again later.";
    case "cinema_event_preparing":
      return COMPANION_EVOLUTION_WAIT_MESSAGE;
    default:
      return "Unable to evolve your companion. Please try again.";
  }
};

