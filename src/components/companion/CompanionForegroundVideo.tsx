import { useEffect, useRef, useState } from "react";
import { videoFrameHasAlpha, type CompanionForegroundClip } from "@/shared/companionForegroundVideo";
import { createShuffledCycle } from "@/shared/shuffledCycle";

interface Props {
  clip: CompanionForegroundClip;
  active: boolean;
  interactionCount: number;
  onPresented: (presented: boolean) => void;
}

/** One decoded surface owns both rest and action. The image is only a fallback. */
export function CompanionForegroundVideo(props: Props) {
  const [pageVisible, setPageVisible] = useState(document.visibilityState !== "hidden");
  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return <ForegroundSurface key={`${props.clip.id}:${props.active && pageVisible}`}
    {...props} active={props.active && pageVisible} />;
}

function ForegroundSurface({ clip, active, interactionCount, onPresented }: Props) {
  const [ready, setReady] = useState(false);
  const [failedPoster, setFailedPoster] = useState(false);
  const [frameVisible, setFrameVisible] = useState(false);
  useEffect(() => {
    onPresented(ready && !failedPoster);
    return () => onPresented(false);
  }, [ready, failedPoster, onPresented]);
  if (failedPoster) return null;
  return <div className="pointer-events-none absolute inset-0" data-testid="companion-foreground" aria-hidden="true">
    <img src={clip.poster} alt="" className="absolute inset-0 h-full w-full object-contain"
      data-testid="companion-foreground-poster" style={{ opacity: ready && !frameVisible ? 1 : 0 }}
      onLoad={() => setReady(true)} onError={() => setFailedPoster(true)} />
    {active && ready && <PersistentPlayback clip={clip} interactionCount={interactionCount} onVisible={setFrameVisible} />}
  </div>;
}

type Phase = "priming" | "rest" | "action" | "blocked" | "failed";

