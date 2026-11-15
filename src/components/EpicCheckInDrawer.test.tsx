import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EpicCheckInDrawer } from "./EpicCheckInDrawer";

const mocks = vi.hoisted(() => ({
  createCampaignRitualMock: vi.fn(),
  surfaceHabitMock: vi.fn(),
  toggleTaskMock: vi.fn(),
  saveRitualMock: vi.fn(),
  surfacedHabits: [] as Array<{ habit_id: string; task_id: string | null; is_completed: boolean }>,
  drawerRootProps: [] as Array<Record<string, unknown>>,
}));

let applyCreatedHabit: ((title: string) => void) | null = null;

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
  }),
}));

vi.mock("@/hooks/useEpics", () => ({
  useEpics: () => ({
    createCampaignRitual: (...args: unknown[]) => mocks.createCampaignRitualMock(...args),
  }),
}));

vi.mock("@/hooks/useHabitSurfacing", () => ({
  useHabitSurfacing: () => ({
    surfacedHabits: mocks.surfacedHabits,
    surfaceHabitAsync: mocks.surfaceHabitMock,
  }),
}));

vi.mock("@/hooks/useTaskMutations", () => ({
  useTaskMutations: () => ({
    toggleTaskAsync: mocks.toggleTaskMock,
  }),
}));

vi.mock("@/hooks/useRitualUpdate", () => ({ useRitualUpdate: () => ({ saveRitual: mocks.saveRitualMock }) }));

vi.mock("@/hooks/useCompanion", () => ({
  useCompanion: () => ({ companion: null }),
}));

vi.mock("@/components/EditRitualSheet", () => ({
  EditRitualSheet: () => null,
}));

vi.mock("@/components/HabitDifficultySelector", () => ({
  HabitDifficultySelector: () => <div data-testid="habit-difficulty-selector" />,
}));


