import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Station } from '@/catalog/format';
import { safeStorage } from '@/lib/storage';
import { useBroken } from '@/library/broken';
import { savedStation } from '@/library/saved';
import { useLibrary } from '@/library/store';
import { useSettings } from '@/settings/store';
import { type Alarm, alarmDue, claimAlarm, keepAlarm, nextAlarm } from './alarm';
import { type AudioEngine, type AudioFailure, createAudio } from './audio';

export type PlayerStatus = 'idle' | 'connecting' | 'playing' | 'reconnecting' | 'paused' | 'failed';

const RECENT_AFTER = 5_000;
const COUNT_CLICK_AFTER = 10_000;
const FADE_SECONDS = 12;
const WAKE_SECONDS = 60;
/** Whatever the listener left the volume at, an alarm has to be heard. */
const WAKE_VOLUME = 0.7;
/** How long each way of waking has to make a sound before the next one is tried. */
const WAKE_PATIENCE = 10_000;

interface PlayerState {
  station: Station | null;
  status: PlayerStatus;
  failure: AudioFailure | null;
  /** What previous/next move through: the list the current station was picked from. */
  queue: Station[];
  volume: number;
  muted: boolean;
  /** Epoch in ms when the sleep timer ends. */
  sleepAt: number | null;
  /** Minutes it was set for. */
  sleepFor: number;
  /** The station that will wake the listener, and when. */
  alarm: Alarm | null;
  expanded: boolean;
  /** Side the station came from: 1 next, -1 previous, 0 from anywhere else. */
  heading: -1 | 0 | 1;
  /** How many silent stations may still be skipped without asking. */
  detours: number;
  /** The station lets browsers touch its sound: tone, level and recording work. */
  readable: boolean;

  play: (station: Station, queue?: Station[]) => void;
  toggle: (station?: Station, queue?: Station[]) => void;
  pause: () => void;
  skip: (step: 1 | -1) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  sleepIn: (minutes: number | null) => void;
  setAlarm: (alarm: Alarm | null) => void;
  setExpanded: (expanded: boolean) => void;
}

let engine: AudioEngine | null = null;
let listening: ReturnType<typeof setTimeout>[] = [];
let alarmClock: ReturnType<typeof setInterval> | undefined;
let sleepTimer: ReturnType<typeof setTimeout> | undefined;
/** Changes when the timer is replaced or cancelled, even halfway through the final fade. */
let sleepRun = 0;

/** Created on first use: browsers only allow audio after a gesture. */
export function audio(): AudioEngine {
  engine ??= createAudio({
    onPlaying: () => {
      const { status, station } = usePlayer.getState();
      usePlayer.setState({
        status: 'playing',
        failure: null,
        readable: engine?.readable() ?? false,
      });
      stopWaking();
      if (status === 'connecting' && station) onListening(station);
    },
    onBuffering: () => usePlayer.setState({ status: 'reconnecting' }),
    onFailure: (failure) => {
      usePlayer.setState({ status: 'failed', failure });
      // The station is fine, it was our network: it comes back together with it.
      if (!navigator.onLine) window.addEventListener('online', resume, { once: true });
      wakeAnotherWay();
    },
    onBlocked: () => {
      usePlayer.setState({ status: 'paused' });
      wakeAnotherWay();
    },
  });
  return engine;
}

function resume() {
  const { status, station } = usePlayer.getState();
  // Not `play`: a bell already ringing goes on until there is music.
  if (status === 'failed' && station) tune(station);
}

/** What is left to try when the alarm's station stays silent. */
let otherWays: (() => void)[] = [];
let patience: ReturnType<typeof setTimeout> | undefined;

function wakeAnotherWay() {
  clearTimeout(patience);
  const way = otherWays.shift();
  if (!way) return;
  if (otherWays.length) patience = setTimeout(wakeAnotherWay, WAKE_PATIENCE);
  way();
}

/** There is sound, or someone is awake to press things. */
function stopWaking() {
  clearTimeout(patience);
  otherWays = [];
  engine?.ring(false);
}

function wake(station: Station) {
  const { queue, volume, sleepIn } = usePlayer.getState();
  sleepIn(null);
  usePlayer.setState({ muted: false, volume: Math.max(volume, WAKE_VOLUME) });
  const spare = queue.find((s) => s.id !== station.id);
  otherWays = [
    () => tune(station),
    ...(spare ? [() => tune(spare)] : []),
    // Needs no station and no network.
    () => audio().ring(true),
  ];
  wakeAnotherWay();
  void audio().fadeTo(1, WAKE_SECONDS);
}

function tune(station: Station, queue?: Station[]) {
  stopListening();
  const { queue: before, station: from } = usePlayer.getState();
  const known = queue ?? before;
  usePlayer.setState({
    heading: headingOf(known, from, station),
    station,
    queue: known.some((s) => s.id === station.id) ? known : [station, ...known],
    status: 'connecting',
    failure: null,
    detours: 0,
  });
  audio().setVolume(effectiveVolume(usePlayer.getState()));
  void audio().play(station);
}

