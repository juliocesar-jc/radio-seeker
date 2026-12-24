import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Station } from '@/catalog/format';
import { safeStorage } from '@/lib/storage';
import type { Track } from '@/player/now-playing';

export interface Song {
  title: string;
  artist: string;
  stationId: string;
  station: string;
  /** When it was heard, epoch in ms. */
  at: number;
  kept: boolean;
}

const MAX_HEARD = 200;
const MAX_KEPT = 1000;

const same = (a: Pick<Song, 'title' | 'artist'>, b: Pick<Song, 'title' | 'artist'>) =>
  a.title.toLowerCase() === b.title.toLowerCase() &&
  a.artist.toLowerCase() === b.artist.toLowerCase();

/** Kept songs stay; the others make room for new ones. */
export function trimmed(songs: Song[]): Song[] {
  let heard = 0;
  let kept = 0;
  return songs.filter((s) => (s.kept ? ++kept <= MAX_KEPT : ++heard <= MAX_HEARD));
}

export function withSong(
  songs: Song[],
  track: Track,
  station: Pick<Station, 'id' | 'name'>,
  at: number,
): Song[] {
  const [last] = songs;
  // The same answer keeps coming every few seconds, and also after a pause.
  if (!track.title || (last && last.stationId === station.id && same(last, track))) return songs;
  const { title, artist } = track;
  return trimmed([
    { title, artist, stationId: station.id, station: station.name, at, kept: false },
    ...songs,
  ]);
}

export function savedSongs(value: unknown): Song[] {
  if (!Array.isArray(value)) return [];
  return trimmed(
    value.flatMap((v): Song[] => {
      const s = v as Partial<Song> | null;
      const texts = [s?.title, s?.artist, s?.stationId, s?.station];
      if (!s?.title || texts.some((text) => typeof text !== 'string')) return [];
      if (typeof s.at !== 'number' || !Number.isFinite(s.at)) return [];
      const { title, artist, stationId, station, at } = s as Song;
      return [{ title, artist, stationId, station, at, kept: s.kept === true }];
    }),
  );
}

interface Diary {
  songs: Song[];
  hear: (track: Track, station: Station) => void;
  keep: (song: Song) => void;
  clear: () => void;
}

/** What was on air while listening. It never leaves this device. */
export const useDiary = create<Diary>()(
  persist(
    (set) => ({
      songs: [],
      hear: (track, station) =>
        set(({ songs }) => ({ songs: withSong(songs, track, station, Date.now()) })),
      keep: (song) =>
        set(({ songs }) => ({
          songs: songs.map((s) => (s === song ? { ...s, kept: !s.kept } : s)),
        })),
      clear: () => set(({ songs }) => ({ songs: songs.filter((s) => s.kept) })),
    }),
    {
      name: 'seeker:diary',
      version: 1,
      storage: safeStorage(),
      merge: (saved, initial) => ({
        ...initial,
        songs: savedSongs((saved as Partial<Diary> | undefined)?.songs),
      }),
    },
  ),
);
