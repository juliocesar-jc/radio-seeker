import { useEffect, useState } from 'react';
import type { Place } from '@/catalog/format';

export type Sort = 'clear' | 'clouds' | 'fog' | 'rain' | 'snow' | 'storm';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface Weather {
  sort: Sort;
  /** Degrees Celsius. */
  degrees: number;
  /** Kilometres per hour. */
  wind: number;
}

const FRESH_MS = 20 * 60_000;
const PATIENCE_MS = 6000;

/** From the codes of the World Meteorological Organization. */
export function sortOf(code: number): Sort {
  if (code <= 1) return 'clear';
  if (code <= 3) return 'clouds';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}

/** Near the equator the year has no four seasons, and nothing is claimed. */
export function seasonOf(lat: number, month: number): Season | null {
  if (Math.abs(lat) < 23.5) return null;
  const quarter = Math.floor(((month + 1) % 12) / 3);
  const north = ['winter', 'spring', 'summer', 'autumn'] as const;
  return north[(quarter + (lat < 0 ? 2 : 0)) % 4] ?? null;
}

const asked = new Map<string, { at: number; answer: Promise<Weather | null> }>();

async function ask(lat: string, lon: string): Promise<Weather | null> {
  const query = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'temperature_2m,weather_code,wind_speed_10m',
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, {
    signal: AbortSignal.timeout(PATIENCE_MS),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) return null;
  const { current } = (await response.json()) as { current?: Record<string, unknown> };
  const { temperature_2m: degrees, weather_code: code, wind_speed_10m: wind } = current ?? {};
  if (typeof degrees !== 'number' || typeof code !== 'number') return null;
  return { sort: sortOf(code), degrees, wind: typeof wind === 'number' ? wind : 0 };
}

/** The weather of a city with a radio, never that of the listener. Null when nobody knows. */
export function weatherAt({ lat, lon }: Pick<Place, 'lat' | 'lon'>): Promise<Weather | null> {
  // A tenth of a degree is the same sky, and one answer serves the whole city.
  const [a, b] = [lat.toFixed(1), lon.toFixed(1)];
  const key = `${a},${b}`;
  const known = asked.get(key);
  if (known && Date.now() - known.at < FRESH_MS) return known.answer;
  const answer = ask(a, b).catch(() => null);
  asked.set(key, { at: Date.now(), answer });
  // A failure is not remembered for long.
  void answer.then((found) => found ?? asked.delete(key));
  return answer;
}

export function useWeather(place: Place | null | undefined): Weather | null {
  const [state, setState] = useState<{ index: number; weather: Weather | null } | null>(null);
  const hub = !place || place.isCountryHub;
  const index = place?.index ?? -1;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the index stands for the place.
  useEffect(() => {
    if (hub || !place || !navigator.onLine) return;
    let current = true;
    void weatherAt(place).then((weather) => current && setState({ index, weather }));
    return () => {
      current = false;
    };
  }, [index, hub]);
  return state && !hub && state.index === index ? state.weather : null;
}
