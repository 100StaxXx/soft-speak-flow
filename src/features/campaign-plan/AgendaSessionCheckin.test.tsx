import { fireEvent,render,screen,waitFor,cleanup } from "@testing-library/react";
import { QueryClient,QueryClientProvider } from "@tanstack/react-query";
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { AgendaSessionCheckin } from "./AgendaSessionCheckin";
import { normalizeExternalCalendarEvent } from "@/types/externalCalendar";
import { createIndexedDbReconnectMock } from "@/test/indexedDbReconnectMock";
import { __resetPlannerLocalDBForTests } from "@/utils/plannerLocalStore";
import { loadLocalDailyTasks } from "@/utils/plannerSync";
import { inspectSession } from "./sessionCheckin";

const fixture=vi.hoisted(()=>({
  session:{id:"reading",task_text:"Reading",task_date:"2026-11-09",scheduled_time:"20:15",schedule_timezone:null,estimated_duration:30},
  fetchQuest:vi.fn(),read:vi.fn(),rpc:vi.fn(),links:[] as object[],available:true,owner:"",calls:[] as string[],
}));
vi.mock("@/hooks/useCalendarIntegrations",()=>({useCalendarIntegrations:()=>({reloadScheduleSources:async()=>({connections:[{id:"account",provider:"apple",primary_calendar_id:"c"}]})})}));
vi.mock("@/services/scheduleReadiness",()=>({scheduleReadiness:async()=>null}));
vi.mock("@/services/calendarQuestSync",()=>({syncImportedCalendarQuest:async()=>{fixture.calls.push("sync");if (!fixture.available) return "checked";return "unverified";}}));
vi.mock("@/hooks/useExternalCalendarEvents",()=>({loadConnectionEvents:fixture.read}));
vi.mock("@/services/dailyTasksRemote",()=>({fetchDailyTaskByIdRemote:fixture.fetchQuest}));

vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc:(...args:unknown[])=>fixture.rpc(...args),from:(table:string)=>({
  select:()=>({eq:()=>({in:async()=>({data:table==="calendar_quest_imports"?fixture.links:[],error:null})})})
})}}));
const date="2026-11-10";
function open() {
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  return render(<QueryClientProvider client={client}><AgendaSessionCheckin userId="user" today={date}/></QueryClientProvider>);
}
function event(id:string,day:string,time:string,end:string) {
  return normalizeExternalCalendarEvent({id,calendarId:"c",connectionId:"account",startDate:day+"T"+time,endDate:day+"T"+end},"apple","Calendar")!;
}
beforeEach(()=>{
  sessionStorage.clear();
  fixture.calls=[];fixture.links=[];fixture.available=true;fixture.owner="";vi.clearAllMocks();
  fixture.read.mockImplementation(async()=>{fixture.calls.push("calendar");return [];});
  fixture.rpc.mockImplementation((name,args)=>{
    if(name==="quest_checkin_candidates") return {select:async()=>({data:[fixture.session],error:null})};
    if(name==="claim_quest_checkin") {
      fixture.calls.push("claim");
      if(!fixture.owner) fixture.owner=args.p_token;
      return Promise.resolve({data:fixture.available && args.p_token===fixture.owner,error:null});
    }
    return Promise.resolve({data:null,error:null});
  });
});
afterEach(cleanup);
describe("Reading from yesterday’s Agenda",()=>{
  it("checks the calendar first, asks about an 8:44 overlap, and accepts 12 actual minutes",async()=>{
    fixture.read.mockImplementation(async()=>{fixture.calls.push("calendar");return [event("other","2026-11-09","20:44","21:10")];});
    open();
    expect(await screen.findByText(/Reading go yesterday.*30 minutes/)).toBeVisible();
    expect(screen.getByText(/booking overlapped/)).toBeVisible();
    expect(fixture.calls).toEqual(["calendar","claim"]);
    fireEvent.click(screen.getByText("Some of it"));
    fireEvent.change(screen.getByLabelText("Minutes completed"),{target:{value:"12"}});
    fireEvent.click(screen.getByText("Record minutes"));
    await waitFor(()=>expect(fixture.rpc).toHaveBeenCalledWith("answer_quest_checkin",expect.objectContaining({p_task:"reading",p_day:"2026-11-09",p_answer:"partial",p_minutes:12})));
  });
  it("recovers a committed claim when the opening render is interrupted",async()=>{
    const rpc=fixture.rpc.getMockImplementation()!;
    let finish!:()=>void;
    fixture.rpc.mockImplementation((name,args)=>{
      const reply=rpc(name,args);
      if(name==="claim_quest_checkin" && fixture.calls.filter(v=>v==="claim").length===1) {
        return new Promise(resolve=>{finish=()=>resolve(reply);});
      }
      return reply;
    });
    const first=open();
    await waitFor(()=>expect(fixture.owner).not.toBe(""));
    expect(screen.queryByText("Dismiss")).toBeNull();
    first.unmount();
    open();
    finish();
    expect(await screen.findByText("Dismiss")).toBeVisible();
    const claims=fixture.rpc.mock.calls.filter(([name])=>name==="claim_quest_checkin");
    expect(claims).toHaveLength(2);
    expect(claims[1][1].p_token).toBe(claims[0][1].p_token);
  });
  it("checks again on the same Agenda opening if sync finishes after an empty read",async()=>{
    let ready=false;
    const rpc=fixture.rpc.getMockImplementation()!;
    fixture.rpc.mockImplementation((name,args)=>name==="quest_checkin_candidates" && !ready
      ? {select:async()=>({data:[],error:null})} : rpc(name,args));
    fixture.read.mockResolvedValue([event("booking","2026-11-09","20:44","21:00")]);
    open();
    await waitFor(()=>expect(fixture.rpc).toHaveBeenCalledWith("quest_checkin_candidates",expect.anything()));
    ready=true;
    fireEvent(window,new Event("planner-sync-finished"));
    expect(await screen.findByText(/booking overlapped/)).toBeVisible();
    fireEvent(window,new Event("planner-sync-finished"));
    expect(screen.getAllByText("Dismiss")).toHaveLength(1);
    expect(fixture.calls.filter(v=>v==="claim")).toHaveLength(1);
  });
  it.each([["I did it","done"],["Moved it","moved"],["Skipped it","skipped"],["Dismiss","dismissed"]])("records %s and keeps the prompt closed on reopening",async(label,answer)=>{
    const first=open();fireEvent.click(await screen.findByText(label));
    await waitFor(()=>expect(screen.queryByText(label)).toBeNull());
    expect(fixture.rpc).toHaveBeenCalledWith("answer_quest_checkin",expect.objectContaining({p_answer:answer,p_day:"2026-11-09"}));
    first.unmount();open();
    await waitFor(()=>expect(fixture.calls.filter(v=>v==="claim")).toHaveLength(2));
    expect(screen.queryByText(label)).toBeNull();
  });
  it("persists the confirmed 8:15 PM Reading card on its original day when its Apple event is gone",async()=>{
    fixture.links=[{task_id:"reading",provider:"apple",connection_id:"account",calendar_id:"c",external_id:"gone",resource_kind:"event",sync_enabled:true}];
    const completed={...fixture.session,user_id:"user",completed:true,completed_at:"2026-11-11T03:00:00Z",session_outcome:"done",actual_time_spent:30};
    __resetPlannerLocalDBForTests();
    vi.stubGlobal("indexedDB",createIndexedDbReconnectMock([{}]));
    fixture.fetchQuest.mockResolvedValue(completed);
    const agenda=open();
    fireEvent.click(await screen.findByText("I did it"));
    try {
      await waitFor(()=>expect(screen.queryByText("I did it")).toBeNull());
      agenda.unmount();
      const reopened=await loadLocalDailyTasks("user",fixture.session.task_date);
      expect(reopened).toEqual([expect.objectContaining(completed)]);
      expect(await loadLocalDailyTasks("user",date)).toEqual([]);
    } finally {
      __resetPlannerLocalDBForTests();
      vi.unstubAllGlobals();
    }
  });
  it("recognizes the linked session moved to Thursday without mistaking an unrelated Reading event for it",async()=>{
    fixture.links=[{task_id:"reading",provider:"apple",connection_id:"account",calendar_id:"c",external_id:"same",resource_kind:"event",sync_enabled:true}];
    fixture.read.mockResolvedValue([event("same","2026-11-12","20:15","20:45")]);
    open();await waitFor(()=>expect(fixture.calls).toContain("sync"));
    expect(fixture.calls).not.toContain("claim");
    expect(screen.queryByText("Skipped it")).toBeNull();
  });
  it("checks a linked task completion before showing Reading",async()=>{
    fixture.available=false;
    fixture.links=[{task_id:"reading",provider:"apple",connection_id:"account",calendar_id:"c",external_id:"reminder",resource_kind:"task",sync_enabled:true}];
    open();await waitFor(()=>expect(fixture.calls).toEqual(["calendar","sync","claim"]));
    expect(screen.queryByText("I did it")).toBeNull();
  });
  it("leaves an unanswered session unconfirmed across Agenda visits",async()=>{
    const first=open();await screen.findByText("I did it");first.unmount();open();
    await waitFor(()=>expect(fixture.calls.filter(v=>v==="claim")).toHaveLength(2));
    expect(screen.queryByText("I did it")).toBeNull();
    expect(fixture.rpc.mock.calls.some(([name])=>name==="answer_quest_checkin")).toBe(false);
  });
  it("reports an unavailable calendar without implying a skip and treats an 8:45 booking as adjacent",()=>{
    const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(inspectSession(fixture.session,[],new Set(),zone,true)).toContain("couldn’t verify");
    expect(inspectSession(fixture.session,[event("other","2026-11-09","20:45","21:00")],new Set(),zone,false)).toBe("");
  });
});
