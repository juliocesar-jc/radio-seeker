import type { Station } from '@/catalog/format';

export const PRESETS = 9;

/** Frees the buttons of removed favorites and gives empty ones to those without a number. */
export function assignPresets(
  current: readonly unknown[],
  favorites: Pick<Station, 'id'>[],
): (string | null)[] {
  const ids = new Set(favorites.map((s) => s.id));
  const seen = new Set<string>();
  const slots = Array.from({ length: PRESETS }, (_, i) => {
    const id = current[i];
    if (typeof id !== 'string' || !ids.has(id) || seen.has(id)) return null;
    seen.add(id);
    return id;
  });
  // The oldest favorites are at the end of the list: they get the first numbers.
  for (const { id } of favorites.toReversed()) {
    const free = slots.indexOf(null);
    if (free < 0) break;
    if (!seen.has(id)) {
      slots[free] = id;
      seen.add(id);
    }
  }
  return slots;
}

/** What previous and next go through when a memory is playing, whichever way it was started. */
export const presetStations = (presets: readonly (string | null)[], favorites: Station[]) =>
  presets.flatMap((id) => favorites.find((s) => s.id === id) ?? []);
