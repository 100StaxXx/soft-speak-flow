import { useEffect, useState, useSyncExternalStore } from 'react';
import { Music2, VolumeX } from 'lucide-react';
import { soundtrack, CINEMATIC_FINISHED_EVENT, type MusicTrack } from '@/services/music/soundtrack';
import { safeLocalStorage } from '@/utils/storage';
import { resumeFirstDayLesson } from '@/features/storybook/firstDayLessons';
import { globalAudio } from '@/utils/globalAudio';

export function useSoundtrack(enabled: boolean, track: MusicTrack = 'onboarding') {
  useEffect(() => enabled ? soundtrack.acquire(track) : undefined, [enabled, track]);
}
export function AppSoundtrack({ userId, completed, data, enabled }: {
  userId?: string; completed?: boolean | null; data: unknown; enabled: boolean;
}) {
  const [, refresh] = useState(0);
  useEffect(() => {
    const changed = () => refresh(value => value + 1);
    window.addEventListener(CINEMATIC_FINISHED_EVENT, changed);
    return () => window.removeEventListener(CINEMATIC_FINISHED_EVENT, changed);
  }, []);
  const onboarding = (data || {}) as Record<string, unknown>;
  const progress = onboarding.guided_tutorial as Record<string, unknown> | undefined;
  const awaitingBridge = onboarding.tutorial_experience === 'first_day' && progress?.eligible === true &&
    !progress.completed && !progress.dismissed && resumeFirstDayLesson(progress) === 0 &&
    safeLocalStorage.getItem(`cosmiq:welcome-cinema:v1:${userId}:awakening`) !== 'seen';
  useSoundtrack(Boolean(userId && completed && enabled && !awaitingBridge), 'app');
  return null;
}
export function OnboardingMusic({ enabled }: { enabled: boolean }) {
  useSoundtrack(enabled);
  const settings = useSyncExternalStore(soundtrack.subscribe, soundtrack.getSnapshot);
  const [muted, setMuted] = useState(globalAudio.getMuted());
  useEffect(() => globalAudio.subscribe(setMuted), []);
  if (!enabled) return null;
  const audible = settings.enabled && !muted;
  return <button type="button" aria-label={audible ? 'Mute music' : 'Play music'}
    className="fixed right-3 z-[110] flex h-11 w-11 items-center justify-center text-amber-100 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-100"
    style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
    onClick={() => { if (muted) globalAudio.setMuted(false); soundtrack.setSettings({ enabled: !audible }); }}>
    {audible ? <Music2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
  </button>;
}
