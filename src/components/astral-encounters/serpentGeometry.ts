export type SerpentPoint = { x: number; y: number };
export type SerpentDirection = 'up' | 'down' | 'left' | 'right';
const wrap = (value: number, size: number) => ((value % size) + size) % size;
const shortDelta = (from: number, to: number, size: number) => {
  const delta = to - from;
  return delta > size / 2 ? delta - size : delta < -size / 2 ? delta + size : delta;
};
/** Interpolate committed steps, never predict a head position that a queued turn can invalidate. */
export function interpolateSerpent(previousSnake: SerpentPoint[], snake: SerpentPoint[], progress: number, size: number): SerpentPoint[] {
  const fraction = Math.max(0, Math.min(1, progress));
  return snake.map((target, index) => {
    const point = previousSnake[index] ?? previousSnake[previousSnake.length - 1] ?? target;
    return { x: wrap(point.x + .5 + shortDelta(point.x, target.x, size) * fraction, size),
      y: wrap(point.y + .5 + shortDelta(point.y, target.y, size) * fraction, size) };
  });
}
export function splitSerpentAtWrap(points: SerpentPoint[]): SerpentPoint[][] {
  const sections: SerpentPoint[][] = [];
  for (const point of points) {
    const section = sections[sections.length - 1];
    const previous = section?.[section.length - 1];
    if (!previous || Math.abs(point.x - previous.x) > 1.5 || Math.abs(point.y - previous.y) > 1.5) sections.push([point]);
    else section.push(point);
  }
  return sections;
}
