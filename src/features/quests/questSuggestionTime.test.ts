import { describe, expect, it } from 'vitest';
import { questSuggestionTimes } from './questSuggestionTime';
const day = '2026-11-13', zone = 'America/Los_Angeles';
const at = (s: string) => Date.parse(day + 'T' + s + ':00-08:00');
const blocks = (a: string, b: string) => ({ start: at(a), end: at(b) });
describe('quest suggestion availability', () => {
  it('rechecks a whole 30 minutes including a one-minute overlap', () => {
    const now = new Date(at('20:12'));
    expect(questSuggestionTimes(day, zone, [], 30, now).time).toBe('20:15');
    expect(questSuggestionTimes(day, zone, [blocks('20:44', '21:00')], 30, now).time).toBeNull();
  });
  it('counts overlapping busy intervals once and quiets heavy days', () => {
    expect(questSuggestionTimes(day, zone, [blocks('08:00', '10:00'), blocks('08:30', '10:00')], 10).capacity)
      .toBe(2);
    expect(questSuggestionTimes(day, zone, [blocks('08:00', '13:00')], 10).capacity).toBe(0);
  });
});
