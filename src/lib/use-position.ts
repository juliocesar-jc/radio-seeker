import { create } from 'zustand';
import type { Position } from '@/catalog/filters';

/** `denied`: the listener or the browser said no. `unknown`: allowed, but the device cannot tell. */
export type PositionProblem = 'denied' | 'unknown';

interface PositionState {
  /** Kept in memory only: never stored, never sent, never in the URL. */
  position: Position | null;
  request: () => Promise<Position | PositionProblem>;
}

const DENIED = 1;

const ask = (options: PositionOptions) =>
  new Promise<Position | PositionProblem>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude }),
      ({ code }) => resolve(code === DENIED ? 'denied' : 'unknown'),
      options,
    );
  });

export const usePosition = create<PositionState>((set) => ({
  position: null,
  request: async () => {
    if (!navigator.geolocation) return 'unknown';
    let found = await ask({ maximumAge: 600_000, timeout: 8000 });
    // The network could not place it. The other way is slower, and an old answer is still an answer.
    if (found === 'unknown') {
      found = await ask({
        enableHighAccuracy: true,
        maximumAge: Number.POSITIVE_INFINITY,
        timeout: 12_000,
      });
    }
    if (typeof found === 'object') set({ position: found });
    return found;
  },
}));
