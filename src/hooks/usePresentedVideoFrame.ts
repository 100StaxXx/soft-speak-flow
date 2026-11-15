import { useCallback, useEffect, useState, type MutableRefObject } from "react";

/** Readiness events alone do not mean Safari has painted a movie frame. */
export function usePresentedVideoFrame(ref: MutableRefObject<HTMLVideoElement | null>, source: string | null | undefined, enabled = true, allowProgressFallback = false) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const attach = useCallback((node: HTMLVideoElement | null) => { ref.current = node; setVideo(node); }, [ref]);
  const [presentedSource, setPresentedSource] = useState<string | null>(null);
  useEffect(() => {
    setPresentedSource(null);
    if (!video || !source || !enabled) return;
    let disposed = false, pending = false;
    let frame: number | undefined, paint: number | undefined, progressPaint: number | undefined;
    const initialTime = video.currentTime;
    const accept = () => {
      if (!disposed) setPresentedSource(source);
    };
    const request = () => {
      if (pending || disposed) return;
      pending = true;
      if (video.requestVideoFrameCallback) frame = video.requestVideoFrameCallback(accept);
      else paint = requestAnimationFrame(() => {
        paint = requestAnimationFrame(() => {
          pending = false;
          if (video.readyState >= 2) accept();
        });
      });
    };
    // Ambient loops must not remain invisible indefinitely when a WebKit
    // compositor callback is missing. Only accept real decoded playback progress,
    // never a timer, loadeddata alone, or a paused/blank movie. Reveal movies keep
    // the strict compositor path by leaving this opt-in disabled.
    const advancing = () => video.readyState >= 2 && video.videoWidth > 0
      && !video.paused && !video.ended && video.currentTime > initialTime + 0.01
      && document.visibilityState !== "hidden";
    const progress = () => {
      if (!allowProgressFallback || disposed || progressPaint !== undefined || !advancing()) return;
      progressPaint = requestAnimationFrame(() => {
        progressPaint = requestAnimationFrame(() => {
          progressPaint = undefined;
          if (advancing()) accept();
        });
      });
    };
    video.addEventListener("timeupdate", progress);
    video.addEventListener("loadeddata", request);
    video.addEventListener("playing", request);
    if (video.readyState >= 2) request();
    return () => {
      disposed = true;
      if (frame !== undefined) video.cancelVideoFrameCallback?.(frame);
      if (paint !== undefined) cancelAnimationFrame(paint);
      if (progressPaint !== undefined) cancelAnimationFrame(progressPaint);
      video.removeEventListener("timeupdate", progress);
      video.removeEventListener("loadeddata", request);
      video.removeEventListener("playing", request);
    };
  }, [video, source, enabled, allowProgressFallback]);
  return { attach, presented: Boolean(enabled && source && presentedSource === source) };
}
