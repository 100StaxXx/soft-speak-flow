import { readCompletionDrafts, removeCompletionDraft } from '@/services/encounterCompletionDrafts';
import { persistEncounterCompletion, type EncounterCompletionInput } from '@/services/encounterCompletion';
import { useState, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useCompanion } from '@/hooks/useCompanion';
import { 
  Adversary, 
  AstralEncounter, 
  AdversaryEssence, 
  CosmicCodexEntry,
  TriggerType,
  AdversaryTheme,
  AdversaryTier,
  MiniGameType,
  THEME_STAT_MAP,
  TIER_CONFIG
} from '@/types/astralEncounters';
import { 
  generateAdversary, 
  getResultFromAccuracy 
} from '@/utils/adversaryGenerator';
import { isMacSession } from '@/utils/platformTargets';
import { toast } from "@/components/ui/sonner";
import { useLivingCompanionSafe } from '@/hooks/useLivingCompanion';

export type EncounterTriggerReason =
  | 'not_authenticated'
  | 'companion_not_ready'
  | 'trigger_in_progress'
  | 'unsupported_platform'
  | 'pending_lookup_failed'
  | 'start_failed'
  | 'different_pending'
  | 'save_pending';

export interface EncounterTriggerResult {
  ok: boolean;
  started: boolean;
  resumed: boolean;
  reason?: EncounterTriggerReason;
}

export interface EncounterCompletionResult {
  result: ReturnType<typeof getResultFromAccuracy>;
  xpAwarded: number;
  xpCapApplied: boolean;
  resisted?: boolean | null;
}

const RECENT_ADVERSARY_HISTORY_LIMIT = 10;
const RECENT_MINIGAME_HISTORY_LIMIT = 2;
const UNSUPPORTED_PLATFORM_ERROR_CODE = 'unsupported_platform';
const VALID_MINI_GAME_TYPES = new Set<MiniGameType>([
  'word_rush', 'word_connect', 'number_merge',
  'energy_beam',
  'tap_sequence',
  'astral_frequency',
  'eclipse_timing',
  'starfall_dodge',
  'soul_serpent',
  'orb_match',
  'galactic_match',
  'cosmiq_grid',
  'stellar_flow',
]);

type EncounterUnsupportedPlatformError = Error & {
  code: typeof UNSUPPORTED_PLATFORM_ERROR_CODE;
};

const createUnsupportedPlatformError = (): EncounterUnsupportedPlatformError =>
  Object.assign(new Error('Astral Encounters are only available on iPhone and iPad.'), {
    code: UNSUPPORTED_PLATFORM_ERROR_CODE as typeof UNSUPPORTED_PLATFORM_ERROR_CODE,
  });

const isUnsupportedPlatformError = (error: unknown): error is EncounterUnsupportedPlatformError => {
  if (!error || typeof error !== 'object') {
    return false;
  }

  return (error as { code?: string }).code === UNSUPPORTED_PLATFORM_ERROR_CODE;
};

