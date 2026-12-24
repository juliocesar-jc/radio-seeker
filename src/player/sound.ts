import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { safeStorage } from '@/lib/storage';

export const BANDS = ['bass', 'mid', 'treble'] as const;
export type Band = (typeof BANDS)[number];
export type Tone = Record<Band, number>;
/** Decibels each way. */
export const MAX_TONE = 10;

export const PRESETS = {
  flat: { bass: 0, mid: 0, treble: 0 },
  deep: { bass: 6, mid: -1, treble: 1 },
  voice: { bass: -5, mid: 5, treble: 2 },
  night: { bass: -3, mid: 1, treble: -5 },
} satisfies Record<string, Tone>;
export type Preset = keyof typeof PRESETS;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const toneOf = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.round(clamp(value, -MAX_TONE, MAX_TONE))
    : 0;

interface Sound extends Tone {
  /** Quiet and loud stations come out alike. */
  even: boolean;
  tune: (tone: Partial<Tone>) => void;
  setEven: (even: boolean) => void;
}

export const useSound = create<Sound>()(
  persist(
    (set) => ({
      ...PRESETS.flat,
      even: true,
      tune: (tone) => set(tone),
      setEven: (even) => set({ even }),
    }),
    {
      name: 'seeker:sound',
      version: 1,
      storage: safeStorage(),
      merge: (saved, initial) => {
        const s = (saved ?? {}) as Partial<Record<keyof Sound, unknown>>;
        return {
          ...initial,
          bass: toneOf(s.bass),
          mid: toneOf(s.mid),
          treble: toneOf(s.treble),
          even: s.even !== false,
        };
      },
    },
  ),
);

/** About where most stations already are, so the ones that change are the odd ones out. */
const TARGET = 0.13;
const SILENCE = 0.004;
/** How much each listen counts: speech and music go up and down, and the level must not follow. */
const WEIGHT = 0.06;

/** Learns how loud a station is from what it plays, and says how much to turn it up or down. */
export function createLeveller() {
  let power = 0;
  return {
    reset() {
      power = 0;
    },
    /** `rms` before the volume of the listener. */
    hear(rms: number): number {
      // Pauses between songs say nothing about how loud it is.
      if (rms > SILENCE) power = power ? power + (rms ** 2 - power) * WEIGHT : rms ** 2;
      return power ? clamp(TARGET / Math.sqrt(power), 0.4, 2.5) : 1;
    },
  };
}
