import { describe, expect, it } from 'vitest';
import { alarmDue, nextTime } from './alarm';

describe('alarm', () => {
  const now = new Date(2026, 5, 10, 22, 30);
  it('rings later today or tomorrow', () => {
    expect(nextTime('23:15', now)).toBe(new Date(2026, 5, 10, 23, 15).getTime());
    expect(nextTime('07:00', now)).toBe(new Date(2026, 5, 11, 7, 0).getTime());
    expect(nextTime('22:30', now)).toBe(new Date(2026, 5, 11, 22, 30).getTime());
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
