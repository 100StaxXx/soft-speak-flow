import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PropsWithChildren } from 'react';
import type { FocusSession } from './useFocusSession';

const mocks = vi.hoisted(() => ({
  user: { id: 'user-1' }, rows: [] as FocusSession[],
  loadError: null as Error | null, writeError: null as Error | null,
  rpc: vi.fn(), insert: vi.fn(), update: vi.fn(), queryFilter: vi.fn(),
  xpToast: vi.fn(), toast: vi.fn(), reaction: vi.fn(), secondAward: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/contexts/XPContext', () => ({ useXPToast: () => ({ showXPToast: mocks.xpToast }) }));
vi.mock('@/hooks/useXPRewards', () => ({ useXPRewards: () => ({ awardFocusSessionComplete: mocks.secondAward }) }));
vi.mock('@/hooks/useLivingCompanion', () => ({ useLivingCompanionSafe: () => ({ triggerPomodoroComplete: mocks.reaction }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: (...args: unknown[]) => mocks.rpc(...args),
  from: () => {
    let action = '', payload: Record<string, unknown> = {};
    const filters: Record<string, unknown> = {};
    const query = {
      select: () => query,
      eq: (key: string, value: unknown) => { filters[key] = value; return query; },
      or: (filter: string) => { mocks.queryFilter(filter); return query; },
      order: async () => ({ data: mocks.rows.filter(row => row.user_id === filters.user_id), error: mocks.loadError }),
      insert: (input: Record<string, unknown>) => { action = 'insert'; payload = input; mocks.insert(input); return query; },
      update: (input: Record<string, unknown>) => { action = 'update'; payload = input; mocks.update(input); return query; },
      single: async () => {
        if (mocks.writeError) return { data: null, error: mocks.writeError };
        const previous = mocks.rows.find(row => row.id === filters.id);
        const row = action === 'insert' ? {
          ...payload, id: 'new-session', focus_deadline_at: new Date(Date.now() + Number(payload.planned_duration) * 60_000).toISOString(),
          focus_seconds_remaining: Number(payload.planned_duration) * 60,
        } : {
          ...previous, ...payload,
          focus_seconds_remaining: payload.status === 'paused'
            ? Math.max(0, Math.ceil((Date.parse(previous!.focus_deadline_at!) - Date.now()) / 1000))
            : previous?.focus_seconds_remaining,
          focus_deadline_at: payload.status === 'active'
            ? new Date(Date.now() + previous!.focus_seconds_remaining! * 1000).toISOString() : null,
        };
        mocks.rows = [...mocks.rows.filter(existing => existing.id !== row.id), row as FocusSession];
        return { data: row, error: null };
      },
    };
    return query;
  },
} }));
import { useFocusSession } from './useFocusSession';

const session = (overrides: Partial<FocusSession> = {}): FocusSession => ({
  id: 'session-1', user_id: 'user-1', task_id: 'task-1', duration_type: 'pomodoro', planned_duration: 25,
  actual_duration: null, started_at: '2026-10-03T11:50:00Z', completed_at: null, paused_at: null,
  status: 'active', distractions_count: 0, xp_earned: null, notes: null,
  focus_deadline_at: '2026-10-03T12:15:00Z', focus_seconds_remaining: 1500, ...overrides,
});
const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { ...renderHook(() => useFocusSession(), { wrapper }), invalidate };
};
const settle = async () => {
  for (let n = 0; n < 4; n++) await act(async () => { await vi.advanceTimersByTimeAsync(1); });
};

describe('focus session persistence and atomic completion', () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-10-03T12:00:00Z'));
    vi.clearAllMocks(); localStorage.clear();
    mocks.user = { id: 'user-1' }; mocks.rows = []; mocks.loadError = null; mocks.writeError = null;
    mocks.reaction.mockResolvedValue(undefined);
    mocks.rpc.mockImplementation(async (_name, args) => {
      const row = session({ id: args.p_session_id, status: 'completed', completed_at: new Date().toISOString(), actual_duration: 25, xp_earned: 7 });
      mocks.rows = [row];
      return { data: { session: row, wasAlreadyCompleted: false }, error: null };
    });
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('recovers an active session using elapsed wall time, including app suspension', async () => {
    mocks.rows = [session()]; const { result } = setup(); await settle();
    expect(result.current.timerState.timeRemaining).toBe(900);
    vi.setSystemTime(new Date('2026-10-03T12:05:00Z'));
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(result.current.timerState.timeRemaining).toBe(600);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('restores a paused session from yesterday without counting paused time', async () => {
    mocks.rows = [session({ status: 'paused', started_at: '2026-10-02T23:50:00Z', focus_deadline_at: null, focus_seconds_remaining: 420 })];
    const { result } = setup(); await settle();
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(result.current.timerState).toMatchObject({ isPaused: true, timeRemaining: 420, currentSessionId: 'session-1' });
    expect(mocks.queryFilter).toHaveBeenCalledWith(expect.stringContaining('status.in.(active,paused)'));
    act(() => result.current.resumeSession()); await settle();
    expect(result.current.timerState.isPaused).toBe(false);
    expect(result.current.timerState.timeRemaining).toBe(420);
  });

  it('completes once, reports actual server XP, and refreshes task duration and companion state', async () => {
    mocks.rows = [session({ focus_deadline_at: '2026-10-03T11:59:59Z' })];
    const { result, invalidate } = setup(); await settle();
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('complete_focus_session_v2', {
      p_session_id: 'session-1', p_actual_duration: 25, p_distractions_count: 0, p_xp_earned: 0,
    });
    expect(mocks.xpToast).toHaveBeenCalledWith(7, 'Perfect Focus!');
    expect(mocks.secondAward).not.toHaveBeenCalled();
    expect(mocks.reaction).toHaveBeenCalledWith(25);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['daily-tasks'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['companion'] });
    expect(result.current.timerState.isCooldown).toBe(true);
  });

  it('keeps failed completion retryable and never auto-spams duplicate awards', async () => {
    mocks.rows = [session({ focus_deadline_at: '2026-10-03T11:59:59Z' })];
    mocks.rpc.mockResolvedValueOnce({ data: null, error: new Error('offline') });
    const { result } = setup(); await settle();
    expect(result.current.completionError).toMatch(/Retry/);
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.xpToast).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValueOnce({ data: { session: session({ status: 'completed', xp_earned: 7 }), wasAlreadyCompleted: true }, error: null });
    act(() => { result.current.retryCompletion(); result.current.retryCompletion(); }); await settle();
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(mocks.xpToast).not.toHaveBeenCalled();
    expect(mocks.reaction).not.toHaveBeenCalled();
    expect(result.current.timerState.isCooldown).toBe(true);
    expect(result.current.completionError).toBeNull();
  });

  it('restores the running state if a pause cannot be saved', async () => {
    mocks.rows = [session()]; mocks.writeError = new Error('offline');
    const { result } = setup(); await settle();
    act(() => result.current.pauseSession()); await settle();
    expect(result.current.timerState.isPaused).toBe(false);
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Focus change was not saved' }));
  });

  it('does not start duplicate sessions while start is pending', async () => {
    const { result } = setup(); await settle();
    act(() => { result.current.startSession('task-1'); result.current.startSession('task-1'); }); await settle();
    expect(mocks.insert).toHaveBeenCalledTimes(1);
    expect(result.current.timerState.currentSessionId).toBe('new-session');
  });

  it('does not apply a late old-account completion to a new account', async () => {
    let finish!: (value: unknown) => void;
    mocks.rpc.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    mocks.rows = [session({ focus_deadline_at: '2026-10-03T11:59:59Z' })];
    const { result, rerender } = setup(); await settle();
    mocks.user = { id: 'user-2' }; rerender(); await settle();
    await act(async () => { finish({ data: { session: session({ xp_earned: 25 }), wasAlreadyCompleted: false }, error: null }); });
    await settle();
    expect(result.current.timerState.currentSessionId).toBeNull();
    expect(result.current.timerState.isCooldown).toBe(false);
    expect(mocks.xpToast).not.toHaveBeenCalled();
  });

  it('includes sessions completed after midnight in today stats', async () => {
    mocks.rows = [session({ status: 'completed', started_at: '2026-10-02T23:50:00Z', completed_at: '2026-10-03T00:15:00Z', actual_duration: 25, xp_earned: 3 })];
    const { result } = setup(); await settle();
    expect(result.current.stats).toMatchObject({ completedToday: 1, totalFocusMinutes: 25, totalXPToday: 3 });
  });

  it('blocks starting when recovery fails and permits retrying the load', async () => {
    mocks.loadError = new Error('offline'); const { result } = setup(); await settle();
    act(() => result.current.startSession());
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(result.current.loadError).toBeTruthy();
    mocks.loadError = null;
    await act(async () => { await result.current.retryLoad(); }); await settle();
    act(() => result.current.startSession()); await settle();
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });

  it('can save a recovered paused timer whose remaining time is zero', async () => {
    mocks.rows = [session({ status: 'paused', focus_deadline_at: null, focus_seconds_remaining: 0 })];
    const { result } = setup(); await settle();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(result.current.timerState.isCooldown).toBe(true);
  });

  it('does not advertise XP when the server has awarded zero', async () => {
    mocks.rows = [session({ focus_deadline_at: '2026-10-03T11:59:59Z' })];
    mocks.rpc.mockResolvedValueOnce({ data: { session: session({ status: 'completed', xp_earned: 0 }), wasAlreadyCompleted: false }, error: null });
    const { result } = setup(); await settle();
    expect(result.current.timerState.isCooldown).toBe(true);
    expect(mocks.xpToast).not.toHaveBeenCalled();
    expect(mocks.secondAward).not.toHaveBeenCalled();
  });
});
