/**
 * Contract between the catalog generator (`scripts/catalog`) and the browser.
 *
 * Everything the search needs is columnar and comes in two files: `head.json`, with the stations
 * most people look for, and `rest.json`. Bulky, incompressible fields (ids, URLs, logos) live in
 * small shards that are fetched only for rows on screen.
 */

/** Changes with the shape of the files: the app never reads a catalog made for another version. */
export const FORMAT = 2;

/** Stations in `head.json`. Enough to open every page before the rest arrives. */
export const HEAD_ROWS = 6000;

export const SOURCES = [
  'radio-browser',
  'lautfm',
  'somafm',
  'radioking',
  'xiph',
  'radioparadise',
] as const;
export type Source = (typeof SOURCES)[number];

export const CODECS = ['MP3', 'AAC', 'OGG', 'FLAC', 'OTHER'] as const;
export type Codec = (typeof CODECS)[number];

/** Rows per detail shard. Small enough that a scattered result list stays cheap. */
export const SHARD_SIZE = 256;

export const Flag = {
  /** Served over HTTPS, so a secure page is allowed to play it. */
  Secure: 1,
  Hls: 2,
  /** Location inferred from the station's name or region instead of published coordinates. */
  ApproxPlace: 4,
} as const;

export interface CatalogManifest {
  format: number;
  version: string;
  generatedAt: string;
  total: number;
  /** Stations a secure page can play. */
  playable: number;
  places: number;
  countries: number;
  sources: Record<Source, number>;
}

/** Lists the columns point into. */
export interface CatalogLists {
  countries: string[];
  languages: string[];
  tags: string[];
  places: {
    name: string[];
    region: string[];
    country: number[];
    lat: number[];
    lon: number[];
    tz: number[];
  };
  timezones: string[];
}

/** One entry per station, sorted by popularity (row 0 is the most popular). */
export interface CatalogColumns {
  name: string[];
  /** Index into `places`, or -1 when the origin is unknown. */
  place: number[];
  /** Index into `countries`, or -1. */
  country: number[];
  /** Bitmask over `GENRES`. */
  genres: number[];
  languagesOf: number[][];
  tagsOf: number[][];
  codec: number[];
  bitrate: number[];
  /** 0–1000, comparable across sources. */
  popularity: number[];
  votes: number[];
  trend: number[];
  flags: number[];
  source: number[];
}

export type CatalogCore = CatalogLists & CatalogColumns;

export interface CatalogHead extends CatalogCore {
  /** Playable stations of the whole catalog in each place: the globe is complete from the start. */
  placeTotals: number[];
}

export const joinColumns = (head: CatalogCore, rest: CatalogColumns): CatalogCore => {
  const core = { ...head };
  for (const key of Object.keys(rest) as (keyof CatalogColumns)[]) {
    // Each column goes on with values of its own type.
    Object.assign(core, { [key]: [...(head[key] as unknown[]), ...(rest[key] as unknown[])] });
  }
  return core;
};

/** `note` is what a crowded name also said: "Smooth Jazz || Piano, Chill, Coffee". */
export type DetailRow = [id: string, stream: string, homepage: string, logo: string, note: string];

/** Shared links bring an id. Each of these files says where a few hundred of them are. */
const ID_BUCKETS = 256;
export type IdBucket = Record<string, number>;

export function idBucket(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  return (hash >>> 0) % ID_BUCKETS;
}

export interface Place {
  index: number;
  name: string;
  region: string;
  country: string;
  lat: number;
  lon: number;
  tz: string;
  /** Stand-in for stations that only tell us their country. */
  isCountryHub: boolean;
}

/** Fully hydrated station: safe to persist, share and play without the catalog. */
export interface Station {
  id: string;
  name: string;
  /** The rest of a crowded name, shown only on the station's page. */
  note?: string;
  stream: string;
  homepage: string;
  logo: string;
  source: Source;
  country: string;
  place: Place | null;
  approxPlace: boolean;
  genres: number;
  tags: string[];
  languages: string[];
  codec: Codec;
  bitrate: number;
  popularity: number;
  votes: number;
  secure: boolean;
  hls: boolean;
}
