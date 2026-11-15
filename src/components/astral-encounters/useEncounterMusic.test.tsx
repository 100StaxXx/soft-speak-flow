import { ENCOUNTER_MUSIC } from '@/data/encounterMusic';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEncounterMusic } from './useEncounterMusic';
import { GameSessionProvider, useGameState, withGameSession, type ActiveGame } from './GameSession';
import { globalAudio } from '@/utils/globalAudio';

const players: FakeAudio[] = [];
class FakeAudio {
  paused = true; muted = false; loop = false; volume = 1; preload = ''; currentTime = 0;
  play = vi.fn(async () => { this.paused = false; });
  pause = vi.fn(() => { this.paused = true; });
  removeAttribute = vi.fn(); load = vi.fn();
  constructor(readonly src: string) { players.push(this); }
}
beforeEach(() => { players.length = 0; vi.stubGlobal('Audio', FakeAudio); globalAudio.setMuted(false); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('encounter soundtrack', () => {
  it.each(['energy_beam','tap_sequence','orb_match','galactic_match','astral_frequency','starfall_dodge','soul_serpent','word_rush','word_connect','number_merge'] as ActiveGame[])('plays a quiet looping track for %s, only during active play', async game => {
    const view = renderHook(({active}) => useEncounterMusic(game, active), { initialProps: { active: false } });
    const audio = players[0];
    expect(audio.play).not.toHaveBeenCalled();
    view.rerender({ active: true });
    await act(async () => {});
    expect(ENCOUNTER_MUSIC).toContain(audio.src); expect(audio.loop).toBe(true); expect(audio.volume).toBe(0.25);
    expect(audio.play).toHaveBeenCalledTimes(1);
    audio.currentTime = 12;
    view.rerender({ active: false }); expect(audio.paused).toBe(true);
    view.rerender({ active: true }); await act(async () => {});
    expect(audio.currentTime).toBe(12); expect(audio.play).toHaveBeenCalledTimes(2);
    view.unmount(); expect(audio.paused).toBe(true); expect(audio.removeAttribute).toHaveBeenCalledWith('src');
    fireEvent.pointerDown(document); expect(audio.play).toHaveBeenCalledTimes(2);
  });
  it('never creates battle audio for rhythm and releases it before switching games', async () => {
    const view = renderHook(({game}) => useEncounterMusic(game, true), {initialProps: {game: 'eclipse_timing' as ActiveGame}});
    expect(players).toHaveLength(0);
    view.rerender({game: 'orb_match'}); await act(async () => {});
    expect(players[0].paused).toBe(false);
    view.rerender({game: 'eclipse_timing'}); expect(players[0].paused).toBe(true);
    fireEvent.pointerDown(document); expect(players).toHaveLength(1); expect(players[0].play).toHaveBeenCalledTimes(1);
  });
  it('honors mute and retries blocked autoplay on the next touch', async () => {
    const view = renderHook(({active}) => useEncounterMusic('energy_beam', active), {initialProps: {active: false}});
    const audio=players[0]; audio.play.mockRejectedValueOnce(new Error('NotAllowedError'));
    view.rerender({active:true}); await act(async () => {});
    fireEvent.pointerDown(document); await act(async () => {}); expect(audio.paused).toBe(false);
    act(() => globalAudio.setMuted(true)); expect(audio.paused).toBe(true); expect(audio.muted).toBe(true);
    fireEvent.pointerDown(document); expect(audio.play).toHaveBeenCalledTimes(2);
    act(() => globalAudio.setMuted(false)); await act(async () => {}); expect(audio.paused).toBe(false);
  });
  it('cannot revive audio when a pending play resolves after exit', async () => {
    let resolve!: () => void;
    const view=renderHook(({active}) => useEncounterMusic('orb_match',active),{initialProps:{active:false}});
    const audio=players[0]; audio.play.mockImplementationOnce(() => new Promise<void>(done => {resolve=() => {audio.paused=false;done();};}));
    view.rerender({active:true}); view.unmount();
    await act(async () => {resolve();}); expect(audio.paused).toBe(true);
  });
  it('follows the actual session through pause, backgrounding, forced exit confirmation and completion', async () => {
    const Game=withGameSession(function TestGame() {
      const [,setPhase]=useGameState<'playing' | 'complete'>('playing'); return <button onClick={() => setPhase('complete')}>Finish</button>;
    }, 'soul_serpent');
    const view=render(<GameSessionProvider><Game/></GameSessionProvider>); await act(async () => {});
    const audio=players[0]; expect(audio.paused).toBe(false);
    fireEvent.click(screen.getByRole('button',{name:'Pause game'})); expect(audio.paused).toBe(true);
    fireEvent.click(screen.getByRole('dialog',{name:'Game paused'}).querySelector('button')!); await act(async () => {}); expect(audio.paused).toBe(false);
    fireEvent(window,new Event('blur')); expect(audio.paused).toBe(true);
    fireEvent(window,new Event('focus')); expect(audio.paused).toBe(true);
    fireEvent.click(screen.getByRole('dialog',{name:'Game paused'}).querySelector('button')!); await act(async () => {});
    view.rerender(<GameSessionProvider forcedPaused><Game/></GameSessionProvider>); expect(audio.paused).toBe(true);
    view.rerender(<GameSessionProvider><Game/></GameSessionProvider>); await act(async () => {}); expect(audio.paused).toBe(false);
    fireEvent.click(screen.getByText('Finish')); expect(audio.paused).toBe(true);
  });
});

it('rotates every encounter song before repeating without consuming one for Astral Beats', () => {
 localStorage.clear();const seen:string[]=[];
 for(let n=0;n<15;n++) {
  const rhythm=renderHook(()=>useEncounterMusic('eclipse_timing',true));rhythm.unmount();
  const view=renderHook(()=>useEncounterMusic('soul_serpent',false));
  const url=players.at(-1)!.src;expect(seen.slice(-4)).not.toContain(url);seen.push(url);view.unmount();
 }
 expect(new Set(seen).size).toBe(ENCOUNTER_MUSIC.length);
});
