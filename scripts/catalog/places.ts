import tzlookup from '@photostructure/tz-lookup';
import { fold } from '../../src/catalog/text.ts';
import { hostOf } from './clean.ts';
import {
  type City,
  cityAt,
  cityMentioned,
  cityNamed,
  countryCentre,
  distanceKm,
} from './gazetteer.ts';
import type { RawStation } from './types.ts';

export interface BuiltPlace {
  key: string;
  name: string;
  region: string;
  country: string;
  lat: number;
  lon: number;
  tz: string;
}

export interface Located {
  station: RawStation;
  place: BuiltPlace | null;
  approx: boolean;
}

function mostFrequent<T>(values: Iterable<T>): T | undefined {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const PLACEHOLDER_SITES = 8;
const CITY_CENTRE_KM = 4;

/**
 * Many editors paste the coordinates Google returns for a whole country or state, which would pile
 * hundreds of stations on a random village. Give-away: unrelated stations sharing the exact same
 * point, and that point not being the centre of a town.
 */
export function placeholderCoords(stations: RawStation[]): Set<string> {
  const sites = new Map<string, Set<string>>();
  for (const station of stations) {
    if (!station.coords) continue;
    const key = coordsKey(station.coords);
    const known = sites.get(key) ?? new Set();
    known.add(hostOf(station.homepage) || station.name);
    sites.set(key, known);
  }
  const placeholders = new Set<string>();
  for (const [key, hosts] of sites) {
    if (hosts.size < PLACEHOLDER_SITES) continue;
    const [lat = 0, lon = 0] = key.split(',').map(Number);
    const city = cityAt(lat, lon, '');
    if (!city || distanceKm(lat, lon, city.lat, city.lon) > CITY_CENTRE_KM) placeholders.add(key);
  }
  return placeholders;
}

const coordsKey = ([lat, lon]: [number, number]) => `${lat.toFixed(3)},${lon.toFixed(3)}`;

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

export function locate(stations: RawStation[]): { located: Located[]; places: BuiltPlace[] } {
  const places = new Map<string, BuiltPlace>();

  const add = (key: string, place: Omit<BuiltPlace, 'key' | 'tz' | 'region'>): BuiltPlace => {
    const existing = places.get(key);
    if (existing) return existing;
    const built = { ...place, key, region: '', tz: tzlookup(place.lat, place.lon) };
    places.set(key, built);
    return built;
  };
  const fromCity = (city: City) => add(`city:${city.id}`, city);

  // Pass 1: published coordinates that agree with the declared country.
  const placeholders = placeholderCoords(stations);
  const exact = new Map<RawStation, BuiltPlace>();
  for (const station of stations) {
    if (!station.coords || placeholders.has(coordsKey(station.coords))) continue;
    const [lat, lon] = station.coords;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const city = cityAt(lat, lon, station.country);
    if (!city) continue;
    station.country ||= city.country;
    exact.set(station, fromCity(city));
  }

  // Learn what each region means from the stations that did publish coordinates.
  const regionKey = (s: RawStation) => (s.region ? `${s.country}:${fold(s.region)}` : '');
  const samples = new Map<string, BuiltPlace[]>();
  const regionNames = new Map<BuiltPlace, string[]>();
  for (const [station, place] of exact) {
    const key = regionKey(station);
    if (!key) continue;
    pushTo(samples, key, place);
    pushTo(regionNames, place, station.region.trim());
  }
  const regionPlace = new Map([...samples].map(([key, list]) => [key, mostFrequent(list)]));

  // Pass 2: best effort for everyone else, flagged as approximate.
  const guess = (station: RawStation): BuiltPlace | null => {
    if (!station.country) return null;
    const named = cityMentioned(station.name, station.country);
    if (named) return fromCity(named);
    const region = regionPlace.get(regionKey(station));
    if (region) return region;
    const regionCity = station.region ? cityNamed(station.region, station.country) : null;
    if (regionCity) return fromCity(regionCity);
    const centre = countryCentre(station.country);
    // An empty name marks a country hub.
    return (
      centre && add(`country:${station.country}`, { ...centre, name: '', country: station.country })
    );
  };

  const located = stations.map((station): Located => {
    const place = exact.get(station);
    return place
      ? { station, place, approx: false }
      : { station, place: guess(station), approx: true };
  });

  for (const [place, names] of regionNames) {
    const region = mostFrequent(names) ?? '';
    place.region = region.length <= 40 && fold(region) !== fold(place.name) ? region : '';
  }
  return { located, places: [...places.values()] };
}
