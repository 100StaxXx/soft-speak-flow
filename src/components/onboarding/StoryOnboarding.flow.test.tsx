import {useEffect} from 'react';
vi.mock('./OnboardingCinematic',()=>({OnboardingCinematic:({onComplete}:{onComplete:()=>void})=>{useEffect(onComplete,[onComplete]);return null;}}));
import {DEFAULT_EPISODE_PREFERENCES} from '@/shared/seasonalEpisodes';
vi.mock('@/features/storybook/useStorybook',()=>({useStorybook:()=>({user:{id:'user-1'},data:storyMockData,act:async()=>({}),isSaving:false}),useStoryImage:()=>({data:null}),storyAction:async()=>({})}));
import { defaultPlannerPreferences } from '../../../supabase/functions/_shared/plannerLearning';
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CALCULATING_STAGE_DURATION_MS,
  MENTOR_CATALOG_RECOVERY_TIMEOUT_MS,
  QUESTIONNAIRE_PIPELINE_TIMEOUT_MS,
  StoryOnboarding,
} from "./StoryOnboarding";
import {
  GUIDED_TUTORIAL_FLOW_VERSION,
  GUIDED_TUTORIAL_VERSION,
} from "@/utils/guidedTutorial";

vi.mock('@/hooks/useAccessStatus',()=>({useAccessStatus:()=>({loading:false,hasEntitlement:false})}));
vi.mock('@/hooks/useTaskMutations',()=>({useTaskMutations:()=>({addTask:vi.fn(),isAdding:false})}));
vi.mock('@/hooks/useCalendarIntegrations',()=>({useCalendarIntegrations:()=>({connections:[],settings:null,isLoading:false,hasLoadError:false})}));
vi.mock('@/components/AddQuestSheet',()=>({AddQuestSheet:()=>null}));
const storyMockData={preferences:{...DEFAULT_EPISODE_PREFERENCES,character_mode:'companion'},characters:[],arcs:[]};
const plannerPreferences = defaultPlannerPreferences();
vi.mock('@/features/quest-planner/usePlannerPreferences',()=>({usePlannerPreferences:()=>({preferences:plannerPreferences,save:vi.fn().mockResolvedValue({}),patterns:[],isLoading:false})}));
async function chooseClassBeforePhoto() {
  fireEvent.click(await screen.findByRole('button', { name: 'Mage' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose Mage' }));
}
const QUESTIONNAIRE_ANSWERS = [
  {
    questionId: "visual_persona",
    optionId: "visual_persona_neutral",
    answer: "Prefer not to say",
    tags: ["visual_persona_neutral"],
  },
  {
    questionId: "mentor_energy",
    optionId: "either_works",
    answer: "Either works for me",
    tags: [],
  },
  {
    questionId: "focus_area",
    optionId: "clarity_mindset",
    answer: "Clarity & mindset",
    tags: ["calm"],
  },
  {
    questionId: "guidance_tone",
    optionId: "encouraging_supportive",
    answer: "Encouraging & supportive",
    tags: ["supportive"],
  },
  {
    questionId: "progress_style",
    optionId: "principles_logic",
    answer: "Clear principles and logic",
    tags: ["discipline"],
  },
  {
    questionId: "schedule_archetype",
    optionId: "after_work_builder",
    answer: "I'm building something after work",
    tags: ["schedule_after_work_builder"],
  },
];

const ACTIVE_MENTOR = {
  id: "mentor-1",
  name: "The Sage",
  description: "Calm, clarifying guide",
  tone_description: "Calm and clear",
  avatar_url: "",
  tags: ["discipline"],
  mentor_type: "coach",
  target_user_type: "builders",
  slug: "sage",
  short_title: "Quiet Clarity",
  primary_color: "#7B68EE",
  target_user: "focused achievers",
  themes: ["clarity"],
  intensity_level: "medium",
  gender_energy: "masculine",
};

const mocks = vi.hoisted(() => ({
  mentorsEq: vi.fn(),
  profilesUpdateEq: vi.fn(),
  profilesUpdate: vi.fn(),
  submittedQuestionnaire: null as typeof QUESTIONNAIRE_ANSWERS | null,
  profilesMaybeSingle: vi.fn(),
  questionnaireUpsert: vi.fn(),
  createCompanionMutateAsync: vi.fn(),
  eggStageCompanionName: null as string | null,
  userCompanionMaybeSingle: vi.fn(),
  userCompanionUpdate: vi.fn(),
  userCompanionUpdateEq: vi.fn(),
  companionMemoryMaybeSingle: vi.fn(),
  companionMemoryInsert: vi.fn(),
  prepareCompanionOnboardingJourney: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  loggerError: vi.fn(),
  loggerWarn: vi.fn(),
  loggerInfo: vi.fn(),
  signOut: vi.fn(),
}));

const storageMocks = vi.hoisted(() => {
  const store = new Map<string, string>();

  return {
    safeLocalStorage: {
      getItem: vi.fn((key: string) => store.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        store.set(key, value);
        return true;
      }),
      removeItem: vi.fn((key: string) => {
        store.delete(key);
        return true;
      }),
      clear: vi.fn(() => {
        store.clear();
        return true;
      }),
    },
    reset: () => {
      store.clear();
    },
  };
});

vi.mock("framer-motion", async () => {
  const React = await import("react");

  const motion = new Proxy(
    {},
    {
      get: (_target, key) => {
        const tag = typeof key === "string" ? key : "div";
        return ({ children, ...props }: any) => React.createElement(tag, props, children);
      },
    },
  );

  return {
    motion,
    useReducedMotion: () => true,
    AnimatePresence: ({ children }: { children: unknown }) => <>{children}</>,
  };
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
    signOut: mocks.signOut,
  }),
}));

vi.mock("@/hooks/useCompanion", () => ({
  useCompanion: () => ({
    createCompanion: {
      mutateAsync: mocks.createCompanionMutateAsync,
    },
  }),
}));

