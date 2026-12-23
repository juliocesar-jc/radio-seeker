import { create } from 'zustand';
import type { Station } from '@/catalog/format';

interface Focus {
  /** Station the globe should travel to. A new object each time, so repeats still move it. */
  target: { station: Station; whirl: boolean } | null;
}

export const useFocus = create<Focus>(() => ({ target: null }));

/** With `whirl`, the planet is spun first and stops at the station, like a roulette. */
export const flyTo = (station: Station, whirl = false) =>
  useFocus.setState({ target: { station, whirl } });
