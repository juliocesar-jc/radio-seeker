import { useEffect, useRef } from 'react';

const MARK = 'seekerOverlay';
let covering = 0;

const marked = () => Number(history.state?.[MARK] ?? 0);

/**
 * While something covers the page, the Back button closes it instead of leaving. Opening adds a
 * history entry; closing by any other means takes it away again. Covers can be stacked: each entry
 * says how many there are, so Back closes only the one on top.
 */
export function useBackToClose(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;

  useEffect(() => {
    if (!open) return;
    const depth = ++covering;
    // Strict mode runs this twice: the entry from the first run is still there.
    if (marked() < depth) {
      History.prototype.pushState.call(history, { ...history.state, [MARK]: depth }, '');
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
}
