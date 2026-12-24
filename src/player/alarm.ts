import type { Station } from '@/catalog/format';
import { readStorage } from '@/lib/storage';
import { savedStation } from '@/library/saved';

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

export interface Alarm {
  at: number;
  station: Station;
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

/** The alarm set before this page was opened, unless its hour is gone. */
export function keptAlarm(now: number): Alarm | null {
  try {
    const { at, station } = JSON.parse(readStorage(ALARM_KEY) ?? '{}') as Record<string, unknown>;
    const waking = savedStation(station);
    return typeof at === 'number' && at > now && waking ? { at, station: waking } : null;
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
