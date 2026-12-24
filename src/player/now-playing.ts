import { useEffect, useState } from 'react';
import type { Station } from '@/catalog/format';
import { httpUrl } from '@/catalog/urls';
import { type Answer, type Listener, listenerFor, type Reader, readerFor } from './song-sources';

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

/** For the stations that do not say when the song ends. */
const POLL = 10_000;
/** A song can be cut short, so nobody waits for its end longer than this. */
const MAX_NAP = 30_000;
/** What the server takes to know about the next song. */
const TURN = 1500;
/** The song should have ended and is still there. */
const OVERTIME = 5000;
const SLOWEST = 120_000;
/** Refusals in a row, without a single answer, before taking it as a no. */
const PATIENCE = 2;

/** How long until asking again. */
export function napFor({ until, rest = POLL }: Pick<Answer, 'until' | 'rest'>, now: number) {
  if (!until) return rest;
  const left = until - now;
  return left > 0 ? Math.min(MAX_NAP, left + TURN) : OVERTIME;
}

/**
 * Keeps asking what is on air: right after each song ends, when that is known, and as soon as
 * someone comes back to the page. A server that already answered once is never given up on.
 */
export function followSongs(
  { listen, read }: { listen: Listener | null; read: Reader | null },
  signal: AbortSignal,
  onSong: (track: Track | null) => void,
) {
  if (listen) return listen(signal, (song) => onSong(safeTrack(song)));
  if (!read) return;
  let timer: ReturnType<typeof setTimeout>;
  let failures = 0;
  let known = false;
  let asking = false;
  const poll = async () => {
    if (asking || signal.aborted) return;
    clearTimeout(timer);
    asking = true;
    let nap = POLL;
    try {
      const song = await read(signal);
      if (signal.aborted) return;
      known = true;
      failures = 0;
      nap = napFor(song ?? {}, Date.now());
      onSong(safeTrack(song));
    } catch {
      failures++;
      nap = Math.min(SLOWEST, POLL * 2 ** (failures - 1));
    } finally {
      asking = false;
    }
    if (signal.aborted || (!known && failures >= PATIENCE)) return;
    timer = setTimeout(poll, nap);
  };
  // Timers sleep with the tab, and so does the network.
  const wake = () => {
    if (!document.hidden) void poll();
  };
  document.addEventListener('visibilitychange', wake, { signal });
  window.addEventListener('online', wake, { signal });
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  void poll();
}

const same = (a: Track | null, b: Track | null) =>
  a === b || (a?.title === b?.title && a?.artist === b?.artist && a?.cover === b?.cover);

/** Track on air right now, for the stations that publish it. */
export function useNowPlaying(station: Station | null, active: boolean): Track | null {
  const [state, setState] = useState<{ id: string; track: Track | null } | null>(null);

  useEffect(() => {
    if (!station || !active) return;
    const controller = new AbortController();
    followSongs(
      { listen: listenerFor(station), read: readerFor(station) },
      controller.signal,
      (track) =>
        setState((now) =>
          now?.id === station.id && same(now.track, track) ? now : { id: station.id, track },
        ),
    );
    return () => controller.abort();
  }, [station, active]);

  return active && state?.id === station?.id ? (state?.track ?? null) : null;
}
