import { useCallback, useEffect, useRef, useState } from 'react';
import type { MiniGameResult } from '@/types/astralEncounters';
import type { DamageEvent } from '@/types/battleSystem';
import type { ArcadeDifficulty } from '@/types/arcadeDifficulty';
import { useGameDefeat, useGameState, withGameSession } from './GameSession';
import { CountdownOverlay } from './GameHUD';
import { FinishRunButton } from './FinishRunButton';
import { defeatedResult } from './gameLifecycle';
import { gradeRound } from './roundScoring';
import { GAME_ROUNDS } from './roundDuration';
import { useRoundTimer } from './useRoundTimer';
import { WORD_PUZZLES, puzzleOrder, shuffleLetters, wordPoints } from './wordPuzzles';
import { isDictionaryWord, isDictionaryReady, loadWordDictionary } from './wordDictionary';
import './puzzleGames.css';

export interface PuzzleGameProps {
  onComplete: (result: MiniGameResult) => void;
  onDamage?: (event: DamageEvent) => void;
  companionStats: { mind: number; body: number; soul: number };
  difficulty?: ArcadeDifficulty;
  maxTimer?: number;
  isPractice?: boolean;
  compact?: boolean;
}
type WordRun = { board: number; letters: string[]; input: number[]; found: string[]; bonus: string[]; score: number; solved: number; streak: number; lives: number; skips: number; message: string };
function WordGame({ mode, onComplete, onDamage, difficulty = 'easy', maxTimer, isPractice = false }: PuzzleGameProps & { mode: 'rush' | 'connect' }) {
  const [order] = useState(() => puzzleOrder(difficulty));
  const [phase, setPhase] = useGameState<'loading' | 'countdown' | 'playing' | 'paused' | 'complete'>(mode === 'connect' && !isDictionaryReady() ? 'loading' : 'countdown');
  const [dictionaryError, setDictionaryError] = useState(false);
  const [dictionaryAttempt, setDictionaryAttempt] = useState(0);
  useEffect(() => {
    if (mode !== 'connect' || isDictionaryReady()) return;
    let cancelled = false;
    setDictionaryError(false);
    void loadWordDictionary().then(() => { if (!cancelled) setPhase('countdown'); })
      .catch(() => { if (!cancelled) setDictionaryError(true); });
    return () => { cancelled = true; };
  }, [mode, dictionaryAttempt, setPhase]);
  const [snapshot, setSnapshot] = useState<WordRun>(() => ({ board: 0, letters: shuffleLetters(WORD_PUZZLES[order[0]].word), input: [], found: [], bonus: [], score: 0, solved: 0, streak: 0, lives: 3, skips: 3, message: 'Your next discovery starts with a letter.' }));
  const run = useRef(snapshot);
  const finished = useRef(false);
  const gesture = useRef<{ id: number; dragged: boolean } | null>(null);
  useEffect(() => { if (phase !== 'playing') gesture.current = null; }, [phase]);
  const commit = useCallback((next: WordRun) => { run.current = next; setSnapshot(next); }, []);
  const boardPuzzle = (board: number) => WORD_PUZZLES[order[board % order.length]];
  const targetWords = (board: number) => {
    const puzzle = boardPuzzle(board);
    return mode === 'rush' ? [puzzle.word] : puzzle.words.slice(0, Math.min(puzzle.words.length, 3 + Math.floor(board / 3) + (difficulty === 'hard' || difficulty === 'master' ? 1 : 0)));
  };
  const finish = useCallback((lost = false) => {
    if (finished.current) return;
    finished.current = true;
    const current = run.current;
    const grade = gradeRound(current.solved, mode === 'rush' ? 8 : 10);
    const result: MiniGameResult = { ...grade, highScoreValue: current.score, gameStats: { score: current.score, puzzlesSolved: current.solved, livesRemaining: current.lives } };
    setPhase('complete');
    onComplete(lost ? defeatedResult(result) : result);
  }, [mode, onComplete, setPhase]);
  useGameDefeat(() => finish(true));
  useRoundTimer(phase, () => finish(), isPractice ? maxTimer : GAME_ROUNDS[mode === 'rush' ? 'word_rush' : 'word_connect'].seconds, true);
  const nextBoard = () => {
    if (phase !== 'playing' || finished.current) return;
    const current = run.current; const board = current.board + 1;
    commit({ ...current, board, letters: shuffleLetters(boardPuzzle(board).word), input: [], found: [], bonus: [], message: 'A new constellation of words.' });
  };
  const skipWord = () => {
    if (mode !== 'rush' || phase !== 'playing' || finished.current || run.current.skips === 0) return;
    const current = run.current, answer = boardPuzzle(current.board).word, board = current.board + 1;
    commit({ ...current, board, letters: shuffleLetters(boardPuzzle(board).word), input: [], found: [], bonus: [],
      skips: current.skips - 1, streak: 0, message: `The word was ${answer}. New clue, same clock.` });
  };
  const choose = (index: number) => {
    if (phase !== 'playing' || finished.current) return;
    const current = run.current;
    const previous = current.input.indexOf(index);
    // Returning to an earlier letter backtracks without reusing a tile.
    const input = previous >= 0 ? current.input.slice(0, previous + 1) : [...current.input, index];
    commit({ ...current, input });
  };
  const submit = () => {
    if (phase !== 'playing' || finished.current) return;
    const current = run.current;
    const word = current.input.map(i => current.letters[i]).join('');
    if (!word) return;
    const puzzle = boardPuzzle(current.board); const targets = targetWords(current.board);
    if (current.found.includes(word) || current.bonus.includes(word)) {
      commit({ ...current, input: [], message: `${word} is already collected. Try another.` }); return;
    }
    const correct = targets.includes(word as never);
    const bonus = mode === 'connect' && isDictionaryWord(word, current.letters);
    if (correct || bonus) {
      const points = wordPoints(word, correct ? current.streak : 0);
      let next = { ...current, score: current.score + points, solved: current.solved + (correct ? 1 : 0), streak: current.streak + (correct ? 1 : 0), input: [], found: correct ? [...current.found, word] : current.found, bonus: correct ? current.bonus : [...current.bonus, word], message: `${word} · +${points}${correct ? '' : ' bonus points'}` };
      if (mode === 'rush') { const board = current.board + 1; next = { ...next, board, letters: shuffleLetters(boardPuzzle(board).word), found: [], bonus: [] }; }
      commit(next);
      onDamage?.({ target: 'adversary', amount: correct ? 8 : 2, source: 'word_found' });
    } else {
      const lives = mode === 'rush' ? current.lives - 1 : current.lives;
      commit({ ...current, input: [], lives, streak: 0, message: mode === 'rush' ? 'Not quite. Use the clue and try again.' : 'Not in the dictionary. Try another combination.' });
      if (lives === 0) finish(true);
    }
  };
  const backspace = () => { if (phase === 'playing' && !finished.current) commit({ ...run.current, input: run.current.input.slice(0, -1) }); };
  const keyActions = useRef({ choose, submit, backspace, phase });
  keyActions.current = { choose, submit, backspace, phase };
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (keyActions.current.phase !== 'playing' || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable="true"]')) return;
      if (/^[a-z]$/i.test(event.key)) {
        event.preventDefault(); const current = run.current;
        const index = current.letters.findIndex((letter, i) => letter === event.key.toUpperCase() && !current.input.includes(i));
        if (index >= 0) keyActions.current.choose(index);
      } else if (event.key === 'Backspace') { event.preventDefault(); keyActions.current.backspace(); }
      else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); keyActions.current.submit(); }
    };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, []);
  const puzzle = boardPuzzle(snapshot.board); const targets = targetWords(snapshot.board);
  const boardComplete = mode === 'connect' && targets.every(word => snapshot.found.includes(word));
  const title = mode === 'rush' ? 'Word Rush' : 'Word Connect';
  if (phase === 'loading') return <div className="cosmiq-puzzle flex items-center justify-center p-6 text-center"><div><p role={dictionaryError ? 'alert' : 'status'}>{dictionaryError ? 'The word library could not load. Your round has not started.' : 'Preparing your word library…'}</p>{dictionaryError && <button className="puzzle-primary mt-4" onClick={() => setDictionaryAttempt(value => value + 1)}>Retry word library</button>}</div></div>;
  return <div className={`cosmiq-puzzle word-${mode}`}>
    {phase === 'countdown' && <CountdownOverlay title={title} hint={mode === 'rush' ? 'Unscramble. Discover. Keep your streak.' : '3 minutes. Clear as many boards as you can.'} count={3} onComplete={() => setPhase('playing')} />}
    <div className="puzzle-score"><span>POINTS <strong>{snapshot.score.toLocaleString()}</strong></span><span>{mode === 'rush' ? `♥ ${snapshot.lives}` : `BOARD ${snapshot.board + 1}`}</span></div>
    <div className="puzzle-scroll">
      <div className="puzzle-eyebrow">{mode === 'rush' ? 'DECODE THE CLUE' : 'A CONSTELLATION OF WORDS'}</div>
      {mode === 'rush' ? <><h3 className="word-clue">{puzzle.clue}</h3><div className="word-slots" aria-label={`${puzzle.word.length} letters`}>{[...puzzle.word].map((_, i) => <span key={i}>{snapshot.letters[snapshot.input[i]] ?? '·'}</span>)}</div></> :
        <div className="word-targets" aria-label="Words to discover">{targets.map((word, index) => <div key={word} className={snapshot.found.includes(word) ? 'word-found' : ''} aria-label={snapshot.found.includes(word) ? word : `Word ${index + 1}, ${word.length} letters`}>{snapshot.found.includes(word) ? word : [...word].map(() => '•').join(' ')}</div>)}</div>}
      <p className="word-message" role="status">{snapshot.message}</p>
      {mode === 'connect' && <div className="word-selection" aria-label="Selected word">{snapshot.input.map(i => snapshot.letters[i]).join('') || 'Link your letters'}</div>}
      {boardComplete ? <div className="word-board-complete"><span aria-hidden="true">✦</span><h3>Constellation complete</h3><p>Board cleared. The clock is still running!</p><button className="puzzle-primary" onClick={nextBoard}>Next board</button></div> :
        <div className={mode === 'connect' ? 'word-ring' : 'word-rack'}
          onPointerDown={mode === 'connect' ? event => {
            const tile = (event.target as HTMLElement).closest<HTMLElement>('[data-letter-index]');
            if (!tile || phase !== 'playing' || gesture.current) return;
            event.preventDefault(); gesture.current = { id: event.pointerId, dragged: false };
            event.currentTarget.setPointerCapture?.(event.pointerId); choose(Number(tile.dataset.letterIndex));
          } : undefined}
          onPointerMove={mode === 'connect' ? event => {
            if (!gesture.current || gesture.current.id !== event.pointerId) return;
            const tile = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-letter-index]');
            if (!tile || !event.currentTarget.contains(tile)) return;
            const index = Number(tile.dataset.letterIndex);
            if (run.current.input.at(-1) !== index) { gesture.current.dragged = true; choose(index); }
          } : undefined}
          onPointerUp={mode === 'connect' ? event => {
            if (!gesture.current || gesture.current.id !== event.pointerId) return;
            const dragged = gesture.current.dragged; gesture.current = null;
            if (dragged) submit();
          } : undefined}
          onPointerCancel={() => { gesture.current = null; commit({ ...run.current, input: [] }); }}>
          {mode === 'connect' && <svg className="word-connections" viewBox="0 0 280 280" aria-hidden="true"><polyline points={snapshot.input.map(i => { const a = i * Math.PI * 2 / snapshot.letters.length - Math.PI / 2; return `${140 + 98 * Math.cos(a)},${140 + 98 * Math.sin(a)}`; }).join(' ')} /></svg>}
          {snapshot.letters.map((letter, index) => { const angle = index * Math.PI * 2 / snapshot.letters.length - Math.PI / 2; return <button key={`${snapshot.board}-${index}`} data-letter-index={index} aria-label={`Letter ${letter}, tile ${index + 1}`} aria-pressed={snapshot.input.includes(index)} disabled={phase !== 'playing'} className="word-tile" style={mode === 'connect' ? { left: `${50 + 35 * Math.cos(angle)}%`, top: `${50 + 35 * Math.sin(angle)}%` } : undefined}
            onClick={event => { if (mode === 'rush' || event.detail === 0) choose(index); }}>{letter}</button>; })}
        </div>}
      {!boardComplete && <div className="puzzle-actions"><button onClick={backspace} disabled={phase !== 'playing' || !snapshot.input.length}>⌫ Delete</button><button className="puzzle-primary" onClick={submit} disabled={phase !== 'playing' || !snapshot.input.length}>{mode === 'rush' ? 'Submit word' : 'Connect word'}</button></div>}
      {mode === 'rush' && <button className="puzzle-skip" onClick={skipWord} disabled={phase !== 'playing' || snapshot.skips === 0}>Skip · {snapshot.skips} left</button>}
      <p className="puzzle-hint">{mode === 'rush' ? 'Tap letters or type. Three wrong answers end the run.' : 'Drag through letters, or tap each one and connect. Dictionary words earn bonus points. One clock for the whole run.'}</p>
    </div>
    {!isPractice && <FinishRunButton onFinish={() => finish()} disabled={phase !== 'playing'} />}
  </div>;
}
export const WordRushGame = withGameSession((props: PuzzleGameProps) => <WordGame {...props} mode="rush" />, 'word_rush');
export const WordConnectGame = withGameSession((props: PuzzleGameProps) => <WordGame {...props} mode="connect" />, 'word_connect');
