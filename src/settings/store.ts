import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { detectLocale, LOCALES, type Locale } from '@/i18n/locales';
import { safeStorage } from '@/lib/storage';

export type Theme = 'system' | 'light' | 'dark';
export type StartPage = 'globe' | 'discover';
/** When the phone vibrates. */
export type Touch = 'off' | 'touch' | 'beat';

interface Settings {
  theme: Theme;
  locale: Locale;
  start: StartPage;
  /** Radio static between stations when turning the dial. */
  tuningNoise: boolean;
  touch: Touch;
  /** Less motion. Until someone chooses, the system does. */
  calm: boolean | null;
  /** The player left alone becomes a stand-by screen. */
  standby: boolean;
  /** Tells Radio Browser which of its stations get heard: that is how it ranks them. */
  reports: boolean;
  /** The privacy note was already on screen. */
  informed: boolean;
  /** Next step of the guide of the globe. */
  guide: number;
  update: (patch: Partial<Omit<Settings, 'update'>>) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      theme: 'system',
      locale: detectLocale(globalThis.navigator?.languages ?? []),
      start: 'globe',
      tuningNoise: true,
      touch: 'touch',
      calm: null,
      standby: true,
      reports: true,
      informed: false,
      guide: 0,
      update: (patch) => set(patch),
    }),
    {
      name: 'seeker:settings',
      version: 1,
      storage: safeStorage(),
      merge: (saved, initial) => {
        const s = (saved ?? {}) as Partial<Settings>;
        const oneOf = <T>(value: T | undefined, options: readonly T[], fallback: T) =>
          value !== undefined && options.includes(value) ? value : fallback;
        return {
          ...initial,
          theme: oneOf(s.theme, ['system', 'light', 'dark'], initial.theme),
          locale: oneOf(
            s.locale,
            LOCALES.map((l) => l.id),
            initial.locale,
          ),
          start: oneOf(s.start, ['globe', 'discover'], initial.start),
          tuningNoise: oneOf(s.tuningNoise, [true, false], initial.tuningNoise),
          reports: s.reports !== false,
          informed: s.informed === true,
          // Who was here before there was a guide knows the way.
          guide: typeof s.guide === 'number' ? s.guide : saved ? 9 : 0,
          calm: typeof s.calm === 'boolean' ? s.calm : null,
          standby: s.standby !== false,
          touch: oneOf(s.touch, ['off', 'touch', 'beat'], initial.touch),
        };
      },
    },
  ),
);
