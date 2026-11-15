import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useXPRewards } from "@/hooks/useXPRewards";
import { useLocalDay } from "./useLocalDay";
import { format, parseISO, subDays } from "date-fns";

export interface EveningReflection {
  id: string;
  user_id: string;
  reflection_date: string;
  mood: string;
  wins: string | null;
  additional_reflection: string | null;
  tomorrow_adjustment: string | null;
  gratitude: string | null;
  mentor_response: string | null;
  created_at: string;
}

export const useEveningReflection = (showPrevious = false) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { awardReflectionComplete } = useXPRewards();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Use current date (recalculates on each render for accuracy)
  const today = useLocalDay();
  const key = ["evening-reflection", user?.id, today] as const;

  // Check if it's evening (after 6 PM)
  const isEvening = new Date().getHours() >= 18;

  // Check if reflection exists for today
  const { data: todaysReflection, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      if (!user?.id) return null;
      
      const { data, error } = await supabase
        .from("evening_reflections")
        .select("*")
        .eq("user_id", user.id)
        .eq("reflection_date", today)
        .maybeSingle();
      
      if (error) throw error;
      return data as EveningReflection | null;
    },
    enabled: !!user?.id,
  });

  const yesterday = format(subDays(parseISO(today), 1), "yyyy-MM-dd");
  const { data: previousAdjustment } = useQuery({
    queryKey: ["evening-adjustment", user?.id, yesterday],
    enabled: !!user && showPrevious && !todaysReflection,
    queryFn: async () => {
      const { data, error } = await supabase.from("evening_reflections")
        .select("tomorrow_adjustment").eq("user_id", user!.id).eq("reflection_date", yesterday).maybeSingle();
      if (error) throw error;
      return data?.tomorrow_adjustment?.trim() || null;
    },
  });

  const replyMutation = useMutation({
    mutationFn: async (reflection: EveningReflection) => {
      const { data, error } = await supabase.functions.invoke("generate-evening-response", {
        body: { reflectionId: reflection.id },
      });
      if (error || typeof data?.response !== "string" || !data.response.trim()) {
        throw new Error("Your guide’s reply is unavailable right now.");
      }
      queryClient.setQueryData<EveningReflection>(
        ["evening-reflection", reflection.user_id, reflection.reflection_date],
        old => old?.id === reflection.id ? { ...old, mentor_response: data.response } : old,
      );
    },
    retry: false,
  });

  const hasCompletedToday = !!todaysReflection;
  const shouldShowBanner = (isEvening || hasCompletedToday) && !isLoading;

  // Submit reflection mutation
  const submitMutation = useMutation({
    mutationFn: async (data: {
      mood: string;
      wins?: string;
      additionalReflection?: string;
      tomorrowAdjustment?: string;
      gratitude?: string;
    }) => {
      if (!user?.id) throw new Error("Not authenticated");

      const { data: reflection, error } = await supabase
        .from("evening_reflections")
        .insert({
          user_id: user.id,
          reflection_date: today,
          mood: data.mood,
          wins: data.wins || null,
          additional_reflection: data.additionalReflection || null,
          tomorrow_adjustment: data.tomorrowAdjustment || null,
          gratitude: data.gratitude || null,
        })
        .select()
        .single();

      if (error?.code === "23505") {
        const existing = await supabase.from("evening_reflections").select("*")
          .eq("user_id", user.id).eq("reflection_date", today).single();
        if (existing.error) throw existing.error;
        return { reflection: existing.data, inserted: false };
      }
      if (error) throw error;

      return { reflection, inserted: true };
    },
    onSuccess: ({ reflection, inserted }) => {
      queryClient.setQueryData(["evening-reflection", reflection.user_id, reflection.reflection_date], reflection);
      if (inserted) {
        void awardReflectionComplete();
        replyMutation.mutate(reflection);
      }
    },
  });

  return {
    isEvening,
    hasCompletedToday,
    shouldShowBanner,
    todaysReflection,
    previousAdjustment,
    requestReply: replyMutation.mutate,
    isReplyPending: replyMutation.isPending && replyMutation.variables?.id === todaysReflection?.id,
    isLoading,
    isDrawerOpen,
    setIsDrawerOpen,
    submitReflection: submitMutation.mutateAsync,
    isSubmitting: submitMutation.isPending,
  };
};
