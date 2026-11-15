import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseAdversaryVariant, readAdversaryPortraitHistory, rememberAdversaryPortrait } from './adversaryVariantRotation';

describe('challenger portrait rotation', () => {
  beforeEach(() => localStorage.clear());
  it('cycles every available portrait before repeating and resumes the same encounter', () => {
    const selected: number[] = [];
    for (let n = 0; n < 25; n++) {
      const seed = `encounter-${n}`;
      const index = chooseAdversaryVariant([0,1,2,3,4], seed, readAdversaryPortraitHistory('user:a'))!;
      expect(selected.slice(-4)).not.toContain(index);
      rememberAdversaryPortrait('user:a', seed, index);
      expect(chooseAdversaryVariant([0,1,2,3,4], seed, readAdversaryPortraitHistory('user:a'))).toBe(index);
      selected.push(index);
    }
    expect(new Set(selected.slice(0,5)).size).toBe(5);
  });
  it('isolates users and theme/tier pools and bounds persisted history', () => {
    for (let n=0;n<50;n++) rememberAdversaryPortrait('a:distraction:common', String(n), n%5);
    expect(readAdversaryPortraitHistory('a:distraction:common')).toHaveLength(32);
    expect(readAdversaryPortraitHistory('b:distraction:common')).toEqual([]);
    expect(readAdversaryPortraitHistory('a:chaos:common')).toEqual([]);
  });
  it('handles removed portraits, a single portrait, corrupt and unavailable storage', () => {
    expect(chooseAdversaryVariant([], 'a', [])).toBeNull();
    expect(chooseAdversaryVariant([3], 'a', [{seed:'a',index:0}])).toBe(3);
    localStorage.setItem('bad', '{'); expect(readAdversaryPortraitHistory('bad')).toEqual([]);
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {throw new Error('unavailable');});
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {throw new Error('unavailable');});
    expect(() => rememberAdversaryPortrait('a','b',1)).not.toThrow();
    expect(readAdversaryPortraitHistory('a')).toEqual([]);
    get.mockRestore(); set.mockRestore();
  });
});
