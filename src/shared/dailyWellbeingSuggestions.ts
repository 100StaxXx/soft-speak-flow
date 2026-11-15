import { WELLBEING_OPTIONS, type WellbeingCategory } from "./companionWellbeing";

export type WellbeingActivity = { readonly title: string; readonly minutes: number };
const DAY_MS = 86_400_000;
const IDEAS_PER_DAY = 3;

/** Account-specific weekly rotation, keyed to the same mission day as check-offs.
 * No clock/randomness here: reopening, offline use and another device keep the same ideas.
 */
export function dailyWellbeingSuggestions(category: WellbeingCategory, day: string, userId: string): readonly WellbeingActivity[] {
  const pool = WELLBEING_OPTIONS[category].suggestions;
  const timestamp = Date.parse(`${day}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(timestamp)) return pool.slice(0, IDEAS_PER_DAY);
  let seed = 0;
  for (const char of `${userId}:${category}`) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  const groups = Math.floor(pool.length / IDEAS_PER_DAY);
  const group = ((Math.floor(timestamp / DAY_MS) + seed % groups) % groups + groups) % groups;
  return pool.slice(group * IDEAS_PER_DAY, (group + 1) * IDEAS_PER_DAY);
}
