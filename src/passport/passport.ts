import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Station } from '@/catalog/format';
import { GENRE_IDS, type GenreId, genresOf } from '@/catalog/genres';
import { safeStorage } from '@/lib/storage';

/** The first time a country was heard, and from which city. */
export interface Stamp {
  country: string;
  city: string;
  station: string;
  at: number;
}

/** What was heard in a year, in seconds. */
export interface Year {
  total: number;
  stations: Record<string, { name: string; seconds: number }>;
  countries: Record<string, number>;
  genres: Partial<Record<GenreId, number>>;
  /** By hour of the listener's day. */
  hours: number[];
}

/** Heard only once or twice: they never make it to the top, and would fill the storage. */
const MAX_STATIONS = 300;
const MAX_YEARS = 10;

export const emptyYear = (): Year => ({
  total: 0,
  stations: {},
  countries: {},
  genres: {},
  hours: Array.from({ length: 24 }, () => 0),
});

type Heard = Pick<Station, 'id' | 'name' | 'country' | 'genres'>;

export function withListening(year: Year, station: Heard, seconds: number, hour: number): Year {
  const before = year.stations[station.id]?.seconds ?? 0;
  const stations = {
    ...year.stations,
    [station.id]: { name: station.name, seconds: before + seconds },
  };
  const ids = Object.keys(stations);
  if (ids.length > MAX_STATIONS) {
    const least = ids
      .filter((id) => id !== station.id)
      .reduce((a, b) => ((stations[a]?.seconds ?? 0) <= (stations[b]?.seconds ?? 0) ? a : b));
    delete stations[least];
  }
  const genres = { ...year.genres };
  for (const genre of genresOf(station.genres)) genres[genre] = (genres[genre] ?? 0) + seconds;
  const { country } = station;
  return {
    total: year.total + seconds,
    stations,
    genres,
    countries: country
      ? { ...year.countries, [country]: (year.countries[country] ?? 0) + seconds }
      : year.countries,
    hours: year.hours.map((n, h) => (h === hour ? n + seconds : n)),
  };
}

const amount = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
const text = (value: unknown) => (typeof value === 'string' ? value.slice(0, 200) : '');
const entries = (value: unknown): [string, unknown][] =>
  typeof value === 'object' && value ? Object.entries(value) : [];
const isCountry = (code: string) => /^[A-Z]{2}$/.test(code);

/** Read back from storage field by field: nothing there is taken for granted. */
export function savedStamps(value: unknown): Stamp[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((v): Stamp[] => {
    const s = (v ?? {}) as Partial<Record<keyof Stamp, unknown>>;
    const country = text(s.country);
    if (!isCountry(country) || seen.has(country) || !amount(s.at)) return [];
    seen.add(country);
    return [{ country, city: text(s.city), station: text(s.station), at: amount(s.at) }];
  });
}

export function savedYears(value: unknown): Record<string, Year> {
  const years = entries(value).filter(([year]) => /^20\d\d$/.test(year));
  return Object.fromEntries(
    years.slice(-MAX_YEARS).map(([key, v]): [string, Year] => {
      const y = (v ?? {}) as Partial<Record<keyof Year, unknown>>;
      const hours = Array.isArray(y.hours) ? y.hours : [];
      return [
        key,
        {
          total: amount(y.total),
          stations: Object.fromEntries(
            entries(y.stations).flatMap(([id, s]) => {
              const { name, seconds } = (s ?? {}) as Record<string, unknown>;
              return text(name) ? [[id, { name: text(name), seconds: amount(seconds) }]] : [];
            }),
          ),
          countries: Object.fromEntries(
            entries(y.countries)
              .filter(([code]) => isCountry(code))
              .map(([code, n]) => [code, amount(n)]),
          ),
          genres: Object.fromEntries(
            entries(y.genres)
              .filter(([id]) => (GENRE_IDS as readonly string[]).includes(id))
              .map(([id, n]) => [id, amount(n)]),
          ),
          hours: Array.from({ length: 24 }, (_, h) => amount(hours[h])),
        },
      ];
    }),
  );
}

export interface Passport {
  stamps: Stamp[];
  years: Record<string, Year>;
}

export function savedPassport(value: unknown): Passport {
  const { stamps, years } = (value ?? {}) as Partial<Record<keyof Passport, unknown>>;
  return { stamps: savedStamps(stamps), years: savedYears(years) };
}

/** The earliest stamp of each country and, for each year, the one with more hours: adding them
 * would count twice what both have. */
export function mergedPassports(a: Passport, b: Passport): Passport {
  const years = { ...a.years };
  for (const [key, year] of Object.entries(b.years))
    if (year.total > (years[key]?.total ?? 0)) years[key] = year;
  return {
    stamps: savedStamps([...a.stamps, ...b.stamps].sort((x, y) => x.at - y.at)),
    years,
  };
}

export const usePassport = create<Passport>()(
  persist((): Passport => ({ stamps: [], years: {} }), {
    name: 'seeker:passport',
    version: 1,
    storage: safeStorage(),
    merge: savedPassport,
  }),
);

/** Adds a stretch of listening. Returns the stamp when the country is new. */
export function listened(station: Station, seconds: number, now: Date): Stamp | null {
  const { stamps, years } = usePassport.getState();
  const key = String(now.getFullYear());
  const isNew = station.country && !stamps.some((s) => s.country === station.country);
  const stamp: Stamp | null = isNew
    ? {
        country: station.country,
        city: station.place?.name ?? '',
        station: station.name,
        at: now.getTime(),
      }
    : null;
  usePassport.setState({
    stamps: stamp ? [...stamps, stamp] : stamps,
    years: {
      ...years,
      [key]: withListening(years[key] ?? emptyYear(), station, seconds, now.getHours()),
    },
  });
  return stamp;
}
