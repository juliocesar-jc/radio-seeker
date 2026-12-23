import { expect, it } from 'vitest';
import { parseFilters } from '@/catalog/filters';
import { parseSearch, stringifySearch } from './search-params';

it('round-trips every filter through a readable URL', () => {
  const filters = {
    q: 'são paulo & rio',
    genre: ['jazz', 'blues'],
    country: ['BR'],
    hour: 0,
    near: 150,
    insecure: true,
    sort: 'votes',
  };
  const url = stringifySearch(filters);
  expect(url).toContain('genre=jazz,blues&country=BR&hour=0');
  expect(parseFilters(parseSearch(url))).toEqual(filters);
});

it('keeps the URL clean without filters', () =>
  expect(stringifySearch({ q: '', genre: undefined })).toBe(''));