export const useAstralEncounters = () => {
  const { user } = useAuth();
  const { companion } = useCompanion();
  const queryClient = useQueryClient();

  // Living companion reaction system - safe hook returns no-op when outside provider
  const { triggerResistVictory } = useLivingCompanionSafe();

  const throwIfSupabaseError = useCallback((error: { message: string } | null, context: string) => {
    if (error) {
      throw new Error(`${context}: ${error.message}`);
    }
  }, []);

  const isDuplicateActiveEncounterError = useCallback((error: unknown) => {
    if (!error || typeof error !== 'object') return false;

    const maybeError = error as { code?: string; message?: string };
    const code = maybeError.code ?? '';
    const message = maybeError.message ?? '';

    return code === '23505' || message.includes('idx_astral_encounters_one_active_per_user');
  }, []);
  
  const [activeEncounter, setActiveEncounter] = useState<{
    encounter: AstralEncounter;
    adversary: Adversary;
    questInterval?: number;
  } | null>(null);
  const [showEncounterModal, setShowEncounterModal] = useState(false);
  const [isTriggeringEncounter, setIsTriggeringEncounter] = useState(false);
  const triggerInProgressRef = useRef(false);

  // Fetch user's encounter history
  const { data: encounters, isLoading: encountersLoading } = useQuery({
    queryKey: ['astral-encounters', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('astral_encounters')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      return data as AstralEncounter[];
    },
    enabled: !!user?.id,
  });

  // Fetch collected essences
  const { data: essences, isLoading: essencesLoading } = useQuery({
    queryKey: ['adversary-essences', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('adversary_essences')
        .select('*')
        .eq('user_id', user.id)
        .order('absorbed_at', { ascending: false });
      
      if (error) throw error;
      return data as AdversaryEssence[];
    },
    enabled: !!user?.id,
  });

  // Fetch cosmic codex entries
  const { data: codexEntries, isLoading: codexLoading } = useQuery({
    queryKey: ['cosmic-codex', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('cosmic_codex_entries')
        .select('*')
        .eq('user_id', user.id)
        .order('times_defeated', { ascending: false });
      
      if (error) throw error;
      return data as CosmicCodexEntry[];
    },
    enabled: !!user?.id,
  });

  // Calculate total stat boosts from essences
  const totalStatBoosts = essences?.reduce(
    (acc, essence) => {
      const statType = essence.stat_type as 'mind' | 'body' | 'soul';
      acc[statType] = (acc[statType] || 0) + essence.stat_boost;
      return acc;
    },
    { mind: 0, body: 0, soul: 0 }
  ) || { mind: 0, body: 0, soul: 0 };

  // Start a new encounter
  const startEncounterMutation = useMutation({
    mutationFn: async (params: {
      triggerType: TriggerType;
      triggerSourceId?: string;
      epicProgress?: number;
      epicCategory?: string;
      questInterval?: number;
    }) => {
      if (!user?.id || !companion?.id) {
        throw new Error('User or companion not found');
      }

      if (isMacSession()) {
        throw createUnsupportedPlatformError();
      }

      // Read history before selecting: a cold/stale query cache must not repeat the last game.
      const { data: recentHistory, error: historyError } = await supabase.from('astral_encounters')
        .select('adversary_name, adversary_theme, mini_game_type').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10);
      if (historyError) throw historyError;
      const recentAdversaryNames = Array.from(
        new Set(
          (recentHistory ?? [])
            .slice(0, RECENT_ADVERSARY_HISTORY_LIMIT)
            .map((encounter) => encounter.adversary_name?.trim())
            .filter((name): name is string => Boolean(name)),
        ),
      );
      const recentMiniGames = (recentHistory ?? [])
        .map((encounter) => encounter.mini_game_type)
        .filter((gameType): gameType is MiniGameType => VALID_MINI_GAME_TYPES.has(gameType as MiniGameType))
        .slice(0, RECENT_MINIGAME_HISTORY_LIMIT);

      const adversary = generateAdversary(
        params.triggerType,
        params.epicProgress,
        params.epicCategory,
        undefined,
        {
          avoidNames: recentAdversaryNames,
          recentMiniGames,
          recentThemes: (recentHistory ?? []).map(encounter => encounter.adversary_theme),
        },
      );

      const { data, error } = await supabase
        .from('astral_encounters')
        .insert({
          user_id: user.id,
          companion_id: companion.id,
          adversary_name: adversary.name,
          adversary_theme: adversary.theme,
          adversary_tier: adversary.tier,
          adversary_lore: adversary.lore,
          mini_game_type: adversary.miniGameType,
          trigger_type: params.triggerType,
          trigger_source_id: params.triggerSourceId || null,
          total_phases: adversary.phases,
        })
        .select()
        .single();

      if (error) throw error;
      return { encounter: data as AstralEncounter, adversary, questInterval: params.questInterval };
    },
    onSuccess: ({ encounter, adversary, questInterval }) => {
      setActiveEncounter({ encounter, adversary, questInterval });
      setShowEncounterModal(false);
      queryClient.invalidateQueries({ queryKey: ['astral-encounters'] });
    },
    onError: (error) => {
      if (isUnsupportedPlatformError(error)) {
        return;
      }

      console.error('Failed to start encounter:', error);
      if (!isDuplicateActiveEncounterError(error)) {
        toast.error('Failed to start encounter');
      }
    },
  });

  // Complete an encounter
  const completeEncounter = useMutation({
    mutationFn: async (params: EncounterCompletionInput) => {
      if (!user?.id) throw new Error('Not authenticated');
      const receipt = await persistEncounterCompletion(params);
      if (receipt.result !== 'fail' && activeEncounter?.encounter.id === params.encounterId) {
        // Cosmetic claims already have their own idempotent receipts; defer failures.
        try { await supabase.rpc('claim_astral_keepsakes', { p_theme: activeEncounter.adversary.theme }); } catch { /* Recovered on a later win. */ }
      }
      if (receipt.resisted === true) toast.success('You made space for a better choice.', { description: 'Your habit progress has been saved.' });
      return receipt;
    },
    onSuccess: ({ resisted }) => {
      queryClient.invalidateQueries({ queryKey: ['astral-encounters'] });
      queryClient.invalidateQueries({ queryKey: ['astral-encounter-xp-today'] });
      queryClient.invalidateQueries({ queryKey: ['adversary-essences'] });
      queryClient.invalidateQueries({ queryKey: ['cosmic-codex'] });
      queryClient.invalidateQueries({ queryKey: ['user-epic-rewards'] });
      queryClient.invalidateQueries({ queryKey: ['companion'] });
      queryClient.invalidateQueries({ queryKey: ['bad-habits'] });
      queryClient.invalidateQueries({ queryKey: ['resist-log'] });

      // Trigger companion reaction on resist victory
      if (resisted === true && activeEncounter?.encounter.trigger_type === 'urge_resist') {
        triggerResistVictory().catch(err => console.log('[LivingCompanion] Resist trigger failed:', err));
      }
    },
    onError: (error) => {
      console.error('Failed to complete encounter:', error);
      toast.error('Failed to complete encounter');
    },
  });

  const buildAdversaryFromEncounter = useCallback((storedEncounter: AstralEncounter): Adversary => {
    const theme = storedEncounter.adversary_theme as AdversaryTheme;
    const tier = storedEncounter.adversary_tier as AdversaryTier;

    return {
      name: storedEncounter.adversary_name,
      theme,
      tier,
      lore: storedEncounter.adversary_lore || '',
      miniGameType: storedEncounter.mini_game_type as MiniGameType,
      phases: storedEncounter.total_phases || 1,
      essenceName: `Essence of ${storedEncounter.adversary_name}`,
      essenceDescription: `Power absorbed from defeating ${storedEncounter.adversary_name}`,
      statType: THEME_STAT_MAP[theme] || 'mind',
      statBoost: TIER_CONFIG[tier]?.statBoost || 1,
    };
  }, []);

  // Check if encounter should trigger
  const checkEncounterTrigger = useCallback(async (
    triggerType: TriggerType,
    triggerSourceId?: string,
    epicProgress?: number,
    epicCategory?: string,
    questInterval?: number,
    options?: { replacePending?: boolean },
  ): Promise<EncounterTriggerResult> => {
    if (!user?.id) {
      return { ok: false, started: false, resumed: false, reason: 'not_authenticated' };
    }

    if (!companion?.id) {
      console.warn('Encounter trigger skipped: companion not ready');
      return { ok: false, started: false, resumed: false, reason: 'companion_not_ready' };
    }

    if (triggerInProgressRef.current) {
      return { ok: false, started: false, resumed: false, reason: 'trigger_in_progress' };
    }

    if (isMacSession()) {
      return { ok: false, started: false, resumed: false, reason: 'unsupported_platform' };
    }

    triggerInProgressRef.current = true;
    setIsTriggeringEncounter(true);

    try {
      // A new session must never abandon a result already waiting to save.
      for (const draft of readCompletionDrafts(user.id)) {
        try { await completeEncounter.mutateAsync(draft); removeCompletionDraft(user.id, draft.encounterId); }
        catch { return { ok: false, started: false, resumed: false, reason: 'save_pending' }; }
      }
      // Find unfinished encounters (keep newest, close stale duplicates)
      const { data: pendingEncounters, error: pendingLookupError } = await supabase
        .from('astral_encounters')
        .select('*')
        .eq('user_id', user.id)
        .is('completed_at', null)
        .order('created_at', { ascending: false })
        .limit(20);

      if (pendingLookupError) {
        console.error('Failed to lookup pending encounters:', pendingLookupError);
        return { ok: false, started: false, resumed: false, reason: 'pending_lookup_failed' };
      }

      const pendingList = (pendingEncounters as AstralEncounter[] | null) ?? [];
      const newestPending = pendingList[0] ?? null;
      const stalePendingIds = pendingList.slice(1).map((encounter) => encounter.id);

      if (stalePendingIds.length > 0) {
        const { error: staleCloseError } = await supabase
          .from('astral_encounters')
          .update({ completed_at: new Date().toISOString() })
          .in('id', stalePendingIds)
          .is('completed_at', null);

        if (staleCloseError) {
          console.error('Failed to close stale pending encounters:', staleCloseError);
        }
      }

      const differentHabit = newestPending && triggerType === 'urge_resist'
        && (newestPending.trigger_type !== triggerType || newestPending.trigger_source_id !== triggerSourceId);
      if (differentHabit && !options?.replacePending) return { ok: false, started: false, resumed: false, reason: 'different_pending' };
      if (differentHabit) {
        const { error } = await supabase.from('astral_encounters').update({ completed_at: new Date().toISOString() })
          .eq('id', newestPending.id).eq('user_id', user.id).is('completed_at', null);
        if (error) throw error;
      }
      if (newestPending && !differentHabit) {
        const adversary = buildAdversaryFromEncounter(newestPending);
        setActiveEncounter({ encounter: newestPending, adversary, questInterval: questInterval ?? 3 });
        setShowEncounterModal(false);
        return { ok: true, started: false, resumed: true };
      }

      // Start a new encounter and wait for state write before unlocking UI.
      await startEncounterMutation.mutateAsync({
        triggerType,
        triggerSourceId,
        epicProgress,
        epicCategory,
        questInterval,
      });

      return { ok: true, started: true, resumed: false };
    } catch (error) {
      if (isDuplicateActiveEncounterError(error)) {
        const { data: conflictPending, error: conflictLookupError } = await supabase
          .from('astral_encounters')
          .select('*')
          .eq('user_id', user.id)
          .is('completed_at', null)
          .order('created_at', { ascending: false })
          .limit(1);

        if (conflictLookupError) {
          console.error('Failed to recover pending encounter after duplicate create:', conflictLookupError);
          return { ok: false, started: false, resumed: false, reason: 'pending_lookup_failed' };
        }

        const recoveredEncounter = (conflictPending as AstralEncounter[] | null)?.[0];
        if (recoveredEncounter) {
          if (triggerType === 'urge_resist' && (recoveredEncounter.trigger_type !== triggerType || recoveredEncounter.trigger_source_id !== triggerSourceId)) {
            return { ok: false, started: false, resumed: false, reason: 'different_pending' };
          }
          const adversary = buildAdversaryFromEncounter(recoveredEncounter);
          setActiveEncounter({ encounter: recoveredEncounter, adversary, questInterval: questInterval ?? 3 });
          setShowEncounterModal(false);
          return { ok: true, started: false, resumed: true };
        }
      }

      if (isUnsupportedPlatformError(error)) {
        return { ok: false, started: false, resumed: false, reason: 'unsupported_platform' };
      }

      console.error('Failed to trigger encounter:', error);
      return { ok: false, started: false, resumed: false, reason: 'start_failed' };
    } finally {
      triggerInProgressRef.current = false;
      setIsTriggeringEncounter(false);
    }
  }, [
    user?.id,
    companion?.id,
    buildAdversaryFromEncounter,
    isDuplicateActiveEncounterError,
    startEncounterMutation,
    completeEncounter,
  ]);

  const closeEncounter = useCallback(() => {
    setShowEncounterModal(false);
    setActiveEncounter(null);
  }, []);

  // End a pending encounter without awarding rewards or changing habit progress.
  const passEncounter = useCallback(async () => {
    if (!activeEncounter || !user?.id) return false;

    try {
      // Use the owner update policy; DELETE can silently affect zero rows under RLS.
      const { error: passError } = await supabase
        .from('astral_encounters')
        .update({ completed_at: new Date().toISOString() })
        .eq('id', activeEncounter.encounter.id)
        .eq('user_id', user.id)
        .is('completed_at', null)
        .select('id')
        .single();
      throwIfSupabaseError(passError, 'Failed to pass encounter');

      // Close modal and clear state
      setActiveEncounter(null);
      setShowEncounterModal(false);
      
      queryClient.invalidateQueries({ queryKey: ['astral-encounters'] });
      return true;
    } catch (error) {
      console.error('Failed to pass encounter:', error);
      toast.error('Failed to pass encounter');
      return false;
    }
  }, [activeEncounter, user?.id, queryClient, throwIfSupabaseError]);

  return {
    // State
    activeEncounter,
    showEncounterModal,
    
    // Data
    encounters,
    essences,
    codexEntries,
    totalStatBoosts,
    
    // Loading states
    isLoading: encountersLoading || essencesLoading || codexLoading,
    isStarting: startEncounterMutation.isPending,
    isTriggeringEncounter,
    isCompleting: completeEncounter.isPending,
    
    // Actions
    startEncounter: startEncounterMutation.mutate,
    startEncounterAsync: startEncounterMutation.mutateAsync,
    completeEncounter: completeEncounter.mutate,
    completeEncounterAsync: completeEncounter.mutateAsync,
    checkEncounterTrigger,
    closeEncounter,
    passEncounter,
    setShowEncounterModal,
  };
};
