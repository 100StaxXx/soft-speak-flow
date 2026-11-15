import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CompanionStatAnalysis } from "./useCompanionStatAnalysis";

const mocks = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  classCompanionMock: vi.fn(),
  characterClass: undefined as string | undefined,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => { const q: any = { select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,abortSignal:()=>q,maybeSingle:()=>mocks.classCompanionMock() }; return q; },
    functions: {
      invoke: (...args: unknown[]) => mocks.invokeMock(...args),
    },
  },
}));

vi.mock("./useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
  }),
}));

vi.mock("./useProfile", () => ({
  useProfile: () => ({
    profile: { timezone: "America/Los_Angeles", onboarding_data: {character_class:mocks.characterClass} },
  }),
}));

import { useCompanionStatAnalysis } from "./useCompanionStatAnalysis";

const baseAnalysis: CompanionStatAnalysis = {
  analysisDate: "2026-04-18",
  timezone: "America/Los_Angeles",
  generatedAt: "2026-04-18T18:30:00.000Z",
  mentor: {
    id: "mentor-1",
    name: "Eli",
    tone: "Supportive and specific",
    avatarUrl: null,
    primaryColor: "#ff7a59",
  },
  companion: {
    id: "companion-1",
    currentStage: 3,
    currentXp: 240,
  },
  activitySnapshot: {
    activityStartDate: "2026-04-12",
    activityEndDate: "2026-04-18",
    provenanceStartDate: "2026-03-20",
    provenanceEndDate: "2026-04-18",
    morningCheckIns: 4,
    eveningReflections: 3,
    habitCompletions: 5,
    onTimeTasks: 2,
    trackedAttributeEvents: 6,
    streakMilestones: 1,
    hardTaskWins: 2,
    recoveryActions: 1,
    healthActions: 2,
    creativeActions: 1,
    relationshipActions: 1,
    epicLinkedCompletions: 1,
    bounceBackDays: 1,
  },
  statProfile: {
    scores: {
      vitality: 420,
      wisdom: 510,
      discipline: 560,
      resolve: 480,
      creativity: 360,
      alignment: 530,
    },
    dominantStat: "discipline",
    secondaryStat: "alignment",
  },
  statNeeds: {
    vitality: { level: "medium", reasons: ["You've been pushing output harder than recovery."] },
    wisdom: { level: "low", reasons: [] },
    discipline: { level: "low", reasons: [] },
    resolve: { level: "low", reasons: [] },
    creativity: { level: "medium", reasons: ["The week could use a little more originality and play."] },
    alignment: { level: "low", reasons: [] },
  },
  cosmiqTitle: {
    title: "The Oathbound Pathfinder",
    rarity: "rare",
    momentum: "steady",
    dominantStat: "discipline",
    secondaryStat: "alignment",
    rebalanceStat: "creativity",
    fusion: true,
    rebalancePath: "Strengthen Creativity to evolve toward The Soulforged Creator.",
    titleStability: "new",
  },
  cosmiqTitleCard: {
    profileKey: "v1::the-oathbound-pathfinder",
    imageUrl: "https://example.com/cosmiq-card.png",
    status: "ready",
    cached: true,
    promptVersion: 1,
  },
  fantasyTitle: {
    title: "The Oathbound Navigator",
    archetype: "Discipline / Alignment",
    explanation: "A Discipline-led adventurer with Alignment close behind, steady enough to guide the party through the ordinary wilds.",
  },
  momentumState: "coasting",
  recentMissInterpretation: "normal_variance",
  narrativeBrief: "You've kept Discipline online, but Vitality wants a little more intentional support.",
  dailyNarrative: "Discipline-heavy day",
  weeklyNarrative: "Discipline is leading lately, with Alignment close behind. Vitality is the clearest rebalance need next.",
  identityBootstrap: "Here's who you've been lately: Discipline has been your clearest trait.",
  strongestRecentDrivers: [
    {
      key: "discipline:habit_complete",
      label: "Habit completions",
      detail: "3 habit completions contributed 12 Discipline in the last 30 days.",
      sourceType: "attribute_event",
      window: "30d",
      count: 3,
      amount: 12,
    },
  ],
  statBreakdowns: [
    {
      attribute: "vitality",
      score: 420,
      band: "Building",
      status: "Building score with no recent tracked boosts yet",
      primaryReasons: ["No recent tracked boosts were found for Vitality, so this score is mostly a long-run snapshot right now."],
      recentDrivers: [],
    },
    {
      attribute: "wisdom",
      score: 510,
      band: "Strong",
      status: "Strong score with recent tracked momentum",
      primaryReasons: ["2 learning awards contributed 16 Wisdom in the last 30 days."],
      recentDrivers: [
        {
          key: "wisdom:habit_complete_learning",
          label: "Learning-linked habits",
          detail: "2 learning awards contributed 16 Wisdom in the last 30 days.",
          sourceType: "attribute_event",
          window: "30d",
          count: 2,
          amount: 16,
        },
      ],
    },
    {
      attribute: "discipline",
      score: 560,
      band: "Strong",
      status: "Strong score with recent tracked momentum",
      primaryReasons: ["3 habit completions awarded 12 Discipline in the last 30 days."],
      recentDrivers: [],
    },
    {
      attribute: "resolve",
      score: 480,
      band: "Building",
      status: "Building score with recent tracked momentum",
      primaryReasons: ["Resolve picked up recent echo gains."],
      recentDrivers: [],
    },
    {
      attribute: "creativity",
      score: 360,
      band: "Building",
      status: "Building score with no recent tracked boosts yet",
      primaryReasons: ["No recent tracked boosts were found for Creativity, so this score is mostly a long-run snapshot right now."],
      recentDrivers: [],
    },
    {
      attribute: "alignment",
      score: 530,
      band: "Strong",
      status: "Strong score with recent tracked momentum",
      primaryReasons: ["4 morning check-ins contributed 24 Alignment in the last 30 days."],
      recentDrivers: [],
    },
  ],
  summary: "Eli sees consistent momentum in your daily rhythm.",
  suggestedAction: "Pair one morning check-in with one on-time task today.",
};

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
};

const createDeferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });

  return { promise, resolve, reject };
};

describe("useCompanionStatAnalysis", () => {
  beforeEach(() => {
    mocks.invokeMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    [403, "Your companion's account setup needs attention. Please contact support if retrying doesn't help."],
    [401, "Your session has expired. Please sign in again and try to analyze your companion's stats."],
    [503, "Our servers are temporarily unavailable. Please try again in a moment."],
  ])("explains analysis HTTP %s without exposing the transport error", async (status, message) => {
    const error = Object.assign(new Error("Edge Function returned a non-2xx status code"), {
      context: new Response(JSON.stringify({ error: "" }), { status }),
    });
    mocks.invokeMock.mockResolvedValue({ data: null, error });
    const { result } = renderHook(() => useCompanionStatAnalysis(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.error).toBe(message));
  });

  it("loads today's cached analysis without forcing regeneration", async () => {
    mocks.invokeMock.mockResolvedValue({
      data: { analysis: baseAnalysis, cached: true },
      error: null,
    });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis).toEqual(baseAnalysis);
    });

    expect(mocks.invokeMock).toHaveBeenCalledWith("generate-companion-stat-analysis", {
      body: { forceRefresh: false },
    });
    expect(result.current.cached).toBe(true);
  });

  it("picks up another device's completed reflection and then stops polling", async () => {
    vi.useFakeTimers();
    mocks.invokeMock
      .mockResolvedValueOnce({ data: { analysis: baseAnalysis, cached: true, isGenerating: true }, error: null })
      .mockResolvedValue({ data: { analysis: { ...baseAnalysis, summary: "A new saved week" }, cached: true, isGenerating: false }, error: null });
    const { result, unmount } = renderHook(() => useCompanionStatAnalysis(), { wrapper: createWrapper() });
    await act(async () => { await vi.waitFor(() => expect(result.current.isGenerating).toBe(true)); });
    expect(result.current.analysis?.summary).toBe(baseAnalysis.summary);
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
    await act(async () => { await vi.waitFor(() => expect(result.current.isGenerating).toBe(false)); });
    expect(result.current.analysis?.summary).toBe("A new saved week");
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(mocks.invokeMock).toHaveBeenCalledTimes(2);
    expect(mocks.invokeMock).toHaveBeenLastCalledWith("generate-companion-stat-analysis", { body: { forceRefresh: false } });
    unmount();
  });

  it("refreshes analysis by forcing regeneration and replaces cached data", async () => {
    mocks.invokeMock
      .mockResolvedValueOnce({
        data: { analysis: baseAnalysis, cached: true },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          analysis: {
            ...baseAnalysis,
            summary: "Eli sees a fresher wave of Discipline momentum today.",
            suggestedAction: "Finish one planned task on time before lunch.",
          },
          cached: false,
        },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis?.summary).toBe(baseAnalysis.summary);
    });

    await act(async () => {
      await result.current.refreshAnalysis();
    });

    await waitFor(() => {
      expect(result.current.analysis?.summary).toBe("Eli sees a fresher wave of Discipline momentum today.");
    });

    expect(mocks.invokeMock).toHaveBeenNthCalledWith(2, "generate-companion-stat-analysis", {
      body: { forceRefresh: true },
    });
    expect(result.current.cached).toBe(false);
  });

  it("force-refreshes once when the cached analysis payload is malformed", async () => {
    mocks.invokeMock
      .mockResolvedValueOnce({
        data: {
          analysis: {
            ...baseAnalysis,
            summary: "",
          },
          cached: true,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { analysis: baseAnalysis, cached: false },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis).toEqual(baseAnalysis);
    });

    expect(mocks.invokeMock).toHaveBeenNthCalledWith(1, "generate-companion-stat-analysis", {
      body: { forceRefresh: false },
    });
    expect(mocks.invokeMock).toHaveBeenNthCalledWith(2, "generate-companion-stat-analysis", {
      body: { forceRefresh: true },
    });
    expect(result.current.cached).toBe(false);
  });

  it("accepts a refreshed payload that omits statNeeds after a malformed cached response", async () => {
    const refreshedAnalysis = { ...baseAnalysis } as Record<string, unknown>;
    delete refreshedAnalysis.statNeeds;

    mocks.invokeMock
      .mockResolvedValueOnce({
        data: {
          analysis: {
            ...baseAnalysis,
            summary: "",
          },
          cached: true,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          analysis: refreshedAnalysis,
          cached: false,
        },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis?.statNeeds).toEqual({
        vitality: { level: "low", reasons: [] },
        wisdom: { level: "low", reasons: [] },
        discipline: { level: "low", reasons: [] },
        resolve: { level: "low", reasons: [] },
        creativity: { level: "low", reasons: [] },
        alignment: { level: "low", reasons: [] },
      });
    });

    expect(mocks.invokeMock).toHaveBeenNthCalledWith(1, "generate-companion-stat-analysis", {
      body: { forceRefresh: false },
    });
    expect(mocks.invokeMock).toHaveBeenNthCalledWith(2, "generate-companion-stat-analysis", {
      body: { forceRefresh: true },
    });
    expect(result.current.error).toBeNull();
    expect(result.current.cached).toBe(false);
  });

  it("accepts legacy analysis payloads that omit newer activity counters", async () => {
    const legacyActivitySnapshot = { ...baseAnalysis.activitySnapshot } as Record<string, unknown>;
    delete legacyActivitySnapshot.hardTaskWins;

    mocks.invokeMock.mockResolvedValue({
      data: {
        analysis: {
          ...baseAnalysis,
          activitySnapshot: legacyActivitySnapshot,
        },
        cached: false,
      },
      error: null,
    });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis?.activitySnapshot.hardTaskWins).toBe(0);
    });

    expect(result.current.error).toBeNull();
  });

  it("accepts legacy analysis payloads that omit statProfile", async () => {
    const legacyAnalysis = { ...baseAnalysis } as Record<string, unknown>;
    delete legacyAnalysis.statProfile;

    mocks.invokeMock.mockResolvedValue({
      data: {
        analysis: legacyAnalysis,
        cached: false,
      },
      error: null,
    });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis?.statProfile).toEqual({
        scores: {
          vitality: 420,
          wisdom: 510,
          discipline: 560,
          resolve: 480,
          creativity: 360,
          alignment: 530,
        },
        dominantStat: "discipline",
        secondaryStat: "alignment",
      });
    });

    expect(result.current.error).toBeNull();
  });

  it("requests Cosmiq title card generation for pending card art and patches the query data", async () => {
    const pendingAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitleCard: {
        profileKey: "v1-the-oathbound-pathfinder",
        imageUrl: null,
        status: "generating",
        cached: false,
        promptVersion: 1,
      },
    };
    const readyCard = {
      profileKey: "v1-the-oathbound-pathfinder",
      imageUrl: "https://example.com/generated-card.png",
      status: "ready",
      cached: false,
      promptVersion: 1,
    };

    mocks.invokeMock
      .mockResolvedValueOnce({
        data: { analysis: pendingAnalysis, cached: false },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { card: readyCard },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBe("https://example.com/generated-card.png");
    });

    expect(mocks.invokeMock).toHaveBeenNthCalledWith(1, "generate-companion-stat-analysis", {
      body: { forceRefresh: false },
    });
    expect(mocks.invokeMock).toHaveBeenNthCalledWith(2, "generate-cosmiq-title-card", {
      body: { analysisDate: "2026-04-18" },
    });
  });

  it("can force-regenerate Cosmiq title card art for a loaded analysis", async () => {
    const refreshedCard = {
      profileKey: "v1::the-oathbound-pathfinder",
      imageUrl: "https://example.com/replacement-card.png",
      status: "ready",
      cached: false,
      promptVersion: 1,
    };

    mocks.invokeMock
      .mockResolvedValueOnce({
        data: { analysis: baseAnalysis, cached: true },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { card: refreshedCard },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBe("https://example.com/cosmiq-card.png");
    });

    await act(async () => {
      await result.current.regenerateTitleCard(result.current.analysis!);
    });

    expect(mocks.invokeMock).toHaveBeenNthCalledWith(2, "generate-cosmiq-title-card", {
      body: { analysisDate: "2026-04-18", forceRefresh: true },
    });
    await waitFor(() => {
      expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBe("https://example.com/replacement-card.png");
    });
  });

  it("can force-regenerate Cosmiq title card art after a diagnostic failure", async () => {
    const failedAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitleCard: {
        profileKey: "v1::the-oathbound-pathfinder",
        imageUrl: null,
        imageUrls: [],
        status: "unavailable",
        cached: false,
        promptVersion: 1,
        failureCode: "retry_limit_reached",
        failureMessage: "Title art retries paused. Tap regenerate to try again.",
        retryable: false,
        lastAttemptAt: "2026-04-18T18:35:00.000Z",
      },
    };
    const refreshedCard = {
      profileKey: "v1::the-oathbound-pathfinder",
      imageUrl: "https://example.com/recovered-card.png",
      status: "ready",
      cached: false,
      promptVersion: 1,
    };

    mocks.invokeMock
      .mockResolvedValueOnce({
        data: { analysis: failedAnalysis, cached: true },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { card: refreshedCard },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.analysis?.cosmiqTitleCard?.failureCode).toBe("retry_limit_reached");
    });

    await act(async () => {
      await result.current.regenerateTitleCard(result.current.analysis!);
    });

    expect(mocks.invokeMock).toHaveBeenNthCalledWith(2, "generate-cosmiq-title-card", {
      body: { analysisDate: "2026-04-18", forceRefresh: true },
    });
    await waitFor(() => {
      expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBe("https://example.com/recovered-card.png");
    });
  });

  it("ignores stale Cosmiq title card responses after the analysis changes", async () => {
    const pendingAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitleCard: {
        profileKey: "v1-old-title-profile",
        imageUrl: null,
        status: "generating",
        cached: false,
        promptVersion: 1,
      },
    };
    const refreshedAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitle: {
        ...baseAnalysis.cosmiqTitle,
        title: "The Reality Weaver",
        dominantStat: "wisdom",
        secondaryStat: "creativity",
      },
      cosmiqTitleCard: {
        profileKey: "v1-new-title-profile",
        imageUrl: "https://example.com/new-card.png",
        status: "ready",
        cached: false,
        promptVersion: 1,
      },
      summary: "Eli sees a fresher wave of Wisdom and Creativity momentum today.",
    };
    const oldReadyCard = {
      profileKey: "v1-old-title-profile",
      imageUrl: "https://example.com/old-card.png",
      status: "ready",
      cached: false,
      promptVersion: 1,
    };
    const titleCardRequest = createDeferred<{
      data: { card: typeof oldReadyCard };
      error: null;
    }>();

    mocks.invokeMock.mockImplementation((
      functionName: string,
      options?: { body?: { forceRefresh?: boolean } },
    ) => {
      if (functionName === "generate-companion-stat-analysis") {
        return Promise.resolve({
          data: {
            analysis: options?.body?.forceRefresh ? refreshedAnalysis : pendingAnalysis,
            cached: false,
          },
          error: null,
        });
      }

      if (functionName === "generate-cosmiq-title-card") {
        return titleCardRequest.promise;
      }

      return Promise.resolve({ data: null, error: new Error(`Unexpected function ${functionName}`) });
    });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mocks.invokeMock).toHaveBeenCalledWith("generate-cosmiq-title-card", {
        body: { analysisDate: "2026-04-18" },
      });
    });

    await act(async () => {
      await result.current.refreshAnalysis();
    });

    await waitFor(() => {
      expect(result.current.analysis?.cosmiqTitleCard?.profileKey).toBe("v1-new-title-profile");
    });

    await act(async () => {
      titleCardRequest.resolve({
        data: { card: oldReadyCard },
        error: null,
      });
      await titleCardRequest.promise;
    });

    expect(result.current.analysis?.cosmiqTitle.title).toBe("The Reality Weaver");
    expect(result.current.analysis?.cosmiqTitleCard?.profileKey).toBe("v1-new-title-profile");
    expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBe("https://example.com/new-card.png");
  });

  it("retries while a shared Cosmiq title card render is still generating", async () => {
    vi.useFakeTimers();

    const pendingAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitleCard: {
        profileKey: "v1-the-oathbound-pathfinder",
        imageUrl: null,
        status: "generating",
        cached: false,
        promptVersion: 1,
      },
    };
    const generatingCard = {
      ...pendingAnalysis.cosmiqTitleCard,
    };
    const readyCard = {
      ...pendingAnalysis.cosmiqTitleCard,
      imageUrl: "https://example.com/generated-card.png",
      status: "ready",
      cached: false,
    };

    mocks.invokeMock
      .mockResolvedValueOnce({
        data: { analysis: pendingAnalysis, cached: false },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { card: generatingCard },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { card: readyCard },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(mocks.invokeMock).toHaveBeenCalledTimes(2);
      });
    });
    expect(result.current.analysis?.cosmiqTitleCard?.status).toBe("generating");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(result.current.analysis?.cosmiqTitleCard?.status).toBe("ready");
      });
    });
    expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBe("https://example.com/generated-card.png");
    expect(mocks.invokeMock).toHaveBeenNthCalledWith(3, "generate-cosmiq-title-card", {
      body: { analysisDate: "2026-04-18" },
    });
  });

  it("retries retryable unavailable Cosmiq title card diagnostics", async () => {
    vi.useFakeTimers();

    const pendingAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitleCard: {
        profileKey: "v1-the-oathbound-pathfinder",
        imageUrl: null,
        imageUrls: [],
        status: "generating",
        cached: false,
        promptVersion: 1,
      },
    };
    const retryableUnavailableCard = {
      ...pendingAnalysis.cosmiqTitleCard,
      status: "unavailable",
      failureCode: "upstream_error",
      failureMessage: "Image API failed. Retrying.",
      retryable: true,
      lastAttemptAt: "2026-04-18T18:35:00.000Z",
    };
    const readyCard = {
      ...pendingAnalysis.cosmiqTitleCard,
      imageUrl: "https://example.com/generated-card.png",
      status: "ready",
      cached: false,
    };

    mocks.invokeMock
      .mockResolvedValueOnce({
        data: { analysis: pendingAnalysis, cached: false },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { card: retryableUnavailableCard },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { card: readyCard },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(result.current.analysis?.cosmiqTitleCard?.failureCode).toBe("upstream_error");
      });
    });
    expect(result.current.analysis?.cosmiqTitleCard?.retryable).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(result.current.analysis?.cosmiqTitleCard?.status).toBe("ready");
      });
    });
    expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBe("https://example.com/generated-card.png");
    expect(mocks.invokeMock).toHaveBeenNthCalledWith(3, "generate-cosmiq-title-card", {
      body: { analysisDate: "2026-04-18" },
    });
  });

  it("does not auto-retry non-retryable unavailable Cosmiq title card diagnostics", async () => {
    vi.useFakeTimers();

    const failedAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitleCard: {
        profileKey: "v1-the-oathbound-pathfinder",
        imageUrl: null,
        imageUrls: [],
        status: "unavailable",
        cached: false,
        promptVersion: 1,
        failureCode: "guardrail_blocked",
        failureMessage: "Art generation is paused by the budget guardrail.",
        retryable: false,
        lastAttemptAt: "2026-04-18T18:35:00.000Z",
      },
    };

    mocks.invokeMock.mockResolvedValueOnce({
      data: { analysis: failedAnalysis, cached: false },
      error: null,
    });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(result.current.analysis?.cosmiqTitleCard?.failureCode).toBe("guardrail_blocked");
      });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(mocks.invokeMock).toHaveBeenCalledTimes(1);
  });

  it("retries Cosmiq title card generation after a failed request", async () => {
    vi.useFakeTimers();

    const pendingAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitleCard: {
        profileKey: "v1-the-oathbound-pathfinder",
        imageUrl: null,
        status: "generating",
        cached: false,
        promptVersion: 1,
      },
    };
    const readyCard = {
      ...pendingAnalysis.cosmiqTitleCard,
      imageUrl: "https://example.com/generated-card.png",
      status: "ready",
      cached: false,
    };

    mocks.invokeMock
      .mockResolvedValueOnce({
        data: { analysis: pendingAnalysis, cached: false },
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: new Error("temporary image generation outage"),
      })
      .mockResolvedValueOnce({
        data: { card: readyCard },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(mocks.invokeMock).toHaveBeenCalledTimes(2);
      });
    });
    expect(result.current.analysis?.cosmiqTitleCard?.status).toBe("generating");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBe("https://example.com/generated-card.png");
      });
    });
    expect(mocks.invokeMock).toHaveBeenNthCalledWith(3, "generate-cosmiq-title-card", {
      body: { analysisDate: "2026-04-18" },
    });
  });

  it("marks Cosmiq title card art unavailable after repeated fetch failures", async () => {
    vi.useFakeTimers();

    const pendingAnalysis: CompanionStatAnalysis = {
      ...baseAnalysis,
      cosmiqTitleCard: {
        profileKey: "v1-the-oathbound-pathfinder",
        imageUrl: null,
        imageUrls: [],
        status: "generating",
        cached: false,
        promptVersion: 1,
      },
    };
    const fetchError = Object.assign(new Error("Failed to fetch"), {
      name: "FunctionsFetchError",
    });

    mocks.invokeMock
      .mockResolvedValueOnce({
        data: { analysis: pendingAnalysis, cached: false },
        error: null,
      })
      .mockResolvedValue({
        data: null,
        error: fetchError,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(mocks.invokeMock).toHaveBeenCalledTimes(2);
      });
    });
    expect(result.current.analysis?.cosmiqTitleCard?.status).toBe("generating");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
      await vi.waitFor(() => {
        expect(mocks.invokeMock).toHaveBeenCalledTimes(3);
      });
    });
    expect(result.current.analysis?.cosmiqTitleCard?.status).toBe("generating");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
      await vi.waitFor(() => {
        expect(mocks.invokeMock).toHaveBeenCalledTimes(4);
      });
    });

    await act(async () => {
      await vi.waitFor(() => {
        expect(result.current.analysis?.cosmiqTitleCard?.status).toBe("unavailable");
      });
    });
    expect(result.current.analysis?.cosmiqTitleCard?.imageUrl).toBeNull();
    expect(result.current.analysis?.cosmiqTitleCard?.imageUrls).toEqual([]);
    expect(result.current.analysis?.cosmiqTitleCard?.failureCode).toBe("client_fetch_failed");
    expect(result.current.analysis?.cosmiqTitleCard?.failureMessage).toBe("Title art request failed. Tap regenerate to try again.");
    expect(result.current.analysis?.cosmiqTitleCard?.retryable).toBe(false);
  });

  it("surfaces an error when cached and refreshed payloads are both malformed", async () => {
    mocks.invokeMock
      .mockResolvedValueOnce({
        data: {
          analysis: {
            ...baseAnalysis,
            summary: "",
          },
          cached: true,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          analysis: {
            ...baseAnalysis,
            suggestedAction: "",
          },
          cached: false,
        },
        error: null,
      });

    const { result } = renderHook(() => useCompanionStatAnalysis({ enabled: true }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.error).toContain("Received malformed refreshed stat analysis data");
    });

    expect(result.current.analysis).toBeNull();
  });
});

