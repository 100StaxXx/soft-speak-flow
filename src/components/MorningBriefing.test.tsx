import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  navigate: vi.fn(),
  generateBriefing: vi.fn(),
  dismissBriefing: vi.fn(),
  markViewed: vi.fn(),
  refetchBriefing: vi.fn(),
  parseFunctionInvokeError: vi.fn(),
  toUserFacingFunctionError: vi.fn(),
  briefingError: null as Error | null,
  briefing: null as null | {
    id: string;
    viewed_at: string | null;
    dismissed_at: string | null;
    content: string;
    inferred_goals: string[];
    todays_focus: string | null;
    action_prompt: string | null;
  },
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
  };
});

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/hooks/useMentorPersonality", () => ({
  useMentorPersonality: () => ({
    name: "The Sage",
    slug: "sage",
    primary_color: "#000000",
  }),
}));

vi.mock("@/hooks/useMorningBriefing", () => ({
  useMorningBriefing: () => ({
    briefing: mocks.briefing,
    isLoading: false,
    error: mocks.briefingError,
    refetch: mocks.refetchBriefing,
    generateBriefing: {
      mutateAsync: mocks.generateBriefing,
    },
    dismissBriefing: {
      mutateAsync: mocks.dismissBriefing,
    },
    markViewed: {
      mutate: mocks.markViewed,
    },
    isGenerating: false,
  }),
}));

vi.mock("@/utils/supabaseFunctionErrors", () => ({
  parseFunctionInvokeError: mocks.parseFunctionInvokeError,
  toUserFacingFunctionError: mocks.toUserFacingFunctionError,
}));

vi.mock("@/components/MentorAvatar", () => ({
  MentorAvatar: () => <div data-testid="mentor-avatar" />,
}));

import { MorningBriefing } from "./MorningBriefing";

describe("MorningBriefing error handling", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.toast.mockClear();
    mocks.navigate.mockClear();
    mocks.generateBriefing.mockReset();
    mocks.dismissBriefing.mockReset();
    mocks.markViewed.mockReset();
    mocks.refetchBriefing.mockReset();
    mocks.parseFunctionInvokeError.mockReset();
    mocks.toUserFacingFunctionError.mockReset();
    mocks.briefingError = null;
    mocks.briefing = null;
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it.each(["unprepared", "prepared", "collapsed"])("opens the guide portrait from a %s briefing", async (state) => {
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const load = vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    if (state !== "unprepared") mocks.briefing = {
      id: "briefing-1", viewed_at: "today", dismissed_at: state === "collapsed" ? "today" : null,
      content: "One clear step today.", inferred_goals: [], todays_focus: "Clarity", action_prompt: null,
    };
    render(<MorningBriefing />);
    fireEvent.click(screen.getByRole("button", { name: "Expand The Sage" }));
    expect(screen.getByRole("dialog", { name: "The Sage" })).toBeInTheDocument();
    expect(screen.getByLabelText("The Sage animated portrait")).toBeInTheDocument();
    expect(mocks.generateBriefing).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close guide" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    if (state === "collapsed") expect(screen.queryByText("One clear step today.")).toBeNull();
    cleanup(); pause.mockRestore(); play.mockRestore(); load.mockRestore();
  });

  it("shows one persistent error without a duplicate toast", async () => {
    const invokeError = new Error("Edge Function returned a non-2xx status code");
    const parsedError = {
      category: "http",
      isOffline: false,
      backendMessage: "AI service not configured",
    };
    mocks.generateBriefing.mockRejectedValueOnce(invokeError);
    mocks.parseFunctionInvokeError.mockResolvedValueOnce(parsedError);
    mocks.toUserFacingFunctionError.mockReturnValueOnce("AI service not configured");

    render(<MorningBriefing />);

    fireEvent.click(screen.getByRole("button", { name: /prepare my briefing/i }));

    await waitFor(() => {
      expect(mocks.parseFunctionInvokeError).toHaveBeenCalledWith(invokeError);
    });
    expect(mocks.toUserFacingFunctionError).toHaveBeenCalledWith(parsedError, {
      action: "prepare your briefing",
    });
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(screen.getByText("AI service not configured")).toBeInTheDocument();
  });

  it("disables repeated attempts until the server cooldown expires, without a second alert",async()=>{
    vi.useFakeTimers();
    mocks.generateBriefing.mockRejectedValueOnce(new Error('limited'));
    mocks.parseFunctionInvokeError.mockResolvedValueOnce({category:'rate_limit',status:429,retryAfterSeconds:65});
    render(<MorningBriefing/>);
    await act(async()=>fireEvent.click(screen.getByRole('button',{name:/prepare my briefing/i})));
    expect(screen.getByRole('button',{name:/1:05/})).toBeDisabled();
    fireEvent.click(screen.getByRole('button',{name:/1:05/}));
    expect(mocks.generateBriefing).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText(/Your briefing needs a short pause/)).toHaveLength(1);
    expect(mocks.toast).not.toHaveBeenCalled();
    act(()=>vi.advanceTimersByTime(65_000));
    expect(screen.getByRole('button',{name:/prepare my briefing/i})).toBeEnabled();
    cleanup();vi.useRealTimers();
  });
  it("shows a provider quota outage without a retry countdown on the installed client", async () => {
    const actual = await vi.importActual<typeof import("@/utils/supabaseFunctionErrors")>("@/utils/supabaseFunctionErrors");
    const message = "Briefings are unavailable because the generation service needs attention. Waiting or tapping again won't resolve this. Your saved activity is safe.";
    const invokeError = {name:"FunctionsHttpError",context:new Response(JSON.stringify({
      code:"BRIEFING_PROVIDER_QUOTA_UNAVAILABLE",error:message,stage:"provider",failureReason:"provider_quota_exhausted",
    }),{status:503})};
    mocks.generateBriefing.mockRejectedValueOnce(invokeError);
    mocks.parseFunctionInvokeError.mockImplementationOnce(actual.parseFunctionInvokeError);
    mocks.toUserFacingFunctionError.mockImplementationOnce(actual.toUserFacingFunctionError);
    render(<MorningBriefing/>);
    fireEvent.click(screen.getByRole("button",{name:/prepare my briefing/i}));
    await waitFor(()=>expect(screen.getByText(message)).toBeInTheDocument());
    expect(screen.queryByRole("button",{name:/try again in/i})).not.toBeInTheDocument();
    expect(screen.queryByText(/needs a short pause/)).not.toBeInTheDocument();
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(mocks.generateBriefing).toHaveBeenCalledTimes(1);
  });
  it("coalesces taps before the pending state can render",async()=>{
    let resolve!:()=>void;mocks.generateBriefing.mockImplementation(()=>new Promise<void>(r=>{resolve=r;}));
    render(<MorningBriefing/>);const button=screen.getByRole('button',{name:/prepare my briefing/i});
    fireEvent.click(button);fireEvent.click(button);expect(mocks.generateBriefing).toHaveBeenCalledTimes(1);
    await act(async()=>resolve());
  });

  it("shows a persistent load error instead of the generate action", async () => {
    mocks.briefingError = new Error("RLS denied");
    mocks.refetchBriefing.mockResolvedValueOnce({ data: null });

    render(<MorningBriefing />);

    expect(screen.getByText("Couldn't load today's briefing.")).toBeInTheDocument();
    expect(screen.getByText("Please try again before preparing a new briefing.")).toBeInTheDocument();
    expect(screen.queryByText("RLS denied")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /prepare my briefing/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));

    await waitFor(() => {
      expect(mocks.refetchBriefing).toHaveBeenCalled();
    });
  });
});
