import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WellbeingVideoPlayer } from "./WellbeingVideoPlayer";
const clip = { url: "https://example.com/one.mp4", sourceImageUrl: "one.png", category: "mind" as const };
describe("Seamless companion playback", () => {
  beforeEach(() => { vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(); vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
  it("returns to the scene automatically when playback never starts", async () => {
    vi.useFakeTimers();
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(() => new Promise(() => {}));
    const onClose = vi.fn();
    render(<WellbeingVideoPlayer clip={clip} onClose={onClose} />);
    act(() => vi.advanceTimersByTime(15_000));
    expect(onClose).toHaveBeenCalledWith("failed");
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  });
  it("does not time out while waiting for an explicit autoplay-permission tap", async () => {
    vi.useFakeTimers();
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error("NotAllowedError"));
    await act(async () => render(<WellbeingVideoPlayer clip={clip} onClose={vi.fn()} />));
    act(() => vi.advanceTimersByTime(30_000));
    expect(screen.getByRole("button", { name: "Play moment" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
  it("plays all five seconds, settling to the anchor before ending", () => {
    const onClose = vi.fn(); render(<WellbeingVideoPlayer clip={clip} onClose={onClose} />);
    const video = screen.getByLabelText("mind companion moment") as HTMLVideoElement;
    expect(video).toHaveAttribute("src", clip.url); expect(video.muted).toBe(true); expect(video).toHaveAttribute("playsinline");
    expect(video).toHaveStyle({ opacity: "0" });
    expect(screen.getByTestId("wellbeing-video-player")).not.toHaveClass("bg-black");
    fireEvent.playing(video); expect(video).toHaveStyle({ opacity: "1" });
    video.currentTime = 3; fireEvent.timeUpdate(video); expect(onClose).not.toHaveBeenCalled();
    video.currentTime = 4.8; fireEvent.timeUpdate(video);
    expect(video).toHaveStyle({ opacity: "0" });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.ended(video); expect(onClose).toHaveBeenCalledWith("ended");
  });
  it("offers a play button when iOS blocks autoplay", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error("NotAllowedError"));
    await act(async () => render(<WellbeingVideoPlayer clip={clip} onClose={vi.fn()} />));
    expect(screen.getByRole("button", { name: "Play moment" })).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play moment" })));
    fireEvent.playing(screen.getByLabelText("mind companion moment"));
    expect(screen.queryByRole("button", { name: "Play moment" })).not.toBeInTheDocument();
  });
  it("closes on background instead of resuming unexpectedly", () => {
    const onClose = vi.fn(); render(<WellbeingVideoPlayer clip={clip} onClose={onClose} />);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    fireEvent(document, new Event("visibilitychange"));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled(); expect(onClose).toHaveBeenCalled();
  });
  it("exits automatically when playback fails, without an overlay button", () => {
    const onClose = vi.fn(); render(<WellbeingVideoPlayer clip={clip} onClose={onClose} />);
    fireEvent.error(screen.getByLabelText("mind companion moment"));
    expect(onClose).toHaveBeenCalledWith("failed");
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  });
  it("keeps the scene visible while stalled and never shows a black loading surface", () => {
    const { container } = render(<WellbeingVideoPlayer clip={{ ...clip, sceneImageUrl: "scene.jpg" }} onClose={vi.fn()} />);
    fireEvent.load(container.querySelector("img")!);
    const video = screen.getByLabelText("mind companion moment");
    expect(container.querySelector("img")).toHaveAttribute("src", "scene.jpg");
    expect(video).toHaveStyle({ opacity: "0" });
    fireEvent.playing(video); fireEvent.waiting(video);
    expect(video).toHaveStyle({ opacity: "1" });
    expect(container.querySelector("img")).toHaveStyle({ opacity: "1" });
  });
  it("uses a decoded frame callback before revealing video on iOS", () => {
    let decoded!: VideoFrameRequestCallback;
    const callback = vi.fn((fn: VideoFrameRequestCallback) => { decoded = fn; return 1; });
    const { unmount } = render(<WellbeingVideoPlayer clip={clip} onClose={vi.fn()} />);
    const video = screen.getByLabelText("mind companion moment") as HTMLVideoElement;
    video.requestVideoFrameCallback = callback;
    video.cancelVideoFrameCallback = vi.fn();
    fireEvent.playing(video);
    expect(video).toHaveStyle({ opacity: "0" });
    act(() => decoded(0, {} as VideoFrameCallbackMetadata));
    expect(video).toHaveStyle({ opacity: "1" });
    unmount();
    expect(video.cancelVideoFrameCallback).toHaveBeenCalled();
  });
  it("does not restart when the parent callback changes", () => {
    const view = render(<WellbeingVideoPlayer clip={clip} onClose={vi.fn()} />);
    view.rerender(<WellbeingVideoPlayer clip={clip} onClose={vi.fn()} />);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });
  it("cancels startup motion and stale decoded callbacks when unmounted", () => {
    vi.useFakeTimers();
    const onDecoded=vi.fn();
    const view=render(<WellbeingVideoPlayer clip={clip} onClose={vi.fn()} automatic holdLastFrame primeBeforeReveal onDecoded={onDecoded}/>);
    const video=screen.getByLabelText("mind companion moment") as HTMLVideoElement;
    let decoded: VideoFrameRequestCallback | undefined;
    video.requestVideoFrameCallback=vi.fn(callback=>{decoded=callback;return 1;});
    video.cancelVideoFrameCallback=vi.fn();
    fireEvent.playing(video);
    act(()=>decoded?.(0,{} as VideoFrameCallbackMetadata));
    expect(onDecoded).toHaveBeenCalledOnce();
    const plays=vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length;
    view.unmount();
    act(()=>{vi.advanceTimersByTime(1000);decoded?.(0,{} as VideoFrameCallbackMetadata);});
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(plays);
    expect(onDecoded).toHaveBeenCalledOnce();
  });
  it("ignores the play-promise abort caused by intentionally pausing the primed frame", async () => {
    vi.useFakeTimers();
    let rejectPlay!: (error: unknown)=>void;
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(()=>new Promise((_,reject)=>{rejectPlay=reject;}));
    const onClose=vi.fn();
    render(<WellbeingVideoPlayer clip={clip} onClose={onClose} automatic holdLastFrame primeBeforeReveal/>);
    fireEvent.playing(screen.getByLabelText("mind companion moment"));
    await act(async()=>rejectPlay(new DOMException("Paused", "AbortError")));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId("wellbeing-video-player")).toHaveAttribute("data-priming","true");
  });
  it("ignores a late abort from priming after the resumed play has already started", async () => {
    vi.useFakeTimers(); let rejectFirst!: (error: unknown) => void;
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(() => new Promise((_, reject) => { rejectFirst = reject; }));
    const onClose = vi.fn();
    render(<WellbeingVideoPlayer clip={clip} automatic holdLastFrame primeBeforeReveal onClose={onClose}/>);
    const video = screen.getByLabelText("mind companion moment");
    fireEvent.playing(video);
    await act(async () => { vi.advanceTimersByTime(650); });
    fireEvent.playing(video);
    await act(async () => rejectFirst(new DOMException("The old play was interrupted", "AbortError")));
    expect(onClose).not.toHaveBeenCalled();
    expect(video).toHaveStyle({opacity:"1"});
    fireEvent.ended(video);
    expect(onClose).toHaveBeenCalledWith("ended");
  });
  it("recovers blocked idle playback on a tap without remounting or leaving the tab", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new DOMException("Blocked", "NotAllowedError"));
    const onClose = vi.fn();
    await act(async () => render(<WellbeingVideoPlayer clip={clip} automatic holdLastFrame recoverBlockedPlayback onClose={onClose}/>));
    const video = screen.getByLabelText("mind companion moment");
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name:"Resume animation"}));
    fireEvent.playing(video);
    expect(screen.getByLabelText("mind companion moment")).toBe(video);
    expect(screen.queryByRole("button", {name:"Resume animation"})).not.toBeInTheDocument();
    fireEvent.ended(video);
    expect(onClose).toHaveBeenCalledWith("ended");
  });
  it("rejects an old three-second clip instead of cutting it into a five-second moment", () => {
    const onClose = vi.fn(); render(<WellbeingVideoPlayer clip={clip} onClose={onClose} />);
    const video = screen.getByLabelText("mind companion moment");
    Object.defineProperty(video, "duration", { value: 3 });
    fireEvent.loadedMetadata(video);
    expect(onClose).toHaveBeenCalledWith("failed");
    fireEvent.playing(video);
    expect(video).toHaveStyle({ opacity: "0" });
  });
  it("stays quiet if the phone blocks automatic idle playback", async () => {
    const onClose = vi.fn();
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error("NotAllowedError"));
    await act(async () => render(<WellbeingVideoPlayer clip={{ ...clip, category: "idle_rest" }} automatic onClose={onClose} />));
    expect(onClose).toHaveBeenCalledWith("blocked");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
