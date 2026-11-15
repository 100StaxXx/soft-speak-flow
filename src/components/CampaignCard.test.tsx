vi.mock('@/features/campaign-plan/CampaignPlanPanel',()=>({CampaignPlanPanel:({renderRituals}:any)=> <div data-testid="campaign-plan-panel">{renderRituals?.(null)}</div>}));
vi.mock("@/features/joint-campaigns/JointCampaignPanel", () => ({ JointCampaignPanel: () => <div data-testid="joint-campaign-panel" /> }));
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCompanionFrostedThemeStyle } from "@/lib/companionFrostedTheme";

vi.mock("@/hooks/useRitualHistory", () => ({ useRitualHistory: () => ({ completions: [], historyReady: false }) }));

const mocks = vi.hoisted(() => ({
  companion: null as { favorite_color: string } | null,
  lastEpicCheckInProps: null as null | { companionFrostedThemeStyle?: CSSProperties },
  lastSmartAdjustProps: null as null | { companionFrostedThemeStyle?: CSSProperties },
  isNativePlatformMock: vi.fn(),
  getPlatformMock: vi.fn(),
  nativeShareMock: vi.fn(),
  useSharedCampaignPathMarkersMock: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: mocks.isNativePlatformMock,
    getPlatform: mocks.getPlatformMock,
  },
}));

vi.mock("@capacitor/share", () => ({
  Share: {
    share: mocks.nativeShareMock,
  },
}));

vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      whileHover: _whileHover,
      whileTap: _whileTap,
      ...props
    }: HTMLAttributes<HTMLDivElement> & Record<string, unknown>) => <div {...props}>{children}</div>,
    button: ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      whileHover: _whileHover,
      whileTap: _whileTap,
      ...props
    }: HTMLAttributes<HTMLButtonElement> & Record<string, unknown>) => <button {...props}>{children}</button>,
  },
}));

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) => (open ? <div>{children}</div> : null),
  DialogContent: ({
    children,
    hideCloseButton: _hideCloseButton,
    ...props
  }: HTMLAttributes<HTMLDivElement> & { hideCloseButton?: boolean }) => <div {...props}>{children}</div>,
  DialogDescription: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock("@/components/ui/alert-dialog", () => ({
  AlertDialog: ({ open, children }: { open?: boolean; children: ReactNode }) => (open ? <div>{children}</div> : null),
  AlertDialogAction: ({ children, ...props }: HTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
  AlertDialogCancel: ({ children, ...props }: HTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
  AlertDialogContent: ({ children, ...props }: HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  AlertDialogDescription: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  AlertDialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock("@/components/ConstellationTrail", () => ({
  ConstellationTrail: () => <div data-testid="constellation-trail" />,
}));

vi.mock("@/components/EpicCheckInDrawer", () => ({
  EpicCheckInDrawer: (props: { companionFrostedThemeStyle?: CSSProperties }) => {
    mocks.lastEpicCheckInProps = props;
    return <div data-testid="epic-check-in-drawer" />;
  },
}));

vi.mock("@/components/SmartAdjustPlanDrawer", () => ({
  SmartAdjustPlanDrawer: (props: { companionFrostedThemeStyle?: CSSProperties }) => {
    mocks.lastSmartAdjustProps = props;
    return <div data-testid="smart-adjust-plan-drawer" />;
  },
}));

vi.mock("@/components/JourneyDetailDrawer", () => ({
  JourneyDetailDrawer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/journey/MilestonePostcardPreview", () => ({
  MilestonePostcardPreview: () => <div data-testid="milestone-postcard-preview" />,
}));

vi.mock("@/hooks/useCompanion", () => ({
  useCompanion: () => ({
    companion: mocks.companion,
  }),
}));

vi.mock("@/hooks/useCompanionHealth", () => ({
  useCompanionHealth: () => ({
    health: null,
  }),
}));

vi.mock("@/hooks/useMilestones", () => ({
  useMilestones: () => ({
    milestones: [],
    isLoading: false,
    getProgressToNextPostcard: () => null,
    getJourneyHealth: () => null,
    backfillLegacyMilestones: {
      mutate: vi.fn(),
    },
    isBackfilling: false,
  }),
}));

vi.mock("@/hooks/useSharedCampaignPathMarkers", () => ({
  useSharedCampaignPathMarkers: (...args: unknown[]) => mocks.useSharedCampaignPathMarkersMock(...args),
}));

import { CampaignCard } from "./CampaignCard";

const baseJourney = {
  id: "epic-1",
  user_id: "user-1",
  title: "Campaign Alpha",
  description: "A meaningful campaign",
  target_days: 14,
  start_date: "2026-02-10",
  end_date: null,
  status: "active",
  xp_reward: 140,
  progress_percentage: 25,
  epic_habits: [],
};

beforeEach(() => {
  mocks.isNativePlatformMock.mockReset();
  mocks.isNativePlatformMock.mockReturnValue(false);
  mocks.getPlatformMock.mockReset();
  mocks.getPlatformMock.mockReturnValue("web");
  mocks.nativeShareMock.mockReset();
  mocks.nativeShareMock.mockResolvedValue(undefined);
  mocks.useSharedCampaignPathMarkersMock.mockReset();
  mocks.useSharedCampaignPathMarkersMock.mockReturnValue({ markers: [] });
});

afterEach(() => {
  mocks.companion = null;
  mocks.lastEpicCheckInProps = null;
  mocks.lastSmartAdjustProps = null;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "share");
});

describe("CampaignCard rename", () => {
  it("scopes companion frosted aliases to the campaign card shell", () => {
    render(<CampaignCard campaign={baseJourney} />);

    expect(screen.getByTestId("campaign-card-shell")).toHaveClass("companion-frosted-theme-scope");
  });

  it("falls back to the stored companion color when no theme style is supplied", () => {
    mocks.companion = { favorite_color: "#58d68d" };
    const companionFrostedThemeStyle = getCompanionFrostedThemeStyle("#58d68d");

    render(<CampaignCard campaign={baseJourney} />);

    expect(screen.getByTestId("campaign-card-shell").style.getPropertyValue("--companion-frosted-primary")).toBe(
      companionFrostedThemeStyle["--companion-frosted-primary"],
    );
  });

  it("lets a supplied companion frosted style override the stored companion color", () => {
    mocks.companion = { favorite_color: "#58d68d" };
    const companionFrostedThemeStyle = getCompanionFrostedThemeStyle("#9b6bff");

    render(<CampaignCard campaign={baseJourney} companionFrostedThemeStyle={companionFrostedThemeStyle} />);

    expect(screen.getByTestId("campaign-card-shell").style.getPropertyValue("--companion-frosted-primary")).toBe(
      companionFrostedThemeStyle["--companion-frosted-primary"],
    );
  });

  it("shows milestones directly instead of hiding rituals and milestones in one dropdown", () => {
    render(<CampaignCard campaign={baseJourney} />);
    expect(screen.getByRole("region", {name:"Campaign milestones"})).toBeVisible();
    expect(screen.getByRole("button", {name:"Manage milestones"})).toBeVisible();
    expect(screen.queryByText("Milestones & recurring routines")).not.toBeInTheDocument();
    expect(screen.queryByText("Today’s Quests")).not.toBeInTheDocument();
  });

  it("keeps organizer actions off a member’s campaign card", () => {
    render(<CampaignCard campaign={{ ...baseJourney, user_id: "member", owner_user_id: "owner", progress_percentage: 100 }} onRename={vi.fn()} onAbandon={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.queryByLabelText("Rename campaign")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Abandon campaign")).not.toBeInTheDocument();
    expect(screen.getByTestId("joint-campaign-panel")).toBeInTheDocument();
  });

  it("passes the resolved companion tint to campaign action portals", () => {
    const companionFrostedThemeStyle = getCompanionFrostedThemeStyle("#9b6bff");

    render(
      <CampaignCard
        campaign={{
          ...baseJourney,
          epic_habits: [{
            habit_id: "habit-1",
            habits: {
              id: "habit-1",
              title: "Morning ritual",
              difficulty: "medium",
              frequency: "daily",
            },
          }],
        }}
        companionFrostedThemeStyle={companionFrostedThemeStyle}
      />,
    );

    expect(mocks.lastEpicCheckInProps?.companionFrostedThemeStyle).toBe(companionFrostedThemeStyle);
    expect(mocks.lastSmartAdjustProps?.companionFrostedThemeStyle).toBe(companionFrostedThemeStyle);
  });

  it("themes the campaign abandon and rename portal dialogs", () => {
    const companionFrostedThemeStyle = getCompanionFrostedThemeStyle("#9b6bff");

    render(
      <CampaignCard
        campaign={baseJourney}
        onAbandon={vi.fn()}
        onRename={vi.fn()}
        companionFrostedThemeStyle={companionFrostedThemeStyle}
      />,
    );

    fireEvent.click(screen.getByTitle("Abandon campaign"));
    expect(screen.getByTestId("campaign-abandon-dialog")).toHaveClass("companion-frosted-planner-dark");
    expect(screen.getByTestId("campaign-abandon-dialog").style.getPropertyValue("--companion-frosted-primary")).toBe(
      companionFrostedThemeStyle["--companion-frosted-primary"],
    );

    fireEvent.click(screen.getByLabelText("Rename campaign"));
    expect(screen.getByTestId("campaign-rename-dialog")).toHaveClass("companion-frosted-planner-dark");
    expect(screen.getByTestId("campaign-rename-dialog").style.getPropertyValue("--companion-frosted-primary")).toBe(
      companionFrostedThemeStyle["--companion-frosted-primary"],
    );
  });

  it("renders the rename affordance for active campaigns when onRename is provided", () => {
    render(<CampaignCard campaign={baseJourney} onRename={vi.fn()} />);

    expect(screen.getByLabelText("Rename campaign")).toBeInTheDocument();
  });

  it("does not render the rename affordance for completed campaigns", () => {
    render(
      <CampaignCard
        campaign={{
          ...baseJourney,
          status: "completed",
        }}
        onRename={vi.fn()}
      />,
    );

    expect(screen.queryByLabelText("Rename campaign")).not.toBeInTheDocument();
  });

  it("prefills the rename dialog and disables save for unchanged or blank values", () => {
    render(<CampaignCard campaign={baseJourney} onRename={vi.fn()} />);

    fireEvent.click(screen.getByLabelText("Rename campaign"));

    const input = screen.getByLabelText("Campaign name");
    const saveButton = screen.getByRole("button", { name: "Save" });

    expect(input).toHaveValue("Campaign Alpha");
    expect(saveButton).toBeDisabled();

    fireEvent.change(input, { target: { value: "   " } });
    expect(saveButton).toBeDisabled();
  });

  it("submits the trimmed campaign title and closes the dialog on success", async () => {
    const onRename = vi.fn().mockResolvedValue(undefined);

    render(<CampaignCard campaign={baseJourney} onRename={onRename} />);

    fireEvent.click(screen.getByLabelText("Rename campaign"));

    const input = screen.getByLabelText("Campaign name");
    fireEvent.change(input, { target: { value: "  Campaign Aurora  " } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });

    expect(onRename).toHaveBeenCalledWith("Campaign Aurora");
    await waitFor(() => {
      expect(screen.queryByLabelText("Campaign name")).not.toBeInTheDocument();
    });
  });

  it("shares a direct invite link through Web Share when the campaign has an invite code", async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { share: shareMock });

    render(
      <CampaignCard
        campaign={{
          ...baseJourney,
          invite_code: "EPIC-QUEST-1234",
          is_public: true,
        }}
        onRename={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByLabelText("Share campaign invite"));
    });

    expect(shareMock).toHaveBeenCalledWith(expect.objectContaining({
      title: "Join Campaign Alpha",
      text: expect.stringContaining("EPIC-QUEST-1234"),
      url: `${window.location.origin}/join/EPIC-QUEST-1234`,
    }));
    expect(mocks.nativeShareMock).not.toHaveBeenCalled();
  });

  it("uses Capacitor Share with an app-only invite deep link on native platforms", async () => {
    mocks.isNativePlatformMock.mockReturnValue(true);
    mocks.getPlatformMock.mockReturnValue("ios");
    const webShareMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { share: webShareMock });

    render(
      <CampaignCard
        campaign={{
          ...baseJourney,
          invite_code: "EPIC QUEST/1234",
          is_public: true,
        }}
        onRename={vi.fn()}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByLabelText("Share campaign invite"));
    });

    expect(mocks.nativeShareMock).toHaveBeenCalledWith({
      title: "Join Campaign Alpha",
      text: 'Join my Cosmiq epic "Campaign Alpha" with invite code EPIC QUEST/1234.',
      url: "cosmiq://join/EPIC%20QUEST%2F1234",
      dialogTitle: "Share campaign invite",
    });
    expect(webShareMock).not.toHaveBeenCalled();
  });
});

it('shows only title and star path in Journey, then reveals existing campaign tools', () => {
  render(<CampaignCard compact campaign={baseJourney} onRename={vi.fn()} />);
  expect(screen.getByText('Campaign Alpha')).toBeInTheDocument();
  expect(screen.queryByText('A meaningful campaign')).not.toBeInTheDocument();
  expect(screen.queryByTestId('joint-campaign-panel')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Rename campaign' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Open campaign: Campaign Alpha' }));
  expect(screen.getByTestId('joint-campaign-panel')).toBeInTheDocument();
  expect(screen.getByTestId('epic-check-in-drawer')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Rename campaign' })).toBeInTheDocument();
});

 it("separates destructive management from the title and uses a readable status", () => {
    const onAbandon=vi.fn();
    render(<CampaignCard campaign={baseJourney} onRename={vi.fn()} onAbandon={onAbandon} />);
    expect(screen.getByTestId('campaign-card-shell')).toHaveClass('companion-frosted-planner-dark');
    expect(screen.getByText('Active')).toHaveClass('bg-emerald-950','text-emerald-100');
    const abandon=screen.getByRole('button',{name:'Abandon campaign'});
    expect(screen.getByTestId('campaign-detail-header')).not.toContainElement(abandon);
    expect(screen.getByTestId('campaign-management-footer')).toContainElement(abandon);
    fireEvent.click(abandon);
    expect(onAbandon).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Abandon'}));
    expect(onAbandon).toHaveBeenCalledOnce();
 });

it('opens the newly created campaign once when the parent hands off after celebration',()=>{
 const handled=vi.fn();const {rerender}=render(<CampaignCard compact campaign={baseJourney} openRequest onOpenRequestHandled={handled}/>);
 expect(handled).toHaveBeenCalledOnce();expect(screen.getByTestId('campaign-plan-panel')).toBeInTheDocument();
 rerender(<CampaignCard compact campaign={baseJourney} openRequest={false} onOpenRequestHandled={handled}/>);
 expect(handled).toHaveBeenCalledOnce();expect(screen.getByTestId('campaign-plan-panel')).toBeInTheDocument();
});