vi.mock("@/components/ui/drawer", () => ({
  Drawer: ({
    children,
    ...props
  }: { children: React.ReactNode } & Record<string, unknown>) => {
    mocks.drawerRootProps.push(props);
    return <div>{children}</div>;
  },
  DrawerTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DrawerContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DrawerTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

describe("EpicCheckInDrawer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.surfaceHabitMock.mockResolvedValue({ id: "new-task" });
    mocks.toggleTaskMock.mockResolvedValue({ queued: false });
    mocks.saveRitualMock.mockResolvedValue({ queued: false });
    mocks.drawerRootProps.length = 0;
    mocks.surfacedHabits = [];
    applyCreatedHabit = null;
  });

  it("shows only this campaign's rituals inline and reviews a suggestion before saving", async () => {
    mocks.surfacedHabits = [{ habit_id: "unrelated", task_id: "other-task", is_completed: false }];
    mocks.createCampaignRitualMock.mockResolvedValue({queued:false});
    render(<EpicCheckInDrawer inline epicId="reading-campaign" habits={[]} isActive suggestions={[{title:"Read The Hobbit",reason:"Continue your reading goal.",days:[1,3],minutes:20}]} />);
    expect(screen.getByRole("heading", {name:"Today’s Rituals"})).toBeVisible();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:/Read The Hobbit/}));
    expect(screen.getByLabelText("Ritual name")).toHaveValue("Read The Hobbit");
    expect(screen.getByLabelText("Session minutes")).toHaveValue(20);
    expect(mocks.createCampaignRitualMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name:"Add Ritual"}));
    await waitFor(()=>expect(mocks.createCampaignRitualMock).toHaveBeenCalledWith(expect.objectContaining({epicId:"reading-campaign",title:"Read The Hobbit",customDays:[1,3],frequency:"custom",estimatedMinutes:20,preferredTime:null})));
  });

  const Harness = () => {
    const [habits, setHabits] = useState([
      {
        id: "habit-1",
        title: "Daily Hydration",
        difficulty: "easy",
        frequency: "daily",
        custom_days: [0, 1, 2, 3, 4, 5, 6],
        custom_month_days: null,
      },
    ]);

    applyCreatedHabit = (title: string) => {
      setHabits((current) => [
        ...current,
        {
          id: `habit-${current.length + 1}`,
          title,
          difficulty: "medium",
          frequency: "daily",
          custom_days: [0, 1, 2, 3, 4, 5, 6],
          custom_month_days: null,
        },
      ]);
    };

    return (
      <EpicCheckInDrawer
        epicId="epic-1"
        habits={habits}
        isActive={true}
        renderTrigger={() => <button type="button">Open drawer</button>}
      />
    );
  };

  const renderSubject = () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });

    return render(
      <QueryClientProvider client={queryClient}>
        <Harness />
      </QueryClientProvider>,
    );
  };

  it("disables Vaul input repositioning for the ritual drawer", () => {
    renderSubject();

    expect(mocks.drawerRootProps[0]).toMatchObject({
      repositionInputs: false,
    });
  });

  it("surfaces a newly added ritual as soon as the shared create mutation succeeds", async () => {
    mocks.createCampaignRitualMock.mockImplementation(async ({ title }: { title: string }) => {
      applyCreatedHabit?.(title);
      return { queued: false };
    });

    renderSubject();

    fireEvent.click(screen.getByRole("button", { name: "Add New Ritual" }));
    fireEvent.change(screen.getByPlaceholderText("New ritual name..."), {
      target: { value: "Evening Walk" },
    });
    expect(screen.getByRole("button", { name: "Add Ritual" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /^Mon$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add Ritual" }));

    await waitFor(() => {
      expect(screen.getByText("Evening Walk")).toBeInTheDocument();
    });

    expect(mocks.createCampaignRitualMock).toHaveBeenCalledWith(
      expect.objectContaining({
        epicId: "epic-1",
        title: "Evening Walk",
      }),
    );
    expect(screen.queryByPlaceholderText("New ritual name...")).not.toBeInTheDocument();
  });

  it("keeps the add form open when creating the ritual fails", async () => {
    mocks.createCampaignRitualMock.mockRejectedValue(new Error("Failed to add ritual"));

    renderSubject();

    fireEvent.click(screen.getByRole("button", { name: "Add New Ritual" }));
    fireEvent.change(screen.getByPlaceholderText("New ritual name..."), {
      target: { value: "Evening Walk" },
    });
    expect(screen.getByRole("button", { name: "Add Ritual" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /^Mon$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add Ritual" }));

    await waitFor(() => {
      expect(mocks.createCampaignRitualMock).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByDisplayValue("Evening Walk")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Ritual" })).toBeInTheDocument();
  });

  it("routes ritual completion through task feedback metadata", async () => {
    mocks.surfacedHabits = [
      { habit_id: "habit-1", task_id: "task-1", is_completed: false },
    ];

    renderSubject();

    fireEvent.click(screen.getByRole("checkbox", { name: "Complete Daily Hydration" }));

    await waitFor(() => {
      expect(mocks.toggleTaskMock).toHaveBeenCalledWith(
        expect.objectContaining({
          taskId: "task-1",
          completed: true,
          xpReward: 10,
          completionFeedback: {
            completionSource: "ritual",
            firstRitualToday: true,
            completedAllRituals: true,
          },
        }),
      );
    });

    expect(mocks.surfaceHabitMock).not.toHaveBeenCalled();
  });
  it("creates a missing task and completes it in the same tap", async () => {
    renderSubject();
    fireEvent.click(screen.getByRole("checkbox", { name: "Complete Daily Hydration" }));
    await waitFor(() => expect(mocks.toggleTaskMock).toHaveBeenCalledWith(expect.objectContaining({ taskId: "new-task", completed: true })));
    expect(mocks.surfaceHabitMock).toHaveBeenCalledTimes(1);
  });
  it("keeps a slow write pending and ignores repeated taps", async () => {
    let resolve!: () => void;
    mocks.toggleTaskMock.mockReturnValue(new Promise<void>(done => { resolve = done; }));
    mocks.surfacedHabits = [{ habit_id: "habit-1", task_id: "task-1", is_completed: false }];
    renderSubject();
    const target = screen.getByRole("checkbox", { name: "Complete Daily Hydration" });
    fireEvent.click(target); fireEvent.click(target);
    await waitFor(() => expect(mocks.toggleTaskMock).toHaveBeenCalledTimes(1));
    expect(document.querySelector('[role="checkbox"]')).toBeDisabled();
    await act(async () => resolve());
    expect(document.querySelector('[role="checkbox"]')).not.toBeDisabled();
  });
  it("restores the incomplete state on a failed write and allows retry", async () => {
    mocks.toggleTaskMock.mockRejectedValueOnce(new Error("Save failed"));
    mocks.surfacedHabits = [{ habit_id: "habit-1", task_id: "task-1", is_completed: false }];
    renderSubject();
    fireEvent.click(screen.getByRole("checkbox", { name: "Complete Daily Hydration" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
    fireEvent.click(screen.getByRole("checkbox", { name: "Complete Daily Hydration" }));
    await waitFor(() => expect(mocks.toggleTaskMock).toHaveBeenCalledTimes(2));
  });
  it("undoes a completed ritual through the shared task path", async () => {
    mocks.surfacedHabits = [{ habit_id: "habit-1", task_id: "task-1", is_completed: true }];
    renderSubject();
    fireEvent.click(screen.getByText("Completed today · 1"));
    fireEvent.click(screen.getByRole("checkbox", { name: "Undo completion of Daily Hydration" }));
    await waitFor(() => expect(mocks.toggleTaskMock).toHaveBeenCalledWith(expect.objectContaining({ completed: false, forceUndo: true })));
  });

  it("allows a daily ritual to move without asking for an impossible free day", async () => {
    renderSubject(); fireEvent.click(screen.getByRole("button", { name: "Move today" }));
    fireEvent.change(screen.getByLabelText("Move this occurrence to"), { target: { value: "2099-01-01" } });
    expect(screen.getByText(/keeps one check-off/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Move occurrence" }));
    await waitFor(() => expect(mocks.saveRitualMock).toHaveBeenCalledOnce());
    expect(Object.values(mocks.saveRitualMock.mock.calls[0][0].settings.exceptions)).toContainEqual({ kind: "move", to: "2099-01-01" });
  });

});
