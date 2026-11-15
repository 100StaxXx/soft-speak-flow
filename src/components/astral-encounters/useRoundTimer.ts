import { useEffect, useRef, useState } from 'react';
import { useGameSession } from './GameSession';
import { roundDuration } from './roundDuration';

const inactivePhases = new Set(['countdown', 'loading', 'rotate', 'permission', 'paused', 'complete', 'rating']);

/** One budget for the whole round, including level/reveal/second-wind transitions.
 * Setup, countdown, background time and explicit pauses never consume that budget. */
export function useRoundTimer(phase: string, onElapsed: () => void, seconds?: number, enabled = true, maximumSeconds = 180) {
  const duration = roundDuration(seconds, maximumSeconds);
  const [remaining, setRemaining] = useState(duration);
  const elapsed = useRef(0);
  const finished = useRef(false);
  const latest = useRef(onElapsed);
  latest.current = onElapsed;
  const session = useGameSession();
  const reportTime = session?.reportTime;
  const running = enabled && !inactivePhases.has(phase) && !session?.paused;

  useEffect(() => { if (enabled) reportTime?.(remaining, duration); }, [remaining, duration, reportTime, enabled]);
  useEffect(() => {
    if (!running || finished.current) return;
    const started = performance.now();
    const left = () => Math.max(0, duration * 1000 - elapsed.current - (performance.now() - started));
    const tick = () => setRemaining(Math.ceil(left() / 1000));
    const interval = setInterval(tick, 100);
    const deadline = setTimeout(() => {
      if (finished.current) return;
      finished.current = true;
      setRemaining(0);
      latest.current();
    }, left());
    return () => {
      elapsed.current += performance.now() - started;
      clearInterval(interval);
      clearTimeout(deadline);
    };
  }, [duration, running]);
  return { remaining, duration };
}
