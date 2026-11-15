vi.mock("@/features/campaign-plan/CampaignIdeas", () => ({ CampaignIdeas: (props: ComponentProps<typeof import("@/features/campaign-plan/CampaignIdeas").CampaignIdeas>) => { mocks.lastIdeasProps=props;return null; } }));
vi.mock("@/features/storybook/JourneyTodayQuests", () => ({ JourneyTodayQuests: () => <div data-testid="today-quests">Today’s Quests</div> }));
vi.mock("@/features/schedule/CommitmentScheduleDialog", () => ({ CommitmentScheduleDialog: () => <div data-testid="time-block-settings"/> }));
import type { HTMLAttributes, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import type { Pathfinder } from "@/components/Pathfinder";

type MockEpic = {
  id: string;
  title: string;
  user_id: string;
  description: string | null;
  status: "active" | "completed";
  progress_percentage: number | null;
  target_days: number;
  start_date: string;
  end_date: string | null;
  xp_reward: number;
  epic_habits: [];
};

const mocks = vi.hoisted(() => ({
  lastIdeasProps: null as null | ComponentProps<typeof import("@/features/campaign-plan/CampaignIdeas").CampaignIdeas>,
  lastAnimationProps: null as null | ComponentProps<typeof import("@/components/CampaignCreatedAnimation").CampaignCreatedAnimation>,
  cardProps: [] as Array<ComponentProps<typeof import("@/components/CampaignCard").CampaignCard>>,
  createMutation: vi.fn(),
  activeEpics: [] as MockEpic[],
  completedEpics: [] as MockEpic[],
  creationMarker: null as null | {
    surface: "campaign";
    route: "/campaigns";
    selectedDate: null;
    updatedAt: string;
  },
  campaignDraft: null as null | { updatedAt: string; goalInput: string },
  lastPathfinderProps: null as null | ComponentProps<typeof Pathfinder>,
  pathfinderMountCount: 0,
  lastPathfinderMountId: null as number | null,
  writeCreationPopupMarker: vi.fn(),
  clearCreationPopupMarker: vi.fn(),
  clearCampaignBuilderDraftSnapshot: vi.fn(),
}));

const createEpic = ({
  id,
  status,
  progress_percentage,
}: {
  id: string;
  status: "active" | "completed";
  progress_percentage: number | null;
}): MockEpic => ({
  id,
  title: `${status}-${id}`,
  user_id: "user-1",
  description: null,
  status,
  progress_percentage,
  target_days: 14,
  start_date: "2026-04-01",
  end_date: status === "completed" ? "2026-04-14" : null,
  xp_reward: 140,
  epic_habits: [],
});

vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  },
  useReducedMotion: () => false,
}));

vi.mock("@/components/PageTransition", () => ({
  PageTransition: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/CinematicPageBackground", () => ({
  CinematicPageBackground: () => null,
}));

vi.mock("@/components/PageInfoButton", () => ({
  PageInfoButton: () => null,
}));

vi.mock("@/components/PageInfoModal", () => ({
  PageInfoModal: () => null,
}));

vi.mock("@/components/CampaignCard", () => ({
  CampaignCard: (props: ComponentProps<typeof import("@/components/CampaignCard").CampaignCard>) => { mocks.cardProps.push(props); return <div data-testid="campaign-card" />; },
}));

vi.mock("@/components/Pathfinder", async () => {
  const React = await import("react");

  return {
    Pathfinder: (props: ComponentProps<typeof Pathfinder>) => {
      const mountIdRef = React.useRef<number | null>(null);

      if (mountIdRef.current === null) {
        mocks.pathfinderMountCount += 1;
        mountIdRef.current = mocks.pathfinderMountCount;
      }

      mocks.lastPathfinderProps = props;
      mocks.lastPathfinderMountId = mountIdRef.current;

      return React.createElement("div", {
        "data-testid": "pathfinder",
        "data-open": String(props.open),
        "data-mount-id": mountIdRef.current,
      });
    },
  };
});

vi.mock("@/components/CampaignCreatedAnimation", () => ({
  CampaignCreatedAnimation: (props: ComponentProps<typeof import("@/components/CampaignCreatedAnimation").CampaignCreatedAnimation>) => { mocks.lastAnimationProps=props;return null; },
}));

