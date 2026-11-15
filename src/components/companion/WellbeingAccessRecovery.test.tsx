import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WellbeingAccessRecovery } from "./WellbeingAccessRecovery";
const mocks = vi.hoisted(() => ({ restore: vi.fn(), navigate: vi.fn(), isAvailable: true }));
vi.mock("@/hooks/useAppleSubscription", () => ({ useAppleSubscription: () => ({ handleRestore: mocks.restore, isAvailable: mocks.isAvailable, loading: false }) }));
vi.mock("react-router-dom", () => ({ useNavigate: () => mocks.navigate }));
describe("Video access recovery", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.isAvailable = true; });
  it("only resumes after verified restoration", async () => {
    const onRestored = vi.fn(); mocks.restore.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<WellbeingAccessRecovery onRestored={onRestored} />);
    expect(mocks.restore).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Restore Purchases"));
    expect(await screen.findByText(/Access isn't confirmed yet/)).toBeInTheDocument();
    expect(onRestored).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Restore Purchases"));
    await waitFor(() => expect(onRestored).toHaveBeenCalledTimes(1));
    expect(mocks.restore).toHaveBeenLastCalledWith("companion_video");
  });
  it("links to existing access settings without attempting a purchase", () => {
    mocks.isAvailable = false;
    render(<WellbeingAccessRecovery onRestored={vi.fn()} />);
    expect(screen.queryByText("Restore Purchases")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("View plans and trial options"));
    expect(mocks.navigate).toHaveBeenCalledWith("/premium");
    expect(mocks.restore).not.toHaveBeenCalled();
  });
});
