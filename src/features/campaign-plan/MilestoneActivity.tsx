import { lazy, Suspense, useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { Milestone } from "@/hooks/useMilestones";
import { useLocalDay } from "@/hooks/useLocalDay";
import type { PlannedRitual } from "@/utils/ritualPlan";
import { PLANNER_SYNC_EVENT } from "@/utils/plannerSync";
import { outcomeAfterPractice, sessionForecast, type Activity } from "./campaignForecast";
const ExtraMilestoneSession = lazy(() => import("./ExtraMilestoneSession").then(module => ({default:module.ExtraMilestoneSession})));

function useActivity(m: Milestone) {
  const query = useQuery({queryKey:["campaign-milestone-activity",m.epic_id,m.user_id],queryFn:async ({signal})=>{
    const {data,error}=await supabase.rpc("campaign_milestone_activity",{p_epic:m.epic_id}).abortSignal(signal);
    if(error) throw error;
    return (data ?? []) as unknown as Activity[];
  },staleTime:30_000});
  const client=useQueryClient();
  useEffect(()=>{
    const refresh=()=>void client.invalidateQueries({queryKey:["campaign-milestone-activity",m.epic_id,m.user_id]});
    window.addEventListener(PLANNER_SYNC_EVENT,refresh);
    return ()=>window.removeEventListener(PLANNER_SYNC_EVENT,refresh);
  },[client,m.epic_id,m.user_id]);
  return query;
}
const label=(day:string)=>format(parseISO(day),"EEE, MMM d");

export function MilestoneActivity({m,rituals,start,canSchedule}:{m:Milestone;rituals:PlannedRitual[];start:string;canSchedule:boolean}) {
  const query=useActivity(m);
  const today=useLocalDay(true);
  const [finding,setFinding]=useState(false);
  const keepKey="cosmiq:milestone-forecast:"+m.user_id+":"+m.id;
  const [kept,setKept]=useState(()=>{try {return localStorage.getItem(keepKey) ?? "";} catch {return "";}});
  function keep(signature:string) {
    setKept(signature);
    try {localStorage.setItem(keepKey,signature);} catch { /* The choice still applies while this view is open. */ }
  }
  if(query.isError) return <Button variant="ghost" onClick={()=>void query.refetch()}>Couldn’t load milestone activity. Retry</Button>;
  if(!query.data) return <p role="status">Loading milestone activity…</p>;
  const forecast=sessionForecast(m,rituals,query.data,today,start.slice(0,10));
  const deadline=m.target_date?.slice(0,10);
  const counted=m.measure_kind==="ritual_completions" ? rituals.filter(h=>m.linked_habit_ids?.includes(h.id)).map(h=>h.title)
    : query.data.filter(a=>a.kind==="task" && m.linked_task_ids?.includes(a.id)).map(a=>a.title);
  const helpers=[...rituals.filter(h=>m.helper_habit_ids?.includes(h.id)).map(h=>h.title),
    ...query.data.filter(a=>a.kind==="task" && m.helper_task_ids?.includes(a.id)).map(a=>a.title)];
  const short=deadline && !m.completed_at && forecast.remaining>forecast.byTarget.length+forecast.unconfirmed.length;
  const signature=[m.id,deadline,forecast.remaining,...forecast.byTarget].join("/");
  return <section aria-label="Milestone activity" className="space-y-2 text-sm">
    <details><summary className="min-h-11 cursor-pointer py-3">{forecast.evidence.length} of {m.target_value} {m.unit || "sessions"} confirmed{forecast.unconfirmed.length > 0 && ` · ${forecast.unconfirmed.length} unconfirmed`} · View activity</summary>
      {!!counted.length && <p>Counts toward target: {[...new Set(counted)].join(", ")}</p>}
      {!!helpers.length && <p>Helps with preparation: {[...new Set(helpers)].join(", ")}</p>}
      {forecast.evidence.length ? <ol>{forecast.evidence.map(a=><li key={a.id+a.day}>{label(a.day)} · {a.title}</li>)}</ol> : <p>No completions recorded yet.</p>}
      {forecast.partial.map(a=><p key={a.id+a.day}>{label(a.day)} · {a.title} · {a.recorded_minutes} minutes recorded</p>)}
    </details>
    {deadline && !m.completed_at && forecast.remaining>0 && <p>{forecast.remaining} still needed. {forecast.byTarget.length} scheduled by {label(deadline)}.
      {forecast.byTarget[0] && ` Next session: ${label(forecast.byTarget[0])}.`}{short && forecast.nextAfter && ` Next session after the target: ${label(forecast.nextAfter)}.`}</p>}
    {short && canSchedule && deadline>=today && kept!==signature && (finding ?
      <Suspense fallback={<p role="status">Opening schedule…</p>}><ExtraMilestoneSession m={m} rituals={rituals} activity={query.data} today={today} onClose={()=>setFinding(false)} onKeep={()=>{setFinding(false);keep(signature);}}/></Suspense> :
      <div><Button onClick={()=>setFinding(true)}>Find one more time</Button><Button variant="ghost" onClick={()=>keep(signature)}>Keep my plan</Button></div>)}
  </section>;
}

export function OutcomeAfterPractice({milestones,confirm}:{milestones:Milestone[];confirm:(id:string)=>Promise<unknown>}) {
  const query=useActivity(milestones[0]);
  const client=useQueryClient();
  const today=useLocalDay(true);
  const [answered,setAnswered]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const m=outcomeAfterPractice(milestones,query.data ?? [],today);
  if(!m || answered===m.id) return null;
  async function respond(skip:boolean) {
    if(busy || !m) return;
    setBusy(true);setMessage("");
    try {
      if(skip) {
        const {error}=await supabase.from("epic_milestones").update({outcome_prompt_dismissed:true,outcome_prompt_dismissed_at:new Date().toISOString()}).eq("id",m.id).eq("user_id",m.user_id).select("id").single();
        if(error) throw error;
      } else await confirm(m.id);
      setAnswered(m.id);
      void client.invalidateQueries({queryKey:["milestones",m.epic_id]});
    } catch {setMessage("Could not record your choice. Try again.");} finally {setBusy(false);}
  }
  return <section aria-label="Practice reflection" className="campaign-panel space-y-2">
    <p>Did you reach “{m.title}” during your session?</p>{m.done_when && m.done_when!==m.title && <p>{m.done_when}</p>}
    <Button disabled={busy} onClick={()=>void respond(false)}>Yes, mark reached</Button>
    <Button variant="ghost" disabled={busy} onClick={()=>void respond(true)}>Skip this question</Button>
    {message && <p role="alert">{message}</p>}
  </section>;
}
