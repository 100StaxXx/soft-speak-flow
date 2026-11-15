import { describe, expect, it } from "vitest";
import { createShuffledCycle } from "./shuffledCycle";

describe("shuffled animation cycle", () => {
  it("plays each action once per round without modifying the asset manifest", () => {
    const items = Object.freeze([0, 1, 2, 3, 4, 5, 6]);
    const next = createShuffledCycle(items, () => 0.3);
    let previous: number | undefined;
    for (let round = 0; round < 20; round++) {
      const played = items.map(() => next());
      expect(new Set(played)).toEqual(new Set(items));
      expect(played[0]).not.toBe(previous);
      previous = played.at(-1);
    }
    expect(items).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it("randomizes the first action and reshuffles each round", () => {
    expect(createShuffledCycle([0, 1, 2], () => 0)()).toBe(1);
    expect(createShuffledCycle([0, 1, 2], () => 0.999)()).toBe(0);
    let sample = 0;
    const next = createShuffledCycle([0, 1, 2], () => sample);
    expect([next(), next(), next()]).toEqual([1, 2, 0]);
    sample = 0.999;
    expect([next(), next(), next()]).toEqual([2, 1, 0]);
  });
  it("handles empty and single-action companions", () => {
    expect(createShuffledCycle([])()).toBeUndefined();
    const next = createShuffledCycle(["only"]);
    expect([next(), next(), next()]).toEqual(["only", "only", "only"]);
  });
});
