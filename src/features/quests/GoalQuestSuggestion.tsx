import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { formatTime12 } from '@/components/quest-shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { planningSnapshot } from '@/features/quest-planner/plannerSnapshot';
import {
  loadQuestScheduleAvailability,
  type ScheduleAvailabilityOptions,
} from '@/services/questScheduleAvailability';
import { localDateKey } from '@/shared/seasonalEpisodes';
import { offeredTimeStillFits, questSuggestionTimes } from './questSuggestionTime';

const db = supabase as SupabaseClient;
type Offer = { task_id: string; title: string; goal: string; minutes: number; day: string; timezone: string };
export function GoalQuestSuggestion({ id, options, recordLoad, onClose, onReview }: {
  id: string | null;
  options: ScheduleAvailabilityOptions;
  recordLoad: boolean;
  onClose: () => void;
  onReview: (id: string, day: string, time: string, minutes: number) => Promise<void>;
}) {
  const [short, setShort] = useState(false),
    [message, setMessage] = useState(''),
    [responding, setResponding] = useState(false);
  const day = localDateKey(new Date(), options.timezone);
  const calendars = JSON.stringify([
    options.connections.map((c) => [c.id, c.primary_calendar_id]),
    options.visibleCalendars,
  ]);
  const offer = useQuery({
    queryKey: ['goal-quest-offer', options.userId, id],
    enabled: !!id && !!options.userId,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await db.rpc('review_goal_quest_offer', { offer_id: id });
      if (error) throw error;
      return data as Offer | null;
    },
  });
  const target = offer.data?.day ?? day, zone = options.timezone;
  const schedule = useQuery({
    queryKey: ['goal-quest-availability', options.userId, target, zone, calendars, id, recordLoad],
    enabled: !!options.userId && !options.calendarsLoading && (recordLoad || !!offer.data),
    staleTime: 0,
    refetchInterval: recordLoad ? 30 * 60000 : false,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const available = await loadQuestScheduleAvailability({
        id: 'quest-offer',
        task_text: '',
        task_date: target,
      }, { ...options, timezone: zone });
      const blocks = planningSnapshot(available, target, zone).busy;
      const { capacity } = questSuggestionTimes(target, zone, blocks, 15);
      if (recordLoad && target === day) {
        const { error } = await db.rpc('record_quest_day_load', {
          p_day: day,
          p_capacity: available.incomplete || !options.connections.length ? Math.min(capacity, 1) : capacity,
        });
        if (error && !id) throw error;
      }
      return { blocks, incomplete: available.incomplete };
    },
  });
  if (!id) return null;
  const current = offer.data,
    minutes = current ? (short ? Math.min(10, current.minutes) : current.minutes) : 0;
  const time = schedule.data && !schedule.data.incomplete && minutes
    ? questSuggestionTimes(target, zone, schedule.data.blocks, minutes).time
    : null;
  async function respond(answer: 'not_today' | 'fewer' | 'reviewed') {
    if (responding) return;
    setResponding(true);
    setMessage('');
    try {
      if (answer === 'reviewed' && current && time) {
        const refreshed = await schedule.refetch();
        if (
          refreshed.error || !refreshed.data || refreshed.data.incomplete ||
          !offeredTimeStillFits(target, zone, time, minutes, refreshed.data.blocks)
        ) {
          setMessage('Your schedule changed. Check the latest opening below.');
          return;
        }
      }
      const { data, error } = await db.rpc('review_goal_quest_offer', {
        offer_id: id,
        answer: answer === 'reviewed' ? null : answer,
      });
      if (error) throw error;
      if (!data) {
        await offer.refetch();
        setMessage('This suggestion has expired.');
        return;
      }
      if (
        answer === 'reviewed' &&
        (data.day !== target || data.task_id !== current?.task_id || data.minutes !== current?.minutes)
      ) {
        await offer.refetch();
        setMessage('The quest details changed. Review the updated suggestion.');
        return;
      }
      if (answer === 'reviewed' && time) {
        await onReview(data.task_id, target, time, minutes);
        await db.rpc('review_goal_quest_offer', { offer_id: id, answer });
      }
      onClose();
    } catch {
      setMessage('Couldn’t confirm that change. Please try again.');
    } finally {
      setResponding(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogTitle>{current?.title ?? 'Quest suggestion'}</DialogTitle>
        <DialogDescription>
          {current ? `A step toward ${current.goal}.` : 'Your campaign suggestion'}
        </DialogDescription>
        {offer.isError
          ? <Button onClick={() => void offer.refetch()}>Retry loading suggestion</Button>
          : offer.isLoading
          ? <p>Opening suggestion…</p>
          : !current
          ? <p>This suggestion is no longer available.</p>
          : (
            <>
              <p>
                {options.calendarsLoading || schedule.isFetching
                  ? 'Checking your schedule…'
                  : schedule.isError || schedule.data?.incomplete
                  ? 'Your complete calendar could not be checked.'
                  : time
                  ? `${minutes} minutes fit at ${formatTime12(time)} in ${
                    options.connections.length ? 'your calendar' : 'your Cosmiq Agenda'
                  }.`
                  : 'There’s no full opening left today.'}
              </p>
              {time && (
                <Button
                  disabled={responding || schedule.isFetching || schedule.isError}
                  onClick={() => void respond('reviewed')}
                >
                  Review this time
                </Button>
              )}
              {schedule.isError || schedule.data?.incomplete
                ? (
                  <Button variant='outline' onClick={() => void schedule.refetch()}>
                    Check calendar again
                  </Button>
                )
                : null}
              {current.minutes > 10 && !short && (
                <Button variant='outline' onClick={() => setShort(true)}>Try 10 minutes</Button>
              )}
              <Button variant='ghost' disabled={responding} onClick={() => void respond('not_today')}>
                Not today
              </Button>
              <Button variant='ghost' disabled={responding} onClick={() => void respond('fewer')}>
                Fewer like this
              </Button>
            </>
          )}
        {message && <p role='status'>{message}</p>}
      </DialogContent>
    </Dialog>
  );
}
