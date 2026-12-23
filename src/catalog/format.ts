/**
 * Contract between the build-time catalog generator (`scripts/catalog`) and the browser.
 *
 * Everything the search needs lives in one columnar file (`core.json`). Bulky, incompressible
 * fields (ids, URLs, logos) live in small shards that are fetched only for rows on screen.
 */
export const SOURCES = ['radio-browser', 'lautfm', 'somafm', 'radioking'] as const;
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
  version: string;
  generatedAt: string;
  total: number;
  places: number;
  countries: number;
  sources: Record<Source, number>;
}

export interface CatalogCore {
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
  /** Station columns, sorted by popularity (row 0 is the most popular). */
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

/** [id, streamUrl, homepage, logo] */
export type DetailRow = [id: string, stream: string, homepage: string, logo: string];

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
