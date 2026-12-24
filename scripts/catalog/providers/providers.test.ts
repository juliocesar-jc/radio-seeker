import { beforeEach, describe, expect, it, vi } from 'vitest';

const pages: [match: RegExp, body: unknown][] = [];
const getJson = vi.fn(async (url: string) => {
  const page = pages.find(([match]) => match.test(url));
  if (!page) throw new Error(`Unexpected ${url}`);
  return page[1];
});
vi.mock('../http.ts', () => ({
  getJson,
  getJsonFromAny: (urls: string[]) => getJson(urls[0] ?? ''),
}));

const { lautfm } = await import('./lautfm.ts');
const { radioBrowser } = await import('./radio-browser.ts');
const { radioking } = await import('./radioking.ts');
const { somafm } = await import('./somafm.ts');

const serve = (...given: typeof pages) => pages.splice(0, pages.length, ...given);
beforeEach(() => {
  getJson.mockClear();
});

describe('radio browser', () => {
  const row = (changes: object) => ({
    stationuuid: 'a',
    name: 'A',
    url: 'https://a.example/old',
    url_resolved: 'https://a.example/new',
    homepage: '',
    favicon: '',
    tags: 'jazz,blues',
    countrycode: 'br',
    state: '',
    language: 'portuguese',
    languagecodes: 'pt',
    votes: -3,
    codec: 'AAC+',
    bitrate: 64,
    hls: 0,
    clickcount: 10,
    clicktrend: 1,
    geo_lat: 0,
    geo_long: 0,
    ...changes,
  });
  const load = (...rows: object[]) => {
    serve(
      [/json\/servers/, [{ name: 'x1.example' }]],
      [/json\/stats/, { stations: rows.length }],
      [/json\/stations/, rows],
    );
    return radioBrowser.load();
  };

  it('normalises a station', async () => {
    const [station] = await load(row({}));
    expect(station).toMatchObject({
      id: 'a',
      stream: 'https://a.example/new',
      country: 'BR',
      codec: 'AAC',
      languages: ['pt'],
      votes: 0,
      popularity: 1,
      // Zero, zero is how the directory says "unknown", not a place in the ocean.
      coords: null,
    });
  });

  it('drops video, and stations repeated between pages', async () => {
    const stations = await load(row({}), row({}), row({ stationuuid: 'v', codec: 'AAC,H.264' }));
    expect(stations.map((s) => s.id)).toEqual(['a']);
  });

  it('keeps going when the list of mirrors is down', async () => {
    serve([/json\/stats/, { stations: 1 }], [/json\/stations/, [row({ geo_lat: 1, geo_long: 2 })]]);
    const [station] = await radioBrowser.load();
    expect(station?.coords).toEqual([1, 2]);
  });
});

it('laut.fm: reads both shapes of page and ranks by position', async () => {
  const item = (name: string, position: number, active = true) => ({
    name,
    display_name: '',
    page_url: '',
    stream_url: `https://s.example/${name}`,
    lat: null,
    lng: null,
    genres: null,
    active,
    position,
    images: null,
  });
  serve(
    [/limit=1&/, { total: 5002, items: [] }],
    [/offset=0/, [item('first', 1), item('gone', 2, false)]],
    [/offset=5000/, { total: 5002, items: [item('last', 5002)] }],
  );
  const stations = await lautfm.load();
  expect(stations.map((s) => s.id)).toEqual(['laut-first', 'laut-last']);
  expect(stations[0]?.popularity).toBeGreaterThan(stations[1]?.popularity ?? 1);
  expect(stations[0]).toMatchObject({ name: 'first', tags: [], logo: '' });
});

it('RadioKing: picks the best active stream of who is broadcasting', async () => {
  const stream = (idstream: number, bitrate: number, status = 'active') => ({
    idstream,
    bitrate,
    status,
    format: 'MP3',
  });
  const radio = (idradio: number, changes: object) => ({
    idradio,
    slug: 'r',
    name: 'R',
    lang: 'fr',
    website: null,
    idfile_logo: null,
    rang: 1,
    is_broadcasting: true,
    streams: [stream(1, 64), stream(2, 128), stream(3, 320, 'off')],
    ...changes,
  });
  serve([
    /api\/radio/,
    {
      data: [radio(1, {}), radio(2, { is_broadcasting: false }), radio(3, { streams: undefined })],
    },
  ]);
  const stations = await radioking.load();
  expect(stations).toHaveLength(1);
  expect(stations[0]?.stream).toBe('https://listen.radioking.com/radio/1/stream/2');
});

it('SomaFM: splits genres and survives a strange count of listeners', async () => {
  serve([
    /channels/,
    {
      channels: [
        { id: 'g', title: 'Groove', genre: 'ambient|chill', largeimage: 'l', listeners: 'n/a' },
      ],
    },
  ]);
  expect(await somafm.load()).toMatchObject([
    { id: 'soma-g', name: 'SomaFM Groove', tags: ['ambient', 'chill'], logo: 'l', popularity: 0 },
  ]);
});
