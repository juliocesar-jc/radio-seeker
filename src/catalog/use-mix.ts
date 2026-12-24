import { catalog } from './client';
import type { Filters } from './filters';
import type { Station } from './format';
import { useQuery } from './use-catalog';

/** A varied handful of stations. null while they are not here, or without filters. */
export function useMix(filters: Filters | null, perCountry: number, limit = 18): Station[] | null {
  const key = filters && `mix:${JSON.stringify([filters, perCountry, limit])}`;
  return useQuery(key, () => catalog.mix(filters ?? {}, limit, perCountry, null), { keep: true })
    .data;
}
