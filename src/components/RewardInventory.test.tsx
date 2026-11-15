import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EpicReward, UserEpicReward } from "@/types/epicRewards";
const mocks = vi.hoisted(() => ({
  allRewards: [] as EpicReward[], userRewards: [] as UserEpicReward[],
  equipReward: vi.fn(), retry: vi.fn(), isEquipping: false, isError: false,
}));
vi.mock("@/hooks/useEpicRewards", () => ({ useEpicRewards: () => ({ ...mocks, isLoading: false }) }));
import { RewardInventory } from "./RewardInventory";
const reward = (id: string, type: EpicReward["reward_type"]): EpicReward => ({ id, name: id, description: "Test", reward_type: type,
  rarity: "rare", css_effect: null, image_url: null, story_type_slug: null, adversary_theme: null, drop_weight: 10, created_at: "2026-10-01" });
const own = (item: EpicReward): UserEpicReward => ({ id: `owned-${item.id}`, user_id: "one", reward_id: item.id,
  epic_id: null, unlocked_at: "2026-10-01", is_equipped: false, epic_rewards: item });
describe("RewardInventory", () => {
  beforeEach(() => { mocks.allRewards = []; mocks.userRewards = []; mocks.isEquipping = false; mocks.isError = false; vi.clearAllMocks(); });
  afterEach(cleanup);
  it("shows a quiet empty state instead of a locked gift checklist", () => {
    mocks.allRewards = [{ ...reward("Focus Frame", "background"), adversary_theme: "distraction" }];
    render(<RewardInventory />);
    expect(screen.queryByText("Focus Frame")).not.toBeInTheDocument();
    expect(screen.getByText(/Keepsakes are occasional surprises/)).toBeInTheDocument();
    expect(screen.queryByText(/\/.*rewards collected/)).not.toBeInTheDocument();
  });
  it("uses a native equip button and ignores extra clicks while a swap is pending", () => {
    const item = reward("Cosmic Ocean", "background"); mocks.allRewards = [item]; mocks.userRewards = [own(item)];
    const { rerender } = render(<RewardInventory />);
    expect(screen.getByRole("button", { name: "Equip Cosmic Ocean" }).tagName).toBe("BUTTON");
    fireEvent.click(screen.getByRole("button", { name: "Equip Cosmic Ocean" }));
    expect(mocks.equipReward).toHaveBeenCalledWith({ rewardId: item.id, equip: true });
    mocks.isEquipping = true; rerender(<RewardInventory layoutMode="desktop" />);
    fireEvent.click(screen.getByRole("button", { name: "Equip Cosmic Ocean" }));
    expect(mocks.equipReward).toHaveBeenCalledTimes(1);
  });
  it("shows a retry state instead of a misleading empty inventory", () => {
    mocks.isError = true;
    render(<RewardInventory />);
    expect(screen.getByRole("alert")).toHaveTextContent("Your collection is still saved");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mocks.retry).toHaveBeenCalled();
  });
  it("hides disabled catalog goals unless the player already owns them", () => {
    mocks.allRewards = [{ ...reward("Retired gift", "background"), drop_weight: 0 }];
    render(<RewardInventory />);
    expect(screen.queryByText("Retired gift")).not.toBeInTheDocument();
  });
  it("keeps older owned cosmetics visible and selects their populated tab", () => {
    const item = { ...reward("Retired frame", "frame"), drop_weight: 0 };
    mocks.userRewards = [own(item)];
    render(<RewardInventory />);
    expect(screen.getByText("Retired frame")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Frames" })).toHaveAttribute("aria-selected", "true");
  });
  it("does not offer an equipment slot for collectible artifacts", async () => {
    const item = reward("Crystal of Truth", "artifact"); mocks.allRewards = [item]; mocks.userRewards = [own(item)];
    render(<RewardInventory />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Artifacts" }), { button: 0, ctrlKey: false });
    expect(await screen.findByText("Collectible keepsake")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Equip Crystal of Truth" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Crystal of Truth"));
    expect(mocks.equipReward).not.toHaveBeenCalled();
  });
  it("recovers the selected category when a different account has different keepsakes", () => {
    mocks.userRewards = [own(reward('Old frame', 'frame'))];
    const { rerender } = render(<RewardInventory />);
    expect(screen.getByRole('tab', { name: 'Frames' })).toHaveAttribute('aria-selected', 'true');
    mocks.userRewards = [own(reward('New background', 'background'))];
    // The real auth/query context causes this update; change a prop for the mocked hook.
    rerender(<RewardInventory layoutMode="desktop" />);
    expect(screen.getByRole('tab', { name: 'Backgrounds' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('New background')).toBeInTheDocument();
    expect(screen.queryByText('Old frame')).not.toBeInTheDocument();
  });
  it("keeps equipment controls usable when preview artwork fails", () => {
    mocks.userRewards = [own({ ...reward('Aurora', 'background'), image_url: '/missing.webp' })];
    render(<RewardInventory />);
    fireEvent.error(screen.getByRole('img', { name: 'Aurora' }));
    expect(screen.queryByRole('img', { name: 'Aurora' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Equip Aurora' }));
    expect(mocks.equipReward).toHaveBeenCalledWith({ rewardId: 'Aurora', equip: true });
  });
});
