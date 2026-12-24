export function localHour(tz: string, now: Date): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone: tz,
  }).format(now);
  return Number.parseInt(hour, 10);
}
