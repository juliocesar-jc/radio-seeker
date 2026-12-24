import { create } from 'zustand';
import type { Station } from '@/catalog/format';

interface Focus {
  /** Station the globe should travel to. A new object each time, so repeats still move it. */
  target: { station: Station; whirl: boolean; zoom: number } | null;
}

export const useFocus = create<Focus>(() => ({ target: null }));

/** Close enough to read the names of the cities around. */
const CITY = 5;

/** With `whirl`, the planet is spun first and stops at the station, like a roulette. */
export const flyTo = (station: Station, { whirl = false, zoom = CITY } = {}) =>
  useFocus.setState({ target: { station, whirl, zoom } });
