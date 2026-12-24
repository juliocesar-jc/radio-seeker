import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Station } from '@/catalog/format';
import {
  ALARM_KEY,
  alarmDue,
  claimAlarm,
  keepAlarm,
  keptAlarm,
  nextAlarm,
  nextTime,
} from './alarm';

describe('alarm', () => {
  const now = new Date(2026, 5, 10, 22, 30);
  it('rings later today or tomorrow', () => {
    expect(nextTime('23:15', now)).toBe(new Date(2026, 5, 10, 23, 15).getTime());
    expect(nextTime('07:00', now)).toBe(new Date(2026, 5, 11, 7, 0).getTime());
    expect(nextTime('22:30', now)).toBe(new Date(2026, 5, 11, 22, 30).getTime());
  });
  it('repeats on the chosen days', () => {
    // A Wednesday night.
    const [monday, friday] = [1, 5];
    const at = nextTime('07:00', now, [monday, friday]);
    expect(at).toBe(new Date(2026, 5, 12, 7, 0).getTime());
    const alarm = { at: at ?? 0, station: {} as Station, clock: '07:00', days: [monday, friday] };
    const after = nextAlarm(alarm, new Date(alarm.at));
    expect(after?.at).toBe(new Date(2026, 5, 15, 7, 0).getTime());
    expect(nextAlarm({ at: 0, station: {} as Station }, now)).toBeNull();
  });
  it('refuses what is not a time', () => {
    for (const bad of ['', '25:00', '10:75', 'noon']) expect(nextTime(bad, now)).toBeNull();
  });
  it('rings late rather than never, up to an hour', () => {
    expect(alarmDue(1000, 999)).toBe('wait');
    expect(alarmDue(1000, 1000)).toBe('ring');
    expect(alarmDue(0, 59 * 60_000)).toBe('ring');
    expect(alarmDue(0, 61 * 60_000)).toBe('missed');
  });
});

describe('an alarm shared through storage', () => {
  const station = { id: 'a', name: 'A', stream: 'https://a.example/live' } as Station;
  const memory = new Map<string, string>();
  beforeEach(() => {
    memory.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
      removeItem: (key: string) => memory.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('survives a reload while its hour is ahead', () => {
    expect(keepAlarm({ at: 1000, station })).toBe(true);
    expect(keptAlarm(500)).toMatchObject({ at: 1000, station: { id: 'a' } });
    expect(keptAlarm(1000)).toBeNull();
  });

  it('goes on to its next day when it repeats', () => {
    const [clock, days] = ['07:00', [0, 1, 2, 3, 4, 5, 6]];
    keepAlarm({ at: 1000, station, clock, days });
    const now = new Date(2026, 5, 10, 22).getTime();
    expect(keptAlarm(now)?.at).toBe(new Date(2026, 5, 11, 7).getTime());
    memory.set(ALARM_KEY, JSON.stringify({ at: 1000, station, clock, days: [9, 'x'] }));
    expect(keptAlarm(now)).toBeNull();
  });

  it('rings in one tab only, and not after being turned off', () => {
    keepAlarm({ at: 1000, station });
    expect(claimAlarm({ at: 900, station })).toBe(false);
    expect(claimAlarm({ at: 1000, station })).toBe(true);
    expect(claimAlarm({ at: 1000, station })).toBe(false);
  });

  it('ignores whatever else is written there', () => {
    for (const bad of ['', '{', 'null', '7', '{"at":2000}', '{"at":"2000","station":{}}']) {
      memory.set(ALARM_KEY, bad);
      expect(keptAlarm(0)).toBeNull();
      expect(claimAlarm({ at: 2, station })).toBe(false);
    }
  });

  it('is only told apart when storage is forbidden', () => {
    vi.unstubAllGlobals();
    expect(keepAlarm({ at: 1000, station })).toBe(false);
    expect(keptAlarm(0)).toBeNull();
  });
});
