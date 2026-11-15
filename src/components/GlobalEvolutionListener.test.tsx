import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { markEvolutionPresentedLocally } from "@/lib/evolutionPresentation";
import {
  COMPANION_EVOLUTION_REVEAL_REQUESTED_EVENT,
  COMPANION_HATCH_STARTED_EVENT,
} from "@/lib/companionEvolutionEvents";

const mocks = vi.hoisted(() => {
  const invalidateQueriesMock = vi.fn().mockResolvedValue(undefined);
  const channelMock = vi.fn();
  const removeChannelMock = vi.fn();
  const onMock = vi.fn();
  const subscribeMock = vi.fn();
  const setIsEvolvingLoadingMock = vi.fn();
  const setPendingEvolutionRevealMock = vi.fn();
  const onEvolutionCompleteMock = vi.fn();
  const setEvolutionInProgressMock = vi.fn();
  const loggerWarnMock = vi.fn();
  const loggerErrorMock = vi.fn();
  const loggerDebugMock = vi.fn();
  const companionEvolutionPropsMock = vi.fn();
  const toastInfoMock = vi.fn();
  const toastErrorMock = vi.fn();
  const rpcMock = vi.fn();
  const bundleReadyMock = vi.fn().mockResolvedValue(true);
  const companionMemoriesInsertMock = vi.fn();
  const queryClientMock = { invalidateQueries: invalidateQueriesMock, setQueryData: vi.fn() };
  const checkCompanionAchievementsMock = vi.fn().mockResolvedValue(undefined);
  const userMock = { id: "user-1" };
  const refreshConnectionMock = vi.fn();
  const state = {
    callback: null as
      | null
      | ((payload: Record<string, unknown>) => void | Promise<void>),
    jobCallback: null as
      | null
      | ((payload: Record<string, unknown>) => void | Promise<void>),
    animationJobCallback: null as
      | null
      | ((payload: Record<string, unknown>) => void | Promise<void>),
    mentorId: null as string | null,
    mentorLookup: null as
      | null
      | (() => Promise<{ data: unknown; error: unknown }>),
    pendingEvolutionReveal: null as null | Record<string, unknown>,
    userCompanionLookup: null as null | Record<string, unknown>,
    userCompanionError: null as null | { message: string },
    userCompanionRead: null as null | (() => Promise<{ data: unknown; error: unknown }>),
  };
  const setPendingEvolutionReveal = (next: unknown) => {
    state.pendingEvolutionReveal =
      typeof next === "function"
        ? next(state.pendingEvolutionReveal)
        : next;
    setPendingEvolutionRevealMock(state.pendingEvolutionReveal);
  };
  const evolutionStageReads: number[] = [];
  const companionEvolutionLookupResponses: Array<{
    data: unknown;
    error: unknown;
  }> = [];
  const animationJobLookupResponses: Array<{ data: unknown; error: unknown }> =
    [];
  const evolutionJobLookupResponses: Array<{ data: unknown; error: unknown }> =
    [];
  const functionsInvokeMock = vi.fn();

  return {
    invalidateQueriesMock,
    channelMock,
    removeChannelMock,
    onMock,
    subscribeMock,
    setIsEvolvingLoadingMock,
    setPendingEvolutionRevealMock,
    onEvolutionCompleteMock,
    setEvolutionInProgressMock,
    loggerWarnMock,
    loggerErrorMock,
    loggerDebugMock,
    companionEvolutionPropsMock,
    toastInfoMock,
    toastErrorMock,
    rpcMock,
    bundleReadyMock,
    companionMemoriesInsertMock,
    queryClientMock,
    checkCompanionAchievementsMock,
    userMock,
    refreshConnectionMock,
    setPendingEvolutionReveal,
    functionsInvokeMock,
    state,
    evolutionStageReads,
    companionEvolutionLookupResponses,
    animationJobLookupResponses,
    evolutionJobLookupResponses,
  };
});

vi.mock("@/services/evolutionRevealBundle", () => ({ isEvolutionRevealBundleReady: mocks.bundleReadyMock }));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => mocks.queryClientMock,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mocks.userMock,
  }),
}));

vi.mock("@/hooks/useAchievements", () => ({
  useAchievements: () => ({
    checkCompanionAchievements: mocks.checkCompanionAchievementsMock,
  }),
}));

vi.mock("@/contexts/MentorConnectionContext", () => ({
  useMentorConnection: () => ({
    mentorId: mocks.state.mentorId,
    status: "ready",
    refreshConnection: mocks.refreshConnectionMock,
  }),
}));

vi.mock("@/contexts/EvolutionContext", () => ({
  useEvolution: () => ({
    setIsEvolvingLoading: mocks.setIsEvolvingLoadingMock,
    pendingEvolutionReveal: mocks.state.pendingEvolutionReveal,
    setPendingEvolutionReveal: mocks.setPendingEvolutionReveal,
    onEvolutionComplete: mocks.onEvolutionCompleteMock,
  }),
}));

vi.mock("@/contexts/CelebrationContext", () => ({
  useCelebration: () => ({
    setEvolutionInProgress: mocks.setEvolutionInProgressMock,
  }),
}));

vi.mock("@/components/CompanionEvolution", () => ({
  CompanionEvolution: (props: {
    isEvolving: boolean;
    previousStage: number;
    newStage: number;
    previousImageUrl: string;
    newImageUrl: string;
    animationVideoUrl?: string | null;
    onAnimationError?: () => void;
    onPlaybackInterrupted?: () => void;
    onComplete?: () => void;
  }) => {
    mocks.companionEvolutionPropsMock(props);
    return props.isEvolving ? (
      <div
        data-testid="companion-evolution"
        data-previous-stage={props.previousStage}
        data-new-stage={props.newStage}
        data-previous-image-url={props.previousImageUrl}
        data-new-image-url={props.newImageUrl}
        data-animation-video-url={props.animationVideoUrl ?? ""}
      >
        <button type="button" onClick={props.onComplete}>
          Complete evolution
        </button>
        <button type="button" onClick={props.onPlaybackInterrupted ?? props.onAnimationError}>
          Fail evolution
        </button>
      </div>
    ) : null;
  },
}));

vi.mock("@/components/ui/sonner", () => ({
  toast: {
    info: mocks.toastInfoMock,
    error: mocks.toastErrorMock,
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    debug: mocks.loggerDebugMock,
    warn: mocks.loggerWarnMock,
    error: mocks.loggerErrorMock,
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: mocks.channelMock,
    removeChannel: mocks.removeChannelMock,
    from: vi.fn((table: string) => {
      if (table === "companion_evolutions") {
        const maybeSingleMock = vi.fn(
          async () =>
            mocks.companionEvolutionLookupResponses.shift() ?? {
              data: {
                id: "evo-1",
                animation_video_url: "https://example.com/evolution.mp4",
                animation_status: "succeeded",
              },
              error: null,
            },
        );

        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn((_column: string, stage: number) => {
                mocks.evolutionStageReads.push(stage);
                return { maybeSingle: maybeSingleMock };
              }),
            })),
          })),
        };
      }

      if (table === "companion_animation_jobs") {
        const maybeSingleMock = vi.fn(
          async () =>
            mocks.animationJobLookupResponses.shift() ?? {
              data: { id: "job-1" },
              error: null,
            },
        );

        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => ({
                  maybeSingle: maybeSingleMock,
                })),
              })),
            })),
          })),
        };
      }

      if (table === "companion_evolution_jobs") {
        const maybeSingleMock = vi.fn(
          async () =>
            mocks.evolutionJobLookupResponses.shift() ?? {
              data: null,
              error: null,
            },
        );

        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(() => ({
                limit: vi.fn(() => ({
                  maybeSingle: maybeSingleMock,
                })),
              })),
            })),
          })),
        };
      }

      if (table === "user_companion") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(() => mocks.state.userCompanionRead?.() ?? Promise.resolve({
                data: mocks.state.userCompanionLookup ?? {
                  core_element: "fire",
                },
                error: mocks.state.userCompanionError,
              })),
            })),
          })),
        };
      }

      if (table === "mentors") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(
                () =>
                  mocks.state.mentorLookup?.() ??
                  Promise.resolve({
                    data: { slug: "atlas" },
                    error: null,
                  }),
              ),
            })),
          })),
        };
      }

      if (table === "companion_memories") {
        return {
          insert: mocks.companionMemoriesInsertMock,
        };
      }

      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      };
    }),
    rpc: mocks.rpcMock,
    functions: {
      invoke: mocks.functionsInvokeMock,
    },
    storage: {
      from: vi.fn(() => ({
        getPublicUrl: vi.fn((path: string) => ({
          data: { publicUrl: `https://assets.example/${path}` },
        })),
      })),
    },
  },
}));

import {
  clearLocalEvolutionPresentationGuardsForTest,
  GlobalEvolutionListener,
} from "./GlobalEvolutionListener";

const renderListener = () =>
  render(
    <MemoryRouter>
      <GlobalEvolutionListener />
    </MemoryRouter>,
  );

