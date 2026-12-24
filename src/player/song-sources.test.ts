import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Station } from '@/catalog/format';
import { listenerFor, readerFor } from './song-sources';

const station = (changes: Partial<Station>) =>
  ({
    id: 'x',
    source: 'radio-browser',
    homepage: '',
    stream: 'https://radio.example/live',
    secure: true,
    hls: false,
    ...changes,
  }) as Station;

const answer = (body: unknown, ok = true) => {
  const fetcher = vi.fn(
    async (_url: string) => new Response(JSON.stringify(body), { status: ok ? 200 : 500 }),
  );
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
};
const read = (changes: Partial<Station>) =>
  readerFor(station(changes))?.(new AbortController().signal);

afterEach(() => vi.unstubAllGlobals());

describe('where each station is asked', () => {
  it('laut.fm, and stays silent between songs', async () => {
    const fetcher = answer({ type: 'song', title: 'T', artist: { name: 'A' } });
    expect(await read({ source: 'lautfm', id: 'laut-eins' })).toEqual({ title: 'T', artist: 'A' });
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.laut.fm/station/eins/current_song');
    answer({ type: 'song', title: 'T', ends_at: '2026-12-24 19:50:25 +0100' });
    expect((await read({ source: 'lautfm', id: 'laut-eins' }))?.until).toBe(
      Date.UTC(2026, 11, 24, 18, 50, 25),
    );
    answer({ type: 'ad', title: 'Buy' });
    expect(await read({ source: 'lautfm', id: 'laut-eins' })).toBeNull();
  });

  it('SomaFM and RadioKing', async () => {
    const soma = answer({ songs: [{ title: 'T', artist: 'A', albumArt: '' }] });
    expect(await read({ source: 'somafm', id: 'soma-groove' })).toEqual({
      title: 'T',
      artist: 'A',
    });
    expect(soma.mock.calls[0]?.[0]).toContain('/songs/groove.json');
    answer({ songs: [] });
    expect(await read({ source: 'somafm', id: 'soma-groove' })).toBeNull();
    const king = answer({ title: 'T', artist: 'A', cover: 'https://c.example/1', extra: 1 });
    await read({ homepage: 'https://www.radioking.com/radio/my-radio' });
    expect(king.mock.calls[0]?.[0]).toContain('/radio/my-radio/track/current');
  });

  it('the mount of an Icecast server, never its neighbour', async () => {
    const mounts = [
      { listenurl: 'http://radio.example:8000/other', title: 'Wrong' },
      { listenurl: 'nonsense', title: 'Broken' },
      { listenurl: 'http://radio.example:8000/live', title: 'A - T' },
    ];
    answer({ icestats: { source: mounts } });
    expect(await read({})).toEqual({ artist: 'A', title: 'T' });
    answer({ icestats: { source: mounts[0] } });
    expect(await read({})).toBeNull();
    answer({ icestats: {} });
    expect(await read({})).toBeNull();
  });

  it('gives up on a server that never stops talking', async () => {
    let sent = 0;
    const endless = new ReadableStream({
      pull(controller) {
        sent++;
        controller.enqueue(new Uint8Array(64 * 1024).fill(32));
      },
    });
    vi.stubGlobal('fetch', async () => new Response(endless));
    await expect(read({})).rejects.toThrow('Too much');
    expect(sent).toBeLessThan(20);
  });

  it('nobody, for HLS and insecure streams; errors are errors', async () => {
    expect(readerFor(station({ hls: true }))).toBeNull();
    expect(readerFor(station({ secure: false }))).toBeNull();
    answer({}, false);
    await expect(read({})).rejects.toThrow('HTTP 500');
  });

  it('the networks that have a page of their own', async () => {
    const co = answer({ current_track: { title: 'A - T', artwork_url_large: 'https://c/1' } });
    expect(await read({ stream: 'https://s5.radio.co/s811a138c3/listen' })).toMatchObject({
      title: 'T',
      artist: 'A',
      cover: 'https://c/1',
    });
    expect(co.mock.calls[0]?.[0]).toBe('https://public.radio.co/stations/s811a138c3/status');
    answer({
      'current-track': { title: 'T', artist: 'A', end: '2026-12-24 18:54:16.472+00:00' },
    });
    expect((await read({ stream: 'https://streaming.live365.com/a31334' }))?.until).toBe(
      Date.UTC(2026, 11, 24, 18, 54, 16),
    );
  });

  it('Triton, unless the song ended long ago', async () => {
    const song = (start: number) =>
      `<x><property name="cue_time_duration"><![CDATA[180000]]></property><property name="cue_time_start"><![CDATA[${start}]]></property><property name="cue_title"><![CDATA[Ex Amor & Eu]]></property><property name="track_artist_name"><![CDATA[Los Tinos]]></property></x>`;
    const stream =
      'https://playerservices.streamtheworld.com/api/livestream-redirect/SAM03AAC384_SC';
    const now = Date.now();
    const fetcher = vi.fn(async (_url: string) => new Response(song(now - 1000)));
    vi.stubGlobal('fetch', fetcher);
    expect(await read({ stream })).toMatchObject({
      title: 'Ex Amor & Eu',
      artist: 'Los Tinos',
      until: now + 179_000,
    });
    expect(fetcher.mock.calls[0]?.[0]).toContain('mountName=SAM03AAC384&');
    vi.stubGlobal('fetch', async () => new Response(song(now - 3_600_000)));
    expect(await read({ stream })).toBeNull();
  });

  it('the stream itself, when the server has no page about it', async () => {
    const sound = (title: Uint8Array) => {
      const block = new Uint8Array(Math.ceil(title.length / 16) * 16);
      block.set(title);
      return new Uint8Array([...new Uint8Array(100).fill(7), block.length / 16, ...block, 9, 9]);
    };
    const serve = (title: Uint8Array) =>
      vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
        new Headers(init?.headers).has('icy-metadata')
          ? new Response(
              new ReadableStream({
                start(controller) {
                  // In pieces that fall anywhere.
                  const all = sound(title);
                  for (let i = 0; i < all.length; i += 37) controller.enqueue(all.slice(i, i + 37));
                },
              }),
              { headers: { 'icy-metaint': '100' } },
            )
          : new Response('', { status: url.includes('status') ? 404 : 500 }),
      );
    serve(new TextEncoder().encode("StreamTitle='Elis - Don't, Águas';StreamUrl='';"));
    expect(await read({})).toMatchObject({ artist: 'Elis', title: "Don't, Águas", rest: 20_000 });
    serve(Uint8Array.from("StreamTitle='Tom - Coração';", (c) => c.charCodeAt(0)));
    expect(await read({})).toMatchObject({ title: 'Coração' });
  });

  it('Zeno tells by itself, and closes with the station', () => {
    const opened: { url: string; closed: boolean; onmessage?: (e: { data: string }) => void }[] =
      [];
    vi.stubGlobal(
      'EventSource',
      class {
        closed = false;
        onmessage?: (e: { data: string }) => void;
        url: string;
        constructor(url: string) {
          this.url = url;
          opened.push(this);
        }
        close() {
          this.closed = true;
        }
      },
    );
    const songs: unknown[] = [];
    const controller = new AbortController();
    listenerFor(station({ stream: 'https://stream.zeno.fm/g4dht0cqz7zuv.acc' }))?.(
      controller.signal,
      (song) => songs.push(song),
    );
    expect(opened[0]?.url).toMatch(/subscribe\/g4dht0cqz7zuv$/);
    opened[0]?.onmessage?.({ data: '{"streamTitle":"A - T"}' });
    opened[0]?.onmessage?.({ data: 'nonsense' });
    opened[0]?.onmessage?.({ data: '{"streamTitle":""}' });
    expect(songs).toEqual([{ artist: 'A', title: 'T' }, null]);
    controller.abort();
    expect(opened[0]?.closed).toBe(true);
    expect(listenerFor(station({}))).toBeNull();
  });
});
