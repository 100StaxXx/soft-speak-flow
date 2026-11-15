vi.mock('@/hooks/useCampaignScheduleReview',()=>({useCampaignScheduleReview:()=>({review:mock.review,checking:false,conflictDialog:null})}));
import { beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { ManualCampaignBuilder } from "./ManualCampaignBuilder";
const mock = vi.hoisted(() => ({ save: vi.fn(), review: vi.fn() }));
vi.mock("@/hooks/useManualCampaignCreation", () => ({ useManualCampaignCreation: () => ({ mutateAsync: mock.save, isPending: false }) }));
const setup = () => {
  const props = { onBack: vi.fn(), onCreated: vi.fn(), userId: "manual-test-user" };
  const view = render(<ManualCampaignBuilder {...props} />);
  return { ...props, ...view };
};
const fill = () => {
  fireEvent.change(screen.getByLabelText("Campaign name"), { target: { value: "My first race" } });
  fireEvent.change(screen.getByLabelText("Task name"), { target: { value: "Easy run" } });
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: "07:45" } });
  fireEvent.change(screen.getByLabelText("Minutes"), { target: { value: "25" } });
};
  beforeEach(() => { sessionStorage.clear(); mock.save.mockReset().mockResolvedValue({}); mock.review.mockReset().mockImplementation(async (drafts) => drafts); });
