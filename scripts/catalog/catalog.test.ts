import { describe, expect, it } from 'vitest';
import { genresOf } from '../../src/catalog/genres.ts';
import { httpUrl } from '../../src/catalog/urls.ts';
import {
  classify,
  cleanName,
  cleanTags,
  dedupe,
  dropSharedLogos,
  identityName,
  logoUrl,
  preferNative,
} from './clean.ts';
import { languageCodes, likelyLanguage } from './languages.ts';
import { locate, placeholderCoords } from './places.ts';
import type { RawStation } from './types.ts';

const station = (overrides: Partial<RawStation> = {}): RawStation => ({
  id: 'x',
  source: 'radio-browser',
  name: 'Test FM',
  stream: 'https://stream.example/test',
  homepage: '',
  logo: '',
  tags: [],
  country: 'BR',
  region: '',
  coords: null,
  languages: [],
  codec: 'MP3',
  bitrate: 128,
  hls: false,
  popularity: 0.1,
  votes: 0,
  trend: 0,
  ...overrides,
});

describe('cleanName', () => {
  it.each([
    ['  ___ Rádio   Um ', 'Rádio Um'],
    ['Deutschlandfunk | DLF | MP3 128k', 'Deutschlandfunk | DLF'],
    ['Radio Paradise (320k)', 'Radio Paradise'],
    ['Rock &amp; Roll', 'Rock & Roll'],
    ['.977 Hits', '977 Hits'],
    ['Radio 105', 'Radio 105'],
    ['4U Radio', '4U Radio'],
    ['????? ????? (???????)', ''],
    ['Quem é? Rádio?', 'Quem é? Rádio?'],
  ])('%j → %j', (input, expected) => expect(cleanName(input)).toBe(expected));
});

describe('dedupe', () => {
  it('keeps the playable copy and merges what the other one knew', () => {
    const [merged, ...rest] = dedupe([
      station({
        id: 'a',
        stream: 'http://s.example/a',
        homepage: 'https://um.fm',
        popularity: 0.9,
        votes: 7,
      }),
      station({
        id: 'b',
        stream: 'https://s.example/b',
        homepage: 'https://www.um.fm/',
        logo: 'l.png',
      }),
    ]);
    expect(rest).toEqual([]);
    expect(merged).toMatchObject({ id: 'b', popularity: 0.9, votes: 7, logo: 'l.png' });
  });

  it('keeps different stations of the same network apart', () => {
    const list = [
      station({ stream: 'https://s/1', name: 'Mix Rio', homepage: 'https://mix.fm' }),
      station({ stream: 'https://s/2', name: 'Mix Recife', homepage: 'https://mix.fm' }),
    ];
    expect(dedupe(list)).toHaveLength(2);
  });

  it('ignores quality markers when comparing names', () => {
    expect(identityName('BBC Radio 1 (320k AAC)')).toBe(identityName('BBC Radio 1'));
  });

  it('prefers the network entry over the community copy', () => {
    const result = preferNative(
      [station({ stream: 'http://stream.laut.fm/80s', popularity: 0.8, languages: ['de'] })],
      [station({ id: 'laut-80s', source: 'lautfm', popularity: 0.2 })],
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 'laut-80s', popularity: 0.8, languages: ['de'] });
  });
});

describe('classification', () => {
  it('understands tags in several languages', () => {
    expect(genresOf(classify('X', ['Notícias']))).toEqual(['news']);
    expect(genresOf(classify('X', ['música clásica']))).toContain('classical');
    expect(genresOf(classify('X', ['sertanejo raiz']))).toContain('brazilian');
  });

  it('falls back to the name only without useful tags', () => {
    expect(genresOf(classify('Smooth Jazz 24', []))).toEqual(['jazz']);
    expect(genresOf(classify('Rock News', ['news']))).toEqual(['news']);
  });

  it('drops tags that are places or filler', () => {
    expect(cleanTags(['fm', 'Brazil', 'MPB', ' mpb '], (t) => t === 'brazil')).toEqual(['mpb']);
  });
});

