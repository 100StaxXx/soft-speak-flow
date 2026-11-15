import { QueryClient,QueryClientProvider } from "@tanstack/react-query";
import { render,screen,fireEvent,waitFor } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import type { Milestone } from "@/hooks/useMilestones";
import { MilestoneActivity,OutcomeAfterPractice } from "./MilestoneActivity";
const data=vi.hoisted(()=>({rows:[] as object[],update:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{
 rpc:()=>({abortSignal:async()=>({data:data.rows,error:null})}),
 from:()=>({update:(v:object)=>{data.update(v);return {eq:()=>({eq:()=>({select:()=>({single:async()=>({error:null})})})})};}}),
}}));
vi.mock("@/hooks/useLocalDay",()=>({useLocalDay:()=>"2026-11-09"}));
const count={id:"four",epic_id:"camp",user_id:"user",title:"Cook four dinners",target_value:4,unit:"sessions",target_date:"2026-11-13",measure_kind:"ritual_completions",linked_habit_ids:["cook"],helper_habit_ids:["prep"]} as Milestone;
const skill={...count,id:"solo",title:"Cook independently",measure_kind:"manual" as const,target_value:null};
const rituals=[{id:"cook",title:"Cook dinner",frequency:"weekly",custom_days:[2]},{id:"prep",title:"Choose recipes",frequency:"weekly",custom_days:[0]}];
function show(element:React.ReactNode) {return render(<QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>);}
it("shows the two dinners behind the total and preserves the user's target when they keep the plan",async()=>{
 data.rows=["2026-11-04","2026-11-06"].map(day=>({id:"cook",day,kind:"ritual",done:true,title:"Cook dinner",marked:day+"T18:30:00"}));
 show(<MilestoneActivity m={count} start="2026-11-01" rituals={rituals} canSchedule/>);
 const receipt=await screen.findByText(/2 of 4 sessions/);
 fireEvent.click(receipt);
 expect(screen.getByText(/Helps with preparation: Choose recipes/)).toBeInTheDocument();
 expect(screen.getAllByRole("listitem")).toHaveLength(2);
 expect(screen.getByText(/2 still needed. 1 scheduled by Fri, Nov 13/)).toBeInTheDocument();
 fireEvent.click(screen.getByText("Keep my plan"));
 expect(screen.queryByText("Find one more time")).toBeNull();
});
it("offers an early outcome for the completed dinner and confirms only that milestone",async()=>{
 data.rows=[{id:"cook",day:"2026-11-09",kind:"ritual",done:true,marked:"2026-11-09T18:30:00",title:"Cook dinner"}];
 const confirm=vi.fn().mockResolvedValue(null);
 show(<OutcomeAfterPractice milestones={[count,skill]} confirm={confirm}/>);
 fireEvent.click(await screen.findByText("Yes, mark reached"));
 await waitFor(()=>expect(screen.queryByText("Yes, mark reached")).toBeNull());
 expect(confirm).toHaveBeenCalledWith("solo");
});
it("lets the user skip the outcome without completing it",async()=>{
 data.rows=[{id:"cook",day:"2026-11-09",kind:"ritual",done:true,marked:"2026-11-09T18:30:00",title:"Cook dinner"}];
 const confirm=vi.fn();
 show(<OutcomeAfterPractice milestones={[skill]} confirm={confirm}/>);
 fireEvent.click(await screen.findByText("Skip this question"));
 await waitFor(()=>expect(screen.queryByText("Skip this question")).toBeNull());
 expect(data.update).toHaveBeenCalledWith(expect.objectContaining({outcome_prompt_dismissed:true}));
 expect(confirm).not.toHaveBeenCalled();
});
