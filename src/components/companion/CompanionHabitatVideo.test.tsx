import { acquireVoiceCaptureActivity } from '@/services/voiceCaptureActivity';
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompanionHabitatVideo } from "./CompanionHabitatVideo";

const props = { element: "ice", stage: 1, src: "/companion-habitat-videos/ice-hatchling-v3.mp4", active: true };
let play: ReturnType<typeof vi.spyOn>;
let pause: ReturnType<typeof vi.spyOn>;
const presentFrame = (element: HTMLElement) => {
  const video = element as HTMLVideoElement;
  video.requestVideoFrameCallback = vi.fn(callback => { callback(0, {} as VideoFrameCallbackMetadata); return 1; });
  fireEvent.playing(video);
};
beforeEach(() => {
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("CompanionHabitatVideo", () => {
  it("plays a silent inline loop only after the video starts, keeping the habitat behind it", () => {
    render(<CompanionHabitatVideo {...props} />);
    const video = screen.getByTestId("companion-habitat-video-player") as HTMLVideoElement;
    expect(play).toHaveBeenCalledOnce();
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute("loop");
    expect(video).toHaveAttribute("playsinline");
    expect(video).not.toHaveAttribute("controls");
    expect(video).toHaveStyle({ opacity: "0" });
    expect(screen.getByTestId("companion-habitat").querySelector("img")).toHaveAttribute("src", "/companion-habitats/ice.webp");
    expect(screen.getByTestId("companion-habitat-video-poster")).toHaveAttribute("src", "/companion-habitat-videos/ice-hatchling-v3.webp");
    presentFrame(video);
    expect(video).toHaveStyle({ opacity: "1" });
  });
  it("waits for an actual frame after Safari announces playback", () => {
    render(<CompanionHabitatVideo {...props} />);
    const video = screen.getByTestId("companion-habitat-video-player") as HTMLVideoElement;
    let callback!: VideoFrameRequestCallback;
    video.requestVideoFrameCallback = vi.fn(cb => { callback = cb; return 1; });
    fireEvent.playing(video);
    expect(video).toHaveStyle({opacity: "0"});
    act(() => callback(0, {} as VideoFrameCallbackMetadata));
    expect(video).toHaveStyle({opacity: "1"});
  });
  it("does not load video when motion is disabled, and pauses/unloads on leaving", () => {
    const { rerender } = render(<CompanionHabitatVideo {...props} active={false} />);
    expect(screen.queryByTestId("companion-habitat-video-player")).not.toBeInTheDocument();
    expect(play).not.toHaveBeenCalled();
    expect(screen.getByTestId("companion-habitat-video-poster")).toBeInTheDocument();
    rerender(<CompanionHabitatVideo {...props} />);
    presentFrame(screen.getByTestId("companion-habitat-video-player"));
    rerender(<CompanionHabitatVideo {...props} active={false} />);
    expect(pause).toHaveBeenCalled();
    expect(screen.queryByTestId("companion-habitat-video-player")).not.toBeInTheDocument();
    rerender(<CompanionHabitatVideo {...props} />);
    expect(screen.getByTestId("companion-habitat-video-player")).toHaveStyle({ opacity: "0" });
  });
  it("keeps the real poster on a decode/network error", () => {
    render(<CompanionHabitatVideo {...props} />);
    fireEvent.error(screen.getByTestId("companion-habitat-video-player"));
    expect(screen.queryByTestId("companion-habitat-video-player")).not.toBeInTheDocument();
    expect(screen.getByTestId("companion-habitat")).toBeInTheDocument();
    expect(screen.getByTestId("companion-habitat-video-poster")).toBeInTheDocument();
  });
  it("keeps the poster and resumes from a user gesture if iOS refuses autoplay", async () => {
    play.mockRejectedValue(new Error("NotAllowedError"));
    await act(async () => { render(<CompanionHabitatVideo {...props} />); });
    expect(screen.getByTestId("companion-habitat-video-player")).toHaveStyle({ opacity: "0" });
    expect(screen.getByTestId("companion-habitat-video-poster")).toBeInTheDocument();
    play.mockResolvedValue();
    await act(async () => { fireEvent.click(document); });
    expect(play).toHaveBeenCalledTimes(2);
    presentFrame(screen.getByTestId("companion-habitat-video-player"));
    expect(screen.getByTestId("companion-habitat-video-player")).toHaveStyle({ opacity: "1" });
  });
  it("resumes an unexpectedly paused habitat from the next touch without replacing its scene", async () => {
    render(<CompanionHabitatVideo {...props} />);
    const video = screen.getByTestId("companion-habitat-video-player");
    expect(video).toHaveAttribute("autoplay");
    presentFrame(video);
    fireEvent.pause(video);
    await act(async () => { fireEvent.touchEnd(document); });
    expect(play).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("companion-habitat-video-player")).toBe(video);
    expect(video).toHaveStyle({ opacity: "1" });
  });
  it("recovers a Safari interruption without waiting for another tap", async () => {
    await act(async () => { render(<CompanionHabitatVideo {...props} />); });
    const video = screen.getByTestId("companion-habitat-video-player");
    presentFrame(video);
    await act(async () => { fireEvent.pause(video); });
    expect(play).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("companion-habitat-video-player")).toBe(video);
    expect(video).toHaveStyle({opacity: "1"});
  });
  it("resumes after page restoration but never restarts while backgrounded", async () => {
    await act(async () => { render(<CompanionHabitatVideo {...props} />); });
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await act(async () => { fireEvent(document, new Event("visibilitychange")); });
    expect(play).toHaveBeenCalledTimes(1);
    visibility.mockReturnValue("visible");
    await act(async () => { fireEvent(window, new Event("pageshow")); });
    expect(play).toHaveBeenCalledTimes(2);
  });
  it("keeps the original habitat if the matching poster also fails", () => {
    render(<CompanionHabitatVideo {...props} active={false} />);
    fireEvent.error(screen.getByTestId("companion-habitat-video-poster"));
    expect(screen.queryByTestId("companion-habitat-video-poster")).not.toBeInTheDocument();
    expect(screen.getByTestId("companion-habitat")).toBeInTheDocument();
  });
  it("resets a failed poster and playback when the scene changes", () => {
    const view = render(<CompanionHabitatVideo {...props} />);
    fireEvent.error(screen.getByTestId("companion-habitat-video-poster"));
    fireEvent.error(screen.getByTestId("companion-habitat-video-player"));
    view.rerender(<CompanionHabitatVideo {...props} src="/older-loop.mp4" />);
    expect(screen.queryByTestId("companion-habitat-video-poster")).not.toBeInTheDocument();
    view.rerender(<CompanionHabitatVideo {...props} />);
    expect(screen.getByTestId("companion-habitat-video-poster")).toBeInTheDocument();
    expect(screen.getByTestId("companion-habitat-video-player")).toHaveStyle({ opacity: "0" });
  });
  it("pauses on unmount and ignores a late play rejection", async () => {
    let rejectPlay: (error: Error) => void = () => {};
    play.mockReturnValue(new Promise<void>((_, reject) => { rejectPlay = reject; }));
    const { unmount } = render(<CompanionHabitatVideo {...props} />);
    unmount();
    expect(pause).toHaveBeenCalled();
    await act(async () => { rejectPlay(new Error("interrupted")); });
  });
});