describe('addresses', () => {
  it('rejects anything inside the listener network and keeps lookalikes', () => {
    for (const host of [
      'localhost',
      '127.0.0.1:18080',
      '10.0.0.4',
      '192.168.1.1',
      '172.20.0.1',
      '[::1]',
      'nas.local',
      'router',
      'printer.home.arpa',
      'app.localhost',
      '100.64.0.1',
      '2130706433',
      '10.0.0.1.nip.io',
      'radio.192-168-1-1.sslip.io',
    ])
      expect(httpUrl(`http://${host}/live`)).toBe('');
    expect(httpUrl('https://10.stmip.net:8794/')).toBe('https://10.stmip.net:8794/');
    expect(httpUrl('https://localhost.stream.laut.fm/localhost')).not.toBe('');
    expect(httpUrl('javascript:alert(1)')).toBe('');
  });
});

describe('logos', () => {
  it('drops site-builder defaults and pictures shared by dozens of stations', () => {
    expect(logoUrl('https://x.fm/wp-includes/images/w-logo-blue.png')).toBe('');
    expect(logoUrl('http://x.fm/logo.png')).toBe('https://x.fm/logo.png');
    const many = Array.from({ length: 41 }, () => station({ logo: 'https://net/default.png' }));
    const result = dropSharedLogos([...many, station({ logo: 'https://own.fm/a.png' })]);
    expect(result.map((s) => s.logo).filter(Boolean)).toEqual(['https://own.fm/a.png']);
  });
});

describe('languages', () => {
  it('normalises codes and names', () => {
    expect(languageCodes(['spa'], [])).toEqual(['es']);
    expect(languageCodes([''], ['brazilian portuguese'])).toEqual(['pt']);
    expect(languageCodes([''], ['klingonish'])).toEqual([]);
  });

  it('only guesses when a country has one obvious language', () => {
    expect(likelyLanguage('BR')).toBe('pt');
    expect(likelyLanguage('CH')).toBeNull();
  });
});

describe('places', () => {
  const brazilCentroid = Array.from({ length: 9 }, (_, i) =>
    station({ id: `p${i}`, coords: [-14.235, -51.925], homepage: `https://s${i}.br` }),
  );

  it('rejects the default coordinates of a country', () => {
    expect(placeholderCoords(brazilCentroid).size).toBe(1);
    expect(locate(brazilCentroid).located[0]?.place?.name).toBe('');
  });

  it('trusts a crowded point when it is a city centre', () => {
    const saoPaulo = brazilCentroid.map((s) => station({ ...s, coords: [-23.5475, -46.6361] }));
    expect(placeholderCoords(saoPaulo).size).toBe(0);
    expect(locate(saoPaulo).located[0]).toMatchObject({
      approx: false,
      place: { name: 'São Paulo', tz: 'America/Sao_Paulo' },
    });
  });

  it('finds the city in the name and flags it as approximate', () => {
    const [row] = locate([station({ name: 'Rádio Curitiba 97 FM', region: 'Paraná' })]).located;
    expect(row).toMatchObject({ approx: true, place: { name: 'Curitiba' } });
  });
});
describe('brackets about the signal', () => {
  it.each([
    ['Radio Swiss Jazz (AAC 192)', 'Radio Swiss Jazz'],
    ['Radio Campus BXL 92.1 [Ogg HQ]', 'Radio Campus BXL 92.1'],
    ['CBC Radio One - Halifax, NS (MP3 stream)', 'CBC Radio One - Halifax, NS'],
    ['PBS FM (48kHz, 192kbps AAC-LC)', 'PBS FM'],
    ['CRnet Hard Rock (128)', 'CRnet Hard Rock'],
    ['Kiss FM (Berlin)', 'Kiss FM (Berlin)'],
    ['Oldies (1960)', 'Oldies (1960)'],
    ['Radio X (HD2)', 'Radio X (HD2)'],
  ])('%s', (name, clean) => expect(cleanName(name)).toBe(clean));
});
