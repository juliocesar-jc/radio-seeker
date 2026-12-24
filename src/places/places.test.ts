import { expect, it } from 'vitest';
import type { Place } from '@/catalog/format';
import { citiesOf, kilometres, neighbours } from './places';

const place = (index: number, name: string, country: string, lat: number, lon: number): Place => ({
  index,
  name,
  region: '',
  country,
  lat,
  lon,
  tz: 'UTC',
  isCountryHub: name === '',
});
const places = [
  place(0, 'Curitiba', 'BR', -25.43, -49.27),
  place(1, 'São José dos Pinhais', 'BR', -25.53, -49.2),
  place(2, 'São Paulo', 'BR', -23.55, -46.63),
  place(3, '', 'BR', -14, -52),
  place(4, 'Lisboa', 'PT', 38.72, -9.14),
  place(5, 'Joinville', 'BR', -26.3, -48.85),
];
const totals = Int32Array.from([50, 1, 400, 90, 70, 0]);

it('measures the way between two cities', () =>
  expect(Math.round(kilometres(places[0] as Place, places[2] as Place))).toBeCloseTo(339, -1));

it('suggests close cities with radios, and never a whole country', () => {
  const found = neighbours(places[0] as Place, places, totals).map((p) => p.name);
  expect(new Set(found)).toEqual(new Set(['São José dos Pinhais', 'São Paulo']));
});

it('lists the cities of a country by radios', () =>
  expect(citiesOf('BR', places, totals).map((p) => p.name)).toEqual([
    'São Paulo',
    'Curitiba',
    'São José dos Pinhais',
  ]));