it('reflects the chosen class on saved stats without changing scores or requesting a fresh analysis',async()=>{
 mocks.characterClass='mage';
 mocks.classCompanionMock.mockResolvedValue({data:{current_stage:5,current_xp:1000,progression_policy_version:'cosmiq_long_growth_v3'},error:null});
 mocks.invokeMock.mockResolvedValue({data:{analysis:baseAnalysis,cached:true},error:null});
 const {result,rerender,unmount}=renderHook(()=>useCompanionStatAnalysis(),{wrapper:createWrapper()});
 try {
  await waitFor(()=>expect(result.current.analysis?.characterClass).toBe('mage'));
  await waitFor(()=>expect(result.current.analysis?.classProgression).toEqual(expect.objectContaining({level:3,stage:2,companionLevel:5})));
  expect(result.current.analysis?.statBreakdowns).toEqual(baseAnalysis.statBreakdowns);
  expect(result.current.analysis?.analysisDate).toBe(baseAnalysis.analysisDate);
  const count=mocks.invokeMock.mock.calls.filter(call=>call[0]==='generate-companion-stat-analysis').length;
  mocks.characterClass='rogue';rerender();
  expect(result.current.analysis?.characterClass).toBe('rogue');
  expect(mocks.invokeMock.mock.calls.filter(call=>call[0]==='generate-companion-stat-analysis')).toHaveLength(count);
 } finally {unmount();mocks.characterClass=undefined;}
});

it.each([
 {data:null,error:new Error('Read unavailable')},
 {data:{current_stage:5,current_xp:null},error:null},
])('does not fabricate class progress when the companion read fails or is incomplete',async response=>{
 mocks.characterClass='mage';
 mocks.classCompanionMock.mockResolvedValue(response);
 mocks.invokeMock.mockResolvedValue({data:{analysis:baseAnalysis,cached:true},error:null});
 const {result,unmount}=renderHook(()=>useCompanionStatAnalysis(),{wrapper:createWrapper()});
 try {
  await waitFor(()=>expect(result.current.analysis?.classProgressionUnavailable).toBe(true));
  expect(result.current.analysis?.classProgression).toBeUndefined();
  expect(result.current.analysis?.statBreakdowns).toEqual(baseAnalysis.statBreakdowns);
 } finally {unmount();mocks.characterClass=undefined;}
});
