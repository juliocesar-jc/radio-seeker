import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { countFilters, type Filters, parseFilters } from '@/catalog/filters';
import { safeStorage } from '@/lib/storage';

const RECENT = 6;
const SAVED = 30;

interface Searches {
  recent: Filters[];
  saved: Filters[];
  /** A search someone stayed with. */
  note: (filters: Filters) => void;
  toggle: (filters: Filters) => void;
  forget: () => void;
}

export const searchKey = (filters: Filters) =>
  JSON.stringify(Object.entries(filters).sort(([a], [b]) => (a < b ? -1 : 1)));

export const isSearch = (filters: Filters) =>
  Boolean(filters.q?.trim()) || countFilters(filters) > 0;

const without = (list: Filters[], filters: Filters) =>
  list.filter((f) => searchKey(f) !== searchKey(filters));

/** "jaz" and then "jazz" are the same search being typed. */
const grewFrom = (old: Filters, now: Filters) =>
  Boolean(old.q && now.q?.startsWith(old.q)) &&
  searchKey({ ...old, q: '' }) === searchKey({ ...now, q: '' });

const clean = (list: unknown, max: number): Filters[] =>
  Array.isArray(list)
    ? list
        .filter((f): f is Record<string, unknown> => typeof f === 'object' && f !== null)
        .map(parseFilters)
        .filter(isSearch)
        .slice(0, max)
    : [];

export const useSearches = create<Searches>()(
  persist(
    (set) => ({
      recent: [],
      saved: [],
      note: (filters) =>
        set(({ recent }) => ({
          recent: [
            filters,
            ...without(recent, filters).filter((old) => !grewFrom(old, filters)),
          ].slice(0, RECENT),
        })),
      toggle: (filters) =>
        set(({ saved }) => {
          const rest = without(saved, filters);
          return { saved: rest.length < saved.length ? rest : [filters, ...rest].slice(0, SAVED) };
        }),
      forget: () => set({ recent: [] }),
    }),
    {
      name: 'seeker:searches',
      version: 1,
      storage: safeStorage(),
      merge: (kept, initial) => {
        const { recent, saved } = (kept ?? {}) as Record<string, unknown>;
        return { ...initial, recent: clean(recent, RECENT), saved: clean(saved, SAVED) };
      },
    },
  ),
);
