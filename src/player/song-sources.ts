import type { Station } from '@/catalog/format';
import type { Track } from './now-playing';

/** What is on air, and until when, for the networks that tell. */
export interface Answer extends Track {
  /** Epoch in ms. */
  until?: number;
  /** Asking costs a piece of the stream: not before this many ms. */
  rest?: number;
}

export type Reader = (signal: AbortSignal) => Promise<Answer | null>;

/** Tells each new song by itself, until the signal is aborted. */
export type Listener = (signal: AbortSignal, onSong: (song: Answer | null) => void) => void;

const MAX_WAIT = 8000;
const MAX_BYTES = 512 * 1024;

const ask = (url: string, signal: AbortSignal, headers?: HeadersInit) =>
  fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(MAX_WAIT)]),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    // The song from a minute ago is no answer.
    cache: 'no-store',
    headers,
  });

/** The server on the other side is a stranger: it gets little time and little room. */
async function getText(url: string, signal: AbortSignal): Promise<string> {
  const response = await ask(url, signal);
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let body = '';
  for (let size = 0; ; ) {
    const { done, value } = await reader.read();
    if (done) return body + decoder.decode();
    size += value.length;
    if (size > MAX_BYTES) {
      void reader.cancel();
      throw new Error('Too much to be a song');
    }
    body += decoder.decode(value, { stream: true });
  }
}

export const getJson = async <T>(url: string, signal: AbortSignal) =>
  JSON.parse(await getText(url, signal)) as T;

/** Dates come as "2026-12-24 19:50:25 +0100" or in ISO; anything else is no date. */
const moment = (date: unknown): number | undefined => {
  if (typeof date !== 'string') return undefined;
  const at = Date.parse(
    date.replace(/^(\S+) ([\d:]+)(?:\.\d+)? ?([+-]\d\d):?(\d\d)$/, '$1T$2$3:$4'),
  );
  return Number.isNaN(at) ? undefined : at;
};

const lautfm =
  (name: string): Reader =>
  async (signal) => {
    const song = await getJson<{
      title: string;
      artist?: { name: string };
      type: string;
      ends_at?: string;
    }>(`https://api.laut.fm/station/${encodeURIComponent(name)}/current_song`, signal);
    return song.type === 'song'
      ? { title: song.title, artist: song.artist?.name ?? '', until: moment(song.ends_at) }
      : null;
  };

const somafm =
  (channel: string): Reader =>
  async (signal) => {
    const { songs } = await getJson<{
      songs: { title: string; artist: string; albumArt?: string }[];
    }>(`https://api.somafm.com/songs/${encodeURIComponent(channel)}.json`, signal);
    const song = songs[0];
    return song
      ? { title: song.title, artist: song.artist, cover: song.albumArt || undefined }
      : null;
  };

const radioking =
  (slug: string): Reader =>
  (signal) =>
    getJson<Track & { end_at?: string }>(
      `https://api.radioking.io/widget/radio/${encodeURIComponent(slug)}/track/current`,
      signal,
    ).then(({ title, artist, cover, end_at }) => ({ title, artist, cover, until: moment(end_at) }));

interface IcecastSource {
  listenurl?: string;
  title?: string;
  artist?: string;
}

/** "Artist - Title" is a convention, not a rule. */
export function splitTitle(raw: string): Track | null {
  const text = raw.trim();
  if (!text || /^(unknown|-|no title)$/i.test(text)) return null;
  const [artist = '', ...rest] = text.split(' - ');
  return rest.length ? { artist, title: rest.join(' - ') } : { artist: '', title: text };
}

/** Icecast servers publish what each mount is playing; many allow browsers to read it. */
const icecast =
  (stream: URL): Reader =>
  async (signal) => {
    const { icestats } = await getJson<{
      icestats: { source?: IcecastSource | IcecastSource[] };
    }>(`${stream.origin}/status-json.xsl?mount=${encodeURIComponent(stream.pathname)}`, signal);
    const sources = [icestats.source ?? []].flat();
    const mount = sources.find((s) => {
      try {
        return new URL(s.listenurl ?? '').pathname === stream.pathname;
      } catch {
        return false;
      }
    });
    if (!mount?.title) return null;
    return mount.artist
      ? { title: mount.title, artist: mount.artist }
      : splitTitle(String(mount.title));
  };

/** Radio.co keeps the title and the artist together, as they came. */
const radioco =
  (id: string): Reader =>
  async (signal) => {
    const { current_track: song } = await getJson<{
      current_track?: { title?: string; artwork_url_large?: string };
    }>(`https://public.radio.co/stations/${id}/status`, signal);
    const track = splitTitle(song?.title ?? '');
    return track && { ...track, cover: song?.artwork_url_large };
  };

const live365 =
  (id: string): Reader =>
  async (signal) => {
    const { 'current-track': song } = await getJson<{
      'current-track'?: { title: string; artist: string; art?: string; end?: string };
    }>(`https://api.live365.com/station/${id}`, signal);
    return song?.title
      ? { title: song.title, artist: song.artist, cover: song.art, until: moment(song.end) }
      : null;
  };

/** What a talk show leaves behind: the song before it, for hours. */
const LEFT_OVER = 5 * 60_000;

/** One property of Triton's little XML: `<property name="cue_title"><![CDATA[…]]></property>`. */
const property = (xml: string, name: string) =>
  new RegExp(`name="${name}">(?:<!\\[CDATA\\[)?([^\\]<]*)`).exec(xml)?.[1] ?? '';

