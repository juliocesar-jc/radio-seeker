import { useMemo } from 'react';
import { useCatalogInfo } from './use-catalog';

/** Country of the device's time zone; no permission or network needed. */
export function useHomeCountry(): string | null {
  const info = useCatalogInfo().data;
  return useMemo(() => {
    if (!info) return null;
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const counts = new Map<string, number>();
    for (const place of info.places) {
      if (place.tz !== timeZone) continue;
      counts.set(
        place.country,
        (counts.get(place.country) ?? 0) + (info.placeTotals[place.index] ?? 0),
      );
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }, [info]);
}
