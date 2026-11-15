import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useResistMode } from './useResistMode';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'test-user' } }) }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    isLoading: false,
    data: queryKey[0] === 'resist-log' ? [
      { result: 'fail', resisted: true, created_at: new Date().toISOString() },
      { result: 'perfect', resisted: false, created_at: new Date().toISOString() },
      { result: 'perfect', resisted: null, created_at: new Date().toISOString() },
      { result: 'good', created_at: new Date().toISOString() },
    ] : [],
  }),
}));

describe('Resist statistics', () => {
  it('counts only an explicit yes, regardless of game grade, and never infers a missing answer', () => {
    const { result } = renderHook(() => useResistMode());
    expect(result.current.stats.successfulResists).toBe(1);
    expect(result.current.stats.todayResists).toBe(1);
  });
});
