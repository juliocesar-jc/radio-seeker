import { create } from 'zustand';
import { router } from './router';

interface InstallPrompt extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** How this browser lets the app be installed. `null` when it cannot, or when it already is. */
export type Way = 'ask' | 'apple' | null;

const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
/** iPhones and iPads never ask: the listener has to find it in the share menu. */
const isApple = () =>
  /iPhone|iPad/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

export const useInstall = create<{ way: Way }>(() => ({ way: null }));

let prompt: InstallPrompt | null = null;

export function watchInstall() {
  if (isInstalled()) return;
  if (isApple()) useInstall.setState({ way: 'apple' });
  addEventListener('beforeinstallprompt', (event) => {
    // The browser would show its own bar at a moment of its choice.
    event.preventDefault();
    prompt = event as InstallPrompt;
    useInstall.setState({ way: 'ask' });
  });
  addEventListener('appinstalled', () => useInstall.setState({ way: null }));
}

export async function install() {
  const asked = prompt;
  // Works only once per event.
  prompt = null;
  const answer = await asked?.prompt();
  if (answer?.outcome === 'accepted') useInstall.setState({ way: null });
}

/**
 * A shortcut of the installed app, or something shared with it, opens a page inside the window
 * that is already there. Loading the address again would cut the music.
 */
export function watchLaunches() {
  const { launchQueue } = window as Window & {
    launchQueue?: { setConsumer: (use: (launch: { targetURL?: string }) => void) => void };
  };
  let first = true;
  launchQueue?.setConsumer(({ targetURL }) => {
    // The launch that opened this window is already on the right page.
    const opening = first;
    first = false;
    if (opening || !targetURL) return;
    const url = new URL(targetURL);
    if (url.origin === location.origin) router.history.push(url.pathname + url.search + url.hash);
  });
}
