import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Station } from '@/catalog/format';
import { safeStorage } from '@/lib/storage';
import { savedStation } from '@/library/saved';
import { useLibrary } from '@/library/store';
import { type AudioEngine, type AudioFailure, createAudio } from './audio';

export type PlayerStatus = 'idle' | 'connecting' | 'playing' | 'reconnecting' | 'paused' | 'failed';

const RECENT_AFTER = 5_000;
const COUNT_CLICK_AFTER = 10_000;
const FADE_SECONDS = 12;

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
  expanded: boolean;
  /** How many silent stations may still be skipped without asking. */
  detours: number;

  play: (station: Station, queue?: Station[]) => void;
  toggle: (station?: Station, queue?: Station[]) => void;
  pause: () => void;
  skip: (step: 1 | -1) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  sleepIn: (minutes: number | null) => void;
  setExpanded: (expanded: boolean) => void;
}

let engine: AudioEngine | null = null;
let listening: ReturnType<typeof setTimeout>[] = [];
let sleepTimer: ReturnType<typeof setTimeout> | undefined;
/** Changes when the timer is replaced or cancelled, even halfway through the final fade. */
let sleepRun = 0;

/** Created on first use: browsers only allow audio after a gesture. */
export function audio(): AudioEngine {
  engine ??= createAudio({
    onPlaying: () => {
      const { status, station } = usePlayer.getState();
      usePlayer.setState({ status: 'playing', failure: null });
      if (status === 'connecting' && station) onListening(station);
    },
    onBuffering: () => usePlayer.setState({ status: 'reconnecting' }),
    onFailure: (failure) => usePlayer.setState({ status: 'failed', failure }),
    onBlocked: () => usePlayer.setState({ status: 'paused' }),
  });
  return engine;
}

function onListening(station: Station) {
  listening = [
    setTimeout(() => useLibrary.getState().remember(station), RECENT_AFTER),
    setTimeout(() => {
      // Radio Browser ranks stations by these reports; giving back keeps the directory useful.
      if (station.source !== 'radio-browser') return;
      fetch(`https://all.api.radio-browser.info/json/url/${station.id}`).catch(() => {});
    }, COUNT_CLICK_AFTER),
  ];
}

const stopListening = () => {
  for (const timer of listening) clearTimeout(timer);
  listening = [];
};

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
      expanded: false,
      detours: 0,

      play(station, queue) {
        stopListening();
        const known = queue ?? get().queue;
        set({
          station,
          queue: known.some((s) => s.id === station.id) ? known : [station, ...known],
          status: 'connecting',
          failure: null,
          detours: 0,
        });
        audio().setVolume(effectiveVolume(get()));
        void audio().play(station);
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
        stopListening();
        engine?.stop();
        set({ status: 'paused' });
      },

      skip(step) {
        const { station, queue, play } = get();
        if (!queue.length) return;
        const at = queue.findIndex((s) => s.id === station?.id);
        const next = queue[(at + step + queue.length) % queue.length];
        if (next) play(next);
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
        set({ sleepAt: Date.now() + ms });
        sleepTimer = setTimeout(
          async () => {
            await engine?.fadeOut(FADE_SECONDS);
            if (run !== sleepRun) return;
            set({ sleepAt: null });
            get().pause();
          },
          ms - FADE_SECONDS * 1000,
        );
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

export const isActive = (status: PlayerStatus) =>
  status === 'playing' || status === 'connecting' || status === 'reconnecting';
