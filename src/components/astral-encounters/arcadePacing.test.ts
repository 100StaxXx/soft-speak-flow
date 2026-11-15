import { describe, expect, it } from 'vitest';
import { astralFlightSpeed, crossesFlightPlayer } from './arcadePacing';

describe('Astral Frequency endless progression', () => {
  it.each([[16, .15], [22, .25], [28, .35], [35, .45], [45, .6]])('keeps increasing beyond the old ceiling at speed %s', (start, increment) => {
    const speeds = [0, 10, 30, 60, 180, 600, 1800].map(seconds => astralFlightSpeed(start, increment, seconds));
    expect(speeds[0]).toBe(start);
    speeds.slice(1).forEach((speed, index) => expect(speed).toBeGreaterThan(speeds[index]));
    expect(speeds.at(-1)).toBeGreaterThan(100);
  });
  it('crosses the previous cap smoothly and continues at a gentler rate', () => {
    const threshold = (100 - 28) / 3.5;
    expect(astralFlightSpeed(28, .35, threshold)).toBeCloseTo(100);
    expect(astralFlightSpeed(28, .35, threshold + 1)).toBeCloseTo(100.875);
    expect(astralFlightSpeed(28, .35, threshold - .001)).toBeCloseTo(99.9965);
  });
  it('detects a fast obstacle crossing in one frame exactly once', () => {
    expect(crossesFlightPlayer(-20, 25)).toBe(true);
    expect(crossesFlightPlayer(25, 70)).toBe(false);
    expect(crossesFlightPlayer(-20, 3)).toBe(false);
    expect(crossesFlightPlayer(4, 4.01)).toBe(true);
  });
});
