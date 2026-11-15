import { isVoiceCaptureActive, VOICE_CAPTURE_ACTIVITY } from '@/services/voiceCaptureActivity';
import { useEffect, useRef, useState } from "react";
import { getCompanionHabitatVideoPosterPath } from "@/shared/companionHabitatVideo";
import { usePresentedVideoFrame } from "@/hooks/usePresentedVideoFrame";
import { CompanionHabitat } from "./CompanionHabitat";

type Props = { element?: string | null; stage: number; src: string; active: boolean; poster?: string };

/** Silent ambient loop, with the real habitat poster always underneath. */
export function CompanionHabitatVideo(props: Props) {
  // A fresh playback surface on re-entry prevents a stale "started" flag from
  // revealing a black frame while the newly mounted video decodes.
  return <HabitatVideoPlayback key={`${props.src}:${props.active}`} {...props} />;
}

function HabitatVideoPlayback({ element, stage, src, active, poster }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { presented: started, attach: attachVideo } = usePresentedVideoFrame(videoRef, src, active, true);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const posterSrc = poster ?? getCompanionHabitatVideoPosterPath(src);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !active || failed) return;
    let disposed = false;
    let playPending = false;
    const resume = () => {
      if (disposed || playPending || isVoiceCaptureActive() || document.visibilityState === "hidden") return;
      video.muted = true;
      playPending = true;
      void Promise.resolve(video.play()).then(() => {
        if (!disposed) setBlocked(false);
      }).catch(() => {
        // A denied autoplay can still be resumed inside the next user gesture.
        if (!disposed) setBlocked(true);
      }).finally(() => { playPending = false; });
    };
    const resumeIfPaused = () => { if (video.paused) resume(); };
    resume();
    // Safari can pause media during app switches or interruptions without
    // changing React visibility. Resume the same element, retaining its frame.
    video.addEventListener("pause", resumeIfPaused);
    video.addEventListener("canplay", resumeIfPaused);
    document.addEventListener("visibilitychange", resumeIfPaused);
    window.addEventListener("pageshow", resumeIfPaused);
    window.addEventListener(VOICE_CAPTURE_ACTIVITY, resumeIfPaused);
    return () => {
      disposed = true;
      video.removeEventListener("pause", resumeIfPaused);
      video.removeEventListener("canplay", resumeIfPaused);
      document.removeEventListener("visibilitychange", resumeIfPaused);
      window.removeEventListener("pageshow", resumeIfPaused);
      window.removeEventListener(VOICE_CAPTURE_ACTIVITY, resumeIfPaused);
      video.pause();
    };
  }, [active, failed]);

  useEffect(() => {
    if (!active || !blocked || failed) return;
    const resume = () => {
      if (isVoiceCaptureActive()) return;
      // Retry inside the user's gesture; iOS Low Power Mode may deny autoplay.
      void videoRef.current?.play()?.then(() => setBlocked(false)).catch(() => {});
    };
    document.addEventListener("touchend", resume, { passive: true });
    document.addEventListener("click", resume);
    return () => {
      document.removeEventListener("touchend", resume);
      document.removeEventListener("click", resume);
    };
  }, [active, blocked, failed]);

  return (
    <div aria-hidden="true" data-testid="companion-habitat-video" data-active={active} className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
      {!poster && <CompanionHabitat element={element} stage={stage} />}
      {posterSrc && !posterFailed && (
        <img
          data-testid="companion-habitat-video-poster"
          src={posterSrc}
          alt=""
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setPosterFailed(true)}
        />
      )}
      {active && !failed && (
        <video
          ref={attachVideo}
          data-testid="companion-habitat-video-player"
          src={src}
          muted
          autoPlay
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ opacity: started ? 1 : 0 }}
          onPlaying={() => setBlocked(false)}
          onPause={() => { if (active && !failed) setBlocked(true); }}
          onError={() => setFailed(true)}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-950/15" />
    </div>
  );
}
