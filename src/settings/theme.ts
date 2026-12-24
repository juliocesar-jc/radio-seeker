import { useEffect, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { EASE_IN_OUT_CSS } from '@/lib/motion';
import { type Theme, useSettings } from './store';

const darkQuery = globalThis.matchMedia?.('(prefers-color-scheme: dark)');

const subscribe = (notify: () => void) => {
  darkQuery?.addEventListener('change', notify);
  return () => darkQuery?.removeEventListener('change', notify);
};

export type ResolvedTheme = 'light' | 'dark';

export function useTheme(): ResolvedTheme {
  const theme = useSettings((s) => s.theme);
  const systemDark = useSyncExternalStore(subscribe, () => darkQuery?.matches ?? true);
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
}

/** Mirrors theme and language onto <html>. `index.html` applies the same before first paint. */
export function useDocumentPreferences() {
  const theme = useTheme();
  const locale = useSettings((s) => s.locale);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
}

/** Switches theme with the new one spreading from the control, like dawn over the page. */
export function changeTheme(theme: Theme, origin?: { x: number; y: number }) {
  const apply = () => useSettings.getState().update({ theme });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!origin || calm || !document.startViewTransition) return apply();

  const transition = document.startViewTransition(() => {
    flushSync(apply);
    const dark = theme === 'dark' || (theme === 'system' && darkQuery?.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  });
  transition.ready.then(() => {
    const radius = Math.hypot(
      Math.max(origin.x, innerWidth - origin.x),
      Math.max(origin.y, innerHeight - origin.y),
    );
    const at = `at ${origin.x}px ${origin.y}px`;
    document.documentElement.animate(
      { clipPath: [`circle(0 ${at})`, `circle(${radius}px ${at})`] },
      {
        duration: 650,
        easing: EASE_IN_OUT_CSS,
        pseudoElement: '::view-transition-new(root)',
      },
    );
  });
}
