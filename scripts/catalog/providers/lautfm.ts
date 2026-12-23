import { getJson } from '../http.ts';
import type { Provider, RawStation } from '../types.ts';

interface LautStation {
  name: string;
  display_name: string;
  page_url: string;
  stream_url: string;
  lat: number | null;
  lng: number | null;
  genres: string[] | null;
  active: boolean;
  position: number;
  images: { station_120x120?: string } | null;
}

interface LautPage {
  total: number;
  items: LautStation[];
}

const PAGE = 5000;
const pageUrl = (offset: number) => `https://api.laut.fm/stations?limit=${PAGE}&offset=${offset}`;

/** laut.fm wraps pages in `{ total, items }` only when `offset` is not zero. */
const itemsOf = (page: LautPage | LautStation[]) => (Array.isArray(page) ? page : page.items);

export const lautfm: Provider = {
  source: 'lautfm',
  required: false,
  async load() {
    const { total } = await getJson<LautPage>('https://api.laut.fm/stations?limit=1&offset=1');
    const offsets = Array.from({ length: Math.ceil(total / PAGE) }, (_, i) => i * PAGE);
    const pages = await Promise.all(
      offsets.map((offset) => getJson<LautPage | LautStation[]>(pageUrl(offset))),
    );

    return pages
      .flatMap(itemsOf)
      .filter((s) => s.active && s.stream_url)
      .map(
        (s): RawStation => ({
          id: `laut-${s.name}`,
          source: 'lautfm',
          name: s.display_name || s.name,
          stream: s.stream_url,
          homepage: s.page_url,
          logo: s.images?.station_120x120 ?? '',
          tags: s.genres ?? [],
          country: '',
          region: '',
          coords: s.lat && s.lng ? [s.lat, s.lng] : null,
          // The network is German-speaking, but stations do not declare a language.
          languages: [],
          codec: 'MP3',
          bitrate: 128,
          hls: false,
          // Only a ranking is published. The curve keeps hobby stations below established ones.
          popularity: 0.5 * (1 - Math.min(s.position, total) / total) ** 4,
          votes: 0,
          trend: 0,
        }),
      );
  },
};
