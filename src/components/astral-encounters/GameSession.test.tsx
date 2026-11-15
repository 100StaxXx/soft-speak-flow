import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameSessionProvider, useGameSession, useGameState } from './GameSession';
import { useSimulationState, useTimerRegistry } from './gameLifecycle';

function Harness({ tick, ready }: { tick: () => void; ready: (time?: number) => void }) {
  const session = useGameSession()!;
  const [phase, setPhase] = useGameState<'showing' | 'playing' | 'paused'>('showing');
  const { registerTimeout, registerInterval, clearAllTimers } = useTimerRegistry();
  useEffect(() => { registerTimeout(ready, 1000); registerInterval(tick, 400); return clearAllTimers; }, [ready, tick, registerTimeout, registerInterval, clearAllTimers]);
  return <><output>{phase}</output><button onClick={() => session.setPaused(!session.paused)}>Toggle</button><button onClick={() => setPhase('playing')}>Legacy resume</button><button onClick={() => ready(session.now())}>Clock</button></>;
}

describe('shared game session', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
  it('freezes countdowns and intervals at their remaining delay, then resumes the interrupted phase', () => {
    const tick = vi.fn(), ready = vi.fn();
    render(<GameSessionProvider><Harness tick={tick} ready={ready} /></GameSessionProvider>);
    act(() => vi.advanceTimersByTime(600));
    expect(tick).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Toggle'));
    expect(screen.getByRole('status')).toHaveTextContent('paused');
    act(() => vi.advanceTimersByTime(10000));
    expect(tick).toHaveBeenCalledTimes(1); expect(ready).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Legacy resume'));
    expect(screen.getByRole('status')).toHaveTextContent('showing');
    act(() => vi.advanceTimersByTime(399)); expect(ready).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1)); expect(ready).toHaveBeenCalledTimes(1); expect(tick).toHaveBeenCalledTimes(2);
  });
  it('excludes a long pause from rhythm and power-up time', () => {
    const tick = vi.fn(), ready = vi.fn();
    render(<GameSessionProvider><Harness tick={tick} ready={ready} /></GameSessionProvider>);
    fireEvent.click(screen.getByText('Clock')); const start=ready.mock.calls.at(-1)![0];
    fireEvent.click(screen.getByText('Toggle')); act(() => vi.advanceTimersByTime(60000));
    fireEvent.click(screen.getByText('Clock')); expect(ready.mock.calls.at(-1)![0]).toBe(start);
    fireEvent.click(screen.getByText('Toggle')); act(() => vi.advanceTimersByTime(100));
    fireEvent.click(screen.getByText('Clock')); expect(ready.mock.calls.at(-1)![0]-start).toBe(100);
  });
  it('latches background pauses and cleans up all registered work on unmount', () => {
    const tick=vi.fn(), ready=vi.fn();
    const view=render(<GameSessionProvider><Harness tick={tick} ready={ready} /></GameSessionProvider>);
    fireEvent(window,new Event('blur'));
    expect(screen.getByRole('status')).toHaveTextContent('paused');
    fireEvent(window,new Event('focus'));
    expect(screen.getByRole('status')).toHaveTextContent('paused');
    view.unmount(); act(() => vi.advanceTimersByTime(10000));
    expect(tick).not.toHaveBeenCalled(); expect(ready).not.toHaveBeenCalled(); expect(vi.getTimerCount()).toBe(0);
  });
  it('reports active play only, and an exit dialog cannot be resumed from inside the game', () => {
    const tick=vi.fn(),ready=vi.fn(),running=vi.fn();
    const view=render(<GameSessionProvider onRunningChange={running}><Harness tick={tick} ready={ready}/></GameSessionProvider>);
    expect(running).toHaveBeenLastCalledWith(true);
    view.rerender(<GameSessionProvider forcedPaused onRunningChange={running}><Harness tick={tick} ready={ready}/></GameSessionProvider>);
    fireEvent.click(screen.getByText('Legacy resume')); expect(running).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('status')).toHaveTextContent('paused');
  });
  it('runs simulation collision commands once outside React render, even in Strict Mode', () => {
    const collision=vi.fn();
    function Simulation() { const [value,update]=useSimulationState(0); return <button onClick={()=>{update(v=>{collision();return v+1;});update(v=>v+1);}}>Value {value}</button>; }
    render(<StrictMode><Simulation/></StrictMode>);
    fireEvent.click(screen.getByText('Value 0')); expect(screen.getByText('Value 2')).toBeInTheDocument();
    expect(collision).toHaveBeenCalledTimes(1);
  });

});
