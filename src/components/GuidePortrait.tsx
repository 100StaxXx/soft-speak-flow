import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Loader2, Play, RotateCcw, X } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { MentorAvatar } from "@/components/MentorAvatar";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { loadMentorImage, resolveMentorImageSource } from "@/utils/mentorImageLoader";
import { getGuideVideo } from "@/lib/guideVideos";
import { resolveMentorSlugAlias } from "@/lib/mentorRoster";
import "./guidePortrait.css";

type GuidePortraitProps = ComponentProps<typeof MentorAvatar> & { trigger?: ReactNode; wrapperClassName?: string };

function GuideVideo({ src, poster, name }: { src: string; poster?: string; name: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const reducedMotion = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setReady(false);
    setFailed(false);
    setSlow(false);
    setPlaying(false);
    const timeout = window.setTimeout(() => setSlow(true), 15000);
    const pauseWhenHidden = () => { if (document.hidden) video.pause(); };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    if (!reducedMotion && !document.hidden) {
      void video.play().catch(() => setPlaying(false));
    }
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [src, attempt, reducedMotion]);

  const startPlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    void video.play().catch(() => { setPlaying(false); setSlow(true); });
  };

  return (
    <>
      <div className="relative flex min-h-0 items-center justify-center overflow-hidden bg-black">
        <video
          key={`${src}-${attempt}-${Boolean(reducedMotion)}`}
          ref={videoRef}
          src={src}
          poster={poster}
          aria-label={`${name} animated portrait`}
          className="block w-full object-contain"
          style={{ maxHeight: "min(68dvh, calc(100dvh - 11rem))" }}
          muted loop playsInline preload="auto"
          onCanPlay={() => { setReady(true); setSlow(false); }}
          onPlaying={() => { setPlaying(true); setReady(true); setSlow(false); }}
          onPause={() => setPlaying(false)}
          onError={() => { setFailed(true); setPlaying(false); }}
        />
        {!ready && !failed && !slow && (
          <span role="status" className="absolute bottom-4 inline-flex items-center gap-2 rounded-full bg-black/70 px-3 py-2 text-xs text-white">
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> Loading animation
          </span>
        )}
        {!playing && !failed && !(slow && !ready) && (
          <button type="button" aria-label="Play guide animation" className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white backdrop-blur-md focus-visible:ring-2 focus-visible:ring-primary" onClick={startPlayback}>
            <Play aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
      </div>
      {(failed || (slow && !ready)) && (
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <p role="status" className="text-xs leading-relaxed text-white/65">
            {failed ? "The animation couldn’t load. Try again." : "Taking a little longer. You can retry."}
          </p>
          <button type="button" className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-white/20 px-4 text-sm text-white focus-visible:ring-2 focus-visible:ring-primary" onClick={() => setAttempt(value => value + 1)}>
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        </div>
      )}
    </>
  );
}

/** Only the Guide tab portraits expand; navigation avatars remain navigation. */
export function GuidePortrait({trigger,wrapperClassName = "",...props}: GuidePortraitProps) {
  const [open, setOpen] = useState(false);
  const [poster, setPoster] = useState<string>();
  const video = getGuideVideo(props.mentorSlug);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setPoster(undefined);
    void resolveMentorImageSource(props.mentorSlug, props.avatarUrl).then(source => {
      if (!cancelled) setPoster(source || undefined);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [open, props.mentorSlug, props.avatarUrl]);

  return (
    <span className={`inline-flex shrink-0 ${wrapperClassName}`} onClick={event => event.stopPropagation()}>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button type="button" aria-label={`Expand ${props.mentorName}`} className="group relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-background">
            {trigger ?? <MentorAvatar {...props} />}
          </button>
        </DialogTrigger>
        <DialogContent hideCloseButton aria-describedby={undefined} className="w-[calc(100%_-_1.5rem)] max-w-xl gap-0 overflow-hidden rounded-3xl border-white/15 bg-[#0c1120] p-0 shadow-2xl motion-reduce:animate-none">
          <div className="flex items-center justify-between gap-3 px-5 py-3">
            <DialogTitle className="guide-portrait-name min-w-0 flex-1" data-mentor={resolveMentorSlugAlias(props.mentorSlug) ?? props.mentorSlug}>
              {props.mentorName}
            </DialogTitle>
            <DialogClose className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-primary" aria-label="Close guide">
              <X className="h-5 w-5" />
            </DialogClose>
          </div>
          {open && (video ? (
            <GuideVideo key={props.mentorSlug} src={video} poster={poster} name={props.mentorName} />
          ) : (
            <img src={poster} alt={props.mentorName} className="w-full object-contain" style={{ maxHeight: "min(68dvh, calc(100dvh - 11rem))" }} onError={() => { void loadMentorImage(props.mentorSlug).then(source => { if (source && source !== poster) setPoster(source); }).catch(() => undefined); }} />
          ))}
        </DialogContent>
      </Dialog>
    </span>
  );
}
