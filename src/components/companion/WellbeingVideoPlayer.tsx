import { useEffect, useRef, useState } from "react";
import { companionVideoSeconds, type CompanionVideoCategory } from "@/shared/companionWellbeing";

export interface CompanionMomentClip {
  url: string;
  category: CompanionVideoCategory;
  sourceImageUrl: string;
  sceneImageUrl?: string;
}
export type PlaybackEndReason = "ended" | "failed" | "blocked" | "hidden";

/** Reveal only decoded video, over the still-visible portrait/habitat. Blend the
 * final quarter-second back to the exact scene anchor, never deform the image. */
export function WellbeingVideoPlayer({ clip, onClose, automatic = false, holdLastFrame = false, primeBeforeReveal = false, recoverBlockedPlayback = false, onDecoded }: {
  clip: CompanionMomentClip;
  onClose: (reason?: PlaybackEndReason) => void;
  automatic?: boolean;
  /** Ambient rotation keeps decoded pixels through rest and the next clip's load. */
  holdLastFrame?: boolean;
  /** First ambient clip only: blend into a decoded resting frame, then move. */
  primeBeforeReveal?: boolean;
  onDecoded?: () => void;
  recoverBlockedPlayback?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [visible, setVisible] = useState(false);
  const [settling, setSettling] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const finishRef = useRef(onClose);
  finishRef.current = onClose;
  const decodedRef = useRef(onDecoded);
  decodedRef.current = onDecoded;
  const finished = useRef(false);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frameRequest = useRef<number | null>(null);
  const attempt = useRef(0);
  const startup = useRef(primeBeforeReveal);
  const decoded = useRef(false);
  const startupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [priming, setPriming] = useState(false);
  const duration = companionVideoSeconds(clip.category);
  const playbackEnd = useRef(duration);
  const stopWatchdog = () => {
    if (watchdog.current) clearTimeout(watchdog.current);
    watchdog.current = null;
  };
  const finish = (reason: PlaybackEndReason) => {
    if (finished.current) return;
    finished.current = true;
    stopWatchdog();
    if (startupTimer.current !== null) clearTimeout(startupTimer.current);
    startupTimer.current = null;
    setPriming(false);
    video.current?.pause();
    if (!(holdLastFrame && decoded.current && reason !== "hidden")) setVisible(false);
    finishRef.current(reason);
  };
  const watchPlayback = () => {
    stopWatchdog();
    watchdog.current = setTimeout(() => finish("failed"), 15_000);
  };
  const play = () => {
    // A paused priming attempt can reject after its replacement has started on
    // WebKit. Only the latest play promise may change playback state.
    const token = ++attempt.current;
    if (video.current) video.current.muted = true;
    watchPlayback();
    void video.current?.play()?.catch((error: DOMException) => {
      if (finished.current || token !== attempt.current) return;
      // pause() intentionally interrupts the initial play promise during priming.
      if (error.name === "AbortError" && startupTimer.current !== null) return;
      stopWatchdog();
      if (automatic && !recoverBlockedPlayback) finish("blocked");
      else setBlocked(true);
    });
  };
  useEffect(() => {
    attempt.current++;
    finished.current = false;
    decoded.current = false;
    startup.current = primeBeforeReveal;
    setVisible(false); setSettling(false); setBlocked(false); setPriming(false);
    play();
    const hide = () => { if (document.visibilityState === "hidden") finish("hidden"); };
    document.addEventListener("visibilitychange", hide);
    const element = video.current;
    return () => {
      attempt.current++; finished.current = true; stopWatchdog(); element?.pause();
      if (startupTimer.current !== null) clearTimeout(startupTimer.current);
      startupTimer.current = null;
      if (frameRequest.current !== null) element?.cancelVideoFrameCallback?.(frameRequest.current);
      document.removeEventListener("visibilitychange", hide);
    };
    // Each URL is mounted as a separate playback; callbacks must not restart it.
  }, [clip.url]);

  useEffect(() => {
    if (!blocked || !recoverBlockedPlayback) return;
    // Retry synchronously in a real gesture, as required by iOS autoplay policy.
    // Keep the decoded scene mounted rather than requiring a tab change.
    const resume = () => { if (!finished.current && document.visibilityState !== "hidden") play(); };
    document.addEventListener("touchend", resume, {passive:true});
    document.addEventListener("click", resume);
    return () => { document.removeEventListener("touchend", resume); document.removeEventListener("click", resume); };
  }, [blocked, recoverBlockedPlayback]);

  const trackFrame = () => {
    const element = video.current;
    if (!element || finished.current) return;
    const time = element.currentTime;
    if (!holdLastFrame && time >= playbackEnd.current - 0.25) setSettling(true);
    if (time > duration + 0.5) { finish("ended"); return; }
    frameRequest.current = element.requestVideoFrameCallback?.(trackFrame) ?? null;
  };
  const presentDecodedFrame = () => {
    const element = video.current;
    if (!element || finished.current) return;
    const firstFrame = !decoded.current;
    decoded.current = true;
    setVisible(true);
    if (firstFrame) decodedRef.current?.();
    if (firstFrame && startup.current) {
      // Freeze this decoded surface through the short dissolve. Its color and
      // framing cannot switch again when motion begins in the same video.
      element.pause(); stopWatchdog(); setPriming(true);
      const token = attempt.current;
      startupTimer.current = setTimeout(() => {
        startupTimer.current = null;
        if (finished.current || token !== attempt.current) return;
        setPriming(false); play();
      }, 650);
    } else trackFrame();
  };
  return <div className={`absolute inset-0 z-30 overflow-hidden rounded-2xl ${automatic ? "pointer-events-none" : ""}`} data-testid="wellbeing-video-player" data-priming={priming}>
    {!holdLastFrame && clip.sceneImageUrl && <img src={clip.sceneImageUrl} alt="" aria-hidden="true"
      onLoad={() => setSceneReady(true)}
      className="absolute inset-0 h-full w-full object-contain"
      style={{ opacity: sceneReady ? 1 : 0 }} />}
    <video ref={video} src={clip.url} muted playsInline preload="auto"
      aria-label={`${clip.category} companion moment`}
      className={`relative h-full w-full object-contain ${startup.current || holdLastFrame ? "transition-opacity duration-300" : "transition-opacity duration-200"}`}
      style={{ opacity: visible && !settling ? 1 : 0 }}
      onLoadedMetadata={() => {
        const actual = video.current?.duration;
        if (actual && Number.isFinite(actual)) {
          if (Math.abs(actual - duration) > 0.4) finish("failed");
          else playbackEnd.current = actual;
        }
      }}
      onPlaying={() => {
        if (finished.current || startupTimer.current !== null) return;
        setBlocked(false); watchPlayback();
        const element = video.current;
        const token = attempt.current;
        if (element?.requestVideoFrameCallback) {
          if (frameRequest.current !== null) element.cancelVideoFrameCallback(frameRequest.current);
          frameRequest.current = element.requestVideoFrameCallback(() => {
            if (token === attempt.current) presentDecodedFrame();
          });
        } else presentDecodedFrame();
      }}
      onPause={() => {
        if (recoverBlockedPlayback && !finished.current && startupTimer.current === null && decoded.current && !video.current?.ended) {
          stopWatchdog(); setBlocked(true);
        }
      }}
      onEnded={() => finish("ended")}
      onTimeUpdate={() => {
        if (finished.current || startupTimer.current !== null) return;
        if (!holdLastFrame && (video.current?.currentTime ?? 0) >= playbackEnd.current - 0.25) setSettling(true);
        if ((video.current?.currentTime ?? 0) > duration + 0.5) finish("ended");
        else if (!blocked) watchPlayback();
      }}
      onError={() => finish("failed")} />
    {blocked && automatic && recoverBlockedPlayback ? <button type="button" className="pointer-events-auto absolute bottom-2 right-2 rounded-full bg-black/60 px-3 py-2 text-xs text-white" onClick={event => { event.stopPropagation(); play(); }}>Resume animation</button> : null}
    {blocked && !automatic ? <button type="button" className="absolute inset-0 text-white" onClick={play}>Play moment</button> : null}
  </div>;
}
