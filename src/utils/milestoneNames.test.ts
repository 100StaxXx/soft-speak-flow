import { describe, expect, it } from 'vitest';
import { milestoneDisplayTitle, storyChapterName } from './milestoneNames';
describe('meaningful milestone names', () => {
 it('replaces legacy placeholders consistently despite rounded percentages', () => {
  expect(milestoneDisplayTitle('Checkpoint 1',100/6)).toBe('First Steps');
  expect(milestoneDisplayTitle('Checkpoint 1',17)).toBe('First Steps');
  expect(milestoneDisplayTitle('Chapter 3',50)).toBe('Building Momentum');
  expect(milestoneDisplayTitle('The Finale',100)).toBe('The Finish Line');
  expect(new Set([17,33,50,67,83,100].map(p=>milestoneDisplayTitle('Checkpoint',p))).size).toBe(6);
 });
 it('preserves user outcomes and already named chapters exactly', () => {
  for(const title of ['Run 5K without stopping','Chapter 2: The Hidden Grove','Checkpoint 3 workouts completed','Read chapter 1']) expect(milestoneDisplayTitle(title,50)).toBe(title);
 });
 it('handles missing titles and invalid progress without leaking placeholders',()=>{
  expect(milestoneDisplayTitle(null,NaN)).toBe('First Steps');
  expect(milestoneDisplayTitle('Milestone 2',150)).toBe('The Finish Line');
 });
 it('gives every story chapter a distinct spoiler-free name including the ending',()=>{
  for(const total of [3,4,5,6,7]) {
   const names=Array.from({length:total},(_,i)=>storyChapterName(i+1,total));
   expect(names[0]).toBe('First Light');expect(names.at(-1)).toBe('A New Horizon');expect(new Set(names).size).toBe(total);
  }
 });
});
