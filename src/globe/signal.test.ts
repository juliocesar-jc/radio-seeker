import { describe, expect, it } from 'vitest';
import { altitude, degreesBetween, greatCircle, hopsFor } from './signal';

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

describe('the jumps of the wave', () => {
  it('leaves the ground and comes back to it, higher in the middle of each hop', () => {
    for (const hops of [1, 3, 6]) {
      expect(altitude(0, hops)).toBeCloseTo(0);
      expect(altitude(1, hops)).toBeCloseTo(0);
      expect(altitude(0.5 / hops, hops)).toBeCloseTo(1);
    }
  });
  it('needs more of them to go further', () => {
    const santiago = { lat: -33, lon: -71 };
    const near = degreesBetween(santiago, { lat: -34.6, lon: -58.4 });
    const far = degreesBetween(santiago, { lat: 35.7, lon: 139.7 });
    expect(hopsFor(near)).toBe(1);
    expect(hopsFor(far)).toBeGreaterThan(4);
  });
});
