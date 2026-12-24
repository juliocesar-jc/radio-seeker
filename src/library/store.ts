import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Station } from '@/catalog/format';
import { safeStorage } from '@/lib/storage';
import { readLegacyFavorites } from './legacy';
import { assignPresets } from './presets';
import { savedStations } from './saved';

const MAX_RECENTS = 40;

interface Library {
  favorites: Station[];
  /** Ids on the nine memory buttons. A station keeps its number until it is removed. */
  presets: (string | null)[];
  recents: Station[];
  toggleFavorite: (station: Station) => void;
  /** Puts a removed station back in its place, on its own memory button. */
  bringBack: (station: Station, at: number, preset: number) => void;
  movePreset: (from: number, to: number) => void;
  remember: (station: Station) => void;
  clearRecents: () => void;
}

export const useLibrary = create<Library>()(
  persist(
    (set) => ({
      favorites: readLegacyFavorites(),
      recents: [],
      presets: assignPresets([], readLegacyFavorites()),
      toggleFavorite: (station) =>
        set(({ favorites, presets }) => {
          const next = favorites.some((s) => s.id === station.id)
            ? favorites.filter((s) => s.id !== station.id)
            : [station, ...favorites];
          return { favorites: next, presets: assignPresets(presets, next) };
        }),
      bringBack: (station, at, preset) =>
        set(({ favorites, presets }) => {
          if (favorites.some((s) => s.id === station.id)) return {};
          const next = favorites.toSpliced(at, 0, station);
          // Someone may have moved in meanwhile: it finds another place by itself.
          const slots = [...presets];
          if (slots[preset] !== undefined) slots[preset] = station.id;
          return { favorites: next, presets: assignPresets(slots, next) };
        }),
      movePreset: (from, to) =>
        set(({ presets }) => {
          const next = [...presets];
          [next[from], next[to]] = [next[to] ?? null, next[from] ?? null];
          return { presets: next };
        }),
      remember: (station) =>
        set(({ recents }) => ({
          recents: [station, ...recents.filter((s) => s.id !== station.id)].slice(0, MAX_RECENTS),
        })),
      clearRecents: () => set({ recents: [] }),
    }),
    {
      name: 'seeker:library',
      version: 1,
      storage: safeStorage(),
      merge: (saved, initial) => {
        const { favorites: stored, recents, presets } = (saved ?? {}) as Partial<Library>;
        const favorites = stored ? savedStations(stored) : initial.favorites;
        return {
          ...initial,
          favorites,
          presets: assignPresets(Array.isArray(presets) ? presets : [], favorites),
          recents: savedStations(recents),
        };
      },
    },
  ),
);

export const useIsFavorite = (id: string | undefined) =>
  useLibrary((s) => id !== undefined && s.favorites.some((f) => f.id === id));
