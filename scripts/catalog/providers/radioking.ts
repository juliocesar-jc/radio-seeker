import { getJson } from '../http.ts';
import type { Provider, RawStation } from '../types.ts';

interface RadioKingStation {
  idradio: number;
  slug: string;
  name: string;
  lang: string | null;
  website: string | null;
  idfile_logo: string | null;
  rang: number;
  genres?: { name: string }[];
  streams?: { idstream: number; format: string; bitrate: number; status: string }[];
  is_broadcasting: boolean;
}

/** Only the page of currently broadcasting stations is public, which is exactly what we want. */
export const radioking: Provider = {
  source: 'radioking',
  required: false,
  async load() {
    const { data } = await getJson<{ data: RadioKingStation[] }>(
      'https://www.radioking.com/api/radio?limit=5000',
    );
    return data.flatMap((s): RawStation[] => {
      const stream = s.streams
        ?.filter((x) => x.status === 'active')
        .sort((a, b) => b.bitrate - a.bitrate)[0];
      if (!s.is_broadcasting || !stream) return [];
      return [
        {
          id: `king-${s.idradio}`,
          source: 'radioking',
          name: s.name,
          stream: `https://listen.radioking.com/radio/${s.idradio}/stream/${stream.idstream}`,
          homepage: s.website || `https://www.radioking.com/radio/${s.slug}`,
          logo: '',
          tags: s.genres?.map((g) => g.name) ?? [],
          country: '',
          region: '',
          coords: null,
          languages: s.lang ? [s.lang] : [],
          codec: stream.format === 'MP3' ? 'MP3' : 'AAC',
          bitrate: stream.bitrate,
          hls: false,
          popularity: 0.2,
          votes: 0,
          trend: 0,
        },
      ];
    });
  },
};
