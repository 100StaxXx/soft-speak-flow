import { GameSessionProvider } from './GameSession';
import { OrbMatchGame } from './OrbMatchGame';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AstralFrequencyGame } from './AstralFrequencyGame';
import { EclipseTimingGame } from './EclipseTimingGame';
import { EnergyBeamGame } from './EnergyBeamGame';
import { GalacticMatchGame } from './GalacticMatchGame';
import { SoulSerpentGame } from './SoulSerpentGame';
import { StarfallDodgeGame } from './StarfallDodgeGame';
import { TapSequenceGame } from './TapSequenceGame';
import { afterEach, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  fetchRandomTrack: vi.fn(),
  rateTrack: vi.fn(),
  incrementPlayCount: vi.fn(),
}));

vi.mock('framer-motion', () => {
  const passthrough = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => {
    const {
      animate: _animate,
      exit: _exit,
      initial: _initial,
      layout: _layout,
      transition: _transition,
      variants: _variants,
      whileHover: _whileHover,
      whileTap: _whileTap,
      ...domProps
    } = props;

    return <div {...domProps}>{children}</div>;
  };

  const motionProxy = new Proxy(
    {},
    {
      get: () => passthrough,
    },
  );

  return {
    motion: motionProxy,
    AnimatePresence: ({ children }: React.PropsWithChildren) => <>{children}</>,
  };
});

vi.mock('@/utils/soundEffects', () => ({
  playHabitComplete: vi.fn(),
  playMissionComplete: vi.fn(),
  playXPGain: vi.fn(),
}));

vi.mock('@react-three/fiber', () => ({
  Canvas: () => <div data-testid="mock-canvas" />,
  useFrame: vi.fn(),
  useThree: () => ({
    camera: {
      position: { set: vi.fn() },
      lookAt: vi.fn(),
    },
  }),
}));

vi.mock('@/hooks/useRhythmTrack', () => ({
  useRhythmTrack: () => ({
    track: null,
    isLoading: false,
    isGenerating: false,
    error: null,
    userRating: null,
    fetchRandomTrack: mocks.fetchRandomTrack,
    rateTrack: mocks.rateTrack,
    incrementPlayCount: mocks.incrementPlayCount,
  }),
}));

vi.mock('@/utils/orientationLock', () => ({
  lockToLandscape: vi.fn().mockResolvedValue(undefined),
  lockToPortrait: vi.fn().mockResolvedValue(undefined),
}));

const baseProps = {
  companionStats: { mind: 50, body: 50, soul: 50 },
  onComplete: vi.fn(),
  difficulty: 'easy' as const,
  isPractice: true,
};