vi.mock("@/utils/mentorExplanation", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/utils/mentorExplanation")>(),
  generateMentorExplanation: () => ({
    title: "Your Guide is: The Sage",
    subtitle: "Quiet Clarity",
    paragraph: "A fit for focused builders.",
    bullets: ["Clear guidance"],
  }),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    scope: () => ({
      error: mocks.loggerError,
      warn: mocks.loggerWarn,
      info: mocks.loggerInfo,
      debug: vi.fn(),
    }),
    warn: mocks.loggerWarn,
    info: mocks.loggerInfo,
    error: mocks.loggerError,
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
    dismiss: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: mocks.prepareCompanionOnboardingJourney,
    from: (table: string) => {
      if (table === "mentors") {
        return {
          select: () => ({
            eq: mocks.mentorsEq,
          }),
        };
      }

      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: mocks.profilesMaybeSingle,
            }),
          }),
          update: mocks.profilesUpdate,
        };
      }

      if (table === "questionnaire_responses") {
        return {
          upsert: mocks.questionnaireUpsert,
        };
      }

      if (table === "user_companion") {
        const selectChain = {
          eq: vi.fn(),
          order: vi.fn(),
          limit: vi.fn(),
          maybeSingle: mocks.userCompanionMaybeSingle,
        };
        selectChain.eq.mockReturnValue(selectChain);
        selectChain.order.mockReturnValue(selectChain);
        selectChain.limit.mockReturnValue(selectChain);

        return {
          select: () => selectChain,
          update: mocks.userCompanionUpdate,
        };
      }

      if (table === "companion_memories") {
        const selectChain = {
          eq: vi.fn(),
          maybeSingle: mocks.companionMemoryMaybeSingle,
        };
        selectChain.eq.mockReturnValue(selectChain);

        return {
          select: () => selectChain,
          insert: mocks.companionMemoryInsert,
        };
      }

      return {
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn(async () => ({ data: null, error: null })),
          }),
        }),
        update: () => ({
          eq: vi.fn(async () => ({ error: null })),
        }),
        upsert: vi.fn(async () => ({ error: null })),
        insert: vi.fn(async () => ({ error: null })),
      };
    },
  },
}));

vi.mock("@/utils/storage", () => ({
  safeLocalStorage: storageMocks.safeLocalStorage,
}));

vi.mock("@/components/StarfieldBackground", () => ({
  StarfieldBackground: () => <div data-testid="starfield-bg" />,
}));

vi.mock("./OnboardingCosmicBackdrop", () => ({
  OnboardingCosmicBackdrop: () => <div data-testid="cosmic-bg" />,
}));

vi.mock("./StoryPrologue", () => ({
  StoryPrologue: ({ onComplete }: { onComplete: (name: string) => void }) => (
    <button type="button" onClick={() => onComplete("Nova")}>
      prologue-next
    </button>
  ),
}));

vi.mock("./DestinyReveal", () => ({
  DestinyReveal: ({ onComplete }: { onComplete: () => void }) => (
    <button type="button" onClick={onComplete}>
      destiny-next
    </button>
  ),
}));

vi.mock("./FactionSelector", () => ({
  FactionSelector: ({ onComplete }: { onComplete: (faction: "starfall") => void }) => (
    <button type="button" onClick={() => onComplete("starfall")}>
      faction-next
    </button>
  ),
}));

vi.mock("./StoryQuestionnaire", () => ({
  StoryQuestionnaire: ({
    onComplete,
    isSubmitting,
    initialAnswers = [],
  }: {
    onComplete: (answers: typeof QUESTIONNAIRE_ANSWERS) => void;
    isSubmitting?: boolean;
    initialAnswers?: typeof QUESTIONNAIRE_ANSWERS;
  }) => (
    <div>
      <div data-testid="questionnaire-stage">{isSubmitting ? "submitting" : "idle"}</div>
      <div data-testid="questionnaire-initial-count">{initialAnswers.length}</div>
      <div data-testid="questionnaire-initial-focus">{JSON.stringify(initialAnswers.find(answer => answer.questionId === "focus_area"))}</div>
      <button type="button" onClick={() => onComplete(mocks.submittedQuestionnaire ?? QUESTIONNAIRE_ANSWERS)} disabled={isSubmitting}>
        questionnaire-submit
      </button>
    </div>
  ),
}));

vi.mock("./MentorCalculating", () => ({
  MentorCalculating: () => <div data-testid="calculating-stage">Calculating</div>,
}));

vi.mock("@/components/MentorResult", () => ({
  MentorResult: ({ onConfirm, onSeeAll }: { onConfirm: () => void; onSeeAll: () => void }) => (
    <div data-testid="mentor-result-stage">
      <button type="button" onClick={onConfirm}>
        mentor-confirm
      </button>
      <button type="button" onClick={onSeeAll}>
        mentor-see-all
      </button>
    </div>
  ),
}));

vi.mock("@/components/MentorGrid", () => ({
  MentorGrid: () => <div data-testid="mentor-grid-stage">Mentor Grid</div>,
}));

vi.mock("./OnboardingStoryToneSelection", () => ({
  OnboardingStoryToneSelection: ({
    initialTone,
    initialRelationship,
    onComplete,
    onBack,
  }: {
    initialTone: string;
    initialRelationship?: string;
    onComplete: (selection: { storyTone: string; relationshipPreference?: string }) => void;
    onBack?: () => void;
  }) => (
    <div data-testid="story-tone-stage">
      <div data-testid="story-tone-initial">{initialTone}</div>
      <div data-testid="relationship-initial">{initialRelationship}</div>
      <button onClick={()=>onComplete({storyTone:"romantic_fantasy",relationshipPreference:"romance"})}>romance-next</button>
      {onBack ? (
        <button type="button" onClick={onBack}>
          story-tone-back
        </button>
      ) : null}
      <button type="button" onClick={() => onComplete({ storyTone: "dark_intense" })}>
        story-tone-next
      </button>
    </div>
  ),
}));

vi.mock("./EggSelectionPrelude", () => ({
  EggSelectionPrelude: ({
    storyTone,
    speciesName,
    onComplete,
    onBack,
  }: {
    storyTone: string;
    speciesName: string;
    onComplete: () => void;
    onBack?: () => void;
  }) => (
    <div data-testid="egg-prelude-stage">
      <div data-testid="egg-prelude-tone">{storyTone}</div>
      <div data-testid="egg-prelude-species">{speciesName}</div>
      {onBack ? (
        <button type="button" onClick={onBack}>
          egg-prelude-back
        </button>
      ) : null}
      <button type="button" onClick={onComplete}>
        egg-prelude-next
      </button>
    </div>
  ),
}));

vi.mock("@/components/AICompanionCreator", () => ({
  AICompanionCreator: ({
    onComplete,
    storyTone,
    onBack,
    initialSpiritAnimal,
    initialElement,
  }: {
    initialSpiritAnimal?: string;
    initialElement?: string;
    onComplete: (payload: {
      favoriteColor: string;
      spiritAnimal: string;
      coreElement: string;
      storyTone: string;
      companionName?: string | null;
    }) => void;
    storyTone: string;
    onBack?: () => void;
  }) => (
    <div data-testid="companion-stage">
      <div data-testid="egg-stage-tone">{storyTone}</div>
      <div data-testid="egg-stage-species">{initialSpiritAnimal || "Dragon"}</div>
      <div data-testid="egg-stage-element">{initialElement || "ice"}</div>
      {onBack ? (
        <button type="button" onClick={onBack}>
          companion-back
        </button>
      ) : null}
      <button
        type="button"
        onClick={() =>
          onComplete({
            favoriteColor: "#60A5FA",
            spiritAnimal: "Dragon",
            coreElement: "ice",
            storyTone,
            companionName: mocks.eggStageCompanionName,
          })
        }
      >
        complete-companion
      </button>
    </div>
  ),
}));

