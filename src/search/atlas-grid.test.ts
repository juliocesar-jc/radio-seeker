import { describe, expect, it } from 'vitest';
import type { Place } from '@/catalog/format';
import { atlasGrid, atlasPoint, constellation, glowOf } from './atlas-grid';

const at = (lat: number, lon: number) => ({ lat, lon }) as Place;

describe('dotted world', () => {
  it('puts west on the left and north at the top', () => {
    const [rio, tokyo] = [atlasPoint(at(-22.9, -43.2)), atlasPoint(at(35.7, 139.7))];
    expect(rio.x).toBeLessThan(tokyo.x);
    expect(rio.y).toBeGreaterThan(tokyo.y);
  });

  it('gathers neighbours in one dot and keeps the edges inside', () => {
    const { cells, columns, rows } = atlasGrid(
      [at(10, 10), at(10.1, 10.1), at(-80, 180), at(85, -180)],
      90,
    );
    expect(cells).toHaveLength(3);
    expect(cells[0]?.places).toEqual([0, 1]);
    for (const { x, y } of cells) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(columns);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(rows);
    }
  });

  it('shows a single station and never burns out', () => {
    expect(glowOf(0)).toBe(0);
    expect(glowOf(1)).toBeGreaterThan(0.4);
    expect(glowOf(1e9)).toBe(1);
  });
});

describe('the constellation of the results', () => {
  const grid = {
    columns: 100,
    rows: 40,
    cells: [
      { x: 10, y: 10, places: [0] },
      { x: 14, y: 12, places: [1] },
      { x: 20, y: 10, places: [2] },
      { x: 90, y: 30, places: [3] },
    ],
  };
  it('ties each star to the closest one', () =>
    expect(constellation(grid, [5, 1, 3, 0])).toEqual([
      { from: 0, to: 1 },
      { from: 1, to: 2 },
    ]));
  it('leaves alone what is an ocean away', () =>
    expect(constellation(grid, [5, 1, 3, 9])).toHaveLength(2));
  it('has nothing to tie without results', () =>
    expect(constellation(grid, [0, 0, 0, 0])).toEqual([]));
});
