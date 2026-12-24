import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Station } from '@/catalog/format';

/** What a server does with each request, in order; the last answer repeats. */
let answers: ('playing' | 'error' | 'silence' | 'NotAllowedError')[] = [];
let requests: { url: string; cors: boolean }[] = [];

class FakeAudio extends EventTarget {
  static all: FakeAudio[] = [];
  src = '';
  volume = 1;
  paused = true;
  crossOrigin: string | null = null;
  constructor() {
    super();
    FakeAudio.all.push(this);
  }
  canPlayType = () => '';
  load() {}
  pause() {
    this.paused = true;
  }
  removeAttribute() {
    this.src = '';
  }
  async play() {
    requests.push({ url: this.src, cors: this.crossOrigin !== null });
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer === 'NotAllowedError') throw Object.assign(new Error(), { name: answer });
    if (answer !== 'silence') setTimeout(() => this.say(answer ?? 'error'));
  }
  say(type: string) {
    if (type === 'playing') this.paused = false;
    this.dispatchEvent(new Event(type));
  }
}

const param = () => ({ value: 0, setTargetAtTime: () => {} });
const fakeNode = () => ({
  connect: (node: unknown) => node,
  getFloatTimeDomainData: () => {},
  ...Object.fromEntries(
    ['frequency', 'Q', 'gain', 'threshold', 'knee', 'ratio', 'attack', 'release'].map((name) => [
      name,
      param(),
    ]),
  ),
});

class FakeContext {
  state = 'running';
  destination = {};
  createAnalyser = () => fakeNode();
  createMediaElementSource = () => fakeNode();
  createBiquadFilter = () => fakeNode();
  createGain = () => fakeNode();
  createDynamicsCompressor = () => fakeNode();
}

/** hls.js arrives when the test says so, like a file on a slow network. */
const hls = { arrive: () => {}, attached: [] as string[], destroyed: 0 };
vi.mock('hls.js', async () => {
  await new Promise<void>((resolve) => {
    hls.arrive = resolve;
  });
  class FakeHls {
    static isSupported = () => true;
    static Events = { ERROR: 'error', MANIFEST_PARSED: 'parsed' };
    on() {}
    loadSource(url: string) {
      hls.attached.push(url);
    }
    attachMedia() {}
    destroy() {
      hls.destroyed++;
    }
  }
  return { default: FakeHls };
});

const page = { protocol: 'https:' };
vi.stubGlobal('navigator', { userAgent: 'test', platform: 'test', maxTouchPoints: 0 });
const { createAudio } = await import('./audio');

const station = (stream = 'https://a.example/live') => ({ id: 'a', stream, hls: false }) as Station;
const events = { onPlaying: vi.fn(), onBuffering: vi.fn(), onFailure: vi.fn(), onBlocked: vi.fn() };
const onAir = () => FakeAudio.all.find((a) => a.src) as FakeAudio;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('location', page);
  page.protocol = 'https:';
  FakeAudio.all = [];
  requests = [];
  vi.clearAllMocks();
});
afterEach(() => vi.useRealTimers());

