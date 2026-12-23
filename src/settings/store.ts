import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { detectLocale, type Locale } from '@/i18n/locales';

export type Theme = 'system' | 'light' | 'dark';
export type StartPage = 'globe' | 'discover';

interface Settings {
  theme: Theme;
  locale: Locale;
  start: StartPage;
  /** Radio static between stations when turning the dial. */
  tuningNoise: boolean;
  update: (patch: Partial<Omit<Settings, 'update'>>) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      theme: 'system',
      locale: detectLocale(globalThis.navigator?.languages ?? []),
      start: 'globe',
      tuningNoise: true,
      update: (patch) => set(patch),
    }),
    { name: 'seeker:settings', version: 1 },
  ),
);
