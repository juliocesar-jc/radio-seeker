import type { Station } from '@/catalog/format';
import { httpUrl } from '@/catalog/urls';
import { readStorage } from '@/lib/storage';

/** Shape saved by the first version of the app under `favorites`. */
interface LegacyStation {
  stationuuid: string;
  name: string;
  url: string;
  url_resolved?: string;
  homepage?: string;
  favicon?: string;
  tags?: string;
  countrycode?: string;
  codec?: string;
  bitrate?: number;
  votes?: number;
  hls?: number;
}

export function convertLegacyFavorites(json: string | null | undefined): Station[] {
  if (!json) return [];
  try {
    return (JSON.parse(json) as LegacyStation[])
      .filter((s) => s?.stationuuid && s.name && httpUrl(s.url_resolved || s.url))
      .map((s) => {
        const stream = httpUrl(s.url_resolved || s.url);
        return {
          id: s.stationuuid,
          name: s.name.trim(),
          stream,
          homepage: httpUrl(s.homepage ?? ''),
          logo: httpUrl(s.favicon ?? '').replace(/^http:/, 'https:'),
          source: 'radio-browser',
          country: s.countrycode ?? '',
          place: null,
          approxPlace: true,
          genres: 0,
          tags: (s.tags ?? '').split(',').filter(Boolean).slice(0, 6),
          languages: [],
          codec: s.codec?.startsWith('AAC') ? 'AAC' : s.codec === 'MP3' ? 'MP3' : 'OTHER',
          bitrate: s.bitrate ?? 0,
          popularity: 0,
          votes: s.votes ?? 0,
          secure: stream.startsWith('https:'),
          hls: s.hls === 1,
        };
      });
  } catch {
    return [];
  }
}

export const readLegacyFavorites = () => convertLegacyFavorites(readStorage('favorites'));
