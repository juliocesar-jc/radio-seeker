import { beforeAll, describe, expect, it } from 'vitest';
import { createEngine, type Engine } from './engine.ts';
import { countFilters, parseFilters } from './filters.ts';
import { type CatalogCore, Flag } from './format.ts';
import { type GenreId, genreBit } from './genres.ts';
import { localHour } from './local-hour.ts';

type Row = [
  name: string,
  place: number,
  genres: GenreId[],
  languages: number[],
  flags: number,
  bitrate: number,
  votes: number,
];

const rows: Row[] = [
  ['Jazz de Paris', 0, ['jazz'], [0], Flag.Secure, 192, 50],
  ['Rádio São João', 1, ['brazilian'], [1], Flag.Secure, 64, 500],
  ['Curitiba Rock', 1, ['rock'], [1], Flag.Secure, 128, 10],
  ['Rock Antenne', 2, ['rock', 'metal'], [2], Flag.Secure, 320, 90],
  ['Old Rock HTTP', 2, ['rock'], [2], 0, 128, 0],
  ['Lisboa Hub', 3, ['pop'], [1], Flag.Secure | Flag.ApproxPlace, 96, 0],
];

const core: CatalogCore = {
  countries: ['FR', 'BR', 'DE', 'PT'],
  languages: ['fr', 'pt', 'de'],
  tags: ['bebop'],
  timezones: ['Europe/Paris', 'America/Sao_Paulo', 'Europe/Lisbon'],
  places: {
    name: ['Paris', 'Curitiba', 'Munich', ''],
    region: ['Île-de-France', 'Paraná', 'Bayern', ''],
    country: [0, 1, 2, 3],
    lat: [48.85, -25.43, 48.14, 39.5],
    lon: [2.35, -49.27, 11.58, -8],
    tz: [0, 1, 0, 2],
  },
  name: rows.map((r) => r[0]),
  place: rows.map((r) => r[1]),
  country: rows.map((r) => r[1]),
  genres: rows.map((r) => r[2].reduce((m, g) => m | genreBit(g), 0)),
  languagesOf: rows.map((r) => r[3]),
  tagsOf: rows.map((_, i) => (i === 0 ? [0] : [])),
  codec: rows.map(() => 0),
  flags: rows.map((r) => r[4]),
  bitrate: rows.map((r) => r[5]),
  votes: rows.map((r) => r[6]),
  popularity: rows.map((_, i) => 900 - i * 100),
  trend: rows.map((_, i) => i),
  source: rows.map(() => 0),
};

let engine: Engine;
beforeAll(() => {
  engine = createEngine(core);
});
const found = (filters: Parameters<Engine['search']>[0]) =>
  [...engine.search(filters).rows].map((r) => rows[r]?.[0]);

describe('text search', () => {
  it('ignores accents and case', () =>
    expect(found({ q: 'SAO joao' })).toEqual(['Rádio São João']));
  it('mixes name, genre and place words', () => {
    expect(found({ q: 'rock curitiba' })).toEqual(['Curitiba Rock']);
    expect(found({ q: 'jazz frança' })).toEqual(['Jazz de Paris']);
  });
  it('finds a city by its Portuguese name', () =>
    expect(found({ q: 'munique' })).toEqual(['Rock Antenne']));
  it('finds by tag', () => expect(found({ q: 'bebop' })).toEqual(['Jazz de Paris']));
  it('recovers from typos and says so', () => {
    const result = engine.search({ q: 'curitba' });
    expect(result.corrected).toBe('curitiba');
    expect(result.rows).toHaveLength(2);
  });
  it('returns nothing for nonsense', () => expect(found({ q: 'zzqqxx' })).toEqual([]));
});

