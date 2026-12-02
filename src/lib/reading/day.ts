const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000; // UTC+3 all year (no daylight saving)

/** The calendar day in Riyadh, as `YYYY-MM-DD`. Streaks and daily goals use this day. */
export function riyadhDay(date: Date): string {
  return new Date(date.getTime() + RIYADH_OFFSET_MS).toISOString().slice(0, 10);
}