const preloadPlayablePendingAnimation = async () => {
  await act(async () => {
    const preloader = screen.queryByTestId("evolution-animation-preloader");
    if (preloader) {
      fireEvent.canPlay(preloader);
    }
    await flushMicrotasks();
  });
  expect(mocks.state.pendingEvolutionReveal).toEqual(
    expect.objectContaining({ status: "ready" }),
  );
  expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();
};

const requestReadyEvolutionReveal = async () => {
  const pending = mocks.state.pendingEvolutionReveal as {
    companionId?: string;
    newStage?: number;
  } | null;
  await act(async () => {
    window.dispatchEvent(
      new CustomEvent(COMPANION_EVOLUTION_REVEAL_REQUESTED_EVENT, {
        detail: {
          companionId: pending?.companionId,
          stage: pending?.newStage,
        },
      }),
    );
  });
};

const openPlayablePendingAnimation = async () => {
  await preloadPlayablePendingAnimation();
  await requestReadyEvolutionReveal();
  expect(screen.getByTestId("companion-evolution")).toBeInTheDocument();
};

const flushMicrotasks = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

const evolutionJobRow = (overrides: Record<string, unknown> = {}) => ({
  id: "evolution-job-1",
  companion_id: "companion-1",
  requested_stage: 5,
  status: "queued",
  retry_count: 0,
  next_retry_at: null,
  requested_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

const evolutionWorkerCalls = () => mocks.functionsInvokeMock.mock.calls.filter(
  ([name]) => name === "process-companion-evolution-job",
);

describe("GlobalEvolutionListener", () => {
  beforeEach(() => {
  mocks.bundleReadyMock.mockResolvedValue(true);
    vi.clearAllMocks();
    mocks.state.callback = null;
    mocks.state.jobCallback = null;
    mocks.state.animationJobCallback = null;
    mocks.state.mentorId = null;
    mocks.state.mentorLookup = null;
    mocks.state.pendingEvolutionReveal = null;
    mocks.state.userCompanionLookup = null;
    mocks.state.userCompanionError = null;
    mocks.state.userCompanionRead = null;
    mocks.userMock.id = "user-1";
    mocks.companionEvolutionLookupResponses.length = 0;
    mocks.evolutionStageReads.length = 0;
    mocks.animationJobLookupResponses.length = 0;
    mocks.evolutionJobLookupResponses.length = 0;
    mocks.rpcMock.mockResolvedValue({ data: [], error: null });
    mocks.companionMemoriesInsertMock.mockResolvedValue({ error: null });
    mocks.functionsInvokeMock.mockResolvedValue({
      data: { status: "processing", jobId: "job-1" },
      error: null,
    });
    clearLocalEvolutionPresentationGuardsForTest();
    try {
      window.localStorage.removeItem(
        "companion-evolution-presented:user-1:evo-1",
      );
      window.localStorage.removeItem(
        "companion-evolution-presented:user-1:evo-5",
      );
      window.localStorage.removeItem(
        "companion-evolution-job-failed:user-1:evolution-job-1",
      );
    } catch {
      // Some test localStorage shims are intentionally partial.
    }

    mocks.onMock.mockImplementation(
      (
        _event: string,
        config: Record<string, unknown>,
        callback: (payload: Record<string, unknown>) => void | Promise<void>,
      ) => {
        if (config.table === "companion_evolution_jobs") {
          mocks.state.jobCallback = callback;
        } else if (config.table === "companion_animation_jobs") {
          mocks.state.animationJobCallback = callback;
        } else {
          mocks.state.callback = callback;
        }
        return {
          subscribe: mocks.subscribeMock,
        };
      },
    );

    mocks.subscribeMock.mockReturnValue({
      unsubscribe: vi.fn(),
    });

    mocks.channelMock.mockReturnValue({
      on: mocks.onMock,
    });
  });

  it("keeps transient pending-reveal hydration network failures out of warning logs", async () => {
    mocks.state.userCompanionError = { message: "TypeError: Load failed" };

    renderListener();

    await waitFor(() => {
      expect(mocks.loggerDebugMock).toHaveBeenCalledWith(
        "Evolution listener: Supabase read temporarily unavailable",
        expect.objectContaining({
          operation: "hydrate-pending-reveal-companion",
          error: "TypeError: Load failed",
        }),
      );
    });
    expect(mocks.loggerWarnMock).not.toHaveBeenCalledWith(
      "Evolution listener: Failed to hydrate pending reveal companion",
      expect.anything(),
    );
  });

  it("retries persisted evolution lookups without warning on transient network failure", async () => {
    vi.useFakeTimers();
    mocks.companionEvolutionLookupResponses.push(
      { data: null, error: { message: "TypeError: Load failed" } },
      { data: null, error: { message: "TypeError: Load failed" } },
      { data: null, error: { message: "TypeError: Load failed" } },
      {
        data: {
          id: "evo-1",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
        },
        error: null,
      },
    );

    try {
      renderListener();

      const callbackPromise =
        mocks.state.callback?.({
          eventType: "UPDATE",
          new: {
            id: "companion-1",
            current_stage: 5,
            current_image_url: "https://example.com/stage-5.png",
          },
          old: {
            id: "companion-1",
            current_stage: 4,
            current_image_url: "https://example.com/stage-4.png",
          },
        }) ?? Promise.resolve();

      await act(async () => {
        await flushMicrotasks();
        await vi.advanceTimersByTimeAsync(225);
      });
      await callbackPromise;

      expect(mocks.loggerWarnMock).not.toHaveBeenCalledWith(
        "Evolution listener: Failed to verify persisted evolution",
        expect.anything(),
      );
      expect(mocks.loggerWarnMock).not.toHaveBeenCalledWith(
        "Evolution listener: Ignoring stage update without persisted evolution row",
        expect.anything(),
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
        await flushMicrotasks();
      });

      await preloadPlayablePendingAnimation();
    expect(mocks.state.pendingEvolutionReveal).toEqual(
        expect.objectContaining({
          status: "ready",
          animationVideoUrl: "https://example.com/evolution.mp4",
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(["queued", "processing"])("does not let a stale %s event disable or kick a ready custom hatch", async (status) => {
    mocks.state.pendingEvolutionReveal = {
      status: "ready", companionId: "companion-1", evolutionId: "evo-1",
      previousStage: 0, newStage: 1,
      previousImageUrl: "https://example.com/egg.png",
      newImageUrl: "https://example.com/hatchling.png",
      animationVideoUrl: "https://example.com/custom-hatch.mp4",
    };
    renderListener();
    await flushMicrotasks();
    mocks.setIsEvolvingLoadingMock.mockClear();

    await act(async () => {
      await mocks.state.jobCallback?.({ new: {
        id: "hatch-job", companion_id: "companion-1",
        requested_stage: 1, status,
      } });
    });

    expect(mocks.setIsEvolvingLoadingMock).not.toHaveBeenCalledWith(true);
    expect(evolutionWorkerCalls()).toHaveLength(0);
    expect(mocks.state.pendingEvolutionReveal?.status).toBe("ready");
    await act(async () => {
      window.dispatchEvent(new CustomEvent(COMPANION_HATCH_STARTED_EVENT, {
        detail: {
          companionId: "companion-1", previousStage: 0, newStage: 1,
          previousImageUrl: "https://example.com/egg.png",
          newImageUrl: "https://example.com/hatchling.png",
        },
      }));
      await flushMicrotasks();
    });
    expect(mocks.state.pendingEvolutionReveal?.status).toBe("ready");
    expect(mocks.setIsEvolvingLoadingMock).not.toHaveBeenCalledWith(true);
    await requestReadyEvolutionReveal();
    expect(screen.getByTestId("companion-evolution")).toHaveAttribute(
      "data-animation-video-url", "https://example.com/custom-hatch.mp4",
    );
  });

  it("replaces the preparing egg placeholder with the persisted hatchling portrait", async () => {
    mocks.state.pendingEvolutionReveal = {
      status: "preparing", companionId: "companion-1",
      previousStage: 0, newStage: 1,
      previousImageUrl: "https://example.com/egg.png",
      newImageUrl: "https://example.com/egg.png", animationVideoUrl: null,
    };
    mocks.state.userCompanionLookup = {
      id: "companion-1", current_stage: 1,
      current_image_url: "https://example.com/hatchling.png",
      initial_image_url: "https://example.com/egg.png",
    };
    mocks.companionEvolutionLookupResponses.push({ data: {
      id: "evo-1", image_url: "https://example.com/hatchling.png",
      animation_status: "succeeded",
      animation_video_url: "https://example.com/custom-hatch.mp4",
      animation_presented_at: null,
    }, error: null });
    renderListener();
    await screen.findByTestId("evolution-animation-preloader");
    await preloadPlayablePendingAnimation();
    await waitFor(() => expect(mocks.state.pendingEvolutionReveal).toEqual(
      expect.objectContaining({ status: "ready", newImageUrl: "https://example.com/hatchling.png" }),
    ));
  });

  it("hydrates an active queued evolution job on mount", async () => {
    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 4,
      current_image_url: "https://example.com/stage-4.png",
      initial_image_url: "https://example.com/egg.png",
      core_element: "fire",
    };
    mocks.evolutionJobLookupResponses.push({
      data: {
        id: "evolution-job-1",
        companion_id: "companion-1",
        requested_stage: 5,
        status: "queued",
        requested_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      error: null,
    });

    renderListener();

    await waitFor(() => {
      expect(mocks.setIsEvolvingLoadingMock).toHaveBeenCalledWith(true);
    });
    expect(mocks.state.pendingEvolutionReveal).toEqual(
      expect.objectContaining({
        status: "preparing",
        companionId: "companion-1",
        previousStage: 4,
        newStage: 5,
        previousImageUrl: "https://example.com/stage-4.png",
      }),
    );
    expect(mocks.functionsInvokeMock).toHaveBeenCalledWith(
      "process-companion-evolution-job",
      { body: { jobId: "evolution-job-1" } },
    );
  });

  it("clears loading and notifies when a queued evolution job fails", async () => {
    renderListener();

    await act(async () => {
      await mocks.state.jobCallback?.({
        eventType: "UPDATE",
        new: {
          id: "evolution-job-1",
          companion_id: "companion-1",
          requested_stage: 5,
          status: "failed",
          error_code: "image_generation_failed",
          error_message: "provider failed",
          requested_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      });
    });

    expect(mocks.setIsEvolvingLoadingMock).toHaveBeenCalledWith(false);
    expect(mocks.toastErrorMock).toHaveBeenCalledWith(
      "Unable to evolve your companion. Please try again.",
    );
  });

  it("honors hydrated retry deadlines across repeated realtime, focus, and polling updates", async () => {
    vi.useFakeTimers();
    const queued = evolutionJobRow({ next_retry_at: new Date(Date.now() + 30_000).toISOString() });
    mocks.state.userCompanionLookup = {
      id: "companion-1", current_stage: 4, current_image_url: "https://example.com/stage-4.png",
    };
    mocks.evolutionJobLookupResponses.push({ data: queued, error: null });
    const listener = renderListener();
    try {
      await act(async () => { await flushMicrotasks(); });
      expect(mocks.state.pendingEvolutionReveal?.status).toBe("preparing");
      await act(async () => {
        for (let i = 0; i < 5; i++) await mocks.state.jobCallback?.({ new: queued });
        mocks.evolutionJobLookupResponses.push({ data: queued, error: null });
        window.dispatchEvent(new Event("focus"));
        await vi.advanceTimersByTimeAsync(29_999);
      });
      expect(evolutionWorkerCalls()).toHaveLength(0);
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      expect(evolutionWorkerCalls()).toEqual([
        ["process-companion-evolution-job", { body: { jobId: "evolution-job-1" } }],
      ]);
      await act(async () => {
        await mocks.state.jobCallback?.({ new: { ...queued, updated_at: new Date().toISOString() } });
        await vi.advanceTimersByTimeAsync(30_000);
      });
      expect(evolutionWorkerCalls()).toHaveLength(1);
    } finally {
      listener.unmount();
      vi.useRealTimers();
    }
  });

  it.each(["rate_limited", "rate_limit_exceeded"])("reports terminal %s as cooldown only once", async (errorCode) => {
    renderListener();
    const failed = evolutionJobRow({ status: "failed", error_code: errorCode });
    await act(async () => {
      await mocks.state.jobCallback?.({ new: failed });
      await mocks.state.jobCallback?.({ new: failed });
    });
    expect(mocks.toastErrorMock).toHaveBeenCalledExactlyOnceWith(
      "Evolution is on cooldown. Please try again in a little while.",
    );
    expect(mocks.setIsEvolvingLoadingMock).toHaveBeenLastCalledWith(false);
    expect(evolutionWorkerCalls()).toHaveLength(0);
  });

  it("reports a queued cooldown without leaving a preparing spinner or kicking early", async () => {
    vi.useFakeTimers();
    const listener = renderListener();
    try {
      const queued = evolutionJobRow({
        error_code: "rate_limit_exceeded",
        next_retry_at: new Date(Date.now() + 60_000).toISOString(),
      });
      await act(async () => {
        await mocks.state.jobCallback?.({ new: queued });
        await mocks.state.jobCallback?.({ new: queued });
        await vi.advanceTimersByTimeAsync(59_999);
      });
      expect(mocks.setIsEvolvingLoadingMock).toHaveBeenLastCalledWith(false);
      expect(mocks.state.pendingEvolutionReveal).toBeNull();
      expect(mocks.toastInfoMock).toHaveBeenCalledExactlyOnceWith(
        "Evolution is on cooldown. We'll try again when the cooldown ends.",
      );
      expect(mocks.toastErrorMock).not.toHaveBeenCalled();
      expect(evolutionWorkerCalls()).toHaveLength(0);
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      expect(evolutionWorkerCalls()).toHaveLength(1);
    } finally {
      listener.unmount();
      vi.useRealTimers();
    }
  });

  it("identifies queued cinema preparation separately from failure and cooldown", async () => {
    mocks.state.userCompanionLookup = {
      id: "companion-1", current_stage: 4, current_image_url: "https://example.com/stage-4.png",
    };
    renderListener();
    const queued = evolutionJobRow({
      error_code: "cinema_event_preparing",
      next_retry_at: new Date(Date.now() + 60_000).toISOString(),
    });
    await act(async () => {
      await mocks.state.jobCallback?.({ new: queued });
      await mocks.state.jobCallback?.({ new: queued });
    });
    expect(mocks.state.pendingEvolutionReveal?.status).toBe("preparing");
    expect(mocks.toastInfoMock).toHaveBeenCalledExactlyOnceWith(
      "Your companion is getting ready for their next chapter. This may take 5-10 Earth minutes. Keep exploring. We’ll notify you when they’re ready.",
    );
    expect(mocks.toastErrorMock).not.toHaveBeenCalled();
    expect(evolutionWorkerCalls()).toHaveLength(0);
  });

  it("does not call terminal cinema preparation a generic failure or promise automatic retries", async () => {
    renderListener();
    await act(async () => {
      await mocks.state.jobCallback?.({ new: evolutionJobRow({
        status: "failed", error_code: "cinema_event_preparing",
      }) });
    });
    expect(mocks.toastInfoMock).toHaveBeenCalledExactlyOnceWith(
      "Your companion is getting ready for their next chapter. This may take 5-10 Earth minutes. Keep exploring. We’ll notify you when they’re ready.",
    );
    expect(mocks.toastErrorMock).not.toHaveBeenCalled();
    expect(evolutionWorkerCalls()).toHaveLength(0);
  });

  it("does not restore preparing state when a companion read completes after job failure", async () => {
    renderListener();
    await act(async () => { await flushMicrotasks(); });
    let resolveRead!: (value: { data: unknown; error: unknown }) => void;
    mocks.state.userCompanionRead = () => new Promise((resolve) => { resolveRead = resolve; });
    const queued = evolutionJobRow();
    let preparing: void | Promise<void>;
    await act(async () => {
      preparing = mocks.state.jobCallback?.({ new: queued });
      await flushMicrotasks();
      await mocks.state.jobCallback?.({ new: { ...queued, status: "failed" } });
      resolveRead({
        data: { id: "companion-1", current_stage: 4, current_image_url: "https://example.com/stage-4.png" },
        error: null,
      });
      await preparing;
    });
    expect(mocks.state.pendingEvolutionReveal).toBeNull();
    expect(mocks.setIsEvolvingLoadingMock).toHaveBeenLastCalledWith(false);
  });

  it.each(["preparing", "ready"])("clears the previous account's %s hatch on account change", async (status) => {
    mocks.state.pendingEvolutionReveal = {
      companionId: "old-companion", previousStage: 0, newStage: 1,
      previousImageUrl: "https://example.com/old-egg.png",
      newImageUrl: "https://example.com/old-hatchling.png", status,
    };
    const listener = renderListener();
    await act(async () => { await flushMicrotasks(); });
    mocks.userMock.id = "fresh-user";
    listener.rerender(<MemoryRouter><GlobalEvolutionListener /></MemoryRouter>);
    await waitFor(() => expect(mocks.state.pendingEvolutionReveal).toBeNull());
    expect(mocks.setIsEvolvingLoadingMock).toHaveBeenLastCalledWith(false);
    expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();
  });

  it.each(["preloading", "playing"])("removes the old account's movie while %s", async (phase) => {
    const listener = renderListener();
    mocks.companionEvolutionLookupResponses.push({data:{
      id:"evo-1",animation_video_url:"https://example.com/hatch.mp4",
      animation_status:"succeeded",animation_presented_at:null,
    },error:null});
    await act(async()=>{await mocks.state.callback?.({eventType:"UPDATE",
      new:{id:"companion-1",current_stage:1,current_image_url:"https://example.com/hatchling.png"},
      old:{id:"companion-1",current_stage:0,current_image_url:"https://example.com/egg.png"},
    });});
    expect(screen.getByTestId("evolution-animation-preloader")).toBeInTheDocument();
    if(phase==="playing")await openPlayablePendingAnimation();
    mocks.userMock.id="fresh-user";
    listener.rerender(<MemoryRouter><GlobalEvolutionListener/></MemoryRouter>);
    await waitFor(()=>expect(mocks.state.pendingEvolutionReveal).toBeNull());
    expect(screen.queryByTestId("evolution-animation-preloader")).not.toBeInTheDocument();
    expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();
  });

  it.each(["unmount", "account change"])("cancels scheduled evolution kicks on %s", async (cleanup) => {
    vi.useFakeTimers();
    const listener = renderListener();
    const oldJobCallback = mocks.state.jobCallback;
    try {
      await act(async () => {
        await mocks.state.jobCallback?.({ new: evolutionJobRow({
          next_retry_at: new Date(Date.now() + 60_000).toISOString(),
        }) });
      });
      if (cleanup === "unmount") listener.unmount();
      else {
        mocks.userMock.id = "user-2";
        listener.rerender(<MemoryRouter><GlobalEvolutionListener /></MemoryRouter>);
      }
      await act(async () => {
        await oldJobCallback?.({ new: evolutionJobRow({ id: "late-old-account-job" }) });
        await vi.advanceTimersByTimeAsync(60_000);
      });
      expect(evolutionWorkerCalls()).toHaveLength(0);
    } finally {
      listener.unmount();
      vi.useRealTimers();
    }
  });

  it("hydrates a missed queued evolution job when the app resumes", async () => {
    renderListener();
    await flushMicrotasks();

    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 4,
      current_image_url: "https://example.com/stage-4.png",
      initial_image_url: "https://example.com/egg.png",
      core_element: "fire",
    };
    mocks.evolutionJobLookupResponses.push({
      data: {
        id: "evolution-job-resume",
        companion_id: "companion-1",
        requested_stage: 5,
        status: "queued",
        requested_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      error: null,
    });
    mocks.functionsInvokeMock.mockClear();

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await flushMicrotasks();
    });

    await waitFor(() => {
      expect(mocks.setIsEvolvingLoadingMock).toHaveBeenCalledWith(true);
    });
    expect(mocks.state.pendingEvolutionReveal).toEqual(
      expect.objectContaining({
        status: "preparing",
        companionId: "companion-1",
        previousStage: 4,
        newStage: 5,
      }),
    );
    expect(mocks.functionsInvokeMock).toHaveBeenCalledWith(
      "process-companion-evolution-job",
      { body: { jobId: "evolution-job-resume" } },
    );
  });

  it("hydrates the ready reveal after an evolution job completes", async () => {
    renderListener();
    await flushMicrotasks();

    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 5,
      current_image_url: "https://example.com/stage-5.png",
      preset_id: "phoenix",
      core_element: "fire",
      initial_image_url: "https://example.com/egg.png",
    };
    mocks.companionEvolutionLookupResponses.push(
      {
        data: {
          id: "evo-5",
          image_url: "https://example.com/stage-5.png",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
          animation_presented_at: null,
        },
        error: null,
      },
      {
        data: {
          image_url: "https://example.com/stage-1.png",
        },
        error: null,
      },
      {
        data: {
          id: "evo-5",
          image_url: "https://example.com/stage-5.png",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
          animation_presented_at: null,
        },
        error: null,
      },
    );

    act(() => {
      void mocks.state.jobCallback?.({
        eventType: "UPDATE",
        new: {
          id: "evolution-job-1",
          companion_id: "companion-1",
          requested_stage: 5,
          status: "succeeded",
          requested_at: new Date().toISOString(),
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      });
    });
    await flushMicrotasks();

    await waitFor(() => {
      expect(
        screen.getByTestId("evolution-animation-preloader"),
      ).toBeInTheDocument();
    });
    await preloadPlayablePendingAnimation();
    expect(mocks.state.pendingEvolutionReveal).toEqual(
      expect.objectContaining({
        status: "ready",
        animationVideoUrl: "https://example.com/evolution.mp4",
      }),
    );
    expect(mocks.toastInfoMock).toHaveBeenCalledWith(
      "Your companion's evolution is ready.",
      expect.objectContaining({
        action: expect.objectContaining({ label: "Reveal" }),
      }),
    );
    await openPlayablePendingAnimation();

    expect(mocks.companionEvolutionPropsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        previousStage: 1,
        newStage: 5,
        previousImageUrl: "https://example.com/stage-1.png",
        newImageUrl: "https://example.com/stage-5.png",
        animationVideoUrl: "https://example.com/evolution.mp4",
      }),
    );
  });

  it("hydrates a completed animation job realtime update into the ready reveal", async () => {
    mocks.state.pendingEvolutionReveal = {
      status: "preparing",
      evolutionId: "evo-5",
      companionId: "companion-1",
      previousStage: 4,
      newStage: 5,
      previousImageUrl: "https://example.com/stage-4.png",
      newImageUrl: "https://example.com/stage-5.png",
      animationVideoUrl: null,
      presetId: "phoenix",
      element: "fire",
    };

    renderListener();
    await flushMicrotasks();

    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 5,
      current_image_url: "https://example.com/stage-5.png",
      preset_id: "phoenix",
      core_element: "fire",
      initial_image_url: "https://example.com/egg.png",
    };
    mocks.companionEvolutionLookupResponses.push(
      {
        data: {
          id: "evo-5",
          image_url: "https://example.com/stage-5.png",
          animation_video_url: "https://example.com/job-ready.mp4",
          animation_status: "succeeded",
          animation_presented_at: null,
        },
        error: null,
      },
      {
        data: {
          image_url: "https://example.com/stage-4.png",
        },
        error: null,
      },
    );

    act(() => {
      void mocks.state.animationJobCallback?.({
        eventType: "UPDATE",
        new: {
          id: "animation-job-1",
          companion_id: "companion-1",
          evolution_id: "evo-5",
          stage: 5,
          status: "succeeded",
          video_url: "https://example.com/job-ready.mp4",
        },
      });
    });
    await act(async () => {
      await flushMicrotasks();
    });

    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({
      queryKey: ["companion"],
    });
    await waitFor(() => {
      const currentSrc = document
        .querySelector("[data-testid='evolution-animation-preloader']")
        ?.getAttribute("src");
      expect(currentSrc).toBe("https://example.com/job-ready.mp4");
    });
    await preloadPlayablePendingAnimation();
    expect(mocks.state.pendingEvolutionReveal).toEqual(
      expect.objectContaining({
        status: "ready",
        companionId: "companion-1",
        evolutionId: "evo-5",
        newStage: 5,
        animationVideoUrl: "https://example.com/job-ready.mp4",
      }),
    );
  });

  it("polls preparing reveals so completed videos recover when realtime is missed", async () => {
    vi.useFakeTimers();
    mocks.state.pendingEvolutionReveal = {
      status: "preparing",
      evolutionId: "evo-5",
      companionId: "companion-1",
      previousStage: 4,
      newStage: 5,
      previousImageUrl: "https://example.com/stage-4.png",
      newImageUrl: "https://example.com/stage-5.png",
      animationVideoUrl: null,
      presetId: "phoenix",
      element: "fire",
    };

    try {
      renderListener();
      await flushMicrotasks();

      mocks.state.userCompanionLookup = {
        id: "companion-1",
        current_stage: 5,
        current_image_url: "https://example.com/stage-5.png",
        preset_id: "phoenix",
        core_element: "fire",
        initial_image_url: "https://example.com/egg.png",
      };
      mocks.companionEvolutionLookupResponses.push(
        {
          data: {
            id: "evo-5",
            image_url: "https://example.com/stage-5.png",
            animation_video_url: "https://example.com/watchdog-ready.mp4",
            animation_status: "succeeded",
            animation_presented_at: null,
          },
          error: null,
        },
        {
          data: {
            image_url: "https://example.com/stage-4.png",
          },
          error: null,
        },
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(15_000);
        await flushMicrotasks();
      });

      await preloadPlayablePendingAnimation();
    expect(mocks.state.pendingEvolutionReveal).toEqual(
        expect.objectContaining({
          status: "ready",
          companionId: "companion-1",
          evolutionId: "evo-5",
          newStage: 5,
          animationVideoUrl: "https://example.com/watchdog-ready.mp4",
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears a preparing reveal when hydration finds terminal animation metadata", async () => {
    const now = new Date().toISOString();
    mocks.state.pendingEvolutionReveal = {
      status: "preparing",
      evolutionId: "evo-5",
      companionId: "companion-1",
      previousStage: 4,
      newStage: 5,
      previousImageUrl: "https://example.com/stage-4.png",
      newImageUrl: "https://example.com/stage-5.png",
      animationVideoUrl: null,
      presetId: "phoenix",
      element: "fire",
    };
    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 5,
      current_image_url: "https://example.com/stage-5.png",
      preset_id: "phoenix",
      core_element: "fire",
      initial_image_url: "https://example.com/egg.png",
    };
    mocks.companionEvolutionLookupResponses.push({
      data: {
        id: "evo-5",
        image_url: "https://example.com/stage-5.png",
        animation_video_url: null,
        animation_status: "failed",
        animation_error_code: "fal_key_missing",
        animation_requested_at: now,
        animation_completed_at: now,
        animation_presented_at: null,
      },
      error: null,
    });

    renderListener();

    await waitFor(() => {
      expect(mocks.state.pendingEvolutionReveal).toBeNull();
    });
    expect(mocks.setIsEvolvingLoadingMock).toHaveBeenLastCalledWith(false);
    expect(
      screen.queryByTestId("evolution-animation-preloader"),
    ).not.toBeInTheDocument();
    expect(mocks.functionsInvokeMock).not.toHaveBeenCalledWith(
      "prewarm-companion-animation",
      expect.anything(),
    );
  });

  it("invalidates companion-derived queries for non-evolution updates without showing the evolution UI", async () => {
    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 1,
          current_image_url: "https://example.com/same-stage.png",
        },
        old: {
          id: "companion-1",
          current_stage: 1,
        },
      });
    });

    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({
      queryKey: ["companion"],
    });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({
      queryKey: ["companion-health"],
    });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({
      queryKey: ["companion-care-signals"],
    });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({
      queryKey: ["current-evolution-card"],
    });
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({
      queryKey: ["evolution-cards"],
    });
    expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();
  });

  it("keeps the evolution flow when companion stage increases", async () => {
    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 5,
          current_image_url: "https://example.com/stage-5.png",
        },
        old: {
          id: "companion-1",
          current_stage: 4,
          current_image_url: "https://example.com/stage-4.png",
        },
      });
    });

    expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();
    expect(mocks.companionMemoriesInsertMock).toHaveBeenCalledTimes(1);
    expect(mocks.companionMemoriesInsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        companion_id: "companion-1",
        memory_context: expect.objectContaining({
          details: expect.objectContaining({
            evolutionId: "evo-1",
            previousLevel: 4,
            level: 5,
          }),
        }),
      }),
    );
    await openPlayablePendingAnimation();

    expect(mocks.setEvolutionInProgressMock).toHaveBeenCalledWith(true);
    expect(mocks.companionEvolutionPropsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        previousStage: 4,
        newStage: 5,
        previousImageUrl: "https://example.com/stage-4.png",
        newImageUrl: "https://example.com/stage-5.png",
        animationVideoUrl: "https://example.com/evolution.mp4",
      }),
    );

    const callsBeforeInterrupt = mocks.functionsInvokeMock.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Fail evolution" }));
    expect(mocks.state.pendingEvolutionReveal).toEqual(expect.objectContaining({status:"ready",animationVideoUrl:"https://example.com/evolution.mp4"}));
    expect(mocks.rpcMock).not.toHaveBeenCalledWith("mark_companion_evolution_animation_presented", expect.anything());
    expect(mocks.onEvolutionCompleteMock).not.toHaveBeenCalled();
    expect(mocks.functionsInvokeMock.mock.calls.length).toBe(callsBeforeInterrupt);
    await act(async () => { window.dispatchEvent(new CustomEvent(COMPANION_EVOLUTION_REVEAL_REQUESTED_EVENT,
      {detail:{companionId:"companion-1",stage:5}})); });
    expect(screen.getByTestId("companion-evolution")).toBeInTheDocument();

    mocks.invalidateQueriesMock.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Complete evolution" }));
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({queryKey:["companion"]});
    expect(mocks.invalidateQueriesMock).toHaveBeenCalledWith({queryKey:["companion-animation-package"]});

    await waitFor(() => {
      expect(mocks.rpcMock).toHaveBeenCalledWith(
        "mark_companion_evolution_animation_presented",
        { p_evolution_id: "evo-1" },
      );
    });
    expect(mocks.queryClientMock.setQueryData).toHaveBeenCalledWith(["companion", "user-1"], expect.any(Function));
    const updateAppearance = mocks.queryClientMock.setQueryData.mock.calls.at(-1)![1];
    const oldAppearance = {id:"companion-1",user_id:"user-1",current_stage:4,current_image_url:"old.png",current_xp:500};
    expect(updateAppearance(oldAppearance)).toMatchObject({current_stage:5,current_image_url:"https://example.com/stage-5.png",current_xp:500});
    const newerAppearance = {...oldAppearance,current_stage:13};
    expect(updateAppearance(newerAppearance)).toBe(newerAppearance);
    const otherAccount = {...oldAppearance,user_id:"other-user"};
    expect(updateAppearance(otherAccount)).toBe(otherAccount);
    expect(mocks.state.pendingEvolutionReveal).toBeNull();
    expect(mocks.onEvolutionCompleteMock).toHaveBeenCalledTimes(1);
  });

  it("removes the hidden preloader when the prepared reveal starts", async () => {
    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 5,
          current_image_url: "https://example.com/stage-5.png",
        },
        old: {
          id: "companion-1",
          current_stage: 4,
          current_image_url: "https://example.com/stage-4.png",
        },
      });
    });

    expect(
      screen.getByTestId("evolution-animation-preloader"),
    ).toBeInTheDocument();

    await preloadPlayablePendingAnimation();
    await requestReadyEvolutionReveal();

    expect(screen.getByTestId("companion-evolution")).toBeInTheDocument();
    expect(
      screen.queryByTestId("evolution-animation-preloader"),
    ).not.toBeInTheDocument();
  });

  it.each(["returned error", "rejected request"])("keeps the watched receipt after a cold restart when marking presented has a %s", async (failureMode) => {
    if (failureMode === "rejected request") {
      mocks.rpcMock.mockRejectedValueOnce(new Error("network down"));
    } else {
      mocks.rpcMock.mockResolvedValueOnce({ data: null, error: { message: "network down" } });
    }
    const firstRender = renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 5,
          current_image_url: "https://example.com/stage-5.png",
        },
        old: {
          id: "companion-1",
          current_stage: 4,
          current_image_url: "https://example.com/stage-4.png",
        },
      });
    });

    await openPlayablePendingAnimation();
    fireEvent.click(screen.getByRole("button", { name: "Complete evolution" }));

    await waitFor(() => {
      expect(mocks.rpcMock).toHaveBeenCalledWith(
        "mark_companion_evolution_animation_presented",
        { p_evolution_id: "evo-1" },
      );
    });

    firstRender.unmount();
    // A cold restart loses the in-memory guard; only the durable receipt remains.
    clearLocalEvolutionPresentationGuardsForTest();
    mocks.state.pendingEvolutionReveal = null;
    mocks.setPendingEvolutionRevealMock.mockClear();
    mocks.toastInfoMock.mockClear();
    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 5,
      current_image_url: "https://example.com/stage-5.png",
      initial_image_url: "https://example.com/egg.png",
      core_element: "fire",
    };
    mocks.companionEvolutionLookupResponses.push(
      {
        data: {
          id: "evo-1",
          image_url: "https://example.com/stage-5.png",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
          animation_presented_at: null,
        },
        error: null,
      },
      {
        data: {
          image_url: "https://example.com/stage-4.png",
        },
        error: null,
      },
      {
        data: {
          id: "evo-1",
          image_url: "https://example.com/stage-5.png",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
          animation_presented_at: null,
        },
        error: null,
      },
    );

    renderListener();

    await waitFor(() => {
      expect(mocks.setPendingEvolutionRevealMock).toHaveBeenLastCalledWith(
        null,
      );
    });
    expect(
      screen.queryByTestId("evolution-animation-preloader"),
    ).not.toBeInTheDocument();
    expect(mocks.toastInfoMock).not.toHaveBeenCalledWith(
      "Your companion's evolution is ready.",
      expect.anything(),
    );
  });

  it("ignores non-boundary stage advances so intermediate levels do not open reveal UI", async () => {
    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 2,
          current_image_url: "https://example.com/stage-2.png",
        },
        old: {
          id: "companion-1",
          current_stage: 1,
          current_image_url: "https://example.com/stage-1.png",
        },
      });
    });

    expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("evolution-animation-preloader"),
    ).not.toBeInTheDocument();
    expect(mocks.setPendingEvolutionRevealMock).not.toHaveBeenCalled();
    expect(mocks.companionEvolutionPropsMock).not.toHaveBeenCalled();
  });

  it("defers the modal after the animation URL is ready and invites the user back to Companion", async () => {
    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 5,
          current_image_url: "https://example.com/stage-5.png",
        },
        old: {
          id: "companion-1",
          current_stage: 4,
          current_image_url: "https://example.com/stage-4.png",
        },
      });
    });

    expect(mocks.state.pendingEvolutionReveal).toEqual(expect.objectContaining({status:"ready"}));
    // Readiness must not wait for a hidden canplay event on iOS.
    await preloadPlayablePendingAnimation();
    expect(mocks.state.pendingEvolutionReveal).toEqual(
      expect.objectContaining({
        status: "ready",
        animationVideoUrl: "https://example.com/evolution.mp4",
      }),
    );
    expect(mocks.toastInfoMock).toHaveBeenCalledWith(
      "Your companion's evolution is ready.",
      expect.objectContaining({
        action: expect.objectContaining({ label: "Reveal" }),
      }),
    );
    expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();

    await requestReadyEvolutionReveal();

    await waitFor(() => {
      expect(screen.getByTestId("companion-evolution")).toBeInTheDocument();
    });
  });

  it("passes ready animation videos from the persisted evolution row into the modal", async () => {
    mocks.companionEvolutionLookupResponses.push({
      data: {
        id: "evo-1",
        animation_video_url: "https://example.com/evolution.mp4",
        animation_status: "succeeded",
      },
      error: null,
    });

    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 5,
          current_image_url: "https://example.com/stage-5.png",
        },
        old: {
          id: "companion-1",
          current_stage: 4,
          current_image_url: "https://example.com/stage-4.png",
        },
      });
    });

    expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();
    expect(screen.getByTestId("evolution-animation-preloader")).toHaveAttribute(
      "src",
      "https://example.com/evolution.mp4",
    );
    await openPlayablePendingAnimation();
    expect(screen.getByTestId("companion-evolution")).toHaveAttribute(
      "data-animation-video-url",
      "https://example.com/evolution.mp4",
    );

    expect(mocks.companionEvolutionPropsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        animationVideoUrl: "https://example.com/evolution.mp4",
      }),
    );
  });

  it("uses the succeeded animation job when the evolution row has not caught up", async () => {
    mocks.companionEvolutionLookupResponses.push({
      data: {
        id: "evo-1",
        animation_video_url: null,
        animation_status: "queued",
        animation_presented_at: null,
      },
      error: null,
    });
    mocks.animationJobLookupResponses.push({
      data: {
        status: "succeeded",
        video_url: "https://example.com/job-evolution.mp4",
        completed_at: "2026-05-03T12:03:00.000Z",
      },
      error: null,
    });

    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 5,
          current_image_url: "https://example.com/stage-5.png",
        },
        old: {
          id: "companion-1",
          current_stage: 4,
          current_image_url: "https://example.com/stage-4.png",
        },
      });
    });

    expect(screen.getByTestId("evolution-animation-preloader")).toHaveAttribute(
      "src",
      "https://example.com/job-evolution.mp4",
    );
    await openPlayablePendingAnimation();
    expect(screen.getByTestId("companion-evolution")).toHaveAttribute(
      "data-animation-video-url",
      "https://example.com/job-evolution.mp4",
    );
  });

  it("waits for queued animation jobs before opening the modal", async () => {
    vi.useFakeTimers();
    mocks.companionEvolutionLookupResponses.push(
      {
        data: {
          id: "evo-1",
          animation_video_url: null,
          animation_status: "queued",
        },
        error: null,
      },
      {
        data: {
          id: "evo-1",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
        },
        error: null,
      },
    );
    mocks.animationJobLookupResponses.push({
      data: { id: "job-1" },
      error: null,
    });

    try {
      renderListener();

      const callbackPromise =
        mocks.state.callback?.({
          eventType: "UPDATE",
          new: {
            id: "companion-1",
            current_stage: 5,
            current_image_url: "https://example.com/stage-5.png",
          },
          old: {
            id: "companion-1",
            current_stage: 4,
            current_image_url: "https://example.com/stage-4.png",
          },
        }) ?? Promise.resolve();

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
      expect(mocks.functionsInvokeMock).toHaveBeenCalledWith(
        "prewarm-companion-animation",
        {
          body: {
            companionId: "companion-1",
            stage: 5,
            force: false,
            reason: "status_queued",
          },
        },
      );
      await act(async () => {
        await flushMicrotasks();
      });

      await act(async () => {
        vi.runOnlyPendingTimers();
        await flushMicrotasks();
        vi.runOnlyPendingTimers();
        await flushMicrotasks();
      });
      void callbackPromise;

      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
      await openPlayablePendingAnimation();

      expect(screen.getByTestId("companion-evolution")).toHaveAttribute(
        "data-animation-video-url",
        "https://example.com/evolution.mp4",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("waits through stale skipped animation metadata while a new Kling job is queued", async () => {
    vi.useFakeTimers();
    const staleTimestamp = new Date(Date.now() - 60_000).toISOString();
    mocks.companionEvolutionLookupResponses.push(
      {
        data: {
          id: "evo-1",
          animation_video_url: null,
          animation_status: "skipped",
          animation_requested_at: staleTimestamp,
          animation_completed_at: staleTimestamp,
        },
        error: null,
      },
      {
        data: {
          id: "evo-1",
          animation_video_url: null,
          animation_status: "queued",
          animation_requested_at: new Date(Date.now()).toISOString(),
          animation_completed_at: null,
        },
        error: null,
      },
      {
        data: {
          id: "evo-1",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
          animation_requested_at: new Date(Date.now()).toISOString(),
          animation_completed_at: new Date(Date.now() + 1_000).toISOString(),
        },
        error: null,
      },
    );
    mocks.animationJobLookupResponses.push({
      data: { id: "job-1" },
      error: null,
    });

    try {
      renderListener();

      const callbackPromise =
        mocks.state.callback?.({
          eventType: "UPDATE",
          new: {
            id: "companion-1",
            current_stage: 5,
            current_image_url: "https://example.com/stage-5.png",
          },
          old: {
            id: "companion-1",
            current_stage: 4,
            current_image_url: "https://example.com/stage-4.png",
          },
        }) ?? Promise.resolve();

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
      expect(mocks.functionsInvokeMock).not.toHaveBeenCalled();
      await act(async () => {
        await flushMicrotasks();
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
        await flushMicrotasks();
      });
      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
      expect(mocks.functionsInvokeMock).toHaveBeenCalledWith(
        "prewarm-companion-animation",
        {
          body: {
            companionId: "companion-1",
            stage: 5,
            force: false,
            reason: "status_queued",
          },
        },
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
        await flushMicrotasks();
      });
      await callbackPromise;

      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
      await openPlayablePendingAnimation();

      expect(screen.getByTestId("companion-evolution")).toHaveAttribute(
        "data-animation-video-url",
        "https://example.com/evolution.mp4",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps retrying when the evolution row is late, then opens after the MP4 preloads", async () => {
    vi.useFakeTimers();
    mocks.companionEvolutionLookupResponses.push(
      { data: null, error: null },
      { data: null, error: null },
      { data: null, error: null },
      {
        data: {
          id: "evo-1",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
        },
        error: null,
      },
    );

    try {
      renderListener();

      const callbackPromise =
        mocks.state.callback?.({
          eventType: "UPDATE",
          new: {
            id: "companion-1",
            current_stage: 5,
            current_image_url: "https://example.com/stage-5.png",
          },
          old: {
            id: "companion-1",
            current_stage: 4,
            current_image_url: "https://example.com/stage-4.png",
          },
        }) ?? Promise.resolve();

      await act(async () => {
        await flushMicrotasks();
        await vi.advanceTimersByTimeAsync(225);
      });
      await callbackPromise;

      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("evolution-animation-preloader"),
      ).not.toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
        await flushMicrotasks();
      });

      const preloader = screen.getByTestId("evolution-animation-preloader");
      expect(preloader).toHaveAttribute(
        "src",
        "https://example.com/evolution.mp4",
      );

      await openPlayablePendingAnimation();

      expect(screen.getByTestId("companion-evolution")).toHaveAttribute(
        "data-animation-video-url",
        "https://example.com/evolution.mp4",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops retrying after a failed animation retry returns a terminal skipped reason", async () => {
    vi.useFakeTimers();
    mocks.functionsInvokeMock.mockResolvedValueOnce({
      data: { status: "skipped", reason: "fal_key_missing" },
      error: null,
    });
    mocks.companionEvolutionLookupResponses.push(
      {
        data: {
          id: "evo-1",
          animation_video_url: null,
          animation_status: "failed",
        },
        error: null,
      },
      {
        data: {
          id: "evo-1",
          animation_video_url: "https://example.com/recovered-evolution.mp4",
          animation_status: "succeeded",
        },
        error: null,
      },
    );

    try {
      renderListener();

      const callbackPromise =
        mocks.state.callback?.({
          eventType: "UPDATE",
          new: {
            id: "companion-1",
            current_stage: 5,
            current_image_url: "https://example.com/stage-5.png",
          },
          old: {
            id: "companion-1",
            current_stage: 4,
            current_image_url: "https://example.com/stage-4.png",
          },
        }) ?? Promise.resolve();

      await act(async () => {
        await flushMicrotasks();
        await callbackPromise;
      });

      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("evolution-animation-preloader"),
      ).not.toBeInTheDocument();
      expect(mocks.state.pendingEvolutionReveal).toBeNull();
      expect(mocks.rpcMock).not.toHaveBeenCalledWith(
        "mark_companion_evolution_animation_presented",
        { p_evolution_id: "evo-1" },
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
        await flushMicrotasks();
      });

      expect(mocks.functionsInvokeMock).toHaveBeenCalledTimes(1);
      expect(
        screen.queryByTestId("evolution-animation-preloader"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
      expect(mocks.setIsEvolvingLoadingMock).toHaveBeenLastCalledWith(
        false,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("settles non-retryable skipped animation rows without retrying forever", async () => {
    const now = new Date().toISOString();
    mocks.companionEvolutionLookupResponses.push({
      data: {
        id: "evo-5",
        image_url: "https://example.com/stage-5.png",
        animation_video_url: null,
        animation_status: "skipped",
        animation_error_code: "image_unchanged",
        animation_requested_at: now,
        animation_completed_at: now,
        animation_presented_at: null,
      },
      error: null,
    });

    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 5,
          current_image_url: "https://example.com/stage-5.png",
        },
        old: {
          id: "companion-1",
          current_stage: 4,
          current_image_url: "https://example.com/stage-4.png",
        },
      });
      await flushMicrotasks();
    });

    expect(mocks.functionsInvokeMock).not.toHaveBeenCalledWith(
      "prewarm-companion-animation",
      expect.anything(),
    );
    expect(screen.queryByTestId("companion-evolution")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("evolution-animation-preloader"),
    ).not.toBeInTheDocument();
    expect(mocks.state.pendingEvolutionReveal).toBeNull();
    expect(mocks.rpcMock).not.toHaveBeenCalledWith(
      "mark_companion_evolution_animation_presented",
      { p_evolution_id: "evo-5" },
    );
    expect(mocks.setIsEvolvingLoadingMock).toHaveBeenLastCalledWith(false);
  });

  it("starts the first hatch animation from a local hatch event", async () => {
    renderListener();

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(COMPANION_HATCH_STARTED_EVENT, {
          detail: {
            companionId: "companion-1",
            previousStage: 0,
            newStage: 1,
            previousImageUrl: "https://example.com/egg.png",
            newImageUrl: "https://example.com/hatchling.png",
            element: "fire",
          },
        }),
      );
    });

    await openPlayablePendingAnimation();

    expect(mocks.setEvolutionInProgressMock).toHaveBeenCalledTimes(1);
    expect(mocks.companionEvolutionPropsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        previousStage: 0,
        newStage: 1,
        previousImageUrl: "https://example.com/egg.png",
        newImageUrl: "https://example.com/hatchling.png",
      }),
    );
  });

  it("keeps the first hatch reveal preparing until the generated animation is complete", async () => {
    vi.useFakeTimers();
    mocks.companionEvolutionLookupResponses.push(
      {
        data: {
          id: "evo-1",
          animation_video_url: null,
          animation_status: "processing",
          animation_presented_at: null,
        },
        error: null,
      },
      {
        data: {
          id: "evo-1",
          animation_video_url: "https://example.com/hatch-kling.mp4",
          animation_status: "succeeded",
          animation_presented_at: null,
        },
        error: null,
      },
    );

    try {
      renderListener();

      await act(async () => {
        window.dispatchEvent(
          new CustomEvent(COMPANION_HATCH_STARTED_EVENT, {
            detail: {
              companionId: "companion-1",
              previousStage: 0,
              newStage: 1,
              previousImageUrl: "https://example.com/egg.png",
              newImageUrl: "https://example.com/hatchling.png",
              presetId: "fox",
              element: "fire",
            },
          }),
        );
        await flushMicrotasks();
      });

      expect(mocks.state.pendingEvolutionReveal).toEqual(
        expect.objectContaining({
          status: "preparing",
          animationVideoUrl: null,
        }),
      );
      expect(
        screen.queryByTestId("evolution-animation-preloader"),
      ).not.toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(2_000);
        await flushMicrotasks();
      });

      expect(
        screen.getByTestId("evolution-animation-preloader"),
      ).toHaveAttribute("src", "https://example.com/hatch-kling.mp4");
      await openPlayablePendingAnimation();

      expect(screen.getByTestId("companion-evolution")).toHaveAttribute(
        "data-animation-video-url",
        "https://example.com/hatch-kling.mp4",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the hatch overlay without waiting for mentor lookup", async () => {
    mocks.state.mentorId = "mentor-1";
    mocks.state.mentorLookup = () => new Promise(() => {});

    renderListener();

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(COMPANION_HATCH_STARTED_EVENT, {
          detail: {
            companionId: "companion-1",
            previousStage: 0,
            newStage: 1,
            previousImageUrl: "https://example.com/egg.png",
            newImageUrl: "https://example.com/hatchling.png",
            element: "fire",
          },
        }),
      );
    });

    await openPlayablePendingAnimation();

    expect(mocks.companionEvolutionPropsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        previousStage: 0,
        newStage: 1,
        previousImageUrl: "https://example.com/egg.png",
        newImageUrl: "https://example.com/hatchling.png",
      }),
    );
  });

  it("dedupes the realtime 0 to 1 update after a local hatch start", async () => {
    renderListener();

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(COMPANION_HATCH_STARTED_EVENT, {
          detail: {
            companionId: "companion-1",
            previousStage: 0,
            newStage: 1,
            previousImageUrl: "https://example.com/egg.png",
            newImageUrl: "https://example.com/hatchling.png",
            element: "fire",
          },
        }),
      );
    });

    await openPlayablePendingAnimation();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 1,
          current_image_url: "https://example.com/hatchling.png",
          core_element: "fire",
          preset_id: "dragon",
        },
        old: {
          id: "companion-1",
          current_stage: 0,
          current_image_url: "https://example.com/egg.png",
          core_element: "fire",
          preset_id: "dragon",
        },
      });
    });

    expect(mocks.setEvolutionInProgressMock).toHaveBeenCalledTimes(1);
    expect(mocks.companionEvolutionPropsMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        previousStage: 0,
        newStage: 1,
        previousImageUrl: "https://example.com/egg.png",
        newImageUrl: "https://example.com/hatchling.png",
      }),
    );
  });

  it("clears a stale ready hatch when the persisted movie was already viewed", async () => {
    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 1,
      current_image_url: "https://example.com/hatchling.png",
      preset_id: "dragon",
      core_element: "fire",
      initial_image_url: "https://example.com/egg.png",
    };
    mocks.state.pendingEvolutionReveal = {
      companionId: "companion-1",
      evolutionId: "evo-1",
      status: "ready",
      previousStage: 0,
      newStage: 1,
      previousImageUrl: "https://example.com/egg.png",
      newImageUrl: "https://example.com/hatchling.png",
      animationVideoUrl: "https://example.com/hatch.mp4",
    };
    mocks.companionEvolutionLookupResponses.push({
      data: {
        id: "evo-1",
        image_url: "https://example.com/hatchling.png",
        animation_video_url: "https://example.com/hatch.mp4",
        animation_status: "succeeded",
        animation_presented_at: "2026-10-30T00:59:11Z",
      },
      error: null,
    });

    renderListener();

    await waitFor(() => expect(mocks.state.pendingEvolutionReveal).toBeNull());
    expect(mocks.companionEvolutionPropsMock).not.toHaveBeenCalled();
    expect(mocks.toastInfoMock).not.toHaveBeenCalled();
  });

  it("hydrates an unpresented ready evolution after app reload", async () => {
    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 5,
      current_image_url: "https://example.com/stage-5.png",
      preset_id: "phoenix",
      core_element: "fire",
      initial_image_url: "https://example.com/egg.png",
    };
    mocks.companionEvolutionLookupResponses.push(
      {
        data: {
          id: "evo-5",
          image_url: "https://example.com/stage-5.png",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
          animation_presented_at: null,
        },
        error: null,
      },
      {
        data: {
          image_url: "https://example.com/stage-1.png",
        },
        error: null,
      },
      {
        data: {
          id: "evo-5",
          image_url: "https://example.com/stage-5.png",
          animation_video_url: "https://example.com/evolution.mp4",
          animation_status: "succeeded",
          animation_presented_at: null,
        },
        error: null,
      },
    );

    renderListener();

    await waitFor(() => {
      expect(
        screen.getByTestId("evolution-animation-preloader"),
      ).toBeInTheDocument();
    });
    await openPlayablePendingAnimation();

    expect(mocks.companionEvolutionPropsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        previousStage: 1,
        newStage: 5,
        previousImageUrl: "https://example.com/stage-1.png",
        newImageUrl: "https://example.com/stage-5.png",
        animationVideoUrl: "https://example.com/evolution.mp4",
      }),
    );
  });

  it.each([[5, 1], [13, 5], [21, 13]])("resumes form at level %s using the saved previous form at level %s", async (stage, previousStage) => {
    mocks.state.userCompanionLookup = {
      id: "companion-1", current_stage: stage,
      current_image_url: `https://example.com/form-${stage}.png`,
      initial_image_url: "https://example.com/egg.png", core_element: "ice",
    };
    mocks.companionEvolutionLookupResponses.push(
      { data: { id: `evo-${stage}`, image_url: `https://example.com/form-${stage}.png`,
        animation_video_url: "https://example.com/evolution.mp4", animation_status: "succeeded",
        animation_presented_at: null }, error: null },
      { data: { image_url: `https://example.com/form-${previousStage}.png` }, error: null },
    );
    renderListener();
    await waitFor(() => expect(screen.getByTestId("evolution-animation-preloader")).toBeInTheDocument());
    await preloadPlayablePendingAnimation();
    expect(mocks.evolutionStageReads.slice(0, 2)).toEqual([stage, previousStage]);
    expect(mocks.state.pendingEvolutionReveal).toMatchObject({
      previousStage, newStage: stage, previousImageUrl: `https://example.com/form-${previousStage}.png`,
    });
    expect(mocks.functionsInvokeMock).not.toHaveBeenCalled();
  });

  it("ignores a late bundle check after the cinematic has already completed", async () => {
    let finishBundle!: (ready: boolean) => void;
    mocks.bundleReadyMock.mockImplementationOnce(() => new Promise<boolean>(resolve => { finishBundle = resolve; }));
    mocks.state.userCompanionLookup = {
      id: "companion-1", current_stage: 1,
      current_image_url: "https://example.com/hatchling.png",
      initial_image_url: "https://example.com/egg.png", core_element: "ice",
    };
    mocks.companionEvolutionLookupResponses.push({ data: {
      id: "evo-1", image_url: "https://example.com/hatchling.png",
      animation_video_url: "https://example.com/hatch.mp4", animation_status: "succeeded",
      animation_presented_at: null,
    }, error: null });
    renderListener();
    await waitFor(() => expect(mocks.bundleReadyMock).toHaveBeenCalled());
    await act(async () => {
      markEvolutionPresentedLocally("user-1", "evo-1");
      finishBundle(true);
      await flushMicrotasks();
    });
    expect(screen.queryByTestId("evolution-animation-preloader")).not.toBeInTheDocument();
    expect(mocks.state.pendingEvolutionReveal).toBeNull();
    expect(mocks.functionsInvokeMock).not.toHaveBeenCalled();
  });

  it("does not hydrate intermediate level rows into a pending reveal", async () => {
    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 2,
      current_image_url: "https://example.com/stage-2.png",
      preset_id: "phoenix",
      core_element: "fire",
      initial_image_url: "https://example.com/egg.png",
    };

    renderListener();

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mocks.setPendingEvolutionRevealMock).not.toHaveBeenCalled();
    expect(
      screen.queryByTestId("evolution-animation-preloader"),
    ).not.toBeInTheDocument();
  });

  it("hydrates fresh null animation rows and requests a prewarm", async () => {
    const evolvedAt = new Date().toISOString();
    const pendingEvolutionRow = {
      id: "evo-5",
      image_url: "https://example.com/stage-5.png",
      evolved_at: evolvedAt,
      animation_video_url: null,
      animation_status: null,
      animation_error_code: null,
      animation_requested_at: null,
      animation_completed_at: null,
      animation_presented_at: null,
    };
    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 5,
      current_image_url: "https://example.com/stage-5.png",
      preset_id: "phoenix",
      core_element: "fire",
      initial_image_url: "https://example.com/egg.png",
    };
    mocks.companionEvolutionLookupResponses.push(
      {
        data: pendingEvolutionRow,
        error: null,
      },
      {
        data: {
          image_url: "https://example.com/stage-4.png",
        },
        error: null,
      },
      {
        data: pendingEvolutionRow,
        error: null,
      },
    );
    mocks.animationJobLookupResponses.push(
      { data: null, error: null },
      { data: null, error: null },
      { data: null, error: null },
    );
    mocks.functionsInvokeMock.mockResolvedValueOnce({
      data: {
        status: "succeeded",
        videoUrl: "https://example.com/recovered-evolution.mp4",
      },
      error: null,
    });

    renderListener();

    await waitFor(() => {
      expect(mocks.functionsInvokeMock).toHaveBeenCalledWith(
        "prewarm-companion-animation",
        {
          body: {
            companionId: "companion-1",
            stage: 5,
            force: true,
            reason: "missing_animation_job",
          },
        },
      );
    });
    await preloadPlayablePendingAnimation();
    expect(mocks.state.pendingEvolutionReveal).toEqual(
      expect.objectContaining({
        status: "ready",
        companionId: "companion-1",
        evolutionId: "evo-5",
        newStage: 5,
        animationVideoUrl: "https://example.com/recovered-evolution.mp4",
      }),
    );
    expect(screen.queryByTestId("evolution-animation-preloader")).not.toBeInTheDocument();
    expect(mocks.state.pendingEvolutionReveal).toEqual(
      expect.objectContaining({
        status: "ready",
        companionId: "companion-1",
        evolutionId: "evo-5",
        newStage: 5,
        animationVideoUrl: "https://example.com/recovered-evolution.mp4",
      }),
    );
  });

  it("does not hydrate old evolution rows that have no animation work", async () => {
    mocks.state.userCompanionLookup = {
      id: "companion-1",
      current_stage: 5,
      current_image_url: "https://example.com/stage-5.png",
      preset_id: "phoenix",
      core_element: "fire",
      initial_image_url: "https://example.com/egg.png",
    };
    mocks.companionEvolutionLookupResponses.push({
      data: {
        id: "evo-5",
        image_url: "https://example.com/stage-5.png",
        animation_video_url: null,
        animation_status: null,
        animation_requested_at: null,
        animation_completed_at: null,
        animation_presented_at: null,
      },
      error: null,
    });

    renderListener();

    await act(async () => {
      await flushMicrotasks();
    });

    expect(mocks.setPendingEvolutionRevealMock).not.toHaveBeenCalled();
    expect(
      screen.queryByTestId("evolution-animation-preloader"),
    ).not.toBeInTheDocument();
    expect(mocks.functionsInvokeMock).not.toHaveBeenCalledWith(
      "prewarm-companion-animation",
      expect.anything(),
    );
  });

  it("ignores raw stage jumps when no persisted evolution row exists", async () => {
    mocks.companionEvolutionLookupResponses.push(
      { data: null, error: null },
      { data: null, error: null },
      { data: null, error: null },
    );

    renderListener();

    await act(async () => {
      await mocks.state.callback?.({
        eventType: "UPDATE",
        new: {
          id: "companion-1",
          current_stage: 5,
          current_image_url: "https://example.com/stage-5.png",
        },
        old: {
          id: "companion-1",
          current_stage: 4,
          current_image_url: "https://example.com/stage-4.png",
        },
      });
    });

    await waitFor(() => {
      expect(
        screen.queryByTestId("companion-evolution"),
      ).not.toBeInTheDocument();
    });

    expect(mocks.setEvolutionInProgressMock).not.toHaveBeenCalledWith(true);
    expect(mocks.loggerWarnMock).toHaveBeenCalledWith(
      "Evolution listener: Ignoring stage update without persisted evolution row",
      expect.objectContaining({
        companionId: "companion-1",
        oldLevel: 4,
        newLevel: 5,
      }),
    );
  });

