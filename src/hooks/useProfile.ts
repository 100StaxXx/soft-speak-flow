import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";

import { ProfilePreferences } from "@/types/profile";

export interface Profile {
  id: string;
  email: string | null;
  referral_code: string | null;
  referred_by_code: string | null;
  preferences: ProfilePreferences | null;
  selected_mentor_id: string | null;
  created_at: string;
  updated_at: string;
  daily_push_enabled: boolean | null;
  daily_push_window: string | null;
  daily_push_time: string | null;
  daily_quote_push_enabled: boolean | null;
  daily_quote_push_window: string | null;
  daily_quote_push_time: string | null;
  timezone: string | null;
  current_habit_streak: number | null;
  longest_habit_streak: number | null;
  onboarding_completed: boolean | null;
  onboarding_step: string | null;
  onboarding_data: Record<string, unknown> | null;
  // Astrology fields
  zodiac_sign: string | null;
  birthdate: string | null;
  birth_time: string | null;
  birth_location: string | null;
  moon_sign: string | null;
  rising_sign: string | null;
  mercury_sign: string | null;
  mars_sign: string | null;
  venus_sign: string | null;
  cosmic_profile_generated_at: string | null;
  // Faction
  faction: string | null;
  // Global notification settings
  habit_reminders_enabled: boolean | null;
  quest_suggestion_names?: boolean;
  quest_suggestion_limit?: number;
  task_reminders_enabled: boolean | null;
  checkin_reminders_enabled: boolean | null;
  // Quest behavior settings
  completed_tasks_stay_in_place: boolean | null;
  readable_quest_cards_enabled: boolean | null;
}

export const useProfile = () => {
  const { user } = useAuth();

  const { data: profile, isLoading: loading, error, refetch } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user) return null;

      const { data, error } = await supabase
        .from("profiles")
        .select(`
          id,
          email,
          referral_code,
          referred_by_code,
          preferences,
          selected_mentor_id,
          created_at,
          updated_at,
          daily_push_enabled,
          daily_push_window,
          daily_push_time,
          daily_quote_push_enabled,
          daily_quote_push_window,
          daily_quote_push_time,
          timezone,
          current_habit_streak,
          longest_habit_streak,
          onboarding_completed,
          onboarding_step,
          onboarding_data,
          zodiac_sign,
          birthdate,
          birth_time,
          birth_location,
          moon_sign,
          rising_sign,
          mercury_sign,
          mars_sign,
          venus_sign,
          cosmic_profile_generated_at,
          faction,
          habit_reminders_enabled,
          task_reminders_enabled,
          quest_suggestion_limit,
          quest_suggestion_names,
          checkin_reminders_enabled,
          completed_tasks_stay_in_place,
          readable_quest_cards_enabled
        `)
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Error fetching profile:", error);
        throw error;
      }

      if (!data) {
        // Auto-create profile on first login if missing (upsert prevents race conditions)
        const { data: inserted, error: insertError } = await supabase
          .from("profiles")
          .upsert({
            id: user.id,
            email: user.email ?? null,
          }, {
            onConflict: 'id',
            ignoreDuplicates: false
          })
          .select(`
            id,
            email,
            referral_code,
            referred_by_code,
            preferences,
            selected_mentor_id,
            created_at,
            updated_at,
            daily_push_enabled,
            daily_push_window,
            daily_push_time,
            daily_quote_push_enabled,
            daily_quote_push_window,
            daily_quote_push_time,
            timezone,
            current_habit_streak,
            longest_habit_streak,
            onboarding_completed,
            onboarding_step,
            onboarding_data,
            zodiac_sign,
            birthdate,
            birth_time,
            birth_location,
            moon_sign,
            rising_sign,
            mercury_sign,
            mars_sign,
            venus_sign,
            cosmic_profile_generated_at,
            faction,
            habit_reminders_enabled,
            task_reminders_enabled,
          quest_suggestion_limit,
          quest_suggestion_names,
            checkin_reminders_enabled,
            completed_tasks_stay_in_place,
            readable_quest_cards_enabled
          `)
          .maybeSingle();

        if (insertError) {
          console.error("Error creating profile:", insertError);
          throw insertError;
        }
        
        if (!inserted) throw new Error("Failed to create profile");
        
        return inserted;
      }

      return data;
    },
    enabled: !!user,
    staleTime: 2 * 60 * 1000, // 2 minutes - balance between performance and freshness
    refetchOnWindowFocus: false, // Prevent unnecessary refetches on tab switch
  });

  return { profile: profile ?? null, loading, error, refetch };
};
