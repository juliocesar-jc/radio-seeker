import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Station } from '@/catalog/format';
import { safeStorage } from '@/lib/storage';

/** A folder of favourites. It keeps ids only: the stations themselves live in the library. */
export interface Tape {
  id: string;
  name: string;
  stations: string[];
}

export const MAX_TAPES = 60;
export const MAX_ON_TAPE = 100;
export const MAX_NAME = 40;

const clean = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

/** Read back from storage, a file or a link: anything may be there. */
export function savedTapes(value: unknown): Tape[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  return value
    .flatMap((v): Tape[] => {
      const tape = v as Partial<Record<keyof Tape, unknown>> | null;
      if (typeof tape?.id !== 'string' || typeof tape.name !== 'string') return [];
      if (!tape.id || !clean(tape.name) || ids.has(tape.id)) return [];
      ids.add(tape.id);
      const stations = Array.isArray(tape.stations) ? tape.stations : [];
      return [
        {
          id: tape.id.slice(0, 64),
          name: clean(tape.name),
          stations: [...new Set(stations.filter((s) => typeof s === 'string'))].slice(
            0,
            MAX_ON_TAPE,
          ),
        },
      ];
    })
    .slice(0, MAX_TAPES);
}

interface Tapes {
  tapes: Tape[];
  save: (tape: Omit<Tape, 'id'> & { id?: string }) => string;
  remove: (id: string) => void;
}

export const useTapes = create<Tapes>()(
  persist(
    (set) => ({
      tapes: [],
      save: ({ id = crypto.randomUUID(), name, stations }) => {
        set(({ tapes }) => {
          const tape = { id, name, stations };
          const at = tapes.findIndex((other) => other.id === id);
          return { tapes: savedTapes(at < 0 ? [...tapes, tape] : tapes.with(at, tape)) };
        });
        return id;
      },
      remove: (id) => set(({ tapes }) => ({ tapes: tapes.filter((tape) => tape.id !== id) })),
    }),
    {
      name: 'seeker:tapes',
      version: 1,
      storage: safeStorage(),
      merge: (saved, initial) => ({
        ...initial,
        tapes: savedTapes((saved as Partial<Tapes> | undefined)?.tapes),
      }),
    },
  ),
);

/** A station that is no longer a favourite leaves the tape, and finds its place again on undo. */
export const stationsOf = (tape: Tape, favorites: Station[]): Station[] =>
  tape.stations.flatMap((id) => favorites.find((s) => s.id === id) ?? []);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const pack = (id: string) => {
  if (!UUID.test(id)) return `~${encodeURIComponent(id).replaceAll('.', '%2E')}`;
  const bytes = id.replaceAll('-', '').match(/../g) ?? [];
  return btoa(String.fromCharCode(...bytes.map((b) => Number.parseInt(b, 16))))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
};

function unpack(text: string): string | null {
  try {
    if (text.startsWith('~')) return decodeURIComponent(text.slice(1)) || null;
    const bytes = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    if (bytes.length !== 16) return null;
    const hex = Array.from(bytes, (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  } catch {
    return null;
  }
}

/** The whole tape fits in the address, after the `#`: that part never reaches any server. */
export const tapeLink = ({ name, stations }: Pick<Tape, 'name' | 'stations'>) =>
  `/tape#${encodeURIComponent(name)}/${stations.map(pack).join('.')}`;

export function readTapeLink(hash: string): Pick<Tape, 'name' | 'stations'> | null {
  const [name = '', ids = ''] = hash.replace(/^#/, '').split('/');
  try {
    const [tape] = savedTapes([
      {
        id: 'link',
        name: decodeURIComponent(name),
        stations: ids.split('.').map(unpack).filter(Boolean),
      },
    ]);
    return tape?.stations.length ? { name: tape.name, stations: tape.stations } : null;
  } catch {
    return null;
  }
}
