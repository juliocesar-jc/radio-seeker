import { expect, it } from 'vitest';
import { createLeveller, MAX_TONE, toneOf } from './sound';

const settled = (rms: number, times = 100) => {
  const leveller = createLeveller();
  let gain = 1;
  for (let i = 0; i < times; i++) gain = leveller.hear(rms);
  return gain;
};

it('brings loud and quiet stations to the same level', () => {
  expect(0.3 * settled(0.3)).toBeCloseTo(0.07 * settled(0.07), 5);
});

it('never turns a whisper into a scream', () => {
  expect(settled(0.005)).toBeLessThanOrEqual(2.5);
  expect(settled(1)).toBeGreaterThanOrEqual(0.4);
});

it('a pause between songs changes nothing', () => {
  const leveller = createLeveller();
  const before = leveller.hear(0.2);
  expect(leveller.hear(0)).toBe(before);
});

it('takes from storage only what a knob can show', () => {
  expect([99, -99, 'x', Number.NaN, 2.4].map(toneOf)).toEqual([MAX_TONE, -MAX_TONE, 0, 0, 2]);
});
