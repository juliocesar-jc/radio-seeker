import { useEffect, useState } from 'react';
import { openCatalog } from './client';
import type { CatalogInfo } from './protocol';

export interface Query<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
}

/**
 * Runs an async catalog query and keeps showing the previous answer while the next one loads.
 * Outdated answers are ignored. `key` must describe every input of `load`.
 */
export function useQuery<T>(key: string | null, load: () => Promise<T>): Query<T> {
  const [state, setState] = useState<Query<T> & { key: string | null }>({
    data: null,
    error: null,
    loading: true,
    key: null,
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for everything `load` uses.
  useEffect(() => {
    if (key === null) return;
    let current = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    load().then(
      (data) => current && setState({ data, error: null, loading: false, key }),
      (error: Error) => current && setState((s) => ({ ...s, error, loading: false, key })),
    );
    return () => {
      current = false;
    };
  }, [key]);

  return state;
}

export const useCatalogInfo = () => useQuery('info', openCatalog);
