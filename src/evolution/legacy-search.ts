export const LEGACY_PAGE = 10;

export interface LegacyStation {
  stationuuid: string;
  name: string;
  country: string;
}

/** The exact request of the first version: Radio Browser, by station name, ten at a time. */
export async function legacySearch(query: string): Promise<LegacyStation[]> {
  const params = new URLSearchParams({
    limit: String(LEGACY_PAGE),
    offset: '0',
    name: query,
    hidebroken: 'true',
  });
  const response = await fetch(
    `https://de1.api.radio-browser.info/json/stations/search?${params}`,
    { signal: AbortSignal.timeout(12_000) },
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<LegacyStation[]>;
}

/** Measures how long the listener waits for an answer. */
export async function timed<T>(work: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const start = performance.now();
  const value = await work();
  return { value, ms: Math.max(1, Math.round(performance.now() - start)) };
}
