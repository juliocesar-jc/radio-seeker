import { useEffect } from 'react';

/** Takes away the drawing of `index.html` once the real thing is there. */
export function useBootOver(ready: boolean) {
  useEffect(() => {
    if (ready) document.getElementById('boot')?.remove();
  }, [ready]);
}
