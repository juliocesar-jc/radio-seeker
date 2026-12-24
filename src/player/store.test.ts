import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Station } from '@/catalog/format';

const engine = {
  play: vi.fn(),
  stop: vi.fn(),
  setVolume: vi.fn(),
  fadeTo: vi.fn(async () => {}),
  cancelFade: vi.fn(),
  spectrum: vi.fn(),
  readable: () => true,
  ring: vi.fn(),
  prepare: vi.fn(),
};
type Events = { onPlaying: () => void; onFailure: (why: string) => void; onBlocked: () => void };
let events: Events;
vi.mock('./audio', () => ({
  createAudio: (given: Events) => {
    events = given;
    return engine;
  },
}));

const { usePlayer, headingOf, isActive } = await import('./store');
const { useLibrary } = await import('@/library/store');

const station = (id: string, source = 'lautfm') => ({ id, source, name: id }) as Station;
const [a, b, c] = [station('a'), station('b'), station('c')];
const player = () => usePlayer.getState();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 0, 1, 22) });
  usePlayer.setState(usePlayer.getInitialState());
  usePlayer.setState({ station: null, status: 'idle', queue: [], volume: 0.8, muted: false });
  useLibrary.setState({ recents: [] });
  vi.clearAllMocks();
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('window', new EventTarget());
});
afterEach(() => {
  player().setAlarm(null);
  player().sleepIn(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('player', () => {
  it('goes from connecting to playing, and says when it fails', () => {
    player().play(a, [a, b, c]);
    expect(player()).toMatchObject({ status: 'connecting', station: a });
    events.onPlaying();
    expect(player().status).toBe('playing');
    events.onFailure('offline');
    expect(player()).toMatchObject({ status: 'failed', failure: 'offline' });
    expect(isActive(player().status)).toBe(false);
  });

  it('returns with the network, unless the listener gave up', () => {
    vi.stubGlobal('navigator', { onLine: false });
    player().play(a);
    events.onFailure('offline');
    window.dispatchEvent(new Event('online'));
    expect(player().status).toBe('connecting');
    events.onFailure('offline');
    player().pause();
    window.dispatchEvent(new Event('online'));
    expect(player().status).toBe('paused');
  });

  it('goes round the queue in both directions', () => {
    player().play(a, [a, b, c]);
    player().skip(-1);
    expect(player()).toMatchObject({ station: c, heading: -1 });
    player().skip(1);
    expect(player()).toMatchObject({ station: a, heading: 1 });
  });

  it('knows which way the dial turned', () => {
    expect(headingOf([a, b, c], a, c)).toBe(1);
    expect(headingOf([a, b, c], c, a)).toBe(-1);
    expect(headingOf([a, b], null, a)).toBe(0);
    expect(headingOf([a, b], a, a)).toBe(0);
  });

  it('pauses the station on air and starts any other', () => {
    player().toggle(a, [a, b]);
    player().toggle(a);
    expect(player().status).toBe('paused');
    player().toggle(b);
    expect(player()).toMatchObject({ station: b, status: 'connecting' });
  });

  it('remembers only what was really listened to', () => {
    player().play(a);
    events.onPlaying();
    vi.advanceTimersByTime(4000);
    player().play(b);
    vi.advanceTimersByTime(6000);
    expect(useLibrary.getState().recents).toEqual([]);
    events.onPlaying();
    vi.advanceTimersByTime(6000);
    expect(useLibrary.getState().recents.map((s) => s.id)).toEqual(['b']);
  });

  it('reports a listen to Radio Browser and to nobody else', () => {
    const fetcher = vi.fn(async () => ({}));
    vi.stubGlobal('fetch', fetcher);
    player().play(a);
    events.onPlaying();
    vi.advanceTimersByTime(20_000);
    expect(fetcher).not.toHaveBeenCalled();
    player().play(station('uuid', 'radio-browser'));
    events.onPlaying();
    vi.advanceTimersByTime(20_000);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('comes back audible after being muted at zero', () => {
    player().setVolume(0);
    player().toggleMute();
    player().toggleMute();
    expect(player()).toMatchObject({ muted: false, volume: 0.5 });
  });
});

describe('sleep timer', () => {
  it('fades and then stops', async () => {
    player().play(a);
    player().sleepIn(15);
    await vi.advanceTimersByTimeAsync(14 * 60_000);
    expect(engine.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(engine.fadeTo).toHaveBeenCalledWith(0, 12);
    expect(player()).toMatchObject({ status: 'paused', sleepAt: null });
  });

  it('can be called off, even during the fade', async () => {
    let finish = () => {};
    engine.fadeTo.mockImplementationOnce(() => new Promise<void>((done) => (finish = done)));
    player().play(a);
    player().sleepIn(15);
    await vi.advanceTimersByTimeAsync(15 * 60_000);
    player().sleepIn(null);
    finish();
    await vi.advanceTimersByTimeAsync(10);
    expect(player().status).toBe('connecting');
  });
});

describe('alarm', () => {
  it('wakes with its own station, rising slowly', async () => {
    player().play(b);
    player().pause();
    player().setAlarm({ at: Date.now() + 60_000, station: a });
    await vi.advanceTimersByTimeAsync(50_000);
    expect(player().status).toBe('paused');
    await vi.advanceTimersByTimeAsync(15_000);
    expect(player()).toMatchObject({ station: a, status: 'connecting', alarm: null });
    expect(engine.fadeTo).toHaveBeenCalledWith(1, 60);
  });

  it('is heard even when the player was left silent', async () => {
    player().play(a);
    player().setVolume(0);
    player().toggleMute();
    player().pause();
    player().setAlarm({ at: Date.now() + 1000, station: a });
    await vi.advanceTimersByTimeAsync(6000);
    expect(player()).toMatchObject({ muted: false, volume: 0.7 });
    expect(engine.setVolume).toHaveBeenLastCalledWith(0.7);
  });

  it('tries another station and then a bell, until something sounds', async () => {
    player().play(a, [a, b]);
    player().setAlarm({ at: Date.now() + 1000, station: a });
    await vi.advanceTimersByTimeAsync(6000);
    expect(player().station).toBe(a);
    // Silence, with no error to warn about it.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(player().station).toBe(b);
    expect(engine.ring).not.toHaveBeenCalledWith(true);
    events.onFailure('offline');
    expect(engine.ring).toHaveBeenLastCalledWith(true);
    // A failure later on does not stop the bell. Someone awake does.
    events.onFailure('offline');
    expect(engine.ring).toHaveBeenLastCalledWith(true);
    player().pause();
    expect(engine.ring).toHaveBeenLastCalledWith(false);
  });

  it('needs no other way once there is music', async () => {
    player().play(a, [a, b]);
    player().setAlarm({ at: Date.now() + 1000, station: a });
    await vi.advanceTimersByTimeAsync(6000);
    events.onPlaying();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(player().station).toBe(a);
    expect(engine.ring).not.toHaveBeenCalledWith(true);
  });

  it('stays quiet when turned off, or when the morning is gone', async () => {
    player().setAlarm({ at: Date.now() + 60_000, station: a });
    player().setAlarm(null);
    await vi.advanceTimersByTimeAsync(120_000);
    player().setAlarm({ at: Date.now() - 2 * 3_600_000, station: a });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(engine.play).not.toHaveBeenCalled();
    expect(player().alarm).toBeNull();
  });
});
