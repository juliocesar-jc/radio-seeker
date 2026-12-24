import type { Filters } from '@/catalog/filters';
import type { Place } from '@/catalog/format';
import { hourAt } from '@/lib/sky';

export const ROUTES = [
  'dawn',
  'midnight',
  'coast',
  'north',
  'jazz',
  'reggae',
  'latin',
  'classical',
] as const;
export type RouteId = (typeof ROUTES)[number];

/** What to look for in each city of the route. */
export const ROUTE_FILTERS: Record<RouteId, Filters> = {
  dawn: {},
  midnight: {},
  coast: {},
  north: {},
  jazz: { genre: ['jazz'] },
  reggae: { genre: ['reggae'] },
  latin: { genre: ['latin'] },
  classical: { genre: ['classical'] },
};

/** Cities with their feet in the water: latitude, longitude. */
const SEASIDE: readonly (readonly [number, number])[] = [
  [-22.91, -43.18], // Rio de Janeiro
  [-12.97, -38.5], // Salvador
  [-8.05, -34.88], // Recife
  [-3.73, -38.53], // Fortaleza
  [-27.6, -48.55], // Florianópolis
  [-34.9, -56.19], // Montevideo
  [-33.05, -71.62], // Valparaíso
  [-12.05, -77.04], // Lima
  [10.39, -75.51], // Cartagena
  [23.13, -82.38], // Havana
  [18.47, -66.11], // San Juan
  [25.76, -80.19], // Miami
  [32.72, -117.16], // San Diego
  [37.77, -122.42], // San Francisco
  [49.28, -123.12], // Vancouver
  [44.65, -63.58], // Halifax
  [21.31, -157.86], // Honolulu
  [38.72, -9.14], // Lisbon
  [41.15, -8.61], // Porto
  [28.12, -15.43], // Las Palmas
  [41.39, 2.17], // Barcelona
  [36.72, -4.42], // Málaga
  [43.7, 7.27], // Nice
  [43.3, 5.37], // Marseille
  [44.41, 8.93], // Genoa
  [40.85, 14.27], // Naples
  [43.51, 16.44], // Split
  [37.98, 23.73], // Athens
  [38.42, 27.14], // İzmir
  [32.09, 34.78], // Tel Aviv
  [33.89, 35.5], // Beirut
  [33.57, -7.59], // Casablanca
  [14.69, -17.45], // Dakar
  [6.52, 3.38], // Lagos
  [-33.92, 18.42], // Cape Town
  [-29.86, 31.03], // Durban
  [-4.04, 39.67], // Mombasa
  [25.2, 55.27], // Dubai
  [19.08, 72.88], // Mumbai
  [6.93, 79.85], // Colombo
  [7.88, 98.39], // Phuket
  [35.18, 129.08], // Busan
  [26.21, 127.68], // Naha
  [-33.87, 151.21], // Sydney
  [-37.81, 144.96], // Melbourne
  [-31.95, 115.86], // Perth
  [-36.85, 174.76], // Auckland
  [-17.54, -149.57], // Papeete
  [55.68, 12.57], // Copenhagen
  [60.39, 5.32], // Bergen
];
/** The city itself, not the ones around it. */
const SEASIDE_DEGREES = 0.22;
const NORTH = 59.5;

/** Whether a city belongs to a route, going by where and when it is. */
export function onRoute(route: RouteId, place: Place, now: Date): boolean {
  switch (route) {
    case 'midnight':
      return hourAt(now, place.tz) < 3;
    case 'north':
      return place.lat > NORTH;
    case 'coast':
      return SEASIDE.some(
        ([lat, lon]) => Math.hypot(lat - place.lat, lon - place.lon) < SEASIDE_DEGREES,
      );
    default:
      return true;
  }
}

const eastward = (from: number, to: number) => (((to - from) % 360) + 360) % 360;
/** Closer than this it is not a trip yet, and further it is a jump over the best part. */
const LEG = [6, 75] as const;

/**
 * Where a journey may go next: around the world towards the east, one country after another, and
 * the cities with more to hear first. When the way east is empty, wherever there is something.
 */
export function nextPlaces(
  places: readonly Place[],
  counts: Int32Array,
  route: RouteId,
  now: Date,
  visited: ReadonlySet<number>,
  from: Place | null,
): Place[] {
  const open = places.filter(
    (place) =>
      !place.isCountryHub &&
      !visited.has(place.index) &&
      (counts[place.index] ?? 0) > 0 &&
      onRoute(route, place, now),
  );
  open.sort((a, b) => (counts[b.index] ?? 0) - (counts[a.index] ?? 0));
  if (!from) return onePerCountry(open);
  const ahead = open.filter((place) => {
    const leg = eastward(from.lon, place.lon);
    return leg >= LEG[0] && leg <= LEG[1] && place.country !== from.country;
  });
  return onePerCountry(ahead.length ? ahead : open);
}

function onePerCountry(places: Place[]): Place[] {
  const countries = new Set<string>();
  return places.filter(({ country }) => !countries.has(country) && countries.add(country));
}
