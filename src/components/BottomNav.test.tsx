import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import { JOURNEYS_RESET_TO_TODAY_EVENT } from "@/pages/journeysDateSync";

const mocks = vi.hoisted(() => ({
  warmDailyTasksQueryFromRemote: vi.fn().mockResolvedValue([]),
  warmEpicsQueryFromRemote: vi.fn().mockResolvedValue([]),
  hapticsLight: vi.fn(),
  companion: null as { id: string; current_stage?: number } | null,
  canEvolve: false,
  selectedMentor: {
    slug: "atlas",
    name: "Atlas",
    primary_color: "#f97316",
  } as { slug: string; name: string; primary_color: string } | null,
  mentorLoading: false,
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({}),
  useQuery: ({ queryKey }: { queryKey: readonly unknown[] }) => {
    if (queryKey[0] === "selected-mentor") {
      return {
        data: mocks.selectedMentor,
        isLoading: mocks.mentorLoading,
      };
    }

    return {
      data: null,
      isLoading: false,
    };
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(),
  },
}));

vi.mock("@/utils/plannerSync", () => ({
  warmDailyTasksQueryFromRemote: (...args: unknown[]) => mocks.warmDailyTasksQueryFromRemote(...args),
  warmEpicsQueryFromRemote: (...args: unknown[]) => mocks.warmEpicsQueryFromRemote(...args),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
  }),
}));

vi.mock("@/hooks/useCompanion", () => ({
  useCompanion: () => ({
    companion: mocks.companion,
    canEvolve: mocks.canEvolve,
  }),
}));

vi.mock("@/contexts/MentorConnectionContext", () => ({
  useMentorConnection: () => ({
    mentorId: "mentor-1",
  }),
}));

vi.mock("@/hooks/useMotionProfile", () => ({
  useMotionProfile: () => ({
    capabilities: {
      allowParallax: true,
      maxParticles: 40,
      allowBackgroundAnimation: true,
      enableTabTransitions: true,
      hapticsMode: "web",
    },
  }),
}));

vi.mock("@/utils/haptics", () => ({
  haptics: {
    light: (...args: unknown[]) => mocks.hapticsLight(...args),
  },
}));

vi.mock("@/components/MentorAvatar", () => ({
  MentorAvatar: () => <div data-testid="mentor-avatar" />,
}));

vi.mock("@/components/MentorSwitcher", () => ({
  MentorSwitcher: ({ open }: { open?: boolean }) =>
    open ? <div data-testid="mentor-switcher-dialog">MentorSwitcher</div> : null,
}));

vi.mock("@/components/companion/CompanionNavPresence", () => ({
  CompanionNavPresence: () => null,
}));

import { BottomNav } from "./BottomNav";

const PathnameProbe = () => {
  const location = useLocation();
  return <div data-testid="pathname">{location.pathname}</div>;
};

const renderBottomNav = (initialPath: string) =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <BottomNav />
      <PathnameProbe />
    </MemoryRouter>,
  );

