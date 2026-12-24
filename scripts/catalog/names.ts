import { hostOf } from './clean.ts';
import type { RawStation } from './types.ts';

/** "0R - JAZZ", "0 N - Disco": zeros that only exist to come first in alphabetical lists. */
const PADDING = /^0+\s?[A-Z]?\s*[-–:]\s+(?=.{3})/;
/** What comes after these is a description, not a name. */
const CUTS = [/\s*(?:\|\||\/\/\/?|:::?|~~)\s*/, /\s+[|•·]\s+/, /\s+[-–]\s+(?=[^,]+,[^,]+,)/];
/** A frequency is how people know the station. */
const FREQUENCY = /\b\d{2,3}[.,]\d\b|\b(fm|am)\b/i;
const enough = (name: string) => (name.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 3;

export function splitName(full: string): { name: string; note: string } {
  const start = full.replace(PADDING, '');
  for (const cut of CUTS) {
    const at = cut.exec(start);
    if (!at) continue;
    const name = start.slice(0, at.index).trim();
    const note = start.slice(at.index + at[0].length).trim();
    if (enough(name) && note && !(FREQUENCY.test(note) && note.length < 24)) return { name, note };
  }
  return { name: start.trim(), note: '' };
}

/**
 * Shortens crowded names and keeps what was cut as a note. Sister stations that would end up with
 * the same name keep the long one: there, the "description" is what tells them apart.
 */
export function shortenNames(stations: RawStation[]): RawStation[] {
  const split = stations.map((s) => splitName(s.name));
  const keyOf = (s: RawStation, name: string) =>
    `${hostOf(s.homepage) || hostOf(s.stream)}|${name.toLowerCase()}`;
  const uses = new Map<string, number>();
  stations.forEach((s, i) => {
    const key = keyOf(s, split[i]?.name ?? '');
    uses.set(key, (uses.get(key) ?? 0) + 1);
  });
  return stations.map((s, i) => {
    const { name, note } = split[i] ?? { name: s.name, note: '' };
    if (name === s.name) return s;
    if (note && (uses.get(keyOf(s, name)) ?? 0) > 1) {
      return { ...s, name: s.name.replace(PADDING, '') };
    }
    return { ...s, name, note };
  });
}
