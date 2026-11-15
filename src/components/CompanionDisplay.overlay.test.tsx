vi.mock("@/hooks/useCompanionCinemaStatus",()=>({useCompanionCinemaStatus:()=>({data:mocks.cinemaStatus,refetch:mocks.cinemaRefetch})}));
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FROSTWING_PILOT_PORTRAIT, IGNIRATH_PILOT_PORTRAIT } from "@/shared/companionForegroundVideo";
import type { CompanionForegroundClip } from "@/shared/companionForegroundVideo";
const packageMocks = vi.hoisted(() => ({ clip: null as CompanionForegroundClip | null, resolving: false }));
vi.mock("@/hooks/useCompanionAnimationPackage", () => ({
  useCompanionAnimationPackage: () => packageMocks.clip,
  useCompanionAnimationPackageState: () => ({ clip: packageMocks.clip, isResolving: packageMocks.resolving }),
}));

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  cinemaStatus: null as string|null,
  cinemaRefetch: vi.fn(),
  availabilityStatus: "available",
  availabilityRefetch: vi.fn(),
  availabilityOptions: vi.fn(),
  companion: {
    id: "companion-1",
    user_id: "user-1",
    current_xp: 510,
    current_stage: 8,
    current_image_url: "/companion-presets/phoenix/t2_guardian/normal/phoenix__t2_guardian__normal__fire.png",
    current_image_focal_x: null as number | null,
    current_image_focal_y: null as number | null,
    initial_image_url: null as string | null,
    preset_id: "phoenix",
    spirit_animal: "phoenix",
    core_element: "fire",
    favorite_color: "#FF6B35",
    vitality: 420,
    eye_color: "#FFFFFF",
    fur_color: "#AA5522",
    image_regenerations_used: 1,
    story_tone: "epic_adventure",
    cached_creature_name: "Nova",
    launcher_image_url: null as string | null,
    launcher_image_source_url: null as string | null,
    launcher_image_focal_x: null as number | null,
    launcher_image_focal_y: null as number | null,
  },
  activeEvent: {
    id: "wake-1",
    type: "wake" as const,
    intensity: "heroic" as const,
    durationMs: 2200,
    createdAt: Date.now(),
    element: "fire",
    stage: 8,
    reason: "Wake up",
  },
  resetProgress: vi.fn(),
  regenerate: vi.fn(),
  toastInfo: vi.fn(),
  currentEvolutionReplay: null as null | {
    stage: number;
    videoUrl: string;
    imageUrl: string | null;
  },
  refetchCurrentEvolutionReplay: vi.fn(),
  triggerManualEvolution: vi.fn(),
  hatchCompanion: {
    mutateAsync: vi.fn(),
  },
  canEvolve: false,
  requiresHatchSelection: false,
  isRegenerating: true,
  isDormant: true,
  guidedStep: null as string | null,
  isPreHatchCompanionStep: false,
  isEvolvingLoading: false,
  pendingEvolutionReveal: null as null | {
    status: "preparing" | "ready";
    companionId: string;
    evolutionId?: string | null;
    previousStage: number;
    newStage: number;
    previousImageUrl: string;
    newImageUrl: string;
    animationVideoUrl?: string | null;
    presetId?: string | null;
    element?: string | null;
  },
  expressionState: {
    mood: "calm" as "calm" | "happy" | "excited",
    variant: 2,
    reason: "stable",
    isEventDriven: false,
  },
  companionInteract: vi.fn(),
  activeBehaviorClassName: "",
  useRealInteractions: false,
  answerCompanionPrompt: vi.fn(),
  dismissCompanionBubble: vi.fn(),
  prefersReducedMotion: false,
  isBackgrounded: false,
  isLowPowerMode: false,
}));

vi.mock("@/components/companion/DailyAdventurePanel", () => ({
  DailyAdventurePanel: () => <div data-testid="daily-adventure-panel" />,
}));
vi.mock("@/components/companion/DailyCelebrationCard", () => ({
  DailyCelebrationCard: () => <button>Celebrate today</button>,
}));
vi.mock("@/components/companion/CompanionWellbeing", () => ({
  CompanionWellbeing: () => <div data-testid="companion-wellbeing" />,
}));

vi.mock("@/hooks/useCompanion", () => ({
  useCompanion: () => ({
    companion: mocks.companion,
    nextEvolutionXP: 650,
    progressToNext: 75,
    isLoading: false,
    canEvolve: mocks.canEvolve,
    triggerManualEvolution: mocks.triggerManualEvolution,
    isEvolutionBusy: false,
    requiresHatchSelection: mocks.requiresHatchSelection,
    hatchCompanion: mocks.hatchCompanion,
  }),
}));

vi.mock("@/hooks/useReferrals", () => ({
  useReferrals: () => ({
    unlockedSkins: [],
  }),
}));

vi.mock("@/hooks/useCompanionEvolutionAvailability", () => ({
  useCompanionEvolutionAvailability: (options: { enabled: boolean }) => {
    mocks.availabilityOptions(options);
    return {
      status: options.enabled ? mocks.availabilityStatus : "available",
      message: "Evolution is temporarily paused. Your XP and earned form are safe.",
      isChecking: false,
      refetch: mocks.availabilityRefetch,
    };
  },
}));

vi.mock("@/hooks/useCompanionHealth", () => ({
  useCompanionHealth: () => ({
    health: {
      moodState: "happy",
      hunger: 0,
      happiness: 100,
      isAlive: true,
      recoveryProgress: 0,
      isNeglected: false,
      neglectedImageUrl: null,
    },
    needsWelcomeBack: false,
  }),
}));

vi.mock("@/hooks/useCompanionVisualState", () => ({
  useCompanionVisualState: () => ({
    cssStyles: {},
    animationClass: "",
    care: {
      dormancy: {
        isDormant: true,
        recoveryDays: 2,
        daysUntilWake: 3,
        daysUntilDormancy: 1,
      },
    },
    evolutionPath: {
      path: null,
      isLocked: false,
    },
    isDormant: mocks.isDormant,
    hasDormancyWarning: false,
  }),
}));

vi.mock("@/components/companion/CompanionIdleVideos", () => ({
  CompanionIdleVideos: ({ active }: { active: boolean }) => <div data-testid="idle-video-controller" data-active={String(active)} />,
}));

vi.mock("@/hooks/useCompanionRegenerate", () => ({
  useCompanionRegenerate: () => ({
    regenerate: mocks.regenerate,
    isRegenerating: mocks.isRegenerating,
    maxRegenerations: 3,
    generationPhase: "idle",
    retryCount: 0,
    resetProgress: mocks.resetProgress,
  }),
}));

vi.mock("@/hooks/useCompanionCurrentEvolutionReplay", () => ({
  useCompanionCurrentEvolutionReplay: () => ({
    data: mocks.currentEvolutionReplay,
    refetch: mocks.refetchCurrentEvolutionReplay,
  }),
}));

vi.mock("@/components/ui/sonner", () => ({
  toast: {
    info: mocks.toastInfo,
  },
}));

vi.mock("@/hooks/useEpicRewards", () => ({
  useEpicRewards: () => ({
    equippedRewards: {},
  }),
}));

vi.mock("@/contexts/EvolutionContext", () => ({
  useEvolution: () => ({
    isEvolvingLoading: mocks.isEvolvingLoading,
    setIsEvolvingLoading: vi.fn(),
    pendingEvolutionReveal: mocks.pendingEvolutionReveal,
    setPendingEvolutionReveal: vi.fn(),
    onEvolutionComplete: null,
    setOnEvolutionComplete: vi.fn(),
  }),
}));

vi.mock("@/hooks/usePostOnboardingMentorGuidance", () => ({
  usePostOnboardingMentorGuidance: () => ({
    currentStep: mocks.guidedStep,
    isPreHatchCompanionStep: mocks.isPreHatchCompanionStep,
  }),
}));