const triton =
  (mount: string): Reader =>
  async (signal) => {
    const xml = await getText(
      `https://np.tritondigital.com/public/nowplaying?mountName=${mount}&numberToFetch=1&eventType=track`,
      signal,
    );
    const title = property(xml, 'cue_title');
    if (!title) return null;
    const length = Number(property(xml, 'cue_time_duration'));
    const until = Number(property(xml, 'cue_time_start')) + length;
    if (length && Date.now() > until + LEFT_OVER) return null;
    return {
      title,
      artist: property(xml, 'track_artist_name'),
      cover: property(xml, 'track_cover_url') || undefined,
      until: length ? until : undefined,
    };
  };

/** `StreamTitle='Artist - Title';StreamUrl='…';`, padded with zeros. */
export function streamTitle(block: string): string {
  return /StreamTitle='(.*?)';(?:\s*Stream|\0|$)/s.exec(block)?.[1] ?? '';
}

/** Song titles come in UTF-8 or in what Windows used before it. */
function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** More than this between two titles is not a radio stream. */
const MAX_GAP = 64 * 1024;
const STREAM_REST = 20_000;

/**
 * The song written inside the sound itself, once every so many bytes. Only the piece up to the
 * first one is taken: a second or so of radio, and the connection ends there.
 */
const insideStream =
  (stream: string): Reader =>
  async (signal) => {
    const end = new AbortController();
    try {
      const response = await ask(stream, AbortSignal.any([signal, end.signal]), {
        'Icy-MetaData': '1',
      });
      const gap = Number(response.headers.get('icy-metaint'));
      if (!response.body || !(gap > 0 && gap <= MAX_GAP)) throw new Error('No titles inside');
      const reader = response.body.getReader();
      const start = new Uint8Array(gap + 1 + 255 * 16);
      for (let size = 0, needed = gap + 1; ; ) {
        const { done, value } = await reader.read();
        if (done) throw new Error('Ended early');
        const piece = value.subarray(0, start.length - size);
        start.set(piece, size);
        size += piece.length;
        if (size > gap) needed = gap + 1 + (start[gap] ?? 0) * 16;
        if (size < needed) continue;
        const song = splitTitle(streamTitle(decode(start.subarray(gap + 1, needed))));
        return song && { ...song, rest: STREAM_REST };
      }
    } finally {
      end.abort();
    }
  };

/** Shoutcast's own page about the stream. */
const shoutcast =
  (stream: URL): Reader =>
  async (signal) => {
    const { songtitle } = await getJson<{ songtitle?: string }>(
      `${stream.origin}/stats?sid=1&json=1`,
      signal,
    );
    return splitTitle(songtitle ?? '');
  };

/** Each server has its own way of telling. The first that works is the only one asked after. */
export function firstThatWorks(readers: Reader[]): Reader {
  let left = readers;
  return async (signal) => {
    const answered: Reader[] = [];
    let failure: unknown;
    for (const reader of left) {
      try {
        const song = await reader(signal);
        answered.push(reader);
        if (!song) continue;
        left = [reader];
        return song;
      } catch (error) {
        if (signal.aborted) throw error;
        failure ??= error;
      }
    }
    if (!answered.length) throw failure;
    // Whoever refused will refuse again.
    left = answered;
    return null;
  };
}

/** Zeno pushes each title the moment it changes, and the browser reconnects by itself. */
const zeno =
  (mount: string): Listener =>
  (signal, onSong) => {
    const source = new EventSource(`https://api.zeno.fm/mounts/metadata/subscribe/${mount}`);
    source.onmessage = ({ data }) => {
      try {
        const { streamTitle: title } = JSON.parse(data) as { streamTitle?: unknown };
        onSong(typeof title === 'string' ? splitTitle(title) : null);
      } catch {
        // Not a title: the one on screen stays.
      }
    };
    signal.addEventListener('abort', () => source.close(), { once: true });
  };

/** Who tells by itself, for the few that do. */
export function listenerFor({ stream }: Station): Listener | null {
  const mount = /^https:\/\/(?:stream|node)(?:-\d+)?\.zeno\.fm\/([\w-]+)/.exec(stream)?.[1];
  return mount ? zeno(mount) : null;
}

export function readerFor(station: Station): Reader | null {
  const { source, stream, homepage } = station;
  if (source === 'lautfm') return lautfm(station.id.replace(/^laut-/, ''));
  if (source === 'somafm') return somafm(station.id.replace(/^soma-/, ''));
  const slug = /radioking\.com\/radio\/([\w-]+)/.exec(homepage)?.[1];
  if (slug) return radioking(slug);
  const co = /^https:\/\/[\w-]+\.radio\.co\/(s[\da-f]{9})\//.exec(stream)?.[1];
  if (co) return radioco(co);
  const live = /^https:\/\/streaming\.live365\.com\/([\w-]+)/.exec(stream)?.[1];
  if (live) return live365(live);
  const mount =
    /\.streamtheworld\.com\/(?:api\/livestream-redirect\/)?(\w+?)(?:_SC)?(?:\.\w+)?(?:[/?;]|$)/i.exec(
      stream,
    )?.[1];
  if (mount) return triton(mount);
  if (station.hls || !station.secure) return null;
  const url = new URL(stream);
  return firstThatWorks([icecast(url), insideStream(stream), shoutcast(url)]);
}
