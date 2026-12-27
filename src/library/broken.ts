import { GithubLogo } from '@phosphor-icons/react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Station } from '@/catalog/format';
import type { I18n } from '@/i18n';
import { safeStorage } from '@/lib/storage';
import { showToast } from '@/ui/toast';

const MAX = 500;

interface Broken {
  /** Stations this listener said do not work. They stay out of shelves, queues and surprises. */
  ids: string[];
  mark: (id: string) => void;
  restore: (id: string) => void;
}

export const useBroken = create<Broken>()(
  persist(
    (set) => ({
      ids: [],
      mark: (id) => set(({ ids }) => ({ ids: [id, ...ids.filter((x) => x !== id)].slice(0, MAX) })),
      restore: (id) => set(({ ids }) => ({ ids: ids.filter((x) => x !== id) })),
    }),
    {
      name: 'seeker:broken',
      version: 1,
      storage: safeStorage(),
      merge: (saved, initial) => {
        const { ids } = (saved ?? {}) as Partial<Broken>;
        return {
          ...initial,
          ids: Array.isArray(ids) ? ids.filter((id) => typeof id === 'string').slice(0, MAX) : [],
        };
      },
    },
  ),
);

export const useIsBroken = (id: string) => useBroken((s) => s.ids.includes(id));

export const withoutBroken = <T extends Pick<Station, 'id'>>(stations: T[], ids: string[]): T[] =>
  ids.length ? stations.filter((s) => !ids.includes(s.id)) : stations;

const REPOSITORY = 'https://github.com/juliocesar-jc/radio-seeker';

/** An issue already written, for whoever wants to send it. Nothing leaves without that. */
export const reportUrl = (station: Pick<Station, 'id' | 'name' | 'source'>) =>
  `${REPOSITORY}/issues/new?${new URLSearchParams({
    title: `Rádio não funciona: ${station.name}`,
    body: `Fonte: ${station.source}\nCódigo: ${station.id}\n\nO que acontece ao tocar:\n`,
  })}`;

export function markBroken(station: Station, t: I18n['t']) {
  useBroken.getState().mark(station.id);
  showToast(
    t('station.brokenDone', { name: station.name }),
    [
      { label: t('common.undo'), onClick: () => useBroken.getState().restore(station.id) },
      {
        label: t('station.tell'),
        icon: GithubLogo,
        onClick: () => window.open(reportUrl(station), '_blank', 'noopener,noreferrer'),
      },
    ],
    { kind: 'gone' },
  );
}
