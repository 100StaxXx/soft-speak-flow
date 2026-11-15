import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuidePortrait } from "./GuidePortrait";
import { getGuideVideo } from "@/lib/guideVideos";
import { ACTIVE_MENTOR_SLUGS } from "@/lib/mentorRoster";

const prefs = vi.hoisted(() => ({ reduced: false }));
vi.mock("framer-motion", () => ({ useReducedMotion: () => prefs.reduced }));
vi.mock("@/utils/mentorImageLoader", () => ({
  loadMentorImage: vi.fn(async () => "/bundled-guide.png"),
  resolveMentorImageSource: vi.fn(async () => "/sage.png"),
}));
vi.mock("@/components/MentorAvatar", () => ({ MentorAvatar: () => <img alt="The Sage" src="/sage.png" /> }));

const props = { mentorSlug: "sage", mentorName: "The Sage", primaryColor: "#8F7DD6" };
const open = () => fireEvent.click(screen.getByRole("button", { name: "Expand The Sage" }));

describe("GuidePortrait", () => {
  beforeEach(() => {
    prefs.reduced = false;
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("loads video only after opening and releases it when closed", async () => {
    render(<GuidePortrait {...props} />);
    expect(document.querySelector("video")).toBeNull();
    expect(screen.getByRole("button", { name: "Expand The Sage" }).querySelector("svg")).toBeNull();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    open();
    const video = screen.getByLabelText("The Sage animated portrait") as HTMLVideoElement;
    expect(video).toHaveAttribute("src", "/videos/guides/sage.mp4");
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(video).toHaveAttribute("playsinline");
    await waitFor(() => expect(video).toHaveAttribute("poster", "/sage.png"));
    fireEvent.playing(video);
    expect(screen.queryByRole("button", { name: "Pause guide animation" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Play guide animation" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close guide" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(video).not.toHaveAttribute("src");
    expect(video.load).toHaveBeenCalled();
  });

  it("respects reduced motion and permits explicit playback", async () => {
    prefs.reduced = true;
    render(<GuidePortrait {...props} />);
    open();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Play guide animation" }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
  });

  it("keeps playback usable when autoplay is blocked", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error("NotAllowedError"));
    render(<GuidePortrait {...props} />);
    open();
    fireEvent.canPlay(screen.getByLabelText("The Sage animated portrait"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Play guide animation" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Play guide animation" }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
  });

  it("pauses in the background and offers retry after failure", () => {
    render(<GuidePortrait {...props} />);
    open();
    const video = screen.getByLabelText("The Sage animated portrait");
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    fireEvent(document, new Event("visibilitychange"));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    fireEvent.error(video);
    expect(screen.getByText("The animation couldn’t load. Try again.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByLabelText("The Sage animated portrait")).not.toBe(video);
  });

  it("does not activate its surrounding briefing card", () => {
    const click = vi.fn();
    render(<div onClick={click}><GuidePortrait {...props} /></div>);
    open();
    expect(screen.getByRole("dialog", { name: "The Sage" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close guide" }));
    expect(click).not.toHaveBeenCalled();
  });

  it.each(ACTIVE_MENTOR_SLUGS)("opens the matching animation for %s", (slug) => {
    render(<GuidePortrait {...props} mentorSlug={slug} />);
    open();
    expect(screen.getByLabelText("The Sage animated portrait")).toHaveAttribute("src", `/videos/guides/${slug}.mp4`);
  });

  it("expands legacy guides as still portraits and recovers from an unavailable remote image", async () => {
    render(<GuidePortrait {...props} mentorSlug="reign" />);
    open();
    expect(document.querySelector("video")).toBeNull();
    const image = screen.getByRole("dialog").querySelector("img")!;
    await waitFor(() => expect(image).toHaveAttribute("src", "/sage.png"));
    fireEvent.error(image);
    await waitFor(() => expect(image).toHaveAttribute("src", "/bundled-guide.png"));
  });

  it("resolves legacy guide names without showing a different guide", () => {
    expect(getGuideVideo(" ATLAS ")).toBe(getGuideVideo("sage"));
    expect(getGuideVideo("missing-guide")).toBeUndefined();
  });
});
