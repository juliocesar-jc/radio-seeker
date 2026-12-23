import { describe, expect, it } from 'vitest';
import { greatCircle } from './signal';

describe('the path of a signal', () => {
  it('starts and ends at the cities and bows towards the pole', () => {
    const line = greatCircle({ lat: 40, lon: -74 }, { lat: 51, lon: 0 });
    expect(line[0]?.[0]).toBeCloseTo(-74);
    expect(line.at(-1)?.[1]).toBeCloseTo(51);
    expect(Math.max(...line.map(([, lat]) => lat))).toBeGreaterThan(51.5);
  });
  it('crosses the date line without going around the world', () => {
    const line = greatCircle({ lat: 35, lon: 139 }, { lat: 37, lon: -122 });
    expect(line.at(-1)?.[0]).toBeCloseTo(238);
  });
  it('has nothing to draw inside one city', () =>
    expect(greatCircle({ lat: 1, lon: 1 }, { lat: 1, lon: 1 })).toEqual([]));
});
