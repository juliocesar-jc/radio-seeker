import { useEffect, useState } from 'react';
import { openCatalog, useCatalogAge } from './client';

export interface Query<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
}

/**
 * Runs an async catalog query and keeps showing the previous answer while the next one loads.
 * Outdated answers are ignored. `key` must describe every input of `load`.
 */
const kept = new Map<string, unknown>();
const KEPT = 40;

/**
 * With `keep`, the answer is there from the first render when the page comes back. The page then has
 * its full height at once, and the browser can return to where the reader was.
 */
export function useQuery<T>(
  key: string | null,
  load: () => Promise<T>,
  { keep = false }: { keep?: boolean } = {},
): Query<T> {
  const [state, setState] = useState<Query<T> & { key: string | null }>(() => {
    const data = keep && key !== null ? ((kept.get(key) as T | undefined) ?? null) : null;
    return { data, error: null, loading: data === null, key: data === null ? null : key };
  });

  const revision = useCatalogAge((s) => s.revision);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for everything `load` uses.
  useEffect(() => {
    if (key === null) return;
    let current = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    load().then(
      (data) => {
        if (keep) {
          kept.delete(key);
          kept.set(key, data);
          const [oldest] = kept.keys();
          if (kept.size > KEPT && oldest !== undefined) kept.delete(oldest);
        }
        if (current) setState({ data, error: null, loading: false, key });
      },
      (error: Error) => current && setState((s) => ({ ...s, error, loading: false, key })),
    );
    return () => {
      current = false;
    };
  }, [key, revision]);

  return state;
}

export const useCatalogInfo = () => useQuery('info', openCatalog, { keep: true });