describe("BottomNav", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.warmDailyTasksQueryFromRemote.mockClear();
    mocks.warmEpicsQueryFromRemote.mockClear();
    mocks.hapticsLight.mockClear();
    mocks.companion = null;
    mocks.canEvolve = false;
    mocks.selectedMentor = {
      slug: "atlas",
      name: "Atlas",
      primary_color: "#f97316",
    };
    mocks.mentorLoading = false;
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("does not force scroll reset when re-tapping the active tab", () => {
    const scrollToSpy = vi.spyOn(window, "scrollTo");
    renderBottomNav("/mentor");
    scrollToSpy.mockClear();

    fireEvent.click(screen.getByText("Guide"));

    expect(mocks.hapticsLight).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId("pathname")).toHaveTextContent("/mentor");
  });

  it("navigates to another tab without forcing scroll reset", async () => {
    const scrollToSpy = vi.spyOn(window, "scrollTo");
    renderBottomNav("/mentor");
    scrollToSpy.mockClear();

    fireEvent.click(screen.getByText("Companion"));

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent("/companion");
    });
    expect(mocks.hapticsLight).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).not.toHaveBeenCalled();
  });

  it("navigates to the guide tab on a normal avatar tap", async () => {
    renderBottomNav("/campaigns");

    fireEvent.click(screen.getByTestId("bottom-nav-guide-avatar"));

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent("/mentor");
    });
    expect(mocks.hapticsLight).toHaveBeenCalledTimes(1);
  });

  it("warms the local-first journeys and campaigns caches on tab prefetch interactions", () => {
    renderBottomNav("/mentor");

    fireEvent.pointerDown(screen.getByText("Agenda"));
    fireEvent.pointerDown(screen.getByText("Journey"));

    expect(mocks.warmDailyTasksQueryFromRemote).toHaveBeenCalledWith(expect.any(Object), "user-1", expect.any(String));
    expect(mocks.warmEpicsQueryFromRemote).toHaveBeenCalledWith(expect.any(Object), "user-1");
  });

  it("signals journeys to reset to today when the quests tab is tapped", () => {
    const resetEvents: Event[] = [];
    const handleResetRequest = (event: Event) => {
      resetEvents.push(event);
    };
    window.addEventListener(JOURNEYS_RESET_TO_TODAY_EVENT, handleResetRequest);

    try {
      renderBottomNav("/journeys");

      fireEvent.click(screen.getByText("Agenda"));

      expect(mocks.hapticsLight).toHaveBeenCalledTimes(1);
      expect(resetEvents).toHaveLength(1);
      expect(resetEvents[0].type).toBe(JOURNEYS_RESET_TO_TODAY_EVENT);
    } finally {
      window.removeEventListener(JOURNEYS_RESET_TO_TODAY_EVENT, handleResetRequest);
    }
  });

  it("renders the primary app areas in the bottom nav", () => {
    renderBottomNav("/mentor");

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Guide",
      "Agenda",
      "Journey",
      "Companion",
    ]);
  });

  it("navigates to campaigns through the goals tab", async () => {
    renderBottomNav("/mentor");

    fireEvent.click(screen.getByText("Journey"));

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent("/campaigns");
    });
    expect(mocks.hapticsLight).toHaveBeenCalledTimes(1);
  });

  it("does not show companion ready badge when companion is not evolvable", () => {
    mocks.companion = { id: "companion-1" };
    mocks.canEvolve = false;

    renderBottomNav("/mentor");

    expect(screen.queryByText("!")).not.toBeInTheDocument();
  });

  it("shows companion ready badge only when evolution is ready", () => {
    mocks.companion = { id: "companion-1" };
    mocks.canEvolve = true;

    renderBottomNav("/mentor");

    expect(screen.getByText("!")).toBeInTheDocument();
  });

  it("hides evolution badge after Not now and restores it when re-enabled", () => {
    mocks.companion = { id: "companion-1", current_stage: 1 };
    mocks.canEvolve = true;
    localStorage.setItem("cosmiq-evolution-deferred:user-1:companion-1", "true");
    renderBottomNav("/mentor");
    expect(screen.queryByText("!")).not.toBeInTheDocument();
    act(() => {
      localStorage.setItem("cosmiq-evolution-deferred:user-1:companion-1", "false");
      window.dispatchEvent(new Event("cosmiq-evolution-preference-changed"));
    });
    expect(screen.getByText("!")).toBeInTheDocument();
  });

  it("opens the current guide menu on long press without navigating away", async () => {
    vi.useFakeTimers();
    renderBottomNav("/campaigns");

    const guideAvatar = screen.getByTestId("bottom-nav-guide-avatar");
    fireEvent.pointerDown(guideAvatar, {
      pointerType: "touch",
      button: 0,
      clientX: 32,
      clientY: 32,
      pointerId: 1,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    fireEvent.pointerUp(guideAvatar, {
      pointerType: "touch",
      button: 0,
      clientX: 32,
      clientY: 32,
      pointerId: 1,
    });
    fireEvent.click(screen.getByRole("link", { name: /guide/i }));

    expect(screen.getByTestId("mentor-switcher-dialog")).toBeInTheDocument();
    expect(screen.getByTestId("pathname")).toHaveTextContent("/campaigns");
    expect(mocks.hapticsLight).not.toHaveBeenCalled();
  });

  it("releases early without opening the guide menu", async () => {
    vi.useFakeTimers();
    renderBottomNav("/campaigns");

    const guideAvatar = screen.getByTestId("bottom-nav-guide-avatar");
    fireEvent.pointerDown(guideAvatar, {
      pointerType: "touch",
      button: 0,
      clientX: 32,
      clientY: 32,
      pointerId: 1,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    fireEvent.pointerUp(guideAvatar, {
      pointerType: "touch",
      button: 0,
      clientX: 32,
      clientY: 32,
      pointerId: 1,
    });

    expect(screen.queryByTestId("mentor-switcher-dialog")).not.toBeInTheDocument();

    vi.useRealTimers();
    fireEvent.click(screen.getByTestId("bottom-nav-guide-avatar"));

    await waitFor(() => {
      expect(screen.getByTestId("pathname")).toHaveTextContent("/mentor");
    });
  });

  it("sets runtime bottom nav offset token and cleans it up on unmount", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () =>
        ({
          x: 0,
          y: 0,
          top: 0,
          right: 390,
          bottom: 88,
          left: 0,
          width: 390,
          height: 88,
          toJSON: () => ({}),
        }) as DOMRect,
    );

    const { unmount } = renderBottomNav("/mentor");
    expect(document.documentElement.style.getPropertyValue("--bottom-nav-runtime-offset")).toBe("88px");

    unmount();
    expect(document.documentElement.style.getPropertyValue("--bottom-nav-runtime-offset")).toBe("");
  });
});
