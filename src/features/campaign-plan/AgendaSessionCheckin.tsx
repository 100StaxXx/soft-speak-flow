import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useCalendarIntegrations } from "@/hooks/useCalendarIntegrations";
import { dispatchPlannerSyncFinished, PLANNER_SYNC_EVENT } from "@/utils/plannerSync";
import { answerSession, loadSessionCheckin, type CheckinAnswer } from "./sessionCheckin";

import { safeLocalStorage, safeSessionStorage } from "@/utils/storage";
import { isNativeIOS } from "@/utils/platformTargets";

function onVisibilityChange(notify: () => void) {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}

const isVisible = () => document.visibilityState !== "hidden";

function pendingClaim(userId: string, today: string) {
  // One native webview can survive a process restart. Browser tabs claim independently.
  const storage = isNativeIOS() ? safeLocalStorage : safeSessionStorage;
  const key = "cosmiq:agenda:pending-checkin:" + userId;
  const saved = storage.getItem(key)?.split("/");
  const token = saved?.[0] === today && saved[1] ? saved[1] : crypto.randomUUID();
  const value = today + "/" + token;
  storage.setItem(key, value);
  return {
    token,
    presented() {
      if (storage.getItem(key) === value) storage.removeItem(key);
    },
  };
}

export function AgendaSessionCheckin({userId,today}:{userId:string;today:string}) {
  const [claim] = useState(() => pendingClaim(userId, today));
  const visible = useSyncExternalStore(onVisibilityChange, isVisible, () => false);
  const [syncRevision, setSyncRevision] = useState(0);
  const [closed,setClosed]=useState(false);
  const acknowledge = useCallback((section: HTMLElement | null) => {
    if (section?.isConnected && isVisible()) claim.presented();
  }, [claim]);
  const {reloadScheduleSources}=useCalendarIntegrations();
  const result=useQuery({
    queryKey:["agenda-session-checkin",userId,today,claim.token,syncRevision],
    enabled:visible && !closed,
    queryFn:({signal})=>loadSessionCheckin(userId,today,claim.token,reloadScheduleSources,signal),
    staleTime:query=>query.state.data ? Infinity : 0,
    refetchOnWindowFocus:query=>!query.state.data,retry:2,
    refetchInterval:query=>query.state.status==="error" ? 60_000 : false,
  });
  const client=useQueryClient();
  const saving=useRef(false);
  const [busy,setBusy]=useState(false);
  const [partial,setPartial]=useState(false);
  const [minutes,setMinutes]=useState("");
  const [message,setMessage]=useState("");
  const checkin=result.data;
  useEffect(() => {
    if (!visible || closed || checkin) return;
    // A sync can finish while the first candidate request is still in flight.
    const refresh = () => setSyncRevision(revision => revision + 1);
    window.addEventListener(PLANNER_SYNC_EVENT, refresh);
    return () => window.removeEventListener(PLANNER_SYNC_EVENT, refresh);
  }, [visible, closed, checkin]);
  if (!visible || !checkin || closed) return null;
  const session=checkin.session;
  async function answer(choice:CheckinAnswer) {
    if (!checkin || saving.current) return;
    const value=choice==="partial" ? Number(minutes) : null;
    if (value!==null && (!Number.isInteger(value) || value<1 || value>(session.estimated_duration ? session.estimated_duration-1 : 1440))) {
      setMessage("Enter the number of minutes you did."); return;
    }
    saving.current=true;setBusy(true);setMessage("");
    try {
      await answerSession(userId,checkin,choice,value);
      setClosed(true);
      dispatchPlannerSyncFinished();
      for(const key of ["calendar-tasks","daily-tasks","milestones","campaign-milestone-activity","ritual-history","companion-planner-stat-signals","planner-events","completed-ritual-times"]) {
        void client.invalidateQueries({queryKey:[key]});
      }
    } catch {
      setMessage("Couldn’t record that answer. Check Agenda for changes or try again.");
    } finally {saving.current=false;setBusy(false);}
  }
  return <section ref={acknowledge} aria-label="Yesterday’s session" className="mx-3 my-2 shrink-0 rounded-xl border border-border bg-card p-3 text-sm">
    {checkin.detail && <p className="mb-1 text-muted-foreground">{checkin.detail}</p>}
    <p className="font-semibold">How did {session.task_text} go yesterday{session.estimated_duration ? ` (${session.estimated_duration} minutes)` : ""}?</p>
    {partial ? <form onSubmit={event=>{event.preventDefault();void answer("partial");}} className="flex flex-wrap items-center gap-2">
      <label>Minutes completed <input className="w-16 rounded border bg-background p-2" type="number" inputMode="numeric" min={1} max={session.estimated_duration ? session.estimated_duration-1 : 1440} required value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>
      <Button disabled={busy} type="submit">Record minutes</Button><Button type="button" variant="ghost" disabled={busy} onClick={()=>setPartial(false)}>Back</Button>
    </form> : <div className="flex flex-wrap gap-1">
      <Button disabled={busy} onClick={()=>void answer("done")}>I did it</Button>
      {session.estimated_duration!==1 && <Button variant="ghost" disabled={busy} onClick={()=>setPartial(true)}>Some of it</Button>}
      <Button variant="ghost" disabled={busy} onClick={()=>void answer("skipped")}>Skipped it</Button>
      <Button variant="ghost" disabled={busy} onClick={()=>void answer("moved")}>Moved it</Button>
      <Button variant="ghost" disabled={busy} onClick={()=>void answer("dismissed")}>Dismiss</Button>
    </div>}
    {message && <p role="alert">{message}</p>}
  </section>;
}
