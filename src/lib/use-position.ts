import { create } from 'zustand';
import type { Position } from '@/catalog/filters';

interface PositionState {
  /** Kept in memory only: never stored, never sent, never in the URL. */
  position: Position | null;
  request: () => Promise<Position | null>;
}

export const usePosition = create<PositionState>((set) => ({
  position: null,
  request: () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const position = { lat: coords.latitude, lon: coords.longitude };
          set({ position });
          resolve(position);
        },
        () => resolve(null),
        { maximumAge: 600_000, timeout: 10_000 },
      );
    }),
}));
