import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Station } from '@/catalog/format';
import { readerFor, safeTrack, splitTitle } from './now-playing';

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

describe('what stations say is on air', () => {
  it('only lets plain, short text in', () => {
    expect(safeTrack({ title: { toString: 'x' }, artist: 'a' })).toBeNull();
    expect(safeTrack({ title: ['<b>'], artist: 'a' })).toBeNull();
    expect(safeTrack(null)).toBeNull();
    for (const title of ['www.radioswissjazz.ch', 'https://a.example/x', 'jazz24.org'])
      expect(safeTrack({ title, artist: '' })).toBeNull();
    expect(safeTrack({ title: 'www.radioswissjazz.ch', artist: 'Radio Swiss Jazz' })).toBeNull();
    expect(safeTrack({ title: 'Mr.Brightside', artist: '' })).not.toBeNull();
    expect(safeTrack({ title: 'Amor.com', artist: 'Banda' })).not.toBeNull();
    expect(safeTrack({ title: ' 1999 ', artist: { name: 'x' } })).toMatchObject({
      title: '1999',
      artist: '',
    });
    expect(safeTrack({ title: 'x'.repeat(5000) })?.title).toHaveLength(200);
  });

  it('only accepts covers from a public https address', () => {
    const cover = (value: unknown) => safeTrack({ title: 't', cover: value })?.cover;
    expect(cover('https://img.example/a.jpg')).toBe('https://img.example/a.jpg');
    for (const bad of [
      'javascript:alert(1)',
      'data:image/svg+xml,x',
      'http://img.example/a',
      'https://192.168.0.1/a',
      7,
    ])
      expect(cover(bad)).toBeUndefined();
  });

  it('separates artist from title', () => {
    expect(splitTitle('Elis - Águas - ao vivo')).toEqual({
      artist: 'Elis',
      title: 'Águas - ao vivo',
    });
    expect(splitTitle('Jingle')).toEqual({ artist: '', title: 'Jingle' });
    for (const nothing of ['', ' ', '-', 'Unknown', 'NO TITLE'])
      expect(splitTitle(nothing)).toBeNull();
  });
});

describe('where each station is asked', () => {
  it('laut.fm, and stays silent between songs', async () => {
    const fetcher = answer({ type: 'song', title: 'T', artist: { name: 'A' } });
    expect(await read({ source: 'lautfm', id: 'laut-eins' })).toEqual({ title: 'T', artist: 'A' });
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.laut.fm/station/eins/current_song');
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
});
