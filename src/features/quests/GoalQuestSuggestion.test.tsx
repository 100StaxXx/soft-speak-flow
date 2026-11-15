import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GoalQuestSuggestion } from './GoalQuestSuggestion';
import type { ScheduleAvailabilityOptions } from '@/services/questScheduleAvailability';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), load: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/services/questScheduleAvailability', () => ({ loadQuestScheduleAvailability: mocks.load }));
const day = '2026-11-13', zone = 'America/Los_Angeles';
const offer = { task_id: 'reading', title: 'Reading', goal: 'Read more', day, timezone: zone, minutes: 30 };
const settings: ScheduleAvailabilityOptions = {
  userId: 'owner',
  timezone: zone,
  connections: [],
  cachedTasks: [],
  cachedEvents: [],
  excludedEventKeys: new Set(),
};
const available = { tasks: [], events: [], incomplete: false };
const busy = {
  date: day,
  title: 'Fixture',
  source: 'commitment',
  id: 'booking',
  start: Date.parse(day + 'T20:44:00-08:00'),
  end: Date.parse(day + 'T21:00:00-08:00'),
};
function open() {
  const review = vi.fn().mockResolvedValue(undefined), close = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <GoalQuestSuggestion
        id='offer'
        options={settings}
        recordLoad={false}
        onReview={review}
        onClose={close}
      />
    </QueryClientProvider>,
  );
  return { review, close };
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(day + 'T20:12:00-08:00'));
  mocks.rpc.mockReset().mockResolvedValue({ data: offer, error: null });
  mocks.load.mockReset().mockResolvedValue(available);
});
afterEach(() => vi.useRealTimers());
it('opens review for the original Reading quest only after a fresh check', async () => {
  const { review, close } = open();
  fireEvent.click(await screen.findByRole('button', { name: 'Review this time' }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(mocks.load).toHaveBeenCalledTimes(2);
  expect(review).toHaveBeenCalledExactlyOnceWith('reading', day, '20:15', 30);
  expect(mocks.rpc.mock.calls.every(([rpc]) => rpc === 'review_goal_quest_offer')).toBe(true);
});
it('catches the newly booked last minute and can review a shorter session', async () => {
  const { review } = open();
  const button = await screen.findByRole('button', { name: 'Review this time' });
  mocks.load.mockResolvedValue({ ...available, commitments: [busy] });
  fireEvent.click(button);
  expect(await screen.findByText('There’s no full opening left today.')).toBeVisible();
  expect(review).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Try 10 minutes' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Review this time' }));
  await waitFor(() => expect(review).toHaveBeenCalledExactlyOnceWith('reading', day, '20:15', 10));
});
it('checks again after a calendar read fails without offering an unverified time', async () => {
  mocks.load.mockResolvedValueOnce({ ...available, incomplete: true });
  open();
  const retry = await screen.findByRole('button', { name: 'Check calendar again' });
  expect(screen.queryByRole('button', { name: 'Review this time' })).toBeNull();
  fireEvent.click(retry);
  expect(await screen.findByRole('button', { name: 'Review this time' })).toBeVisible();
});
it('recognizes a changed quest duration before going to review', async () => {
  const { review } = open();
  const button = await screen.findByRole('button', { name: 'Review this time' });
  mocks.rpc.mockResolvedValue({ data: { ...offer, minutes: 20 }, error: null });
  fireEvent.click(button);
  expect(await screen.findByText(/quest details changed/i)).toBeVisible();
  expect(review).not.toHaveBeenCalled();
});
