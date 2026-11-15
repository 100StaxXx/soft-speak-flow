import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCallback, useState } from "react";


export interface CompanionPostcard {
  story_metadata?: unknown;
  id: string;
  user_id: string;
  companion_id: string;
  epic_id: string | null;
  milestone_percent: number;
  location_name: string;
  location_description: string;
  image_url: string;
  caption: string | null;
  generated_at: string;
  created_at: string;
  // Narrative fields
  chapter_number: number | null;
  chapter_title: string | null;
  story_content: string | null;
  clue_text: string | null;
  prophecy_line: string | null;
  characters_featured: string[] | null;
  seeds_planted: string[] | null;
  is_finale: boolean | null;
  location_revealed: boolean | null;
}

export interface PostcardUnlockInfo {
  milestoneTitle?: string;
  chapterNumber?: number;
  locationName?: string;
}

export const getCompanionPostcardsQueryKey = (userId?: string) =>
  ["companion-postcards", userId] as const;

export const fetchCompanionPostcards = async (userId: string): Promise<CompanionPostcard[]> => {
  const { data, error } = await supabase
    .from("companion_postcards")
    .select("*")
    .eq("user_id", userId)
    .order("generated_at", { ascending: false });

  if (error) throw error;
  return data as CompanionPostcard[];
};

export const useCompanionPostcards = (options: { enabled?: boolean } = {}) => {
  const { user } = useAuth();
  
  // Track when a postcard was just unlocked for celebration
  const [postcardJustUnlocked, setPostcardJustUnlocked] = useState<PostcardUnlockInfo | null>(null);

  const clearPostcardUnlocked = useCallback(() => {
    setPostcardJustUnlocked(null);
  }, []);

  const { data: postcards, isLoading, error, refetch } = useQuery({
    queryKey: getCompanionPostcardsQueryKey(user?.id),
    queryFn: async () => {
      if (!user?.id) return [];
      return fetchCompanionPostcards(user.id);
    },
    enabled: options.enabled !== false && !!user?.id,
  });

  // Retained interface for older campaign callers. Milestones now enter the ordinary nightly Episode;
  // keepsakes reuse that book's verified art instead of generating a parallel narrative.
  const generatePostcard=useMutation({mutationFn:async (_input: {companionId:string;epicId:string;milestonePercent:number;companionData:Record<string,unknown>;milestoneTitle?:string;chapterNumber?:number})=>({success:true,cached:true,retired:true})});
  const checkAndGeneratePostcard=useCallback(async (..._args:unknown[])=>{},[]);
  const checkMilestoneForPostcard=useCallback(async (..._args:unknown[])=>{},[]);
  return {
    postcards: postcards || [],
    isLoading,
    error,
    refetch,
    generatePostcard,
    checkAndGeneratePostcard,
    checkMilestoneForPostcard,
    isGenerating: generatePostcard.isPending,
    postcardJustUnlocked,
    clearPostcardUnlocked,
  };
};
