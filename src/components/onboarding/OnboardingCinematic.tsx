import { useCinematicMusic } from '@/components/music/useCinematicMusic';
import { CINEMATIC_FINISHED_EVENT } from '@/services/music/soundtrack';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { safeLocalStorage } from '@/utils/storage';
import { isGloballyMuted, setGlobalMute, subscribeToGlobalMute } from '@/utils/globalAudio';


export function OnboardingCinematic({ scene, onComplete, onceKey }: {
  scene: 'invitation' | 'awakening'; onComplete: () => void; onceKey?: string;
}) {
  const reduced = useReducedMotion();
  const music = useCinematicMusic(scene === 'awakening' ? 'app' : 'onboarding');
  const [fallback, setFallback] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [needsGesture, setNeedsGesture] = useState(false);
  const [muted, setMuted] = useState(isGloballyMuted);
  useEffect(() => subscribeToGlobalMute(setMuted), []);
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(false);
  const mounted = useRef(false);
  const complete = useRef(onComplete);
  complete.current = onComplete;
  const finish = () => {
    if (done.current) return;
    done.current = true;
    video.current?.pause();
    music.finish();
    if (onceKey) safeLocalStorage.setItem(onceKey, 'seen');
    window.dispatchEvent(new Event(CINEMATIC_FINISHED_EVENT));
    complete.current();
  };
  const play = () => {
    const element = video.current;
    if (!element || done.current) return;
    void element.play().catch((error: unknown) => {
      if (!mounted.current || done.current || video.current !== element) return;
      // Browsers may require a tap for audible playback. Keep the cinematic
      // available instead of treating that policy as a broken media file.
      if (error && typeof error === 'object' && 'name' in error && error.name === 'NotAllowedError') setNeedsGesture(true);
      else setFallback(true);
    });
  };
  useEffect(() => {
    mounted.current = true;
    const element = video.current;
    if (onceKey && safeLocalStorage.getItem(onceKey) === 'seen') {
      done.current = true;
      complete.current();
    } else if (!reduced) play();
    return () => { mounted.current = false; element?.pause(); };
    // A scene is mounted once; toggling sound must not replay its opening.
  }, [onceKey, reduced]);
  useEffect(() => {
    if (reduced || needsGesture || fallback || done.current) return;
    const timer = setTimeout(() => setFallback(true), 20000);
    return () => clearTimeout(timer);
  }, [reduced, needsGesture, fallback]);
  const still = !!reduced || fallback;
  const toggleSound = () => {
    if (needsGesture) { play(); return; }
    const nextMuted = !muted;
    setMuted(nextMuted);
    setGlobalMute(nextMuted);
    if (video.current) video.current.muted = nextMuted;
    play();
  };
  return <motion.section initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.9, ease: 'easeInOut' }} aria-label={scene === 'invitation' ? 'An invitation to Cosmiq' : 'Your world awakens'} className="fixed inset-0 z-[120] overflow-hidden bg-[#100d22] text-white">
    {scene === 'invitation' && <img src="/onboarding-cinema/invitation-welcome.jpg" alt="" aria-hidden="true" className="hidden" />}
    <img src={`/onboarding-cinema/${scene}.jpg`} alt="A golden celestial gateway in a violet starfield" className="absolute inset-0 h-full w-full object-cover" />
    {!still && <video data-soundtrack-cinematic ref={video} src={`/onboarding-cinema/${scene}.mp4`} poster={`/onboarding-cinema/${scene}.jpg`} autoPlay muted={muted} playsInline preload="auto" onPlaying={() => { setPlaying(true); setNeedsGesture(false); if (video.current) music.progress(video.current); }} onTimeUpdate={() => { if (video.current && !done.current) music.progress(video.current); }} onEnded={finish} onError={() => setFallback(true)} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${playing ? 'opacity-100' : 'opacity-0'}`} />}
    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#100d22]/90 via-transparent to-[#100d22]/25" />
    <div className="absolute bottom-0 right-0 flex items-center gap-3 p-5 pb-safe-lg">
      {!still && <button type="button" className="flex h-11 w-11 items-center justify-center text-white/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-100" aria-label={needsGesture ? (muted ? 'Play intro' : 'Play intro with sound') : muted ? 'Turn sound on' : 'Mute sound'} onClick={toggleSound}>{needsGesture ? <Play className="h-5 w-5" /> : muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>}
      {still && <Button className="bg-amber-100 text-slate-950 hover:bg-amber-200" onClick={finish}>Continue</Button>}
      {!still && scene === 'awakening' && <Button variant="ghost" className="text-white/80" onClick={finish}>Skip intro</Button>}
    </div>
  </motion.section>;
}
