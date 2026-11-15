import { describe, expect, it } from "vitest";
import type { JourneyMilestone, JourneyRitual } from "@/hooks/useJourneySchedule";
import { checkMilestone, milestoneRule, storedMilestoneRule } from "./milestoneProgression";

const meal: JourneyRitual = {id:"cook",title:"Cook",description:"",frequency:"custom",customDays:[2,4],difficulty:"easy"};
const prep: JourneyRitual = {...meal,id:"prep",title:"Prep",customDays:[0]};
const m: JourneyMilestone = {id:"m",title:"Cook four times",description:"Four actual sessions",targetDate:"2026-11-20",isPostcardMilestone:false,milestonePercent:50,phaseName:"Practice",phaseOrder:1,completionTarget:4,timing:{ritualId:"cook",occurrence:6}};
describe("campaign milestone evidence",()=>{
  it("keeps a skill or older draft manual even when its date is based on four sessions",()=>{
    for (const entry of [m,{...m,completionBasis:"outcome" as const}]) {
      expect(storedMilestoneRule(milestoneRule(entry),()=> "saved-cook")).toMatchObject({linked_habit_ids:["saved-cook"],measure_kind:"manual",auto_complete:false,target_value:null});
    }
  });
  it("counts only linked weekdays and finds the earliest feasible date",()=>{
    const counted={...m,completionBasis:"sessions" as const};
    expect(checkMilestone(counted,[meal,prep],"2026-11-09","2026-11-30")).toBeNull();
    expect(checkMilestone({...counted,targetDate:"2026-11-13"},[meal,prep],"2026-11-09","2026-11-30")).toContain("Only 2 of 4 sessions fit by the target date. The earliest date that fits is 2026-11-20.");
    expect(storedMilestoneRule(milestoneRule(counted),id=>id==="cook"?"saved-cook":undefined)).toMatchObject({linked_habit_ids:["saved-cook"],target_value:4,auto_complete:true});
  });
  it("keeps an edited target and rejects a removed supporting ritual",()=>{
    const edited={...m,rule:{doneWhen:"Eight cooking check-ins",sessionTarget:8,ritualIds:["cook"]}};
    expect(checkMilestone(edited,[prep],"2026-11-09","2026-11-30")).toMatch(/ritual changed/);
    expect(checkMilestone(edited,[meal],"2026-11-09","2026-11-30")).toContain("Only 6 of 8");
    expect(()=>storedMilestoneRule(edited.rule,()=>undefined)).toThrow(/missing/);
  });
});

