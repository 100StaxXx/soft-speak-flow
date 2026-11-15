import { format, subDays } from "date-fns";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { formatTime12 } from "@/components/quest-shared";
import { usePlannerPreferences } from "@/features/quest-planner/usePlannerPreferences";
import { activityKey, learnPlannerPatterns } from "../../../supabase/functions/_shared/plannerLearning";
import type { GoalRitual } from "@/components/EpicCheckInDrawer";

export function RitualTimeSuggestion({habits,review}:{habits:GoalRitual[];review:(h:GoalRitual)=>void}) {
  const {user}=useAuth();
  const store=usePlannerPreferences();
  const ids=habits.filter(h=>!h.ritual_settings?.paused).map(h=>h.id).sort();
  const [error,setError]=useState("");
  const tasks=useQuery({
    queryKey:["completed-ritual-times",user?.id,ids,store.preferences?.learning_since],
    enabled:!!user && !!ids.length && !!store.preferences?.learning_enabled,
    queryFn:async()=>{
      const since = new Date(Math.max(Date.parse(store.preferences!.learning_since), subDays(new Date(),42).getTime()));
      const {data,error}=await supabase.from("daily_tasks").select("id,habit_source_id,scheduled_time,task_date,completed,session_outcome")
        .eq("user_id",user!.id).in("habit_source_id",ids).or("completed.eq.true,session_outcome.eq.moved")
        .gte("task_date",format(since,"yyyy-MM-dd")).order("task_date",{ascending:false}).limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
  if (!store.preferences?.learning_enabled || !tasks.data || store.eventsError) return null;
  for (const habit of habits) {
    if (!ids.includes(habit.id)) continue;
    const occurrences=tasks.data.filter(row=>row.habit_source_id===habit.id);
    const times=new Map(occurrences.filter(row=>row.completed).map(row=>[row.id,row.scheduled_time?.slice(0,5)]));
    const evidence=store.events.filter(e=>e.task_id && times.has(e.task_id) && (e.kind!=="completed" || times.get(e.task_id)===e.after_time?.slice(0,5)));
    const pattern=learnPlannerPatterns(store.preferences,evidence).find(p=>p.kind==="time" && p.activity===activityKey(habit.title));
    const time=typeof pattern?.value==="string" ? pattern.value : null;
    const usual=habit.preferred_time?.slice(0,5);
    const movedDays=new Set(occurrences.filter(row=>row.session_outcome==="moved" &&
      !row.completed && row.task_date && row.scheduled_time?.slice(0,5)===usual).map(row=>row.task_date));
    const suggestionId=time ? pattern!.id : `ritual:${habit.id}:review-time:${usual}`;
    if (time===usual || (!time && (!usual || movedDays.size<3)) ||
      store.preferences.forgotten_patterns.includes(suggestionId)) continue;
    return <section className="rounded-xl border p-3 text-sm">
      <p>{time
        ? `You moved ${habit.title} to ${formatTime12(time)} and completed it on several days. Make that your usual time?`
        : `You marked the ${formatTime12(usual!)} ${habit.title} session as moved on ${movedDays.size} days. Would another time work better?`}</p>
      <Button onClick={()=>review(time ? {...habit,preferred_time:time} : habit)}>{time ? `Review ${formatTime12(time)}` : "Review ritual time"}</Button>
      <Button variant="ghost" disabled={store.isSaving} onClick={()=>void store.save({forgotten_patterns:[...new Set([...store.preferences!.forgotten_patterns,suggestionId])]}).catch(()=>setError("Couldn’t remember that choice. Try again."))}>Keep my time</Button>
      {error && <p role="alert">{error}</p>}
    </section>;
  }
  return null;
}
