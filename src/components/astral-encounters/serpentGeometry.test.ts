import { describe, expect, it } from 'vitest';
import { interpolateSerpent, splitSerpentAtWrap } from './serpentGeometry';
describe('serpent motion geometry', () => {
  const old = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }];
  const current = [{ x: 6, y: 5 }, ...old.slice(0, -1)];
  it('moves every link together, keeping the head connected to its body', () => {
    const points = interpolateSerpent(old, current, .8, 10);
    points.forEach((point, index) => expect(point.x).toBeCloseTo(6.3 - index));
    expect(splitSerpentAtWrap(points)).toHaveLength(1);
  });
  it.each([{ x: 6, y: 4 }, { x: 6, y: 6 }])('keeps the head continuous when a queued turn commits toward %j', head => {
    const next = [head, ...current.slice(0, -1)];
    expect(interpolateSerpent(current, next, 0, 10)).toEqual(interpolateSerpent(old, current, 1, 10));
    const halfway = interpolateSerpent(current, next, .5, 10);
    expect(halfway[0].x).toBe(6.5);
    expect(halfway[0].y).toBe((current[0].y + head.y) / 2 + .5);
    expect(halfway[1]).toEqual({ x: 6, y: 5.5 });
  });
  it.each([
    [{ x: 9, y: 5 }, { x: 0, y: 5 }, { x: .25, y: 5.5 }],
    [{ x: 0, y: 5 }, { x: 9, y: 5 }, { x: 9.75, y: 5.5 }],
    [{ x: 5, y: 9 }, { x: 5, y: 0 }, { x: 5.5, y: .25 }],
    [{ x: 5, y: 0 }, { x: 5, y: 9 }, { x: 5.5, y: 9.75 }],
  ])('wraps through the nearest edge from %j', (from, to, expected) => {
    expect(interpolateSerpent([from], [to], .75, 10)[0]).toEqual(expected);
  });
  it('does not draw a body line through the entire board', () => {
    const points = interpolateSerpent([{ x: 9, y: 5 }, { x: 8, y: 5 }], [{ x: 0, y: 5 }, { x: 9, y: 5 }], .75, 10);
    expect(splitSerpentAtWrap(points)).toHaveLength(2);
  });
  it('grows at the existing tail without jumping or detaching', () => {
    const grown = [{ x: 6, y: 5 }, ...old];
    const points = interpolateSerpent(old, grown, .5, 10);
    expect(points.at(-1)).toEqual({ x: 3.5, y: 5.5 });
    expect(points.at(-2)).toEqual({ x: 4, y: 5.5 });
  });
});
