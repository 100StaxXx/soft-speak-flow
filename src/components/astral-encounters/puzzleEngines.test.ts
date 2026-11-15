import { describe, expect, it } from 'vitest';
import { WORD_PUZZLES, canSpell, puzzleOrder, shuffleLetters } from './wordPuzzles';
import { hasMergeMoves, moveNumbers, newMergeBoard, spawnNumber, type MergeDirection } from './numberMergeEngine';

describe('offline word boards', () => {
  it('has unique clues and buildable targets/bonus words, including repeated letters', () => {
    expect(new Set(WORD_PUZZLES.map(p => p.word)).size).toBe(WORD_PUZZLES.length);
    for (const p of WORD_PUZZLES) {
      expect(p.clue.trim().split(/\s+/).length, p.word).toBeGreaterThanOrEqual(2);
      expect(p.words).toContain(p.word);
      const words = [...p.words, ...p.bonus];
      expect(new Set(words).size).toBe(words.length);
      for (const word of words) expect(canSpell(word, [...p.word]), `${p.word}: ${word}`).toBe(true);
      const shuffled = shuffleLetters(p.word, () => 0.999);
      expect([...shuffled].sort()).toEqual([...p.word].sort());
      expect(shuffled.join('')).not.toBe(p.word);
    }
    expect(canSpell('MOON', ['M', 'O', 'N'])).toBe(false);
  });
  it('draws every board once before reuse and gives harder runs longer words', () => {
    const easy = puzzleOrder('easy', () => 0);
    expect(new Set(easy).size).toBe(WORD_PUZZLES.length);
    expect(puzzleOrder('hard').every(i => WORD_PUZZLES[i].word.length >= 5)).toBe(true);
  });
});

describe('Number Merge rules', () => {
  it('merges each original tile only once, awards merged values, and skips blanks', () => {
    const board = [2,2,2,2, 4,0,4,4, 0,2,0,2, 0,0,0,0];
    expect(moveNumbers(board, 'left')).toEqual({board:[4,4,0,0, 8,4,0,0, 4,0,0,0, 0,0,0,0],gained:20,moved:true});
    expect(board.slice(0,4)).toEqual([2,2,2,2]);
  });
  it('supports all directions without wrap-around merges', () => {
    const board = [2,0,0,2, 2,0,0,2, 0,0,0,0, 0,0,0,0];
    expect(moveNumbers(board,'up').board).toEqual([4,0,0,4, 0,0,0,0, 0,0,0,0, 0,0,0,0]);
    expect(moveNumbers(board,'down').board).toEqual([0,0,0,0, 0,0,0,0, 0,0,0,0, 4,0,0,4]);
    expect(moveNumbers(board,'right').board).toEqual([0,0,0,4, 0,0,0,4, 0,0,0,0, 0,0,0,0]);
  });
  it('detects a true dead board and keeps boards with merges playable', () => {
    const dead = [2,4,2,4, 4,2,4,2, 2,4,2,4, 4,2,4,2];
    expect(hasMergeMoves(dead)).toBe(false);
    expect(hasMergeMoves([2,2,...dead.slice(2)])).toBe(true);
    expect(hasMergeMoves([0,...dead.slice(1)])).toBe(true);
    expect(spawnNumber(dead)).toEqual(dead);
    for (const direction of ['left','right','up','down'] as const) expect(moveNumbers(dead,direction).moved).toBe(false);
  });
  it('creates two starting tiles and conserves tile totals during 500 seeded moves', () => {
    let seed = 12345; const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
    let board = newMergeBoard(random);
    expect(board.filter(Boolean)).toHaveLength(2);
    for (let i=0;i<500;i++) {
      const direction: MergeDirection = (['left','up','right','down'] as const)[i%4];
      const move = moveNumbers(board,direction);
      expect(move.board.reduce((a,b)=>a+b,0)).toBe(board.reduce((a,b)=>a+b,0));
      expect(move.gained).toBeGreaterThanOrEqual(0);
      if (move.moved) board = spawnNumber(move.board,random);
      if (!hasMergeMoves(board)) board = newMergeBoard(random);
      expect(board.every(v => v === 0 || Number.isInteger(Math.log2(v)))).toBe(true);
    }
  });
});
