import type { Station } from '@/catalog/format';
import { mergedPassports, type Passport, savedPassport } from '@/passport/passport';
import { type Song, savedSongs, trimmed } from './diary';
import { assignPresets } from './presets';
import { savedStations } from './saved';
import { savedTapes, type Tape } from './tapes';

export interface Backup {
  favorites: Station[];
  presets: (string | null)[];
  songs: Song[];
  tapes: Tape[];
  passport: Passport;
}

const KIND = 'radio-seeker-backup';
export const MAX_BACKUP_BYTES = 5_000_000;

export const toBackup = (
  { favorites, presets, songs, tapes, passport }: Backup,
  now: Date,
): string =>
  JSON.stringify({
    kind: KIND,
    version: 1,
    savedAt: now.toISOString(),
    favorites,
    presets,
    songs: songs.filter((s) => s.kept),
    tapes,
    passport,
  });

/** null when the file is not one of ours. What is inside is checked entry by entry. */
export function readBackup(text: string): Backup | null {
  try {
    const data = JSON.parse(text) as Record<string, unknown> | null;
    if (data?.kind !== KIND) return null;
    const favorites = savedStations(data.favorites);
    return {
      favorites,
      presets: assignPresets(Array.isArray(data.presets) ? data.presets : [], favorites),
      songs: savedSongs(data.songs),
      tapes: savedTapes(data.tapes),
      passport: savedPassport(data.passport),
    };
  } catch {
    return null;
  }
}

/** Restoring adds to what is here and never removes anything. */
export function merged(current: Backup, backup: Backup): Backup {
  const known = new Set(current.favorites.map((s) => s.id));
  const favorites = [...current.favorites];
  for (const station of backup.favorites) {
    if (known.has(station.id)) continue;
    known.add(station.id);
    favorites.push(station);
  }
  const tapes = savedTapes([...current.tapes, ...backup.tapes]);
  const written = new Set(current.songs.map((s) => `${s.at}${s.title}`));
  return {
    favorites,
    tapes,
    passport: mergedPassports(current.passport, backup.passport),
    presets: assignPresets(
      current.presets.map((id, i) => id ?? backup.presets[i] ?? null),
      favorites,
    ),
    songs: trimmed(
      [...current.songs, ...backup.songs.filter((s) => !written.has(`${s.at}${s.title}`))].sort(
        (a, b) => b.at - a.at,
      ),
    ),
  };
}
