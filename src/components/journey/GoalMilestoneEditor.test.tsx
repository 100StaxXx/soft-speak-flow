import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GoalMilestoneEditor } from "./GoalMilestoneEditor";
describe("outcome editor", () => {
  it("saves a concrete criterion, local date, linked ritual and quantity", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(<GoalMilestoneEditor habits={[{ id: "walk", title: "Easy walk" }]} onSave={save} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText("Milestone"), { target: { value: "Walk twice" } });
    fireEvent.change(screen.getByLabelText("Done when…"), { target: { value: "Two comfortable walks" } });
    fireEvent.change(screen.getByLabelText("Target date (optional)"), { target: { value: "2026-11-01" } });
    fireEvent.click(screen.getByLabelText("Easy walk"));
    fireEvent.click(screen.getByLabelText(/Count linked ritual/));
    fireEvent.change(screen.getByLabelText("Target"), { target: { value: "2" } });
    fireEvent.click(screen.getByLabelText(/Complete automatically/));
    fireEvent.click(screen.getByRole("button", { name: "Save milestone" }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ title: "Walk twice", done_when: "Two comfortable walks", target_date: "2026-11-01", target_value: 2, linked_habit_ids: ["walk"], auto_complete: true, measure_kind: "ritual_completions" }));
  });
  it("keeps a failed draft and allows retry", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("Connection lost")).mockResolvedValue(undefined);
    render(<GoalMilestoneEditor habits={[]} onSave={save} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText("Milestone"), { target: { value: "A real outcome" } });
    fireEvent.click(screen.getByRole("button", { name: "Save milestone" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Connection lost");
    expect(screen.getByLabelText("Milestone")).toHaveValue("A real outcome");
    fireEvent.click(screen.getByRole("button", { name: "Save milestone" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  });
  it("requires a measurable target before enabling auto-completion", async () => {
    const save = vi.fn(); render(<GoalMilestoneEditor habits={[]} onSave={save} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText("Milestone"), { target: { value: "Outcome" } });
    fireEvent.click(screen.getByLabelText(/Complete automatically/));
    fireEvent.click(screen.getByRole("button", { name: "Save milestone" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Set a target"); expect(save).not.toHaveBeenCalled();
  });
});
