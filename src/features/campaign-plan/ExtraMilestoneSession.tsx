import {useEffect,useRef,useState} from "react";
import {addDays, format, parseISO} from "date-fns";
import {useQueryClient} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {useCalendarIntegrations} from "@/hooks/useCalendarIntegrations";
import {supabase} from "@/integrations/supabase/client";
import {loadQuestScheduleAvailability} from "@/services/questScheduleAvailability";
import {analyzeQuestSchedule} from "@/utils/questScheduleConflicts";
import {dispatchPlannerSyncFinished} from "@/utils/plannerSync";
import {ritualScheduledOnDate} from "@/shared/ritualSchedule";
import type {PlannedRitual} from "@/utils/ritualPlan";
import type {Milestone} from "@/hooks/useMilestones";
import type {Activity} from "./campaignForecast";

interface Option {id:string;title:string;minutes:number;time:string;ritual?:PlannedRitual}
export function ExtraMilestoneSession({m,rituals,activity,today,onClose,onKeep=onClose}:{m:Milestone;rituals:PlannedRitual[];activity:Activity[];today:string;onClose:()=>void;onKeep?:()=>void}) {
  const options:Option[] = m.measure_kind === "ritual_completions" ? rituals.filter(h=>m.linked_habit_ids?.includes(h.id) && !h.ritual_settings?.paused)
    .map(h=>({id:h.id,title:h.title,minutes:h.estimated_minutes || 30,time:h.preferred_time?.slice(0,5) || "09:00",ritual:h}))
    : activity.filter(a=>a.kind==="task" && m.linked_task_ids?.includes(a.id)).map(a=>({id:a.id,title:a.title,minutes:a.minutes || 30,time:a.time?.slice(0,5) || "09:00"}));
  const deadline=m.target_date?.slice(0,10) ?? today;
  const [source,setSource]=useState(options[0]?.id ?? "");
  const selected=options.find(o=>o.id===source);
  function alreadyScheduled(o:Option,day:string) {
    return !!o.ritual && (ritualScheduledOnDate(o.ritual,day) || activity.some(a=>a.id===o.id && a.day===day));
  }
  function initialDay(o?:Option) {
    let day=today;
    while(o && day<deadline && alreadyScheduled(o,day)) day=format(addDays(parseISO(day),1),"yyyy-MM-dd");
    return day;
  }
  const [day,setDay]=useState(()=>initialDay(selected));
  const [time,setTime]=useState(selected?.time ?? "09:00");
  const [offered,setOffered]=useState<string|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [id]=useState(()=>crypto.randomUUID());
  const calendars=useCalendarIntegrations({enabled:true});
  const client=useQueryClient();
  async function check(save:boolean) {
    if(lock.current || !selected) return;
    lock.current=true;setBusy(true);setMessage("");
    try {
      if(!day || day<today || day>deadline) throw Error("Choose a date before the deadline that has room for another session.");
      let start=save ? offered! : time;
      const now=new Date();
      if(!start) throw Error("Choose a start time.");
      if(parseISO(day+"T"+start)<=now) {
        if(save) throw Error("That time has passed. Check for a new time.");
        const rounded = new Date(Math.ceil((now.getTime()+60000)/300000)*300000);
        if(format(rounded,"yyyy-MM-dd")===day) start=format(rounded,"HH:mm");
      }
      const draft={id,task_date:day,task_text:selected.title,scheduled_time:start,estimated_duration:selected.minutes};
      const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone;
      const last=save ? day : [deadline,format(addDays(parseISO(day),6),"yyyy-MM-dd")].sort()[0];
      const snapshot=await loadQuestScheduleAvailability(draft,{...await calendars.reloadScheduleSources(),userId:m.user_id,timezone,cachedTasks:[],cachedEvents:[],excludedEventKeys:new Set()},{startDate:day,throughDate:last});
      if(snapshot.incomplete) throw Error("Some schedule data could not be read. Retry before adding this session.");
      let slot:string|null=null;
      let foundDay=day;
      for(let d=parseISO(day);format(d,"yyyy-MM-dd")<=last;d=addDays(d,1)) {
        foundDay=format(d,"yyyy-MM-dd");
        const from=foundDay===day ? start : time;
        if(alreadyScheduled(selected,foundDay) || parseISO(foundDay+"T"+from)<=now) continue;
        const analysis=analyzeQuestSchedule({...draft,task_date:foundDay,scheduled_time:from},snapshot.tasks,snapshot.events,timezone,new Set(),snapshot.commitments);
        const [hh,mm]=from.split(":").map(Number);
        slot=analysis.invalidTime || analysis.conflicts.length || hh*60+mm+selected.minutes>1440 ? analysis.nextTime : from;
        if(slot) break;
      }
      if(!slot) throw Error("No full session fits in the checked dates. Choose another time or day.");
      if(!save || slot!==offered) {
        setDay(foundDay);setOffered(slot);
        if(save) setMessage("That time was booked. Review the new time before adding it.");
        return;
      }
      const {error}=await supabase.rpc("add_milestone_session",{p_milestone:m.id,p_source:selected.id,p_day:day,p_time:slot,p_minutes:selected.minutes,p_id:id});
      if(error) throw error;
      for(const key of ["milestones","campaign-milestone-activity","daily-tasks","calendar-tasks","manual-campaign-tasks"]) void client.invalidateQueries({queryKey:[key]});
      dispatchPlannerSyncFinished();onClose();
    } catch(e) {
      setOffered(null);setMessage(e && typeof e==="object" && "message" in e ? String(e.message) : "Could not check this time. Try again.");
    } finally {lock.current=false;setBusy(false);}
  }
  const searched=useRef(false);
  useEffect(()=>{
    if(!searched.current && selected) { searched.current=true;void check(false); }
  },[selected?.id]);
  return <fieldset disabled={busy} className="space-y-2 rounded-xl border p-3"><legend>Find one more time</legend>
    {options.length===0 ? <p>No active linked activity is available to schedule.</p> : <>
      <label className="block">Activity<select value={source} onChange={e=>{const o=options.find(item=>item.id===e.target.value)!;setSource(o.id);setDay(initialDay(o));setTime(o.time);setOffered(null);}}>{options.map(o=><option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
      <label className="block">Date<input type="date" value={day} min={today} max={deadline} onChange={e=>{setDay(e.target.value);setOffered(null);}}/></label>
      <label className="block">Start looking at<input type="time" value={time} onChange={e=>{setTime(e.target.value);setOffered(null);}}/></label>
      {offered && <p>{selected?.title} · {day} at {offered} · {selected?.minutes} min</p>}
      {busy && <p role="status">Checking your schedule…</p>}
      <Button onClick={()=>void check(!!offered)}>{offered ? "Add this session" : "Check available time"}</Button></>}
    <Button variant="ghost" onClick={onKeep}>Keep my plan</Button>
    {message && <p role="status">{message}</p>}
  </fieldset>;
}
