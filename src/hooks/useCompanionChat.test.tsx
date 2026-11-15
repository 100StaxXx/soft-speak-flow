import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { COMPANION_VOICE_SETTINGS_STORAGE_KEY } from "@/hooks/useCompanionVoiceSettings";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  historyResponse: {
    data: [] as unknown[] | null,
    error: null as unknown,
  },
  trackInteraction: vi.fn(),
  toggleRecording: vi.fn(),
  requestPermission: vi.fn().mockResolvedValue("granted"),
  speakCompanionReply: vi.fn(),
  stopCompanionSpeech: vi.fn(),
  toastError: vi.fn(),
}));

const createHistoryQueryBuilder = () => {
  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(async () => ({
      data: mocks.historyResponse.data,
      error: mocks.historyResponse.error,
    })),
  };

  return builder;
};

vi.mock("@/components/ui/sonner", () => ({
  toast: {
    error: mocks.toastError,
  },
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
  }),
}));

vi.mock("@/hooks/useCompanion", () => ({
  useCompanion: () => ({
    companion: { id: "companion-1" },
  }),
}));

vi.mock("@/hooks/useCompanionDialogue", () => ({
  useCompanionDialogue: () => ({
    greeting: "What would you like to plan?",
    voiceStyle: "streetwise",
  }),
}));

vi.mock("@/hooks/useAIInteractionTracker", () => ({
  useAIInteractionTracker: () => ({
    trackInteraction: mocks.trackInteraction,
  }),
}));

vi.mock("@/hooks/useVoiceInput", () => ({
  useVoiceInput: () => ({
    isRecording: false,
    isAutoStopping: false,
    isSupported: true,
    permissionStatus: "prompt" as const,
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
    toggleRecording: mocks.toggleRecording,
    requestPermission: mocks.requestPermission,
  }),
}));

vi.mock("@/services/companionSpeech", () => ({
  speakCompanionReply: mocks.speakCompanionReply,
  stopCompanionSpeech: mocks.stopCompanionSpeech,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table !== "companion_chats") {
        throw new Error(`Unexpected table ${table}`);
      }

      return createHistoryQueryBuilder();
    },
    functions: {
      invoke: (...args: unknown[]) => mocks.invoke(...args),
    },
  },
}));

import { useCompanionChat } from "./useCompanionChat";

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe("useCompanionChat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.historyResponse.data = [];
    mocks.historyResponse.error = null;
    window.localStorage.removeItem?.(COMPANION_VOICE_SETTINGS_STORAGE_KEY);
    window.localStorage.removeItem?.("companion-chat-spoken-replies-v1");
  });

  it("seeds the greeting when history bootstrap hits a setup-related schema mismatch", async () => {
    mocks.historyResponse.data = null;
    mocks.historyResponse.error = {
      code: "PGRST204",
      message: "Could not find the 'surface' column of 'companion_chats' in the schema cache",
      details: null,
      hint: null,
    };

    const { result } = renderHook(() => useCompanionChat(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.messages[0]?.content).toBe("What would you like to plan?");
    });

    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("shows a rollout-aware error when the companion chat function is missing", async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: {
        name: "FunctionsHttpError",
        message: "Edge Function returned a non-2xx status code",
        context: new Response("", { status: 404 }),
      },
    });

    const { result } = renderHook(() => useCompanionChat(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.messages[0]?.content).toBe("What would you like to plan?");
    });

    await act(async () => {
      await result.current.submitMessage("Talk to me.", "text");
    });

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Planner isn't live in this environment yet. Please try again after the backend is updated.",
      );
    });

    expect(result.current.messages).toHaveLength(3);
  });

  it("syncs shared voice settings across companion chat hook instances", async () => {
    const wrapper = createWrapper();
    const journeys = renderHook(() => useCompanionChat({ enabled: false }), { wrapper });
    const companion = renderHook(() => useCompanionChat({ enabled: false }), { wrapper });

    expect(journeys.result.current.autoplayVoice).toBe(false);
    expect(companion.result.current.autoplayVoice).toBe(false);

    await act(async () => {
      journeys.result.current.setAutoplayVoice(false);
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(companion.result.current.autoplayVoice).toBe(false);
    });

    await act(async () => {
      journeys.result.current.setMuteSpokenReplies(true);
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(companion.result.current.muteSpokenReplies).toBe(true);
    });
  });

  it("can reset into a seeded fallback thread without waiting for history bootstrap", async () => {
    const { result } = renderHook(() => useCompanionChat({ enabled: false }), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      result.current.resetThread({
        sessionId: "fallback-chat-session",
        greetingText: "Picking up where we left off.",
      });
    });

    expect(result.current.sessionId).toBe("fallback-chat-session");
    expect(result.current.messages).toEqual([
      expect.objectContaining({
        role: "assistant",
        content: "Picking up where we left off.",
      }),
    ]);
  });

  it("can hydrate an existing fallback transcript directly", async () => {
    const { result } = renderHook(() => useCompanionChat({ enabled: false }), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      result.current.hydrateThread({
        sessionId: "fallback-chat-session",
        messages: [
          {
            id: "chat-1",
            role: "assistant",
            content: "Let's keep going.",
            createdAt: "2026-04-18T08:00:00.000Z",
          },
          {
            id: "chat-2",
            role: "user",
            content: "I need a calmer plan.",
            createdAt: "2026-04-18T08:00:10.000Z",
            inputMode: "text",
          },
        ],
      });
    });

    expect(result.current.sessionId).toBe("fallback-chat-session");
    expect(result.current.messages).toEqual([
      expect.objectContaining({
        id: "chat-1",
        role: "assistant",
        content: "Let's keep going.",
      }),
      expect.objectContaining({
        id: "chat-2",
        role: "user",
        content: "I need a calmer plan.",
        inputMode: "text",
      }),
    ]);
  });

  it("bootstraps greeting and history when re-enabled after being dormant", async () => {
    mocks.historyResponse.data = [
      {
        id: "hist-1",
        role: "assistant",
        content: "History comes back online.",
        input_mode: null,
        created_at: "2026-04-18T08:00:00.000Z",
      },
    ];

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useCompanionChat({ enabled }),
      {
        initialProps: { enabled: false },
        wrapper: createWrapper(),
      },
    );

    expect(result.current.messages).toEqual([]);

    rerender({ enabled: true });

    await waitFor(() => {
      expect(result.current.messages[0]?.content).toBe(
        "History comes back online.",
      );
    });
  });

  it("preserves externally hydrated fallback chat state when re-enabled", async () => {
    mocks.historyResponse.data = [
      {
        id: "hist-1",
        role: "assistant",
        content: "Older persisted history.",
        input_mode: null,
        created_at: "2026-04-18T07:55:00.000Z",
      },
    ];

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useCompanionChat({ enabled }),
      {
        initialProps: { enabled: false },
        wrapper: createWrapper(),
      },
    );

    await act(async () => {
      result.current.hydrateThread({
        sessionId: "fallback-chat-session",
        messages: [
          {
            id: "chat-1",
            role: "assistant",
            content: "Hydrated fallback thread.",
            createdAt: "2026-04-18T08:00:00.000Z",
          },
        ],
      });
    });

    rerender({ enabled: true });

    await waitFor(() => {
      expect(result.current.sessionId).toBe("fallback-chat-session");
      expect(result.current.messages).toEqual([
        expect.objectContaining({
          id: "chat-1",
          content: "Hydrated fallback thread.",
        }),
      ]);
    });
  });
});