function PersistentPlayback({ clip, interactionCount, onVisible }: {
  clip: CompanionForegroundClip;
  interactionCount: number;
  onVisible: (visible: boolean) => void;
}) {
  const [format, setFormat] = useState<"hevc" | "webm">("hevc");
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<Phase>("priming");
  const [actionId, setActionId] = useState(clip.actions?.[0]?.id ?? clip.id);
  const videoRef = useRef<HTMLVideoElement>(null);
  const requestAction = useRef<(() => void) | null>(null);
  const previousInteraction = useRef(interactionCount);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || failed) return;
    let disposed = false;
    let mode: Phase = "priming";
    let decoded = false;
    let frame: number | undefined;
    let frameEpoch = 0;
    let restTimer: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    let actionIndex = 0;
    const nextAction = createShuffledCycle((clip.actions ?? []).map((_, index) => index));
    let actionStarted = false;
    let playAttempt = 0;
    const fps = clip.fps ?? 24;
    const changePhase = (next: Phase) => { mode = next; setPhase(next); };
    const clearTimers = () => { clearTimeout(restTimer); clearTimeout(watchdog); };
    const cancelFrame = () => {
      frameEpoch += 1;
      if (frame !== undefined) video.cancelVideoFrameCallback?.(frame);
      frame = undefined;
    };
    const requestFrame = (callback: VideoFrameRequestCallback) => {
      const epoch = frameEpoch;
      frame = video.requestVideoFrameCallback((now, metadata) => {
        if (!disposed && epoch === frameEpoch) callback(now, metadata);
      });
    };
    const showFrame = (show: boolean) => { setVisible(show); onVisible(show); };
    const block = () => {
      if (disposed) return;
      clearTimers(); cancelFrame(); video.pause(); changePhase("blocked");
      // Keep the last good decoded frame, including when iOS refuses a replay.
      // The still appears only if no frame was decoded in the first place.
    };
    const failFormat = () => {
      if (disposed) return;
      disposed = true; clearTimers(); cancelFrame(); video.pause(); showFrame(false);
      if (format === "hevc") setFormat("webm");
      else { setFailed(true); setPhase("failed"); }
    };
    const watch = () => {
      clearTimeout(watchdog);
      watchdog = setTimeout(block, 12_000);
    };
    const play = () => {
      const attempt = ++playAttempt;
      video.muted = true;
      watch();
      void video.play()?.catch((error: DOMException) => {
        if (disposed || attempt !== playAttempt || (error.name === "AbortError" && mode === "rest")) return;
        if (error.name === "NotSupportedError") failFormat();
        else block();
      });
    };
    const startAction = () => {
      if (disposed || mode === "action" || mode === "priming") return;
      clearTimers();
      if (!decoded) {
        changePhase("priming"); play(); return;
      }
      const resuming = mode === "blocked" && actionStarted;
      changePhase("action");
      // Every segment shares the same neutral frame. Seek in the same decoded
      // surface rather than changing src or mounting the next clip/image.
      if (clip.actions?.length && !resuming) {
        actionIndex = nextAction()!;
        const action = clip.actions[actionIndex];
        setActionId(action.id);
        video.currentTime = action.startFrame / fps;
      } else if (!clip.actions?.length && (video.ended || video.currentTime >= clip.duration - 0.1)) {
        video.currentTime = 0;
      }
      actionStarted = true;
      play();
    };
    requestAction.current = startAction;
    const rest = (delay: number) => {
      clearTimers(); cancelFrame(); video.pause(); changePhase("rest");
      restTimer = setTimeout(startAction, delay);
    };
    const completeAction = () => {
      actionStarted = false;
      rest(6000);
    };
    const checkBoundary = (mediaTime = video.currentTime) => {
      if (disposed || mode !== "action" || !clip.actions?.length) return;
      const action = clip.actions[actionIndex];
      if (mediaTime < action.endFrame / fps) return;
      // A one-second neutral guard protects timeupdate-only browsers. Restore
      // the neutral frame even if a throttled browser has passed that guard.
      if (mediaTime > action.guardEndFrame / fps) video.currentTime = action.endFrame / fps;
      completeAction();
    };
    const trackFrame: VideoFrameRequestCallback = (_now, metadata) => {
      if (disposed || mode !== "action") return;
      checkBoundary(metadata.mediaTime);
      if (mode === "action") requestFrame(trackFrame);
    };
    const timeupdate = () => checkBoundary();
    const acceptPrimedFrame = () => {
      if (disposed || mode !== "priming") return;
      if (!videoFrameHasAlpha(video)) { failFormat(); return; }
      decoded = true; showFrame(true);
      rest(3000);
    };
    const playing = () => {
      if (disposed) return;
      if (mode === "priming") {
        cancelFrame();
        if (video.requestVideoFrameCallback) requestFrame(acceptPrimedFrame);
        else acceptPrimedFrame();
      } else if (mode === "action") {
        watch(); cancelFrame();
        if (clip.actions?.length && video.requestVideoFrameCallback) requestFrame(trackFrame);
      }
    };
    const ended = () => {
      if (disposed || mode !== "action") return;
      // The video element remains mounted and displays its exact final rest frame.
      completeAction();
    };
    const metadata = () => {
      if (!Number.isFinite(video.duration) || Math.abs(video.duration - clip.duration) > 0.2) failFormat();
    };
    changePhase("priming"); showFrame(false);
    video.addEventListener("playing", playing);
    video.addEventListener("ended", ended);
    video.addEventListener("error", failFormat);
    video.addEventListener("loadedmetadata", metadata);
    video.addEventListener("timeupdate", timeupdate);
    video.muted = true;
    play(); // Decode once, then pause on the first frame until the action is due.
    return () => {
      disposed = true; clearTimers(); cancelFrame(); video.pause();
      requestAction.current = null; onVisible(false);
      video.removeEventListener("playing", playing); video.removeEventListener("ended", ended);
      video.removeEventListener("error", failFormat); video.removeEventListener("loadedmetadata", metadata);
      video.removeEventListener("timeupdate", timeupdate);
    };
  }, [clip, format, failed, retry, onVisible]);

  useEffect(() => {
    if (previousInteraction.current === interactionCount) return;
    previousInteraction.current = interactionCount;
    if (failed) { setFailed(false); setFormat("hevc"); setRetry(value => value + 1); }
    else requestAction.current?.();
  }, [interactionCount, failed]);

  return <div className="absolute inset-0" data-testid="companion-foreground-playback" data-visible={visible} data-phase={phase} data-action={actionId}>
    {!failed && <video key={format} ref={videoRef} crossOrigin="anonymous" src={clip[format]} muted playsInline preload="auto"
      disablePictureInPicture tabIndex={-1} data-testid="companion-foreground-video"
      className="absolute inset-0 h-full w-full object-contain" style={{ opacity: visible ? 1 : 0 }} />}
  </div>;
}
