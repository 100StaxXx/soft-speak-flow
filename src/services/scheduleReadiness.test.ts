import { beforeEach, expect, it, vi } from 'vitest';
import { scheduleReadiness } from './scheduleReadiness';
const mocks = vi.hoisted(() => ({ actions: vi.fn(), lock: vi.fn(), unavailable: vi.fn() }));
vi.mock('@/utils/offlineStorage', () => ({ getActiveQueuedActions: mocks.actions, isOfflineDBTemporarilyUnavailable: mocks.unavailable }));
vi.mock('@/utils/plannerSync', () => ({ hasPlannerRemoteSyncLock: mocks.lock }));
beforeEach(() => { vi.resetAllMocks(); mocks.actions.mockResolvedValue([]); vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true); });
it('distinguishes a transient local write from queued changes', async () => {
  mocks.lock.mockReturnValue(true); expect(await scheduleReadiness('user')).toBe('schedule-updating');
  mocks.lock.mockReturnValue(false); mocks.actions.mockResolvedValue([{ action_kind: 'TASK_UPDATE' }]);
  expect(await scheduleReadiness('user')).toBe('local-sync'); expect(mocks.actions).toHaveBeenCalledWith('user');
});
it('does not block quest planning on unrelated feedback or support sync', async () => {
  mocks.actions.mockResolvedValue([{ action_kind: 'MENTOR_FEEDBACK' }, { action_kind: 'SUPPORT_REPORT' }]);
  expect(await scheduleReadiness('user')).toBeNull();
});
it.each(['TASK_DELETE', 'HABIT_UPDATE', 'EPIC_CREATE', 'unknown'])('preserves pending %s schedule writes', async action_kind => {
  mocks.actions.mockResolvedValue([{ action_kind }]); expect(await scheduleReadiness('user')).toBe('local-sync');
});
it('distinguishes offline and unavailable device storage', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false); expect(await scheduleReadiness('user')).toBe('offline');
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true); mocks.unavailable.mockReturnValue(true);
  expect(await scheduleReadiness('user')).toBe('device-storage');
});
