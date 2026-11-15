import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MovePlannerSessionDialog } from "./MovePlannerSessionDialog";

it("moves Tuesday practice without closing until the save is confirmed", async () => {
  let finish!: () => void;
  const move = vi.fn(() => new Promise<void>(resolve => { finish = resolve; }));
  const close = vi.fn();
  render(<MovePlannerSessionDialog title="Guitar" from="2026-11-03" onMove={move} onClose={close} />);
  expect(screen.getByLabelText("New date")).toHaveValue("2026-11-04");
  fireEvent.click(screen.getByRole("button", {name:"Move session"}));
  expect(move).toHaveBeenCalledWith("2026-11-04");
  expect(close).not.toHaveBeenCalled();
  finish();
  await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
});

it("keeps the date editable after a conflict and allows cancellation", async () => {
  const close = vi.fn();
  const move = vi.fn().mockRejectedValue(new Error("There’s already a session on that date."));
  render(<MovePlannerSessionDialog title="Guitar" from="2026-11-03" onMove={move} onClose={close} />);
  fireEvent.click(screen.getByRole("button", {name:"Move session"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("already a session");
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button",{name:"Cancel"}));
  expect(close).toHaveBeenCalledOnce();
  expect(move).toHaveBeenCalledOnce();
});
