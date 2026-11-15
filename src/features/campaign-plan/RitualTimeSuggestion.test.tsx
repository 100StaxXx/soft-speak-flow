import {render,screen,fireEvent,cleanup,waitFor} from "@testing-library/react";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
import {afterEach,expect,it,vi} from "vitest";
import {RitualTimeSuggestion} from "./RitualTimeSuggestion";
import {defaultPlannerPreferences,type PlannerEvent} from "../../../supabase/functions/_shared/plannerLearning";
const data=vi.hoisted(()=>({events:[] as PlannerEvent[],tasks:[] as {id:string;habit_source_id:string;scheduled_time:string;completed?:boolean;task_date?:string;session_outcome?:string}[]}));
vi.mock("@/hooks/useAuth",()=>({useAuth:()=>({user:{id:"owner"}})}));
vi.mock("@/features/quest-planner/usePlannerPreferences",()=>({usePlannerPreferences:()=>({events:data.events,preferences:{...defaultPlannerPreferences(),learning_since:"2020-01-01"},save:vi.fn()})}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{from:()=>{const q={select:()=>q,eq:()=>q,in:()=>q,or:()=>q,gte:()=>q,order:()=>q,limit:async()=>({data:data.tasks})};return q;}}}));
afterEach(cleanup);
it("offers 8:30 for Reading only after three completed moves, and opens a review",async()=>{
  const habit={id:"habit",title:"Reading",difficulty:"easy",frequency:"daily",estimated_minutes:30,preferred_time:"20:00"};
  data.tasks=[];data.events=[];
  for(let i=1;i<=3;i++){
    const day=new Date(Date.now()-i*86400000).toISOString().slice(0,10);
    const changed={kind:"edited",title:"Reading",task_id:"reading"+i,task_date:day,before_time:"20:00",after_time:"20:30",created_at:day+"T19:00:00Z"};
    data.events.push(changed,{...changed,kind:"completed",created_at:day+"T21:00:00Z"});
    data.tasks.push({id:changed.task_id,habit_source_id:"habit",scheduled_time:"20:30",completed:true});
  }
  const review=vi.fn();
  const mount=()=>render(<QueryClientProvider client={new QueryClient()}><RitualTimeSuggestion habits={[habit]} review={review}/></QueryClientProvider>);
  mount();
  const button=await screen.findByRole("button",{name:/Review 8:30 PM/i});
  expect(review).not.toHaveBeenCalled();fireEvent.click(button);
  expect(review).toHaveBeenCalledWith({...habit,preferred_time:"20:30"});
  expect(habit.preferred_time).toBe("20:00");
});

it("offers a time review only after three explicitly moved dates and keeps the existing ritual until review",async()=>{
  const habit={id:"habit",title:"Reading",difficulty:"easy",frequency:"daily",estimated_minutes:30,preferred_time:"20:00"};
  const review=vi.fn(); data.events=[];
  const rows=["moved","dismissed","skipped"].map((outcome,i)=>({id:"day"+i,task_date:new Date(Date.now()-(i+1)*86400000).toISOString().slice(0,10),completed:false,habit_source_id:habit.id,scheduled_time:"20:00",session_outcome:outcome}));
  const mount=(client=new QueryClient())=>render(<QueryClientProvider client={client}><RitualTimeSuggestion habits={[habit]} review={review}/></QueryClientProvider>);
  data.tasks=rows;
  const client=new QueryClient(); const first=mount(client);
  await waitFor(()=>expect(client.getQueryCache().getAll().some(query=>query.state.status==="success")).toBe(true));
  expect(screen.queryByText("Review ritual time")).toBeNull(); first.unmount();
  data.tasks=rows.map(row=>({...row,session_outcome:"moved"})); mount();
  const button=await screen.findByRole("button",{name:"Review ritual time"});
  expect(review).not.toHaveBeenCalled();fireEvent.click(button);
  expect(review).toHaveBeenCalledWith(habit);
});
