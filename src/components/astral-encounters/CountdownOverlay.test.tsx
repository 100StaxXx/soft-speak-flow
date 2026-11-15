import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CountdownOverlay } from './GameHUD';
describe('shared game countdown', () => {
  afterEach(() => { vi.useRealTimers(); });
  it('shows every count and GO, then starts exactly once after three seconds', () => {
    vi.useFakeTimers(); const complete=vi.fn();
    const { rerender }=render(<CountdownOverlay count={3} title="Orb Match" onComplete={complete}/>);
    expect(screen.getByRole('status')).toHaveAccessibleName('Orb Match, starting in 3');
    for(const value of [2,1,0]) { act(()=>vi.advanceTimersByTime(840)); expect(screen.getByText(value || 'GO')).toBeInTheDocument(); }
    expect(complete).not.toHaveBeenCalled();
    act(()=>vi.advanceTimersByTime(480)); expect(complete).toHaveBeenCalledTimes(1);
    rerender(<CountdownOverlay count={3} title="Orb Match" onComplete={()=>complete()}/>);
    act(()=>vi.advanceTimersByTime(4000)); expect(complete).toHaveBeenCalledTimes(1);
  });
  it('cleans up when the game exits during the countdown', () => {
    vi.useFakeTimers(); const complete=vi.fn();
    const {unmount}=render(<CountdownOverlay count={3} onComplete={complete}/>);
    act(()=>vi.advanceTimersByTime(840)); unmount();
    act(()=>vi.advanceTimersByTime(5000)); expect(complete).not.toHaveBeenCalled();
  });
});