vi.mock("@/hooks/useMotionProfile", () => ({
  useMotionProfile: () => ({
    profile: "balanced" as const,
    capabilities: {
      allowParallax: true,
      maxParticles: 8,
      allowBackgroundAnimation: true,
      enableTabTransitions: true,
      hapticsMode: "web" as const,
    },
    signals: {
      prefersReducedMotion: mocks.prefersReducedMotion,
      isLowPowerMode: mocks.isLowPowerMode,
      isBackgrounded: mocks.isBackgrounded,
    },
  }),
}));

vi.mock("@/hooks/useCompanionExpressionState", () => ({
  useCompanionExpressionState: () => ({
    mood: mocks.expressionState.mood,
    variant: mocks.expressionState.variant,
    reason: mocks.expressionState.reason,
    isEventDriven: mocks.expressionState.isEventDriven,
  }),
}));

vi.mock("@/hooks/useCompanionInteractions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useCompanionInteractions")>();
  return {
  useCompanionInteractions: (options: Parameters<typeof actual.useCompanionInteractions>[0]) => mocks.useRealInteractions
    ? actual.useCompanionInteractions(options) : ({
    activeBehaviorId: null,
    activeBehaviorClassName: mocks.activeBehaviorClassName,
    bubble: null,
    interact: mocks.companionInteract,
    answerPrompt: mocks.answerCompanionPrompt,
    dismissBubble: mocks.dismissCompanionBubble,
  }),
  };
});

vi.mock("@/contexts/CompanionMotionContext", () => ({
  useCompanionMotionSafe: () => ({
    activeEvent: mocks.activeEvent,
    triggerEvent: vi.fn(),
    clearEvent: vi.fn(),
  }),
}));

vi.mock("@/components/CompanionSkeleton", () => ({
  CompanionSkeleton: () => <div>Loading companion</div>,
}));

vi.mock("@/components/AttributeTooltip", () => ({
  AttributeTooltip: () => null,
}));

vi.mock("@/components/CompanionBadge", () => ({
  CompanionBadge: () => <div>Badge</div>,
}));

vi.mock("@/components/companion/CompanionBondBadge", () => ({
  CompanionBondBadge: () => <div>Bond</div>,
}));

vi.mock("@/components/WelcomeBackModal", () => ({
  WelcomeBackModal: () => null,
}));

vi.mock("@/components/CompanionRegenerateDialog", () => ({
  CompanionRegenerateDialog: () => null,
}));

vi.mock("@/components/companion/CompanionChatModal", () => ({
  CompanionChatModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="companion-chat-modal">Companion Chat</div> : null,
}));

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open?: boolean; children: React.ReactNode }) =>
    open ? <>{children}</> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/components/companion/EvolveButton", () => ({
  EvolveButton: ({
    onEvolve,
    actionLabel = "EVOLVE",
    loadingLabel = "EVOLVING...",
    durationLabel,
    isEvolving,
  }: {
    onEvolve: () => void;
    actionLabel?: string;
    loadingLabel?: string;
    durationLabel?: string;
    isEvolving: boolean;
  }) => (
    <>
      <button type="button" onClick={onEvolve} disabled={isEvolving}>
        {isEvolving ? loadingLabel : actionLabel}
      </button>
      {isEvolving && durationLabel ? <p>{durationLabel}</p> : null}
    </>
  ),
}));

vi.mock("@/components/companion/EvolutionPathBadge", () => ({
  EvolutionPathBadge: () => null,
}));

vi.mock("@/components/companion/CompanionDialogue", () => ({
  CompanionDialogue: () => <div>Dialogue Panel</div>,
}));

vi.mock("@/components/CompanionAttributes", () => ({
  CompanionAttributes: () => <div data-testid="companion-attributes">Attributes</div>,
}));

vi.mock("@/components/CompanionStatAnalysisSurface", () => ({
  CompanionStatAnalysisSurface: ({
    open,
  }: {
    open: boolean;
  }) => (open ? <div data-testid="companion-stats-analysis-surface">Stats Analysis Surface</div> : null),
}));

vi.mock("@/components/CompanionPersonalization", () => ({
  CompanionPersonalization: ({ mode }: { mode?: string }) =>
    mode === "hatch" ? <div>Hatch chooser</div> : null,
}));

vi.mock("@/lib/companionName", () => ({
  getStoredCompanionCustomName: vi.fn().mockReturnValue(null),
  resolveCompanionName: vi.fn().mockResolvedValue("Nova"),
}));

vi.mock("@/lib/companionAssetResolver", () => ({
  getUniversalEggAssetUrl: vi.fn().mockImplementation((element: string) => (
    `/companion-eggs/v2/egg__t0_egg__normal__${String(element ?? "fire").toLowerCase()}.webp`
  )),
  resolveCompanionExpressiveAssetUrl: vi.fn().mockImplementation((companion: {
    current_stage?: number | null;
    core_element?: string | null;
  }, options: { mood: string; variant: number }) => (
    (companion.current_stage ?? 0) <= 0
      ? null
      : `/companion-presets/phoenix/t2_guardian/${options.mood}/phoenix__t2_guardian__${options.mood}__v${options.variant}__${String(companion.core_element ?? "fire").toLowerCase()}.png`
  )),
  resolveCompanionVisualAssetUrl: vi.fn().mockImplementation((companion: {
    current_stage?: number | null;
    core_element?: string | null;
    current_image_url?: string | null;
  }) => (
    (companion.current_stage ?? 0) <= 0
      ? `/companion-eggs/v2/egg__t0_egg__normal__${String(companion.core_element ?? "fire").toLowerCase()}.webp`
      : (companion.current_image_url ?? "/companion.png")
  )),
}));

import { CompanionDisplay } from "./CompanionDisplay";
import { resolveCompanionExpressiveAssetUrl } from "@/lib/companionAssetResolver";
import { COMPANION_EVOLUTION_REVEAL_REQUESTED_EVENT } from "@/lib/companionEvolutionEvents";
import { resolveCompanionName } from "@/lib/companionName";
import { MainTabVisibilityProvider } from "@/contexts/MainTabVisibilityContext";
import { supabase } from "@/integrations/supabase/client";

const fakeAnimationClock = () => {
  vi.useFakeTimers();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) =>
    window.setTimeout(() => callback(performance.now()), 16));
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => window.clearTimeout(id));
};