vi.mock("@/components/CompanionPersonalization", () => ({
  CompanionPersonalization: () => <div data-testid="companion-stage">Companion</div>,
}));

vi.mock("@/components/CompanionCreationLoader", () => ({
  CompanionCreationLoader: () => <div data-testid="companion-creation-loader">Loading companion</div>,
}));

vi.mock("./JourneyBegins", () => ({
  JourneyBegins: ({
    userName,
    companionAnimal,
    onComplete,
  }: {
    userName: string;
    companionAnimal: string;
    onComplete: () => void;
  }) => (
    <div data-testid="journey-begins-stage">
      <div data-testid="journey-begins-summary">{`${userName}:${companionAnimal}`}</div>
      Journey Begins
      <button type="button" onClick={onComplete}>
        finish-journey
      </button>
    </div>
  ),
}));

const renderOnboarding = (
  props: Partial<Parameters<typeof StoryOnboarding>[0]> = {},
) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <StoryOnboarding {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const advanceToQuestionnaire = async () => {
  fireEvent.click(screen.getByRole("button", { name: "prologue-next" }));
  fireEvent.click(await screen.findByRole("button", { name: "faction-next" }));
  await screen.findByRole("button", { name: "questionnaire-submit" });
};

const advanceFromMentorToEggSelection = async () => {
  fireEvent.click(screen.getByRole("button", { name: "mentor-confirm" }));
  fireEvent.click(await screen.findByRole("button", { name: "story-tone-next" }));
  await screen.findByRole("button", { name: "complete-companion" });
};

describe("StoryOnboarding questionnaire submission flow", () => {
  it("restores saved companion choices before mounting the species selector after reload", async () => {
    let finish: (result: any) => void = () => {};
    mocks.userCompanionMaybeSingle.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    renderOnboarding({resumeState:{stage:"companion",userName:"Nova",onboardingData:{companionEditId:"companion-1"}}});
    await waitFor(() => expect(mocks.userCompanionMaybeSingle).toHaveBeenCalledOnce());
    expect(screen.queryByTestId("companion-stage")).not.toBeInTheDocument();
    expect(screen.getByText("Loading your saved companion choices…")).toBeInTheDocument();
    await act(async () => finish({data:{id:"companion-1",spirit_animal:"Phoenix",favorite_color:"#60A5FA",core_element:"nature",companion_name:null},error:null}));
    expect(await screen.findByTestId("egg-stage-species")).toHaveTextContent("Phoenix");
    expect(screen.getByTestId("egg-stage-element")).toHaveTextContent("nature");
    expect(mocks.createCompanionMutateAsync).not.toHaveBeenCalled();
  });
  it("offers explicit recovery after saved companion choices fail to load on reload", async () => {
    mocks.userCompanionMaybeSingle.mockResolvedValueOnce({data:null,error:{message:"Offline"}});
    renderOnboarding({resumeState:{stage:"companion",userName:"Nova",onboardingData:{companionEditId:"companion-1"}}});
    const retry = await screen.findByRole("button",{name:"Retry saved choices"});
    expect(screen.queryByTestId("companion-stage")).not.toBeInTheDocument();
    expect(mocks.userCompanionMaybeSingle).toHaveBeenCalledOnce();
    mocks.userCompanionMaybeSingle.mockResolvedValue({data:{id:"companion-1",spirit_animal:"Phoenix",favorite_color:"#60A5FA",core_element:"nature"},error:null});
    fireEvent.click(retry);
    expect(await screen.findByTestId("egg-stage-species")).toHaveTextContent("Phoenix");
    expect(mocks.createCompanionMutateAsync).not.toHaveBeenCalled();
  });
  it("recovers a stalled saved-choice read and ignores its late result after retry", async () => {
    vi.useFakeTimers();
    try {
      let finishOld: (result: any) => void = () => {};
      mocks.userCompanionMaybeSingle.mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }));
      renderOnboarding({resumeState:{stage:"companion",userName:"Nova",onboardingData:{companionEditId:"companion-1"}}});
      await act(async () => { await vi.advanceTimersByTimeAsync(8_001); });
      const retry = screen.getByRole("button",{name:"Retry saved choices"});
      mocks.userCompanionMaybeSingle.mockResolvedValue({data:{id:"companion-1",spirit_animal:"Phoenix",favorite_color:"#60A5FA",core_element:"nature"},error:null});
      fireEvent.click(retry);
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      expect(screen.getByTestId("egg-stage-species")).toHaveTextContent("Phoenix");
      await act(async () => finishOld({data:{id:"companion-1",spirit_animal:"Dragon",favorite_color:"#FF0000",core_element:"fire"},error:null}));
      expect(screen.getByTestId("egg-stage-species")).toHaveTextContent("Phoenix");
      expect(screen.getByTestId("egg-stage-element")).toHaveTextContent("nature");
      expect(mocks.profilesUpdateEq).not.toHaveBeenCalled();
    } finally { vi.useRealTimers(); }
  });
  it("returns from the mirror with saved choices and updates the same egg without creating another", async () => {
    mocks.userCompanionMaybeSingle.mockResolvedValue({data:{id:"companion-1",spirit_animal:"Phoenix",favorite_color:"#60A5FA",core_element:"ice",companion_name:null},error:null});
    renderOnboarding({resumeState:{stage:"journey-begins",userName:"Nova"}});
    fireEvent.click(await screen.findByRole("button",{name:"Change companion"}));
    expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
    expect(screen.getByTestId("egg-stage-species")).toHaveTextContent("Phoenix");
    expect(screen.getByTestId("egg-stage-element")).toHaveTextContent("ice");
    fireEvent.click(screen.getByRole("button",{name:"complete-companion"}));
    await screen.findByRole("button",{name:"Change companion"});
    expect(mocks.createCompanionMutateAsync).not.toHaveBeenCalled();
    expect(mocks.prepareCompanionOnboardingJourney).toHaveBeenCalledWith("update_onboarding_companion_selection",expect.objectContaining({p_companion_id:"companion-1",p_spirit_animal:"Dragon"}));
  });
  it("keeps the mirror available when returning to companion choices cannot be saved", async () => {
    mocks.userCompanionMaybeSingle.mockResolvedValue({data:{id:"companion-1",spirit_animal:"Phoenix",favorite_color:"#60A5FA",core_element:"ice"},error:null});
    renderOnboarding({resumeState:{stage:"journey-begins",userName:"Nova"}});
    const back=await screen.findByRole("button",{name:"Change companion"});
    mocks.profilesUpdateEq.mockResolvedValueOnce({error:{message:"Offline"}});
    fireEvent.click(back);
    await waitFor(()=>expect(mocks.toastError).toHaveBeenCalledWith("We couldn't load your companion choices. Please try again.", expect.any(Object)));
    expect(screen.getByRole("button",{name:"Change companion"})).toBeInTheDocument();expect(screen.queryByTestId("companion-stage")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Change companion"}));expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
  });

  beforeEach(() => {
    mocks.mentorsEq.mockReset();
    mocks.profilesMaybeSingle.mockReset();
    mocks.profilesUpdateEq.mockReset();
    mocks.profilesUpdate.mockReset().mockReturnValue({ eq: mocks.profilesUpdateEq });
    mocks.submittedQuestionnaire = null;
    mocks.questionnaireUpsert.mockReset();
    mocks.createCompanionMutateAsync.mockReset();
    mocks.eggStageCompanionName = null;
    mocks.userCompanionMaybeSingle.mockReset();
    mocks.userCompanionUpdate.mockReset();
    mocks.userCompanionUpdateEq.mockReset();
    mocks.companionMemoryMaybeSingle.mockReset();
    mocks.companionMemoryInsert.mockReset();
    mocks.prepareCompanionOnboardingJourney.mockReset();
    mocks.toastError.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.loggerError.mockReset();
    mocks.loggerWarn.mockReset();
    mocks.loggerInfo.mockReset();
    mocks.signOut.mockReset();

    mocks.profilesMaybeSingle.mockResolvedValue({ data: { onboarding_data: {} }, error: null });
    mocks.profilesUpdateEq.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue(undefined);
    mocks.mentorsEq.mockResolvedValue({ data: [ACTIVE_MENTOR], error: null });
    mocks.questionnaireUpsert.mockResolvedValue({ error: null });
    mocks.createCompanionMutateAsync.mockResolvedValue({ id: "companion-1" });
    mocks.userCompanionMaybeSingle.mockResolvedValue({ data: null, error: null });
    mocks.userCompanionUpdate.mockReturnValue({
      eq: mocks.userCompanionUpdateEq,
    });
    mocks.userCompanionUpdateEq.mockResolvedValue({ error: null });
    mocks.companionMemoryMaybeSingle.mockResolvedValue({ data: null, error: null });
    mocks.companionMemoryInsert.mockResolvedValue({ error: null });
    mocks.prepareCompanionOnboardingJourney.mockResolvedValue({ error: null });
    storageMocks.reset();
  });

  it("keeps faction selection retryable when loading saved progress fails", async () => {
    mocks.profilesMaybeSingle.mockResolvedValueOnce({ data: null, error: { message: "Offline" } });
    renderOnboarding({ resumeState: { stage: "faction", userName: "Nova" } });
    await act(async () => {});

    fireEvent.click(screen.getByRole("button", { name: "faction-next" }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith(
      "We couldn't save that choice right now. Please try again.",
      expect.objectContaining({ duration: expect.any(Number) }),
    ));
    expect(screen.queryByTestId("questionnaire-stage")).not.toBeInTheDocument();
    expect(mocks.profilesUpdateEq).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "faction-next" }));
    expect(await screen.findByTestId("questionnaire-stage")).toBeInTheDocument();
  });

  it("recovers a stalled onboarding checkpoint read without allowing its late result to overwrite the retry", async () => {
    vi.useFakeTimers();
    let finishRead!: (value: unknown) => void;
    mocks.profilesMaybeSingle.mockImplementationOnce(() => new Promise(resolve => { finishRead = resolve; }));
    const view = renderOnboarding({ resumeState: { stage: "faction", userName: "Nova" } });
    try {
      await act(async () => {});
      fireEvent.click(screen.getByRole("button", { name: "faction-next" }));
      await act(async () => { await vi.advanceTimersByTimeAsync(10_001); });
      expect(mocks.toastError).toHaveBeenCalledWith(
        "We couldn't save that choice right now. Please try again.", expect.objectContaining({ duration: expect.any(Number) }),
      );
      expect(mocks.profilesUpdateEq).not.toHaveBeenCalled();
      expect(screen.queryByTestId("questionnaire-stage")).not.toBeInTheDocument();
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "faction-next" })); });
      expect(screen.getByTestId("questionnaire-stage")).toBeInTheDocument();
      expect(mocks.profilesUpdateEq).toHaveBeenCalledOnce();
      await act(async () => { finishRead({ data: { onboarding_data: { stale: true } }, error: null }); });
      expect(mocks.profilesUpdateEq).toHaveBeenCalledOnce();
    } finally { view.unmount(); vi.useRealTimers(); }
  });

  it("saves a faction once when Continue is tapped again during a slow read", async () => {
    let resolveRead!: (value: { data: { onboarding_data: Record<string, unknown> }; error: null }) => void;
    mocks.profilesMaybeSingle.mockImplementationOnce(() => new Promise(resolve => { resolveRead = resolve; }));
    renderOnboarding({ resumeState: { stage: "faction", userName: "Nova" } });
    await act(async () => {});
    const next = screen.getByRole("button", { name: "faction-next" });
    fireEvent.click(next);
    fireEvent.click(screen.getByRole("button", { name: "faction-next" }));
    const readsWhilePending = mocks.profilesMaybeSingle.mock.calls.length;
    expect(screen.queryByTestId("questionnaire-stage")).not.toBeInTheDocument();

    await act(async () => resolveRead({ data: { onboarding_data: { userName: "Nova" } }, error: null }));
    expect(await screen.findByTestId("questionnaire-stage")).toBeInTheDocument();
    expect(readsWhilePending).toBe(1);
    expect(mocks.profilesUpdateEq).toHaveBeenCalledTimes(1);
  });

  it.each(["returned", "rejected"])("recovers from a %s faction write error", async (failure) => {
    if (failure === "returned") mocks.profilesUpdateEq.mockResolvedValueOnce({ error: { message: "Offline" } });
    else mocks.profilesUpdateEq.mockRejectedValueOnce(new Error("Offline"));
    renderOnboarding({ resumeState: { stage: "faction", userName: "Nova" } });
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "faction-next" }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith(
      "We couldn't save that choice right now. Please try again.",
      expect.objectContaining({ duration: expect.any(Number) }),
    ));
    expect(screen.queryByTestId("questionnaire-stage")).not.toBeInTheDocument();
    expect(screen.queryByText("Saving...")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "faction-next" }));
    expect(await screen.findByTestId("questionnaire-stage")).toBeInTheDocument();
  });

  it("moves to calculating immediately, then returns to questionnaire on timeout failure", async () => {
    mocks.mentorsEq.mockImplementation(() => new Promise(() => {
      // Keep pending to trigger timeout fallback.
    }));

    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      expect(screen.getByTestId("calculating-stage")).toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(QUESTIONNAIRE_PIPELINE_TIMEOUT_MS);
        await Promise.resolve();
      });

      expect(screen.getByRole("button", { name: "questionnaire-submit" })).toBeInTheDocument();
      expect(mocks.toastError).toHaveBeenCalledWith(
        "We hit a temporary snag matching your guide. Please try again.",
        expect.objectContaining({ duration: expect.any(Number) }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns to questionnaire when questionnaire persistence fails", async () => {
    mocks.questionnaireUpsert.mockResolvedValue({
      error: { message: "write failed" },
    });

    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));
      expect(screen.getByTestId("calculating-stage")).toBeInTheDocument();

      await act(async () => {
        await Promise.resolve();
      });

      expect(screen.getByRole("button", { name: "questionnaire-submit" })).toBeInTheDocument();
      expect(mocks.questionnaireUpsert).toHaveBeenCalledTimes(6);
      expect(mocks.toastError).toHaveBeenCalledWith(
        "We hit a temporary snag matching your guide. Please try again.",
        expect.objectContaining({ duration: expect.any(Number) }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses the onboarding egg chamber and submits the selected element payload unchanged", async () => {
    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await screen.findByRole("heading", { name: "Let's begin, Nova" });

      expect(mocks.createCompanionMutateAsync).toHaveBeenCalledWith({
        creationMode: "ai",
        favoriteColor: "#60A5FA",
        spiritAnimal: "Dragon",
        coreElement: "ice",
        storyTone: "dark_intense",
        companionName: null,
        deferInitialImageGeneration: true,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("waits only for the companion record and never shows the hatch loader", async () => {
    mocks.createCompanionMutateAsync.mockImplementation(() => new Promise(() => {
      // Keep pending to verify the journey screen no longer waits on setup.
    }));

    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await screen.findByRole("heading", { name: "Let's begin, Nova" });
      await act(async () => {
        await Promise.resolve();
      });
      mocks.profilesUpdateEq.mockClear();

      fireEvent.click(screen.getByRole("button", { name: /Continue to tutorial|Retry setup/ }));

      expect(screen.queryByTestId("companion-creation-loader")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Continue to tutorial" })).toBeDisabled();
      expect(mocks.toastError).not.toHaveBeenCalledWith(
        "Your companion is still taking shape. Please try again in a moment.",
        expect.anything(),
      );
      expect(mocks.createCompanionMutateAsync).toHaveBeenCalledTimes(1);
      expect(mocks.profilesUpdateEq).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("seeds first-run guided tutorial progress when journey begins is completed", async () => {
    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await screen.findByRole("heading", { name: "Let's begin, Nova" });
      expect(screen.queryByTestId("companion-creation-loader")).not.toBeInTheDocument();

      await chooseClassBeforePhoto();
      fireEvent.click(await screen.findByRole("button", { name: "Skip for now" }));
      expect(await screen.findByRole("heading", { name: "What do you enjoy?" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
      let rawProgress: string | null = null;
      await waitFor(() => {
        rawProgress = storageMocks.safeLocalStorage.getItem(
          "guided_tutorial_progress_user-1",
        );
        expect(rawProgress).toBeTruthy();
      });
      expect(rawProgress).toBeTruthy();

      const guidedTutorial = JSON.parse(rawProgress ?? "{}");
      expect(guidedTutorial).toMatchObject({
        version: GUIDED_TUTORIAL_VERSION,
        flowVersion: GUIDED_TUTORIAL_FLOW_VERSION,
        eligible: true,
        completed: false,
        dismissed: false,
        completedSteps: [],
        xpAwardedSteps: [],
        milestonesCompleted: [],
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes through one story tone directly to companion creation", async () => {
    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      fireEvent.click(screen.getByRole("button", { name: "mentor-confirm" }));
      expect(await screen.findByTestId("story-tone-stage")).toBeInTheDocument();
      expect(screen.getByTestId("story-tone-initial")).toHaveTextContent("epic_adventure");

      fireEvent.click(screen.getByRole("button", { name: "story-tone-next" }));
      expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
      expect(screen.getByTestId("egg-stage-tone")).toHaveTextContent("dark_intense");
      expect(screen.queryByTestId("egg-prelude-stage")).not.toBeInTheDocument();

      expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
      expect(screen.getByTestId("egg-stage-tone")).toHaveTextContent("dark_intense");
      expect(screen.getByTestId("egg-stage-species")).toHaveTextContent("Dragon");
      expect(screen.getByTestId("egg-stage-element")).toHaveTextContent("ice");

      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));
      await screen.findByRole("heading", { name: "Let's begin, Nova" });

      expect(mocks.createCompanionMutateAsync).toHaveBeenCalledWith({
        creationMode: "ai",
        favoriteColor: "#60A5FA",
        spiritAnimal: "Dragon",
        coreElement: "ice",
        storyTone: "dark_intense",
        companionName: null,
        deferInitialImageGeneration: true,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the egg-era reveal free of cached companion names before hatching", async () => {
    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await screen.findByRole("heading", { name: "Let's begin, Nova" });
      expect(
        mocks.userCompanionUpdate.mock.calls.every(([payload]) => !("cached_creature_name" in (payload as Record<string, unknown>))),
      ).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses a custom companion name immediately during journey-begins and companion creation", async () => {
    mocks.eggStageCompanionName = "Lyra";

    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await screen.findByRole("heading", { name: "Let's begin, Nova" });
      expect(mocks.createCompanionMutateAsync).toHaveBeenCalledWith({
        creationMode: "ai",
        favoriteColor: "#60A5FA",
        spiritAnimal: "Dragon",
        coreElement: "ice",
        storyTone: "dark_intense",
        companionName: "Lyra",
        deferInitialImageGeneration: true,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("persists a custom companion name after timeout recovery", async () => {
    mocks.eggStageCompanionName = "Lyra";
    mocks.createCompanionMutateAsync.mockRejectedValueOnce(new Error("GENERATION_TIMEOUT"));
    mocks.userCompanionMaybeSingle.mockResolvedValue({
      data: { id: "companion-recovered", spirit_animal: "Dragon" },
      error: null,
    });

    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await screen.findByRole("heading", { name: "Let's begin, Nova" });
      expect(mocks.userCompanionUpdate).toHaveBeenCalledWith({ companion_name: "Lyra" });
      expect(mocks.userCompanionUpdateEq).toHaveBeenCalledWith("id", "companion-recovered");
    } finally {
      vi.useRealTimers();
    }
  });

  it("preserves the chosen tone and species when returning from companion selection", async () => {
    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      fireEvent.click(screen.getByRole("button", { name: "mentor-confirm" }));
      fireEvent.click(await screen.findByRole("button", { name: "story-tone-next" }));

      expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
      expect(screen.getByTestId("egg-stage-tone")).toHaveTextContent("dark_intense");
      expect(screen.queryByTestId("egg-prelude-stage")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "companion-back" }));

      expect(await screen.findByTestId("story-tone-stage")).toBeInTheDocument();
      expect(screen.getByTestId("story-tone-initial")).toHaveTextContent("dark_intense");

      fireEvent.click(screen.getByRole("button", { name: "story-tone-next" }));

      expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
      expect(screen.getByTestId("egg-stage-tone")).toHaveTextContent("dark_intense");
      expect(screen.queryByTestId("egg-prelude-stage")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers an optional story character before handing off to the tutorial", async () => {
    const onJourneyCinematicStart = vi.fn();
    const onJourneyCinematicComplete = vi.fn();
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <StoryOnboarding
            onJourneyCinematicStart={onJourneyCinematicStart}
            onJourneyCinematicComplete={onJourneyCinematicComplete}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await screen.findByRole("heading", { name: "Let's begin, Nova" });
      expect(onJourneyCinematicComplete).not.toHaveBeenCalled();
      await chooseClassBeforePhoto();
      fireEvent.click(await screen.findByRole("button", { name: "Skip for now" }));
      expect(await screen.findByRole("heading", { name: "What do you enjoy?" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
      await waitFor(() => {
        expect(onJourneyCinematicStart).toHaveBeenCalledTimes(1);
      });

      await waitFor(() => {
        expect(onJourneyCinematicComplete).toHaveBeenCalledTimes(1);
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("surfaces the create-step failure toast when companion creation fails", async () => {
    mocks.createCompanionMutateAsync.mockRejectedValueOnce(
      new Error("Companion setup is still syncing. Please try again in a moment."),
    );

    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await waitFor(() => {
        expect(mocks.toastError).toHaveBeenCalledWith(
          "Companion setup is still syncing. Please try again in a moment.",
          expect.objectContaining({ duration: expect.any(Number) }),
        );
      });
      expect(screen.getByRole("heading", { name: "Let's begin, Nova" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("retries failed companion setup from the journey button using the cached selection", async () => {
    mocks.createCompanionMutateAsync
      .mockRejectedValueOnce(new Error("Companion setup is still syncing. Please try again in a moment."))
      .mockResolvedValueOnce({ id: "companion-1" });

    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));

      await screen.findByRole("heading", { name: "Let's begin, Nova" });
      await waitFor(() => {
        expect(mocks.toastError).toHaveBeenCalledWith(
          "Companion setup is still syncing. Please try again in a moment.",
          expect.objectContaining({ duration: expect.any(Number) }),
        );
      });

      mocks.profilesUpdateEq.mockClear();
      fireEvent.click(screen.getByRole("button", { name: /Continue to tutorial|Retry setup/ }));

      await waitFor(() => {
        expect(mocks.createCompanionMutateAsync).toHaveBeenCalledTimes(2);
      });
      await chooseClassBeforePhoto();
      fireEvent.click(await screen.findByRole("button", { name: "Skip for now" }));
      expect(await screen.findByRole("heading", { name: "What do you enjoy?" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
      await waitFor(() => {
        expect(mocks.profilesUpdateEq).toHaveBeenCalled();
      });
      await waitFor(() => {
        expect(mocks.toastSuccess).toHaveBeenCalledWith(
          "Welcome to Cosmiq! Your journey begins.",
          expect.objectContaining({ duration: expect.any(Number) }),
        );
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops after a failed manual retry instead of repeatedly saving and showing errors", async () => {
    mocks.createCompanionMutateAsync.mockRejectedValue(new Error('column reference "id" is ambiguous'));
    renderOnboarding();
    await advanceToQuestionnaire();
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
    });
    vi.useRealTimers();
    await advanceFromMentorToEggSelection();
    fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));
    const retry = await screen.findByRole("button", { name: "Retry setup" });
    expect(mocks.createCompanionMutateAsync).toHaveBeenCalledTimes(1);
    fireEvent.click(retry);
    await waitFor(() => expect(mocks.createCompanionMutateAsync).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("button", { name: "Retry setup" })).toBeEnabled());
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 100)); });
    expect(mocks.createCompanionMutateAsync).toHaveBeenCalledTimes(2);
    expect(mocks.toastSuccess).not.toHaveBeenCalledWith(
      "Welcome to Cosmiq! Your journey begins.", expect.anything(),
    );
  });

  it("shows a finalization-specific toast when companion creation succeeds but onboarding completion fails", async () => {
    mocks.prepareCompanionOnboardingJourney.mockResolvedValueOnce({ error: { message: "finalization failed" } });

    renderOnboarding();
    await advanceToQuestionnaire();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));

      await act(async () => {
        await vi.advanceTimersByTimeAsync(CALCULATING_STAGE_DURATION_MS);
        await Promise.resolve();
      });

      vi.useRealTimers();

      await advanceFromMentorToEggSelection();
      fireEvent.click(screen.getByRole("button", { name: "complete-companion" }));
      await screen.findByRole("heading", { name: "Let's begin, Nova" });

      await waitFor(() => {
        expect(mocks.toastError).toHaveBeenCalledWith(
          "Your egg was created, but we couldn't finish setup. Please try again.",
          expect.objectContaining({ duration: expect.any(Number) }),
        );
      });
      expect(screen.getByRole("heading", { name: "Let's begin, Nova" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("resumes journey-begins recovery and backfills tutorial progress on completion", async () => {
    mocks.userCompanionMaybeSingle.mockResolvedValue({ data: { id: "companion-1" }, error: null });
    mocks.profilesMaybeSingle.mockResolvedValue({
      data: {
        onboarding_data: {
          story_tone: "dark_intense",
        },
      },
      error: null,
    });

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <StoryOnboarding
            resumeState={{
              stage: "journey-begins",
              userName: "Nova",
              companionLabel: "Ice Egg",
            }}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Let's begin, Nova" })).toBeInTheDocument();
    });
    expect(mocks.createCompanionMutateAsync).not.toHaveBeenCalled();

    await chooseClassBeforePhoto();
      fireEvent.click(await screen.findByRole("button", { name: "Skip for now" }));
      expect(await screen.findByRole("heading", { name: "What do you enjoy?" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));

    let rawProgress: string | null = null;
    await waitFor(() => {
      rawProgress = storageMocks.safeLocalStorage.getItem(
        "guided_tutorial_progress_user-1",
      );
      expect(rawProgress).toBeTruthy();
    });
    expect(rawProgress).toBeTruthy();
    expect(mocks.profilesUpdateEq).toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Welcome to Cosmiq! Your journey begins.",
      expect.objectContaining({ duration: expect.any(Number) }),
    );
  });

  it("still requires character choice and interests but no longer gates on removed screens",async()=>{
    mocks.userCompanionMaybeSingle.mockResolvedValue({data:{id:"companion-1"},error:null});
    renderOnboarding({resumeState:{stage:"journey-begins",userName:"Nova",onboardingData:{storyCharacterDone:true}}});
    await screen.findByRole("heading",{name:"What do you enjoy?"});
    expect(storageMocks.safeLocalStorage.getItem("guided_tutorial_progress_user-1")).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Skip for now"}));
    await waitFor(()=>expect(storageMocks.safeLocalStorage.getItem("guided_tutorial_progress_user-1")).not.toBeNull());
    expect(screen.queryByText("Episodes & your story")).not.toBeInTheDocument();
  });

  it("returns an interrupted journey with no companion to selection, never falsely completes onboarding", async () => {
    renderOnboarding({ resumeState: { stage: "journey-begins", userName: "Nova", companionLabel: "Ice Egg" } });
    expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
    expect(mocks.profilesUpdateEq).not.toHaveBeenCalled();
    expect(storageMocks.safeLocalStorage.getItem("guided_tutorial_progress_user-1")).toBeNull();
  });

  it("does not render Continue Later during onboarding", async () => {
    const { unmount } = renderOnboarding();

    expect(screen.queryByRole("button", { name: "Continue Later" })).not.toBeInTheDocument();
    unmount();

    renderOnboarding({
      resumeState: {
        stage: "story-tone",
        userName: "Nova",
        onboardingData: {
          story_tone: "dark_intense",
          questionnaireAnswers: QUESTIONNAIRE_ANSWERS,
        },
      },
    });

    await screen.findByTestId("story-tone-stage");
    expect(screen.queryByRole("button", { name: "Continue Later" })).not.toBeInTheDocument();
  });

  it("does not advance from story tone until the next step is persisted", async () => {
    let resolveSave: ((value: { error: null }) => void) | null = null;
    mocks.profilesUpdateEq.mockImplementationOnce(
      () => new Promise((resolve) => {
        resolveSave = resolve as (value: { error: null }) => void;
      }),
    );

    renderOnboarding({
      resumeState: {
        stage: "story-tone",
        userName: "Nova",
        onboardingData: {
          story_tone: "epic_adventure",
          questionnaireAnswers: QUESTIONNAIRE_ANSWERS,
        },
      },
    });

    await screen.findByTestId("story-tone-stage");
    fireEvent.click(screen.getByRole("button", { name: "story-tone-next" }));

    await waitFor(() => {
      expect(mocks.profilesUpdateEq).toHaveBeenCalled();
    });
    expect(screen.getByRole("status")).toHaveTextContent("Saving...");
    expect(screen.getByTestId("story-tone-stage")).toBeInTheDocument();
    expect(screen.queryByTestId("egg-prelude-stage")).not.toBeInTheDocument();

    await act(async () => {
      resolveSave?.({ error: null });
      await Promise.resolve();
    });

    expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
    expect(screen.queryByText("Saving...")).not.toBeInTheDocument();
  });

  it.each([
    ["story-tone", "story-tone-stage"],
    ["egg-prelude", "companion-stage"],
    ["companion", "companion-stage"],
    ["mentor-grid", "mentor-grid-stage"],
  ] as const)("resumes the %s onboarding stage", async (stage, testId) => {
    renderOnboarding({
      resumeState: {
        stage,
        userName: "Nova",
        faction: "starfall",
        onboardingData: {
          story_tone: "dark_intense",
          questionnaireAnswers: QUESTIONNAIRE_ANSWERS,
        },
      },
    });

    expect(await screen.findByTestId(testId)).toBeTruthy();
  });

  it("returns to the prologue when a mid-flow resume is missing the saved user name", async () => {
    renderOnboarding({
      resumeState: {
        stage: "questionnaire",
        faction: "starfall",
        onboardingData: {
          questionnaireAnswers: QUESTIONNAIRE_ANSWERS.slice(0, 2),
        },
      },
    });

    await screen.findByRole("button", { name: "prologue-next" });
    expect(screen.queryByTestId("questionnaire-stage")).not.toBeInTheDocument();
  });

  it("persists every focus selection in the recoverable questionnaire checkpoint", async () => {
    const focus = { questionId: "focus_area", optionId: "clarity_mindset", optionIds: ["clarity_mindset", "discipline_performance"], answer: "Clarity & mindset; Discipline & performance", tags: ["calm", "discipline", "momentum"] };
    mocks.submittedQuestionnaire = QUESTIONNAIRE_ANSWERS.map(answer => answer.questionId === "focus_area" ? focus : answer);
    renderOnboarding();
    await advanceToQuestionnaire();
    fireEvent.click(screen.getByRole("button", { name: "questionnaire-submit" }));
    await waitFor(() => expect(mocks.profilesUpdate).toHaveBeenCalledWith(expect.objectContaining({
      onboarding_step: "mentor-result",
      onboarding_data: expect.objectContaining({ questionnaireAnswers: expect.arrayContaining([focus]) }),
    })));
  });

  it("restores every saved focus selection after onboarding reload", async () => {
    const focus = { questionId: "focus_area", optionId: "clarity_mindset", optionIds: ["clarity_mindset", "discipline_performance"], answer: "Clarity & mindset; Discipline & performance", tags: ["calm", "discipline", "momentum"] };
    renderOnboarding({ resumeState: { stage: "questionnaire", userName: "Nova", faction: "starfall", onboardingData: { questionnaireAnswers: [focus] } } });
    expect(JSON.parse((await screen.findByTestId("questionnaire-initial-focus")).textContent!)).toEqual(focus);
  });

  it("resumes questionnaire with saved answers available to the questionnaire", async () => {
    renderOnboarding({
      resumeState: {
        stage: "questionnaire",
        userName: "Nova",
        faction: "starfall",
        onboardingData: {
          questionnaireAnswers: QUESTIONNAIRE_ANSWERS.slice(0, 2),
        },
      },
    });

    expect(await screen.findByTestId("questionnaire-stage")).toBeTruthy();
    expect(screen.getByTestId("questionnaire-initial-count")).toHaveTextContent("2");
  });

  it("resumes mentor result with the saved mentor and explanation", async () => {
    renderOnboarding({
      resumeState: {
        stage: "mentor-result",
        userName: "Nova",
        faction: "starfall",
        onboardingData: {
          mentorId: ACTIVE_MENTOR.id,
          questionnaireAnswers: QUESTIONNAIRE_ANSWERS,
          explanation: {
            title: "Your Guide is: The Sage",
            subtitle: "Quiet Clarity",
            paragraph: "A fit for focused builders.",
            bullets: ["Clear guidance"],
          },
        },
      },
    });

    expect(await screen.findByTestId("mentor-result-stage")).toBeInTheDocument();
  });

  it("falls back to the mentor grid when the saved mentor is no longer active", async () => {
    mocks.mentorsEq.mockResolvedValueOnce({
      data: [{ ...ACTIVE_MENTOR, id: "mentor-2", name: "The Navigator" }],
      error: null,
    });

    renderOnboarding({
      resumeState: {
        stage: "mentor-result",
        userName: "Nova",
        faction: "starfall",
        onboardingData: {
          mentorId: ACTIVE_MENTOR.id,
          questionnaireAnswers: QUESTIONNAIRE_ANSWERS,
          explanation: {
            title: "Your Guide is: The Sage",
            subtitle: "Quiet Clarity",
            paragraph: "A fit for focused builders.",
            bullets: ["Clear guidance"],
          },
        },
      },
    });

    expect(await screen.findByTestId("mentor-grid-stage")).toBeInTheDocument();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "We couldn't reload your saved guide. Please choose one from the guide list.",
      expect.objectContaining({ duration: expect.any(Number) }),
    );
  });

  it("returns to the questionnaire when mentor-result resume cannot reload the guide catalog", async () => {
    mocks.mentorsEq.mockResolvedValueOnce({ data: [], error: null });

    renderOnboarding({
      resumeState: {
        stage: "mentor-result",
        userName: "Nova",
        faction: "starfall",
        onboardingData: {
          mentorId: ACTIVE_MENTOR.id,
          questionnaireAnswers: QUESTIONNAIRE_ANSWERS,
          explanation: {
            title: "Your Guide is: The Sage",
            subtitle: "Quiet Clarity",
            paragraph: "A fit for focused builders.",
            bullets: ["Clear guidance"],
          },
        },
      },
    });

    expect(await screen.findByTestId("questionnaire-stage")).toBeInTheDocument();
    expect(screen.getByTestId("questionnaire-initial-count")).toHaveTextContent(
      String(QUESTIONNAIRE_ANSWERS.length),
    );
    expect(mocks.toastError).toHaveBeenCalledWith(
      "We couldn't reload the guide catalog. Please retry your guide match.",
      expect.objectContaining({ duration: expect.any(Number) }),
    );
  });

  it("offers a retry when mentor-result resume catalog loading stalls", async () => {
    mocks.mentorsEq.mockImplementationOnce(() => new Promise(() => {
      // Keep pending to exercise the restore timeout escape.
    }));

    vi.useFakeTimers();
    try {
      renderOnboarding({
        resumeState: {
          stage: "mentor-result",
          userName: "Nova",
          faction: "starfall",
          onboardingData: {
            mentorId: ACTIVE_MENTOR.id,
            questionnaireAnswers: QUESTIONNAIRE_ANSWERS,
            explanation: {
              title: "Your Guide is: The Sage",
              subtitle: "Quiet Clarity",
              paragraph: "A fit for focused builders.",
              bullets: ["Clear guidance"],
            },
          },
        },
      });

      expect(screen.getByText("Restoring your guide...")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Retry Guide Match" })).not.toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(MENTOR_CATALOG_RECOVERY_TIMEOUT_MS);
      });

      fireEvent.click(screen.getByRole("button", { name: "Retry Guide Match" }));

      expect(screen.getByTestId("questionnaire-stage")).toBeInTheDocument();
      expect(screen.getByTestId("questionnaire-initial-count")).toHaveTextContent(
        String(QUESTIONNAIRE_ANSWERS.length),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts reset mode at the story-tone stage", async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <StoryOnboarding mode="reset" />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId("story-tone-stage")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "prologue-next" })).not.toBeInTheDocument();
  });
  it("keeps the verified companion ready when a checkpoint refreshes the profile", async () => {
    mocks.userCompanionMaybeSingle.mockResolvedValue({ data: { id: "companion-1" }, error: null });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = (onboardingData: Record<string, boolean>) => <QueryClientProvider client={queryClient}><MemoryRouter>
      <StoryOnboarding resumeState={{ stage: "journey-begins", userName: "Nova", companionLabel: "Aurora", onboardingData }} />
    </MemoryRouter></QueryClientProvider>;
    const rendered = render(view({}));
    await chooseClassBeforePhoto();
    await screen.findByRole("heading", { name: "You belong in the story" });
    fireEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    await screen.findByRole("heading", { name: "What do you enjoy?" });
    rendered.rerender(view({ storyCharacterDone: true }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "What do you enjoy?" })).toBeInTheDocument());
    expect(screen.queryByText(/Saving Aurora/)).not.toBeInTheDocument();
    expect(mocks.createCompanionMutateAsync).not.toHaveBeenCalled();
  });
  it("resumes at interests when the character and recurring quest checkpoints are saved",async()=>{
    mocks.userCompanionMaybeSingle.mockResolvedValue({data:{id:"companion-1"},error:null});
    renderOnboarding({resumeState:{stage:"journey-begins",userName:"Nova",onboardingData:{storyCharacterDone:true,scheduleSetupDone:true}}});
    expect(await screen.findByRole("heading",{name:"What do you enjoy?"})).toBeInTheDocument();
    expect(screen.queryByRole("heading",{name:"Start with what’s already planned"})).not.toBeInTheDocument();
    expect(mocks.createCompanionMutateAsync).not.toHaveBeenCalled();
  });
  it("does not advance the final interests checkpoint when its sync fails",async()=>{
    mocks.userCompanionMaybeSingle.mockResolvedValue({data:{id:"companion-1"},error:null});
    renderOnboarding({resumeState:{stage:"journey-begins",userName:"Nova",onboardingData:{storyCharacterDone:true}}});
    await screen.findByRole("heading",{name:"What do you enjoy?"});
    mocks.profilesUpdateEq.mockResolvedValueOnce({error:{message:"offline"}});
    fireEvent.click(screen.getByRole("button",{name:"Skip for now"}));
    await screen.findByRole("alert");
    expect(screen.getByRole("heading",{name:"What do you enjoy?"})).toBeInTheDocument();
    expect(storageMocks.safeLocalStorage.getItem("guided_tutorial_progress_user-1")).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Skip for now"}));
    await waitFor(()=>expect(storageMocks.safeLocalStorage.getItem("guided_tutorial_progress_user-1")).not.toBeNull());
  });
  it("restores romance and Romantic Fantasy from an interrupted onboarding",async()=>{
    renderOnboarding({resumeState:{stage:"story-tone",userName:"Nova",onboardingData:{story_tone:"romantic_fantasy",relationship_preference:"romance"}}});
    expect(await screen.findByTestId("story-tone-initial")).toHaveTextContent("romantic_fantasy");
    expect(screen.getByTestId("relationship-initial")).toHaveTextContent("romance");
  });
  it("persists an explicit romance choice together with its story genre before advancing",async()=>{
    renderOnboarding({resumeState:{stage:"story-tone",userName:"Nova",onboardingData:{story_tone:"epic_adventure"}}});
    await act(async()=>{});
    fireEvent.click(screen.getByRole("button",{name:"romance-next"}));
    await waitFor(()=>expect(mocks.profilesUpdate).toHaveBeenCalledWith(expect.objectContaining({onboarding_data:expect.objectContaining({story_tone:"romantic_fantasy",relationship_preference:"romance"})})));
    expect(await screen.findByTestId("companion-stage")).toBeInTheDocument();
  });

});
