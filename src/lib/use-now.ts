import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
let now = new Date();
let timer: ReturnType<typeof setTimeout> | undefined;

function schedule() {
  timer = setTimeout(
    () => {
      now = new Date();
      for (const notify of listeners) notify();
      schedule();
    },
    60_000 - (Date.now() % 60_000),
  );
}

function subscribe(notify: () => void) {
  if (listeners.size === 0) {
    now = new Date();
    schedule();
  }
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (listeners.size === 0) clearTimeout(timer);
  };
}

/** Current time, shared by every clock on screen and updated on the minute. */
export const useNow = (): Date => useSyncExternalStore(subscribe, () => now);
