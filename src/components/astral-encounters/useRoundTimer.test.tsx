import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameSessionProvider } from './GameSession';
import { useRoundTimer } from './useRoundTimer';
import { roundDuration } from './roundDuration';

function Harness({ phase, done, seconds }: { phase: string; done: () => void; seconds?: number }) {
  const { remaining } = useRoundTimer(phase, done, seconds);
  return <output>{remaining}</output>;
}
describe('bounded round clock', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  it.each([undefined, 0, 12, 30, 40, 45, 90, 120, NaN, Infinity])('bounds a legacy duration of %s', seconds => {
    expect(roundDuration(seconds)).toBeGreaterThanOrEqual(30);
    expect(roundDuration(seconds)).toBeLessThanOrEqual(180);
  });
  it('counts level/reveal transitions in one budget and uses the latest completion callback', () => {
    const old=vi.fn(), done=vi.fn();
    const view=render(<GameSessionProvider><Harness phase="countdown" done={old}/></GameSessionProvider>);
    act(()=>vi.advanceTimersByTime(60000)); expect(old).not.toHaveBeenCalled();
    view.rerender(<GameSessionProvider><Harness phase="playing" done={old}/></GameSessionProvider>);
    act(()=>vi.advanceTimersByTime(20000));
    view.rerender(<GameSessionProvider><Harness phase="levelComplete" done={done}/></GameSessionProvider>);
    act(()=>vi.advanceTimersByTime(10000));
    view.rerender(<GameSessionProvider><Harness phase="revealing" done={done}/></GameSessionProvider>);
    act(()=>vi.advanceTimersByTime(9999)); expect(done).not.toHaveBeenCalled();
    act(()=>vi.advanceTimersByTime(1)); expect(done).toHaveBeenCalledTimes(1); expect(old).not.toHaveBeenCalled();
    act(()=>vi.advanceTimersByTime(60000)); expect(done).toHaveBeenCalledTimes(1);
  });
  it('preserves fractional time through forced pauses and cancels on unmount', () => {
    const done=vi.fn();
    const view=render(<GameSessionProvider><Harness phase="playing" done={done}/></GameSessionProvider>);
    act(()=>vi.advanceTimersByTime(12345));
    view.rerender(<GameSessionProvider forcedPaused><Harness phase="playing" done={done}/></GameSessionProvider>);
    act(()=>vi.advanceTimersByTime(60000)); expect(done).not.toHaveBeenCalled();
    view.rerender(<GameSessionProvider><Harness phase="playing" done={done}/></GameSessionProvider>);
    act(()=>vi.advanceTimersByTime(27654)); expect(done).not.toHaveBeenCalled();
    act(()=>vi.advanceTimersByTime(1)); expect(done).toHaveBeenCalledTimes(1);
    view.unmount(); expect(vi.getTimerCount()).toBe(0);
  });
});
