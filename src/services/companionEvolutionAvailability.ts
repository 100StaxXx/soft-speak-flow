import { supabase } from "@/integrations/supabase/client";
import { getEvolutionAvailabilityMessage, type CompanionEvolutionAvailability } from "@/lib/companionEvolutionAvailability";

// A dedicated endpoint is essential: older mutation endpoints ignore unknown
// action fields, which would make a status probe accidentally start evolution.
export const fetchCompanionEvolutionAvailability = async (): Promise<CompanionEvolutionAvailability> => {
  const { data, error } = await supabase.functions.invoke("get-companion-evolution-status", { body: {} });
  if (error || !data || typeof data.available !== "boolean") {
    throw new Error(getEvolutionAvailabilityMessage());
  }
  return { available: data.available, reason: typeof data.reason === "string" ? data.reason : null };
};

export const requireCompanionEvolutionAvailable = async (): Promise<void> => {
  const availability = await fetchCompanionEvolutionAvailability();
  if (!availability.available) throw new Error(getEvolutionAvailabilityMessage(availability.reason));
};

