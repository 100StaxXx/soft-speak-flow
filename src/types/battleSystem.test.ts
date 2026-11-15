import { describe, expect, it } from 'vitest';
import { TIER_BATTLE_DURATION } from './battleSystem';

describe('TIER_BATTLE_DURATION', () => {
  it.each(Object.entries(TIER_BATTLE_DURATION))('keeps %s rounds at 40 seconds', (_tier, duration) => {
    expect(duration).toBe(40);
  });
});
