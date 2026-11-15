/** Plays every item once per shuffled round, without a repeat at the boundary.
 * Keep the caller's asset/frame ordering untouched; only playback is shuffled. */
export function createShuffledCycle<T>(items: readonly T[], random = Math.random): () => T | undefined {
  let remaining: T[] = [];
  let previous: T | undefined;
  return () => {
    if (!remaining.length) {
      remaining = [...items];
      for (let index = remaining.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [remaining[index], remaining[other]] = [remaining[other], remaining[index]];
      }
      if (remaining.length > 1 && remaining[0] === previous) {
        const other = 1 + Math.floor(random() * (remaining.length - 1));
        [remaining[0], remaining[other]] = [remaining[other], remaining[0]];
      }
    }
    previous = remaining.shift();
    return previous;
  };
}
