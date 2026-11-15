import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { useProfile } from "./useProfile";
import { useLocalDay } from "./useLocalDay";
import type { WellbeingCategory } from "@/shared/companionWellbeing";

type CheckIns = Partial<Record<WellbeingCategory, boolean>>;

/** Daily care check-offs have their own record; they never create tasks or award task XP. */
export function useWellbeingCheckIns() {
  const { user } = useAuth();
  const { profile, loading: profileLoading, error: profileError, refetch: refetchProfile } = useProfile();
  const day = useLocalDay(true, profile?.timezone ?? undefined);
  const client = useQueryClient();
  const key = ["wellbeing-check-ins", user?.id, day] as const;
  const locks = useRef(new Set<string>());
  const [pending, setPending] = useState<CheckIns>({});
  const [errors, setErrors] = useState<Partial<Record<WellbeingCategory, string>>>({});
  const query = useQuery({
    queryKey: key, enabled: !!user && !profileLoading && !profileError, staleTime: 30_000,
    queryFn: async ({ signal }): Promise<CheckIns> => {
      const { data, error } = await supabase.from("cosmiq_wellbeing_check_ins")
        .select("category, completed").eq("user_id", user!.id).eq("day", day).abortSignal(signal);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map(row => [row.category, row.completed]));
    },
  });
  const toggle = async (category: WellbeingCategory) => {
    if (!user || profileLoading || profileError || query.isPending || query.isError || locks.current.has(category)) return;
    locks.current.add(category);
    setPending(old => ({ ...old, [category]: true }));
    setErrors(old => ({ ...old, [category]: undefined }));
    await client.cancelQueries({ queryKey: key });
    const previous = client.getQueryData<CheckIns>(key)?.[category] ?? false;
    client.setQueryData<CheckIns>(key, old => ({ ...old, [category]: !previous }));
    try {
      const { error } = await supabase.from("cosmiq_wellbeing_check_ins").upsert({
        user_id: user.id, day, category, completed: !previous,
      }, { onConflict: "user_id,day,category" });
      if (error) throw error;
    } catch {
      client.setQueryData<CheckIns>(key, old => ({ ...old, [category]: previous }));
      setErrors(old => ({ ...old, [category]: "Couldn't save. Tap again to retry." }));
    } finally {
      locks.current.delete(category);
      setPending(old => ({ ...old, [category]: false }));
    }
  };
  return { checked: query.data ?? {}, pending, errors, toggle,
    loading: profileLoading || query.isPending, loadError: !!profileError || query.isError, retry: profileError ? refetchProfile : query.refetch, day };
}
