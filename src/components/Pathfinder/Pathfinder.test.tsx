vi.mock('@/hooks/useCampaignScheduleReview',()=>({useCampaignScheduleReview:()=>({review:async (drafts:unknown[])=>drafts,checking:false,conflictDialog:null})}));
import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { differenceInCalendarDays } from 'date-fns';

import { ACTIVE_CAMPAIGN_LIMIT_WARNING } from "@/features/epics/constants";
import { getCompanionFrostedThemeStyle } from "@/lib/companionFrostedTheme";
import type { CampaignBuilderDraftSnapshot } from "@/utils/creationPopupPersistence";
import { Pathfinder } from "./Pathfinder";
import { newManualCampaign } from "@/features/epics/manualCampaign";

const expectElementToIncludeClasses = (element: HTMLElement, classes: string) => {
  for (const token of classes.split(" ").filter(Boolean)) {
    expect(element.className).toContain(token);
  }
};

const mocks = vi.hoisted(() => ({
  onCreateEpic: vi.fn(),
  saveManualCampaign: vi.fn(),
  trackInteraction: vi.fn(),
  success: vi.fn(),
  medium: vi.fn(),
  light: vi.fn(),
  tap: vi.fn(),
  classify: vi.fn(),
  clarifyEpic: vi.fn(),
  generateSchedule: vi.fn(),
  adjustSchedule: vi.fn(),
  toggleMilestone: vi.fn(),
  updateMilestoneDate: vi.fn(),
  resetSchedule: vi.fn(),
  hydrateSchedule: vi.fn(),
  setRituals: vi.fn(),
  resetClassification: vi.fn(),
  resetSuggestions: vi.fn(),
  writeCampaignBuilderDraftSnapshot: vi.fn(),
  clearCampaignBuilderDraftSnapshot: vi.fn(),
  journeysCompanionVisual: {
    companionLabel: "Glacieron",
    imageUrl: "/companion-presets/dragon/t1_youth/normal/dragon__t1_youth__normal__ice.png",
    focalX: null as number | null,
    focalY: null as number | null,
    element: "ice",
    usesPortraitShell: true,
    favoriteColor: "#52b7ff",
  },
  activeEpics: [] as Array<{ id: string; status: string }>,
  aiAtEpicLimit: false,
  schedule: null as any,
}));

vi.mock("@/hooks/useManualCampaignCreation", () => ({
  useManualCampaignCreation: () => ({ mutateAsync: mocks.saveManualCampaign, isPending: false }),
}));

vi.mock("@/hooks/useUserAIContext", () => ({
  useUserAIContext: () => ({
    preferences: { epicDuration: 30 },
    isAtEpicLimit: mocks.aiAtEpicLimit,
  }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
  }),
}));

vi.mock("@/hooks/useEpics", () => ({
  useEpics: () => ({
    activeEpics: mocks.activeEpics,
  }),
}));

vi.mock("@/hooks/useAIInteractionTracker", () => ({
  useAIInteractionTracker: () => ({
    trackInteraction: (...args: unknown[]) => mocks.trackInteraction(...args),
  }),
}));

vi.mock("@/hooks/useHapticFeedback", () => ({
  useHapticFeedback: () => ({
    success: (...args: unknown[]) => mocks.success(...args),
    medium: (...args: unknown[]) => mocks.medium(...args),
    light: (...args: unknown[]) => mocks.light(...args),
    tap: (...args: unknown[]) => mocks.tap(...args),
  }),
}));

vi.mock("@/hooks/useEpicSuggestions", () => ({
  useEpicSuggestions: () => ({
    suggestions: [],
    error: null,
    getSelectedSuggestions: () => [],
    reset: (...args: unknown[]) => mocks.resetSuggestions(...args),
  }),
}));

vi.mock("@/hooks/useEpicTemplates", () => ({
  useEpicTemplates: () => [],
}));

vi.mock("@/hooks/useJourneySchedule", () => ({
  useJourneySchedule: () => ({
    schedule: mocks.schedule,
    isLoading: false,
    generateSchedule: (...args: unknown[]) => mocks.generateSchedule(...args),
    adjustSchedule: (...args: unknown[]) => mocks.adjustSchedule(...args),
    toggleMilestone: (...args: unknown[]) => mocks.toggleMilestone(...args),
    updateMilestoneDate: (...args: unknown[]) => mocks.updateMilestoneDate(...args),
    reset: (...args: unknown[]) => mocks.resetSchedule(...args),
    hydrateSchedule: (...args: unknown[]) => mocks.hydrateSchedule(...args),
    setRituals: (...args: unknown[]) => mocks.setRituals(...args),
    postcardCount: 0,
    maxPostcards: 3,
  }),
}));

