export type EvolutionRetryJob = {
  id: string;
  status: "queued" | "processing" | "succeeded" | "failed";
  nextRetryAt: string | null;
  retryCount: number;
  updatedAt: string | null;
  errorCode: string | null;
};

const MIN_KICK_INTERVAL_MS = 15_000;
const MAX_TIMER_DELAY_MS = 2_147_483_647;

export const isEvolutionCooldown = (code: string | null) =>
  code?.trim() === "rate_limited" || code?.trim() === "rate_limit_exceeded";

// One scheduler per signed-in listener. Updates to updated_at alone must never
// create another attempt: only the server's retry schedule can do that.
export const createEvolutionJobRetryScheduler = <Job extends EvolutionRetryJob>(
  kick: (job: Job) => Promise<void>,
  onError: (error: unknown, jobId: string) => void,
) => {
  const jobs = new Map<string, Job>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const kickedAttempts = new Map<string, Set<string>>();
  const inFlight = new Set<string>();
  const lastKickAt = new Map<string, number>();
  let disposed = false;

  const clearTimer = (id: string) => {
    const timer = timers.get(id);
    if (timer !== undefined) clearTimeout(timer);
    timers.delete(id);
  };

  const schedule = (id: string) => {
    clearTimer(id);
    const job = jobs.get(id);
    if (disposed || !job || job.status !== "queued" || inFlight.has(id)) return;

    const retryAt = job.nextRetryAt === null ? null : Date.parse(job.nextRetryAt);
    // An invalid deadline (or cooldown without a deadline) is not permission to
    // call the worker. Wait for authoritative metadata from realtime/hydration.
    if (retryAt !== null && !Number.isFinite(retryAt)) return;
    if (retryAt === null && isEvolutionCooldown(job.errorCode)) return;

    const attempt = `${job.retryCount}:${retryAt ?? "initial"}`;
    if (kickedAttempts.get(id)?.has(attempt)) return;
    const previousKickAt = lastKickAt.get(id);
    const dueAt = Math.max(
      retryAt ?? 0,
      previousKickAt === undefined ? 0 : previousKickAt + MIN_KICK_INTERVAL_MS,
    );
    const delay = dueAt - Date.now();
    if (delay > 0) {
      timers.set(id, setTimeout(() => schedule(id), Math.min(delay, MAX_TIMER_DELAY_MS)));
      return;
    }

    const attempts = kickedAttempts.get(id) ?? new Set<string>();
    attempts.add(attempt);
    kickedAttempts.set(id, attempts);
    lastKickAt.set(id, Date.now());
    inFlight.add(id);
    void (async () => {
      try {
        await kick(job);
      } catch (error) {
        onError(error, id);
      } finally {
        inFlight.delete(id);
        // A new schedule may have arrived while the request was in flight.
        // Rejected/failed requests do not re-arm the same attempt.
        schedule(id);
      }
    })();
  };

  return {
    update(job: Job): boolean {
      if (disposed) return false;
      const previous = jobs.get(job.id);
      if (previous) {
        const previousUpdatedAt = Date.parse(previous.updatedAt ?? "");
        const updatedAt = Date.parse(job.updatedAt ?? "");
        if (updatedAt < previousUpdatedAt || job.retryCount < previous.retryCount) return false;
        if (
          (previous.status === "failed" || previous.status === "succeeded") &&
          (job.status === "queued" || job.status === "processing")
        ) return false;
        if (
          previous.status === "processing" && job.status === "queued" &&
          job.retryCount === previous.retryCount &&
          !(updatedAt > previousUpdatedAt)
        ) return false;
      }
      jobs.set(job.id, job);
      schedule(job.id);
      return true;
    },
    isCurrent(job: Job) {
      return !disposed && jobs.get(job.id) === job;
    },
    dispose() {
      disposed = true;
      timers.forEach(clearTimeout);
      timers.clear();
      jobs.clear();
    },
  };
};
