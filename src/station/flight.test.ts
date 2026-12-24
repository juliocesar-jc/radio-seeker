import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Station } from '@/catalog/format';
import { claimReturn, flightTypes, knownStation, takeOff } from './flight';

const calm = vi.fn(() => false);
vi.mock('@/lib/motion', () => ({ isCalm: () => calm() }));

const at = (pathname: string) => ({ pathname });
const station = (id: string) => ({ id, name: id }) as Station;

describe('flights between cards and station pages', () => {
  beforeEach(() => {
    calm.mockReturnValue(false);
    vi.useFakeTimers();
    claimReturn('a');
  });

  it('flies to a station and back, and nowhere else', () => {
    expect(flightTypes({ fromLocation: at('/discover'), toLocation: at('/station/a') })).toEqual([
      'station',
    ]);
    expect(flightTypes({ fromLocation: at('/station/a'), toLocation: at('/discover') })).toEqual([
      'station-back',
    ]);
    expect(flightTypes({ fromLocation: at('/discover'), toLocation: at('/search') })).toBe(false);
    expect(flightTypes({ toLocation: at('/discover') })).toBe(false);
  });

  it('stays still for whoever asked for less motion', () => {
    calm.mockReturnValue(true);
    expect(flightTypes({ fromLocation: at('/discover'), toLocation: at('/station/a') })).toBe(
      false,
    );
  });

  it('gives the artwork back to a single card', () => {
    flightTypes({ fromLocation: at('/station/a'), toLocation: at('/discover') });
    expect(claimReturn('b')).toBe(false);
    expect(claimReturn('a')).toBe(true);
    expect(claimReturn('a')).toBe(false);
  });

  it('forgets a return that no card claimed', () => {
    flightTypes({ fromLocation: at('/station/a'), toLocation: at('/discover') });
    vi.advanceTimersByTime(1000);
    expect(claimReturn('a')).toBe(false);
  });

  it('knows the last stations opened, without growing forever', () => {
    for (let i = 0; i < 80; i++) takeOff(station(`s${i}`), null);
    expect(knownStation('s79')?.id).toBe('s79');
    expect(knownStation('s0')).toBeNull();
  });
});
