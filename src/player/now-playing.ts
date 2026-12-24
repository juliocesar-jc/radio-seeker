import { useEffect, useState } from 'react';
import type { Station } from '@/catalog/format';
import { httpUrl } from '@/catalog/urls';

export interface Track {
  title: string;
  artist: string;
  cover?: string;
}

const MAX_TEXT = 200;

const text = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value).trim().slice(0, MAX_TEXT)
    : '';

/** Many stations announce their own site between songs. */
const isAddress = (title: string, artist: string) =>
  /^(https?:\/\/|www\.)\S+$/i.test(title) ||
  // With an artist, it may well be a song.
  (!artist && /^[\w-]+(\.[\w-]+)*\.(com|net|org|fm)$/i.test(title));

/** Anyone can run a station, and this comes straight from their server: only plain text gets in. */
export function safeTrack(value: unknown): Track | null {
  const { title, artist, cover } = (value ?? {}) as Record<string, unknown>;
  if (!text(title) || isAddress(text(title), text(artist))) return null;
  const image = typeof cover === 'string' ? httpUrl(cover) : '';
  return {
    title: text(title),
    artist: text(artist),
    cover: image.startsWith('https:') ? image : undefined,
  };
}

type Reader = (signal: AbortSignal) => Promise<Track | null>;

const MAX_WAIT = 8000;
const MAX_BYTES = 512 * 1024;

/** The server on the other side is a stranger: it gets little time and little room. */
export async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(MAX_WAIT)]),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let body = '';
  for (let size = 0; ; ) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(body + decoder.decode()) as T;
    size += value.length;
    if (size > MAX_BYTES) {
      void reader.cancel();
      throw new Error('Too much to be a song');
    }
    body += decoder.decode(value, { stream: true });
  }
}

const lautfm =
  (name: string): Reader =>
  async (signal) => {
    const song = await getJson<{ title: string; artist?: { name: string }; type: string }>(
      `https://api.laut.fm/station/${encodeURIComponent(name)}/current_song`,
      signal,
    );
    return song.type === 'song' ? { title: song.title, artist: song.artist?.name ?? '' } : null;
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
    getJson<Track>(
      `https://api.radioking.io/widget/radio/${encodeURIComponent(slug)}/track/current`,
      signal,
    ).then(({ title, artist, cover }) => ({ title, artist, cover }));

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
    }>(`${stream.origin}/status-json.xsl`, signal);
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

export function readerFor(station: Station): Reader | null {
  if (station.source === 'lautfm') return lautfm(station.id.replace(/^laut-/, ''));
  if (station.source === 'somafm') return somafm(station.id.replace(/^soma-/, ''));
  const slug = /radioking\.com\/radio\/([\w-]+)/.exec(station.homepage)?.[1];
  if (slug) return radioking(slug);
  if (station.hls || !station.secure) return null;
  return icecast(new URL(station.stream));
}

const POLL = 20_000;

/** Track on air right now, for the stations that publish it. */
export function useNowPlaying(station: Station | null, active: boolean): Track | null {
  const [state, setState] = useState<{ id: string; track: Track | null } | null>(null);

  useEffect(() => {
    const read = station && active ? readerFor(station) : null;
    if (!station || !read) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    const poll = async () => {
      try {
        const track = safeTrack(await read(controller.signal));
        failures = 0;
        setState({ id: station.id, track });
      } catch {
        if (controller.signal.aborted) return;
        failures++;
      }
      // Two misses in a row: this server does not share its titles.
      if (failures < 2 && !controller.signal.aborted) timer = setTimeout(poll, POLL);
    };
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [station, active]);

  return active && state?.id === station?.id ? (state?.track ?? null) : null;
}
