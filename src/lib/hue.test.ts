import { expect, it } from 'vitest';
import { perceptualHue } from './hue';

it('maps hues around the whole wheel', () => {
  expect(perceptualHue(0)).toBe(27);
  expect(perceptualHue(240)).toBe(264);
  expect(perceptualHue(-120)).toBe(264);
  expect(perceptualHue(359)).toBeGreaterThan(20);
  for (let h = 0; h < 360; h += 7) expect(perceptualHue(h)).toBeLessThan(360);
});
