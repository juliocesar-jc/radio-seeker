import type { Station } from '@/catalog/format';
import { readStorage } from '@/lib/storage';
import { savedStation } from '@/library/saved';

/**
 * The next time the clock shows this on one of these days (0 is Sunday), or on any when there are
 * none. null if unreadable.
 */
export function nextTime(clock: string, now: Date, days: readonly number[] = []): number | null {
  const [, h, m] = /^(\d{1,2}):(\d{2})$/.exec(clock) ?? [];
  if (h === undefined || Number(h) > 23 || Number(m) > 59) return null;
  const at = new Date(now);
  // Set day by day, so the hour stays the same when the clocks change.
  at.setHours(Number(h), Number(m), 0, 0);
  while (at <= now || (days.length > 0 && !days.includes(at.getDay()))) {
    at.setDate(at.getDate() + 1);
    at.setHours(Number(h), Number(m), 0, 0);
  }
  return at.getTime();
}

const daysOf = (value: unknown): number[] =>
  Array.isArray(value)
    ? [...new Set(value)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort()
    : [];

/** The same alarm on its next day. null for one that rings only once. */
export function nextAlarm(alarm: Alarm, now: Date): Alarm | null {
  if (!alarm.days?.length || !alarm.clock) return null;
  const at = nextTime(alarm.clock, now, alarm.days);
  return at === null ? null : { ...alarm, at };
}

const TOO_LATE = 60 * 60_000;

/** A computer that slept through it still wakes its owner, unless the morning is gone. */
export function alarmDue(at: number, now: number): 'wait' | 'ring' | 'missed' {
  if (now < at) return 'wait';
  return now - at > TOO_LATE ? 'missed' : 'ring';
}

export interface Alarm {
  at: number;
  station: Station;
  /** For the ones that repeat: the hour, as in "07:00", and the days of the week. */
  clock?: string;
  days?: number[];
}

export const ALARM_KEY = 'seeker:alarm';

/** The copy in storage is the one that counts: it survives a reload, and all the tabs share it. */
export function keepAlarm(alarm: Alarm | null): boolean {
  try {
    if (alarm) localStorage.setItem(ALARM_KEY, JSON.stringify(alarm));
    else localStorage.removeItem(ALARM_KEY);
    return true;
  } catch {
    return false;
  }
}

/** The alarm set before this page was opened, unless its hour is gone and it does not repeat. */
export function keptAlarm(now: number): Alarm | null {
  try {
    const kept = JSON.parse(readStorage(ALARM_KEY) ?? '{}') as Record<string, unknown>;
    const station = savedStation(kept.station);
    if (typeof kept.at !== 'number' || !station) return null;
    const days = daysOf(kept.days);
    const alarm: Alarm = { at: kept.at, station };
    if (days.length && typeof kept.clock === 'string')
      Object.assign(alarm, { days, clock: kept.clock });
    return alarm.at > now ? alarm : nextAlarm(alarm, new Date(now));
  } catch {
    return null;
  }
}

/** Only one tab rings: the first to take the alarm out of storage. */
export function claimAlarm({ at }: Alarm): boolean {
  try {
    const kept = JSON.parse(readStorage(ALARM_KEY) ?? 'null') as { at?: unknown } | null;
    if (kept?.at !== at) return false;
  } catch {
    return false;
  }
  return keepAlarm(null);
}
