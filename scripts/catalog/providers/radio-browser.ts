import type { Codec } from '../../../src/catalog/format.ts';
import { getJson, getJsonFromAny } from '../http.ts';
import { languageCodes } from '../languages.ts';
import type { Provider, RawStation } from '../types.ts';

interface RadioBrowserStation {
  stationuuid: string;
  name: string;
  url: string;
  url_resolved: string;
  homepage: string;
  favicon: string;
  tags: string;
  countrycode: string;
  state: string;
  language: string;
  languagecodes: string;
  votes: number;
  codec: string;
  bitrate: number;
  hls: number;
  clickcount: number;
  clicktrend: number;
  geo_lat: number | null;
  geo_long: number | null;
}

const PAGE = 20_000;
const FALLBACK_HOSTS = ['de1.api.radio-browser.info', 'fi1.api.radio-browser.info'];

async function hosts(): Promise<string[]> {
  try {
    const servers = await getJson<{ name: string }[]>(
      'https://all.api.radio-browser.info/json/servers',
      { timeout: 10_000, retries: 0 },
    );
    return [...new Set([...servers.map((s) => s.name), ...FALLBACK_HOSTS])];
  } catch {
    return FALLBACK_HOSTS;
  }
}

function toCodec(codec: string): Codec {
  if (codec.startsWith('AAC')) return 'AAC';
  if (codec === 'MP3' || codec === 'OGG' || codec === 'FLAC') return codec;
  return 'OTHER';
}

/** Video and Flash streams cannot be played by an audio element. */
const isAudio = (codec: string) => !/FLV|H\.26/i.test(codec);

export const radioBrowser: Provider = {
  source: 'radio-browser',
  required: true,
  async load() {
    const mirrors = await hosts();
    const { stations } = await getJsonFromAny<{ stations: number }>(
      mirrors.map((host) => `https://${host}/json/stats`),
    );
    const pages = await Promise.all(
      Array.from({ length: Math.ceil(stations / PAGE) }, (_, i) =>
        getJsonFromAny<RadioBrowserStation[]>(
          mirrors.map(
            (host) =>
              `https://${host}/json/stations?hidebroken=true&order=changetimestamp&limit=${PAGE}&offset=${i * PAGE}`,
          ),
        ),
      ),
    );
    // Pages can overlap when a station changes between requests.
    const rows = [...new Map(pages.flat().map((s) => [s.stationuuid, s])).values()];
    const maxClicks = rows.reduce((max, s) => Math.max(max, s.clickcount), 1);

    return rows
      .filter((s) => isAudio(s.codec))
      .map((s): RawStation => {
        const hasGeo = s.geo_lat !== null && s.geo_long !== null && (s.geo_lat || s.geo_long);
        return {
          id: s.stationuuid,
          source: 'radio-browser',
          name: s.name,
          stream: s.url_resolved || s.url,
          homepage: s.homepage,
          logo: s.favicon,
          tags: s.tags.split(','),
          country: s.countrycode.toUpperCase(),
          region: s.state,
          coords: hasGeo ? [s.geo_lat as number, s.geo_long as number] : null,
          languages: languageCodes(s.languagecodes.split(','), s.language.split(',')),
          codec: toCodec(s.codec),
          bitrate: s.bitrate,
          hls: s.hls === 1,
          popularity: Math.log1p(s.clickcount) / Math.log1p(maxClicks),
          votes: Math.max(0, s.votes),
          trend: s.clicktrend,
        };
      });
  },
};
