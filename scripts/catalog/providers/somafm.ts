import { getJson } from '../http.ts';
import type { Provider, RawStation } from '../types.ts';

interface SomaChannel {
  id: string;
  title: string;
  genre: string;
  largeimage: string;
  xlimage?: string;
  listeners: string;
}

export const somafm: Provider = {
  source: 'somafm',
  required: false,
  async load() {
    const { channels } = await getJson<{ channels: SomaChannel[] }>(
      'https://api.somafm.com/channels.json',
    );
    return channels.map(
      (c): RawStation => ({
        id: `soma-${c.id}`,
        source: 'somafm',
        name: `SomaFM ${c.title}`,
        stream: `https://ice2.somafm.com/${c.id}-128-mp3`,
        homepage: `https://somafm.com/${c.id}/`,
        logo: c.xlimage || c.largeimage,
        tags: c.genre.split('|'),
        country: 'US',
        region: 'California',
        coords: [37.7749, -122.4194],
        languages: ['en'],
        codec: 'MP3',
        bitrate: 128,
        hls: false,
        popularity: Math.min(0.85, Math.log1p(Number(c.listeners) || 0) / 10),
        votes: 0,
        trend: 0,
      }),
    );
  },
};
