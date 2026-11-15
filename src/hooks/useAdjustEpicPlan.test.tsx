import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), invalidate: vi.fn().mockResolvedValue(undefined), sync: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
vi.mock('@/utils/plannerSync', () => ({ dispatchPlannerSyncFinished: mocks.sync }));
vi.mock('@/components/ui/sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }));
import { useAdjustEpicPlan } from './useAdjustEpicPlan';
const suggestion = { id: 'proposal-1', type: 'habit_change', action: 'add', title: 'Read briefly', description: 'Read for ten minutes', details: { habitName: 'Read', estimatedMinutes: 10 } };
const result = { suggestions: [suggestion], analysis: 'A smaller step.', encouragement: 'Keep going.', epicStatus: null };
beforeEach(() => { vi.clearAllMocks(); mocks.invoke.mockReset(); });
async function ready() {
  mocks.invoke.mockResolvedValueOnce({ data: result, error: null });
  const hook = renderHook(() => useAdjustEpicPlan());
  await act(async () => { expect(await hook.result.current.generateAdjustments('campaign', 'custom')).toBe(true); });
  act(() => hook.result.current.toggleSuggestion('proposal-1'));
  return hook;
}
describe('smart adjustment requests', () => {
  it('keeps all proposals unselected until reviewed', async () => {
    mocks.invoke.mockResolvedValue({ data: result, error: null });
    const { result: h } = renderHook(() => useAdjustEpicPlan());
    await act(async () => { await h.current.generateAdjustments('campaign', 'custom'); });
    expect(h.current.getSelectedSuggestions()).toEqual([]);
    await act(async () => { expect(await h.current.applyAdjustments('campaign')).toBe(false); });
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
  });
  it('returns failure and clears old proposals if regeneration fails', async () => {
    const { result: h } = await ready();
    mocks.invoke.mockResolvedValueOnce({ data: null, error: new Error('Connection lost') });
    await act(async () => { expect(await h.current.generateAdjustments('campaign', 'custom')).toBe(false); });
    expect(h.current.suggestions).toEqual([]);
    expect(h.current.error).toBe('Connection lost');
  });
  it('rejects malformed generated responses', async () => {
    mocks.invoke.mockResolvedValue({ data: { suggestions: [{}] }, error: null });
    const { result: h } = renderHook(() => useAdjustEpicPlan());
    await act(async () => { expect(await h.current.generateAdjustments('campaign', 'custom')).toBe(false); });
    expect(h.current.suggestions).toEqual([]);
  });
  it('ignores a response after close or switching campaigns', async () => {
    let resolve!: (v: unknown) => void;
    mocks.invoke.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    const { result: h } = renderHook(() => useAdjustEpicPlan());
    let pending!: Promise<boolean>;
    act(() => { pending = h.current.generateAdjustments('campaign', 'custom'); });
    act(() => h.current.reset());
    await act(async () => { resolve({ data: result, error: null }); expect(await pending).toBe(false); });
    expect(h.current.suggestions).toEqual([]);
    expect(h.current.isLoading).toBe(false);
  });
  it('sends only selected changes, refreshes the local campaign store and requires confirmed success', async () => {
    const { result: h } = await ready();
    mocks.invoke.mockResolvedValueOnce({ data: { success: true, appliedChanges: ['Read briefly'] }, error: null });
    await act(async () => { expect(await h.current.applyAdjustments('campaign', 'custom', 'Read more')).toBe(true); });
    expect(mocks.invoke.mock.calls[1][1].body.adjustments).toEqual([{ ...suggestion, selected: true }]);
    expect(mocks.sync).toHaveBeenCalledOnce();
    expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['epics'] });
  });
  it('keeps the same retry identity after a lost save response and blocks duplicate taps', async () => {
    const { result: h } = await ready();
    let resolve!: (v: unknown) => void;
    mocks.invoke.mockImplementationOnce(() => new Promise(r => { resolve = r; }));
    let pending!: Promise<boolean>;
    act(() => { pending = h.current.applyAdjustments('campaign'); });
    await act(async () => { expect(await h.current.applyAdjustments('campaign')).toBe(false); });
    await act(async () => { resolve({ data: null, error: new Error('Network interrupted') }); expect(await pending).toBe(false); });
    const requestId = mocks.invoke.mock.calls[1][1].body.requestId;
    expect(h.current.error).toBe('Network interrupted');
    mocks.invoke.mockResolvedValueOnce({ data: { success: true, appliedChanges: ['Read briefly'] }, error: null });
    await act(async () => { expect(await h.current.applyAdjustments('campaign')).toBe(true); });
    expect(mocks.invoke.mock.calls[2][1].body.requestId).toBe(requestId);
    expect(h.current.error).toBeNull();
  });
  it('does not report success when the server confirms no applied changes', async () => {
    const { result: h } = await ready();
    mocks.invoke.mockResolvedValueOnce({ data: { success: true, appliedChanges: [] }, error: null });
    await act(async () => { expect(await h.current.applyAdjustments('campaign')).toBe(false); });
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.sync).not.toHaveBeenCalled();
  });
});
