import type { Place } from '@/catalog/format';

const RAD = Math.PI / 180;

export function kilometres(a: Pick<Place, 'lat' | 'lon'>, b: Pick<Place, 'lat' | 'lon'>): number {
  const h =
    Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const FAR = 600;

/** Other cities worth the trip: close, but not at the price of finding two radios there. */
export function neighbours(place: Place, places: Place[], totals: Int32Array, limit = 8): Place[] {
  return places
    .filter((p) => p.index !== place.index && !p.isCountryHub && (totals[p.index] ?? 0) > 0)
    .map((p) => ({ p, km: kilometres(place, p) }))
    .filter(({ km }) => km < FAR)
    .sort(
      (a, b) => a.km / Math.sqrt(totals[a.p.index] ?? 1) - b.km / Math.sqrt(totals[b.p.index] ?? 1),
    )
    .slice(0, limit)
    .map(({ p }) => p);
}

/** The cities of a country, the ones with more radios first. */
export const citiesOf = (country: string, places: Place[], totals: Int32Array): Place[] =>
  places
    .filter((p) => p.country === country && !p.isCountryHub && (totals[p.index] ?? 0) > 0)
    .sort((a, b) => (totals[b.index] ?? 0) - (totals[a.index] ?? 0));
