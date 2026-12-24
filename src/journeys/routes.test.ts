import { expect, it } from 'vitest';
import type { Place } from '@/catalog/format';
import { nextPlaces, onRoute } from './routes';

const place = (index: number, country: string, lat: number, lon: number, tz = 'UTC') =>
  ({ index, country, lat, lon, tz, name: country, isCountryHub: false }) as Place;
const now = new Date('2026-06-10T03:30:00Z');

it('knows which cities belong to a route', () => {
  expect(onRoute('coast', place(0, 'BR', -22.9, -43.2), now)).toBe(true);
  expect(onRoute('coast', place(0, 'BR', -19.9, -43.9), now)).toBe(false);
  expect(onRoute('north', place(0, 'IS', 64.1, -21.9), now)).toBe(true);
  expect(onRoute('midnight', place(0, 'BR', -22.9, -43.2, 'America/Sao_Paulo'), now)).toBe(true);
  expect(onRoute('midnight', place(0, 'JP', 35, 139, 'Asia/Tokyo'), now)).toBe(false);
});

it('goes east around the world, and never stays in a country', () => {
  const places = [
    place(0, 'BR', -23, -46),
    place(1, 'BR', -8, -35),
    place(2, 'PT', 38, -9),
    place(3, 'US', 40, -74),
    place(4, 'JP', 35, 139),
    place(5, 'FR', 48, 2),
  ];
  const counts = Int32Array.of(50, 9, 10, 90, 20, 30);
  const next = (from: number, ...visited: number[]) =>
    nextPlaces(places, counts, 'jazz', now, new Set([from, ...visited]), places[from] ?? null)[0]
      ?.country;
  expect(next(0)).toBe('FR');
  // Over the date line.
  expect(next(4)).toBe('US');
  // Nothing to the east within reach: anywhere is better than stopping.
  expect(next(5, 2)).toBe('US');
  expect(nextPlaces(places, new Int32Array(6), 'jazz', now, new Set(), null)).toEqual([]);
});