function onListening(station: Station) {
  listening = [
    setTimeout(() => useLibrary.getState().remember(station), RECENT_AFTER),
    setTimeout(() => {
      // Radio Browser ranks stations by these reports; giving back keeps the directory useful.
      if (station.source !== 'radio-browser' || !useSettings.getState().reports) return;
      fetch(`https://all.api.radio-browser.info/json/url/${encodeURIComponent(station.id)}`, {
        referrerPolicy: 'no-referrer',
      }).catch(() => {});
    }, COUNT_CLICK_AFTER),
  ];
}

const stopListening = () => {
  for (const timer of listening) clearTimeout(timer);
  listening = [];
};

/** Which way the dial turns from one station of the list to another. */
export function headingOf(
  queue: Pick<Station, 'id'>[],
  from: Pick<Station, 'id'> | null,
  to: Pick<Station, 'id'>,
): -1 | 0 | 1 {
  const was = queue.findIndex((s) => s.id === from?.id);
  const is = queue.findIndex((s) => s.id === to.id);
  if (was < 0 || is < 0 || was === is) return 0;
  return is > was ? 1 : -1;
}

const effectiveVolume = ({ volume, muted }: Pick<PlayerState, 'volume' | 'muted'>) =>
  muted ? 0 : volume;

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => ({
      station: null,
      status: 'idle',
      failure: null,
      queue: [],
      volume: 0.8,
      muted: false,
      sleepAt: null,
      sleepFor: 0,
      alarm: null,
      expanded: false,
      heading: 0,
      detours: 0,
      readable: false,

      play(station, queue) {
        stopWaking();
        tune(station, queue);
      },

      toggle(station, queue) {
        const { station: current, status, play, pause } = get();
        const target = station ?? current;
        if (!target) return;
        const active = status === 'playing' || status === 'connecting' || status === 'reconnecting';
        if (target.id === current?.id && active) pause();
        // Resuming a live stream means joining it again, not continuing from a stale buffer.
        else play(target, queue);
      },

      pause() {
        stopWaking();
        stopListening();
        engine?.stop();
        set({ status: 'paused' });
      },

      skip(step) {
        const { station, queue, play } = get();
        if (!queue.length) return;
        const at = queue.findIndex((s) => s.id === station?.id);
        const { ids } = useBroken.getState();
        for (let i = 1; i <= queue.length; i++) {
          const next = queue[(at + step * i + queue.length * 2) % queue.length];
          if (!next || (ids.includes(next.id) && i < queue.length)) continue;
          play(next);
          break;
        }
        // Going round from the last to the first is still going forward.
        set({ heading: step });
      },

      setVolume(volume) {
        set({ volume, muted: false });
        engine?.setVolume(volume);
      },

      toggleMute() {
        const muted = !get().muted;
        // Unmuting at zero would look broken.
        set({ muted, volume: !muted && get().volume === 0 ? 0.5 : get().volume });
        engine?.setVolume(effectiveVolume(get()));
      },

      sleepIn(minutes) {
        clearTimeout(sleepTimer);
        const run = ++sleepRun;
        engine?.cancelFade();
        if (minutes === null) return set({ sleepAt: null });
        const ms = minutes * 60_000;
        set({ sleepAt: Date.now() + ms, sleepFor: minutes });
        sleepTimer = setTimeout(
          async () => {
            await engine?.fadeTo(0, FADE_SECONDS);
            if (run !== sleepRun) return;
            set({ sleepAt: null });
            get().pause();
          },
          ms - FADE_SECONDS * 1000,
        );
      },

      setAlarm(alarm) {
        clearInterval(alarmClock);
        set({ alarm });
        // Storage may be full or forbidden: then the alarm lives as long as the page does.
        const shared = keepAlarm(alarm);
        if (!alarm) return;
        // A single long timer would drift while the computer sleeps.
        alarmClock = setInterval(() => {
          const due = alarmDue(alarm.at, Date.now());
          if (due === 'wait') return;
          // A tab no one has touched may not make a sound, so it lets the others go first.
          const mayPlay = globalThis.navigator.userActivation?.hasBeenActive ?? true;
          if (!mayPlay && Date.now() - alarm.at < 12_000) return;
          clearInterval(alarmClock);
          set({ alarm: null });
          const mine = !shared || claimAlarm(alarm);
          if (!mine) return;
          if (due === 'ring') wake(alarm.station);
          get().setAlarm(nextAlarm(alarm, new Date()));
        }, 5000);
      },

      setExpanded: (expanded) => set({ expanded }),
    }),
    {
      name: 'seeker:player',
      version: 1,
      storage: safeStorage(),
      partialize: ({ station, volume, muted }) => ({ station, volume, muted }),
      merge: (saved, initial) => {
        const { station: last, volume, muted } = (saved ?? {}) as Partial<PlayerState>;
        const station = savedStation(last);
        return {
          ...initial,
          station,
          volume:
            typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : initial.volume,
          muted: muted === true,
          status: station ? 'paused' : 'idle',
          queue: station ? [station] : [],
        };
      },
    },
  ),
);

/** Browsers only let sound out after a gesture, so everything the alarm needs is opened in one. */
export const prepareAudio = () => audio().prepare();

export const isActive = (status: PlayerStatus) =>
  status === 'playing' || status === 'connecting' || status === 'reconnecting';
