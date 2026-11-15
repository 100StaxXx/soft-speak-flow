/** Display only: retain full precision for scheduling and totals. */
export function formatHoursEstimate(hours: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(hours);
}
