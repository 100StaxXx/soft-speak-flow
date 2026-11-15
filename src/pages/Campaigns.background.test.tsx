vi.mock("@/features/campaign-plan/CampaignIdeas", () => ({ CampaignIdeas: () => null }));
vi.mock("@/features/storybook/JourneyTodayQuests", () => ({ JourneyTodayQuests: () => <div data-testid="today-quests">Today’s Quests</div> }));
import type { HTMLAttributes, ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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
  CinematicPageBackground: ({ preset }: { preset: string }) => (
    <div data-testid="cinematic-background" data-preset={preset} />
  ),
}));

vi.mock("@/components/PageInfoButton", () => ({
  PageInfoButton: () => null,
}));

vi.mock("@/components/PageInfoModal", () => ({
  PageInfoModal: () => null,
}));

vi.mock("@/components/CampaignCard", () => ({
  CampaignCard: () => <div data-testid="campaign-card" />,
}));

vi.mock("@/components/Pathfinder", () => ({
  Pathfinder: () => null,
}));

vi.mock("@/components/CampaignCreatedAnimation", () => ({
  CampaignCreatedAnimation: () => null,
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
    favoriteColor: "#9b6bff",
  }),
}));

vi.mock("@/hooks/useEpics", () => ({
  useEpics: () => ({
    activeEpics: [],
    completedEpics: [],
    isLoading: false,
    createEpic: vi.fn(),
    isCreating: false,
    renameEpic: vi.fn(),
    updateEpicStatus: vi.fn(),
  }),
}));

import Campaigns from "./Campaigns";

describe("Campaigns background", () => {
  it("uses the campaigns cinematic wallpaper preset", () => {
    render(<Campaigns />);
    expect(screen.getByRole('heading', { name: 'Journey' })).toBeInTheDocument();
    expect(screen.queryByText('All quests & activity')).not.toBeInTheDocument();
    expect(screen.getByTestId('arc-overview').compareDocumentPosition(screen.getByTestId('today-quests')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('today-quests').compareDocumentPosition(screen.getByTestId('campaigns-empty-state-panel')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'My time blocks' })).not.toBeInTheDocument();

    expect(screen.getByTestId("cinematic-background")).toHaveAttribute("data-preset", "campaigns");
    expect(screen.queryByText("Campaign command center")).not.toBeInTheDocument();
    expect(screen.getByTestId("campaigns-empty-state-button")).toHaveAttribute("aria-label", "Create campaign");
    expect(screen.getByTestId("campaigns-empty-state-button")).toHaveTextContent("Create a campaign");
    expect(screen.getByTestId("campaigns-empty-state-button")).not.toHaveTextContent("Launch campaign builder");
    expect(screen.queryByTestId("campaigns-create-button")).not.toBeInTheDocument();
    expect(screen.queryByTestId("campaigns-stat-active")).not.toBeInTheDocument();
    expect(screen.queryByTestId("campaigns-stat-completed")).not.toBeInTheDocument();
    expect(screen.queryByTestId("campaigns-stat-completion")).not.toBeInTheDocument();
    expect(screen.getByTestId("campaigns-theme-scope")).not.toHaveClass("companion-frosted-theme-scope");
    expect(screen.getByTestId("campaigns-theme-scope").style.getPropertyValue("--companion-frosted-primary")).toBe(
      "259 78% 70%",
    );
    expect(screen.getByTestId("campaigns-empty-state-panel")).toHaveClass("border-celestial-blue/18");
    expect(screen.getByTestId("campaigns-empty-state-panel")).toHaveClass("border-dashed");
    expect(screen.getByTestId("campaigns-empty-state-panel").className).toContain("bg-transparent");
    expect(screen.getByTestId("campaigns-empty-state-panel").className).toContain("backdrop-blur-none");
    expect(screen.getByTestId("campaigns-empty-state-panel").className).toContain("shadow-none");
  });
});
vi.mock("@/components/GoalsActivity", () => ({ GoalsActivity: () => <div data-testid="goals-activity" /> }));

vi.mock("@/features/storybook/ArcOverview", () => ({ ArcOverview: () => <div data-testid="arc-overview" /> }));
