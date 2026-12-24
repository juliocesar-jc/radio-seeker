import type { CatalogColumns, CatalogHead, DetailRow } from '../catalog/format.ts';

export interface Files {
  head: CatalogHead;
  rest: CatalogColumns | null;
  shard: (index: number) => DetailRow[];
}

export interface Page {
  path: string;
  lang: string;
  title: string;
  description: string;
  image: { url: string; wide: boolean };
  /** Already safe markup. */
  body: string;
  data?: unknown;
}
