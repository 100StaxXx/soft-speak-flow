import words from '@/data/arcade/english-words.txt?raw';
import { loadWordDictionary } from './wordDictionary';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { isDictionaryWord, dictionarySize } from './wordDictionary';
import { WORD_PUZZLES, canSpell, puzzleOrder } from './wordPuzzles';
import { RESIST_RANDOM_MINIGAME_POOL, DISABLED_ENCOUNTER_GAMES, availableEncounterGame } from '@/types/astralEncounters';
describe('offline arcade words and roster',()=>{
 it('accepts real words missing from the old curated bonus lists',()=>{
  expect(dictionarySize()).toBeGreaterThan(270000);
  for(const word of ['GANDER','ORB','COLOUR','COLOR','READS','READING'])expect(isDictionaryWord(word,[...word])).toBe(true);
 });
 it('rejects duplicate tile reuse, punctuation, one-letter words and nonsense',()=>{
  expect(isDictionaryWord('MOON',['M','O','N'])).toBe(false);
  expect(isDictionaryWord('ZZQX',[...'ZZQX'])).toBe(false);
  expect(isDictionaryWord('A',['A'])).toBe(false);
  expect(isDictionaryWord("CAN'T",[..."CAN'T"])).toBe(false);
 });
 it('has more than a hundred distinct, solvable, fully valid boards',()=>{
  expect(WORD_PUZZLES.length).toBeGreaterThan(130);
  expect(new Set(WORD_PUZZLES.map(p=>p.word)).size).toBe(WORD_PUZZLES.length);
  for(const p of WORD_PUZZLES)for(const word of [p.word,...p.words,...p.bonus]){
   expect(canSpell(word,[...p.word]),`${word} from ${p.word}`).toBe(true);
   expect(isDictionaryWord(word,[...p.word]),word).toBe(true);
  }
  const order=puzzleOrder('easy');expect(new Set(order).size).toBe(order.length);
 });
 it('shelves four games without changing the saved legacy types',()=>{
  expect(RESIST_RANDOM_MINIGAME_POOL).toHaveLength(7);
  for(const game of DISABLED_ENCOUNTER_GAMES){expect(RESIST_RANDOM_MINIGAME_POOL).not.toContain(game);expect(availableEncounterGame(game)).toBe('word_connect');}
 });
});

beforeAll(async () => { vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: true, text: async () => words})); await loadWordDictionary(); vi.unstubAllGlobals(); });
