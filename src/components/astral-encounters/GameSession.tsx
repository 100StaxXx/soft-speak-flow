import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Pause, Play, Volume2, VolumeX, Vibrate } from 'lucide-react';
import { globalAudio } from '@/utils/globalAudio';
import './gameSession.css';
import './gameArt.css';
import { GameScenery } from './GameScenery';
import { useEncounterMusic } from './useEncounterMusic';

export const GAME_DETAILS = {
  word_rush: ['Word Rush', 'Decode the clue • unscramble the letters'],
  word_connect: ['Word Connect', '3 minutes • clear as many boards as you can'],
  number_merge: ['Number Merge', 'Slide matching tiles • keep building'],
  energy_beam: ['Energy Beam', 'Steer your ship • clear the waves'],
  tap_sequence: ['Tap Sequence', 'Watch the pattern • repeat it in order'],
  orb_match: ['Orb Match', 'Swap neighbors • match three or more'],
  galactic_match: ['Galactic Match', 'Remember the symbols • find each pair'],
  astral_frequency: ['Astral Frequency', 'Change lanes • collect crystals • avoid rocks'],
  eclipse_timing: ['Eclipse Timing', 'Tap each lane as notes reach the line'],
  starfall_dodge: ['Starfall Dodge', 'Dodge debris • collect the glowing crystals'],
  soul_serpent: ['Soul Serpent', 'Tap an edge or swipe • collect stardust'],
} as const;
export type ActiveGame = keyof typeof GAME_DETAILS;

type Session = { defeated: boolean; running: boolean; paused: boolean; setPaused: (paused: boolean) => void; setRunning: (running: boolean) => void; now: () => number; reportTime: (remaining: number, total: number) => void; remaining: number | null };
const SessionContext = createContext<Session | null>(null);
export const useGameSession = () => useContext(SessionContext);

