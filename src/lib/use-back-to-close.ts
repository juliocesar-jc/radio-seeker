import { useEffect, useRef } from 'react';

const MARK = 'seekerOverlay';
const PAGE = 'seekerPage';
let covering = 0;

const marked = () => Number(history.state?.[MARK] ?? 0);
const here = () => location.pathname + location.search + location.hash;

/** Straight from the browser: the router has its own version, and would take this for a new page. */
const write = (how: 'pushState' | 'replaceState', state: object, url: string) =>
  History.prototype[how].call(history, state, '', url);

/** The page under whatever covers it, which may be showing an address of its own. */
export const pageUnder = (): string => history.state?.[PAGE] ?? here();

/** Gives the entry back to the page: nothing covers it any more. */
export function uncover() {
  if (!marked()) return;
  const { [MARK]: _, [PAGE]: page = here(), ...state } = history.state;
  write('replaceState', state, page);
}

if (typeof window !== 'undefined') {
  // Reloaded with something open: what the address says is what opens, now as a page like any other.
  if (marked()) {
    const { [MARK]: _, [PAGE]: __, ...state } = history.state;
    write('replaceState', state, here());
  }
  // Forward, into something already closed. This listens before the router does, so for it the page
  // never changed.
  window.addEventListener('popstate', () => {
    if (marked() > covering) uncover();
  });
}

/**
 * While something covers the page, the Back button closes it instead of leaving. Opening adds a
 * history entry; closing by any other means takes it away again. Covers can be stacked: each entry
 * says how many there are, so Back closes only the one on top.
 *
 * With an `address`, that is what the browser shows and copies meanwhile. The page under it, and the
 * router, stay where they were.
 */
export function useBackToClose(open: boolean, close: () => void, address?: string) {
  const latest = useRef(close);
  latest.current = close;
  const level = useRef(0);

  useEffect(() => {
    if (!open) return;
    const depth = ++covering;
    level.current = depth;
    // Strict mode runs this twice: the entry from the first run is still there.
    if (marked() < depth) {
      write('pushState', { ...history.state, [MARK]: depth, [PAGE]: pageUnder() }, here());
    }
    const onBack = () => {
      if (marked() < depth) latest.current();
    };
    window.addEventListener('popstate', onBack);
    return () => {
      window.removeEventListener('popstate', onBack);
      covering--;
      // Deferred, so a navigation started by the overlay itself replaces the entry first.
      setTimeout(() => {
        if (marked() > covering) history.back();
      });
    };
  }, [open]);

  useEffect(() => {
    if (!open || !address) return;
    const show = () => {
      if (marked() >= level.current && here() !== address)
        write('replaceState', history.state, address);
    };
    show();
    // Something on top was closed, and the station changed while it was there.
    window.addEventListener('popstate', show);
    return () => window.removeEventListener('popstate', show);
  }, [open, address]);
}
