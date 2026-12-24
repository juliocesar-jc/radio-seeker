import { registerSW } from 'virtual:pwa-register';
import { create } from 'zustand';

const LOOK_EVERY = 60 * 60_000;

/** `apply` opens the version that is waiting. It never happens by itself: it would cut the music. */
export const useUpdate = create<{ apply: (() => void) | null }>(() => ({ apply: null }));

export function watchUpdates() {
  const open = registerSW({
    onNeedRefresh: () => useUpdate.setState({ apply: () => void open(true) }),
    // A radio stays open for days, and browsers only look for news when a page is opened.
    onRegisteredSW: (_url, registration) => {
      if (!registration) return;
      setInterval(() => navigator.onLine && void registration.update().catch(() => {}), LOOK_EVERY);
    },
  });
}
