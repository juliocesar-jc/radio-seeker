import { createJSONStorage } from 'zustand/middleware';

/** Storage can be full or forbidden (private windows). The app then just forgets on reload. */
export const safeStorage = <T>() =>
  createJSONStorage<T>(() => ({
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => {
      try {
        localStorage.setItem(key, value);
      } catch {}
    },
    removeItem: (key) => localStorage.removeItem(key),
  }));
