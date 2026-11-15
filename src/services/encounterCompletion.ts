import { supabase } from '@/integrations/supabase/client';
export interface EncounterCompletionInput {
  encounterId: string; accuracy: number; phasesCompleted: number; usedTiltControls: boolean; resisted?: boolean;
}
export interface EncounterCompletionReceipt {
  result: 'perfect' | 'good' | 'fail'; xpAwarded: number; xpCapApplied: boolean; resisted: boolean | null;
}
// The RPC contract is kept here until generated DB types include this additive migration.
export async function persistEncounterCompletion(input: EncounterCompletionInput): Promise<EncounterCompletionReceipt> {
  const rpc = supabase.rpc.bind(supabase) as unknown as (name: 'complete_cosmiq_encounter', args: Record<string, unknown>) => Promise<{ data: EncounterCompletionReceipt | null; error: { message: string } | null }>;
  const { data, error } = await rpc('complete_cosmiq_encounter', {
    p_encounter_id: input.encounterId, p_accuracy: Math.round(input.accuracy), p_phases: input.phasesCompleted,
    p_used_tilt: input.usedTiltControls, p_resisted: input.resisted ?? null,
    p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('No completion receipt returned');
  return data;
}