vi.mock("@/contexts/MainTabVisibilityContext", () => ({
  useMainTabVisibility: () => ({
    isTabActive: true,
  }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
  }),
}));

vi.mock("@/hooks/useJourneysCompanionVisual", () => ({
  useJourneysCompanionVisual: () => ({
    favoriteColor: "#58d68d",
  }),
}));

vi.mock("@/utils/creationPopupPersistence", () => ({
  readCreationPopupMarker: () => mocks.creationMarker,
  readCampaignBuilderDraftSnapshot: () => mocks.campaignDraft,
  writeCreationPopupMarker: mocks.writeCreationPopupMarker,
  clearCreationPopupMarker: mocks.clearCreationPopupMarker,
  clearCampaignBuilderDraftSnapshot: mocks.clearCampaignBuilderDraftSnapshot,
}));

vi.mock("@/hooks/useEpics", () => ({
  useEpics: () => ({
    activeEpics: mocks.activeEpics,
    completedEpics: mocks.completedEpics,
    isLoading: false,
    createEpic: mocks.createMutation,
    isCreating: false,
    renameEpic: vi.fn(),
    updateEpicStatus: vi.fn(),
  }),
}));

import Campaigns from "./Campaigns";

describe("Campaigns populated layout", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.createMutation.mockReset();
    mocks.cardProps=[];
    mocks.lastIdeasProps=null;
    mocks.lastAnimationProps=null;
    mocks.activeEpics = [];
    mocks.completedEpics = [];
    mocks.creationMarker = null;
    mocks.campaignDraft = null;
    mocks.lastPathfinderProps = null;
    mocks.pathfinderMountCount = 0;
    mocks.lastPathfinderMountId = null;
    mocks.writeCreationPopupMarker.mockClear();
    mocks.clearCreationPopupMarker.mockClear();
    mocks.clearCampaignBuilderDraftSnapshot.mockClear();
  });

  it("consumes a source idea only after successful creation and opens the result after celebration",async()=>{
    const result=createEpic({id:'new-campaign',status:'active',progress_percentage:0});
    mocks.createMutation.mockImplementation(async()=>{mocks.activeEpics=[result];return {epic:result,queued:false};});
    render(<Campaigns/>);
    const draft={sourceIdeaKey:'reading',updatedAt:'2026-10-30T15:00:00Z',goalInput:'Read a book'} as import('@/utils/creationPopupPersistence').CampaignBuilderDraftSnapshot;
    act(()=>mocks.lastIdeasProps?.onDraft(draft));
    const data={title:'My renamed reading goal',habits:[{title:'Read'}]} as Parameters<NonNullable<typeof mocks.lastPathfinderProps>['onCreateEpic']>[0];
    await act(async()=>{await mocks.lastPathfinderProps?.onCreateEpic(data);});
    expect(mocks.lastIdeasProps?.createdIdeaKey).toBe('reading');
    expect(JSON.parse(localStorage.getItem('cosmiq:campaign-ideas:v1:user-1:created')!)).toEqual(['reading']);
    expect(mocks.lastPathfinderProps?.open).toBe(false);expect(mocks.lastAnimationProps?.isVisible).toBe(true);
    expect(mocks.cardProps.at(-1)?.openRequest).toBe(false);
    act(()=>mocks.lastAnimationProps?.onComplete());
    expect(mocks.cardProps.at(-1)?.openRequest).toBe(true);
  });
  it("keeps the suggestion and builder when creation fails",async()=>{
    mocks.createMutation.mockRejectedValue(new Error('offline'));
    render(<Campaigns/>);
    act(()=>mocks.lastIdeasProps?.onDraft({sourceIdeaKey:'reading',updatedAt:'now',goalInput:'Read'} as import('@/utils/creationPopupPersistence').CampaignBuilderDraftSnapshot));
    const data={title:'Read',habits:[{title:'Read'}]} as Parameters<NonNullable<typeof mocks.lastPathfinderProps>['onCreateEpic']>[0];
    await act(async()=>{await expect(mocks.lastPathfinderProps!.onCreateEpic(data)).rejects.toThrow('offline');});
    expect(localStorage.getItem('cosmiq:campaign-ideas:v1:user-1:created')).toBeNull();
    expect(mocks.lastPathfinderProps?.open).toBe(true);expect(mocks.lastIdeasProps?.createdIdeaKey).toBeNull();
    expect(mocks.lastAnimationProps?.isVisible).toBe(false);
  });

  it("places the create button inside the existing campaigns section above the active campaign cards", () => {
    mocks.activeEpics = [createEpic({ id: "active-1", status: "active", progress_percentage: 40 })];
    mocks.completedEpics = [
      createEpic({ id: "completed-1", status: "completed", progress_percentage: 100 }),
      createEpic({ id: "completed-2", status: "completed", progress_percentage: 100 }),
    ];

    render(<Campaigns />);

    expect(screen.getByTestId("campaigns-theme-scope")).not.toHaveClass("companion-frosted-theme-scope");
    expect(screen.getByTestId("campaigns-theme-scope").style.getPropertyValue("--companion-frosted-primary")).toBe(
      "145 61% 59%",
    );
    const existingSection = screen.getByTestId("campaigns-existing-section");
    const createButton = within(existingSection).getByTestId("campaigns-create-button");
    expect(createButton).toHaveAttribute("aria-label", "Create campaign");
    expect(createButton).toHaveClass("h-11", "w-11");
    expect(createButton.textContent).toBe("");
    const firstCampaignCard = within(existingSection).getAllByTestId("campaign-card")[0];

    expect(within(existingSection).getByText("Your campaigns")).toBeInTheDocument();
    expect(
      createButton.compareDocumentPosition(firstCampaignCard) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("does not render the removed campaign summary stats", () => {
    mocks.activeEpics = [
      createEpic({ id: "active-1", status: "active", progress_percentage: 10 }),
      createEpic({ id: "active-2", status: "active", progress_percentage: 90 }),
    ];
    mocks.completedEpics = [createEpic({ id: "completed-1", status: "completed", progress_percentage: 100 })];

    render(<Campaigns />);

    expect(screen.queryByTestId("campaigns-stat-active")).not.toBeInTheDocument();
    expect(screen.queryByTestId("campaigns-stat-completed")).not.toBeInTheDocument();
    expect(screen.queryByTestId("campaigns-stat-completion")).not.toBeInTheDocument();
  });

  it("uses one Pathfinder entry instead of separate manual and companion builders", async () => {
    mocks.activeEpics = [createEpic({ id: "active-1", status: "active", progress_percentage: 40 })];
    mocks.campaignDraft = {
      updatedAt: "2026-05-01T12:01:00.000Z",
      goalInput: "Old campaign draft",
    };

    render(<Campaigns />);

    const initialPathfinderMountId = mocks.lastPathfinderMountId;

    expect(screen.queryByRole("button", { name: "Plan with my companion" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Build your own campaign" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create campaign" }));

    await waitFor(() => {
      expect(mocks.lastPathfinderProps?.open).toBe(true);
    });

    expect(mocks.clearCreationPopupMarker).toHaveBeenCalledWith("user-1", "campaign");
    expect(mocks.clearCampaignBuilderDraftSnapshot).toHaveBeenCalledWith("user-1");
    expect(mocks.lastPathfinderProps?.resumeDraft).toBeNull();
    expect(mocks.lastPathfinderProps?.resumeDraftKey).toBeNull();
    expect(mocks.lastPathfinderMountId).not.toBe(initialPathfinderMountId);
  });

  it("reopens Pathfinder with a stored campaign draft for the campaigns tab", async () => {
    mocks.creationMarker = {
      surface: "campaign",
      route: "/campaigns",
      selectedDate: null,
      updatedAt: "2026-05-01T12:00:00.000Z",
    };
    mocks.campaignDraft = {
      updatedAt: "2026-05-01T12:01:00.000Z",
      goalInput: "Recovered campaign",
    };

    render(<Campaigns />);

    await waitFor(() => {
      expect(mocks.lastPathfinderProps?.open).toBe(true);
    });
    expect(mocks.lastPathfinderProps?.resumeDraft).toBe(mocks.campaignDraft);
    expect(mocks.lastPathfinderProps?.resumeDraftKey).toBe("resume-2026-05-01T12:00:00.000Z");
  });
});
vi.mock("@/components/GoalsActivity", () => ({ GoalsActivity: () => <div data-testid="goals-activity" /> }));

vi.mock("@/features/storybook/ArcOverview", () => ({ ArcOverview: () => <div data-testid="arc-overview" /> }));
