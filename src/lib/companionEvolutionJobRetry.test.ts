import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEvolutionJobRetryScheduler,
  type EvolutionRetryJob,
} from "./companionEvolutionJobRetry";

const job = (overrides: Partial<EvolutionRetryJob> = {}): EvolutionRetryJob => ({
  id: "job-1",
  status: "queued",
  nextRetryAt: null,
  retryCount: 0,
  updatedAt: new Date().toISOString(),
  errorCode: null,
  ...overrides,
});
const after = (ms: number) => new Date(Date.now() + ms).toISOString();

describe("companion evolution retry scheduling", () => {
  const kick = vi.fn<(job: EvolutionRetryJob) => Promise<void>>();
  const onError = vi.fn();
  let scheduler: ReturnType<typeof createEvolutionJobRetryScheduler>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-26T12:00:00Z"));
    kick.mockReset().mockResolvedValue(undefined);
    onError.mockReset();
    scheduler = createEvolutionJobRetryScheduler(kick, onError);
  });

  afterEach(() => {
    scheduler.dispose();
    vi.useRealTimers();
  });

  it("waits until the retry deadline and deduplicates repeated queued updates", async () => {
    const queued = job({ nextRetryAt: after(60_000) });
    for (let i = 0; i < 5; i++) scheduler.update({ ...queued });
    await vi.advanceTimersByTimeAsync(59_999);
    expect(kick).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(kick).toHaveBeenCalledExactlyOnceWith(queued);
    scheduler.update({ ...queued, updatedAt: after(1_000) });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(kick).toHaveBeenCalledTimes(1);
  });

  it.each([null, "2026-09-26T11:59:59Z", "2026-09-26T12:00:00Z"])(
    "kicks a due job once for deadline %s",
    async (nextRetryAt) => {
      const queued = job({ nextRetryAt });
      scheduler.update(queued);
      await vi.advanceTimersByTimeAsync(0);
      scheduler.update({ ...queued });
      await vi.advanceTimersByTimeAsync(30_000);
      expect(kick).toHaveBeenCalledExactlyOnceWith(queued);
    },
  );

  it("replaces an old timer when the server postpones a retry", async () => {
    scheduler.update(job({ nextRetryAt: after(10_000) }));
    await vi.advanceTimersByTimeAsync(5_000);
    const postponed = job({ nextRetryAt: after(25_000) });
    scheduler.update(postponed);
    await vi.advanceTimersByTimeAsync(24_999);
    expect(kick).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(kick).toHaveBeenCalledExactlyOnceWith(postponed);
  });

  it.each(["processing", "succeeded", "failed"] as const)(
    "cancels a queued timer on %s and rejects an older queued event",
    async (status) => {
      const queued = job({ nextRetryAt: after(10_000) });
      scheduler.update(queued);
      await vi.advanceTimersByTimeAsync(1_000);
      scheduler.update(job({ status }));
      expect(scheduler.update(queued)).toBe(false);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(kick).not.toHaveBeenCalled();
    },
  );

  it("bounds rapid new attempts even if their deadlines are missing or already due", async () => {
    scheduler.update(job());
    for (let retryCount = 1; retryCount <= 5; retryCount++) {
      await vi.advanceTimersByTimeAsync(1_000);
      scheduler.update(job({ retryCount }));
    }
    expect(kick).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(kick).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(kick).toHaveBeenCalledTimes(2);
    expect(kick.mock.lastCall?.[0].retryCount).toBe(5);
  });

  it("never overlaps requests and schedules newer metadata after the request settles", async () => {
    let complete!: () => void;
    kick.mockImplementationOnce(() => new Promise<void>((resolve) => { complete = resolve; }));
    scheduler.update(job());
    scheduler.update(job({ retryCount: 1, nextRetryAt: after(20_000), updatedAt: after(1) }));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(kick).toHaveBeenCalledTimes(1);
    complete();
    await vi.advanceTimersByTimeAsync(0);
    expect(kick).toHaveBeenCalledTimes(2);
  });

  it("catches request failures without repeatedly kicking the same attempt", async () => {
    const error = new Error("network unavailable");
    kick.mockRejectedValue(error);
    const queued = job();
    scheduler.update(queued);
    await vi.advanceTimersByTimeAsync(0);
    scheduler.update({ ...queued, updatedAt: after(1_000) });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(kick).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledExactlyOnceWith(error, queued.id);
  });

  it.each(["invalid", ""])("does not treat invalid deadline %j as permission to retry", async (nextRetryAt) => {
    scheduler.update(job({ nextRetryAt }));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(kick).not.toHaveBeenCalled();
  });

  it.each(["rate_limited", "rate_limit_exceeded"])("waits for a deadline when %s has none", async (errorCode) => {
    scheduler.update(job({ errorCode }));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(kick).not.toHaveBeenCalled();
    scheduler.update(job({ errorCode, nextRetryAt: after(1_000) }));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(kick).toHaveBeenCalledTimes(1);
  });

  it("does not overflow long retry timers into immediate calls", async () => {
    scheduler.update(job({ nextRetryAt: after(3_000_000_000) }));
    await vi.advanceTimersByTimeAsync(2_147_483_647);
    expect(kick).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(3_000_000_000 - 2_147_483_647);
    expect(kick).toHaveBeenCalledTimes(1);
  });

  it("disposes timers and ignores late updates and request completions", async () => {
    let complete!: () => void;
    kick.mockImplementationOnce(() => new Promise<void>((resolve) => { complete = resolve; }));
    scheduler.update(job());
    scheduler.update(job({ id: "job-2", nextRetryAt: after(10_000) }));
    scheduler.update(job({ retryCount: 1, nextRetryAt: after(20_000) }));
    scheduler.dispose();
    expect(scheduler.update(job({ id: "job-3" }))).toBe(false);
    complete();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(kick).toHaveBeenCalledTimes(1);
  });
});
