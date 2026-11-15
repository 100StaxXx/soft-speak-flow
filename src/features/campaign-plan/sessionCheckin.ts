import { addDays, format, parseISO } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { externalCalendarEventKey, type ExternalCalendarEvent } from "@/types/externalCalendar";
import { projectQuest } from "@/utils/zonedQuest";
import { calendarZonedDate } from "@/utils/calendarTime";
import { scheduleReadiness } from "@/services/scheduleReadiness";
import type { ScheduleAvailabilityOptions } from "@/services/questScheduleAvailability";
import { loadConnectionEvents } from "@/hooks/useExternalCalendarEvents";
import { withTimeout } from "@/utils/asyncTimeout";
import { syncImportedCalendarQuest } from "@/services/calendarQuestSync";
import { fetchDailyTaskByIdRemote, type DailyTask } from "@/services/dailyTasksRemote";
import { getPlannerRecord, upsertPlannerRecord } from "@/utils/plannerLocalStore";
import { withPlannerRemoteSyncLock } from "@/utils/plannerSync";
import type { CalendarQuestImport } from "@/hooks/useCalendarQuestImports";

export interface Session {
  id: string;
  task_text: string;
  task_date: string;
  scheduled_time: string | null;
  estimated_duration: number | null;
  schedule_timezone?: string | null;
}
type Sources = Pick<ScheduleAvailabilityOptions, "connections" | "visibleCalendars" | "calendarsLoading">;
export type CheckinAnswer = "done" | "partial" | "moved" | "skipped" | "dismissed";
export interface Checkin { session: Session; detail: string; token: string }

export function inspectSession(session: Session, events: ExternalCalendarEvent[], linked: Set<string>, zone: string, incomplete: boolean) {
  const local = projectQuest(session, zone);
  const ownEvents = events.filter(event => linked.has(externalCalendarEventKey(event)));
  // Providers can reuse the same ID across instances of a recurring event.
  if (ownEvents.length === 1 && !ownEvents[0].isRecurring && ownEvents[0].taskDate !== local.task_date) return null;
  const start = local.scheduled_time && calendarZonedDate(local.task_date,local.scheduled_time.slice(0,5),zone).getTime();
  const end = typeof start === "number" && local.estimated_duration ? start + local.estimated_duration * 60000 : null;
  const overlap = typeof start === "number" && end !== null && events.some(event =>
    !linked.has(externalCalendarEventKey(event)) && !event.isAllDay && event.availability !== "free" &&
    Date.parse(event.startDate) < end && Date.parse(event.endDate) > start);
  if (overlap) return "Another calendar booking overlapped this session.";
  if (incomplete || linked.size > 0 && !ownEvents.length) return "I couldn’t verify the whole calendar for that session.";
  return "";
}

export async function loadSessionCheckin(userId:string,today:string,token:string,reloadSources:()=>Promise<Sources>,signal?:AbortSignal):Promise<Checkin|null> {
  if (await scheduleReadiness(userId)) throw new Error("Agenda is still syncing");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const {data,error} = await supabase.rpc("quest_checkin_candidates",{p_zone:zone})
    .select("id,task_text,task_date,scheduled_time,estimated_duration,schedule_timezone");
  if (error) throw error;
  const sessions = (data ?? []).flatMap(s=>s.task_date ? [{...s, task_date:s.task_date}] : []);
  if (!sessions.length) return null;
  const ids = sessions.map(s=>s.id);
  const [imports,exports,sources] = await Promise.all([
    supabase.from("calendar_quest_imports" as never).select("*").eq("user_id",userId).in("task_id",ids),
    supabase.from("quest_calendar_links").select("task_id,provider,connection_id,external_calendar_id,external_event_id").eq("user_id",userId).in("task_id",ids),
    reloadSources(),
  ]);
  if (imports.error || exports.error) throw imports.error || exports.error;
  const links = (imports.data ?? []) as CalendarQuestImport[];
  const yesterday = format(addDays(parseISO(today),-1),"yyyy-MM-dd");
  const range = {
    startDate:calendarZonedDate(yesterday,"00:00",zone).toISOString(),
    endDate:calendarZonedDate(format(addDays(parseISO(today),8),"yyyy-MM-dd"),"00:00",zone).toISOString(),
  };
  const calendars=sources.connections.flatMap(connection=>
    [...new Set(sources.visibleCalendars?.[connection.provider] ?? [connection.primary_calendar_id ?? ""])].map(calendarId=>({...connection,primary_calendar_id:calendarId})));
  const results=await Promise.allSettled(calendars.map(connection=>withTimeout(()=>loadConnectionEvents(connection,range),
    {timeoutMs:10000,operation:"Check yesterday’s calendar"})));
  const events=results.flatMap(result=>result.status==="fulfilled" ? result.value : []);
  const calendarIncomplete=sources.calendarsLoading || results.some(result=>result.status==="rejected");
  for (const session of sessions) {
    const linked = links.filter(l=>l.task_id===session.id && l.sync_enabled);
    let incomplete=!!calendarIncomplete;
    for (const link of linked) {
      try { if (await syncImportedCalendarQuest(link,userId,undefined,true)!=="checked") incomplete=true; }
      catch { incomplete=true; }
    }
    const keys = new Set(linked.filter(l=>l.resource_kind==="event").map(l=>externalCalendarEventKey({provider:l.provider,connectionId:l.connection_id,calendarId:l.calendar_id,id:l.external_id})));
    for (const l of exports.data ?? []) if (l.task_id===session.id) keys.add(externalCalendarEventKey({
      provider:l.provider as ExternalCalendarEvent["provider"],connectionId:l.connection_id,calendarId:l.external_calendar_id,id:l.external_event_id}));
    const detail = inspectSession(session,events,keys,zone,incomplete);
    if (detail===null) continue;
    if (await scheduleReadiness(userId)) throw new Error("Agenda is still syncing");
    if (signal?.aborted || document.visibilityState==="hidden") return null;
    const claim = await supabase.rpc("claim_quest_checkin",{p_task:session.id,p_day:session.task_date,p_time:session.scheduled_time,
      p_duration:session.estimated_duration,p_zone:zone,p_token:token});
    if (claim.error) throw claim.error;
    if (claim.data) return {session,detail,token};
  }
  return null;
}

export async function answerSession(userId: string, {session, token}: Checkin, answer: CheckinAnswer, minutes: number | null) {
  await withPlannerRemoteSyncLock(userId, async () => {
    const { error } = await supabase.rpc("answer_quest_checkin", {
      p_task: session.id, p_day: session.task_date, p_time: session.scheduled_time,
      p_duration: session.estimated_duration, p_token: token, p_answer: answer, p_minutes: minutes,
    });
    if (error) throw error;

    // The check-in is on today's screen, but the card belongs to the original day.
    // Keep partial and unconfirmed outcomes there too, even if that day was never opened.
    try {
      const saved = await fetchDailyTaskByIdRemote(userId, session.id);
      if (!saved) return;
      const cached = await getPlannerRecord<DailyTask>("daily_tasks", saved.id);
      await upsertPlannerRecord("daily_tasks", cached ? {
        ...cached,
        completed: saved.completed,
        completed_at: saved.completed_at,
        actual_time_spent: saved.actual_time_spent,
        session_outcome: saved.session_outcome,
        agenda_milestone_credit: saved.agenda_milestone_credit,
      } : saved);
    } catch {
      // The answer already committed. The normal planner refresh can retry the read.
      console.warn("Could not refresh the checked-in quest in local Agenda storage.");
    }
  });
}
