import { create } from 'zustand';
import type { Place, Station } from '@/catalog/format';

interface Focus {
  /** Where the globe should travel to. A new object each time, so repeats still move it. */
  target: { place: Place; whirl: boolean; zoom: number } | null;
}

export const useFocus = create<Focus>(() => ({ target: null }));

/** Close enough to read the names of the cities around. */
const CITY = 5;

/** With `whirl`, the planet is spun first and stops at the station, like a roulette. */
export const flyTo = (station: Station, options?: { whirl?: boolean; zoom?: number }) =>
  station.place && flyToPlace(station.place, options);

export const flyToPlace = (place: Place, { whirl = false, zoom = CITY } = {}) =>
  useFocus.setState({ target: { place, whirl, zoom } });
