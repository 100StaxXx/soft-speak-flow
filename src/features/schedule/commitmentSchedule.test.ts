import { describe, expect, it } from 'vitest';
import { expandCommitments, findCommitmentAwareSlot, validateCommitmentSchedule, type CommitmentSchedule } from '../../../supabase/functions/_shared/commitmentSchedule';
import { analyzeQuestSchedule } from '@/utils/questScheduleConflicts';
const schedule: CommitmentSchedule = { timezone: 'America/Los_Angeles', blocks: [{ id: 'work', title: 'Work', kind: 'work', repeat: 'weekly', days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', starts_on: '2026-01-01', ends_on: null }] };
describe('fixed commitments', () => {
  it('expands weekdays without weekends or tasks and respects semester end dates', () => {
    expect(expandCommitments(schedule, '2026-10-26', '2026-11-01')).toHaveLength(5);
    const ending = { ...schedule, blocks: [{ ...schedule.blocks[0], ends_on: '2026-10-27' }] };
    expect(expandCommitments(ending, '2026-10-26', '2026-11-01')).toHaveLength(2);
  });
  it('carries an overnight shift into the following day', () => {
    const nights = { ...schedule, blocks: [{ ...schedule.blocks[0], days: [1], start: '22:00', end: '06:00' }] };
    const [block] = expandCommitments(nights, '2026-10-27', '2026-10-27');
    expect(block.start).toBe('2026-10-27T05:00:00.000Z');
    expect(block.end).toBe('2026-10-27T13:00:00.000Z');
  });
  it('keeps a one-off date and the saved timezone when traveling', () => {
    const once = { ...schedule, blocks: [{ ...schedule.blocks[0], repeat: 'once' as const, starts_on: '2026-10-26' }] };
    expect(expandCommitments(once, '2026-10-26', '2026-10-28', 'Asia/Tokyo')).toHaveLength(1);
    expect(expandCommitments(once, '2026-10-28', '2026-10-28', 'Asia/Tokyo')).toHaveLength(0);
  });
  it('reserves both repeated wall-clock hours during fall DST', () => {
    const fold = { ...schedule, blocks: [{ ...schedule.blocks[0], repeat: 'once' as const, starts_on: '2026-11-01', start: '01:15', end: '01:45' }] };
    const [block] = expandCommitments(fold, '2026-11-01', '2026-11-01');
    expect(Date.parse(block.end) - Date.parse(block.start)).toBe(90 * 60000);
  });
  it('does not invent an open gap during spring DST', () => {
    const gap = { ...schedule, blocks: [{ ...schedule.blocks[0], repeat: 'once' as const, starts_on: '2026-03-08', start: '02:15', end: '03:30' }] };
    const [block] = expandCommitments(gap, '2026-03-08', '2026-03-08');
    expect(block.start).toBe('2026-03-08T09:59:00.000Z');
    expect(block.end).toBe('2026-03-08T10:30:00.000Z');
  });
  it('rejects no-day repeats, equal times and invalid dates', () => {
    for (const changes of [{ days: [] }, { start: '17:00' }, { starts_on: '2026-02-30' }]) {
      expect(() => validateCommitmentSchedule({ ...schedule, blocks: [{ ...schedule.blocks[0], ...changes }] })).toThrow();
    }
  });
  it('merges occupied time when finding a slot and rejects overfull days', () => {
    const busy = [{ start: 0, end: 60 * 60000 }, { start: 30 * 60000, end: 90 * 60000 }];
    expect(findCommitmentAwareSlot(busy, 0, 120 * 60000, 30)).toBe(90 * 60000);
    expect(findCommitmentAwareSlot(busy, 0, 120 * 60000, 31)).toBeNull();
  });
  it('warns before manually scheduling over work and offers an actual gap', () => {
    const blocks = expandCommitments(schedule, '2026-10-26', '2026-10-26').map(block => ({ id: block.id, title: block.title, date: '2026-10-26', start: Date.parse(block.start), end: Date.parse(block.end), source: 'commitment' as const }));
    const check = analyzeQuestSchedule({ id: 'new', task_text: 'Study', task_date: '2026-10-26', scheduled_time: '10:00', estimated_duration: 30 }, [], [], schedule.timezone, new Set(), blocks);
    expect(check.conflicts[0].title).toBe('Work');
    expect(check.nextTime).toBe('17:00');
  });
});
