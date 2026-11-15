import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompanionForegroundVideo } from "./CompanionForegroundVideo";
import { FROSTWING_PILOT_PORTRAIT, getCompanionForegroundClip, videoFrameHasAlpha } from "@/shared/companionForegroundVideo";

vi.mock("@/shared/companionForegroundVideo", async (original) => ({
  ...await original<typeof import("@/shared/companionForegroundVideo")>(), videoFrameHasAlpha: vi.fn(() => true),
}));
const packed = getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 1)!;
const clip = { ...packed, duration: 97 / 24, actions: undefined };
const props = { clip, active: true, interactionCount: 0, onPresented: vi.fn() };
const poster = () => screen.getByTestId("companion-foreground-poster");
const video = () => screen.getByTestId("companion-foreground-video") as HTMLVideoElement;
const surface = () => screen.getByTestId("companion-foreground-playback");
function prime() { fireEvent.load(poster()); fireEvent.playing(video()); }
function start() { prime(); act(() => vi.advanceTimersByTime(3000)); fireEvent.playing(video()); }

beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks();
  vi.spyOn(Math, "random").mockReturnValue(0.999);
  vi.mocked(videoFrameHasAlpha).mockReturnValue(true);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("persistent transparent companion action", () => {
  it("selects only the exact approved appearance and stage", () => {
    expect(getCompanionForegroundClip("https://other.example.com/ice.png", 1)).toBeNull();
    expect(getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 0)).toBeNull();
    expect(getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 5)).toBeNull();
    expect(getCompanionForegroundClip(FROSTWING_PILOT_PORTRAIT, 4)?.id).toBe(clip.id);
  });
  it("primes one decoded resting frame before starting the first action", () => {
    render(<CompanionForegroundVideo {...props} />);
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.queryByTestId("companion-foreground-video")).toBeNull();
    fireEvent.load(poster());
    expect(video()).toHaveAttribute("src", clip.hevc);
    expect(video().muted).toBe(true); expect(video()).toHaveAttribute("playsinline");
    expect(video()).not.toHaveAttribute("loop");
    expect(video()).toHaveStyle({ opacity: "0" });
    fireEvent.playing(video());
    expect(videoFrameHasAlpha).toHaveBeenCalledWith(video());
    expect(surface()).toHaveAttribute("data-phase", "rest");
    expect(video()).toHaveStyle({ opacity: "1" });
    expect(poster()).toHaveStyle({ opacity: "0" });
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(2999));
    expect(surface()).toHaveAttribute("data-phase", "rest");
    act(() => vi.advanceTimersByTime(1));
    expect(surface()).toHaveAttribute("data-phase", "action");
  });
  it("ignores a late priming abort after the next action has already started", async () => {
    let rejectPriming: (error: Error) => void = () => {};
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(() => new Promise<void>((_resolve, reject) => { rejectPriming = reject; }));
    render(<CompanionForegroundVideo {...props} />); start();
    const original = video();
    await act(async () => rejectPriming(new DOMException("Prior play interrupted", "AbortError")));
    expect(surface()).toHaveAttribute("data-phase", "action");
    expect(video()).toBe(original);
    expect(video()).toHaveStyle({ opacity: "1" });
  });
  it("keeps exactly the same video visible through end, rest and replay with no image swap", () => {
    render(<CompanionForegroundVideo {...props} />); start();
    const original = video();
    original.currentTime = clip.duration;
    fireEvent.ended(original);
    expect(video()).toBe(original); expect(surface()).toHaveAttribute("data-phase", "rest");
    expect(video()).toHaveStyle({ opacity: "1" }); expect(poster()).toHaveStyle({ opacity: "0" });
    act(() => vi.advanceTimersByTime(6000));
    expect(video()).toBe(original); expect(video().currentTime).toBe(0);
    expect(surface()).toHaveAttribute("data-phase", "action");
    expect(poster()).toHaveStyle({ opacity: "0" });
  });
  it("waits for a decoded frame callback and cancels it on leaving", () => {
    let frame: VideoFrameRequestCallback = () => {};
    const view = render(<CompanionForegroundVideo {...props} />); fireEvent.load(poster());
    video().requestVideoFrameCallback = cb => { frame = cb; return 1; };
    const cancel = vi.fn(); video().cancelVideoFrameCallback = cancel;
    fireEvent.playing(video()); expect(video()).toHaveStyle({ opacity: "0" });
    act(() => frame(0, {} as VideoFrameCallbackMetadata));
    expect(video()).toHaveStyle({ opacity: "1" });
    view.unmount(); expect(cancel).toHaveBeenCalledWith(1);
  });
  it("tries WebM when HEVC loses alpha and never reveals an opaque frame", () => {
    render(<CompanionForegroundVideo {...props} />); fireEvent.load(poster());
    vi.mocked(videoFrameHasAlpha).mockReturnValue(false);
    fireEvent.playing(video());
    expect(video()).toHaveAttribute("src", clip.webm); expect(video()).toHaveStyle({ opacity: "0" });
    fireEvent.playing(video());
    expect(screen.queryByTestId("companion-foreground-video")).toBeNull();
    expect(poster()).toHaveStyle({ opacity: "1" });
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.queryByTestId("companion-foreground-video")).toBeNull();
  });
  it("recovers from two format failures only after a new touch", () => {
    const view = render(<CompanionForegroundVideo {...props} />); fireEvent.load(poster());
    fireEvent.error(video()); expect(video()).toHaveAttribute("src", clip.webm);
    fireEvent.error(video()); expect(screen.queryByTestId("companion-foreground-video")).toBeNull();
    view.rerender(<CompanionForegroundVideo {...props} interactionCount={1} />);
    expect(video()).toHaveAttribute("src", clip.hevc);
  });
  it("starts early on touch while resting without interrupting an active action", () => {
    const view = render(<CompanionForegroundVideo {...props} />); prime();
    const original = video();
    view.rerender(<CompanionForegroundVideo {...props} interactionCount={1} />);
    expect(surface()).toHaveAttribute("data-phase", "action");
    const count = vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length;
    view.rerender(<CompanionForegroundVideo {...props} interactionCount={2} />);
    expect(video()).toBe(original); expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(count);
  });
  it("keeps the poster on initial autoplay refusal and permits a user retry", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new DOMException("blocked", "NotAllowedError"));
    const view = render(<CompanionForegroundVideo {...props} />);
    await act(async () => fireEvent.load(poster()));
    expect(surface()).toHaveAttribute("data-phase", "blocked");
    expect(poster()).toHaveStyle({ opacity: "1" });
    act(() => vi.advanceTimersByTime(60_000)); expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    view.rerender(<CompanionForegroundVideo {...props} interactionCount={1} />);
    fireEvent.playing(video()); expect(video()).toHaveStyle({ opacity: "1" });
  });
  it("holds the last good frame after a stalled action instead of flashing the still", () => {
    render(<CompanionForegroundVideo {...props} />); start();
    act(() => vi.advanceTimersByTime(12_000));
    expect(surface()).toHaveAttribute("data-phase", "blocked");
    expect(poster()).toHaveStyle({ opacity: "0" }); expect(video()).toHaveStyle({ opacity: "1" });
    act(() => vi.advanceTimersByTime(60_000)); expect(surface()).toHaveAttribute("data-phase", "blocked");
  });
  it("never reveals an undecoded video after a startup stall", () => {
    render(<CompanionForegroundVideo {...props} />); fireEvent.load(poster());
    act(() => vi.advanceTimersByTime(12_000));
    fireEvent.playing(video());
    expect(surface()).toHaveAttribute("data-phase", "blocked");
    expect(video()).toHaveStyle({ opacity: "0" }); expect(poster()).toHaveStyle({ opacity: "1" });
  });
  it("does not load motion while inactive and pauses/unloads on leaving", () => {
    const view = render(<CompanionForegroundVideo {...props} active={false} />);
    fireEvent.load(poster()); act(() => vi.advanceTimersByTime(30_000));
    expect(screen.queryByTestId("companion-foreground-video")).toBeNull();
    view.rerender(<CompanionForegroundVideo {...props} />); start();
    view.rerender(<CompanionForegroundVideo {...props} active={false} />);
    expect(screen.queryByTestId("companion-foreground-video")).toBeNull();
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  });
  it("unloads hidden documents and freshly primes after returning", () => {
    let visibility: DocumentVisibilityState = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
    render(<CompanionForegroundVideo {...props} />); start();
    const original = video();
    act(() => { visibility = "hidden"; document.dispatchEvent(new Event("visibilitychange")); });
    expect(screen.queryByTestId("companion-foreground-video")).toBeNull();
    act(() => { visibility = "visible"; document.dispatchEvent(new Event("visibilitychange")); });
    fireEvent.load(poster());
    expect(video()).not.toBe(original); expect(video()).toHaveStyle({ opacity: "0" });
  });
  it("rejects the wrong duration before displaying a frame", () => {
    render(<CompanionForegroundVideo {...props} />); fireEvent.load(poster());
    Object.defineProperty(video(), "duration", { value: 25 });
    fireEvent.loadedMetadata(video());
    expect(video()).toHaveAttribute("src", clip.webm);
  });
  it("ignores a late play failure from an unmounted player", async () => {
    let reject = (_error: Error) => {};
    vi.mocked(HTMLMediaElement.prototype.play).mockReturnValueOnce(new Promise((_resolve, fail) => { reject = fail; }));
    const view = render(<CompanionForegroundVideo {...props} />); fireEvent.load(poster()); view.unmount();
    await act(async () => reject(new Error("late rejection")));
    expect(props.onPresented).toHaveBeenLastCalledWith(false);
  });
  it("returns ownership to the original portrait if the fallback image fails", () => {
    render(<CompanionForegroundVideo {...props} />); fireEvent.load(poster());
    expect(props.onPresented).toHaveBeenLastCalledWith(true);
    fireEvent.error(poster()); expect(props.onPresented).toHaveBeenLastCalledWith(false);
    expect(screen.queryByTestId("companion-foreground")).toBeNull();
  });

  it("plays a shuffled round on one surface without changing asset boundaries", () => {
    vi.mocked(Math.random).mockReturnValue(0);
    render(<CompanionForegroundVideo {...props} clip={packed} />); start();
    const original = video();
    expect(packed.actions).toHaveLength(7);
    const order = [...packed.actions!.slice(1), packed.actions![0]];
    for (const action of order) {
      expect(video()).toBe(original);
      expect(surface()).toHaveAttribute("data-action", action.id);
      expect(video().currentTime).toBe(action.startFrame / 24);
      video().currentTime = action.endFrame / 24;
      fireEvent.timeUpdate(video());
      expect(surface()).toHaveAttribute("data-phase", "rest");
      expect(video()).toHaveStyle({ opacity: "1" });
      expect(poster()).toHaveStyle({ opacity: "0" });
      act(() => vi.advanceTimersByTime(6000));
      fireEvent.playing(video());
    }
    expect(surface()).toHaveAttribute("data-action", "idle_look");
    expect(video().currentTime).toBe(packed.actions![1].startFrame / 24);
    expect(video()).toBe(original);
  });
  it("uses decoded frame timing to stop each action on its neutral frame", () => {
    let callback: VideoFrameRequestCallback = () => {};
    render(<CompanionForegroundVideo {...props} clip={packed} />); fireEvent.load(poster());
    video().requestVideoFrameCallback = cb => { callback = cb; return 1; };
    video().cancelVideoFrameCallback = vi.fn();
    fireEvent.playing(video()); act(() => callback(0, { mediaTime: 0 } as VideoFrameCallbackMetadata));
    act(() => vi.advanceTimersByTime(3000)); fireEvent.playing(video());
    act(() => callback(0, { mediaTime: 2 } as VideoFrameCallbackMetadata));
    expect(surface()).toHaveAttribute("data-phase", "action");
    act(() => callback(0, { mediaTime: 4 } as VideoFrameCallbackMetadata));
    expect(surface()).toHaveAttribute("data-phase", "rest");
  });
  it("corrects a throttled overshoot without changing the image or source", () => {
    render(<CompanionForegroundVideo {...props} clip={packed} />); start();
    const original = video(); original.currentTime = 5.8; fireEvent.timeUpdate(original);
    expect(original.currentTime).toBe(4);
    expect(surface()).toHaveAttribute("data-phase", "rest");
    expect(video()).toBe(original); expect(poster()).toHaveStyle({ opacity: "0" });
  });
  it("resumes a stalled segment on user touch rather than skipping to another action", () => {
    const view = render(<CompanionForegroundVideo {...props} clip={packed} />); start();
    video().currentTime = 2;
    act(() => vi.advanceTimersByTime(12_000));
    view.rerender(<CompanionForegroundVideo {...props} clip={packed} interactionCount={1} />);
    expect(video().currentTime).toBe(2);
    expect(surface()).toHaveAttribute("data-action", "idle_greet");
    expect(surface()).toHaveAttribute("data-phase", "action");
  });
});
