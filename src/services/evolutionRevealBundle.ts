import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** The completed transformation gates the reveal; optional idle/focus clips do not. */
export async function isEvolutionRevealBundleReady(evolutionId: string): Promise<boolean> {
  try {
    const { data, error } = await (supabase as SupabaseClient).rpc("get_evolution_reveal_readiness", {
      p_evolution_id: evolutionId,
    }).abortSignal(AbortSignal.timeout(10_000));
    return !error && data?.ready === true;
  } catch { return false; }
}
