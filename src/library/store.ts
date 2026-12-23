import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Station } from '@/catalog/format';
import { readLegacyFavorites } from './legacy';

const MAX_RECENTS = 40;

interface Library {
  favorites: Station[];
  recents: Station[];
  toggleFavorite: (station: Station) => void;
  remember: (station: Station) => void;
  clearRecents: () => void;
}

export const useLibrary = create<Library>()(
  persist(
    (set) => ({
      favorites: readLegacyFavorites(),
      recents: [],
      toggleFavorite: (station) =>
        set(({ favorites }) => ({
          favorites: favorites.some((s) => s.id === station.id)
            ? favorites.filter((s) => s.id !== station.id)
            : [station, ...favorites],
        })),
      remember: (station) =>
        set(({ recents }) => ({
          recents: [station, ...recents.filter((s) => s.id !== station.id)].slice(0, MAX_RECENTS),
        })),
      clearRecents: () => set({ recents: [] }),
    }),
    { name: 'seeker:library', version: 1 },
  ),
);

export const useIsFavorite = (id: string | undefined) =>
  useLibrary((s) => id !== undefined && s.favorites.some((f) => f.id === id));