vi.mock("@/hooks/useIntentClassifier", () => ({
  useIntentClassifier: () => ({
    classify: (...args: unknown[]) => mocks.classify(...args),
    isClassifying: false,
    clarifyEpic: (...args: unknown[]) => mocks.clarifyEpic(...args),
    reset: (...args: unknown[]) => mocks.resetClassification(...args),
  }),
}));

vi.mock("@/hooks/useVoiceInput", () => ({
  useVoiceInput: () => ({
    isRecording: false,
    isAutoStopping: false,
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
  }),
}));

vi.mock("@/hooks/useJourneysCompanionVisual", () => ({
  useJourneysCompanionVisual: () => mocks.journeysCompanionVisual,
}));

vi.mock("@/utils/creationPopupPersistence", () => ({
  writeCampaignBuilderDraftSnapshot: (...args: unknown[]) => mocks.writeCampaignBuilderDraftSnapshot(...args),
  clearCampaignBuilderDraftSnapshot: (...args: unknown[]) => mocks.clearCampaignBuilderDraftSnapshot(...args),
}));

vi.mock("@/components/JourneyWizard/DeadlinePicker", () => ({
  DeadlinePicker: ({ onChange }: { onChange: (date: Date) => void }) => (
    <button type="button" onClick={() => onChange(new Date(2026, 9, 1))}>
      Pick Deadline
    </button>
  ),
}));

vi.mock("@/components/JourneyWizard/TimelineView", () => ({
  TimelineView: () => <div>Timeline Preview</div>,
}));

vi.mock("@/components/JourneyWizard/AdjustmentInput", () => ({
  AdjustmentInput: ({onSubmit}: {onSubmit: (value: string) => void}) => <button onClick={() => onSubmit("Make the schedule less aggressive")}>Adjustment Input</button>,
}));

vi.mock("./RitualEditor", () => ({
  RitualEditor: () => <div>Ritual Editor</div>,
}));

vi.mock("./PostcardPreview", () => ({
  PostcardPreview: () => <div>Postcard Preview</div>,
}));

vi.mock("@/features/tasks/components/EpicClarificationFlow", () => ({
  EpicClarificationFlow: ({ questions }: { questions: Array<{ id: string; question: string }> }) => (
    <div data-testid="mock-epic-clarification-flow">
      {questions.map((question) => (
        <label key={question.id}>
          {question.question}
          <input aria-label={`Answer ${question.question}`} />
        </label>
      ))}
    </div>
  ),
}));

const clickPathfinderButton = async (name: RegExp | string) => {
  const button = await screen.findByRole("button", { name }, { timeout: 5000 });
  fireEvent.click(button);
};

