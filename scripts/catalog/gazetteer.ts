import { createRequire } from 'node:module';
import { fold } from '../../src/catalog/text.ts';

export interface City {
  id: number;
  name: string;
  country: string;
  population: number;
  lat: number;
  lon: number;
}

interface RawCity {
  cityId: number;
  name: string;
  country: string;
  featureCode: string;
  population: number;
  loc: { coordinates: [lon: number, lat: number] };
}

const require = createRequire(import.meta.url);

/** Neighbourhoods and abandoned places would steal stations from the city people search for. */
const IGNORED = new Set(['PPLX', 'PPLQ', 'PPLH', 'PPLW', 'PPLCH']);

const NEAR_KM = 30;
const FAR_KM = 90;

const cities: City[] = (require('all-the-cities') as RawCity[])
  .filter((c) => !IGNORED.has(c.featureCode))
  .map((c) => ({
    id: c.cityId,
    name: c.name,
    country: c.country,
    population: c.population,
    lat: c.loc.coordinates[1],
    lon: c.loc.coordinates[0],
  }));

const cellKey = (lat: number, lon: number) => `${Math.floor(lat)}:${Math.floor(lon)}`;

const grid = Map.groupBy(cities, (c) => cellKey(c.lat, c.lon));
const citiesByName = Map.groupBy(cities, (c) => `${c.country}:${fold(c.name)}`);

const biggest = (list: City[] | undefined) =>
  list?.reduce((best, c) => (c.population > best.population ? c : best));

export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/**
 * The city a listener would name for these coordinates: population pulls suburbs towards their
 * metropolis, distance keeps independent towns independent.
 */
export function cityAt(lat: number, lon: number, country: string): City | null {
  let best: City | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let dLat = -1; dLat <= 1; dLat++) {
    for (let dLon = -1; dLon <= 1; dLon++) {
      for (const city of grid.get(cellKey(lat + dLat, lon + dLon)) ?? []) {
        if (country && city.country !== country) continue;
        const km = distanceKm(lat, lon, city.lat, city.lon);
        if (km > FAR_KM) continue;
        const score = km <= NEAR_KM ? Math.log10(city.population + 10) - km / 9 : -km;
        if (score > bestScore) {
          best = city;
          bestScore = score;
        }
      }
    }
  }
  return best;
}

export const cityNamed = (name: string, country: string): City | null =>
  biggest(citiesByName.get(`${country}:${fold(name)}`)) ?? null;

const MIN_POPULATION_IN_NAME = 60_000;

/** "Rádio Curitiba 97 FM" + BR → Curitiba. Tries longer word runs first. */
export function cityMentioned(stationName: string, country: string): City | null {
  const words = fold(stationName).split(' ');
  for (let size = Math.min(4, words.length); size >= 1; size--) {
    for (let start = 0; start + size <= words.length; start++) {
      const candidate = words.slice(start, start + size).join(' ');
      if (candidate.length < 5) continue;
      const city = biggest(citiesByName.get(`${country}:${candidate}`));
      if (city && city.population >= MIN_POPULATION_IN_NAME) return city;
    }
  }
  return null;
}

const citiesByCountry = Map.groupBy(cities, (c) => c.country);
const centres = new Map<string, { lat: number; lon: number } | null>();

/** Centre of population: where a country's hub marker is drawn. */
export function countryCentre(country: string): { lat: number; lon: number } | null {
  let centre = centres.get(country);
  if (centre === undefined) {
    centre = computeCentre(citiesByCountry.get(country) ?? []);
    centres.set(country, centre);
  }
  return centre;
}

function computeCentre(cities: City[]): { lat: number; lon: number } | null {
  let x = 0;
  let y = 0;
  let z = 0;
  const rad = Math.PI / 180;
  for (const city of cities) {
    const weight = city.population + 1;
    x += Math.cos(city.lat * rad) * Math.cos(city.lon * rad) * weight;
    y += Math.cos(city.lat * rad) * Math.sin(city.lon * rad) * weight;
    z += Math.sin(city.lat * rad) * weight;
  }
  if (!x && !y && !z) return null;
  return { lat: Math.atan2(z, Math.hypot(x, y)) / rad, lon: Math.atan2(y, x) / rad };
}
