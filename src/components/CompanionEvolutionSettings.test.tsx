import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CompanionEvolutionSettings } from "./CompanionEvolutionSettings";
const mocks = vi.hoisted(() => ({ companion: { id: "one", user_id: "user" } as { id: string; user_id: string } | null }));
vi.mock("@/hooks/useCompanion", () => ({ useCompanion: () => ({ companion: mocks.companion }) }));
describe("evolution settings", () => {
  beforeEach(() => { localStorage.clear(); mocks.companion = { id: "one", user_id: "user" }; });
  it("restores a deferred option without starting an evolution", () => {
    localStorage.setItem("cosmiq-evolution-deferred:user:one", "true");
    render(<CompanionEvolutionSettings />);
    const toggle = screen.getByRole("switch", { name: "Show evolution option" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(localStorage.getItem("cosmiq-evolution-deferred:user:one")).toBe("false");
    expect(screen.getByText(/never starts an evolution/)).toBeInTheDocument();
    act(() => { localStorage.setItem("cosmiq-evolution-deferred:user:one", "true"); window.dispatchEvent(new Event("storage")); });
    expect(toggle).not.toBeChecked();
  });
  it("disables the setting when there is no companion", () => {
    mocks.companion = null;
    render(<CompanionEvolutionSettings />);
    expect(screen.getByRole("switch")).toBeDisabled();
  });
});