describe("CompanionDisplay overlay stack", () => {
  beforeEach(() => {
    localStorage.clear();
    // Several media scenarios intentionally disable expressive art. Reset the
    // implementation too, so randomized runs test the intended fallback path.
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReset().mockImplementation((companion, options) =>
      (companion?.current_stage ?? 0) <= 0 ? null
        : `/companion-presets/phoenix/t2_guardian/${options.mood}/phoenix__t2_guardian__${options.mood}__v${options.variant}__${String(companion?.core_element ?? "fire").toLowerCase()}.png`);
    mocks.cinemaStatus=null;
    mocks.availabilityStatus = "available";
    mocks.availabilityRefetch.mockReset();
    mocks.availabilityOptions.mockClear();
    packageMocks.clip = null;
    packageMocks.resolving = false;
    mocks.prefersReducedMotion = false;
    mocks.isBackgrounded = false;
    mocks.isLowPowerMode = false;
    mocks.activeBehaviorClassName = "";
    mocks.useRealInteractions = false;
    window.history.pushState({}, "", "/companion");
    mocks.resetProgress.mockClear();
    mocks.regenerate.mockClear();
    mocks.toastInfo.mockClear();
    mocks.currentEvolutionReplay = null;
    mocks.refetchCurrentEvolutionReplay.mockReset();
    mocks.refetchCurrentEvolutionReplay.mockResolvedValue({ data: null });
    mocks.triggerManualEvolution.mockClear();
    mocks.companionInteract.mockClear();
    mocks.hatchCompanion.mutateAsync.mockClear();
    mocks.canEvolve = false;
    mocks.requiresHatchSelection = false;
    mocks.isRegenerating = true;
    mocks.isDormant = true;
    mocks.guidedStep = null;
    mocks.isPreHatchCompanionStep = false;
    mocks.isEvolvingLoading = false;
    mocks.pendingEvolutionReveal = null;
    mocks.companion = {
      id: "companion-1",
      user_id: "user-1",
      current_xp: 510,
      current_stage: 8,
      current_image_url: "/companion-presets/phoenix/t2_guardian/normal/phoenix__t2_guardian__normal__fire.png",
      current_image_focal_x: null,
      current_image_focal_y: null,
      initial_image_url: null,
      preset_id: "phoenix",
      spirit_animal: "phoenix",
      core_element: "fire",
      favorite_color: "#FF6B35",
      vitality: 420,
      eye_color: "#FFFFFF",
      fur_color: "#AA5522",
      image_regenerations_used: 1,
      story_tone: "epic_adventure",
      cached_creature_name: "Nova",
      launcher_image_url: null,
      launcher_image_source_url: null,
      launcher_image_focal_x: null,
      launcher_image_focal_y: null,
    };
    mocks.expressionState = {
      mood: "calm",
      variant: 2,
      reason: "stable",
      isEventDriven: false,
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, "", "/");
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("keeps the portrait clear of decorative overlay effects", async () => {
    render(<CompanionDisplay />);

    const surface = screen.getByTestId("companion-motion-surface");
    const outerShell = screen.getByTestId("companion-outer-shell");
    expect(await screen.findByText("Nova")).toBeInTheDocument();
    expect(screen.getByTestId("companion-visual-stage")).toHaveTextContent("Initiate");
    expect(screen.getByTestId("companion-level-chip")).toHaveTextContent("Level 8");
    expect(screen.getByText("Bond")).toBeInTheDocument();
    expect(screen.queryByText("Dialogue Panel")).not.toBeInTheDocument();
    expect(outerShell.className).toContain("bg-white/[0.03]");
    expect(outerShell.className).toContain("backdrop-blur-none");
    expect(outerShell.className).toContain("border-white/10");
    expect(outerShell.className).toContain("shadow-none");
    expect(screen.getByTestId("companion-shell-gradient-overlay").className).toContain("opacity-[0.08]");
    expect(screen.getByTestId("companion-shell-radial-top").className).toContain("opacity-[0.04]");
    expect(screen.getByTestId("companion-shell-radial-bottom").className).toContain("opacity-[0.04]");
    expect(within(surface).getByTestId("companion-motion-surface-content")).toBeInTheDocument();
    expect(surface.querySelector('[data-motion-plane="backdrop"]')).toBeNull();
    expect(surface.querySelector('[data-motion-plane="foreground"]')).toBeNull();
    expect(surface.querySelector('[data-overlay-layer="event-beam"]')).toBeNull();

    expect(screen.queryByLabelText("Refreshing companion look")).not.toBeInTheDocument();
    expect(screen.queryByText("Dormant")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Your companion has fallen into a deep sleep"),
    ).not.toBeInTheDocument();
  });

  it.each(["mobile", "desktop"] as const)("widens generated companion scenes without cropping on %s", async (layoutMode) => {
    mocks.isDormant = false;
    mocks.isRegenerating = false;
    mocks.companion = {
      ...mocks.companion,
      preset_id: null,
      current_image_url: "https://assets.example.com/scene-backed-companion.png",
      current_image_focal_x: 0.32,
      current_image_focal_y: 0.68,
      launcher_image_url: "https://assets.example.com/launcher-cutout-source.png",
      launcher_image_source_url: "https://assets.example.com/scene-backed-companion.png",
      launcher_image_focal_x: 0.5,
      launcher_image_focal_y: 0.5,
    };
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValueOnce(null);

    render(<CompanionDisplay layoutMode={layoutMode} />);

    await screen.findByText("Nova");

    const image = screen.getByAltText(/companion at level 8/i);
    expect(image).toHaveAttribute("src", "https://assets.example.com/scene-backed-companion.png");
    expect(image).not.toHaveAttribute("src", "https://assets.example.com/launcher-cutout-source.png");
    const imageFrame = screen.getByTestId("companion-primary-image-frame");
    const shell = screen.getByTestId("companion-image-shell");
    expect(shell).toHaveAttribute("data-companion-frame-mode", "generated-scene");
    expect(shell).toHaveStyle({ aspectRatio: "1.5" });
    expect(shell).toHaveClass("w-full");
    expect(shell).not.toHaveClass("w-64", "w-72");
    expect(shell.parentElement).toHaveClass("w-[calc(100%+2rem)]", "max-w-md");
    expect(shell).not.toHaveClass("h-64");
    expect(imageFrame.style.backgroundImage).toBe("");
    expect(imageFrame).not.toHaveClass("bg-black");
    expect(screen.queryByTestId("companion-habitat")).not.toBeInTheDocument();
    expect(image).toHaveAttribute("data-companion-image-fit", "contain");
    expect(image).toHaveClass("object-contain");

    Object.defineProperty(image, "naturalWidth", { configurable: true, value: 1600 });
    Object.defineProperty(image, "naturalHeight", { configurable: true, value: 900 });
    fireEvent.load(image);

    await waitFor(() => {
      expect(image).toHaveStyle({ objectPosition: "center center" });
      expect(shell).toHaveStyle({ aspectRatio: "1.5" });
    });
    expect(image.style.transform).toBe("");
    expect(screen.getByTestId("companion-motion-surface")).toHaveClass("absolute", "inset-0");
  });

  it("keeps framing stable across delayed remote packages and image failure", async () => {
    mocks.companion.current_image_url="https://assets.example.com/generated-scene.png";
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValue(null);
    const view=render(<CompanionDisplay />);
    await screen.findByText("Nova");
    const shell=screen.getByTestId("companion-image-shell");
    expect(shell).toHaveStyle({aspectRatio:"1.5"});
    const portrait=screen.getByAltText(/companion at level 8/i);
    Object.defineProperty(portrait,"naturalWidth",{configurable:true,value:1024});
    Object.defineProperty(portrait,"naturalHeight",{configurable:true,value:1024});
    fireEvent.load(portrait);
    expect(shell).toHaveStyle({aspectRatio:"1.5"});
    packageMocks.clip={id:"late-package",poster:"https://assets.example.com/neutral.webp",hevc:"https://assets.example.com/actions.mov",webm:"https://assets.example.com/actions.webm",duration:919/24};
    view.rerender(<CompanionDisplay layoutMode="desktop" />);
    expect(shell).toHaveAttribute("data-companion-frame-mode","habitat-landscape");
    expect(shell).toHaveStyle({aspectRatio:"1.5"});
    expect(shell).not.toHaveClass("h-64","h-72");
    fireEvent.error(screen.getByAltText(/companion at level 8/i));
    expect(shell).toHaveStyle({aspectRatio:"1.5"});
  });

  it("renders the stats analysis trigger directly below the stat grid", async () => {
    render(<CompanionDisplay />);

    await screen.findByText("Nova");

    const attributes = screen.getByTestId("companion-attributes");
    const trigger = screen.getByTestId("companion-stats-analysis-trigger");

    expect(attributes.compareDocumentPosition(trigger) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(trigger).toHaveTextContent("Analyze my stats");
  });

  it("opens the stats analysis surface from the companion card", async () => {
    render(<CompanionDisplay />);

    await screen.findByText("Nova");
    fireEvent.click(screen.getByTestId("companion-stats-analysis-trigger"));

    expect(await screen.findByTestId("companion-stats-analysis-surface")).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it.each(["ice", "fire", "nature", "storm", "light", "void"].flatMap(element =>
    [5, 13, 21].map(stage => [element, stage] as const)))("keeps one continuous habitat for %s at visual boundary %s", async (element, stage) => {
      mocks.companion.core_element = element;
      mocks.companion.current_stage = stage;
      mocks.companion.current_image_url = "https://assets.example.com/current-form.png";
      mocks.companion.launcher_image_source_url = mocks.companion.current_image_url;
      mocks.companion.launcher_image_url = "https://assets.example.com/current_launcher_validated_transparent_stage.png";
      vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValue(null);
      const view = render(<CompanionDisplay />);
      fireEvent.load(screen.getByAltText(/companion at level/i));
      const background = screen.getByTestId("companion-habitat-video-player");
      expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
      (background as HTMLVideoElement).requestVideoFrameCallback = vi.fn(callback => {
        callback(0, {} as VideoFrameCallbackMetadata);
        return 1;
      });
      fireEvent.playing(background);
      view.rerender(<CompanionDisplay />);
      expect(screen.getByTestId("companion-habitat-video-player")).toBe(background);
      expect(background).toHaveStyle({opacity: "1"});
    });

  it("keeps opaque idle scenes out of the continuous habitat, without image deformation", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;

    render(<CompanionDisplay />);

    const shell = screen.getByTestId("companion-image-shell");
    const image = screen.getByAltText(/companion at level 8/i);

    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();

    fireEvent.load(image);

    await waitFor(() => {
      expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    });

    expect(shell).not.toHaveClass("animate-companion-idle-drift");
    expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("animate-companion-idle-drift");
    expect(screen.getByTestId("companion-habitat")).not.toHaveClass("animate-companion-idle-drift");
  });

  it("starts the egg habitat independently of portrait loading and errors", () => {
    mocks.companion.current_stage = 0;
    render(<CompanionDisplay />);
    expect(screen.getByTestId("companion-habitat-video")).toHaveAttribute("data-active", "true");
    fireEvent.error(screen.getByAltText(/egg companion/i));
    expect(screen.getByTestId("companion-habitat-video")).toHaveAttribute("data-active", "true");
  });

  it("allows the egg pedestal to animate before hatching", () => {
    mocks.companion.current_stage = 0;
    mocks.companion.current_xp = 10;
    render(<CompanionDisplay />);
    fireEvent.load(screen.getByAltText(/egg companion/i));
    expect(screen.getByTestId("companion-habitat-video")).toHaveAttribute("data-active", "true");
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
  });

  it.each(["ice", "fire", "nature", "storm", "light", "void"])("keeps a fresh %s hatch on one habitat while its transparent pack finishes", (element) => {
    mocks.companion.current_stage = 1;
    mocks.companion.core_element = element;
    mocks.companion.current_image_url = "https://assets.example.com/storage/v1/object/public/evolution-cards/user/evolutions/pet_stage_1_cinema_12345678-1234-1234-1234-123456789abc.png";
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValue(null);
    const view = render(<CompanionDisplay />);
    const portrait = screen.getByAltText(/companion at level/i);
    fireEvent.load(portrait);
    expect(portrait).toHaveAttribute("src", mocks.companion.current_image_url);
    const habitatSrc = `/companion-habitat-videos/${element}-hatchling-${element === "ice" ? "v3" : "v1"}.mp4`;
    expect(screen.getByTestId("companion-habitat-video-player")).toHaveAttribute("src", habitatSrc);
    expect(screen.getByTestId("companion-image-shell")).toHaveStyle({aspectRatio: "1.5"});
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    // Power transitions previously uncovered the new habitat between legacy clips.
    mocks.isLowPowerMode = true;
    view.rerender(<CompanionDisplay layoutMode="desktop" />);
    expect(screen.getByTestId("companion-habitat-video-poster")).toHaveAttribute("src", habitatSrc.replace(".mp4", ".webp"));
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    mocks.isLowPowerMode = false;
    packageMocks.clip = { id: "fresh-pack", poster: "https://assets.example.com/fresh.webp",
      hevc: "https://assets.example.com/fresh.mov", webm: "https://assets.example.com/fresh.webm", duration: 919 / 24 };
    view.rerender(<CompanionDisplay layoutMode="mobile" />);
    fireEvent.load(screen.getByAltText(/companion at level/i));
    expect(screen.getByTestId("companion-habitat-video-player")).toHaveAttribute("src", habitatSrc);
    expect(screen.getByTestId("companion-foreground-poster")).toHaveAttribute("src", packageMocks.clip.poster);
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
  });

  it("waits for animation selection before exposing an older scene or starting legacy movies", () => {
    mocks.companion.current_image_url = "https://example.com/new-hatch.png";
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValue(null);
    packageMocks.resolving = true;
    const view = render(<CompanionDisplay />);
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    expect(screen.getByTestId("companion-primary-image-frame")).toHaveClass("opacity-0");
    expect(screen.getByRole("status", { name: "Loading companion image" })).toBeInTheDocument();
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    packageMocks.clip = {id:"resolved",poster:"https://assets.example.com/new.webp",hevc:"https://assets.example.com/new.mov",webm:"https://assets.example.com/new.webm",duration:919/24};
    packageMocks.resolving = false;
    view.rerender(<CompanionDisplay layoutMode="desktop" />);
    expect(screen.getByAltText(/companion at level 8/i)).toHaveAttribute("src", packageMocks.clip.poster);
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    expect(screen.getByTestId("companion-primary-image-frame")).toHaveClass("opacity-100");
  });

  it("releases the original scene after animation lookup fails or confirms no package", () => {
    mocks.companion.current_image_url = "https://example.com/new-hatch.png";
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValue(null);
    packageMocks.resolving = true;
    const view = render(<CompanionDisplay />);
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    packageMocks.resolving = false;
    view.rerender(<CompanionDisplay layoutMode="desktop" />);
    expect(screen.getByTestId("companion-primary-image-frame")).toHaveClass("opacity-100");
    expect(screen.getByTestId("idle-video-controller")).toHaveAttribute("data-active", "true");
  });

  it("plays ready full-scene clips when a custom companion has no transparent package", () => {
    mocks.companion.current_image_url = "https://example.com/new-hatch.png";
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValueOnce(null);
    render(<CompanionDisplay />);
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    expect(screen.queryByTestId("companion-habitat-video")).not.toBeInTheDocument();
    expect(screen.getByTestId("idle-video-controller")).toHaveAttribute("data-active", "true");
  });

  it.each(["ice", "fire", "nature", "storm", "light", "void"])("animates the %s habitat on the main portrait, above idle media", (element) => {
    mocks.companion.core_element = element;
    render(<CompanionDisplay />);
    const atmosphere = screen.getByTestId("celebration-habitat-atmosphere");
    expect(atmosphere).toHaveAttribute("data-active", "false");
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    expect(atmosphere).toHaveAttribute("data-element", element);
    expect(atmosphere).toHaveAttribute("data-active", "true");
    expect(screen.getByTestId("companion-habitat-video")).toHaveAttribute("data-active", "true");
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    expect(screen.getByTestId("companion-habitat-atmosphere-layer")).toHaveClass("pointer-events-none", "z-10");
    fireEvent.error(screen.getByAltText(/companion at level 8/i));
    expect(atmosphere).toHaveAttribute("data-active", "false");
  });

  it.each(["fire", "nature", "storm", "light", "void"])("can layer an approved remote character over the %s habitat", async element => {
    packageMocks.clip = { id:"approved-remote",poster:"https://assets.example.com/approved.webp",
      hevc:"https://assets.example.com/approved.mov",webm:"https://assets.example.com/approved.webm",duration:919/24 };
    mocks.companion.core_element=element;
    render(<CompanionDisplay />);await screen.findByText("Nova");
    const portrait=screen.getByAltText(/companion at level 8/i);
    expect(portrait).toHaveAttribute("src",packageMocks.clip.poster);
    expect(screen.getByTestId("companion-image-shell")).toHaveAttribute("data-companion-frame-mode","habitat-landscape");
    expect(screen.getByTestId("celebration-habitat-atmosphere")).toHaveAttribute("data-element",element);
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    expect(screen.getByTestId("companion-foreground-poster")).toHaveAttribute("src",packageMocks.clip.poster);
    fireEvent.load(portrait);
    expect(screen.getByTestId("companion-habitat-video-player")).toHaveAttribute("src", `/companion-habitat-videos/${element}-initiate-v1.mp4`);
    fireEvent.error(portrait);
    expect(screen.getByAltText(/companion at level 8/i)).not.toHaveAttribute("src",packageMocks.clip.poster);
    expect(screen.queryByTestId("companion-foreground")).not.toBeInTheDocument();
  });

  describe("Ignirath layered fire habitat", () => {
    beforeEach(() => {
      mocks.companion.current_stage = 1;
      mocks.companion.current_xp = 10;
      mocks.companion.current_image_url = IGNIRATH_PILOT_PORTRAIT;
      vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValue(null);
      vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
      vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    });
    afterEach(() => {
      vi.restoreAllMocks();
      vi.mocked(resolveCompanionExpressiveAssetUrl).mockImplementation((companion, options) =>
        (companion?.current_stage ?? 0) <= 0 ? null
          : `/companion-presets/phoenix/t2_guardian/${options.mood}/phoenix__t2_guardian__${options.mood}__v${options.variant}__${String(companion?.core_element ?? "fire").toLowerCase()}.png`);
    });
    it("uses the new fire video with the same persistent character player as Frostwing", async () => {
      render(<CompanionDisplay />);
      await screen.findByText("Nova");
      fakeAnimationClock();
      const shell = screen.getByTestId("companion-image-shell");
      expect(shell).toHaveStyle({ aspectRatio: "1.5" });
      expect(shell).toHaveAttribute("data-companion-frame-mode", "habitat-landscape");
      const image = screen.getByAltText(/companion at level 1/i);
      expect(image).toHaveAttribute("src", "/companion-foreground-videos/ignirath-actions-v1.webp");
      fireEvent.load(image);
      const background = screen.getByTestId("companion-habitat-video-player");
      expect(background).toHaveAttribute("src", "/companion-habitat-videos/fire-hatchling-v1.mp4");
      fireEvent.load(screen.getByTestId("companion-foreground-poster"));
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByTestId("companion-foreground-video")).toHaveAttribute("src", "/companion-foreground-videos/ignirath-actions-v1.mov");
      expect(screen.getByTestId("companion-habitat-video-player")).toBe(background);
      expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
      expect(shell).toHaveStyle({ aspectRatio: "1.5" });
    });
    it("keeps the habitat consistent if the bundled character poster fails", async () => {
      render(<CompanionDisplay />); await screen.findByText("Nova");
      fireEvent.error(screen.getByAltText(/companion at level 1/i));
      expect(screen.getByAltText(/companion at level 1/i)).toHaveAttribute("src", IGNIRATH_PILOT_PORTRAIT);
      expect(screen.queryByTestId("idle-video-controller")).toBeInTheDocument();
      expect(screen.queryByTestId("companion-habitat-video")).not.toBeInTheDocument();
      expect(screen.getByTestId("companion-image-shell")).toHaveStyle({ aspectRatio: "1.5" });
    });
    it.each(["prefersReducedMotion", "isBackgrounded", "isLowPowerMode"] as const)("keeps the matching fire poster without loading movies for %s", async signal => {
      mocks[signal] = true;
      render(<CompanionDisplay />); await screen.findByText("Nova");
      fireEvent.load(screen.getByAltText(/companion at level 1/i));
      fireEvent.load(screen.getByTestId("companion-foreground-poster"));
      expect(screen.getByTestId("companion-habitat-video-poster")).toHaveAttribute("src", "/companion-habitat-videos/fire-hatchling-v1.webp");
      expect(screen.queryByTestId("companion-habitat-video-player")).not.toBeInTheDocument();
      expect(screen.queryByTestId("companion-foreground-video")).not.toBeInTheDocument();
    });
    it("keeps other companions on one habitat while awaiting a transparent animation", async () => {
      mocks.companion.current_image_url = "https://assets.example.com/different-generated-scene.png";
      mocks.companion.launcher_image_source_url = mocks.companion.current_image_url;
      mocks.companion.launcher_image_url = "https://assets.example.com/other_launcher_validated_transparent_stage1.png";
      render(<CompanionDisplay />); await screen.findByText("Nova");
      expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
      expect(screen.queryByTestId("companion-foreground")).not.toBeInTheDocument();
      expect(screen.queryByTestId("companion-habitat-video")).toBeInTheDocument();
    });
  });

  describe("generated ice habitat prototype", () => {
    beforeEach(() => {
      mocks.companion.current_stage = 1;
      mocks.companion.current_xp = 10;
      mocks.companion.core_element = "ice";
      mocks.companion.current_image_url = "https://assets.example.com/ice_cinema_scene.png";
      mocks.companion.launcher_image_source_url = mocks.companion.current_image_url;
      mocks.companion.launcher_image_url = "https://assets.example.com/companion_launcher_validated_transparent_stage1.png";
      vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValue(null);
      vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
      vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    });
    afterEach(() => {
      vi.restoreAllMocks();
      vi.mocked(resolveCompanionExpressiveAssetUrl).mockImplementation((companion, options) =>
        (companion?.current_stage ?? 0) <= 0 ? null
          : `/companion-presets/phoenix/t2_guardian/${options.mood}/phoenix__t2_guardian__${options.mood}__v${options.variant}__${String(companion?.core_element ?? "fire").toLowerCase()}.png`);
    });
    it("puts the exact matching cutout above the video without an opaque scene overlay", async () => {
      render(<CompanionDisplay />);
      await screen.findByText("Nova");
      const portrait = screen.getByAltText(/companion at level 1/i);
      expect(portrait).toHaveAttribute("src", mocks.companion.launcher_image_url);
      expect(portrait).toHaveAttribute("data-companion-image-fit", "contain");
      const shell = screen.getByTestId("companion-image-shell");
      expect(shell).toHaveAttribute("data-companion-frame-mode", "habitat-landscape");
      expect(shell).toHaveClass("w-full", "h-64");
      expect(shell).not.toHaveClass("w-64");
      expect(shell.style.aspectRatio).toBe("");
      expect(shell.parentElement).toHaveClass("w-[calc(100%+2rem)]", "max-w-md");
      expect(screen.queryByTestId("companion-habitat-video-player")).not.toBeInTheDocument();
      expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("animate-companion-idle-drift");
      fireEvent.load(portrait);
      expect(shell).toHaveAttribute("data-companion-idle-motion", "layered");
      expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("animate-companion-idle-drift");
      expect(shell).not.toHaveClass("animate-companion-idle-drift");
      expect(screen.getByTestId("companion-habitat-video")).not.toHaveClass("animate-companion-idle-drift");
      expect(screen.getByTestId("companion-habitat-video-player")).toHaveAttribute("src", "/companion-habitat-videos/ice-hatchling-v3.mp4");
      expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    });
    it.each(["companion-behavior-breathe", "companion-behavior-hatchling-hop", "companion-behavior-nuzzle"])("never stretches the still for %s", async (behaviorClass) => {
      mocks.activeBehaviorClassName = behaviorClass;
      render(<CompanionDisplay />);
      await screen.findByText("Nova");
      fireEvent.load(screen.getByAltText(/companion at level 1/i));
      expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass(behaviorClass);
      expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("animate-companion-idle-drift");
      expect(screen.queryByTestId("companion-foreground")).not.toBeInTheDocument();
      expect(screen.getByTestId("companion-habitat-video-player")).toBeInTheDocument();
    });
    it("plays the matching foreground above an uninterrupted habitat and hides the old still", async () => {
      mocks.companion.current_image_url = FROSTWING_PILOT_PORTRAIT;
      mocks.companion.launcher_image_source_url = FROSTWING_PILOT_PORTRAIT;
      render(<CompanionDisplay />);
      await screen.findByText("Nova");
      fakeAnimationClock();
      fireEvent.load(screen.getByAltText(/companion at level 1/i));
      const background = screen.getByTestId("companion-habitat-video-player");
      fireEvent.load(screen.getByTestId("companion-foreground-poster"));
      expect(screen.getByTestId("companion-animal-motion")).toHaveStyle({ opacity: "0" });
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByTestId("companion-foreground-video")).toHaveAttribute("src", "/companion-foreground-videos/frostwing-actions-v3.mov");
      expect(screen.getByTestId("companion-habitat-video-player")).toBe(background);
      fireEvent.error(screen.getByTestId("companion-foreground-poster"));
      expect(screen.getByTestId("companion-animal-motion")).toHaveStyle({ opacity: "1" });
    });
    it.each(["prefersReducedMotion", "isBackgrounded", "isLowPowerMode"] as const)("does not load foreground video for %s", async (signal) => {
      mocks[signal] = true;
      mocks.companion.current_image_url = FROSTWING_PILOT_PORTRAIT;
      mocks.companion.launcher_image_source_url = FROSTWING_PILOT_PORTRAIT;
      render(<CompanionDisplay />);
      await screen.findByText("Nova");
      fakeAnimationClock();
      fireEvent.load(screen.getByAltText(/companion at level 1/i));
      fireEvent.load(screen.getByTestId("companion-foreground-poster"));
      act(() => vi.advanceTimersByTime(30_000));
      expect(screen.queryByTestId("companion-foreground-video")).not.toBeInTheDocument();
    });
    it("widens the desktop habitat while preserving its existing character height", async () => {
      render(<CompanionDisplay layoutMode="desktop" />);
      await screen.findByText("Nova");
      const shell = screen.getByTestId("companion-image-shell");
      expect(shell).toHaveAttribute("data-companion-frame-mode", "habitat-landscape");
      expect(shell).toHaveClass("w-full", "h-72");
      expect(shell).not.toHaveClass("w-72");
      expect(shell.parentElement).toHaveClass("max-w-md");
      expect(screen.getByAltText(/companion at level 1/i)).toHaveAttribute("data-companion-image-fit", "contain");
    });
    it("restores the original scene if the cutout fails", async () => {
      render(<CompanionDisplay />);
      await screen.findByText("Nova");
      fireEvent.error(screen.getByAltText(/companion at level 1/i));
      expect(screen.getByAltText(/companion at level 1/i)).toHaveAttribute("src", mocks.companion.current_image_url);
      expect(screen.queryByTestId("companion-habitat-video")).not.toBeInTheDocument();
      expect(screen.queryByTestId("idle-video-controller")).toBeInTheDocument();
      expect(screen.getByTestId("companion-image-shell")).not.toHaveAttribute("data-companion-frame-mode", "habitat-landscape");
      expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("animate-companion-idle-drift");

    });
    it.each(["prefersReducedMotion", "isBackgrounded", "isLowPowerMode"] as const)("keeps video unloaded for %s", async (signal) => {
      mocks[signal] = true;
      render(<CompanionDisplay />);
      await screen.findByText("Nova");
      fireEvent.load(screen.getByAltText(/companion at level 1/i));
      expect(screen.getByTestId("companion-habitat-video")).toBeInTheDocument();
      expect(screen.queryByTestId("companion-habitat-video-player")).not.toBeInTheDocument();
      expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("animate-companion-idle-drift");
    });
    it.each(["prefersReducedMotion", "isBackgrounded", "isLowPowerMode"] as const)("suppresses character reactions for %s", async (signal) => {
      mocks[signal] = true;
      mocks.activeBehaviorClassName = "companion-behavior-hatchling-hop";
      render(<CompanionDisplay />);
      await screen.findByText("Nova");
      fireEvent.load(screen.getByAltText(/companion at level 1/i));
      expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("companion-behavior-hatchling-hop");
      expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("animate-companion-idle-drift");
    });
  });

  it.each(["prefersReducedMotion", "isBackgrounded", "isLowPowerMode"] as const)("pauses all portrait scenery for %s", (signal) => {
    mocks[signal] = true;
    render(<CompanionDisplay />);
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    expect(screen.getByTestId("celebration-habitat-atmosphere")).toHaveAttribute("data-active", "false");
    expect(screen.getByTestId("companion-habitat-video")).toHaveAttribute("data-active", "false");
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
  });

  it("pauses and resumes with main-tab visibility", () => {
    const view = render(<MainTabVisibilityProvider isTabActive><CompanionDisplay /></MainTabVisibilityProvider>);
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    const atmosphere = screen.getByTestId("celebration-habitat-atmosphere");
    expect(atmosphere).toHaveAttribute("data-active", "true");
    view.rerender(<MainTabVisibilityProvider isTabActive={false}><CompanionDisplay /></MainTabVisibilityProvider>);
    expect(atmosphere).toHaveAttribute("data-active", "false");
    view.rerender(<MainTabVisibilityProvider isTabActive><CompanionDisplay /></MainTabVisibilityProvider>);
    expect(atmosphere).toHaveAttribute("data-active", "true");
  });

  it("pauses when scrolled out of view and cleans up the observer", () => {
    let onIntersection: IntersectionObserverCallback;
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: IntersectionObserverCallback) { onIntersection = callback; }
      observe = vi.fn(); disconnect = disconnect;
    });
    const view = render(<CompanionDisplay />);
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    const atmosphere = screen.getByTestId("celebration-habitat-atmosphere");
    act(() => onIntersection([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(atmosphere).toHaveAttribute("data-active", "false");
    act(() => onIntersection([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(atmosphere).toHaveAttribute("data-active", "true");
    view.unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it("pauses portrait motion when the companion tab is hidden", () => {
    render(<CompanionDisplay isVisible={false} />);
    fireEvent.load(screen.getByAltText(/companion at level 8/i));
    expect(screen.queryByTestId("idle-video-controller")).not.toBeInTheDocument();
    expect(screen.getByTestId("celebration-habitat-atmosphere")).toHaveAttribute("data-active", "false");
    expect(screen.getByTestId("companion-animal-motion")).not.toHaveClass("animate-companion-idle-drift");
  });

  it("turns a portrait tap into a companion interaction", async () => {
    render(<CompanionDisplay />);
    await screen.findByText("Nova");

    const trigger = screen.getByRole("button", { name: /interact with your companion/i });
    fireEvent.mouseDown(trigger, { clientX: 100, clientY: 100 });
    fireEvent.mouseUp(trigger, { clientX: 103, clientY: 102 });

    expect(mocks.companionInteract).toHaveBeenCalledWith("tap");
  });

  it("turns a swipe across the portrait into petting", async () => {
    render(<CompanionDisplay />);
    await screen.findByText("Nova");

    const trigger = screen.getByRole("button", { name: /interact with your companion/i });
    fireEvent.mouseDown(trigger, { clientX: 80, clientY: 110 });
    fireEvent.mouseMove(trigger, { clientX: 130, clientY: 112 });
    fireEvent.mouseUp(trigger, { clientX: 130, clientY: 112 });

    expect(mocks.companionInteract).toHaveBeenCalledWith("pet");
  });

  it("does not mistake vertical touch scrolling for petting", async () => {
    render(<CompanionDisplay />);
    await screen.findByText("Nova");

    const trigger = screen.getByRole("button", { name: /interact with your companion/i });
    fireEvent.touchStart(trigger, { touches: [{ clientX: 100, clientY: 90 }] });
    fireEvent.touchMove(trigger, { touches: [{ clientX: 103, clientY: 150 }] });
    fireEvent.touchEnd(trigger, { changedTouches: [{ clientX: 103, clientY: 150 }] });

    expect(mocks.companionInteract).not.toHaveBeenCalledWith("pet");
  });

  it("reserves a long press for a quiet bonding moment", async () => {
    render(<CompanionDisplay />);
    await screen.findByText("Nova");

    const trigger = screen.getByRole("button", { name: /interact with your companion/i });
    vi.useFakeTimers();
    fireEvent.mouseDown(trigger, { clientX: 100, clientY: 100 });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    vi.useRealTimers();

    expect(mocks.companionInteract).toHaveBeenCalledWith("hold");
  });









  it("keeps Mind Body Soul check-offs below the portrait without retired celebration controls", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    render(<CompanionDisplay />);
    const button = await screen.findByTestId("companion-wellbeing");
    expect(screen.queryByRole("button", { name: "Celebrate today" })).not.toBeInTheDocument();
    const shell = screen.getByTestId("companion-image-shell");
    expect(shell).not.toContainElement(button);
    expect(shell.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText("Tap to connect")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /replay latest evolution/i })).not.toBeInTheDocument();
  });

  it("does not advertise a replay before the egg has hatched", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    mocks.currentEvolutionReplay = null;
    mocks.refetchCurrentEvolutionReplay.mockResolvedValue({ data: null });
    mocks.companion = {
      ...mocks.companion,
      current_xp: 0,
      current_stage: 0,
      current_image_url: "/companion-eggs/v2/egg__t0_egg__normal__fire.webp",
      initial_image_url: "/companion-eggs/v2/egg__t0_egg__normal__fire.webp",
    };

    render(<CompanionDisplay />);
    await screen.findByRole("heading", { name: "Egg" });

    expect(screen.queryByRole("button", { name: /replay latest evolution/i })).not.toBeInTheDocument();
    expect(screen.queryByTestId("companion-habitat")).not.toBeInTheDocument();
    expect(screen.queryByTestId("companion-chat-modal")).not.toBeInTheDocument();
    expect(screen.queryByTestId("companion-inline-evolution-video")).not.toBeInTheDocument();
  });



  it("shows a cached portrait even when no load event is delivered", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    const complete = vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    const width = vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(900);
    const height = vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(600);
    try {
      render(<CompanionDisplay isVisible />);
      await screen.findByText("Nova");
      expect(screen.getByTestId("companion-primary-image-frame")).toHaveClass("opacity-100");
      expect(screen.queryByRole("status", { name: "Loading companion image" })).not.toBeInTheDocument();
    } finally {
      complete.mockRestore(); width.mockRestore(); height.mockRestore();
    }
  });

  it("keeps the loaded companion art when returning to overview", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;

    const { rerender } = render(<CompanionDisplay isVisible />);

    await screen.findByText("Nova");
    const initialImage = screen.getByAltText(/companion at level 8/i);

    fireEvent.load(initialImage);

    rerender(<CompanionDisplay isVisible={false} />);
    rerender(<CompanionDisplay isVisible />);

    await waitFor(() => {
      expect(screen.getByAltText(/companion at level 8/i)).toBe(initialImage);
      expect(initialImage).toHaveAttribute("loading", "eager");
      expect(initialImage).toHaveAttribute("fetchpriority", "high");
    });
  });

  it("still retries failed companion art when returning to overview", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    const { rerender } = render(<CompanionDisplay isVisible />);
    const initialImage = await screen.findByAltText(/companion at level 8/i);
    fireEvent.error(initialImage);
    rerender(<CompanionDisplay isVisible={false} />);
    rerender(<CompanionDisplay isVisible />);
    await waitFor(() => expect(screen.getByAltText(/companion at level 8/i)).not.toBe(initialImage));
  });

  it("uses expressive portraits when available and exposes the active expression metadata", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    mocks.expressionState = {
      mood: "happy",
      variant: 4,
      reason: "positive-mood",
      isEventDriven: false,
    };

    render(<CompanionDisplay />);
    await screen.findByText("Nova");

    const shell = screen.getByTestId("companion-image-shell");

    expect(shell).toHaveAttribute("data-companion-expression-mood", "happy");
    expect(shell).toHaveAttribute("data-companion-expression-variant", "4");
    expect(shell).toHaveAttribute("data-companion-expression-reason", "positive-mood");
    expect(vi.mocked(resolveCompanionExpressiveAssetUrl)).toHaveBeenCalledWith(
      expect.objectContaining({
        current_stage: 8,
        preset_id: "phoenix",
      }),
      {
        mood: "happy",
        variant: 4,
      },
    );
  });

  it("falls back to the normal portrait when an expressive portrait is missing", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    mocks.expressionState = {
      mood: "excited",
      variant: 3,
      reason: "recent-reward-event",
      isEventDriven: true,
    };

    render(<CompanionDisplay />);
    await screen.findByText("Nova");

    const image = screen.getByAltText(/companion at level 8/i);

    fireEvent.error(image);

    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  it("shows an earned-form pause instead of a failing evolve button and only refreshes status", async () => {
    mocks.canEvolve = true;
    mocks.companion.current_xp = 1200;
    mocks.availabilityStatus = "paused";
    render(<CompanionDisplay />);
    await screen.findByText("Nova");
    expect(screen.getByTestId("evolution-availability-notice")).toHaveTextContent("Your XP and earned form are safe");
    expect(screen.queryByRole("button", { name: "EVOLVE" })).not.toBeInTheDocument();
    expect(screen.getAllByText("New form earned · waiting for evolution availability").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Check availability" }));
    expect(mocks.availabilityRefetch).toHaveBeenCalledOnce();
    expect(mocks.triggerManualEvolution).not.toHaveBeenCalled();
  });

  it.each(["available", "paused"])("lets the player defer an %s evolution without claiming it", async status => {
    mocks.canEvolve = true; mocks.companion.current_xp = 1200; mocks.availabilityStatus = status;
    const view = render(<CompanionDisplay />);
    await screen.findByText("Nova");
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("button", { name: "EVOLVE" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Check availability" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Not now" })).not.toBeInTheDocument();
    expect(screen.getAllByText(/Growing in your current form/).length).toBeGreaterThan(0);
    expect(mocks.triggerManualEvolution).not.toHaveBeenCalled();
    view.unmount(); render(<CompanionDisplay />);
    await screen.findByText("Nova");
    expect(screen.queryByRole("button", { name: "Not now" })).not.toBeInTheDocument();
    act(() => {
      localStorage.setItem("cosmiq-evolution-deferred:user-1:companion-1", "false");
      window.dispatchEvent(new Event("cosmiq-evolution-preference-changed"));
    });
    expect(screen.getByRole("button", { name: "Not now" })).toBeInTheDocument();
    expect(mocks.triggerManualEvolution).not.toHaveBeenCalled();
  });

  it("shows a direct HATCH action for preset-backed stage 0 eggs", async () => {
    mocks.canEvolve = true;
    mocks.companion = {
      ...mocks.companion,
      current_stage: 0,
      current_xp: 14,
      preset_id: "dragon",
      spirit_animal: "Dragon",
      cached_creature_name: null,
    };

    render(<CompanionDisplay />);

    fireEvent.click(screen.getByRole("button", { name: "HATCH" }));

    expect(mocks.triggerManualEvolution).toHaveBeenCalledTimes(1);
    expect(mocks.triggerManualEvolution).toHaveBeenCalledWith(
      expect.objectContaining({
        hatchAnimationSnapshot: expect.objectContaining({
          previousImageUrl: expect.any(String),
          element: "fire",
        }),
      }),
    );
    expect(screen.queryByText("Hatch chooser")).not.toBeInTheDocument();
  });

  it("shows a recoverable failure instead of endless hatch preparation", () => {
    mocks.canEvolve = true;
    mocks.cinemaStatus = "failed";
    mocks.companion = { ...mocks.companion, current_stage: 0, current_xp: 14, preset_id: "dragon", cached_creature_name: null };
    render(<CompanionDisplay />);
    expect(screen.getByText("Your companion’s animation couldn’t finish")).toBeVisible();
    fireEvent.click(screen.getByRole("button", {name:"Check again"}));
    expect(mocks.cinemaRefetch).toHaveBeenCalledOnce();
    expect(mocks.triggerManualEvolution).not.toHaveBeenCalled();
  });

  it("checks preset egg availability too because hatching uses the cinema pipeline", () => {
    mocks.canEvolve = true;
    mocks.availabilityStatus = "paused";
    mocks.companion = { ...mocks.companion, current_stage: 0, current_xp: 14, preset_id: "dragon", cached_creature_name: null };
    render(<CompanionDisplay />);
    expect(mocks.availabilityOptions).toHaveBeenCalledWith(expect.objectContaining({ enabled: true, claimedStage: 0 }));
    expect(screen.queryByRole("button", { name: "HATCH" })).not.toBeInTheDocument();
    expect(screen.getByTestId("evolution-availability-notice")).toBeInTheDocument();
  });

  it("keeps the hatch chooser for legacy presetless eggs", async () => {
    mocks.canEvolve = true;
    mocks.requiresHatchSelection = true;
    mocks.companion = {
      ...mocks.companion,
      current_stage: 0,
      current_xp: 14,
      preset_id: null,
      spirit_animal: "Egg",
      current_image_url: null,
      initial_image_url: null,
      cached_creature_name: null,
    };

    render(<CompanionDisplay />);

    fireEvent.click(screen.getByRole("button", { name: "HATCH" }));

    expect(mocks.triggerManualEvolution).not.toHaveBeenCalled();
    expect(await screen.findByText("Hatch chooser")).toBeInTheDocument();
  });

  it("keeps a hatched companion visible when the companion intro checkpoint is stale", async () => {
    mocks.guidedStep = "companion_tab_intro";
    mocks.isPreHatchCompanionStep = true;
    mocks.companion = {
      ...mocks.companion,
      current_stage: 1,
      current_xp: 14,
      core_element: "fire",
      current_image_url: "/companion-presets/fox/t1_youth/normal/fox__t1_youth__normal__fire.png",
      initial_image_url: "/companion-eggs/egg__t0_egg__normal__fire.png",
      preset_id: "fox",
      spirit_animal: "Fox",
      cached_creature_name: "Nova",
    };

    render(<CompanionDisplay />);

    expect(await screen.findByText("Nova")).toBeInTheDocument();
    expect(screen.queryByText("Ember Egg")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "HATCH" })).not.toBeInTheDocument();
    expect(screen.getByTestId("companion-visual-stage")).toHaveTextContent("Hatchling");
    expect(screen.getByAltText(/hatchling companion at level 1/i)).toBeInTheDocument();
    expect(screen.queryByTestId("companion-egg-pedestal")).not.toBeInTheDocument();
  });

  it("keeps the saved hatchling when the evolve tutorial checkpoint is stale", async () => {
    mocks.guidedStep = "evolve_companion";
    mocks.isPreHatchCompanionStep = true;
    mocks.companion = {
      ...mocks.companion,
      current_stage: 1,
      current_xp: 14,
      core_element: "fire",
      current_image_url: "/companion-presets/fox/t1_youth/normal/fox__t1_youth__normal__fire.png",
      initial_image_url: "/companion-eggs/egg__t0_egg__normal__fire.png",
      preset_id: "fox",
      spirit_animal: "Fox",
      cached_creature_name: "Nova",
    };

    render(<CompanionDisplay />);

    expect(await screen.findByText("Nova")).toBeInTheDocument();
    expect(screen.queryByText("Ember Egg")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "HATCH" })).not.toBeInTheDocument();
  });

  it("renders the normal stage 1 reveal after hatch succeeds", async () => {
    mocks.companion = {
      ...mocks.companion,
      current_stage: 1,
      current_xp: 14,
      core_element: "fire",
      current_image_url: "/companion-presets/fox/t1_youth/normal/fox__t1_youth__normal__fire.png",
      preset_id: "fox",
      spirit_animal: "Fox",
      cached_creature_name: "Nova",
    };

    render(<CompanionDisplay />);

    expect(await screen.findByText("Nova")).toBeInTheDocument();
    expect(screen.queryByText("Ember Egg")).not.toBeInTheDocument();
    expect(screen.getByTestId("companion-visual-stage")).toHaveTextContent("Hatchling");
    expect(screen.getByTestId("companion-level-chip")).toHaveTextContent("Level 1");
    expect(screen.getByText(/XP to Level 2/)).toBeInTheDocument();
    const image = screen.getByAltText(/hatchling companion at level 1/i);
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute("data-companion-image-fit", "portrait");
  });

  it("shows earned intermediate levels without offering an EVOLVE action", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    mocks.canEvolve = false;
    mocks.companion = {
      ...mocks.companion,
      current_stage: 1,
      current_xp: 39,
      core_element: "fire",
      current_image_url: "/companion-presets/fox/t1_youth/normal/fox__t1_youth__normal__fire.png",
      preset_id: "fox",
      spirit_animal: "Fox",
      cached_creature_name: "Nova",
    };

    render(<CompanionDisplay />);

    expect(await screen.findByText("Nova")).toBeInTheDocument();
    expect(screen.getByTestId("companion-visual-stage")).toHaveTextContent("Hatchling");
    expect(screen.getByTestId("companion-level-chip")).toHaveTextContent("Level 2");
    expect(screen.getByText("Next form at Level 5 • Initiate")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "EVOLVE" })).not.toBeInTheDocument();
  });

  it("keeps the previous companion form while its cinematic reveal is preparing", async () => {
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    mocks.companion = {
      ...mocks.companion,
      current_stage: 5,
      current_xp: 260,
      current_image_url: "https://example.com/stage-5.png",
      cached_creature_name: "Astra",
    };
    mocks.pendingEvolutionReveal = {
      status: "preparing",
      companionId: "companion-1",
      evolutionId: "evo-5",
      previousStage: 4,
      newStage: 5,
      previousImageUrl: "https://example.com/stage-4.png",
      newImageUrl: "https://example.com/stage-5.png",
      animationVideoUrl: null,
      presetId: "phoenix",
      element: "fire",
    };
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValueOnce(null);

    render(<CompanionDisplay />);

    expect(await screen.findByTestId("companion-level-chip")).toHaveTextContent("Level 6");
    const image = screen.getByAltText(/companion at level 6/i);
    expect(image).toHaveAttribute("src", "https://example.com/stage-4.png");
    expect(screen.getByRole("button", { name: "PREPARING..." })).toBeDisabled();
    expect(screen.getByText("Your companion is getting ready for their next chapter. This may take 5-10 Earth minutes. Keep exploring. We’ll notify you when they’re ready.")).toBeInTheDocument();
    expect(resolveCompanionName).not.toHaveBeenCalled();
  });

  it("dispatches a reveal request when the held evolution is ready", async () => {
    mocks.availabilityStatus = "paused";
    mocks.isRegenerating = false;
    mocks.isDormant = false;
    mocks.companion = {
      ...mocks.companion,
      current_stage: 5,
      current_xp: 260,
      current_image_url: "https://example.com/stage-5.png",
    };
    mocks.pendingEvolutionReveal = {
      status: "ready",
      companionId: "companion-1",
      evolutionId: "evo-5",
      previousStage: 4,
      newStage: 5,
      previousImageUrl: "https://example.com/stage-4.png",
      newImageUrl: "https://example.com/stage-5.png",
      animationVideoUrl: "https://example.com/evolution.mp4",
      presetId: "phoenix",
      element: "fire",
    };
    vi.mocked(resolveCompanionExpressiveAssetUrl).mockReturnValueOnce(null);
    const dispatchSpy = vi.spyOn(window, "dispatchEvent");

    render(<CompanionDisplay />);

    fireEvent.click(await screen.findByRole("button", { name: "REVEAL" }));

    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: COMPANION_EVOLUTION_REVEAL_REQUESTED_EVENT,
        detail: {
          companionId: "companion-1",
          stage: 5,
        },
      }),
    );
    dispatchSpy.mockRestore();
  });

  it("shows max-level progression and final visual stage consistently", async () => {
    mocks.companion = {
      ...mocks.companion,
      current_stage: 100,
      current_xp: 38000,
    };

    render(<CompanionDisplay />);

    expect(await screen.findByText("Nova")).toBeInTheDocument();
    expect(screen.getByTestId("companion-visual-stage")).toHaveTextContent("Ascended");
    expect(screen.getByTestId("companion-level-chip")).toHaveTextContent("Level 100");
    expect(screen.getByText("Level 100 maxed")).toBeInTheDocument();
  });
});

vi.mock('react-router-dom',()=>({useNavigate:()=>mocks.navigate}));
vi.mock('@/features/storybook/CompanionGrowthPaths',()=>({CompanionGrowthPaths:()=> <p>Optional story direction choices</p>}));
it('offers story direction before claiming an earned evolution and allows cancel',()=>{
 localStorage.clear();mocks.triggerManualEvolution.mockClear();mocks.canEvolve=true;mocks.companion.current_stage=8;mocks.companion.current_xp=1200;mocks.pendingEvolutionReveal=null;mocks.isEvolvingLoading=false;mocks.isRegenerating=false;mocks.availabilityStatus='available';
 render(<CompanionDisplay/>);
 fireEvent.click(screen.getByRole('button',{name:'EVOLVE'}));
 expect(screen.getByText('Your earned evolution')).toBeInTheDocument();
 expect(mocks.triggerManualEvolution).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Keep my current form for now'}));
 expect(screen.queryByText('Your earned evolution')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'EVOLVE'}));
 fireEvent.click(screen.getByRole('button',{name:'Continue evolution'}));
 expect(mocks.triggerManualEvolution).toHaveBeenCalledOnce();
});