describe('stations of no genre', () => {
  const plain = createEngine({ ...core, genres: core.genres.map((g, i) => (i === 1 ? 0 : g)) });
  const names = (filters: Parameters<Engine['search']>[0]) =>
    [...plain.search(filters).rows].map((r) => rows[r]?.[0]);

  it('are found on their own, or next to a genre', () => {
    expect(names({ unstyled: true })).toEqual(['Rádio São João']);
    expect(names({ genre: ['jazz'], unstyled: true })).toEqual(['Jazz de Paris', 'Rádio São João']);
    expect(names({ genre: ['jazz'] })).toEqual(['Jazz de Paris']);
  });
  it('are counted even while a genre hides them', () => {
    expect(plain.search({ genre: ['jazz'] }).facets.unstyled).toBe(1);
    expect(plain.search({ genre: ['jazz'], country: ['FR'] }).facets.unstyled).toBe(0);
  });
});

describe('filters', () => {
  it('hides insecure streams by default and reports them', () => {
    const result = engine.search({ genre: ['rock'] });
    expect(result.rows).toHaveLength(2);
    expect(result.hiddenInsecure).toBe(1);
    expect(found({ genre: ['rock'], insecure: true })).toContain('Old Rock HTTP');
  });
  it('combines dimensions with AND and values with OR', () => {
    expect(found({ genre: ['rock', 'jazz'], country: ['FR', 'DE'] })).toEqual([
      'Jazz de Paris',
      'Rock Antenne',
    ]);
  });
  it('filters by place slug, bitrate, exact location and language', () => {
    expect(found({ place: 'br-curitiba' })).toHaveLength(2);
    expect(found({ bitrate: 192 })).toEqual(['Jazz de Paris', 'Rock Antenne']);
    expect(found({ exact: true })).not.toContain('Lisboa Hub');
    expect(found({ lang: ['pt'] })).toHaveLength(3);
  });
  it('filters by distance, never matching country hubs', () => {
    const near = engine.search({ near: 500 }, { lat: 39.4, lon: -8.1 });
    expect(near.rows).toHaveLength(0);
    expect([...engine.search({ near: 150 }, { lat: 48.8, lon: 2.3 }).rows]).toEqual([0]);
  });
  it('filters by local hour', () => {
    const hour = localHour('America/Sao_Paulo', new Date());
    expect(found({ hour })).toEqual(['Rádio São João', 'Curitiba Rock']);
  });
});

describe('facets', () => {
  it('counts what each other option of the same dimension would return', () => {
    const { facets } = engine.search({ country: ['BR'], genre: ['rock'] });
    expect(facets.country).toEqual({ BR: 1, DE: 1 });
    expect(facets.genre).toEqual({ rock: 1, brazilian: 1 });
  });
});

describe('sorting and picks', () => {
  it('sorts', () => {
    expect(found({ sort: 'votes' })[0]).toBe('Rádio São João');
    expect(found({ sort: 'quality' })[0]).toBe('Rock Antenne');
    expect(found({ sort: 'name' })[0]).toBe('Curitiba Rock');
  });
  it('orders the dial from west to east without country hubs', () => {
    expect(engine.around({ lat: 48, lon: 5 }, {})).toEqual([1, 2, 0, 3]);
  });
  it('limits stations per country in mixes', () =>
    expect(engine.mix({}, 10, 1)).toEqual([0, 1, 3, 5]));
  it('suggests entities', () => {
    expect(engine.suggest('bras')[0]).toMatchObject({ type: 'country', code: 'BR' });
    expect(engine.suggest('curi')[0]).toMatchObject({ type: 'place', slug: 'br-curitiba' });
  });
});

describe('URL filters', () => {
  it('drops everything invalid', () => {
    expect(
      parseFilters({
        genre: ['rock', 'nope'],
        country: 'BR',
        hour: '7',
        sort: 'x',
        bitrate: 'a',
        q: ' ',
      }),
    ).toEqual({
      genre: ['rock'],
      country: ['BR'],
      hour: 7,
    });
  });
  it('counts refinements', () =>
    expect(countFilters({ q: 'a', genre: ['rock', 'pop'], hour: 0, sort: 'name' })).toBe(3));
});
