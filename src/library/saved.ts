import { CODECS, type Place, SOURCES, type Station } from '@/catalog/format';
import { httpUrl } from '@/catalog/urls';

/**
 * A station read back from storage or from a file. Old versions, extensions and strangers can leave
 * anything there, and one bad entry must not take the app down or open an unsafe address. So the
 * station is built again, field by field, and nothing else comes along.
 */
export function savedStation(value: unknown): Station | null {
  const s = value as Record<keyof Station, unknown> | null;
  if (typeof s !== 'object' || !s || !text(s.id) || !text(s.name)) return null;
  const stream = httpUrl(text(s.stream));
  if (!stream) return null;
  return {
    id: text(s.id),
    name: text(s.name),
    ...(text(s.note) && { note: text(s.note) }),
    stream,
    homepage: httpUrl(text(s.homepage)),
    logo: httpUrl(text(s.logo)),
    source: SOURCES.find((source) => source === s.source) ?? 'radio-browser',
    country: countryCode(s.country),
    place: savedPlace(s.place),
    approxPlace: s.approxPlace === true,
    genres: number(s.genres),
    tags: texts(s.tags),
    languages: texts(s.languages),
    codec: CODECS.find((codec) => codec === s.codec) ?? 'OTHER',
    bitrate: number(s.bitrate),
    popularity: number(s.popularity),
    votes: number(s.votes),
    secure: stream.startsWith('https:'),
    hls: s.hls === true,
  };
}

function savedPlace(value: unknown): Place | null {
  const p = value as Record<keyof Place, unknown> | null;
  if (typeof p !== 'object' || !p) return null;
  const { lat, lon, tz } = p;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || !isTimeZone(tz)) return null;
  return {
    index: Number.isInteger(p.index) ? (p.index as number) : -1,
    name: text(p.name),
    region: text(p.region),
    country: countryCode(p.country),
    lat,
    lon,
    tz,
    isCountryHub: p.isCountryHub === true,
  };
}

export const savedStations = (value: unknown): Station[] =>
  Array.isArray(value) ? value.map(savedStation).filter((s) => s !== null) : [];

const MAX_TEXT = 2000;
const text = (value: unknown) => (typeof value === 'string' ? value.slice(0, MAX_TEXT) : '');
const texts = (value: unknown) =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;
const countryCode = (value: unknown) => (/^[A-Z]{2}$/.test(text(value)) ? text(value) : '');

function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
