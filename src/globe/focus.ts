import { create } from 'zustand';
import type { Station } from '@/catalog/format';

interface Focus {
  /** Station the globe should travel to. A new object each time, so repeats still move it. */
  target: { station: Station } | null;
}

export const useFocus = create<Focus>(() => ({ target: null }));

export const flyTo = (station: Station) => useFocus.setState({ target: { station } });