it("does not preload or announce a reveal before the server confirms the transformation is ready", async () => {
  mocks.bundleReadyMock.mockResolvedValue(false);
  renderListener();
  await act(async () => { await mocks.state.callback?.({eventType:"UPDATE",
    new:{id:"companion-1",current_stage:5,current_image_url:"https://example.com/stage-5.png"},
    old:{id:"companion-1",current_stage:4,current_image_url:"https://example.com/stage-4.png"}}); });
  expect(screen.queryByTestId("evolution-animation-preloader")).not.toBeInTheDocument();
  expect(mocks.state.pendingEvolutionReveal).toEqual(expect.objectContaining({status:"preparing"}));
  expect(mocks.toastInfoMock).not.toHaveBeenCalledWith("Your companion's evolution is ready.", expect.anything());
});

  it.each(["timeout", "error"])("keeps the completed hatch available when hidden preload reports %s", async (reason) => {
    vi.useFakeTimers();
    const listener = renderListener();
    try {
      await act(async () => {
        await mocks.state.callback?.({eventType:"UPDATE",
          new:{id:"companion-1",current_stage:1,current_image_url:"https://example.com/hatchling.png"},
          old:{id:"companion-1",current_stage:0,current_image_url:"https://example.com/egg.png"}});
      });
      expect(mocks.state.pendingEvolutionReveal?.status).toBe("ready");
      const preloader = screen.getByTestId("evolution-animation-preloader");
      if (reason === "error") fireEvent.error(preloader);
      else await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
      expect(mocks.state.pendingEvolutionReveal?.status).toBe("ready");
      expect(screen.queryByTestId("evolution-animation-preloader")).not.toBeInTheDocument();
      expect(mocks.rpcMock).not.toHaveBeenCalledWith("mark_companion_evolution_animation_presented",expect.anything());
      await requestReadyEvolutionReveal();
      expect(screen.getByTestId("companion-evolution")).toBeInTheDocument();
    } finally { listener.unmount(); vi.useRealTimers(); }
  });

});
