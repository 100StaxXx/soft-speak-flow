import { calendarZonedDate } from '@/utils/calendarTime';

type Block = { start: number; end: number };

function fits(start: number, minutes: number, endOfDay: number, busy: Block[], now: Date) {
  const end = start + minutes * 60_000;
  return Number.isFinite(minutes) && minutes > 0 && start >= now.getTime() && end <= endOfDay &&
    !busy.some((block) => block.start < end && block.end > start);
}

export function offeredTimeStillFits(
  day: string,
  zone: string,
  time: string,
  minutes: number,
  busy: Block[],
  now = new Date(),
) {
  return fits(
    calendarZonedDate(day, time, zone).getTime(),
    minutes,
    calendarZonedDate(day, '21:00', zone).getTime(),
    busy,
    now,
  );
}

export function questSuggestionTimes(
  day: string,
  timezone: string,
  busy: Block[],
  minutes: number,
  now = new Date(),
) {
  const start = calendarZonedDate(day, '08:00', timezone).getTime();
  const end = calendarZonedDate(day, '21:00', timezone).getTime();
  let occupied = 0, last = start;
  for (const block of [...busy].sort((a, b) => a.start - b.start)) {
    const right = Math.min(end, block.end);
    occupied += Math.max(0, right - Math.max(last, block.start, start));
    last = Math.max(last, right);
  }
  const capacity = occupied >= 300 * 60_000 ? 0 : occupied >= 150 * 60_000 ? 1 : 2;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  for (let time = start; time < end; time += 15 * 60_000) {
    if (fits(time, minutes, end, busy, now)) return { time: formatter.format(time), capacity };
  }
  return { time: null, capacity };
}