describe('connecting', () => {
  it('plays, reading the sound when the station allows it', async () => {
    answers = ['playing'];
    void createAudio(events).play(station());
    await wait(10);
    expect(events.onPlaying).toHaveBeenCalledOnce();
    expect(requests).toEqual([{ url: 'https://a.example/live', cors: true }]);
  });

  it('falls back to plain playback, and remembers who refuses', async () => {
    answers = ['error', 'playing'];
    const audio = createAudio(events);
    void audio.play(station());
    await wait(10);
    expect(requests.map((r) => r.cors)).toEqual([true, false]);
    void audio.play(station());
    await wait(10);
    expect(requests.map((r) => r.cors)).toEqual([true, false, false]);
    expect(events.onPlaying).toHaveBeenCalledTimes(2);
  });

  it('gives up on a silent server', async () => {
    answers = ['silence'];
    void createAudio(events).play(station());
    await wait(15_000);
    expect(events.onFailure).toHaveBeenCalledWith('timeout');
  });

  it('waits for a gesture when the browser asks for one', async () => {
    answers = ['NotAllowedError'];
    void createAudio(events).play(station());
    await wait(10);
    expect(events.onBlocked).toHaveBeenCalledOnce();
    expect(events.onFailure).not.toHaveBeenCalled();
  });

  it('tries https for a plain address, and names the reason when it fails', async () => {
    answers = ['error'];
    void createAudio(events).play(station('http://a.example/live'));
    await wait(10);
    expect(requests.every((r) => r.url.startsWith('https:'))).toBe(true);
    expect(events.onFailure).toHaveBeenCalledWith('insecure');
  });

  it('says nothing about a station that was replaced or stopped', async () => {
    answers = ['silence', 'playing'];
    const audio = createAudio(events);
    void audio.play(station());
    await wait(5);
    void audio.play(station('https://b.example/live'));
    await wait(20_000);
    expect(events.onPlaying).toHaveBeenCalledOnce();
    expect(events.onFailure).not.toHaveBeenCalled();
    audio.stop();
    expect(onAir()).toBeUndefined();
  });
});

describe('a station that needs hls.js', () => {
  it('does not come back after another one was picked', async () => {
    vi.useRealTimers();
    answers = ['playing'];
    const audio = createAudio(events);
    void audio.play({ ...station('https://a.example/live.m3u8'), hls: true });
    await new Promise((resolve) => setTimeout(resolve, 20));
    void audio.play(station('https://b.example/live'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    hls.arrive();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(hls.attached).toEqual([]);
    expect(onAir().src).toBe('https://b.example/live');
    expect(events.onPlaying).toHaveBeenCalledOnce();
    expect(events.onFailure).not.toHaveBeenCalled();
  });
});

describe('when a live stream drops', () => {
  const start = async (...later: typeof answers) => {
    answers = ['playing', ...later];
    const audio = createAudio(events);
    void audio.play(station());
    await wait(10);
    vi.clearAllMocks();
    return audio;
  };

  it('keeps trying through a network that takes seconds to return', async () => {
    await start('error', 'error', 'playing');
    onAir().say('error');
    await wait(800);
    expect(events.onFailure).not.toHaveBeenCalled();
    await wait(5000);
    expect(events.onPlaying).toHaveBeenCalledOnce();
    expect(requests).toHaveLength(4);
  });

  it('admits it is over after a few tries', async () => {
    await start('error');
    onAir().say('ended');
    await wait(30_000);
    expect(requests).toHaveLength(5);
    expect(events.onFailure).toHaveBeenCalledExactlyOnceWith('offline');
  });

  it('reconnects when the sound stalls for too long, not on a hiccup', async () => {
    await start('playing');
    onAir().say('waiting');
    await wait(3000);
    onAir().say('playing');
    await wait(20_000);
    expect(requests).toHaveLength(1);
    onAir().say('waiting');
    await wait(16_000);
    expect(requests).toHaveLength(2);
  });

  it('stops trying when the listener stops', async () => {
    const audio = await start('error');
    onAir().say('error');
    await wait(100);
    audio.stop();
    await wait(30_000);
    expect(requests).toHaveLength(1);
    expect(events.onFailure).not.toHaveBeenCalled();
  });
});

describe('volume', () => {
  it('follows the ear, and fades down and up', async () => {
    const audio = createAudio(events);
    const level = () => FakeAudio.all[0]?.volume ?? -1;
    audio.setVolume(0.5);
    expect(level()).toBeCloseTo(0.25);
    void audio.fadeTo(0, 10);
    await wait(5000);
    expect(level()).toBeCloseTo(0.125, 1);
    await wait(6000);
    expect(level()).toBe(0);
    void audio.fadeTo(1, 10);
    expect(level()).toBe(0);
    await wait(11_000);
    expect(level()).toBeCloseTo(0.25);
    void audio.fadeTo(0, 10);
    await wait(5000);
    audio.cancelFade();
    expect(level()).toBeCloseTo(0.25);
  });
});