it("keeps the egg pedestal as the only backdrop through loading and playback failure", () => {
  render(<CompanionHabitatVideo {...props} stage={0} src="/onboarding-cinema/egg-pedestal.mp4" poster="/onboarding-cinema/egg-pedestal.webp" />);
  expect(screen.queryByTestId("companion-habitat")).not.toBeInTheDocument();
  expect(screen.getByTestId("companion-habitat-video-poster")).toHaveAttribute("src", "/onboarding-cinema/egg-pedestal.webp");
  const video = screen.getByTestId("companion-habitat-video-player");
  expect(video).toHaveStyle({opacity:"0"});
  fireEvent.error(video);
  expect(screen.queryByTestId("companion-habitat-video-player")).not.toBeInTheDocument();
  expect(screen.getByTestId("companion-habitat-video-poster")).toBeInTheDocument();
});

it("yields to microphone capture and resumes the same habitat when recording ends", async () => {
  await act(async () => { render(<CompanionHabitatVideo {...props} />); });
  const video = screen.getByTestId("companion-habitat-video-player");
  presentFrame(video);
  let release!: () => void;
  await act(async () => { release = acquireVoiceCaptureActivity(); fireEvent.pause(video); fireEvent.click(document); });
  expect(play).toHaveBeenCalledTimes(1);
  await act(async () => { release(); });
  expect(play).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId("companion-habitat-video-player")).toBe(video);
  expect(video).toHaveStyle({opacity:"1"});
});
