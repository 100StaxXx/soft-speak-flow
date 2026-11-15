import { soundtrack } from '@/services/music/soundtrack';
import { ENCOUNTER_MUSIC } from '@/data/encounterMusic';
import { chooseUnplayedMedia, readMediaHistory, rememberMedia } from '@/utils/arcadeMediaRotation';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { globalAudio } from '@/utils/globalAudio';
import type { ActiveGame } from './GameSession';

// Games with their own musical clock must have exclusive soundtrack ownership.
const OWN_SOUNDTRACK: ReadonlySet<ActiveGame> = new Set(['eclipse_timing']);

export function useEncounterMusic(game: ActiveGame, active: boolean) {
  useEffect(() => active ? soundtrack.holdExclusive() : undefined, [active]);
  const activeRef = useRef(active);
  const selection = useRef<{game: ActiveGame; url: string} | null>(null);
  const syncRef = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    if (active) window.dispatchEvent(new Event("cosmiq:stop-story-narration"));
    activeRef.current = active;
    syncRef.current?.();
  }, [active]);

  useEffect(() => {
    if (OWN_SOUNDTRACK.has(game)) return;
    if (selection.current?.game !== game) {
      const historyKey = 'cosmiq:encounter-music:v1';
      const url = chooseUnplayedMedia(ENCOUNTER_MUSIC, readMediaHistory(historyKey));
      selection.current = {game, url};
      rememberMedia(historyKey, url);
    }
    const audio = new Audio(selection.current.url);
    audio.loop = true;
    audio.volume = 0.25;
    audio.preload = 'auto';
    let disposed = false;
    let pending = false;
    let muted = globalAudio.getMuted();
    const shouldPlay = () => !disposed && activeRef.current && !muted && !document.hidden;
    const sync = () => {
      audio.muted = muted;
      if (!shouldPlay()) { audio.pause(); return; }
      if (!audio.paused || pending) return;
      pending = true;
      // Retry on the next player gesture if WebKit blocks autoplay.
      void audio.play().catch(() => undefined).finally(() => {
        pending = false;
        if (!shouldPlay()) audio.pause();
      });
    };
    syncRef.current = sync;
    const unsubscribe = globalAudio.subscribe(value => { muted = value; sync(); });
    document.addEventListener('pointerdown', sync);
    document.addEventListener('keydown', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      disposed = true;
      syncRef.current = null;
      unsubscribe();
      document.removeEventListener('pointerdown', sync);
      document.removeEventListener('keydown', sync);
      document.removeEventListener('visibilitychange', sync);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [game]);
}
