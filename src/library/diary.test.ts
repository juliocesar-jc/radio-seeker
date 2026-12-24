import { describe, expect, it } from 'vitest';
import { type Song, savedSongs, trimmed, withSong } from './diary';

const station = { id: 'a', name: 'Radio A' };
const track = { title: 'Aquarela', artist: 'Toquinho' };
const song = (n: number, kept = false): Song => ({
  title: `t${n}`,
  artist: '',
  stationId: 'a',
  station: 'Radio A',
  at: n,
  kept,
});

describe('song diary', () => {
  it('writes a song once, however many times the station repeats it', () => {
    const once = withSong([], track, station, 1);
    expect(once).toHaveLength(1);
    expect(withSong(once, { ...track, title: 'AQUARELA' }, station, 2)).toBe(once);
    expect(withSong(once, track, { id: 'b', name: 'B' }, 2)).toHaveLength(2);
  });

  it('ignores a station that only sends the name of the artist', () => {
    expect(withSong([], { title: '', artist: 'x' }, station, 1)).toEqual([]);
  });

  it('makes room by dropping old songs, never the kept ones', () => {
    const many = [...Array.from({ length: 250 }, (_, i) => song(i)), song(999, true)];
    const left = trimmed(many);
    expect(left).toHaveLength(201);
    expect(left.at(-1)?.title).toBe('t999');
  });

  it('survives anything found in storage', () => {
    expect(savedSongs('nope')).toEqual([]);
    expect(savedSongs([null, 3, { title: {} }, { ...song(1), at: 'x' }, song(2)])).toEqual([
      song(2),
    ]);
  });
});
