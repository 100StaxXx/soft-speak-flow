import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { Milestone } from "@/hooks/useMilestones";
import { CampaignRitualTransition } from "./CampaignRitualTransition";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({supabase:{rpc}}));
const prior = {id:"four",epic_id:"camp",title:"Four dinners",completed_at:"2026-11-10",milestone_percent:25} as Milestone;
const next = {...prior,id:"solo",title:"Cook independently",done_when:"Cook from memory",completed_at:null,milestone_percent:50,linked_habit_ids:["cook"]};
const cook = {id:"cook",title:"Wednesday cooking",description:"Choose a familiar recipe"};
function show(milestones: Milestone[], habits = [cook]) {
  return render(<QueryClientProvider client={new QueryClient()}><CampaignRitualTransition milestones={milestones} habits={habits}/></QueryClientProvider>);
}
beforeEach(() => { rpc.mockReset().mockResolvedValue({error:null}); });

it("offers no change for elapsed time, a cumulative session target, or a saved choice", () => {
  for (const pair of [[{...prior,completed_at:null},next],[prior,{...next,measure_kind:"ritual_completions" as const}],[prior,{...next,ritual_transition:"kept"}]]) {
    const view = show(pair);
    expect(screen.queryByText("Your next practice")).toBeNull();
    view.unmount();
  }
  expect(rpc).not.toHaveBeenCalled();
});
it("previews real ritual notes and only applies the edited text on confirmation", async () => {
  show([next,prior]);
  fireEvent.click(screen.getByText("Review ritual change"));
  const notes = screen.getByRole("textbox");
  expect(notes).toHaveValue("Choose a familiar recipe\n\nMake a familiar dish. Try the next step from memory, then check the recipe when you need it.");
  fireEvent.change(notes,{target:{value:"Cook Friday dinner from memory"}});
  expect(rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Apply to this ritual"));
  expect(rpc).toHaveBeenCalledWith("decide_campaign_ritual_transition",expect.objectContaining({p_previous:"four",p_next:"solo",p_habit:"cook",p_original:cook.description,p_notes:"Cook Friday dinner from memory",p_keep:false}));
  await waitFor(() => expect(screen.queryByText("Your next practice")).toBeNull());
});
it("keeps the choice available after a failure, then records keep routine",async () => {
  rpc.mockResolvedValueOnce({error:{message:"Connection lost"}});
  show([prior,next]);
  fireEvent.click(screen.getByText("Keep my routine"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Connection lost");
  fireEvent.click(screen.getByText("Keep my routine"));
  expect(rpc).toHaveBeenLastCalledWith("decide_campaign_ritual_transition",expect.objectContaining({p_keep:true}));
  await waitFor(() => expect(screen.queryByText("Your next practice")).toBeNull());
});

