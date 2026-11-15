import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Milestone } from "@/hooks/useMilestones";
import { Drawer } from "@/components/ui/drawer";
import { MilestoneDetailDrawer } from "./MilestoneDetailDrawer";
import { MILESTONE_XP_REWARDS } from "@/config/xpRewards";
vi.mock("@/hooks/usePlannerPathfinderAppearance", () => ({ usePlannerPathfinderAppearance: () => ({ themeModeClassName: "dark" }) }));
afterEach(cleanup);
const milestone = { id: "m", epic_id: "e", user_id: "u", title: "Run twice", description: null, milestone_percent: 25, completed_at: null, target_date: null, phase_name: null, phase_order: 0, is_postcard_milestone: true, chapter_number: 1, is_surfaced: false, surfaced_at: null } satisfies Milestone;
it.each([true, false])("retains milestone completion and its existing XP reward (celebration: %s)", celebration => {
 const complete=vi.fn(), item={...milestone,is_postcard_milestone:celebration};
 render(<Drawer open><MilestoneDetailDrawer embedded milestone={item} isOpen onClose={()=>{}} onComplete={complete} onUncomplete={()=>{}} isCompleting={false} status="pending" /></Drawer>);
 expect(screen.getByText(`+${celebration?MILESTONE_XP_REWARDS.POSTCARD:MILESTONE_XP_REWARDS.REGULAR} XP`)).toBeInTheDocument();
 expect(screen.queryByText(/Cosmiq Story|unlock.*chapter|Reveal chapter/i)).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:/Complete Milestone/}));expect(complete).toHaveBeenCalledWith(item);
});
it("shows evidence from the agenda for task-counted milestones", () => {
 const item={...milestone,measure_kind:"task_completions" as const,auto_complete:true,current_value:1,target_value:2,unit:"tasks"};
 render(<Drawer open><MilestoneDetailDrawer embedded milestone={item} isOpen onClose={()=>{}} onEdit={()=>{}} onComplete={()=>{}} onUncomplete={()=>{}} isCompleting={false} status="pending" /></Drawer>);
 expect(screen.getByLabelText("Measured progress")).toHaveTextContent("Completes automatically");
 expect(screen.queryByRole("button",{name:/Complete Milestone|Edit milestone/})).toBeNull();
});
it("keeps undo for completed milestones without a retired chapter reveal",()=>{
 const undo=vi.fn(),item={...milestone,completed_at:"2026-10-18T12:00:00Z"};
 render(<Drawer open><MilestoneDetailDrawer embedded milestone={item} isOpen onClose={()=>{}} onComplete={()=>{}} onUncomplete={undo} isCompleting={false} status="completed" /></Drawer>);
 expect(screen.queryByRole("button",{name:/Reveal chapter/})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:"Mark Incomplete"}));expect(undo).toHaveBeenCalledWith(item);
 expect(screen.getByRole("button",{name:"Back to milestones"})).toBeInTheDocument();
});
