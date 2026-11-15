import {describe,expect,it} from "vitest";
import type {Milestone} from "@/hooks/useMilestones";
import {sessionForecast,outcomeAfterPractice,type Activity} from "./campaignForecast";
import {practiceStep,startingPointQuestion} from "./practice";

const count={id:"four",title:"Four dinners",target_value:4,target_date:"2026-11-13",linked_habit_ids:["cook"],helper_habit_ids:["prep"],measure_kind:"ritual_completions"} as Milestone;
const skill={...count,id:"solo",title:"Cook independently",measure_kind:"manual" as const,target_value:null};
const cooking={id:"cook",title:"Cook",frequency:"custom",custom_days:[2,4]};
const entry=(id:string,day:string,kind:Activity["kind"]="ritual",done=true):Activity=>({id,day,kind,done,title:id,marked:done ? day+"T12:00:00" : null});
describe("campaign guidance",()=>{
  it("forecasts only counting sessions and explains a shortfall after a skip",()=>{
    const data=[entry("prep","2026-11-09"),entry("cook","2026-11-04"),entry("cook","2026-11-06"),entry("cook","2026-11-11","booking",false)];
    const result=sessionForecast(count,[{...cooking,ritual_settings:{exceptions:{"2026-11-13":{kind:"skip"}}}}],data,"2026-11-09","2026-11-01");
    expect(result.evidence.map(a=>a.day)).toEqual(["2026-11-04","2026-11-06"]);
    expect(result).toMatchObject({remaining:2,byTarget:["2026-11-11"],nextAfter:"2026-11-18"});
  });
  it("counts a moved session once, omits completed today, and respects paused rituals",()=>{
    const h={...cooking,ritual_settings:{exceptions:{"2026-11-13":{kind:"move" as const,to:"2026-11-12"}}}};
    expect(sessionForecast(count,[h],[entry("cook","2026-11-11")],"2026-11-11","2026-11-01").byTarget).toEqual(["2026-11-12"]);
    expect(sessionForecast(count,[{...cooking,ritual_settings:{paused:true}}],[],"2026-11-09","2026-11-01").byTarget).toEqual([]);
  });
  it("shows early outcomes only following a relevant completed session and honors a skip",()=>{
    const seen=entry("cook","2026-11-09");
    expect(outcomeAfterPractice([count,skill],[seen],"2026-11-09")).toBe(skill);
    expect(outcomeAfterPractice([skill],[entry("prep","2026-11-09")],"2026-11-09")).toBeNull();
    expect(outcomeAfterPractice([{...skill,outcome_prompt_dismissed:true}],[seen],"2026-11-09")).toBeNull();
    expect(outcomeAfterPractice([skill],[seen],"2026-11-10")).toBeNull();
  });
  it("uses exact linked task IDs for one-off and repeated manual quests",()=>{
    const m={...count,measure_kind:"task_completions" as const,linked_habit_ids:[],linked_task_ids:["a","b"]};
    const result=sessionForecast(m,[],[entry("a","2026-11-08","task"),entry("b","2026-11-12","task",false),entry("other","2026-11-11","task")],"2026-11-09","2026-11-01");
    expect(result.evidence.map(e=>e.id)).toEqual(["a"]); expect(result.byTarget).toEqual(["2026-11-12"]);
  });
  it("keeps an unchecked Reading session unconfirmed and separates an explicit partial from full sessions",()=>{
    const m={...count,measure_kind:"task_completions" as const,linked_task_ids:["r1","r2","r3"],linked_habit_ids:[]};
    const data=[entry("r1","2026-11-06","task"),{...entry("r2","2026-11-08","task",false),outcome:"partial",recorded_minutes:12},
      {...entry("r3","2026-11-09","task",false),outcome:"dismissed",title:"Reading"}];
    const forecast=sessionForecast(m,[],data,"2026-11-10","2026-11-01");
    expect(forecast.unconfirmed.map(a=>a.id)).toEqual(["r3"]);
    expect(forecast.partial.map(a=>a.recorded_minutes)).toEqual([12]);
    expect(forecast.evidence.map(a=>a.id)).toEqual(["r1"]);
    expect(m.target_value).toBe(4);
  });
  it("asks a targeted baseline question only when missing and uses authored practice directions first",()=>{
    expect(startingPointQuestion("Cook more","")).toContain("already cook");
    expect(startingPointQuestion("Cook more","20 minutes on weekdays")).toContain("already cook");
    expect(startingPointQuestion("Cook more","I cook three nights a week")).toBeNull();
    expect(startingPointQuestion("Cook three new dinners by Friday","")).toBeNull();
    expect(practiceStep("Choose a new sauce.","Cook independently","Wednesday cooking")).toBe("Choose a new sauce.");
    expect(practiceStep(null,"Cook independently","Cook")).toContain("from memory");
  });
});
