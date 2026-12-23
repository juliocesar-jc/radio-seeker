import type { Station } from '@/catalog/format';
import { httpUrl } from '@/catalog/urls';

/**
 * A station read back from storage. Old versions, extensions and the listener's own hands can leave
 * anything there, and one bad entry must not take the app down or open an unsafe address.
 */
export function savedStation(value: unknown): Station | null {
  const s = value as Partial<Station> | null;
  if (typeof s?.id !== 'string' || typeof s.name !== 'string') return null;
  if (typeof s.stream !== 'string' || !httpUrl(s.stream)) return null;
  const { lat, lon, tz } = s.place ?? {};
  const placed = Number.isFinite(lat) && Number.isFinite(lon) && isTimeZone(tz);
  return {
    ...(s as Station),
    homepage: httpUrl(String(s.homepage ?? '')),
    logo: httpUrl(String(s.logo ?? '')),
    country: /^[A-Z]{2}$/.test(s.country ?? '') ? (s.country as string) : '',
    place: placed ? (s.place as Station['place']) : null,
    tags: strings(s.tags),
    languages: strings(s.languages),
  };
}

export const savedStations = (value: unknown): Station[] =>
  Array.isArray(value) ? value.map(savedStation).filter((s) => s !== null) : [];

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];

function isTimeZone(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
