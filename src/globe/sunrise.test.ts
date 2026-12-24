import { describe, expect, it } from 'vitest';
import type { Place } from '@/catalog/format';
import { sunrisePlaces } from './sunrise';

const place = (index: number, name: string, country: string, lat: number, lon: number): Place =>
  ({ index, name, country, lat, lon, tz: 'UTC', region: '', isCountryHub: false }) as Place;

const places = [
  place(0, 'Nairobi', 'KE', -1.3, 36.8),
  place(1, 'Quito', 'EC', -0.2, -78.5),
  place(2, 'Singapore', 'SG', 1.3, 103.8),
  place(3, 'Mombasa', 'KE', -4, 39.7),
  place(4, 'Guayaquil', 'EC', -2.2, -79.9),
];
const totals = Int32Array.from([5, 9, 7, 3, 20]);

describe('places at sunrise', () => {
  // At an equinox the sun rises at six by the sun's own clock everywhere.
  it('finds dawn and not dusk, one city per country, busiest first', () => {
    const dawnInKenya = new Date('2026-03-20T03:55:00Z');
    expect(sunrisePlaces(places, totals, dawnInKenya).map((p) => p.name)).toEqual(['Nairobi']);
    const dawnInEcuador = new Date('2026-03-20T11:40:00Z');
    expect(sunrisePlaces(places, totals, dawnInEcuador).map((p) => p.name)).toEqual(['Guayaquil']);
  });

  it('goes somewhere else after a visit', () => {
    const now = new Date('2026-03-20T11:40:00Z');
    expect(sunrisePlaces(places, totals, now, new Set([4])).map((p) => p.name)).toEqual(['Quito']);
  });

  it('skips places without stations', () => {
    expect(sunrisePlaces(places, new Int32Array(5), new Date('2026-03-20T11:40:00Z'))).toEqual([]);
  });
});
