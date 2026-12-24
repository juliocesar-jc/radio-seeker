import { CODECS, type Codec, SOURCES, type Source } from './format.ts';
import { GENRE_IDS, type GenreId } from './genres.ts';

export const SORTS = ['best', 'popular', 'trending', 'votes', 'quality', 'gems', 'name'] as const;
export type Sort = (typeof SORTS)[number];

export const BITRATES = [64, 128, 192, 256] as const;
export const RADII_KM = [50, 150, 500] as const;

/** Everything here round-trips through the URL, so any search can be shared. */
export interface Filters {
  q?: string;
  genre?: GenreId[];
  country?: string[];
  lang?: string[];
  /** Place slug, see `placeSlugs`. */
  place?: string;
  /** Local hour (0–23) at the station right now. */
  hour?: number;
  /** Radius in km around the listener. The position itself never leaves the device. */
  near?: number;
  bitrate?: number;
  codec?: Codec[];
  source?: Source[];
  /** Stations that do not say what they play: only them, or besides the chosen genres. */
  unstyled?: boolean;
  /** Include plain-HTTP streams, which browsers refuse to play inside a secure page. */
  insecure?: boolean;
  /** Only stations that published their own coordinates. */
  exact?: boolean;
  sort?: Sort;
}

export interface Position {
  lat: number;
  lon: number;
}

const isOneOf =
  <T extends string>(options: readonly T[]) =>
  (value: unknown): value is T =>
    (options as readonly unknown[]).includes(value);

function list<T extends string>(value: unknown, valid: (v: unknown) => v is T): T[] | undefined {
  const values = (Array.isArray(value) ? value : [value]).filter(valid);
  return values.length ? [...new Set(values)] : undefined;
}

const matches =
  (pattern: RegExp) =>
  (value: unknown): value is string =>
    typeof value === 'string' && pattern.test(value);

const integer = (value: unknown, min: number, max: number): number | undefined => {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};

/** Accepts anything found in a URL and returns only what is valid. */
export function parseFilters(input: Record<string, unknown>): Filters {
  const q = input.q === undefined ? '' : String(input.q).slice(0, 80);
  const filters: Filters = {
    q: q.trim() ? q : undefined,
    genre: list(input.genre, isOneOf(GENRE_IDS)),
    country: list(input.country, matches(/^[A-Z]{2}$/)),
    lang: list(input.lang, matches(/^[a-z]{2,3}$/)),
    place: matches(/^[\p{L}\p{N}-]{3,80}$/u)(input.place) ? input.place : undefined,
    hour: integer(input.hour, 0, 23),
    near: integer(input.near, 1, 20_000),
    bitrate: integer(input.bitrate, 1, 2000),
    codec: list(input.codec, isOneOf(CODECS)),
    source: list(input.source, isOneOf(SOURCES)),
    unstyled: input.unstyled === true || input.unstyled === 'true' || undefined,
    insecure: input.insecure === true || input.insecure === 'true' || undefined,
    exact: input.exact === true || input.exact === 'true' || undefined,
    sort: isOneOf(SORTS)(input.sort) && input.sort !== 'best' ? input.sort : undefined,
  };
  for (const key of Object.keys(filters) as (keyof Filters)[]) {
    if (filters[key] === undefined) delete filters[key];
  }
  return filters;
}

/** Number of active refinements, not counting the text and the order. */
export const countFilters = ({ q: _q, sort: _sort, ...rest }: Filters): number =>
  Object.values(rest).reduce<number>(
    (n, v) => n + (Array.isArray(v) ? v.length : v == null ? 0 : 1),
    0,
  );
