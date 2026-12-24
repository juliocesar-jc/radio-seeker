import { createHash } from 'node:crypto';
import type { Codec } from '../../../src/catalog/format.ts';
import { getText } from '../http.ts';
import type { Provider, RawStation } from '../types.ts';

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
const plain = (text: string) =>
  text.replace(/&(amp|quot|apos|lt|gt);/g, (_, name: string) => ENTITIES[name] ?? '').trim();

/** What Icecast announces when nobody filled the form. */
const UNNAMED =
  /^(no name|unspecified (name|description)|this is my (server|stream).*|stream|radio|my station.*|test.*|\W*)$/i;

function codecOf(type: string): Codec | null {
  if (/video|flv/i.test(type)) return null;
  if (/aac/i.test(type)) return 'AAC';
  if (/mpeg|mp3/i.test(type)) return 'MP3';
  if (/flac/i.test(type)) return 'FLAC';
  return /ogg|opus|vorbis/i.test(type) ? 'OGG' : 'OTHER';
}

/** The directory is one flat list with a fixed shape: a full XML parser would add nothing. */
export function readDirectory(xml: string): RawStation[] {
  return [...xml.matchAll(/<entry>(.*?)<\/entry>/gs)].flatMap(([, entry = '']): RawStation[] => {
    const field = (name: string) =>
      plain(new RegExp(`<${name}>(.*?)</${name}>`, 's').exec(entry)?.[1] ?? '');
    const name = field('server_name');
    const stream = field('listen_url');
    const codec = codecOf(field('server_type'));
    if (!stream || !codec || UNNAMED.test(name)) return [];
    return [
      {
        id: `xiph-${createHash('sha256').update(stream).digest('hex').slice(0, 16)}`,
        source: 'xiph',
        name,
        stream,
        homepage: '',
        logo: '',
        tags: field('genre').split(/[,;/|]+/),
        country: '',
        region: '',
        coords: null,
        languages: [],
        codec,
        bitrate: Number.parseInt(field('bitrate'), 10) || 0,
        hls: false,
        // The directory does not say how many people listen.
        popularity: 0.01,
        votes: 0,
        trend: 0,
      },
    ];
  });
}

export const xiph: Provider = {
  source: 'xiph',
  required: false,
  load: async () => readDirectory(await getText('https://dir.xiph.org/yp.xml')),
};
