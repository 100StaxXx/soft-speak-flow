import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect,it,vi } from "vitest";
import { ExtraMilestoneSession } from "./ExtraMilestoneSession";
import type { Milestone } from "@/hooks/useMilestones";

const fake=vi.hoisted(()=>({availability:vi.fn(),rpc:vi.fn()}));
vi.mock("@/hooks/useCalendarIntegrations",()=>({useCalendarIntegrations:()=>({reloadScheduleSources:async()=>({connections:[],calendarsLoading:false})})}));
vi.mock("@/services/questScheduleAvailability",()=>({loadQuestScheduleAvailability:fake.availability}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc:fake.rpc}}));
vi.mock("@/utils/plannerSync",()=>({dispatchPlannerSyncFinished:vi.fn()}));
it("rechecks an offered slot and requires new confirmation when the last minute gets booked",async()=>{
  const day="2099-11-12", m={id:"four",user_id:"owner",epic_id:"cook",measure_kind:"ritual_completions",target_date:day,linked_habit_ids:["wed"]} as Milestone;
  const empty={tasks:[],events:[],incomplete:false};
  const booked={...empty,tasks:[{id:"other",task_text:"Booking",task_date:day,scheduled_time:"20:44",estimated_duration:16}]};
  fake.availability.mockResolvedValueOnce(empty).mockResolvedValue(booked);
  fake.rpc.mockResolvedValue({error:null});
  const close=vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><ExtraMilestoneSession m={m} today={day} rituals={[{id:"wed",title:"Cook dinner",frequency:"custom",custom_days:[],preferred_time:"20:15",estimated_minutes:30}]} activity={[]} onClose={close}/></QueryClientProvider>);
  expect(await screen.findByText(/at 20:15/)).toBeInTheDocument();
  expect(fake.rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Add this session"));
  expect(await screen.findByText(/at 21:00/)).toBeInTheDocument();
  expect(fake.rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Add this session"));
  await waitFor(()=>expect(close).toHaveBeenCalled());
  expect(fake.rpc).toHaveBeenCalledWith("add_milestone_session",expect.objectContaining({p_source:"wed",p_day:day,p_time:"21:00",p_minutes:30}));
});
