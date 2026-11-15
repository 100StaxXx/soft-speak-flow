import { act, cleanup, render, waitFor } from "@testing-library/react";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { companionVideoQueryKey } from "@/lib/companionVideoQueries";
import { CompanionVideoPreparation } from "./CompanionVideoPreparation";
const mocks = vi.hoisted(() => ({
  user: { id: "user-1" },
  companion: { id: "companion-1", current_stage: 1, current_image_url: "portrait-1.png" },
  access: true, request: vi.fn(), prewarm: vi.fn(), portrait: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/hooks/useCompanion", () => ({ useCompanion: () => ({ companion: mocks.companion }), requestCompanionAnimationPrewarm: mocks.prewarm }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: mocks.portrait }; return chain;
} } }));
vi.mock("@/hooks/useAccessState", () => ({ useAccessState: () => ({ accessState: { has_access: mocks.access }, isLoading: false }) }));
vi.mock("@/services/companionWellbeingVideo", () => ({ requestWellbeingClip: mocks.request }));

describe("Global companion video preparation", () => {
  beforeEach(() => {
    vi.clearAllMocks(); mocks.access = true; mocks.user = { id: "user-1" };
    mocks.companion = { id: "companion-1", current_stage: 1, current_image_url: "portrait-1.png" };
    mocks.request.mockResolvedValue({ status: "queued", video_url: null });
    mocks.prewarm.mockResolvedValue({ status: "queued" });
    mocks.portrait.mockResolvedValue({ data: null, error: null });
  });
  afterEach(() => { cleanup(); focusManager.setFocused(undefined); vi.useRealTimers(); });
  const setup = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const content = () => <QueryClientProvider client={client}><CompanionVideoPreparation /></QueryClientProvider>;
    return { ...render(content()), content, client };
  };
  it("prepares all nine clips for existing accounts without a selection", async () => {
    const view = setup();
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(9));
    expect(mocks.request.mock.calls.map(([request]) => request.category)).toEqual(["focus_settle", "focus_idle", "idle_greet", "mind", "body", "soul", "idle_breathe", "idle_look", "idle_rest"]);
    expect(mocks.request.mock.calls.every(([request]) => request.action === "prepare")).toBe(true);
    view.rerender(view.content());
    expect(mocks.request).toHaveBeenCalledTimes(9);
  });
  it("shares each required ready clip immediately even if another preparation request stalls", async () => {
    const ready = { status: "succeeded", video_url: "idle.mp4" };
    mocks.request.mockImplementation(({ category }) => category === "idle_greet" ? Promise.resolve(ready) : new Promise(() => {}));
    const { client } = setup();
    const key = companionVideoQueryKey("user-1", "companion-1", 1, "portrait-1.png", "idle_greet");
    await waitFor(() => expect(client.getQueryData(key)).toEqual(ready));
    expect(client.getQueryData(companionVideoQueryKey("other-user", "companion-1", 1, "portrait-1.png", "idle_greet"))).toBeUndefined();
    expect(mocks.request).toHaveBeenCalledTimes(3);
  });
  it("does not downgrade a ready clip when an older preparation response arrives", async () => {
    let finish: (value: { status: string; video_url: null }) => void = () => {};
    mocks.request.mockImplementation(({ category }) => category === "idle_look"
      ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ status: "queued", video_url: null }));
    const { client } = setup();
    const key = companionVideoQueryKey("user-1", "companion-1", 1, "portrait-1.png", "idle_look");
    const ready = { status: "succeeded", video_url: "ready.mp4" };
    client.setQueryData(key, ready);
    await act(async () => finish({ status: "queued", video_url: null }));
    expect(client.getQueryData(key)).toEqual(ready);
  });
  it.each(["awaiting_portrait", "not_generated"])("resumes %s preparation without a remount or a fifteen-minute wait", async status => {
    vi.useFakeTimers();
    mocks.request.mockResolvedValue({ status, video_url: null });
    setup();
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(mocks.request).toHaveBeenCalledTimes(9);
    mocks.request.mockResolvedValue({ status: "queued", video_url: null });
    await act(async () => { await vi.advanceTimersByTimeAsync(15_100); });
    expect(mocks.request).toHaveBeenCalledTimes(18);
    await act(async () => { await vi.advanceTimersByTimeAsync(45_000); });
    expect(mocks.request).toHaveBeenCalledTimes(18);
    expect(mocks.request.mock.calls.every(([r]) => r.action === "prepare")).toBe(true);
  });
  it("pauses pending preparation in the background and resumes without changing tabs", async () => {
    vi.useFakeTimers();
    focusManager.setFocused(true);
    mocks.request.mockResolvedValue({ status: "awaiting_portrait", video_url: null });
    setup();
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(mocks.request).toHaveBeenCalledTimes(9);
    act(() => focusManager.setFocused(false));
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(mocks.request).toHaveBeenCalledTimes(9);
    mocks.request.mockResolvedValue({ status: "queued", video_url: null });
    act(() => focusManager.setFocused(true));
    await act(async () => { await vi.advanceTimersByTimeAsync(15_100); });
    expect(mocks.request).toHaveBeenCalledTimes(18);
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(mocks.request).toHaveBeenCalledTimes(18);
    expect(mocks.request.mock.calls.every(([request]) => request.action === "prepare")).toBe(true);
  });

  it("recovers a preparation connection failure after backgrounding without retrying provider jobs", async () => {
    vi.useFakeTimers();
    focusManager.setFocused(true);
    mocks.request.mockRejectedValue(new Error("connection interrupted"));
    setup();
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(mocks.request).toHaveBeenCalledTimes(9);
    act(() => focusManager.setFocused(false));
    await act(async () => { await vi.advanceTimersByTimeAsync(65_000); });
    expect(mocks.request).toHaveBeenCalledTimes(9);
    mocks.request.mockResolvedValue({ status: "queued", video_url: null });
    await act(async () => { focusManager.setFocused(true); await vi.advanceTimersByTimeAsync(100); });
    expect(mocks.request).toHaveBeenCalledTimes(18);
    expect(mocks.request.mock.calls.every(([request]) => request.action === "prepare")).toBe(true);
  });

  it("does not automatically retry a failed generation when polling unfinished preparation", async () => {
    vi.useFakeTimers();
    mocks.request.mockResolvedValue({ status: "failed", video_url: null, can_retry: true });
    setup();
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(mocks.request).toHaveBeenCalledTimes(9);
    await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
    expect(mocks.request).toHaveBeenCalledTimes(9);
  });
  it("stops unfinished preparation polling when trial access is lost", async () => {
    vi.useFakeTimers();
    mocks.request.mockResolvedValue({ status: "awaiting_portrait", video_url: null });
    const view = setup();
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    mocks.access = false;
    view.rerender(view.content());
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(mocks.request).toHaveBeenCalledTimes(9);
  });
  it("prepares once per new visual stage, not every XP level", async () => {
    const view = setup();
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(9));
    mocks.companion.current_stage = 2; view.rerender(view.content());
    expect(mocks.request).toHaveBeenCalledTimes(9);
    mocks.companion = { ...mocks.companion, current_stage: 5, current_image_url: "portrait-5.png" };
    view.rerender(view.content());
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(18));
    expect(mocks.request.mock.calls[9][0]).toMatchObject({ stage: 5, sourceImageUrl: "portrait-5.png" });
  });
  it("does not prepare wellbeing clips for an egg or without active access", () => {
    mocks.companion.current_stage = 0;
    const view = setup(); expect(mocks.request).not.toHaveBeenCalled();
    mocks.companion.current_stage = 1; mocks.access = false;
    view.rerender(view.content()); expect(mocks.request).not.toHaveBeenCalled();
  });
  it("prepares hatch and all nine moments during the tutorial from the hatchling portrait, not the egg", async () => {
    mocks.companion.current_stage = 0;
    mocks.portrait.mockResolvedValue({ data: { image_url: "hatchling.png" }, error: null });
    setup();
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(9));
    expect(mocks.prewarm).toHaveBeenCalledWith({ companionId: "companion-1", stage: 1 });
    expect(mocks.request.mock.calls.every(([request]) => request.stage === 1 && request.sourceImageUrl === "hatchling.png")).toBe(true);
  });
  it("stops the old account's optional preparation and cache writes after switching accounts", async () => {
    let release: (value: { status: string; video_url: null }) => void = () => {};
    const pending = new Promise(resolve => { release = resolve; });
    mocks.request.mockImplementation(({ companionId }) => companionId === "companion-1"
      ? pending : Promise.resolve({ status: "queued", video_url: null }));
    const view = setup();
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(3));
    mocks.user = { id: "fresh-user" };
    mocks.companion = { id: "fresh-companion", current_stage: 1, current_image_url: "fresh.png" };
    view.rerender(view.content());
    await waitFor(() => expect(mocks.request.mock.calls.filter(([r]) => r.companionId === "fresh-companion")).toHaveLength(9));
    await act(async () => release({ status: "queued", video_url: null }));
    expect(mocks.request.mock.calls.filter(([r]) => r.companionId === "companion-1")).toHaveLength(3);
    expect(view.client.getQueryData(companionVideoQueryKey("user-1", "companion-1", 1, "portrait-1.png", "idle_greet"))).toBeUndefined();
  });
  it("ignores an old response when the same account returns before it finishes", async () => {
    let release: (value: { status: string; video_url: string }) => void = () => {};
    const pending = new Promise(resolve => { release = resolve; });
    mocks.request.mockReturnValue(pending);
    const view = setup();
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(3));
    view.unmount();
    const current = { status: "succeeded", video_url: "current-ready.mp4" };
    mocks.request.mockResolvedValue(current);
    const resumed = render(view.content());
    const key = companionVideoQueryKey("user-1", "companion-1", 1, "portrait-1.png", "idle_greet");
    await waitFor(() => expect(view.client.getQueryData(key)).toEqual(current));
    await act(async () => release({ status: "succeeded", video_url: "late-old-response.mp4" }));
    expect(view.client.getQueryData(key)).toEqual(current);
    expect(mocks.request).toHaveBeenCalledTimes(12);
    resumed.unmount();
  });
  it("does not continue a departed egg's portrait lookup after its prewarm finishes", async () => {
    let release: (value: { status: string }) => void = () => {};
    mocks.companion.current_stage = 0;
    mocks.prewarm.mockImplementation(() => new Promise(resolve => { release = resolve; }));
    const view = setup();
    await waitFor(() => expect(mocks.prewarm).toHaveBeenCalledTimes(1));
    view.unmount();
    await act(async () => release({ status: "queued" }));
    expect(mocks.portrait).not.toHaveBeenCalled();
    expect(mocks.request).not.toHaveBeenCalled();
  });
  it("resumes the same durable preparation after remount without continuing the abandoned batch", async () => {
    let release: (value: { status: string; video_url: null }) => void = () => {};
    const pending = new Promise(resolve => { release = resolve; });
    mocks.request.mockReturnValue(pending);
    const view = setup();
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(3));
    view.unmount();
    await act(async () => release({ status: "queued", video_url: null }));
    expect(mocks.request).toHaveBeenCalledTimes(3);
    mocks.request.mockResolvedValue({ status: "queued", video_url: null });
    const resumed = render(view.content());
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(12));
    expect(mocks.request.mock.calls.every(([r]) => r.action === "prepare")).toBe(true);
    resumed.unmount();
  });

});
