import { beforeEach, expect, it } from 'vitest';
import type { Station } from '@/catalog/format';
import {
  emptyYear,
  listened,
  savedStamps,
  savedYears,
  usePassport,
  withListening,
} from './passport';

const station = (id: string, country = 'BR') =>
  ({ id, name: id.toUpperCase(), country, genres: 1, place: { name: 'Santos' } }) as Station;
const now = new Date(2026, 5, 10, 21, 30);

beforeEach(() => usePassport.setState({ stamps: [], years: {} }));

it('stamps each country once, with the city it was heard from', () => {
  expect(listened(station('a'), 30, now)).toMatchObject({ country: 'BR', city: 'Santos' });
  expect(listened(station('b'), 30, now)).toBeNull();
  expect(listened(station('c', 'JP'), 30, now)?.country).toBe('JP');
  // A station of nowhere in particular counts for the hours only.
  expect(listened(station('d', ''), 30, now)).toBeNull();
  const { stamps, years } = usePassport.getState();
  expect(stamps.map((s) => s.country)).toEqual(['BR', 'JP']);
  expect(years['2026']?.total).toBe(120);
  expect(years['2026']?.countries).toEqual({ BR: 60, JP: 30 });
  expect(years['2026']?.hours[21]).toBe(120);
});

it('forgets the least heard stations, not the favourites', () => {
  let year = withListening(emptyYear(), station('loved'), 9000, 8);
  for (let i = 0; i < 400; i++) year = withListening(year, station(`s${i}`), 30, 8);
  expect(Object.keys(year.stations)).toHaveLength(300);
  expect(year.stations.loved?.seconds).toBe(9000);
  expect(year.total).toBe(9000 + 400 * 30);
});

it('reads back only what makes sense', () => {
  expect(savedStamps([null, { country: 'xx', at: 1 }, { country: 'BR', at: 'x' }, 7])).toEqual([]);
  expect(
    savedStamps([
      { country: 'BR', at: 5 },
      { country: 'BR', at: 9 },
    ]),
  ).toHaveLength(1);
  const years = savedYears({
    2026: { total: -4, hours: [1, 'x'], genres: { jazz: 3, hack: 9 }, countries: { BR: 2, b: 1 } },
    constructor: {},
    bad: 1,
  });
  expect(Object.keys(years)).toEqual(['2026']);
  expect(years['2026']).toMatchObject({ total: 0, genres: { jazz: 3 }, countries: { BR: 2 } });
  expect(years['2026']?.hours).toHaveLength(24);
});
