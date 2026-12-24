import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useSettings } from '@/settings/store';
import { beatFinder, feel, feelBeat, whirlPattern } from './haptics';

const vibrate = vi.fn((_: number[]) => true);

/** Each test starts long after the one before: the module remembers when it last vibrated. */
let clock = 0;

beforeEach(() => {
  vi.useFakeTimers({ now: 0, toFake: ['performance'] });
  clock += 100_000;
  vi.advanceTimersByTime(clock);
  vibrate.mockClear();
  vi.stubGlobal('navigator', { vibrate });
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('document', { hidden: false });
  useSettings.setState({ touch: 'touch' });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('a small touch does not cut a bigger one short', () => {
  feel('land');
  feel('tick');
  expect(vibrate).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(300);
  feel('tick');
  expect(vibrate).toHaveBeenCalledTimes(2);
});

test('notches never come so fast that they become a buzz', () => {
  for (let i = 0; i < 10; i++) {
    feel('tick');
    vi.advanceTimersByTime(10);
  }
  expect(vibrate.mock.calls.length).toBeLessThanOrEqual(4);
});

test('it can be turned off, and the beat has to be asked for', () => {
  feelBeat(1);
  expect(vibrate).not.toHaveBeenCalled();
  useSettings.setState({ touch: 'beat' });
  feelBeat(1);
  expect(vibrate).toHaveBeenCalledTimes(1);
  useSettings.setState({ touch: 'off' });
  vi.advanceTimersByTime(1000);
  feel('fail');
  expect(vibrate).toHaveBeenCalledTimes(1);
});

test('the clicks of the whirl last as long as it does, closer together in the middle', () => {
  const pattern = whirlPattern(500, 1100);
  const total = pattern.reduce((sum, ms) => sum + ms, 0);
  expect(total).toBeGreaterThan(850);
  expect(total).toBeLessThan(1100);
  const pauses = pattern.filter((_, i) => i % 2);
  const middle = pauses[Math.floor(pauses.length / 2)] ?? 0;
  expect(middle).toBeLessThan(pauses[0] ?? 0);
  expect(middle).toBeLessThan(pauses.at(-1) ?? 0);
});

test('finds each beat once, and none in a steady sound', () => {
  const beats = (sound: (ms: number) => number) => {
    const find = beatFinder();
    let found = 0;
    for (let ms = 0; ms < 8000; ms += 16) if (find(sound(ms), ms) && ms >= 2000) found++;
    return found;
  };
  // 120 beats a minute, for the six seconds that count.
  expect(beats((ms) => 0.15 + 0.6 * Math.exp(-(ms % 500) / 90))).toBe(12);
  expect(beats(() => 0.6)).toBe(0);
  expect(beats(() => 0)).toBe(0);
});
