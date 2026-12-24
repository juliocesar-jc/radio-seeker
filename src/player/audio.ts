import type { Station } from '@/catalog/format';

export type AudioFailure = 'offline' | 'timeout' | 'insecure' | 'unsupported';

export interface AudioEvents {
  onPlaying: () => void;
  onBuffering: () => void;
  onFailure: (reason: AudioFailure) => void;
  /** The browser refused to start without a user gesture. */
  onBlocked: () => void;
}

const CONNECT_TIMEOUT = 14_000;
const MAX_RECONNECTS = 3;
const HEALTHY_AFTER = 60_000;

/** iOS suspends Web Audio when the screen locks, which would stop the radio. */
const isIos =
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isHls = (station: Station) => station.hls || /\.m3u8(\?|$)/i.test(station.stream);

/**
 * Plays one live stream at a time.
 *
 * Reading the spectrum requires the stream to allow cross-origin access, and an element wired to
 * Web Audio without that permission outputs silence. So there are two elements: the first try goes
 * through the analyser, and stations that refuse fall back to the plain one.
 */
export function createAudio(events: AudioEvents) {
  const plain = new Audio();
  const analysed = new Audio();
  plain.preload = 'none';
  analysed.preload = 'none';
  analysed.crossOrigin = 'anonymous';

  let context: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let noise: { gain: GainNode; filter: BiquadFilterNode } | null = null;

  let active: HTMLAudioElement = plain;
  let session = 0;
  let teardown: (() => void) | null = null;
  let volume = 1;
  let fade = 1;
  let fading = 0;
  const refusesCors = new Set<string>();

  const applyVolume = () => {
    // Perceived loudness is closer to the square of the slider position.
    const level = volume ** 2 * fade;
    plain.volume = level;
    analysed.volume = level;
  };

  /** Must be reached from a user gesture the first time. */
  function getContext(): AudioContext | null {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return context;
    }
    try {
      context = new AudioContext({ latencyHint: 'playback' });
      return context;
    } catch {
      return null;
    }
  }

  function wireAnalyser(): boolean {
    if (isIos) return false;
    const ctx = getContext();
    if (!ctx) return false;
    if (!analyser) {
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
      ctx.createMediaElementSource(analysed).connect(analyser).connect(ctx.destination);
    }
    return true;
  }

  function release() {
    teardown?.();
    teardown = null;
    for (const element of [plain, analysed]) {
      element.pause();
      // Detaching the source is the only way to stop downloading a live stream.
      element.removeAttribute('src');
      element.load();
    }
  }

  /** Resolves once sound is coming out, rejects with the reason otherwise. */
  function connect(element: HTMLAudioElement, url: string, hls: boolean): Promise<void> {
    return new Promise((resolve, reject) => {
      const cleanups: (() => void)[] = [];
      const listen = (type: string, handler: () => void) => {
        element.addEventListener(type, handler);
        cleanups.push(() => element.removeEventListener(type, handler));
      };
      const settle = (finish: () => void) => {
        for (const cleanup of cleanups) cleanup();
        finish();
      };
      const fail = (reason: AudioFailure) => settle(() => reject(reason));

      const timer = setTimeout(() => fail('timeout'), CONNECT_TIMEOUT);
      cleanups.push(() => clearTimeout(timer));
      listen('playing', () => settle(resolve));
      listen('error', () => fail('offline'));

      const play = () =>
        element.play().catch((error: DOMException) => {
          if (error.name === 'NotAllowedError') settle(() => reject('blocked'));
          else if (error.name === 'NotSupportedError') fail('offline');
          // AbortError: replaced by a newer request, nothing to report.
        });

      if (hls && !element.canPlayType('application/vnd.apple.mpegurl')) {
        void import('hls.js').then(
          ({ default: Hls }) => {
            if (!Hls.isSupported()) return fail('unsupported');
            const player = new Hls({ lowLatencyMode: false, backBufferLength: 30 });
            teardown = () => player.destroy();
            player.on(Hls.Events.ERROR, (_, data) => {
              if (data.fatal) fail('offline');
            });
            player.on(Hls.Events.MANIFEST_PARSED, play);
            player.loadSource(url);
            player.attachMedia(element);
          },
          () => fail('offline'),
        );
        return;
      }
      element.src = url;
      void play();
    });
  }

  async function play(station: Station) {
    const current = ++session;
    release();
    // A station picked during the final fade of the sleep timer still goes to sleep.
    applyVolume();

    const hls = isHls(station);
    const blockedByBrowser = location.protocol === 'https:' && station.stream.startsWith('http:');
    // Some hosts answer over HTTPS even though the directory lists the plain address.
    const url = blockedByBrowser ? station.stream.replace(/^http:/, 'https:') : station.stream;
    const host = new URL(url).host;

    const attempts: HTMLAudioElement[] = [];
    if (!refusesCors.has(host) && wireAnalyser()) attempts.push(analysed);
    attempts.push(plain);

    let reason: AudioFailure | 'blocked' = 'offline';
    for (const element of attempts) {
      try {
        active = element;
        await connect(element, url, hls);
        if (current !== session) return;
        watch(station, element, current);
        events.onPlaying();
        return;
      } catch (error) {
        if (current !== session) return;
        reason = error as AudioFailure | 'blocked';
        release();
        if (reason === 'blocked') return events.onBlocked();
        if (reason === 'timeout') break;
        if (element === analysed) refusesCors.add(host);
      }
    }
    events.onFailure(blockedByBrowser ? 'insecure' : reason);
  }

  /** Live streams drop. Reconnect quietly a few times before giving up. */
  function watch(station: Station, element: HTMLAudioElement, current: number, reconnects = 0) {
    const controller = new AbortController();
    const { signal } = controller;
    const stopHls = teardown;
    const healthySince = performance.now();
    let stalled: ReturnType<typeof setTimeout> | undefined;
    teardown = () => {
      controller.abort();
      clearTimeout(stalled);
      stopHls?.();
    };

    const reconnect = async () => {
      if (current !== session || signal.aborted) return;
      controller.abort();
      clearTimeout(stalled);
      // A drop after a long healthy stretch is a new problem, not the same one again.
      if (performance.now() - healthySince > HEALTHY_AFTER) reconnects = 0;
      if (reconnects >= MAX_RECONNECTS) {
        release();
        return events.onFailure('offline');
      }
      events.onBuffering();
      stopHls?.();
      teardown = null;
      await new Promise((resolve) => setTimeout(resolve, 700 * 2 ** reconnects));
      if (current !== session) return;
      const url =
        location.protocol === 'https:'
          ? station.stream.replace(/^http:/, 'https:')
          : station.stream;
      try {
        await connect(element, url, isHls(station));
        if (current !== session) return;
        events.onPlaying();
        watch(station, element, current, reconnects + 1);
      } catch {
        if (current === session) watchFailed();
      }
    };
    const watchFailed = () => {
      release();
      events.onFailure('offline');
    };

    element.addEventListener('ended', reconnect, { signal });
    element.addEventListener('error', reconnect, { signal });
    element.addEventListener(
      'waiting',
      () => {
        events.onBuffering();
        clearTimeout(stalled);
        stalled = setTimeout(reconnect, CONNECT_TIMEOUT);
      },
      { signal },
    );
    element.addEventListener(
      'playing',
      () => {
        clearTimeout(stalled);
        events.onPlaying();
      },
      { signal },
    );
  }

  function stop() {
    session++;
    release();
    cancelFade();
  }

  /** Moves the volume over `seconds`: down for the sleep timer, up for the alarm. */
  function fadeTo(goal: 0 | 1, seconds: number): Promise<void> {
    const run = ++fading;
    const started = performance.now();
    return new Promise((resolve) => {
      const step = () => {
        if (run !== fading) return resolve();
        const way = Math.min(1, (performance.now() - started) / (seconds * 1000));
        fade = goal ? way : 1 - way;
        applyVolume();
        if (way < 1) setTimeout(step, 100);
        else resolve();
      };
      step();
    });
  }

  function cancelFade() {
    fading++;
    fade = 1;
    applyVolume();
  }

  /** Radio static, 0–1. Synthesised, so it costs no download. */
  function setNoise(level: number) {
    if (level === 0 && !noise) return;
    const ctx = getContext();
    if (!ctx) return;
    if (!noise) {
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < samples.length; i++) {
        last = 0.86 * last + 0.14 * (Math.random() * 2 - 1);
        // Sparse crackles on top of a soft hiss.
        samples[i] = last * 1.6 + (Math.random() > 0.9994 ? Math.random() - 0.5 : 0);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      noise = { gain, filter };
    }
    const now = ctx.currentTime;
    noise.gain.gain.setTargetAtTime(level * 0.16 * volume ** 2, now, level ? 0.03 : 0.12);
    noise.filter.frequency.setTargetAtTime(900 + level * 1900, now, 0.05);
  }

  return {
    play,
    stop,
    fadeTo,
    cancelFade,
    setNoise,
    setVolume(value: number) {
      volume = value;
      applyVolume();
    },
    /** Live frequency data, or null when this station does not allow reading it. */
    spectrum(into: Uint8Array<ArrayBuffer>): boolean {
      if (!analyser || active !== analysed || analysed.paused) return false;
      analyser.getByteFrequencyData(into);
      return into.some((v) => v > 0);
    },
  };
}

export type AudioEngine = ReturnType<typeof createAudio>;
