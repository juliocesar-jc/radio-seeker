import { describe, expect, it } from 'vitest';
import type { Station } from '@/catalog/format';
import { merged, readBackup, toBackup } from './backup';

const station = (id: string, stream = 'https://a.example/live') =>
  ({
    id,
    name: id,
    stream,
    homepage: '',
    logo: '',
    country: 'BR',
    place: null,
    tags: [],
    languages: [],
  }) as unknown as Station;
const song = { title: 't', artist: 'a', stationId: 'x', station: 'X', at: 5, kept: true };
const empty = {
  favorites: [],
  presets: Array(9).fill(null),
  songs: [],
  tapes: [],
  passport: { stamps: [], years: {} },
};

const stamp = { country: 'BR', city: 'Santos', station: 'X', at: 9 };

describe('backup', () => {
  const tapes = [{ id: 't', name: 'Jazz', stations: ['a'] }];
  const full = {
    favorites: [station('a'), station('b')],
    presets: ['b', 'a'],
    songs: [song],
    tapes,
    passport: { stamps: [stamp], years: {} },
  };

  it('comes back as it went', () => {
    const back = readBackup(toBackup(full, new Date(0)));
    expect(back?.favorites.map((s) => s.id)).toEqual(['a', 'b']);
    expect(back?.presets.slice(0, 2)).toEqual(['b', 'a']);
    expect(back?.songs).toEqual([song]);
    expect(back?.passport.stamps).toEqual([stamp]);
  });

  it('refuses files that are not a backup', () => {
    for (const text of ['', 'x', '[]', 'null', '{"favorites":[]}'])
      expect(readBackup(text)).toBeNull();
  });

  it('leaves out stations with an unsafe address', () => {
    const hostile = {
      ...full,
      favorites: [
        station('ok'),
        station('js', 'javascript:alert(1)'),
        station('lan', 'http://192.168.0.1/'),
      ],
    };
    expect(readBackup(toBackup(hostile, new Date(0)))?.favorites.map((s) => s.id)).toEqual(['ok']);
  });

  it('adds to what is here without removing or repeating', () => {
    const here = {
      favorites: [station('c'), station('a')],
      presets: ['c', ...Array(8).fill(null)],
      songs: [song],
      tapes: [],
      passport: { stamps: [{ ...stamp, at: 3 }], years: {} },
    };
    const next = merged(here, full);
    expect(next.passport.stamps.map((s) => s.at)).toEqual([3]);
    expect(next.favorites.map((s) => s.id)).toEqual(['c', 'a', 'b']);
    expect(next.presets.slice(0, 3)).toEqual(['c', 'a', 'b']);
    expect(next.songs).toHaveLength(1);
    expect(merged(empty, full).presets.slice(0, 2)).toEqual(['b', 'a']);
  });

  it('adds a station once, however many times the file has it', () => {
    const twice = { ...empty, favorites: [station('a'), station('a')] };
    expect(merged(empty, twice).favorites).toHaveLength(1);
  });
});