describe("Pathfinder", () => {
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.saveManualCampaign.mockResolvedValue({});
    mocks.onCreateEpic.mockResolvedValue(undefined);
    mocks.activeEpics = [];
    mocks.aiAtEpicLimit = false;
    mocks.journeysCompanionVisual = {
      companionLabel: "Glacieron",
      imageUrl: "/companion-presets/dragon/t1_youth/normal/dragon__t1_youth__normal__ice.png",
      focalX: null,
      focalY: null,
      element: "ice",
      usesPortraitShell: true,
      favoriteColor: "#52b7ff",
    };
    mocks.schedule = {
      feasibilityAssessment: null,
      phases: [],
      milestones: [],
      rituals: [
        {
          id: "ritual-1",
          title: "Morning focus",
          description: "Review notes",
          difficulty: "easy",
          frequency: "daily",
          customDays: [1, 2, 3, 4, 5],
          customMonthDays: [],
          customPeriod: null,
          estimatedMinutes: 30,
          preferredTime: "08:30",
        },
      ],
      weeklyHoursEstimate: 5,
      executionModel: "steady",
    };
    mocks.classify.mockResolvedValue({ type: "habit" });
    mocks.clarifyEpic.mockResolvedValue({ epicContext: null });
    mocks.generateSchedule.mockResolvedValue({
      phases: [],
      milestones: [],
      rituals: [
        {
          id: "ritual-1",
          title: "Morning focus",
          description: "Review notes",
          difficulty: "easy",
          frequency: "daily",
          customDays: [1, 2, 3, 4, 5],
          customMonthDays: [],
          customPeriod: null,
          estimatedMinutes: 30,
          preferredTime: "08:30",
        },
      ],
      suggestedStoryType: null,
      suggestedThemeColor: "heroic",
      feasibilityAssessment: null,
      weeklyHoursEstimate: 5,
      executionModel: "steady",
    });
  });

  it("debounces meaningful campaign builder draft writes while open", async () => {
    mocks.schedule = null;

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    fireEvent.change(screen.getByLabelText("What's your goal?"), {
      target: { value: "Write a book proposal" },
    });

    expect(mocks.writeCampaignBuilderDraftSnapshot).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(mocks.writeCampaignBuilderDraftSnapshot).toHaveBeenCalledWith(
        "user-1",
        expect.objectContaining({
          step: "goal",
          goalInput: "Write a book proposal",
        }),
      );
    }, { timeout: 1000 });
  });

  it("renders the themed shell chrome when open", () => {
    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    expect(screen.getByTestId("pathfinder-shell")).toBeInTheDocument();
    expectElementToIncludeClasses(
      screen.getByTestId("pathfinder-shell"),
      "agenda-quest-theme border-white/10 text-foreground font-body",
    );
    expect(screen.getByTestId("pathfinder-header")).toBeInTheDocument();
    expect(screen.getByTestId("pathfinder-progress")).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Plan progress' })).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: '1. Goal' })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId("pathfinder-progress").innerHTML).not.toContain("linear-gradient");
    expect(screen.getByTestId("pathfinder-footer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Build My Plan/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule My Own Tasks" })).toBeInTheDocument();
    expect(screen.getByTestId("pathfinder-shell")).toHaveClass("celebration-dialog", "pathfinder-shell");
    expect(screen.getByTestId("pathfinder-sparkles")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps manual scheduling in the same dialog and carries the goal and deadline without calling AI", async () => {
    mocks.schedule = null;
    const onManualCreated = vi.fn();
    const onOpenChange = vi.fn();
    render(<Pathfinder open userId="user-1" onOpenChange={onOpenChange} onCreateEpic={mocks.onCreateEpic} onManualCreated={onManualCreated} isCreating={false} />);
    const manualButton = screen.getByRole("button", { name: "Schedule My Own Tasks" });
    expect(manualButton).toBeDisabled();
    fireEvent.change(screen.getByLabelText("What's your goal?"), { target: { value: "Train for a race" } });
    fireEvent.click(screen.getByRole("button", { name: "Pick Deadline" }));
    expect(screen.getByRole("button", { name: "Build My Plan" }).compareDocumentPosition(manualButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(manualButton);
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Pathfinder" })).toBeInTheDocument();
    expect(screen.getByLabelText("Campaign name")).toHaveValue("Train for a race");
    expect(screen.getByLabelText(/Target date/)).toHaveValue("2026-10-01");
    expect(screen.getByRole("listitem", { name: "2. Tasks" })).toHaveAttribute("aria-current", "step");
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-09-27" } });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-09-28" } });
    fireEvent.change(screen.getByLabelText("Task name"), { target: { value: "Easy run" } });
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "07:45" } });
    fireEvent.click(screen.getByRole("button", { name: "Review campaign" }));
    expect(screen.getByRole("listitem", { name: "3. Review" })).toHaveAttribute("aria-current", "step");
    expect(mocks.saveManualCampaign).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Create campaign" }));
    await waitFor(() => expect(onManualCreated).toHaveBeenCalledWith("Train for a race", expect.arrayContaining([expect.objectContaining({ title: "Easy run", date: "2026-09-28", time: "07:45" })])));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.classify).not.toHaveBeenCalled();
    expect(mocks.generateSchedule).not.toHaveBeenCalled();
    expect(mocks.onCreateEpic).not.toHaveBeenCalled();
  });

  it("keeps chosen task times when going back and changing the shared goal or deadline", () => {
    render(<Pathfinder open userId="user-1" onOpenChange={vi.fn()} onCreateEpic={mocks.onCreateEpic} isCreating={false} />);
    fireEvent.change(screen.getByLabelText("What's your goal?"), { target: { value: "Write my book" } });
    fireEvent.click(screen.getByRole("button", { name: "Schedule My Own Tasks" }));
    fireEvent.change(screen.getByLabelText("Task name"), { target: { value: "Outline chapter one" } });
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "18:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.change(screen.getByLabelText("What's your goal?"), { target: { value: "Finish my novel" } });
    fireEvent.click(screen.getByRole("button", { name: "Pick Deadline" }));
    fireEvent.click(screen.getByRole("button", { name: "Schedule My Own Tasks" }));
    expect(screen.getByLabelText("Campaign name")).toHaveValue("Finish my novel");
    expect(screen.getByLabelText(/Target date/)).toHaveValue("2026-10-01");
    expect(screen.getByLabelText("Task name")).toHaveValue("Outline chapter one");
    expect(screen.getByLabelText("Time")).toHaveValue("18:30");
  });

  it("prevents duplicate manual saves and dismissal while saving, then preserves review on failure", async () => {
    let rejectSave!: (reason: Error) => void;
    mocks.saveManualCampaign.mockImplementationOnce(() => new Promise((_, reject) => { rejectSave = reject; }));
    const onOpenChange = vi.fn();
    render(<Pathfinder open userId="user-1" onOpenChange={onOpenChange} onCreateEpic={mocks.onCreateEpic} isCreating={false} />);
    fireEvent.change(screen.getByLabelText("What's your goal?"), { target: { value: "Write a book" } });
    fireEvent.click(screen.getByRole("button", { name: "Schedule My Own Tasks" }));
    fireEvent.change(screen.getByLabelText("Task name"), { target: { value: "Write chapter one" } });
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "09:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Review campaign" }));
    fireEvent.click(screen.getByRole("button", { name: "Create campaign" }));
    fireEvent.click(screen.getByRole("button", { name: "Create campaign" }));
    await waitFor(() => expect(mocks.saveManualCampaign).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Close Pathfinder" })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
    await act(async () => rejectSave(new Error("Offline, please retry")));
    expect(screen.getByRole("alert")).toHaveTextContent("Offline, please retry");
    expect(screen.getByRole("button", { name: "Close Pathfinder" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Create campaign" })).toBeInTheDocument();
  });

  it("restores manual task edits in Pathfinder after a saved builder session resumes", () => {
    const manualDraft = newManualCampaign();
    manualDraft.title = "My edited book goal";
    manualDraft.tasks[0].title = "Write chapter two";
    manualDraft.tasks[0].time = "19:15";
    const resumeDraft: CampaignBuilderDraftSnapshot = {
      version: 1, updatedAt: new Date().toISOString(), step: 'goal', goalInput: 'My book', deadline: null,
      timelineContext: '', epicTitle: '', epicWhy: '', storyType: null, themeColor: 'nature', customHabits: [],
      selectedTemplate: null, schedule: null, originalRituals: [], localClarificationAnswers: {}, localEpicContext: null,
      showClarification: false, clarificationQuestions: [], manualMode: true, manualDraft,
    };
    render(<Pathfinder open userId="user-1" resumeDraft={resumeDraft} resumeDraftKey="restore-manual" onOpenChange={vi.fn()} onCreateEpic={mocks.onCreateEpic} isCreating={false} />);
    expect(screen.getByLabelText("Campaign name")).toHaveValue("My edited book goal");
    expect(screen.getByLabelText("Task name")).toHaveValue("Write chapter two");
    expect(screen.getByLabelText("Time")).toHaveValue("19:15");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(mocks.generateSchedule).not.toHaveBeenCalled();
  });

  it("applies supplied companion frosted variables to the pathfinder shell", () => {
    const companionFrostedThemeStyle = getCompanionFrostedThemeStyle("#58d68d");

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
        companionFrostedThemeStyle={companionFrostedThemeStyle}
      />,
    );

    expect(screen.getByTestId("pathfinder-shell").style.getPropertyValue("--companion-frosted-primary")).toBe(
      companionFrostedThemeStyle["--companion-frosted-primary"],
    );
  });

  it("falls back to the companion visual favorite color when no theme style is supplied", () => {
    mocks.journeysCompanionVisual.favoriteColor = "#f5b942";
    const companionFrostedThemeStyle = getCompanionFrostedThemeStyle("#f5b942");

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    expect(screen.getByTestId("pathfinder-shell").style.getPropertyValue("--companion-frosted-primary")).toBe(
      companionFrostedThemeStyle["--companion-frosted-primary"],
    );
  });

  it("centers generated scene art in the header avatar", () => {
    mocks.journeysCompanionVisual = {
      companionLabel: "Glacieron",
      imageUrl: "https://assets.example.com/generated-companion.png",
      focalX: 0.4,
      focalY: 0.6,
      element: "ice",
      usesPortraitShell: false,
      favoriteColor: "#52b7ff",
    };

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    expect(screen.getByRole("img", { name: "Glacieron" })).toHaveAttribute(
      "data-companion-image-fit",
      "contain",
    );
  });

  it("auto-scrolls the goal panel when generated clarification questions appear", async () => {
    mocks.classify.mockResolvedValueOnce({
      type: "epic",
      epicClarifyingQuestions: [
        {
          id: "exam_focus",
          question: "Which exam section needs more practice?",
          type: "text",
          required: true,
        },
      ],
    });

    const scrollToSpy = vi.spyOn(HTMLElement.prototype, "scrollTo");
    const createRect = (top: number, height: number): DOMRect => ({
      x: 0,
      y: top,
      width: 400,
      height,
      top,
      right: 400,
      bottom: top + height,
      left: 0,
      toJSON: () => ({}),
    }) as DOMRect;
    const getBoundingClientRectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function getBoundingClientRect(this: HTMLElement) {
        if (this.dataset.testid === "pathfinder-goal-scroll-container") {
          return createRect(120, 520);
        }
        if (this.dataset.testid === "pathfinder-clarification-panel") {
          return createRect(620, 240);
        }
        return createRect(0, 0);
      });

    try {
      render(
        <Pathfinder
          open
          userId="user-1"
          onOpenChange={vi.fn()}
          onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
          isCreating={false}
        />,
      );

      const goalInput = screen.getByLabelText("What's your goal?");
      fireEvent.change(goalInput, {
        target: { value: "Pass the bar exam" },
      });
      expect((scrollToSpy.mock.calls as unknown as [ScrollToOptions][]).some(([options]) => (
        options !== null && typeof options === "object" && options?.behavior === "smooth"
      ))).toBe(false);

      fireEvent.change(screen.getByLabelText(/List current experience/), { target: { value: "I can study 20 minutes on weekdays and have finished module 1." } });
      fireEvent.click(screen.getByText("Pick Deadline"));
      fireEvent.click(screen.getByRole("button", { name: "Build My Plan" }));
      expect(mocks.classify).toHaveBeenCalledWith(expect.stringContaining("20 minutes on weekdays"));
      expect(mocks.classify).toHaveBeenCalledWith(expect.stringContaining("finished module 1"));

      const scrollContainer = await screen.findByTestId("pathfinder-goal-scroll-container");
      await screen.findByTestId("pathfinder-clarification-panel");

      await waitFor(() => {
        const didScrollToClarification = (scrollToSpy.mock.calls as unknown as [ScrollToOptions][]).some(([options], index) => (
          scrollToSpy.mock.contexts[index] === scrollContainer
          && options !== null && typeof options === "object"
          && options?.top === 484
          && options?.behavior === "smooth"
        ));
        expect(didScrollToClarification).toBe(true);
      });

      const smoothScrollCount = (scrollToSpy.mock.calls as unknown as [ScrollToOptions][]).filter(([options]) => (
        options !== null && typeof options === "object" && options?.behavior === "smooth"
      )).length;

      fireEvent.change(goalInput, {
        target: { value: "Pass the bar exam with essays" },
      });
      fireEvent.change(screen.getByLabelText("Answer Which exam section needs more practice?"), {
        target: { value: "Some experience" },
      });

      expect((scrollToSpy.mock.calls as unknown as [ScrollToOptions][]).filter(([options]) => (
        options !== null && typeof options === "object" && options?.behavior === "smooth"
      ))).toHaveLength(smoothScrollCount);
    } finally {
      scrollToSpy.mockRestore();
      getBoundingClientRectSpy.mockRestore();
    }
  });

  it("hydrates a persisted campaign builder draft when reopened", async () => {
    const selectedTemplate = {
      id: "template-course",
      name: "Template Course",
      description: "Template default why",
      theme_color: "mystic",
      target_days: 45,
      difficulty_tier: "intermediate" as const,
      habits: [
        {
          title: "Template habit",
          description: "Default habit",
          frequency: "daily",
          difficulty: "medium" as const,
        },
      ],
      badge_icon: null,
      badge_name: null,
      popularity_count: 0,
      is_featured: false,
      created_at: "2026-01-01T00:00:00.000Z",
    };
    const resumeDraft: CampaignBuilderDraftSnapshot = {
      version: 1,
      step: "review",
      goalInput: "Launch the course",
      deadline: "2026-10-01",
      timelineContext: "Outline is ready",
      epicTitle: "Edited Course Launch",
      epicWhy: "Ship the edited thing",
      storyType: null,
      themeColor: "heroic",
      customHabits: [],
      selectedTemplate,
      schedule: mocks.schedule,
      originalRituals: mocks.schedule.rituals,
      localClarificationAnswers: { daily_time: "45 minutes" },
      localEpicContext: "Course context",
      showClarification: false,
      clarificationQuestions: [],
      updatedAt: "2026-05-01T12:00:00.000Z",
    };

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
        resumeDraft={resumeDraft}
        resumeDraftKey="draft-1"
      />,
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Your Why")).toHaveValue("Ship the edited thing");
    });
    expect(screen.getByLabelText("Campaign Name")).toHaveValue("Edited Course Launch");
    expect(screen.queryByRole("button", { name: /Build My Plan/i })).not.toBeInTheDocument();
    expect(mocks.hydrateSchedule).toHaveBeenCalledWith(resumeDraft.schedule);
  });

  it("does not show the campaign-limit warning when only AI context says the user is at capacity", () => {
    mocks.aiAtEpicLimit = true;

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    expect(screen.queryByText(ACTIVE_CAMPAIGN_LIMIT_WARNING)).not.toBeInTheDocument();
  });

  it("shows the campaign-limit warning and disables creation when planner state has five active campaigns", async () => {
    mocks.activeEpics = Array.from({ length: 5 }, (_, index) => ({
      id: `epic-${index + 1}`,
      status: "active",
    }));

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    expect(screen.getByText(ACTIVE_CAMPAIGN_LIMIT_WARNING)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("What's your goal?"), {
      target: { value: "Pass the bar exam" },
    });
    fireEvent.click(screen.getByText("Pick Deadline"));
    fireEvent.click(screen.getByRole("button", { name: "Build My Plan" }));

    await clickPathfinderButton(/Continue with this plan/i);
    await clickPathfinderButton(/Continue to Review/i);

    fireEvent.change(await screen.findByLabelText("Your Why"), {
      target: { value: "Get licensed and start practicing." },
    });
    fireEvent.change(screen.getByLabelText("Campaign Name"), {
      target: { value: "Bar Exam Sprint" },
    });

    expect(screen.getByRole("button", { name: /Create Campaign/i })).toBeDisabled();
  });

  it("latches campaign creation immediately so rapid double taps only submit once", async () => {
    let resolveCreate: (() => void) | null = null;
    mocks.onCreateEpic.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveCreate = resolve;
        }),
    );

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    expect(screen.getByTestId("pathfinder-shell")).toBeInTheDocument();
    expect(screen.getByTestId("pathfinder-footer")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("What's your goal?"), {
      target: { value: "Pass the bar exam" },
    });
    fireEvent.click(screen.getByText("Pick Deadline"));
    fireEvent.click(screen.getByRole("button", { name: "Build My Plan" }));

    await clickPathfinderButton(/Continue with this plan/i);
    await clickPathfinderButton(/Continue to Review/i);

    fireEvent.change(await screen.findByLabelText("Your Why"), {
      target: { value: "Get licensed and start practicing." },
    });

    const createButton = screen.getByRole("button", { name: /Create Campaign/i });
    fireEvent.click(createButton);
    fireEvent.click(createButton);

    await waitFor(() => expect(mocks.onCreateEpic).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: /Creating/i })).toBeDisabled();

    resolveCreate?.();

    await waitFor(() => {
      expect(mocks.success).toHaveBeenCalled();
    });
    expect(mocks.clearCampaignBuilderDraftSnapshot).toHaveBeenCalledWith("user-1");
  });

  it("preserves a suggested starter plan when adjusting and resuming the draft", async () => {
    const draft: CampaignBuilderDraftSnapshot = {version:1,privateCampaign:true,starterPlan:true,step:'timeline',goalInput:'Improve Cosmiq',deadline:'2026-12-01',timelineContext:'Flexible draft',epicTitle:'Shape Cosmiq',epicWhy:'Polish the app',storyType:null,themeColor:'heroic',customHabits:[],selectedTemplate:null,schedule:mocks.schedule,originalRituals:mocks.schedule.rituals,localClarificationAnswers:{direction:'Polish'},localEpicContext:null,showClarification:false,clarificationQuestions:[],updatedAt:'2026-10-28T12:00:00Z'};
    render(<Pathfinder open userId="user-1" onOpenChange={vi.fn()} onCreateEpic={mocks.onCreateEpic} isCreating={false} resumeDraft={draft} resumeDraftKey="suggested-light" />);
    fireEvent.click(await screen.findByText('Adjustment Input'));
    await waitFor(()=>expect(mocks.adjustSchedule).toHaveBeenCalledWith(expect.objectContaining({starterPlan:true,adjustmentRequest:'Make the schedule less aggressive'})));
    await waitFor(()=>expect(mocks.writeCampaignBuilderDraftSnapshot).toHaveBeenCalledWith('user-1',expect.objectContaining({starterPlan:true,privateCampaign:true})));
    await clickPathfinderButton(/Continue with this plan/i);
    expect(screen.queryByText('Postcard Preview')).not.toBeInTheDocument();
  });

  it("keeps a suggested campaign private through review and saved draft persistence", async () => {
    const draft: CampaignBuilderDraftSnapshot = {sourceIdeaKey:"cosmiq",version:1,privateCampaign:true,step:'review',goalInput:'Improve Cosmiq',deadline:'2026-12-01',timelineContext:'Flexible draft',epicTitle:'Shape Cosmiq',epicWhy:'Polish the app',storyType:null,themeColor:'heroic',customHabits:[],selectedTemplate:null,schedule:mocks.schedule,originalRituals:mocks.schedule.rituals,localClarificationAnswers:{direction:'Polish'},localEpicContext:null,showClarification:false,clarificationQuestions:[],updatedAt:'2026-10-28T12:00:00Z'};
    render(<Pathfinder open userId="user-1" onOpenChange={vi.fn()} onCreateEpic={mocks.onCreateEpic} isCreating={false} resumeDraft={draft} resumeDraftKey="suggested-private" />);
    expect(await screen.findByText('This campaign starts private. You can invite others later.')).toBeInTheDocument();
    await waitFor(()=>expect(mocks.writeCampaignBuilderDraftSnapshot).toHaveBeenCalledWith('user-1',expect.objectContaining({sourceIdeaKey:'cosmiq'})));
    fireEvent.click(screen.getByRole('button',{name:'Create Campaign'}));
    await waitFor(()=>expect(mocks.onCreateEpic).toHaveBeenCalledOnce());
    expect(mocks.onCreateEpic.mock.calls[0][0].is_public).toBe(false);
  });

  it("requires a personal why, rejects whitespace, and preserves calendar days", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 8, 20, 16, 30));
    try {
      render(<Pathfinder open userId="user-1" onOpenChange={vi.fn()} onCreateEpic={mocks.onCreateEpic} isCreating={false} />);
      fireEvent.change(screen.getByLabelText("What's your goal?"), { target: { value: 'Learn Spanish' } });
      fireEvent.click(screen.getByText('Pick Deadline'));
      fireEvent.click(screen.getByRole('button', { name: 'Build My Plan' }));
      await clickPathfinderButton(/Continue with this plan/i);
      await clickPathfinderButton(/Continue to Review/i);
      expect(await screen.findByLabelText('Campaign Name')).toHaveValue('Learn Spanish');
      expect(screen.getByLabelText('Your Why')).toHaveValue('');
      expect(screen.getByLabelText('Your Why')).toBeRequired();
      expect(screen.getByRole('button', { name: 'Create Campaign' })).toBeDisabled();
      fireEvent.change(screen.getByLabelText('Your Why'), { target: { value: '   ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Create Campaign' }));
      expect(mocks.onCreateEpic).not.toHaveBeenCalled();
      fireEvent.change(screen.getByLabelText('Your Why'), { target: { value: '  I want to connect with my family.  ' } });
      expect(screen.getByRole('button', { name: 'Create Campaign' })).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: 'Create Campaign' }));
      await waitFor(() => expect(mocks.onCreateEpic).toHaveBeenCalledOnce());
      expect(mocks.onCreateEpic.mock.calls[0][0].target_days).toBe(differenceInCalendarDays(new Date(2026, 9, 1), new Date()));
      expect(mocks.onCreateEpic.mock.calls[0][0].target_days).toBe(11);
      expect(mocks.onCreateEpic.mock.calls[0][0].description).toBe('I want to connect with my family.');
      expect(mocks.onCreateEpic.mock.calls[0][0].is_public).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("retains the plan and offers a retry after campaign creation fails", async () => {
    mocks.onCreateEpic.mockRejectedValueOnce(new Error('Network unavailable'));
    render(<Pathfinder open userId="user-1" onOpenChange={vi.fn()} onCreateEpic={mocks.onCreateEpic} isCreating={false} />);
    fireEvent.change(screen.getByLabelText("What's your goal?"), { target: { value: 'Learn Spanish' } });
    fireEvent.click(screen.getByText('Pick Deadline'));
    fireEvent.click(screen.getByRole('button', { name: 'Build My Plan' }));
    await clickPathfinderButton(/Continue with this plan/i);
    await clickPathfinderButton(/Continue to Review/i);
    await screen.findByLabelText('Campaign Name');
    fireEvent.change(screen.getByLabelText('Your Why'), { target: { value: 'I want to connect with my family.' } });
    mocks.clearCampaignBuilderDraftSnapshot.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Create Campaign' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your plan is still here');
    expect(mocks.clearCampaignBuilderDraftSnapshot).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Campaign Name')).toHaveValue('Learn Spanish');
    fireEvent.click(screen.getByRole('button', { name: 'Create Campaign' }));
    await waitFor(() => expect(mocks.onCreateEpic).toHaveBeenCalledTimes(2));
  });

  it("dispatches a builder closed event when Pathfinder is dismissed", () => {
    const onClosed = vi.fn();
    window.addEventListener("campaign-builder-closed", onClosed);

    render(
      <Pathfinder
        open
        userId="user-1"
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    fireEvent.click(screen.getByLabelText("Close Pathfinder"));

    expect(onClosed).toHaveBeenCalledTimes(1);
    window.removeEventListener("campaign-builder-closed", onClosed);
  });

  it("dispatches a builder opened event when Pathfinder opens", async () => {
    const onOpened = vi.fn();
    window.addEventListener("campaign-builder-opened", onOpened);

    const props = {
      userId: "user-1",
      onOpenChange: vi.fn(),
      onCreateEpic: (...args: Parameters<typeof mocks.onCreateEpic>) => mocks.onCreateEpic(...args),
      isCreating: false,
    };

    const { rerender } = render(
      <Pathfinder
        {...props}
        open={false}
      />,
    );

    expect(onOpened).not.toHaveBeenCalled();

    rerender(
      <Pathfinder
        {...props}
        open
      />,
    );

    await waitFor(() => {
      expect(onOpened).toHaveBeenCalledTimes(1);
    });
    window.removeEventListener("campaign-builder-opened", onOpened);
  });

  it("submits integer milestone percents when the generated schedule has fractions", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 6, 1, 12));
    mocks.schedule = {
      feasibilityAssessment: null,
      phases: [
        {
          id: "phase-1",
          name: "Foundation",
          description: "Build the base.",
          startDate: "2026-07-01",
          endDate: "2026-07-30",
          phaseOrder: 1,
        },
        {
          id: "phase-2",
          name: "Momentum",
          description: "Increase consistency.",
          startDate: "2026-07-31",
          endDate: "2026-08-29",
          phaseOrder: 2,
        },
        {
          id: "phase-3",
          name: "Finish",
          description: "Complete the final push.",
          startDate: "2026-08-30",
          endDate: "2026-09-28",
          phaseOrder: 3,
        },
      ],
      milestones: [
        {
          id: "milestone-1",
          title: "First checkpoint",
          description: "First third complete.",
          targetDate: "2026-07-30",
          phaseOrder: 1,
          phaseName: "Foundation",
          isPostcardMilestone: true,
          milestonePercent: 33.33,
        },
        {
          id: "milestone-2",
          title: "Second checkpoint",
          description: "Second third complete.",
          targetDate: "2026-08-29",
          phaseOrder: 2,
          phaseName: "Momentum",
          isPostcardMilestone: true,
          milestonePercent: 66.67,
        },
        {
          id: "milestone-3",
          title: "Finish line",
          description: "Campaign complete.",
          targetDate: "2026-09-28",
          phaseOrder: 3,
          phaseName: "Finish",
          isPostcardMilestone: true,
          milestonePercent: 100,
        },
      ],
      rituals: [
        {
          id: "ritual-1",
          title: "Daily run",
          description: "Easy miles.",
          difficulty: "medium",
          frequency: "daily",
          custom_days: [0, 1, 2, 3, 4, 5, 6],
          custom_month_days: [],
          custom_period: null,
          estimated_minutes: 45,
          preferred_time: "07:15",
        },
      ],
      weeklyHoursEstimate: 5,
      executionModel: "sequential",
    };

    const onCampaignCreated = vi.fn();
    window.addEventListener("pathfinder-campaign-created", onCampaignCreated);

    render(
      <Pathfinder
        open
        onOpenChange={vi.fn()}
        onCreateEpic={(...args) => mocks.onCreateEpic(...args)}
        isCreating={false}
      />,
    );

    fireEvent.change(screen.getByLabelText("What's your goal?"), {
      target: { value: "Run a marathon in 90 days" },
    });
    fireEvent.click(screen.getByText("Pick Deadline"));
    fireEvent.click(screen.getByRole("button", { name: "Build My Plan" }));

    await clickPathfinderButton(/Continue with this plan/i);
    await clickPathfinderButton(/Continue to Review/i);

    fireEvent.change(await screen.findByLabelText("Your Why"), {
      target: { value: "Prove to myself I can do it" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Create Campaign/i }));

    await waitFor(() => expect(mocks.onCreateEpic).toHaveBeenCalledTimes(1));

    const payload = mocks.onCreateEpic.mock.calls[0]?.[0] as {
      habits?: Array<{ preferred_time?: string | null; estimated_minutes?: number | null }>;
      milestones?: Array<{ milestone_percent: number }>;
    };
    const percents = payload.milestones?.map((milestone) => milestone.milestone_percent);

    expect(percents).toEqual([33, 67, 100]);
    expect(percents?.every((percent) => Number.isInteger(percent))).toBe(true);
    expect(payload.habits?.[0]).toEqual(expect.objectContaining({
      preferred_time: "07:15",
      estimated_minutes: 45,
    }));

    await waitFor(() => expect(onCampaignCreated).toHaveBeenCalledTimes(1));
    const event = onCampaignCreated.mock.calls[0]?.[0] as CustomEvent<{
      title: string;
      habitCount: number;
    }>;
    expect(event.detail).toEqual({
      title: "Run a marathon in 90 days",
      habitCount: payload.habits?.length,
    });
    window.removeEventListener("pathfinder-campaign-created", onCampaignCreated);
  });
});
