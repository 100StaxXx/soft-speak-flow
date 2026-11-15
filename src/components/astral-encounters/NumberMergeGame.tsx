import { useCallback, useEffect, useRef, useState } from 'react';
import type { PuzzleGameProps } from './WordGames';
import { useGameDefeat, useGameState, withGameSession } from './GameSession';
import { CountdownOverlay } from './GameHUD';
import { FinishRunButton } from './FinishRunButton';
import { defeatedResult } from './gameLifecycle';
import { gradeRound } from './roundScoring';
import { useRoundTimer } from './useRoundTimer';
import { hasMergeMoves, moveNumbers, newMergeBoard, spawnNumber, type MergeDirection } from './numberMergeEngine';
import './puzzleGames.css';

function NumberMerge({ onComplete, onDamage, isPractice = false, maxTimer }: PuzzleGameProps) {
  const [phase, setPhase] = useGameState<'countdown' | 'playing' | 'paused' | 'complete'>('countdown');
  const [snapshot, setSnapshot] = useState(() => ({ board: newMergeBoard(), score: 0, moves: 0, gained: 0 }));
  const run = useRef(snapshot); const finished = useRef(false);
  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => { if (phase !== 'playing') touch.current = null; }, [phase]);
  const finish = useCallback((lost = false) => {
    if (finished.current) return;
    finished.current = true; setPhase('complete');
    const current = run.current;
    const result = { ...gradeRound(current.score, 2048), highScoreValue: current.score, gameStats: { score: current.score, itemsCollected: Math.max(...current.board) } };
    onComplete(lost ? defeatedResult(result) : result);
  }, [onComplete, setPhase]);
  useGameDefeat(() => finish(true));
  useRoundTimer(phase, () => finish(), maxTimer, isPractice);
  const move = useCallback((direction: MergeDirection) => {
    if (phase !== 'playing' || finished.current) return;
    const current = run.current; const moved = moveNumbers(current.board, direction);
    if (!moved.moved) { if (!hasMergeMoves(current.board)) finish(true); return; }
    const next = { board: spawnNumber(moved.board), score: current.score + moved.gained, moves: current.moves + 1, gained: moved.gained };
    run.current = next; setSnapshot(next);
    if (moved.gained > 0) onDamage?.({ target: 'adversary', amount: 8, source: 'number_merge' });
    if (!hasMergeMoves(next.board)) finish(true);
  }, [phase, finish, onDamage]);
  useEffect(() => {
    const keys: Record<string, MergeDirection> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    const handler = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || !keys[event.key]) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable="true"]')) return;
      event.preventDefault(); move(keys[event.key]);
    };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, [move]);
  return <div className="cosmiq-puzzle number-merge">
    {phase === 'countdown' && <CountdownOverlay title="Number Merge" hint="Slide together. Build something bigger." count={3} onComplete={() => setPhase('playing')} />}
    <div className="puzzle-score"><span>POINTS <strong>{snapshot.score.toLocaleString()}</strong></span><span>BEST TILE <strong>{Math.max(...snapshot.board)}</strong></span></div>
    <div className="puzzle-scroll">
      <div className="puzzle-eyebrow">SMALL MOVES. BIG POSSIBILITIES.</div>
      <p className="word-message" role="status">{snapshot.gained ? `+${snapshot.gained} points · keep building` : 'Merge matching numbers. Every move matters.'}</p>
      <div className="merge-board" role="group" aria-label="Number Merge board" tabIndex={0}
        onPointerDown={event => { if (phase !== 'playing' || touch.current) return; touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture?.(event.pointerId); }}
        onPointerCancel={() => { touch.current = null; }}
        onPointerUp={event => { const start = touch.current; if (!start || start.id !== event.pointerId) return; touch.current = null; const dx = event.clientX - start.x, dy = event.clientY - start.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; move(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up'); }}>
        {snapshot.board.map((value, i) => <div key={i} className="merge-cell" data-value={value} aria-label={`Row ${Math.floor(i / 4) + 1}, column ${i % 4 + 1}: ${value || 'empty'}`} style={{ '--tile-hue': `${(185 + Math.log2(value || 2) * 19) % 360}` } as React.CSSProperties}><span key={`${snapshot.moves}-${value}`}>{value || ''}</span></div>)}
      </div>
      <div className="merge-controls" aria-label="Move tiles">{([['left', '←'], ['up', '↑'], ['down', '↓'], ['right', '→']] as const).map(([direction, arrow]) => <button key={direction} aria-label={`Move ${direction}`} disabled={phase !== 'playing'} onClick={() => move(direction)}>{arrow}</button>)}</div>
      <p className="puzzle-hint">Swipe anywhere on the board, use arrows, or press arrow keys. Keep going beyond 2048. The run ends when no moves remain.</p>
    </div>
    {!isPractice && <FinishRunButton onFinish={() => finish()} disabled={phase !== 'playing'} />}
  </div>;
}
export const NumberMergeGame = withGameSession(NumberMerge, 'number_merge');