describe("manual campaign builder", () => {

  it("requires review and saves the exact choices only after confirmation", async () => {
    const props = setup(); fill();
    fireEvent.click(screen.getByRole("button", { name: "Review campaign" }));
    expect(mock.save).not.toHaveBeenCalled();
    expect(screen.getByText(/at 07:45 · 25 min/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create campaign" }));
    await waitFor(() => expect(props.onCreated).toHaveBeenCalledWith("My first race", expect.arrayContaining([expect.objectContaining({ title: "Easy run", time: "07:45", minutes: 25 })])));
    expect(mock.save).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("keeps the draft and same request ID after a failed save, then allows retry", async () => {
    mock.save.mockRejectedValueOnce(new Error("Connection interrupted"));
    setup(); fill(); fireEvent.click(screen.getByRole("button", { name: "Review campaign" }));
    fireEvent.click(screen.getByRole("button", { name: "Create campaign" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Connection interrupted");
    fireEvent.click(screen.getByRole("button", { name: "Create campaign" }));
    await waitFor(() => expect(mock.save).toHaveBeenCalledTimes(2));
    expect(mock.save.mock.calls[0][0]).toEqual(mock.save.mock.calls[1][0]);
  });
  it("keeps milestone edits through review and saves linked tasks with the campaign", async () => {
    setup(); fill();
    fireEvent.click(screen.getByRole("button",{name:"Add milestone"}));
    fireEvent.change(screen.getByLabelText("Milestone name"),{target:{value:"Finish a run"}});
    fireEvent.click(screen.getByRole("checkbox",{name:"Easy run"}));
    fireEvent.click(screen.getByRole("checkbox",{name:"Count completed tasks automatically"}));
    fireEvent.click(screen.getByRole("button",{name:"Review campaign"}));
    expect(screen.getByRole("region",{name:"Milestones to create"})).toHaveTextContent("Easy run");
    fireEvent.click(screen.getByRole("button",{name:"Edit"}));
    expect(screen.getByLabelText("Milestone name")).toHaveValue("Finish a run");
    fireEvent.click(screen.getByRole("button",{name:"Review campaign"}));
    fireEvent.click(screen.getByRole("button",{name:"Create campaign"}));
    await waitFor(() => expect(mock.save).toHaveBeenCalledWith(expect.objectContaining({milestones:[expect.objectContaining({title:"Finish a run",target_count:1,task_positions:[0]})]})));
  });
  it("blocks incomplete schedules without assigning an arbitrary time", () => {
    setup(); fill(); fireEvent.change(screen.getByLabelText("Time"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Review campaign" }));
    expect(screen.getByRole("alert")).toHaveTextContent("needs a time"); expect(mock.save).not.toHaveBeenCalled();
  });
  it("restores the local draft when closed and reopened", () => {
    const first = setup(); fill(); first.unmount(); setup();
    expect(screen.getByLabelText("Campaign name")).toHaveValue("My first race");
    expect(screen.getByLabelText("Time")).toHaveValue("07:45");
  });
  it("returns the edited draft to Pathfinder without saving", () => {
    const props = setup(); fill();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(props.onBack).toHaveBeenCalledWith(expect.objectContaining({ title: "My first race", tasks: expect.arrayContaining([expect.objectContaining({ time: "07:45" })]) }));
    expect(mock.save).not.toHaveBeenCalled();
  });
  it("lets the user add, reorder, duplicate and remove tasks", () => {
    setup(); fill(); fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    const second = within(screen.getByRole("group", { name: "Task 2" }));
    fireEvent.change(second.getByLabelText("Task name"), { target: { value: "Buy shoes" } });
    fireEvent.click(screen.getByRole("button", { name: "Move task 2 up" }));
    expect(within(screen.getByRole("group", { name: "Task 1" })).getByLabelText("Task name")).toHaveValue("Buy shoes");
    fireEvent.click(screen.getByRole("button", { name: "Duplicate task 1" }));
    expect(screen.getAllByRole("group", { name: /^Task \d+$/ })).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Remove task 1" }));
    expect(screen.getAllByRole("group", { name: /^Task \d+$/ })).toHaveLength(2);
  });
});

it('does not persist any campaign when schedule review is cancelled',async()=>{
 mock.review.mockResolvedValue(null);setup();fill();fireEvent.click(screen.getByRole('button',{name:'Review campaign'}));fireEvent.click(screen.getByRole('button',{name:'Create campaign'}));
 await waitFor(()=>expect(mock.review).toHaveBeenCalled());expect(mock.save).not.toHaveBeenCalled();expect(screen.getByText(/at 07:45/)).toBeInTheDocument();
});
it('saves the adjusted time chosen in conflict review',async()=>{
 mock.review.mockImplementation(async drafts=>drafts.map((d:any)=>({...d,scheduled_time:'10:15'})));const props=setup();fill();fireEvent.click(screen.getByRole('button',{name:'Review campaign'}));fireEvent.click(screen.getByRole('button',{name:'Create campaign'}));
 await waitFor(()=>expect(props.onCreated).toHaveBeenCalledWith('My first race',expect.arrayContaining([expect.objectContaining({time:'10:15'})])));expect(mock.save.mock.calls[0][0].tasks[0].time).toBe('10:15');
});

it('reviews a three-date repeat as one task, checks all dates, and saves all three',async()=>{
 const task={id:'b9117095-0fae-48f8-87c0-75f472a781d0',title:'Practice',date:'2026-11-01',time:'08:00',minutes:20,repeat:'daily' as const,repeatUntil:'2026-11-03',notes:''};
 const created=vi.fn();
 render(<ManualCampaignBuilder userId="series-test" onCreated={created} onBack={vi.fn()} initialDraft={{id:'request',title:'My campaign',description:'',startDate:task.date,endDate:task.repeatUntil,tasks:[task]}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Review campaign'}));
 expect(screen.getByText(/1 scheduled task/)).toBeInTheDocument();
 expect(screen.getByText(/3 dates through/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Create campaign'}));
 await waitFor(()=>expect(created).toHaveBeenCalledTimes(1));
 expect(mock.review.mock.calls[0][0]).toHaveLength(3);
 expect(mock.save.mock.calls[0][0].tasks.map((t:{manual_series_id:string})=>t.manual_series_id)).toEqual([task.id,task.id,task.id]);
 expect(created.mock.calls[0][1]).toHaveLength(1);
});
