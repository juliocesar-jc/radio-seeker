import type { Place } from '@/catalog/format';
import { sunAltitude, sunPosition } from '@/lib/sun';

/** From just before the sun shows to half an hour or so later, as the sine of its altitude. */
const DAWN = [-0.03, 0.12] as const;

/** Places where the sun is coming up at this moment, the ones with most stations first. */
export function sunrisePlaces(
  places: readonly Place[],
  totals: Int32Array,
  now: Date,
  visited: ReadonlySet<number> = new Set(),
): Place[] {
  const sun = sunPosition(now);
  const countries = new Set<string>();
  return places
    .filter((place) => {
      if (place.isCountryHub || visited.has(place.index)) return false;
      if ((totals[place.index] ?? 0) < 1) return false;
      const altitude = sunAltitude(sun, place.lat, place.lon);
      if (altitude < DAWN[0] || altitude > DAWN[1]) return false;
      // Morning is on the west of noon; the same height on the east is a sunset.
      return ((place.lon - sun.longitude + 540) % 360) - 180 < 0;
    })
    .sort((a, b) => (totals[b.index] ?? 0) - (totals[a.index] ?? 0))
    .filter(({ country }) => !countries.has(country) && countries.add(country));
}
