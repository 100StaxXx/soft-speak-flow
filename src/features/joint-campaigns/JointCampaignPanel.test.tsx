import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { JointCampaign } from "./api";
import type { Milestone } from "@/hooks/useMilestones";
const state = vi.hoisted(() => ({
  data: null as JointCampaign | null,
  userId: "owner",
  mutate: vi.fn(),
  busy: false,
  error: null as Error | null,
}));
vi.mock("./useJointCampaign", () => ({
  useJointCampaign: () => ({
    data: state.data,
    userId: state.userId,
    isLoading: false,
    error: state.error,
    refetch: vi.fn(),
    mutation: { mutate: state.mutate, isPending: state.busy },
  }),
}));
vi.mock("@/utils/epicInviteShare", () => ({
  buildEpicInviteLink: (code: string) => `cosmiq://join/${code}`,
}));
vi.mock("@/components/ui/sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn() },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn() },
}));
import { JointCampaignPanel } from "./JointCampaignPanel";
const group = (): JointCampaign => ({
  owner_id: "owner",
  active: true,
  invite_code: "CQM-0123456789ABCDEF0123456789ABCDEF",
  invite_expires_at: "2099-01-01",
  members: [
    { user_id: "owner", name: "Alex" },
    { user_id: "member", name: "Sam" },
  ],
  milestones: [
    {
      id: "shared",
      source_id: "source",
      title: "Read together",
      target_date: "2026-11-01",
      milestone_percent: 50,
      celebrated_at: null,
      contributions: [
        { id: "own", user_id: "owner", status: "accepted", completed_at: null },
        {
          id: "other",
          user_id: "member",
          status: "invited",
          completed_at: null,
        },
      ],
    },
  ],
  activity: [],
});
function show() {
  render(
    <JointCampaignPanel
      epicId="campaign"
      milestones={[{ id: "source", title: "Read together" } as Milestone]}
      isActive
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "With others" }));
}
beforeEach(() => {
  state.data = null;
  state.userId = "owner";
  state.busy = false;
  state.error = null;
  state.mutate.mockReset();
});
describe("joint campaign panel", () => {
  it("starts collapsed so the campaign layout stays familiar", () => {
    render(<JointCampaignPanel epicId="campaign" milestones={[]} isActive />);
    expect(screen.getByRole("button", { name: "With others" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(
      screen.queryByText("Enable private invitations"),
    ).not.toBeInTheDocument();
  });
  it("requires explicit activation and explains what is shared", () => {
    show();
    expect(
      screen.getByText(/Personal notes, files and rituals stay private/),
    ).toBeInTheDocument();
    expect(state.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Enable private invitations"));
    expect(state.mutate).toHaveBeenCalledWith({
      action: "enable",
      details: undefined,
    });
  });
  it("shows an actionable failure rather than pretending sharing succeeded", () => {
    state.error = new Error("Not available yet");
    show();
    expect(screen.getByRole("alert")).toHaveTextContent("Not available yet");
    expect(
      screen.queryByText("Enable private invitations"),
    ).not.toBeInTheDocument();
  });
  it("assigns everyone currently in the group explicitly", () => {
    state.data = group();
    show();
    fireEvent.change(screen.getByLabelText("Milestone to share"), {
      target: { value: "source" },
    });
    fireEvent.click(screen.getByText("Share milestone"));
    expect(state.mutate).toHaveBeenCalledWith({
      action: "assign",
      details: { milestone_id: "source", members: ["owner", "member"] },
    });
  });
  it("only exposes mark done for the viewer’s contribution", () => {
    state.data = group();
    show();
    expect(screen.getAllByText("Mark done")).toHaveLength(1);
    fireEvent.click(screen.getByText("Mark done"));
    expect(state.mutate).toHaveBeenCalledWith({
      action: "complete",
      details: { contribution_id: "own" },
    });
  });
  it("offers accept and not now to an invited member, without organizer tools", () => {
    state.data = group();
    state.userId = "member";
    show();
    expect(screen.queryByText("Share milestone")).not.toBeInTheDocument();
    expect(screen.queryByText("Copy invite")).not.toBeInTheDocument();
    expect(screen.queryByText("Mark done")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Accept"));
    expect(state.mutate).toHaveBeenCalledWith({
      action: "accept",
      details: { contribution_id: "other" },
    });
  });
  it("crosses out completed contributions and offers undo", () => {
    state.data = group();
    state.data.milestones[0].contributions[0].completed_at = "today";
    show();
    expect(screen.getByText("You · Done")).toHaveClass("line-through");
    fireEvent.click(screen.getByText("Undo"));
    expect(state.mutate).toHaveBeenCalledWith({
      action: "undo",
      details: { contribution_id: "own" },
    });
  });
  it("blocks duplicate actions while saving", () => {
    state.data = group();
    state.busy = true;
    show();
    expect(screen.getByText("Mark done").closest("button")).toBeDisabled();
    expect(
      screen.getByText("Share milestone").closest("button"),
    ).toBeDisabled();
  });
  it("confirms leaving and explains preserved work", () => {
    state.data = group();
    state.userId = "member";
    show();
    fireEvent.click(screen.getByText("Leave group"));
    expect(
      screen.getByText(
        /Your personal milestones and completed contributions are kept/,
      ),
    ).toBeInTheDocument();
    expect(state.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Leave group"));
    expect(state.mutate).toHaveBeenCalledWith(
      { action: "leave" },
      expect.any(Object),
    );
  });
});
