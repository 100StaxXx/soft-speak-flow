import { describe, expect, it } from 'vitest';
import { EVOLUTION_CELEBRATION_COPY, getEvolutionCelebrationCopy, getLevelCelebrationMessage } from './evolutionCelebrationCopy';
describe('celebration copy', () => {
 it('gives every evolution its own title and three short variants', () => {
  const levels=[1,5,13,21,36,56,81];
  expect(new Set(levels.map(level=>getEvolutionCelebrationCopy(level).title)).size).toBe(7);
  Object.values(EVOLUTION_CELEBRATION_COPY).forEach(copy=>{
   expect(new Set(copy.messages).size).toBe(3);
   copy.messages.forEach(message=>{expect(message.length).toBeLessThan(110); expect(message).not.toMatch(/[—–]/);});
  });
 });
 it('selects a stable companion variant and varies adjacent ordinary levels', () => {
  expect(getEvolutionCelebrationCopy(13,'frostwing')).toEqual(getEvolutionCelebrationCopy(13,'frostwing'));
  expect(getLevelCelebrationMessage(8,'Frostwing','c')).not.toBe(getLevelCelebrationMessage(9,'Frostwing','c'));
  expect(new Set(['a','b','c'].map(seed=>getEvolutionCelebrationCopy(13,seed).description)).size).toBe(3);
 });
 it('returns usable copy for invalid levels', () => {
  [NaN,Infinity,-1].forEach(level=>expect(getEvolutionCelebrationCopy(level).description).toBeTruthy());
 });
});
