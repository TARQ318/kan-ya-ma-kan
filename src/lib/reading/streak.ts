const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);

/**
 * Reading streaks from the Riyadh days with at least one page read. The current streak is the
 * run that ends today or yesterday (yesterday's run is still alive until today ends).
 */
export function computeStreak(days: string[], today: string): { current: number; longest: number } {
  const sorted = [...new Set(days.map(dayNumber))].sort((a, b) => a - b);
  let longest = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && sorted[i] === sorted[i - 1] + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const last = sorted.at(-1);
  const alive = last !== undefined && dayNumber(today) - last <= 1;
  return { current: alive ? run : 0, longest };
}
