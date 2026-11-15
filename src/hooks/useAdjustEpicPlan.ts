import { useState, useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { dispatchPlannerSyncFinished } from '@/utils/plannerSync';
import { supabase } from '@/integrations/supabase/client';
import { toast } from "@/components/ui/sonner";

export type AdjustmentType = 
  | 'extend_deadline' 
  | 'reduce_scope' 
  | 'add_habits' 
  | 'remove_habits' 
  | 'reschedule' 
  | 'custom';

export interface AdjustmentSuggestion {
  id: string;
  type: 'habit_change' | 'milestone_change' | 'timeline_change' | 'difficulty_change';
  action: 'add' | 'remove' | 'modify';
  title: string;
  description: string;
  details?: Record<string, unknown>;
  selected?: boolean;
}

export interface EpicStatus {
  daysElapsed: number;
  daysRemaining: number;
  actualProgress: number;
  expectedProgress: number;
  progressDelta: number;
}

export interface AdjustmentResult {
  analysis: string;
  suggestions: AdjustmentSuggestion[];
  encouragement: string;
  epicStatus: EpicStatus;
}

interface UseAdjustEpicPlanReturn {
  suggestions: AdjustmentSuggestion[];
  analysis: string | null;
  encouragement: string | null;
  epicStatus: EpicStatus | null;
  isLoading: boolean;
  error: string | null;
  generateAdjustments: (
    epicId: string,
    adjustmentType: AdjustmentType,
    options?: {
      reason?: string;
      newDeadline?: string;
      daysToAdd?: number;
      habitsToRemove?: string[];
      customRequest?: string;
    }
  ) => Promise<boolean>;
  toggleSuggestion: (id: string) => void;
  getSelectedSuggestions: () => AdjustmentSuggestion[];
  applyAdjustments: (
    epicId: string,
    adjustmentType?: AdjustmentType,
    reason?: string
  ) => Promise<boolean>;
  reset: () => void;
}

export function useAdjustEpicPlan(): UseAdjustEpicPlanReturn {
  const queryClient = useQueryClient();
  const generation = useRef(0);
  const busy = useRef(false);
  const applyAttempt = useRef<{ signature: string; id: string } | null>(null);
  const [suggestions, setSuggestions] = useState<AdjustmentSuggestion[]>([]);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [encouragement, setEncouragement] = useState<string | null>(null);
  const [epicStatus, setEpicStatus] = useState<EpicStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateAdjustments = useCallback(async (
    epicId: string,
    adjustmentType: AdjustmentType,
    options?: {
      reason?: string;
      newDeadline?: string;
      daysToAdd?: number;
      habitsToRemove?: string[];
      customRequest?: string;
    }
  ) => {
    if (busy.current) return false;
    busy.current = true;
    const request = ++generation.current;
    setIsLoading(true);
    setError(null);
    setSuggestions([]);
    setAnalysis(null);
    setEncouragement(null);
    setEpicStatus(null);
    applyAttempt.current = null;

    try {
      const { data, error: fnError } = await supabase.functions.invoke('adjust-epic-plan', {
        body: {
          epicId,
          adjustmentType,
          reason: options?.reason,
          newDeadline: options?.newDeadline,
          daysToAdd: options?.daysToAdd,
          habitsToRemove: options?.habitsToRemove,
          customRequest: options?.customRequest,
        },
      });

      if (fnError) {
        throw fnError;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (!data || typeof data.analysis !== 'string' || typeof data.encouragement !== 'string' || !Array.isArray(data.suggestions) || data.suggestions.some((s: AdjustmentSuggestion) =>
        !s || typeof s.id !== 'string' || typeof s.title !== 'string' || typeof s.description !== 'string' ||
        !['habit_change', 'milestone_change', 'timeline_change', 'difficulty_change'].includes(s.type) ||
        !['add', 'remove', 'modify'].includes(s.action))) {
        throw new Error('The suggestions could not be read. Please try again.');
      }
      if (request !== generation.current) return false;
      const result = data as AdjustmentResult;
      
      // Add selected: false to all suggestions
      const suggestionsWithSelection = result.suggestions.map(s => ({
        ...s,
        selected: false,
      }));

      setSuggestions(suggestionsWithSelection);
      setAnalysis(result.analysis);
      setEncouragement(result.encouragement);
      setEpicStatus(result.epicStatus);
      return true;
    } catch (err) {
      if (request !== generation.current) return false;
      const message = err instanceof Error ? err.message : 'Failed to build adjustment suggestions';
      setError(message);
      toast.error(message);
      return false;
    } finally {
      if (request === generation.current) { busy.current = false; setIsLoading(false); }
    }
  }, []);

  const toggleSuggestion = useCallback((id: string) => {
    setSuggestions(prev =>
      prev.map(s => s.id === id ? { ...s, selected: !s.selected } : s)
    );
  }, []);

  const getSelectedSuggestions = useCallback(() => {
    return suggestions.filter(s => s.selected);
  }, [suggestions]);

  const applyAdjustments = useCallback(async (
    epicId: string,
    adjustmentType?: AdjustmentType,
    reason?: string
  ): Promise<boolean> => {
    if (busy.current) return false;
    const selected = getSelectedSuggestions();
    
    if (selected.length === 0) {
      toast.error('Please select at least one adjustment to apply');
      return false;
    }

    busy.current = true;
    setIsLoading(true);
    setError(null);
    const signature = JSON.stringify({ epicId, selected, adjustmentType, reason });
    if (applyAttempt.current?.signature !== signature) {
      applyAttempt.current = { signature, id: crypto.randomUUID() };
    }

    try {
      const { data, error: fnError } = await supabase.functions.invoke('apply-epic-adjustments', {
        body: {
          epicId,
          adjustments: selected,
          requestId: applyAttempt.current.id,
          adjustmentType,
          reason,
        },
      });

      if (fnError) {
        throw fnError;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.success !== true || !Array.isArray(data.appliedChanges) || data.appliedChanges.length !== selected.length) {
        throw new Error('Your changes could not be confirmed. Please try again.');
      }
      // Campaigns are read from the local store. The sync event warms that store
      // from the server; invalidating a query alone would show the old plan.
      dispatchPlannerSyncFinished();
      void Promise.all(['epics', 'habits', 'habit-surfacing', 'daily-tasks', 'calendar-tasks', 'milestones', 'user-ai-context']
        .map(key => queryClient.invalidateQueries({ queryKey: [key] })));
      applyAttempt.current = null;
      toast.success(data.message || `Applied ${selected.length} adjustment${selected.length > 1 ? 's' : ''} to your plan`);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to apply adjustments';
      setError(message);
      toast.error(message);
      return false;
    } finally {
      busy.current = false;
      setIsLoading(false);
    }
  }, [getSelectedSuggestions, queryClient]);

  const reset = useCallback(() => {
    generation.current += 1;
    busy.current = false;
    applyAttempt.current = null;
    setSuggestions([]);
    setAnalysis(null);
    setEncouragement(null);
    setEpicStatus(null);
    setError(null);
    setIsLoading(false);
  }, []);

  return {
    suggestions,
    analysis,
    encouragement,
    epicStatus,
    isLoading,
    error,
    generateAdjustments,
    toggleSuggestion,
    getSelectedSuggestions,
    applyAdjustments,
    reset,
  };
}
