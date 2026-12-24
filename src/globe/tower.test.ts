import { expect, test, vi } from 'vitest';
import type { Pose } from './beacon';
import { PALETTES } from './palette';
import { drawTower, standing, TOWER_TOP } from './tower';

const seenFrom = (lean: number): Pose => ({
  east: [1, 0],
  north: [0, -Math.cos(lean)],
  up: [0, -Math.sin(lean)],
});

const paper = () => {
  const lowest: number[] = [];
  const mark = (_: number, y: number) => lowest.push(y);
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (all, key: string) => {
      if (key === 'lineTo' || key === 'moveTo') return mark;
      return all[key] ?? vi.fn(() => ({ addColorStop: vi.fn() }));
    },
    set: (all, key: string, value) => {
      all[key] = value;
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, top: () => Math.min(...lowest) };
};

test('it leans even when seen from right above, or nobody would know it is a tower', () => {
  for (const lean of [0, 0.3, 0.8, 1.5])
    expect(
      Math.hypot(standing(seenFrom(lean)).up[0], standing(seenFrom(lean)).up[1]),
    ).toBeGreaterThan(0.6);
});

test('it goes up floor by floor, and the light ends at the top', () => {
  const look = PALETTES.dark.beacon;
  const heights = [0.2, 0.5, 1].map((built) => {
    const { ctx, top } = paper();
    const light = drawTower(ctx, seenFrom(1.2), look, { scale: 1, built });
    return { drawn: -top(), light: -light[1] };
  });
  expect(heights[0]?.drawn).toBeLessThan(heights[1]?.drawn ?? 0);
  expect(heights[1]?.drawn).toBeLessThan(heights[2]?.drawn ?? 0);
  expect(heights[2]?.light).toBeGreaterThan(TOWER_TOP * 0.6);
});
