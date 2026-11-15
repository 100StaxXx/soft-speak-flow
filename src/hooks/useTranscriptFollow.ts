import { useLayoutEffect, type RefObject } from "react";

/** Follow only the transcript's own viewport; never scroll the surrounding page. */
export function followTranscriptWord(container: HTMLElement, word: HTMLElement) {
  const height = container.clientHeight;
  if (!height) return;
  // offsetTop can belong to a positioned ancestor outside this scroller.
  const viewportTop = container.getBoundingClientRect().top + container.clientTop;
  const bounds = word.getBoundingClientRect();
  const top = bounds.top - viewportTop;
  const bottom = bounds.bottom - viewportTop;
  const inset = Math.min(12, height / 4);
  if (top >= inset && bottom <= height - inset) return;
  const max = Math.max(0, container.scrollHeight - height);
  const target = Math.max(0, Math.min(container.scrollTop + (top + bottom - height) / 2, max));
  if (Math.abs(target - container.scrollTop) < 1) return;
  // One line adjustment, immediately. Queued smooth scrolls can chase old words
  // during fast speech or a seek. The container also uses scroll-behavior:auto.
  container.scrollTo({ top: target, behavior: "auto" });
}

export function useTranscriptFollow(
  containerRef: RefObject<HTMLElement>,
  wordRef: RefObject<HTMLElement>,
  activeWordIndex: number,
  enabled = true,
) {
  useLayoutEffect(() => {
    const container = containerRef.current;
    const word = wordRef.current;
    if (!enabled || activeWordIndex < 0 || !container || !word) return;
    const follow = () => followTranscriptWord(container, word);
    follow();
    // Recheck wrapping after a viewport/font/layout resize, even while paused.
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(follow);
    observer.observe(container);
    observer.observe(word);
    return () => observer.disconnect();
  }, [activeWordIndex, enabled, containerRef, wordRef]);
}
