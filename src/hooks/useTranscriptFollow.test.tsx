import { act, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { followTranscriptWord, useTranscriptFollow } from "./useTranscriptFollow";

function fixture({ scrollTop = 0, top = 640, bottom = 664, height = 120, scrollHeight = 900 } = {}) {
  const container = document.createElement("div");
  const word = document.createElement("span");
  container.append(word);
  Object.defineProperties(container, {
    clientHeight: { value: height }, scrollHeight: { value: scrollHeight },
    clientTop: { value: 2 }, scrollTop: { value: scrollTop, writable: true },
    // Deliberately unrelated offset parents: these must never be used.
    offsetTop: { value: 700 },
  });
  Object.defineProperty(word, "offsetTop", { value: 1500 });
  container.getBoundingClientRect = () => ({ top: 398, bottom: 522, height: 124 }) as DOMRect;
  word.getBoundingClientRect = () => ({ top, bottom, height: bottom - top }) as DOMRect;
  container.scrollTo = vi.fn();
  return { container, word };
}

describe("transcript scrolling", () => {
  it("centers the word relative to the bordered scroller, regardless of offset parent", () => {
    const { container, word } = fixture({ scrollTop: 80 });
    followTranscriptWord(container, word);
    expect(container.scrollTo).toHaveBeenCalledWith({ top: 272, behavior: "auto" });
  });
  it("leaves an already visible word alone", () => {
    const { container, word } = fixture({ top: 440, bottom: 464 });
    followTranscriptWord(container, word);
    expect(container.scrollTo).not.toHaveBeenCalled();
  });
  it("follows a backward seek and can repeat the same target after manual scrolling", () => {
    const { container, word } = fixture({ scrollTop: 400, top: 340, bottom: 364 });
    followTranscriptWord(container, word);
    followTranscriptWord(container, word);
    expect(container.scrollTo).toHaveBeenCalledTimes(2);
    expect(container.scrollTo).toHaveBeenLastCalledWith({ top: 292, behavior: "auto" });
  });
  it.each([
    [{ top: 0, bottom: 24, scrollTop: 10 }, 0],
    [{ top: 1200, bottom: 1224 }, 752],
  ])("clamps to transcript bounds", (geometry, target) => {
    const { container, word } = fixture({ ...geometry, scrollHeight: 872 });
    followTranscriptWord(container, word);
    expect(container.scrollTo).toHaveBeenCalledWith({ top: target, behavior: "auto" });
  });
  it("does not scroll hidden or non-overflowing transcripts", () => {
    for (const geometry of [{ height: 0 }, { scrollHeight: 120 }]) {
      const { container, word } = fixture(geometry);
      followTranscriptWord(container, word);
      expect(container.scrollTo).not.toHaveBeenCalled();
    }
  });
  it("follows the current word after rendering and disconnects old resize listeners", () => {
    const callbacks: ResizeObserverCallback[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: ResizeObserverCallback) { callbacks.push(callback); }
      observe = vi.fn(); disconnect = disconnect;
    });
    function Transcript({ index, enabled = true }: { index: number; enabled?: boolean }) {
      const container = useRef<HTMLDivElement>(null), word = useRef<HTMLSpanElement>(null);
      useTranscriptFollow(container, word, index, enabled);
      return <div ref={container} data-testid="transcript"><span ref={word}>{index}</span></div>;
    }
    try {
      const view = render(<Transcript index={0}/>);
      const container = screen.getByTestId("transcript");
      const word = screen.getByText("0");
      Object.defineProperties(container, { clientHeight: { value: 120 }, scrollHeight: { value: 900 } });
      container.getBoundingClientRect = () => ({ top: 400 }) as DOMRect;
      word.getBoundingClientRect = () => ({ top: 640, bottom: 664 }) as DOMRect;
      container.scrollTo = vi.fn();
      view.rerender(<Transcript index={1}/>);
      expect(container.scrollTo).toHaveBeenCalledWith({ top: 192, behavior: "auto" });
      expect(disconnect).toHaveBeenCalledTimes(1);
      act(() => callbacks.at(-1)!([], {} as ResizeObserver));
      expect(container.scrollTo).toHaveBeenCalledTimes(2);
      view.rerender(<Transcript index={-1}/>);
      expect(disconnect).toHaveBeenCalledTimes(2);
      expect(container.scrollTo).toHaveBeenCalledTimes(2);
      view.rerender(<Transcript index={2} enabled={false}/>);
      expect(container.scrollTo).toHaveBeenCalledTimes(2);
      view.unmount();
    } finally { vi.unstubAllGlobals(); }
  });
});
