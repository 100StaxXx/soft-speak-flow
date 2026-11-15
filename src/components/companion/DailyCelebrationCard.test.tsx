import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DailyCelebrationCard,
  DailyCelebrationPlayer,
} from "./DailyCelebrationCard";
import type { DailyCelebration } from "@/services/companionDailyCelebration";
import {
  celebrationTitle,
  DEFAULT_CELEBRATION_PREFERENCES,
} from "@/shared/dailyCelebration";
import type { Companion } from "@/hooks/useCompanion";
const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  history: vi.fn(),
  preferences: vi.fn(),
  update: vi.fn(),
  feedback: vi.fn(),
  record: vi.fn(),
  linked: vi.fn(),
  reduced: false,
  user: { id: "user-1" },
}));
vi.mock(
  "@/services/companionDailyCelebration",
  async (original) => ({
    ...await original<object>(),
    refreshDailyCelebration: mocks.refresh,
    recentDailyCelebrations: mocks.history,
    celebrationPreferences: mocks.preferences,
    updateCelebrationPreferences: mocks.update,
    getCelebrationFeedback: mocks.feedback,
    recordCelebrationFeedback: mocks.record,
    loadDailyCelebration: mocks.linked,
  }),
);
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock(
  "framer-motion",
  async (original) => ({
    ...await original<object>(),
    useReducedMotion: () => mocks.reduced,
  }),
);
const recap: DailyCelebration = {
  id: "recap-1",
  effective_day: "2026-09-26",
  day_end: "2099-09-27T09:00:00Z",
  timezone: "America/Los_Angeles",
  updated_at: "2026-09-27T02:00:00Z",
  status: "ready",
  message:
    "You made some room for the things that matter to you. Come enjoy a few little sparkles tonight.",
  summary: {
    total: 3,
    quests: 2,
    rituals: 1,
    priorities: 1,
    milestones: 0,
    mind: 2,
    body: 1,
    soul: 0,
    other: 0,
  },
  appearance: {
    name: "Frostwing",
    image_url: "https://example.com/portrait.png",
    element: "ice",
    stage: 1,
  },
  video_url: null,
};
const companion = {
  id: "companion-1",
  current_stage: 1,
  current_image_url: "portrait.png",
} as Companion;
const makeWrapper =
  (entry = "/companion") => ({ children }: { children: React.ReactNode }) => (
    <MemoryRouter initialEntries={[entry]}>
      <QueryClientProvider
        client={new QueryClient({
          defaultOptions: { queries: { retry: false, gcTime: 0 } },
        })}
      >
        {children}
      </QueryClientProvider>
    </MemoryRouter>
  );
