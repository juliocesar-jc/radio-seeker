import { afterEach, describe, expect, it, vi } from 'vitest';
import { followSongs, napFor, safeTrack } from './now-playing';
import { type Reader, splitTitle } from './song-sources';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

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

describe('when to ask again', () => {
  it('right after the song ends, but never too late', () => {
    expect(napFor({}, 0)).toBe(10_000);
    expect(napFor({ rest: 20_000 }, 0)).toBe(20_000);
    expect(napFor({ until: 8000 }, 1000)).toBe(8500);
    expect(napFor({ until: 600_000 }, 0)).toBe(30_000);
    expect(napFor({ until: 1000 }, 5000)).toBe(5000);
  });

  const follow = (read: Reader) => {
    vi.useFakeTimers();
    const page = Object.assign(new EventTarget(), { hidden: false });
    vi.stubGlobal('document', page);
    vi.stubGlobal('window', new EventTarget());
    const controller = new AbortController();
    const songs: (string | undefined)[] = [];
    followSongs({ listen: null, read }, controller.signal, (track) => songs.push(track?.title));
    return { songs, page, stop: () => controller.abort() };
  };

  it('a server that failed for a while is asked again', async () => {
    let asked = 0;
    const { songs, stop } = follow(async () => {
      asked++;
      if (asked > 1 && asked < 6) throw new Error('down');
      return { title: `song ${asked}`, artist: '' };
    });
    await vi.advanceTimersByTimeAsync(400_000);
    expect(songs[0]).toBe('song 1');
    expect(songs[1]).toBe('song 6');
    const before = asked;
    stop();
    await vi.advanceTimersByTimeAsync(400_000);
    expect(asked).toBe(before);
  });

  it('a server that never answered is left alone, until someone comes back', async () => {
    let asked = 0;
    const { page, stop } = follow(async () => {
      asked++;
      throw new Error('no');
    });
    await vi.advanceTimersByTimeAsync(600_000);
    expect(asked).toBe(2);
    page.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toBe(3);
    stop();
  });
});
