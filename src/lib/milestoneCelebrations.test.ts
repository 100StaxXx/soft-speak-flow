import { beforeEach, describe, expect, it } from 'vitest';
import { milestoneCelebrations as store, type MilestoneCelebration } from './milestoneCelebrations';
const event = (id: string, userId = 'a'): MilestoneCelebration => ({ id, userId, kind: 'level', title: 'Level 2', level: 2, previousLevel: 1, description: 'Growing together' });
beforeEach(() => store.retainUser(undefined));
describe('confirmed milestone queue', () => {
  it('buffers before presenter mounts and suppresses duplicate mutation delivery after dismissal', () => {
    store.enqueue(event('duplicate')); store.enqueue(event('duplicate'));
    expect(store.getSnapshot()).toHaveLength(1);
    store.dismiss('a', 'duplicate'); store.enqueue(event('duplicate'));
    expect(store.getSnapshot()).toHaveLength(0);
  });
  it('rejects unchanged or regressed levels and accepts a multiple-level jump as one event', () => {
    store.enqueue({ ...event('unchanged'), previousLevel: 2 });
    store.enqueue({ ...event('regressed'), previousLevel: 3 });
    store.enqueue({ ...event('jump'), previousLevel: 4, level: 13 });
    expect(store.getSnapshot().map(e => e.id)).toEqual(['jump']);
  });
  it('keeps campaign and level moments in order without dropping either', () => {
    store.enqueue({ ...event('campaign'), kind: 'campaign' }); store.enqueue(event('after-campaign'));
    store.dismiss('a', 'campaign');
    expect(store.getSnapshot().map(e => e.id)).toEqual(['after-campaign']);
  });
  it('isolates accounts, including the same milestone id on a fresh account', () => {
    store.enqueue(event('same', 'a')); store.enqueue(event('same', 'b'));
    store.retainUser('b');
    expect(store.getSnapshot()).toEqual([event('same', 'b')]);
    store.retainUser(undefined); expect(store.getSnapshot()).toEqual([]);
  });
});
