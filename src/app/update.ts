import { registerSW } from 'virtual:pwa-register';
import { create } from 'zustand';
import { uncover } from '@/lib/use-back-to-close';
import { isActive, usePlayer } from '@/player/store';

const LOOK_EVERY = 30 * 60_000;
/** Coming back to the tab is a good moment to look, but not every time. */
const LOOK_AGAIN = 5 * 60_000;
const PATIENCE = 12_000;
/** A page that already reloaded by itself does not do it twice. */
const RELOADED = 'seeker:reloaded';
const RESUME = 'seeker:resume';

/** `apply` opens the version that is waiting. It never happens by itself: it would cut the music. */
export const useUpdate = create<{ apply: (() => void) | null }>(() => ({ apply: null }));

let registration: ServiceWorkerRegistration | undefined;
let asked = false;
let leaving = false;
let lookedAt = 0;

/** What was playing goes on in the new version, when the browser allows it. */
function reload() {
  // Both the browser and the library say that the new version is in charge.
  if (leaving) return;
  leaving = true;
  if (isActive(usePlayer.getState().status)) sessionStorage.setItem(RESUME, '1');
  // Back to the page the player was opened over, not to the address it was showing.
  uncover();
  location.reload();
}

export function watchUpdates() {
  const open = registerSW({
    onNeedRefresh: () =>
      useUpdate.setState({
        apply: () => {
          asked = true;
          // `onNeedReload` stays silent on a page that was the first visit.
          navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
          void open(true);
          // The one in charge may take too long to leave.
          setTimeout(reload, PATIENCE);
        },
      }),
    // Another tab updated: this one may be playing, so it only gets the button.
    onNeedReload: () => (asked ? reload() : useUpdate.setState({ apply: reload })),
    // A radio stays open for days, and browsers only look for news when a page is opened.
    onRegisteredSW: (_url, found) => {
      registration = found;
      lookedAt = Date.now();
      setInterval(look, LOOK_EVERY);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && Date.now() - lookedAt > LOOK_AGAIN) look();
      });
    },
  });
}

const look = () => {
  if (!navigator.onLine) return;
  lookedAt = Date.now();
  return registration?.update().catch(() => {});
};

/** After an update, the station goes on. A browser that wants a touch first leaves it paused. */
export function resumeAfterUpdate() {
  if (!sessionStorage.getItem(RESUME)) return;
  sessionStorage.removeItem(RESUME);
  const { station, play } = usePlayer.getState();
  if (station) play(station);
}

/** Resolves once a newer version is ready to open. */
const newer = () =>
  new Promise<(() => void) | null>((resolve) => {
    const { apply } = useUpdate.getState();
    if (apply) return resolve(apply);
    const done = (found: (() => void) | null) => {
      stop();
      clearTimeout(timer);
      resolve(found);
    };
    const stop = useUpdate.subscribe((s) => s.apply && done(s.apply));
    const timer = setTimeout(() => done(null), PATIENCE);
    void Promise.resolve(look()).then(() => {
      const coming = registration?.installing ?? registration?.waiting;
      if (!coming || !navigator.serviceWorker.controller) done(null);
    });
  });

/** For a page whose files are gone: a plain reload would bring the same version back. */
export async function startOver(to?: string) {
  const apply = await newer();
  if (apply) apply();
  else if (to) location.assign(to);
  else reload();
}

/**
 * Something could not be loaded. When a newer version explains it and nothing is playing, the page
 * moves on by itself, once.
 */
export async function recover() {
  if (sessionStorage.getItem(RELOADED)) return;
  const apply = await newer();
  if (!apply || isActive(usePlayer.getState().status)) return;
  sessionStorage.setItem(RELOADED, '1');
  apply();
}
