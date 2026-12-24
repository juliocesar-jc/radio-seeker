import { createJSONStorage } from 'zustand/middleware';

/** With cookies blocked, even naming `localStorage` throws. */
export function readStorage(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Storage can be full or forbidden (private windows). The app then just forgets on reload. */
export const safeStorage = <T>() =>
  createJSONStorage<T>(() => ({
    getItem: readStorage,
    setItem: (key, value) => {
      try {
        localStorage.setItem(key, value);
      } catch {}
    },
    removeItem: (key) => {
      try {
        localStorage.removeItem(key);
      } catch {}
    },
  }));
