import type { SearchResult, Suggestion } from './engine';
import type { Filters, Position } from './filters';
import type { CatalogManifest, Place, Station } from './format';

export interface CatalogInfo {
  manifest: CatalogManifest;
  places: Place[];
  slugs: string[];
  /** Folder the catalog came from. */
  root: string;
  /** Stations per place, before any filter. */
  placeTotals: Int32Array;
}

/** Everything the UI can ask the catalog worker. */
export interface CatalogApi {
  /** Folders that may have a catalog. The newest wins. */
  open(bases: string[]): CatalogInfo;
  search(filters: Filters, position: Position | null): SearchResult;
  suggest(query: string): Suggestion[];
  placeCounts(filters: Filters, position: Position | null): { counts: Int32Array; total: number };
  hydrate(rows: number[]): Station[];
  around(centre: Position, filters: Filters, position: Position | null): Station[];
  mix(filters: Filters, limit: number, perCountry: number, position: Position | null): Station[];
  similar(station: Station): Station[];
  random(filters: Filters, position: Position | null, count: number): Station[];
  find(id: string): Station | null;
}

export type Method = keyof CatalogApi;

export interface Request {
  id: number;
  method: Method;
  args: unknown[];
}

export type Response =
  { id: number; ok: true; value: unknown } | { id: number; ok: false; error: string };

/** Sent without being asked. */
export type News =
  /** The rest of the catalog arrived: same rows, and more of them. */
  | { news: 'grown' }
  /** The files were replaced on the server: every row number changed. */
  | { news: 'replaced'; info: CatalogInfo };