export function GameSessionProvider({ children, forcedPaused = false, defeated = false, onRunningChange, onTimeChange }: {
  children: ReactNode; forcedPaused?: boolean; defeated?: boolean; onRunningChange?: (running: boolean) => void; onTimeChange?: (remaining: number, total: number) => void;
}) {
  const [userPaused, setPaused] = useState(false);
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const timeCallback = useRef(onTimeChange);
  timeCallback.current = onTimeChange;
  const reportTime = useCallback((left: number, total: number) => { setRemaining(left); timeCallback.current?.(left, total); }, []);
  const paused = !defeated && (userPaused || forcedPaused);
  const clock = useRef({ pausedAt: null as number | null, excluded: 0 });
  // Commit pause time before the next input/frame, without mutating during render.
  useLayoutEffect(() => {
    if (paused && clock.current.pausedAt === null) clock.current.pausedAt = performance.now();
    if (!paused && clock.current.pausedAt !== null) {
      clock.current.excluded += performance.now() - clock.current.pausedAt;
      clock.current.pausedAt = null;
    }
  }, [paused]);
  const now = useCallback(() => (clock.current.pausedAt ?? performance.now()) - clock.current.excluded, []);
  useEffect(() => {
    const hide = () => { if (document.hidden) setPaused(true); };
    const blur = () => setPaused(true);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('blur', blur);
    const nativeListener = Capacitor.isNativePlatform() ? App.addListener('appStateChange', ({ isActive }) => { if (!isActive) setPaused(true); }) : null;
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('blur', blur); void nativeListener?.then(handle => handle.remove()).catch(() => undefined); };
  }, []);
  useEffect(() => { onRunningChange?.(running && !paused); }, [running, paused, onRunningChange]);
  useEffect(() => () => onRunningChange?.(false), [onRunningChange]);
  const value = useMemo(() => ({ defeated, running, paused, setPaused, setRunning, now, reportTime, remaining }), [defeated, running, paused, now, reportTime, remaining]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/** Let each game finish with its own current score when encounter health reaches zero. */
export function useGameDefeat(onDefeat: () => void) {
  const defeated = useGameSession()?.defeated ?? false;
  const callback = useRef(onDefeat);
  callback.current = onDefeat;
  useEffect(() => { if (defeated) callback.current(); }, [defeated]);
}

/** Keep the interrupted phase intact, including pattern playback and transitions. */
export function useGameState<S extends string>(initial: S): [S, Dispatch<SetStateAction<S>>] {
  const session = useGameSession();
  const [state, setState] = useState(initial);
  const phase = session?.paused && !['complete', 'rating'].includes(state) ? 'paused' as S : state;
  const latest = useRef({ phase, session });
  latest.current = { phase, session };
  const set = useCallback<Dispatch<SetStateAction<S>>>(action => {
    const { phase: current, session: active } = latest.current;
    if (current === 'complete') return;
    const next = typeof action === 'function' ? action(current) : action;
    if (active && next === 'paused') { active.setPaused(true); return; }
    if (active?.paused && next === 'playing') { active.setPaused(false); return; }
    latest.current.phase = next;
    setState(next);
  }, []);
  const setRunning = session?.setRunning;
  useEffect(() => {
    setRunning?.(!['countdown', 'loading', 'rotate', 'permission', 'complete', 'rating', 'paused'].includes(phase));
  }, [phase, setRunning]);
  return [phase, set];
}

function GameSurface({ game, children }: { game: ActiveGame; children: ReactNode }) {
  const session = useGameSession()!;
  const [muted, setMuted] = useState(() => globalAudio.getMuted());
  const [haptics, setHaptics] = useState(() => { try { return localStorage.getItem('cosmiq-game-haptics') !== 'off'; } catch { return true; } });
  useEffect(() => globalAudio.subscribe(setMuted), []);
  useEncounterMusic(game, session.running && !session.paused);
  const [title, objective] = GAME_DETAILS[game];
  return <section className="cosmiq-game cosmiq-arcade-theme" data-game={game} data-paused={session.paused} aria-label={title}>
    <div className="cosmiq-game-toolbar">
      <div className="min-w-0"><div className="flex items-center gap-2"><h2 className="truncate">{title}</h2></div><p>{objective}</p></div>
      <div className="flex shrink-0">
        <button aria-label={muted ? 'Unmute game' : 'Mute game'} aria-pressed={muted} onClick={() => globalAudio.setMuted(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</button>
        <button aria-label="Haptic feedback" aria-pressed={haptics} onClick={() => { const next = !haptics; setHaptics(next); try { localStorage.setItem('cosmiq-game-haptics', next ? 'on' : 'off'); } catch { /* Optional preference. */ } }}><Vibrate /></button>
        <button aria-label={session.paused ? 'Resume game' : 'Pause game'} onClick={() => session.setPaused(!session.paused)}>{session.paused ? <Play /> : <Pause />}</button>
      </div>
    </div>
    {session.remaining !== null && <div className="cosmiq-round-clock" data-urgent={session.remaining <= 10} role="timer" aria-label="Time remaining" aria-live="off">
      <span>TIME LEFT</span><strong>{Math.floor(session.remaining / 60)}:{String(session.remaining % 60).padStart(2, '0')}</strong>
    </div>}
    <div className="cosmiq-game-playfield"><GameScenery key={game} game={game} paused={session.paused || !session.running} /><div className="cosmiq-game-content" ref={node => { if (node) node.inert = session.paused; }}>{children}</div>
      {session.paused && <div className="cosmiq-game-pause" role="dialog" aria-label="Game paused"><div className="cosmiq-pause-icon" aria-hidden="true"><Pause /></div><h3>Take your time</h3><p>Your game is paused.</p><button onClick={() => session.setPaused(false)}>Resume game</button></div>}
    </div>
  </section>;
}

export function withGameSession<P extends object>(Game: ComponentType<P>, game: ActiveGame) {
  function WrappedGame(props: P) {
    const parent = useGameSession();
    const content = <GameSurface game={game}><Game {...props} /></GameSurface>;
    return parent ? content : <GameSessionProvider>{content}</GameSessionProvider>;
  }
  WrappedGame.displayName = `GameSession(${game})`;
  return WrappedGame;
}
