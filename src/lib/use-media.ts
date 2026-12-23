import { useCallback, useSyncExternalStore } from 'react';

export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = matchMedia(query);
      list.addEventListener('change', notify);
      return () => list.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

/** Phones on their side. The `flat:` variant of the stylesheet says the same. */
export const useIsFlat = () => useMedia('(max-height: 480px) and (min-width: 560px)');

export const useIsDesktop = () => useMedia('(min-width: 860px)');