const wrapper = makeWrapper();
async function open() {
  fireEvent.click(
    await screen.findByRole("button", { name: /Celebrate today/ }),
  );
  await screen.findByText(recap.message!);
}
async function menu() {
  fireEvent.click(screen.getByLabelText("Celebration options"));
}
describe("Daily companion moments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.reduced = false;
    mocks.user = { id: "user-1" };
    mocks.refresh.mockResolvedValue(recap);
    mocks.history.mockResolvedValue([recap]);
    mocks.preferences.mockResolvedValue(DEFAULT_CELEBRATION_PREFERENCES);
    mocks.feedback.mockResolvedValue(null);
    mocks.update.mockImplementation(async (patch) => ({
      ...DEFAULT_CELEBRATION_PREFERENCES,
      ...patch,
    }));
    mocks.record.mockResolvedValue({
      rating: 1,
      saved: false,
      watched: false,
      replayed: false,
    });
  });
  afterEach(() => vi.useRealTimers());
  it("renders one compact button and never autoplays on the page", async () => {
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await screen.findByRole("button", { name: /Celebrate today/ });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Tap to connect")).not.toBeInTheDocument();
    expect(mocks.history).not.toHaveBeenCalled();
  });
  it("shows an app recap over the habitat and replays without generation", async () => {
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await open();
    expect(screen.getByRole("dialog")).toHaveAccessibleName(
      celebrationTitle(recap),
    );
    expect(screen.getByLabelText("Your day in review").textContent).toBe(
      recap.message,
    );
    expect(screen.getByTestId("companion-habitat")).toHaveAttribute(
      "data-element",
      "ice",
    );
    await menu();
    fireEvent.click(screen.getByLabelText("Replay moment"));
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Done"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("records small thumbs feedback", async () => {
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await open();
    fireEvent.click(screen.getByLabelText("Like this moment"));
    await waitFor(() =>
      expect(mocks.record).toHaveBeenCalledWith("recap-1", "rating", 1)
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Like this moment")).toHaveAttribute(
        "aria-pressed",
        "true",
      )
    );
  });
  it("uses the selected saved moment's message and day for its title", async () => {
    const saved = {
      ...recap,
      id: "older-recap",
      effective_day: "2026-09-25",
      message: "Come sit beside me for a little while.",
    };
    mocks.history.mockResolvedValue([saved]);
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await open();
    await menu();
    fireEvent.click(screen.getByText("Recent moments"));
    fireEvent.click(await screen.findByText(saved.effective_day));
    expect(screen.getByRole("dialog")).toHaveAccessibleName(
      celebrationTitle(saved),
    );
    expect(celebrationTitle(saved)).not.toBe(celebrationTitle(recap));
    expect(screen.queryByText(saved.message)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Your day in review")).not.toHaveTextContent(/beside me/i);
    await menu();
    fireEvent.click(screen.getByLabelText("Replay moment"));
    expect(screen.getByRole("dialog")).toHaveAccessibleName(
      celebrationTitle(saved),
    );
  });
  it("saves privately and loads saved history only from its menu", async () => {
    mocks.record.mockResolvedValue({
      rating: 0,
      saved: true,
      watched: false,
      replayed: false,
    });
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await open();
    fireEvent.click(screen.getByLabelText("Save moment"));
    await screen.findByLabelText("Unsave moment");
    await menu();
    fireEvent.click(screen.getByText("Saved moments"));
    await screen.findByText("2026-09-26");
    expect(mocks.history).toHaveBeenCalledWith(
      "user-1",
      expect.any(AbortSignal),
      true,
    );
  });
  it("keeps the complete settings off the companion page", async () => {
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await open();
    await menu();
    fireEvent.click(screen.getByText("Evening settings"));
    const time = await screen.findByLabelText("Evening time");
    expect(time).toHaveValue("19:30");
    fireEvent.change(time, { target: { value: "20:45" } });
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        { evening_time: "20:45" },
        false,
      )
    );
    fireEvent.click(screen.getByText("Reset learned preferences"));
    await screen.findByText(
      "Learned preferences reset. Your saved moments are still here.",
    );
    expect(mocks.update).toHaveBeenLastCalledWith({}, true);
  });
  it.each(["draft", "queued"])(
    "hides the entry and preview while %s",
    async (status) => {
      mocks.refresh.mockResolvedValue({ ...recap, status, message: null });
      render(<DailyCelebrationCard companion={companion} isActive />, {
        wrapper,
      });
      await waitFor(() => expect(mocks.preferences).toHaveBeenCalled());
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Today's celebration")).not
        .toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByTestId("companion-habitat")).not.toBeInTheDocument();
    },
  );
  it("hides the entry during initial loading or an offline failure", async () => {
    mocks.refresh.mockRejectedValue(new Error("offline"));
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByTestId("companion-habitat")).not.toBeInTheDocument();
  });
  it("keeps daytime settings and saved history accessible without a preview", async () => {
    mocks.refresh.mockResolvedValue({
      ...recap,
      status: "draft",
      message: null,
    });
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper: makeWrapper("/companion?celebration=menu"),
    });
    fireEvent.click(await screen.findByText("Evening settings"));
    expect(await screen.findByLabelText("Evening time")).toHaveValue("19:30");
    fireEvent.click(screen.getByLabelText("Back to evening options"));
    expect(screen.getByLabelText("Replay moment")).toBeDisabled();
    fireEvent.click(screen.getByText("Saved moments"));
    fireEvent.click(await screen.findByText("2026-09-26"));
    expect(await screen.findByText(recap.message!)).toBeInTheDocument();
    expect(screen.queryByText("Celebrate today")).not.toBeInTheDocument();
  });
  it("never presents a previous day's cached ready recap as today's", async () => {
    mocks.refresh.mockResolvedValue({
      ...recap,
      day_end: "2020-01-01T09:00:00Z",
    });
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await waitFor(() => expect(mocks.preferences).toHaveBeenCalled());
    expect(screen.queryByText("Celebrate today")).not.toBeInTheDocument();
  });
  it("reveals the ready button automatically without opening or playing anything", async () => {
    vi.useFakeTimers();
    mocks.refresh.mockResolvedValueOnce({
      ...recap,
      status: "queued",
      snapshot_at: new Date().toISOString(),
    });
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_050);
    });
    expect(screen.getByRole("button", { name: /Celebrate today/ }))
      .toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.record).not.toHaveBeenCalled();
  });
  it("wakes at the server's evening time, not by polling throughout the day", async () => {
    vi.useFakeTimers();
    mocks.refresh.mockResolvedValueOnce({ ...recap, status: "draft" });
    mocks.preferences.mockResolvedValue({
      ...DEFAULT_CELEBRATION_PREFERENCES,
      next_due_at: new Date(Date.now() + 3_600_000).toISOString(),
    });
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_599_000);
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Celebrate today")).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_100);
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Celebrate today")).toBeInTheDocument();
  });
  it("hides the ready entry at the effective-day boundary even if refresh fails", async () => {
    vi.useFakeTimers();
    mocks.refresh.mockResolvedValueOnce({
      ...recap,
      day_end: new Date(Date.now() + 60_000).toISOString(),
    })
      .mockRejectedValue(new Error("offline"));
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(screen.getByText("Celebrate today")).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_050);
    });
    expect(screen.queryByText("Celebrate today")).not.toBeInTheDocument();
  });
  it("does not wake a disabled automatic celebration", async () => {
    vi.useFakeTimers();
    mocks.refresh.mockResolvedValue({ ...recap, status: "draft" });
    mocks.preferences.mockResolvedValue({
      ...DEFAULT_CELEBRATION_PREFERENCES,
      enabled: false,
      next_due_at: new Date(Date.now() + 60_000).toISOString(),
    });
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Celebrate today")).not.toBeInTheDocument();
  });
  it("stops queued refreshes when the companion page is inactive", async () => {
    vi.useFakeTimers();
    mocks.refresh.mockResolvedValue({
      ...recap,
      status: "queued",
      snapshot_at: new Date().toISOString(),
    });
    const view = render(
      <DailyCelebrationCard companion={companion} isActive />,
      { wrapper },
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    view.rerender(
      <DailyCelebrationCard companion={companion} isActive={false} />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });
  it("still opens an owned saved celebration from a notification link", async () => {
    const id = "7f4103b0-b681-4120-8777-5aecd767edb8";
    mocks.refresh.mockResolvedValue({ ...recap, status: "draft" });
    mocks.linked.mockResolvedValue({ ...recap, id });
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper: makeWrapper(`/companion?celebration=${id}`),
    });
    expect(await screen.findByText(recap.message!)).toBeInTheDocument();
    expect(screen.queryByText("Celebrate today")).not.toBeInTheDocument();
    expect(mocks.linked).toHaveBeenCalledWith(
      id,
      "user-1",
      expect.any(AbortSignal),
    );
  });
  it("closes playback and ignores old responses on account switch", async () => {
    const view = render(
      <DailyCelebrationCard companion={companion} isActive />,
      { wrapper },
    );
    await open();
    mocks.user = { id: "user-2" };
    mocks.refresh.mockRejectedValue(new Error("offline"));
    view.rerender(<DailyCelebrationCard companion={companion} isActive />);
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(screen.queryByText(recap.message!)).not.toBeInTheDocument();
  });
  it("does not fetch for eggs or hidden tabs", () => {
    const view = render(
      <DailyCelebrationCard
        companion={{ ...companion, current_stage: 0 }}
        isActive
      />,
      { wrapper },
    );
    expect(mocks.refresh).not.toHaveBeenCalled();
    view.rerender(
      <DailyCelebrationCard companion={companion} isActive={false} />,
    );
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it("keeps scenery after media failure and ends at eight seconds", async () => {
    vi.useFakeTimers();
    const watched = vi.fn();
    const view = render(
      <DailyCelebrationPlayer
        recap={{ ...recap, video_url: "https://example.com/saved.mp4" }}
        onWatched={watched}
      />,
    );
    fireEvent.error(screen.getByLabelText("Saved companion animation"));
    expect(screen.queryByLabelText("Saved companion animation")).not
      .toBeInTheDocument();
    expect(screen.getByTestId("companion-habitat")).toBeInTheDocument();
    expect(screen.getByTestId("celebration-habitat-atmosphere"))
      .toHaveAttribute("data-active", "true");
    await act(async () => vi.advanceTimersByTime(8000));
    expect(watched).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("celebration-habitat-atmosphere"))
      .toHaveAttribute("data-active", "false");
    expect(screen.getByTestId("celebration-habitat-backdrop")).toHaveAttribute(
      "data-active",
      "false",
    );
    view.unmount();
  });
  it("honors reduced motion without hiding the message or scenery", () => {
    mocks.reduced = true;
    render(
      <DailyCelebrationPlayer
        recap={{ ...recap, video_url: "https://example.com/saved.mp4" }}
      />,
    );
    expect(screen.queryByLabelText("Saved companion animation")).not
      .toBeInTheDocument();
    expect(screen.getByAltText("Frostwing")).toBeInTheDocument();
    expect(screen.getByText(recap.message!)).toBeInTheDocument();
    expect(screen.getByTestId("celebration-habitat-atmosphere"))
      .toHaveAttribute("data-active", "false");
    expect(screen.getByTestId("celebration-habitat-backdrop")).toHaveAttribute(
      "data-active",
      "false",
    );
  });
  it("pauses background motion while hidden and resumes only unfinished playback", () => {
    render(<DailyCelebrationPlayer recap={recap} />);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    try {
      fireEvent(document, new Event("visibilitychange"));
      expect(screen.getByTestId("celebration-habitat-atmosphere"))
        .toHaveAttribute("data-active", "false");
      hidden.mockReturnValue(false);
      fireEvent(document, new Event("visibilitychange"));
      expect(screen.getByTestId("celebration-habitat-atmosphere"))
        .toHaveAttribute("data-active", "true");
    } finally {
      hidden.mockRestore();
    }
  });
  it.each([`"${recap.message}"`, `“${recap.message}”`])(
    "removes legacy quote styling from neutral recap text",
    (message) => {
      render(<DailyCelebrationPlayer recap={{ ...recap, message }} />);
      expect(screen.getByLabelText("Your day in review").textContent).toBe(
        recap.message,
      );
    },
  );
  it("keeps a full-sized accessible close control in the magical popup", async () => {
    render(<DailyCelebrationCard companion={companion} isActive />, {
      wrapper,
    });
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Close celebration" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
