import type Hls from 'hls.js';
import type { Station } from '@/catalog/format';
import { pickDevice, useCast, watchCast } from './cast';
import { createDesk } from './desk';
import { startRecording, stopRecording } from './recorder';

export type AudioFailure = 'offline' | 'timeout' | 'insecure' | 'unsupported';

export interface AudioEvents {
  onPlaying: () => void;
  onBuffering: () => void;
  onFailure: (reason: AudioFailure) => void;
  /** The browser refused to start without a user gesture. */
  onBlocked: () => void;
}

const CONNECT_TIMEOUT = 14_000;
/** For an HTTPS address nobody promised us. */
const GUESS_TIMEOUT = 6_000;
const MAX_RECONNECTS = 4;
const HEALTHY_AFTER = 60_000;
const BELL_SECONDS = 10 * 60;
/** When each note is struck, in seconds, and its pitch. */
const BELL_NOTES = [
  [0, 523.25],
  [0.4, 659.25],
  [0.8, 783.99],
] as const;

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
  watchCast(plain);

  let context: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let desk: ReturnType<typeof createDesk> | null = null;
  let noise: { gain: GainNode; filter: BiquadFilterNode } | null = null;

  let bell: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  let active: HTMLAudioElement = plain;
  let session = 0;
  let current: Station | null = null;
  let teardown: (() => void) | null = null;
  let volume = 1;
  let fade = 1;
  let fading = 0;
  let casting = false;
  const refusesCors = new Set<string>();

  const applyVolume = () => {
    // Perceived loudness is closer to the square of the slider position.
    const level = volume ** 2 * fade;
    plain.volume = level;
    analysed.volume = level;
    desk?.setLevel(level);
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
      desk = createDesk(ctx, ctx.createMediaElementSource(analysed));
      desk.output.connect(analyser).connect(ctx.destination);
    }
    return true;
  }

  function release() {
    stopRecording();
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
  function connect(
    element: HTMLAudioElement,
    url: string,
    hls: boolean,
    patience = CONNECT_TIMEOUT,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const cleanups: (() => void)[] = [];
      const listen = (type: string, handler: () => void) => {
        element.addEventListener(type, handler);
        cleanups.push(() => element.removeEventListener(type, handler));
      };
      let over = false;
      let player: Hls | undefined;
      const settle = (finish: () => void) => {
        over = true;
        for (const cleanup of cleanups) cleanup();
        finish();
      };
      // Another station may be picked while this one is still arriving: it must not come back later.
      teardown = () => {
        if (!over) settle(() => reject('replaced'));
        player?.destroy();
      };
      const fail = (reason: AudioFailure) => settle(() => reject(reason));

      const timer = setTimeout(() => fail('timeout'), patience);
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
            if (over) return;
            if (!Hls.isSupported()) return fail('unsupported');
            player = new Hls({ lowLatencyMode: false, backBufferLength: 30 });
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
    const run = ++session;
    current = station;
    release();
    // A station picked during the final fade of the sleep timer still goes to sleep.
    applyVolume();
    desk?.reset();

    const hls = isHls(station);
    const blockedByBrowser = location.protocol === 'https:' && station.stream.startsWith('http:');
    // Some hosts answer over HTTPS even though the directory lists the plain address.
    const url = blockedByBrowser ? station.stream.replace(/^http:/, 'https:') : station.stream;
    const host = new URL(url).host;

    const attempts: HTMLAudioElement[] = [];
    // What goes through the analyser cannot leave this device.
    const here = !casting && !useCast.getState().connected;
    if (here && !refusesCors.has(host) && wireAnalyser()) attempts.push(analysed);
    attempts.push(plain);

    let reason: AudioFailure | 'blocked' = 'offline';
    for (const element of attempts) {
      try {
        active = element;
        await connect(element, url, hls, blockedByBrowser ? GUESS_TIMEOUT : undefined);
        if (run !== session) return;
        watch(station, element, run);
        events.onPlaying();
        return;
      } catch (error) {
        if (run !== session) return;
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
      // A drop after a long healthy stretch is a new problem, not the same one again.
      let tries = performance.now() - healthySince > HEALTHY_AFTER ? 0 : reconnects;
      const url =
        location.protocol === 'https:'
          ? station.stream.replace(/^http:/, 'https:')
          : station.stream;
      while (tries < MAX_RECONNECTS) {
        events.onBuffering();
        release();
        // A network that just went away needs a moment: each try waits twice as long.
        await new Promise((resolve) => setTimeout(resolve, 700 * 2 ** tries));
        if (current !== session) return;
        tries++;
        try {
          await connect(element, url, isHls(station));
          if (current !== session) return;
          watch(station, element, current, tries);
          return events.onPlaying();
        } catch {
          if (current !== session) return;
        }
      }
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
    current = null;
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

  /** A soft bell, for the alarm no station answered. Synthesised, so it works without network. */
  function ring(on: boolean) {
    const ctx = on ? getContext() : context;
    if (!ctx) return;
    if (bell) {
      bell.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      bell.source.stop(ctx.currentTime + 0.6);
      bell = null;
    }
    if (!on) return;
    const seconds = 3.2;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (const [start, pitch] of BELL_NOTES) {
      for (let i = Math.floor(start * ctx.sampleRate); i < samples.length; i++) {
        const at = i / ctx.sampleRate - start;
        const turn = 2 * Math.PI * pitch * at;
        const body = Math.sin(turn) + 0.35 * Math.sin(turn * 2.76) * Math.exp(-6 * at);
        samples[i] = (samples[i] ?? 0) + 0.3 * body * Math.exp(-2.6 * at) * Math.min(1, at * 200);
      }
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 30);
    source.connect(gain).connect(ctx.destination);
    source.start();
    // An empty house does not need a bell all day.
    source.stop(ctx.currentTime + BELL_SECONDS);
    bell = { source, gain };
  }

  /** Chooses a speaker or a TV. */
  function cast() {
    // The devices take over the plain element, so the sound has to be there first. All of this
    // happens inside the same gesture.
    casting = true;
    if (current && active !== plain) void play(current);
    casting = false;
    pickDevice(plain);
  }

  return {
    play,
    cast,
    ring,
    /** To be called from a gesture, when the sound will come later. */
    prepare: () => void getContext(),
    stop,
    fadeTo,
    cancelFade,
    setNoise,
    setVolume(value: number) {
      volume = value;
      applyVolume();
    },
    /** Whether this station lets browsers touch its sound. */
    readable: () => active === analysed && !analysed.paused,
    record: (name: string) => desk && startRecording(desk.tape(), name),
    /** Live frequency data, or null when this station does not allow reading it. */
    spectrum(into: Uint8Array<ArrayBuffer>): boolean {
      if (!analyser || active !== analysed || analysed.paused) return false;
      analyser.getByteFrequencyData(into);
      return into.some((v) => v > 0);
    },
  };
}

export type AudioEngine = ReturnType<typeof createAudio>;
