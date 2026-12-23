import { useEffect, useRef } from 'react';

const MARK = 'seekerOverlay';
let covering = 0;

/**
 * While something covers the page, the Back button closes it instead of leaving. Opening adds a
 * history entry; closing by any other means takes it away again.
 */
export function useBackToClose(open: boolean, close: () => void) {
  const latest = useRef(close);
  latest.current = close;

  useEffect(() => {
    if (!open) return;
    covering++;
    // Strict mode runs this twice: the entry from the first run is still there.
    if (!history.state?.[MARK]) {
      History.prototype.pushState.call(history, { ...history.state, [MARK]: true }, '');
    }
    const onBack = () => {
      if (!history.state?.[MARK]) latest.current();
    };
    window.addEventListener('popstate', onBack);
    return () => {
      window.removeEventListener('popstate', onBack);
      covering--;
      // Deferred, so a navigation started by the overlay itself replaces the entry first.
      setTimeout(() => {
        if (history.state?.[MARK] && covering === 0) history.back();
      });
    };
  }, [open]);
}
