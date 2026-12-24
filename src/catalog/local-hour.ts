/** No place on Earth changes its hour between two quarters of an hour. */
const QUARTER = 15 * 60_000;
const known = new Map<string, { quarter: number; hour: number }>();

/** 0–23. Remembered: asking for a time zone is slow, and pages ask for thousands of places. */
export function localHour(tz: string, now: Date): number {
  const quarter = Math.floor(now.getTime() / QUARTER);
  const last = known.get(tz);
  if (last?.quarter === quarter) return last.hour;
  const text = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone: tz,
  }).format(now);
  const hour = Number.parseInt(text, 10);
  known.set(tz, { quarter, hour });
  return hour;
}
