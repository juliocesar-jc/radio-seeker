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
  /** 1200 × 630. */
  image: { url: string };
  /** Already safe markup. */
  body: string;
  data?: unknown;
}
