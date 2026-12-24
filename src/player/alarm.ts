/** The next time the clock shows this: today, or tomorrow when it has passed. null if unreadable. */
export function nextTime(clock: string, now: Date): number | null {
  const [, h, m] = /^(\d{1,2}):(\d{2})$/.exec(clock) ?? [];
  if (h === undefined || Number(h) > 23 || Number(m) > 59) return null;
  const at = new Date(now);
  at.setHours(Number(h), Number(m), 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return at.getTime();
}

const TOO_LATE = 60 * 60_000;

/** A computer that slept through it still wakes its owner, unless the morning is gone. */
export function alarmDue(at: number, now: number): 'wait' | 'ring' | 'missed' {
  if (now < at) return 'wait';
  return now - at > TOO_LATE ? 'missed' : 'ring';
}