beforeEach(() => {
  mocks.fetchRandomTrack.mockReset();
  mocks.fetchRandomTrack.mockResolvedValue(null);
  mocks.rateTrack.mockReset();
  mocks.rateTrack.mockResolvedValue(true);
  mocks.incrementPlayCount.mockReset();
  mocks.incrementPlayCount.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('active encounter games smoke', () => {
  it('renders Energy Beam without crashing', () => {
    render(<EnergyBeamGame {...baseProps} />);

    expect(screen.getByText('SCORE')).toBeInTheDocument();
    expect(screen.getByText('WAVE 1')).toBeInTheDocument();
  });

  it('renders Tap Sequence without crashing', () => {
    render(<TapSequenceGame {...baseProps} />);

    expect(screen.getByText('Memory Sequence')).toBeInTheDocument();
    expect(screen.getByText('No time limit')).toBeInTheDocument();
  });

  it('renders Galactic Match without crashing', () => {
    render(<GalacticMatchGame {...baseProps} />);

    expect(screen.getByText('Board 1')).toBeInTheDocument();
    expect(screen.getByText('Score:')).toBeInTheDocument();
  });

  it('renders Astral Frequency without crashing', () => {
    render(<AstralFrequencyGame {...baseProps} />);

    expect(screen.getByText('◀')).toBeInTheDocument();
    expect(screen.getByText('▶')).toBeInTheDocument();
  });

  it('renders Eclipse Timing without crashing', () => {
    render(<EclipseTimingGame {...baseProps} />);

    expect(screen.getByText('Loading music...')).toBeInTheDocument();
  });

  it('loads a rhythm track in compact encounter mode so battle music still plays', async () => {
    class FakeAudio extends EventTarget {
      preload = '';
      currentTime = 0;
      src: string;
      load = vi.fn(() => {
        this.dispatchEvent(new Event('canplaythrough'));
      });
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();

      constructor(src?: string) {
        super();
        this.src = src ?? '';
      }
    }

    const track = {
      id: 'track-1',
      audio_url: '/sounds/encounter-music.mp3',
      bpm: 128,
      duration_seconds: 30,
      genre: 'Synthwave',
    };

    mocks.fetchRandomTrack.mockResolvedValueOnce(track);
    const audioConstructor = vi.fn(function (src?: string) { return new FakeAudio(src); });
    vi.stubGlobal('Audio', audioConstructor);

    render(
      <EclipseTimingGame
        {...baseProps}
        compact
        isPractice={false}
      />,
    );

    await waitFor(() => expect(mocks.fetchRandomTrack).toHaveBeenCalledWith('easy'));
    await waitFor(() => expect(audioConstructor).toHaveBeenCalledWith('/sounds/encounter-music.mp3'));
  });

  it('renders Starfall Dodge without crashing', () => {
    render(<StarfallDodgeGame {...baseProps} />);

    expect(screen.getByText('Rotate Your Phone')).toBeInTheDocument();
  });

  it('renders Tap Sequence compact encounter layout without crashing', () => {
    const { container } = render(<TapSequenceGame {...baseProps} compact />);

    expect(container.querySelectorAll('.touch-target').length).toBeGreaterThan(0);
  });

  it('renders Galactic Match compact encounter layout without crashing', () => {
    render(<GalacticMatchGame {...baseProps} compact />);

    expect(screen.getByText('Score:')).toBeInTheDocument();
  });

  it('renders Galactic Match with the fullscreen height shell and inline reveal chip', () => {
    vi.useFakeTimers();

    try {
      render(<GalacticMatchGame {...baseProps} compact />);

      const root = screen.getByTestId('galactic-match-root');
      expect(root.className).toContain('w-full');
      expect(root.className).toContain('h-full');

      let revealChip: HTMLElement | null = null;
      for (let i = 0; i < 8 && !revealChip; i++) {
        act(() => {
          vi.advanceTimersByTime(1000);
        });
        revealChip = screen.queryByTestId('galactic-match-reveal-chip');
      }

      expect(revealChip).not.toBeNull();
      expect(revealChip?.className).not.toContain('-top-12');
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });

  it('renders Soul Serpent without crashing', () => {
    render(<SoulSerpentGame {...baseProps} />);

    expect(screen.getByRole('heading', { name: 'Soul Serpent', level: 2 })).toBeInTheDocument();
  });
});

const allEightGames = [EnergyBeamGame, TapSequenceGame, OrbMatchGame, GalacticMatchGame, AstralFrequencyGame, EclipseTimingGame, StarfallDodgeGame, SoulSerpentGame];
describe.each(allEightGames)('%s session controls', Game => {
  it('pauses without advancing score or damage, resumes, and removes timers on exit', async () => {
    vi.useFakeTimers();
    const complete=vi.fn(), damage=vi.fn();
    try {
      const view=render(<Game {...baseProps} compact isPractice={false} onComplete={complete} onDamage={damage} />);
      if (Game === StarfallDodgeGame) {
        await act(async () => { fireEvent.click(screen.getByRole('button', {name:'Continue'})); });
        fireEvent.click(screen.getByRole('button', {name:'Use Touch'}));
      }
      for (let i=0; i<12; i++) await act(async () => { await vi.advanceTimersByTimeAsync(500); });
      fireEvent.click(screen.getByRole('button', {name:'Pause game'}));
      expect(screen.getByRole('dialog', {name:'Game paused'})).toBeInTheDocument();
      const count=damage.mock.calls.length, completions=complete.mock.calls.length;
      const pausedText=view.container.textContent;
      await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
      expect(damage).toHaveBeenCalledTimes(count); expect(complete).toHaveBeenCalledTimes(completions);
      expect(view.container.textContent).toBe(pausedText);
      fireEvent.click(screen.getByRole('dialog', {name:'Game paused'}).querySelector('button')!);
      expect(view.container.querySelector('[data-paused="false"]')).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      view.unmount(); const finalCount=damage.mock.calls.length, finalCompletions=complete.mock.calls.length;
      await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
      expect(damage).toHaveBeenCalledTimes(finalCount); expect(complete).toHaveBeenCalledTimes(finalCompletions);
      expect(vi.getTimerCount()).toBe(0);
    } finally { cleanup(); vi.useRealTimers(); }
  });
});

it('Eclipse Timing falls back to a playable round after a rejected music request', async () => {
  vi.useFakeTimers(); mocks.fetchRandomTrack.mockRejectedValueOnce(new Error('offline'));
  try {
    render(<EclipseTimingGame {...baseProps} compact/>);
    for(let i=0;i<20;i++) await act(async()=>{await vi.advanceTimersByTimeAsync(500);});
    expect(screen.queryByText('Loading music...')).not.toBeInTheDocument();
    expect(screen.getByText(/Tap lanes when bars reach the line/)).toBeInTheDocument();
  } finally { cleanup(); vi.useRealTimers(); }
});


describe.each([StarfallDodgeGame])('%s timed round', Game => {
  it('finishes once at its own deadline, excluding a long pause', async () => {
    vi.useFakeTimers();
    // Keep hazards away from the player so this tests the deadline, not defeat.
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const complete = vi.fn();
    try {
      const times = vi.fn();
      const view = render(<GameSessionProvider onTimeChange={times}><Game {...baseProps} compact isPractice={false} onComplete={complete} /></GameSessionProvider>);
      if (Game === StarfallDodgeGame) {
        await act(async () => { fireEvent.click(screen.getByRole('button', {name:'Continue'})); });
        fireEvent.click(screen.getByRole('button', {name:'Use Touch'}));
      }
      const advance = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
      const initial = Game === StarfallDodgeGame ? 45 : 60;
      // Observe the internal clock: setup/loading/countdown do not count as play.
      for (let i=0; i<30 && times.mock.calls.at(-1)?.[0] === initial; i++) await advance(500);
      expect(times).toHaveBeenLastCalledWith(initial - 1, initial);
      expect(screen.queryByLabelText('Round time remaining')).not.toBeInTheDocument();
      expect(complete).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', {name:'Pause game'}));
      await advance(60000);
      expect(complete).not.toHaveBeenCalled();
      expect(times).toHaveBeenLastCalledWith(initial - 1, initial);
      expect(screen.queryByLabelText('Round time remaining')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('dialog', {name:'Game paused'}).querySelector('button')!);
      for (let i=0; i<56; i++) await advance(500);
      expect(complete).not.toHaveBeenCalled(); // Still under 30 active seconds.
      for (let i=0; i<100 && complete.mock.calls.length === 0; i++) await advance(500);
      expect(complete).toHaveBeenCalledTimes(1);
      expect(complete.mock.calls[0][0].accuracy).toBeGreaterThanOrEqual(0);
      expect(complete.mock.calls[0][0].accuracy).toBeLessThanOrEqual(100);
      await advance(10000);
      expect(complete).toHaveBeenCalledTimes(1);
      view.unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally { cleanup(); vi.useRealTimers(); }
  }, 20000);
});


it('finishes a rhythm round even when native audio playback stalls at zero', async () => {
  vi.useFakeTimers();
  const complete=vi.fn();
  class StalledAudio extends EventTarget {
    currentTime=0; preload=''; muted=false;
    load=()=>this.dispatchEvent(new Event('canplaythrough'));
    play=vi.fn().mockResolvedValue(undefined); pause=vi.fn();
  }
  vi.stubGlobal('Audio', StalledAudio);
  mocks.fetchRandomTrack.mockResolvedValueOnce({id:'stalled',audio_url:'/music.mp3',bpm:90,duration_seconds:38,beat_offset_ms:0,genre:'Chill hip-hop'});
  try {
    render(<EclipseTimingGame {...baseProps} compact isPractice={false} onComplete={complete}/>);
    for(let i=0;i<100;i++) await act(async()=>{await vi.advanceTimersByTimeAsync(500);});
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete.mock.calls[0][0].accuracy).toBe(0);
  } finally { cleanup(); vi.useRealTimers(); }
});

it('keeps the rendered serpent head continuous through turns, wraps, and pause/resume', async () => {
  vi.useFakeTimers();
  try {
    const view = render(<SoulSerpentGame {...baseProps} compact isPractice={false} />);
    for (let i = 0; i < 10; i++) await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    const svg = screen.getByRole('img', { name: 'Celestial serpent' });
    const size = Number(svg.getAttribute('width'));
    const position = () => {
      const transform = svg.querySelectorAll('g[transform*="rotate("]')[4].getAttribute('transform')!;
      const [, x, y] = transform.match(/translate\(([-\d.]+) ([-\d.]+)\)/)!;
      return [Number(x), Number(y)];
    };
    const step = async () => {
      const before = position();
      await act(async () => { await vi.advanceTimersByTimeAsync(16); });
      const after = position();
      const distance = after.map((value, index) => {
        const delta = Math.abs(value - before[index]);
        return Math.min(delta, size - delta);
      });
      // At easy speed, one rendered frame travels ~0.05 cells, including across a board edge.
      expect(Math.hypot(...distance)).toBeLessThan(size / 10 * .15);
    };
    for (const key of ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']) {
      fireEvent.keyDown(window, { key });
      for (let i = 0; i < 220; i++) await step();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Pause game' }));
    const paused = position();
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(position()).toEqual(paused);
    fireEvent.click(screen.getByRole('dialog', { name: 'Game paused' }).querySelector('button')!);
    for (let i = 0; i < 25; i++) await step();
    view.unmount();
  } finally { cleanup(); vi.useRealTimers(); }
}, 30000);


describe.each([SoulSerpentGame,OrbMatchGame,EnergyBeamGame,AstralFrequencyGame])('%s endless run',Game=>{
 it('survives the old deadline, pauses safely, and banks one score on request',async()=>{
  vi.useFakeTimers();const done=vi.fn();
  // Keep food off the unattended serpent's path: this checks the clock, not random defeat.
  vi.spyOn(Math, 'random').mockReturnValue(Game === EnergyBeamGame || Game === AstralFrequencyGame ? 0.99 : 0);
  try {
   render(<Game {...baseProps} compact isPractice={false} maxTimer={60} onComplete={done}/>);
   expect(screen.queryByRole('timer')).not.toBeInTheDocument();
   const advance=async(ms:number)=>act(async()=>{await vi.advanceTimersByTimeAsync(ms);});
   for(let i=0;i<10;i++)await advance(500);
   await advance(190000);expect(done).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Pause game'}));await advance(30000);expect(done).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('dialog',{name:'Game paused'}).querySelector('button')!);
   fireEvent.click(screen.getByRole('button',{name:'Finish run & see scores'}));await advance(2000);expect(done).toHaveBeenCalledTimes(1);
   await advance(30000);expect(done).toHaveBeenCalledTimes(1);
  } finally {cleanup();vi.useRealTimers();}
 },20000);
 it('still bounds practice and hides score banking during practice',async()=>{
  vi.useFakeTimers();const done=vi.fn();
  try {
   render(<Game {...baseProps} compact isPractice maxTimer={30} onComplete={done}/>);
   expect(screen.queryByRole('button',{name:'Finish run & see scores'})).not.toBeInTheDocument();
   for(let i=0;i<80;i++)await act(async()=>{await vi.advanceTimersByTimeAsync(500);});
   expect(done).toHaveBeenCalledTimes(1);
  }finally{cleanup();vi.useRealTimers();}
 },20000);
});

it('runs a full song beyond the old game caps, excludes pauses, and still recovers stalled audio',async()=>{
 vi.useFakeTimers();const done=vi.fn(),times=vi.fn();
 class FullSongAudio extends EventTarget {currentTime=0;preload='';muted=false;load=()=>this.dispatchEvent(new Event('canplaythrough'));play=vi.fn().mockResolvedValue(undefined);pause=vi.fn();}
 vi.stubGlobal('Audio',FullSongAudio);
 mocks.fetchRandomTrack.mockResolvedValueOnce({id:'full-song',audio_url:'/full-song.mp3',bpm:90,duration_seconds:210,beat_offset_ms:0,genre:'Chill hip-hop'});
 try {
  render(<GameSessionProvider onTimeChange={times}><EclipseTimingGame {...baseProps} compact isPractice={false} onComplete={done}/></GameSessionProvider>);
  for(let i=0;i<20&&(times.mock.calls.at(-1)?.[1]!==213||times.mock.calls.at(-1)?.[0]!==212);i++)await act(async()=>{await vi.advanceTimersByTimeAsync(500);});
  expect(times.mock.calls.at(-1)?.[1]).toBe(213);
  expect(times.mock.calls.at(-1)?.[0]).toBe(212);
  fireEvent.click(screen.getByRole('button',{name:'Pause game'}));await act(async()=>{await vi.advanceTimersByTimeAsync(60000);});expect(done).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('dialog',{name:'Game paused'}).querySelector('button')!);
  await act(async()=>{await vi.advanceTimersByTimeAsync(185000);});expect(done).not.toHaveBeenCalled();
  for(let i=0;i<30&&!done.mock.calls.length;i++)await act(async()=>{await vi.advanceTimersByTimeAsync(1000);});
  expect(done).toHaveBeenCalledTimes(1);
 }finally{cleanup();vi.unstubAllGlobals();vi.useRealTimers();}
});


describe.each(allEightGames)('%s terminal defeat', Game => {
  it('ends once with its earned score when health runs out, including while paused', async () => {
    vi.useFakeTimers();
    const done=vi.fn(),damage=vi.fn();
    try {
      const content=<Game {...baseProps} compact isPractice={false} onComplete={done} onDamage={damage}/>;
      const view=render(<GameSessionProvider>{content}</GameSessionProvider>);
      if(Game===StarfallDodgeGame){
        await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Continue'})));
        fireEvent.click(screen.getByRole('button',{name:'Use Touch'}));
      }
      for(let i=0;i<10;i++)await act(async()=>{await vi.advanceTimersByTimeAsync(500);});
      expect(done).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button',{name:'Pause game'}));
      view.rerender(<GameSessionProvider defeated>{content}</GameSessionProvider>);
      await act(async()=>{await vi.advanceTimersByTimeAsync(2000);});
      expect(done).toHaveBeenCalledTimes(1);
      expect(done.mock.calls[0][0]).toMatchObject({success:false,result:'fail',endReason:'defeat',highScoreValue:expect.any(Number)});
      const damageCount=damage.mock.calls.length;
      await act(async()=>{await vi.advanceTimersByTimeAsync(20000);});
      expect(done).toHaveBeenCalledTimes(1);
      expect(damage).toHaveBeenCalledTimes(damageCount);
      expect(screen.queryByRole('dialog',{name:'Game paused'})).not.toBeInTheDocument();
      view.unmount();expect(vi.getTimerCount()).toBe(0);
    } finally {cleanup();vi.useRealTimers();}
  });
});


it('Astral Frequency ends on the final asteroid collision and retains earned points', async () => {
  vi.useFakeTimers();
  const done = vi.fn();
  const damage = vi.fn();
  try {
    render(<AstralFrequencyGame {...baseProps} onComplete={done} onDamage={damage} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(3500); });
    // Spawn one crystal in the middle lane, then three asteroids. Collision is
    // simulated independently of rendering, so even skipped visual frames count.
    let randomCall = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => {
      const index = randomCall++;
      return index === 0 ? 0.8 : 0.5;
    });
    for (let i = 0; i < 80 && !done.mock.calls.length; i++) {
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    }
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({ endReason: 'defeat', result: 'fail' });
    expect(done.mock.calls[0][0].gameStats.score).toBe(10);
    expect(damage.mock.calls.filter(([event]) => event.target === 'player')).toHaveLength(3);
    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(done).toHaveBeenCalledTimes(1);
    expect(damage.mock.calls.filter(([event]) => event.target === 'player')).toHaveLength(3);
  } finally { cleanup(); vi.useRealTimers(); }
});

it('Starfall ends when repeated debris hits consume its final life', async () => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  const done = vi.fn();
  const damage = vi.fn();
  try {
    render(<StarfallDodgeGame {...baseProps} onComplete={done} onDamage={damage} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Continue' })); });
    fireEvent.click(screen.getByRole('button', { name: 'Use Touch' }));
    for (let i = 0; i < 180 && done.mock.calls.length === 0; i++) {
      await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    }
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({ endReason: 'defeat', result: 'fail' });
    const hitCount = damage.mock.calls.filter(([event]) => event.target === 'player').length;
    expect(hitCount).toBe(3);
    await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
    expect(done).toHaveBeenCalledTimes(1);
    expect(damage.mock.calls.filter(([event]) => event.target === 'player')).toHaveLength(hitCount);
  } finally { cleanup(); vi.useRealTimers(); }
});


it('Astral Beats ends at the displayed miss limit instead of granting a second wind', async () => {
  vi.useFakeTimers();
  const done = vi.fn();
  try {
    render(<EclipseTimingGame {...baseProps} compact onComplete={done} />);
    for (let i = 0; i < 100 && done.mock.calls.length === 0; i++) {
      await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    }
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({ endReason: 'defeat', result: 'fail', highScoreValue: 0, gameStats: { misses: 10 } });
    await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
    expect(done).toHaveBeenCalledTimes(1);
  } finally { cleanup(); vi.useRealTimers(); }
});


it('stops a playing song on defeat and retains points already earned', async () => {
  vi.useFakeTimers();
  const done = vi.fn();
  class PlayingAudio extends EventTarget {
    static instance: PlayingAudio;
    startedAt: number | null = null;
    offset = 0;
    preload = '';
    muted = false;
    constructor() { super(); PlayingAudio.instance = this; }
    get currentTime() { return this.offset + (this.startedAt === null ? 0 : (performance.now() - this.startedAt) / 1000); }
    set currentTime(value: number) { this.offset = value; if (this.startedAt !== null) this.startedAt = performance.now(); }
    load = () => this.dispatchEvent(new Event('canplaythrough'));
    play = vi.fn(async () => { this.startedAt = performance.now(); });
    pause = vi.fn(() => { this.offset = this.currentTime; this.startedAt = null; });
  }
  vi.stubGlobal('Audio', PlayingAudio);
  mocks.fetchRandomTrack.mockResolvedValueOnce({ id: 'defeat-song', audio_url: '/test.mp3', bpm: 90, duration_seconds: 210, beat_offset_ms: 0 });
  try {
    render(<EclipseTimingGame {...baseProps} compact isPractice={false} onComplete={done} />);
    for (let i = 0; i < 90; i++) {
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      for (const key of ['a', 's', 'd']) fireEvent.keyDown(window, { key });
    }
    expect(done).not.toHaveBeenCalled();
    for (let i = 0; i < 160 && !done.mock.calls.length; i++) {
      await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    }
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0].endReason).toBe('defeat');
    expect(done.mock.calls[0][0].highScoreValue).toBeGreaterThan(0);
    expect(PlayingAudio.instance.pause).toHaveBeenCalled();
    const stoppedAt = PlayingAudio.instance.currentTime;
    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(PlayingAudio.instance.currentTime).toBe(stoppedAt);
    expect(done).toHaveBeenCalledTimes(1);
  } finally { cleanup(); vi.useRealTimers(); }
});
