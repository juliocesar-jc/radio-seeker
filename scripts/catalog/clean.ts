import { GENRES } from '../../src/catalog/genres.ts';
import { fold } from '../../src/catalog/text.ts';
import { httpUrl } from '../../src/catalog/urls.ts';
import type { RawStation } from './types.ts';

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

/** "Rádio X (128k AAC)", "Y | MP3 128k": the app shows quality on its own. */
const TRAILING_QUALITY =
  /(?:\s*[-|([]\s*(?:(?:mp3|aac\+?|he-?aac|ogg|flac|hls|\d{2,4}\s?k(?:bps|b|bit\/s)?)[\s,/|]*)+[)\]]?\s*)+$/i;

/** "Radio Swiss Jazz (AAC 192)", "P7 Klem [Ogg HQ]": brackets that only speak of the signal. */
const QUALITY_IN_BRACKETS =
  /(?:\s*[([](?:(?:mp3|m4a|aac(?:-lc|\+)?|he-?aac|ogg|opus|vorbis|flac|hls|hq|lq|hd|v2|official|streams?|\d{2,4}\s?k(?:bps|bits?|b|bit\/s|b\/s|hz)?|(?:24|32|48|56|64|96|112|128|160|192|224|256|320))[\s,/|+-]*)+[)\]])+\s*$/i;

