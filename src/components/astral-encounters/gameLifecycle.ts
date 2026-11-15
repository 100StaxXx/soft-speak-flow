import type { MiniGameResult } from '@/types/astralEncounters';
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { useGameSession } from './GameSession';
type TimerHandle = ReturnType<typeof setTimeout>;

export const useMountedRef = () => {
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  return mountedRef;
};

export const useTimerRegistry = () => {
  const session = useGameSession();
  const paused = session?.paused ?? false;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const sequence = useRef(0);
  type Entry = { callback: () => void; remaining: number; period: number | null; started: number; handle: ReturnType<typeof setTimeout> | null };
  const timers = useRef(new Map<TimerHandle, Entry>());
  const schedule = useCallback(function schedule(id: TimerHandle, entry: Entry) {
    if (pausedRef.current) return;
    entry.started = performance.now();
    entry.handle = setTimeout(() => {
      entry.handle = null;
      if (!timers.current.has(id)) return;
      if (entry.period === null) timers.current.delete(id);
      entry.callback();
      if (entry.period !== null && timers.current.has(id)) {
        entry.remaining = entry.period;
        schedule(id, entry);
      }
    }, entry.remaining);
  }, []);
  const clearTimer = useCallback((id: TimerHandle | null | undefined) => {
    if (id == null) return;
    const entry = timers.current.get(id);
    if (entry?.handle != null) clearTimeout(entry.handle);
    timers.current.delete(id);
  }, []);
  const register = useCallback((callback: () => void, delay: number, repeat: boolean) => {
    const id = ++sequence.current as unknown as TimerHandle;
    const entry: Entry = { callback, remaining: Math.max(0, delay), period: repeat ? Math.max(1, delay) : null, started: 0, handle: null };
    timers.current.set(id, entry);
    schedule(id, entry);
    return id;
  }, [schedule]);
  const registerTimeout = useCallback((callback: () => void, delay: number) => register(callback, delay, false), [register]);
  const registerInterval = useCallback((callback: () => void, delay: number) => register(callback, delay, true), [register]);
  const clearAllTimers = useCallback(() => { timers.current.forEach(entry => { if (entry.handle != null) clearTimeout(entry.handle); }); timers.current.clear(); }, []);
  useEffect(() => {
    timers.current.forEach((entry, id) => {
      if (paused && entry.handle != null) {
        entry.remaining = Math.max(0, entry.remaining - (performance.now() - entry.started));
        clearTimeout(entry.handle);
        entry.handle = null;
      } else if (!paused && entry.handle == null) schedule(id, entry);
    });
  }, [paused, schedule]);
  useEffect(() => clearAllTimers, [clearAllTimers]);
  return { registerTimeout, registerInterval, clearTimer, clearAllTimers };
};

export const useSingleCompletion = <TArgs extends unknown[]>(
  onComplete: (...args: TArgs) => void,
) => {
  const mountedRef = useMountedRef();
  const hasCompletedRef = useRef(false);

  const completeOnce = useCallback(
    (...args: TArgs) => {
      if (!mountedRef.current || hasCompletedRef.current) return false;
      hasCompletedRef.current = true;
      onComplete(...args);
      return true;
    },
    [mountedRef, onComplete],
  );

  return {
    completeOnce,
    hasCompletedRef,
  };
};

/** Simulation commands run once in the frame/event handler, never during React rendering.
 * This also lets collisions observe the previous command in the same frame. */
export function useSimulationState<T>(initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [snapshot, publish] = useState(initial);
  const current = useRef(snapshot);
  const update = useCallback<Dispatch<SetStateAction<T>>>((action) => {
    current.current = typeof action === 'function' ? (action as (value: T) => T)(current.current) : action;
    publish(current.current);
  }, []);
  return [snapshot, update];
}

/** A lost run retains its earned leaderboard score, but cannot count as a victory. */
export function defeatedResult(result: MiniGameResult): MiniGameResult {
  return { ...result, endReason: 'defeat', success: false, result: 'fail', accuracy: Math.min(49, result.accuracy) };
}
