import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { getEffectiveDailyDate } from "@/utils/timezone";

export interface MorningBriefing {
  id: string;
  user_id: string;
  briefing_date: string;
  mentor_id: string | null;
  content: string;
  inferred_goals: string[];
  todays_focus: string | null;
  action_prompt: string | null;
  data_snapshot: Record<string, unknown>;
  created_at: string;
  viewed_at: string | null;
  dismissed_at: string | null;
}

const generating = new Map<string, Promise<MorningBriefing | null>>();
export const useMorningBriefing = () => {
  const { user } = useAuth();
  const { profile } = useProfile();
  const queryClient = useQueryClient();
  const [dayClock,setDayClock] = useState(Date.now());
  useEffect(()=>{const tick=()=>setDayClock(Date.now());const timer=setInterval(tick,60_000);window.addEventListener('focus',tick);return()=>{clearInterval(timer);window.removeEventListener('focus',tick);};},[]);
  const today = useMemo(
    () => getEffectiveDailyDate(profile?.timezone ?? undefined),
    [profile?.timezone,dayClock],
  );

  // Fetch today's briefing
  const { data: briefing, isLoading, error, refetch } = useQuery({
    queryKey: ['morning-briefing', today, user?.id],
    queryFn: async () => {
      if (!user) return null;
      
      const { data, error } = await supabase
        .from('morning_briefings')
        .select('*')
        .eq('user_id', user.id)
        .eq('briefing_date', today)
        .maybeSingle();

      if (error) throw error;
      
      return data as MorningBriefing | null;
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  // Generate a new briefing (only if none exists for today)
  const generateBriefing = useMutation({
    retry: false,
    mutationFn: async () => {
      const key = `${user?.id}:${today}`;
      if(generating.has(key))return generating.get(key)!;
      const request = (async () => {
      if (!user?.id) return null;

      // Double-check we don't already have one (prevents race conditions)
      const { data: existing, error: existingError } = await supabase
        .from('morning_briefings')
.select('*')
        .eq('user_id', user.id)
        .eq('briefing_date', today)
        .maybeSingle();

      if (existingError) throw existingError;
      
      if (existing) {
        // Refetch to get full data
        return existing as MorningBriefing;
      }
      
      const { data, error } = await supabase.functions.invoke('generate-morning-briefing');
      
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      return (data?.briefing ?? null) as MorningBriefing | null;
      })();
      generating.set(key,request);
      try{return await request;}finally{if(generating.get(key)===request)generating.delete(key);}
    },
    onSuccess: (data) => {
      if(data)queryClient.setQueryData(['morning-briefing',data.briefing_date,data.user_id],data);
      queryClient.invalidateQueries({ queryKey: ['morning-briefing'] });
    },
  });

  // Mark briefing as viewed
  const markViewed = useMutation({
    mutationFn: async (briefingId: string) => {
      const { error } = await supabase
        .from('morning_briefings')
        .update({ viewed_at: new Date().toISOString() })
        .eq('id', briefingId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['morning-briefing'] });
    },
  });

  // Dismiss briefing (user clicked "Done")
  const dismissBriefing = useMutation({
    mutationFn: async (briefingId: string) => {
      const { error } = await supabase
        .from('morning_briefings')
        .update({ dismissed_at: new Date().toISOString() })
        .eq('id', briefingId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['morning-briefing'] });
    },
  });

  return {
    briefing,
    isLoading,
    error,
    refetch,
    generateBriefing,
    markViewed,
    dismissBriefing,
    isGenerating: generateBriefing.isPending,
  };
};
