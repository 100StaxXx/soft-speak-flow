import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { companionVideoQueryKey } from "@/lib/companionVideoQueries";
import { CompanionIdleVideos } from "./CompanionIdleVideos";
import { AMBIENT_VIDEO_CATEGORIES, WELLBEING_PROMPT_VERSION } from "@/shared/companionWellbeing";
const mocks = vi.hoisted(() => ({ user: { id: "user-one" } as { id: string } | null, request: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/services/companionWellbeingVideo", () => ({ requestWellbeingClip: mocks.request }));
const props = { companionId: "one", stage: 1, sourceImageUrl: "portrait.png", active: true };
const ready = AMBIENT_VIDEO_CATEGORIES.map((category) => ({ category, clip: {
  status: "succeeded", video_url: `${category}.mp4`, scene_image_url: "scene.jpg", prompt_version: WELLBEING_PROMPT_VERSION,
} }));
const key = (category: typeof AMBIENT_VIDEO_CATEGORIES[number]) => companionVideoQueryKey(mocks.user?.id, "one", 1, "portrait.png", category);
function setup(seed = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (seed) ready.forEach(({ category, clip }) => client.setQueryData(key(category), clip));
  const content = (overrides = {}) => <QueryClientProvider client={client}><CompanionIdleVideos {...props} {...overrides} /></QueryClientProvider>;
  return { ...render(content()), content, client };
}
describe("Generated idle rotation", () => {
  beforeEach(() => {
    mocks.user = { id: "user-one" }; vi.clearAllMocks();
    mocks.request.mockResolvedValue({ status: "queued", video_url: null });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });
  it("rotates through all seven clips without freezing the habitat and preloads the next", async () => {
    vi.useFakeTimers(); const view = setup();
    for (const category of AMBIENT_VIDEO_CATEGORIES) {
      const video = screen.getByLabelText(`${category} companion moment`);
      fireEvent.playing(video);
      fireEvent.ended(video);
      expect(screen.getAllByTestId("wellbeing-video-player").length).toBeGreaterThan(0);
      expect(view.container.querySelector('img')).not.toBeInTheDocument();
      await act(async () => { vi.advanceTimersByTime(2200); });
    }
    expect(screen.getByLabelText("idle_greet companion moment")).toBeInTheDocument();
    fireEvent.playing(screen.getByLabelText("idle_greet companion moment"));
    expect(view.container.querySelector('video[aria-hidden="true"]')).toHaveAttribute("src", "idle_look.mp4");
    expect(mocks.request).not.toHaveBeenCalled();
  });
  it("starts the next clip immediately while keeping the previous decoded scene until ready", async () => {
    vi.useFakeTimers(); setup();
    const first = screen.getByLabelText("idle_greet companion moment");
    fireEvent.playing(first); fireEvent.ended(first);
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(screen.getByLabelText("idle_look companion moment")).toBeInTheDocument();
    expect(first).toBeInTheDocument();
    expect(first).toHaveStyle({opacity:"1"});
    fireEvent.playing(screen.getByLabelText("idle_look companion moment"));
    expect(first).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(350));
    expect(first).not.toBeInTheDocument();
  });
  it("advances even when the surrounding companion UI refreshes during the handoff", async () => {
    vi.useFakeTimers(); const view = setup();
    const first = screen.getByLabelText("idle_greet companion moment");
    fireEvent.playing(first); fireEvent.ended(first);
    for (let tick = 0; tick < 12; tick++) {
      await act(async () => { vi.advanceTimersByTime(250); });
      view.rerender(view.content());
    }
    expect(screen.getByLabelText("idle_look companion moment")).toBeInTheDocument();
  });
  it("keeps the static portrait alone while clips prepare; status reads never generate videos", async () => {
    setup(false);
    await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(7));
    expect(mocks.request.mock.calls.every(([request]) => request.action === "status")).toBe(true);
    expect(screen.queryByTestId("companion-idle-videos")).not.toBeInTheDocument();
  });
  it("recovers a temporary status-read failure without leaving the companion tab", async () => {
    vi.useFakeTimers();
    mocks.request.mockRejectedValue(new Error("temporary network failure"));
    setup(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(mocks.request).toHaveBeenCalledTimes(7);
    mocks.request.mockImplementation(({category}) => Promise.resolve(ready.find(item => item.category === category)!.clip));
    await act(async () => { await vi.advanceTimersByTimeAsync(20_100); });
    expect(screen.getByLabelText("idle_greet companion moment")).toBeInTheDocument();
    expect(mocks.request.mock.calls.every(([request]) => request.action === "status")).toBe(true);
  });
  it.each(["user-one", "new-account"])("primes the first decoded frame for %s without inserting a second still", async (userId) => {
    mocks.user = { id: userId }; vi.useFakeTimers();
    const view = setup();
    const first = screen.getByLabelText("idle_greet companion moment") as HTMLVideoElement;
    let decoded: VideoFrameRequestCallback | undefined;
    first.requestVideoFrameCallback = vi.fn(callback => { decoded = callback; return 1; });
    first.cancelVideoFrameCallback = vi.fn();
    fireEvent.playing(first);
    expect(first).toHaveStyle({opacity:"0"});
    expect(view.container.querySelector('img')).toBeNull();
    act(() => decoded?.(0, {} as VideoFrameCallbackMetadata));
    expect(first).toHaveStyle({opacity:"1"});
    expect(first).toHaveClass("transition-opacity", "duration-300");
    expect(screen.getByTestId("wellbeing-video-player")).toHaveAttribute("data-priming", "true");
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    const plays = vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length;
    act(() => vi.advanceTimersByTime(649));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(plays);
    act(() => vi.advanceTimersByTime(1));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(plays + 1);
    expect(screen.getByLabelText("idle_greet companion moment")).toBe(first);
    expect(first).toHaveStyle({opacity:"1"});
    fireEvent.ended(first);
    act(() => vi.advanceTimersByTime(2200));
    const next=screen.getByLabelText("idle_look companion moment");
    expect(next).toHaveClass("transition-opacity", "duration-300");
    fireEvent.playing(next);
    act(() => vi.advanceTimersByTime(350));
    expect(screen.getByTestId("wellbeing-video-player")).toHaveAttribute("data-priming", "false");
  });
  it("keeps a decoded rest frame if automatic motion is blocked after priming", async () => {
    vi.useFakeTimers(); setup();
    const first=screen.getByLabelText("idle_greet companion moment");
    fireEvent.playing(first);
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new DOMException("Blocked", "NotAllowedError"));
    await act(async()=>{vi.advanceTimersByTime(650);});
    expect(screen.getByLabelText("idle_greet companion moment")).toBe(first);
    expect(first).toHaveStyle({opacity:"1"});
    expect(screen.getAllByTestId("wellbeing-video-player")).toHaveLength(1);
    expect(screen.getByRole("button", {name:"Resume animation"})).toBeInTheDocument();
  });
  it.each(["user-one", "new-account"])("holds decoded frames for %s without a still-image fade", async (userId) => {
    mocks.user = { id: userId };
    vi.useFakeTimers(); setup();
    const first = screen.getByLabelText("idle_greet companion moment");
    fireEvent.playing(first);
    expect(first).toHaveStyle({ opacity: "1" });
    Object.defineProperty(first, "currentTime", { configurable: true, value: 3.9 });
    fireEvent.timeUpdate(first);
    expect(first).toHaveStyle({ opacity: "1" });
    fireEvent.ended(first);
    expect(first).toHaveStyle({ opacity: "1" });
    await act(async () => { vi.advanceTimersByTime(2200); });
    expect(screen.getByLabelText("idle_greet companion moment")).toBe(first);
    expect(first).toHaveStyle({ opacity: "1" });
    const next = screen.getByLabelText("idle_look companion moment");
    let decoded: VideoFrameRequestCallback | undefined;
    Object.defineProperty(next, "requestVideoFrameCallback", { configurable: true,
      value: (callback: VideoFrameRequestCallback) => { decoded = callback; return 1; } });
    Object.defineProperty(next, "cancelVideoFrameCallback", { configurable: true, value: vi.fn() });
    expect(next).toHaveStyle({ opacity: "0" });
    fireEvent.playing(next);
    expect(first).toBeInTheDocument();
    expect(next).toHaveStyle({ opacity: "0" });
    act(() => decoded?.(0, {} as VideoFrameCallbackMetadata));
    expect(next).toHaveStyle({ opacity: "1" });
    expect(first).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(350));
    expect(first).not.toBeInTheDocument();
    expect(screen.getAllByTestId("wellbeing-video-player")).toHaveLength(1);
    expect(mocks.request).not.toHaveBeenCalled();
  });
  it("stops playback when hidden, reduced motion is active, or an activity takes priority", () => {
    const view = setup();
    expect(screen.getByTestId("wellbeing-video-player")).toBeInTheDocument();
    view.rerender(view.content({ active: false }));
    expect(screen.queryByTestId("wellbeing-video-player")).not.toBeInTheDocument();
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  });
  it("does not reuse clips across accounts or new portraits", () => {
    const view = setup();
    view.rerender(view.content({ sourceImageUrl: "new-portrait.png" }));
    expect(screen.queryByTestId("wellbeing-video-player")).not.toBeInTheDocument();
    mocks.user = { id: "other-user" }; view.rerender(view.content());
    expect(screen.queryByTestId("wellbeing-video-player")).not.toBeInTheDocument();
  });
  it("stops when the document backgrounds even before the parent visibility signal updates", () => {
    setup();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    fireEvent(document, new Event("visibilitychange"));
    expect(screen.queryByTestId("wellbeing-video-player")).not.toBeInTheDocument();
  });
  it("plays the first ready clip while other requests are slow or failed, without switching when they finish", async () => {
    let finishFirst: (value: typeof ready[number]["clip"]) => void = () => {};
    mocks.request.mockImplementation(({ category }) => {
      if (category === "idle_greet") return new Promise(resolve => { finishFirst = resolve; });
      if (category === "idle_rest") return Promise.reject(new Error("offline"));
      if (category === "idle_breathe") return new Promise(() => {});
      return Promise.resolve(ready[1].clip);
    });
    setup(false);
    const playing = await screen.findByLabelText("idle_look companion moment");
    fireEvent.playing(playing);
    await act(async () => finishFirst(ready[0].clip));
    await waitFor(() => expect(screen.getByLabelText("idle_look companion moment")).toBe(playing));
    expect(screen.queryByLabelText("idle_greet companion moment")).not.toBeInTheDocument();
    expect(mocks.request).toHaveBeenCalledTimes(7);
  });
  it("keeps a freshly prepared clip when an older pending status arrives", async () => {
    let finish: (value: { status: string; video_url: null }) => void = () => {};
    mocks.request.mockImplementation(({ category }) => category === "idle_look"
      ? new Promise(resolve => { finish = resolve; }) : new Promise(() => {}));
    const view = setup(false);
    act(() => view.client.setQueryData(key("idle_look"), ready[1].clip));
    const playing = await screen.findByLabelText("idle_look companion moment");
    fireEvent.playing(playing);
    await act(async () => finish({ status: "processing", video_url: null }));
    expect(view.client.getQueryData(key("idle_look"))).toEqual(ready[1].clip);
    expect(screen.getByLabelText("idle_look companion moment")).toBe(playing);
  });
  it("gives the first clip bandwidth before preloading the next clip", () => {
    const view = setup();
    expect(view.container.querySelector('video[aria-hidden="true"]')).toBeNull();
    fireEvent.playing(screen.getByLabelText("idle_greet companion moment"));
    expect(view.container.querySelector('video[aria-hidden="true"]')).toHaveAttribute("src", "idle_look.mp4");
  });
  it("does not preload extra video when data saving is enabled", () => {
    Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true } });
    try {
      const view = setup();
      fireEvent.playing(screen.getByLabelText("idle_greet companion moment"));
      expect(view.container.querySelector('video[aria-hidden="true"]')).toBeNull();
    } finally {
      Reflect.deleteProperty(navigator, "connection");
    }
  });
  it("retains the last decoded scene when the replacement fails before decoding", async () => {
    vi.useFakeTimers(); setup();
    const first = screen.getByLabelText("idle_greet companion moment");
    fireEvent.playing(first); fireEvent.ended(first);
    await act(async () => { vi.advanceTimersByTime(1); });
    fireEvent.error(screen.getByLabelText("idle_look companion moment"));
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(first).toBeInTheDocument();
    expect(first).toHaveStyle({ opacity: "1" });
    expect(mocks.request).not.toHaveBeenCalled();
  });
  it("does not expose the portrait when an already decoded clip stalls until timeout", async () => {
    vi.useFakeTimers(); setup();
    const first = screen.getByLabelText("idle_greet companion moment");
    fireEvent.playing(first);
    await act(async () => { vi.advanceTimersByTime(650); });
    await act(async () => { vi.advanceTimersByTime(15_000); });
    expect(first).toBeInTheDocument();
    expect(first).toHaveStyle({ opacity: "1" });
  });
  it("skips a broken clip without producing repeated overlays or paid retries", async () => {
    vi.useFakeTimers(); setup();
    fireEvent.error(screen.getByLabelText("idle_greet companion moment"));
    await act(async () => { vi.advanceTimersByTime(2200); });
    expect(screen.queryByLabelText("idle_greet companion moment")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    expect(mocks.request).not.toHaveBeenCalled();
  });
});
