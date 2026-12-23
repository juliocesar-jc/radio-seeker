import { describe, expect, it } from 'vitest';
import { sunAltitude, sunPosition } from './sun';

describe('sun', () => {
  it('stands over the tropics on solstices and the equator on equinoxes', () => {
    expect(sunPosition(new Date('2026-06-21T12:00Z')).declination).toBeCloseTo(23.4, 0);
    expect(sunPosition(new Date('2026-12-21T12:00Z')).declination).toBeCloseTo(-23.4, 0);
    expect(Math.abs(sunPosition(new Date('2026-03-20T15:00Z')).declination)).toBeLessThan(0.5);
  });
  it('is over Greenwich at noon UTC and across the globe at midnight', () => {
    expect(Math.abs(sunPosition(new Date('2026-04-15T12:00Z')).longitude)).toBeLessThan(1);
    expect(Math.abs(sunPosition(new Date('2026-04-15T00:00Z')).longitude)).toBeGreaterThan(179);
  });
  it('separates day from night', () => {
    const sun = sunPosition(new Date('2026-12-23T15:00Z'));
    expect(sunAltitude(sun, -23.5, -46.6)).toBeGreaterThan(0.9);
    expect(sunAltitude(sun, 35.7, 139.7)).toBeLessThan(0);
  });
});
