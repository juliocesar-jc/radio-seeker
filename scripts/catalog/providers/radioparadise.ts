import type { Provider, RawStation } from '../types.ts';

/** The public addresses of its channels: https://radioparadise.com/listen/stream-links */
const CHANNELS = [
  ['main', 'aac-320', 'Main Mix', 'eclectic'],
  ['mellow', 'mellow-320', 'Mellow Mix', 'chillout'],
  ['rock', 'rock-320', 'Rock Mix', 'rock'],
  ['global', 'global-320', 'Global Mix', 'world music'],
  ['beyond', 'beyond-320', 'Beyond', 'ambient'],
] as const;

export const radioParadise: Provider = {
  source: 'radioparadise',
  required: false,
  load: async () =>
    CHANNELS.map(
      ([id, stream, title, tag]): RawStation => ({
        id: `paradise-${id}`,
        source: 'radioparadise',
        name: `Radio Paradise ${title}`,
        stream: `https://stream.radioparadise.com/${stream}`,
        homepage: 'https://radioparadise.com/',
        logo: '',
        tags: [tag, 'commercial free'],
        country: 'US',
        region: 'California',
        coords: null,
        languages: ['en'],
        codec: 'AAC',
        bitrate: 320,
        hls: false,
        popularity: id === 'main' ? 0.7 : 0.45,
        votes: 0,
        trend: 0,
      }),
    ),
};