/** Names are padded with symbols to rank first in alphabetical lists. Undo that. */
export function cleanName(name: string): string {
  const { length: lost } = name.match(/\?/g) ?? [];
  // Another alphabet, saved as question marks: nothing readable is left.
  if (lost && lost > 3 && lost * 2 > name.replace(/\s/g, '').length) return '';
  return name
    .replace(/&(amp|quot|apos|lt|gt);/g, (_, entity: string) => ENTITIES[entity] ?? '')
    .replace(/&#0?39;/g, "'")
    .replace(/[\p{C}\uFFFD]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-_.*!~|=+#@>«»"'“”/\\:;,]+(?=[\p{L}\p{N}])/u, '')
    .replace(TRAILING_QUALITY, '')
    .replace(QUALITY_IN_BRACKETS, '')
    .trim()
    .slice(0, 90);
}

const QUALITY_NOISE =
  /[([]?\b(?:\d{2,4}\s?k(?:bps|b|bit\/s)?|mp3|aac\+?|he-?aac|ogg|flac|hls|https?|hq|lq|stream|low|high)\b[)\]]?/gi;

/** Same station published several times with different bitrates shares this key. */
export const identityName = (name: string) => fold(name.replace(QUALITY_NOISE, ' ')) || fold(name);

/** Browser-tab icons are too small, and site-builder defaults say nothing about the station. */
const GENERIC_LOGO =
  /\.ico(\?|$)|w-logo-blue|wordpress\.org|s\.w\.org|\/wp-includes\/|wix\.com\/favicon|placeholder|no-?image/i;

/** Insecure images would be blocked anyway, and most hosts answer over HTTPS too. */
export function logoUrl(value: string): string {
  const url = httpUrl(value).replace(/^http:/, 'https:');
  return GENERIC_LOGO.test(url) ? '' : url;
}

export const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** Tags that describe a place, a medium or nothing at all. */
const NOISE = new Set(
  `radio fm am music musica música live online webradio web radio internet radio station estación emisora
  local radio regional radio local regional various variety variada general entertainment entretenimiento
  norteamérica latinoamérica américa south-america central-america western-europe rest-europe
  central-europe eastern-europe rest-asia northern-europe southern-europe free other misc none unknown null
  español english deutsch commercial full service popular moi merino música en español programas en vivo
  juvenil música variada estación de radio música en español e inglés música y noticias`
    .split(/\s{2,}|\n/)
    .flatMap((line) => [line.trim(), ...line.trim().split(' ')])
    .map(fold)
    .filter((tag) => tag.length > 1 && !['de', 'en', 'y', 'e'].includes(tag)),
);

export function cleanTags(tags: string[], isPlaceName: (tag: string) => boolean): string[] {
  const result = new Set<string>();
  for (const raw of tags) {
    const tag = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    const folded = fold(tag);
    if (folded.length < 3 && !/^\d0s?$/.test(folded)) continue;
    if (tag.length > 28 || NOISE.has(folded) || isPlaceName(folded)) continue;
    result.add(tag);
  }
  return [...result].slice(0, 6);
}

const genreByTag = new Map<string, number>();
GENRES.forEach((genre, bit) => {
  for (const tag of [genre.id, ...genre.match]) {
    const key = fold(tag);
    genreByTag.set(key, (genreByTag.get(key) ?? 0) | (1 << bit));
  }
});

/** Words clear enough to classify an untagged station by its name alone. */
const TELLING_WORDS = new Set(
  'jazz rock metal classical klassik news noticias gospel sertanejo salsa reggae blues techno house trance chillout lounge country oldies 80s 90s 70s 60s disco soul funk folk schlager lofi ambient sport sports quran bachata reggaeton cumbia samba pagode mpb forro hiphop rap kpop indie dance hits kids catolica cristiana'.split(
    ' ',
  ),
);

export function classify(name: string, tags: string[]): number {
  let mask = 0;
  for (const tag of tags) {
    const key = fold(tag);
    const exact = genreByTag.get(key);
    if (exact !== undefined) {
      mask |= exact;
      continue;
    }
    for (const word of key.split(' ')) if (word.length > 3) mask |= genreByTag.get(word) ?? 0;
  }
  if (mask) return mask;
  for (const word of fold(name).split(' ')) {
    if (TELLING_WORDS.has(word)) mask |= genreByTag.get(word) ?? 0;
  }
  return mask;
}

const isSecure = (s: RawStation) => s.stream.startsWith('https:');

/** Playable beats popular beats high bitrate. */
const isBetter = (a: RawStation, b: RawStation) =>
  Number(isSecure(a)) - Number(isSecure(b)) || a.popularity - b.popularity || a.bitrate - b.bitrate;

function mergeBy(stations: RawStation[], keyOf: (s: RawStation) => string | null): RawStation[] {
  const groups = new Map<string, RawStation>();
  const result: RawStation[] = [];
  for (const station of stations) {
    const key = keyOf(station);
    const known = key === null ? undefined : groups.get(key);
    if (!known) {
      const copy = { ...station };
      if (key !== null) groups.set(key, copy);
      result.push(copy);
      continue;
    }
    const [winner, loser] =
      isBetter(station, known) > 0 ? [station, { ...known }] : [known, station];
    Object.assign(known, winner, {
      logo: winner.logo || loser.logo,
      homepage: winner.homepage || loser.homepage,
      region: winner.region || loser.region,
      country: winner.country || loser.country,
      coords: winner.coords ?? loser.coords,
      languages: winner.languages.length ? winner.languages : loser.languages,
      tags: [...new Set([...winner.tags, ...loser.tags])],
      popularity: Math.max(winner.popularity, loser.popularity),
      votes: Math.max(winner.votes, loser.votes),
      trend: Math.max(winner.trend, loser.trend),
    });
  }
  return result;
}

const streamKey = (s: RawStation) =>
  s.stream
    .replace(/^https?:\/\//, '')
    .replace(/[;/?]+$/, '')
    .toLowerCase();

const siteKey = (s: RawStation) => {
  const site = hostOf(s.homepage);
  const name = identityName(s.name);
  return site && name.length > 2 ? `${s.country}|${site}|${name}` : null;
};

export function dedupe(stations: RawStation[]): RawStation[] {
  return mergeBy(mergeBy(stations, streamKey), siteKey);
}

/**
 * Community directories also list laut.fm and SomaFM channels. The network's own entry has better
 * data and live track names, so it wins and only inherits the audience.
 */
export function preferNative(community: RawStation[], native: RawStation[]): RawStation[] {
  const nativeKey = (s: RawStation) => {
    const laut = /(?:stream\.laut\.fm|laut\.fm)\/([\w-]+)/i.exec(s.stream)?.[1];
    if (laut) return `laut-${laut.toLowerCase()}`;
    const soma = /somafm\.com\/([a-z0-9]+?)(?:-?\d+)?(?:-(?:mp3|aac))?(?:\.pls)?$/i.exec(
      s.stream,
    )?.[1];
    return soma ? `soma-${soma.toLowerCase()}` : null;
  };
  const byId = new Map(native.map((s) => [s.id.toLowerCase(), { ...s }]));
  const rest = community.filter((s) => {
    const key = nativeKey(s);
    const match = key ? byId.get(key) : undefined;
    if (!match) return true;
    match.popularity = Math.max(match.popularity, s.popularity);
    match.votes = Math.max(match.votes, s.votes);
    match.trend = Math.max(match.trend, s.trend);
    match.languages = match.languages.length ? match.languages : s.languages;
    match.country ||= s.country;
    match.coords ??= s.coords;
    return false;
  });
  return [...rest, ...byId.values()];
}

const SHARED_LOGO_LIMIT = 40;

/**
 * A picture used by dozens of stations is a network default, not a logo. Without it the app draws
 * artwork unique to each station.
 */
export function dropSharedLogos(stations: RawStation[]): RawStation[] {
  const uses = new Map<string, number>();
  for (const { logo } of stations) uses.set(logo, (uses.get(logo) ?? 0) + 1);
  return stations.map((s) =>
    (uses.get(s.logo) ?? 0) > SHARED_LOGO_LIMIT ? { ...s, logo: '' } : s,
  );
}
