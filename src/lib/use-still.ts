import { useEffect, useState } from 'react';

/** How long nobody touches anything before the controls step aside. */
export const STILL_MS = 45_000;
/** From a finger leaving to its click. */
const CLICK_MS = 60;
const SIGNS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
  'wheel',
  'keydown',
  'focusin',
] as const;

/**
 * True once nobody has touched anything for a while. Any touch makes it false again, and only after
 * the finger is gone: what appeared meanwhile must catch the click, not the button under it.
 */
export function useStill(ready: boolean, busy: () => boolean): boolean {
  const [still, setStill] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `busy` only reads the page.
  useEffect(() => {
    if (!ready) return;
    let timer: ReturnType<typeof setTimeout>;
    let on = false;
    const wait = () => {
      timer = setTimeout(() => {
        if (document.hidden || busy()) return wait();
        on = true;
        setStill(true);
      }, STILL_MS);
    };
    const wake = () => {
      clearTimeout(timer);
      on = false;
      setStill(false);
      wait();
    };
    const notice = (event: Event) => {
      // The globe presses itself to take the camera.
      if (!event.isTrusted) return;
      // The picture takes the focus as it opens. Whoever moves it by hand also presses a key.
      if (on && event.type === 'focusin') return;
      if (on && event instanceof PointerEvent) {
        if (event.type === 'pointerdown') return;
        if (event.type === 'pointerup') return void setTimeout(wake, CLICK_MS);
        // A mouse that trembles on the table is not a person.
        const moved = Math.hypot(event.movementX, event.movementY) > 3;
        if (event.type === 'pointermove' && (event.buttons || !moved)) return;
      }
      wake();
    };
    for (const sign of SIGNS) addEventListener(sign, notice, { capture: true, passive: true });
    wait();
    return () => {
      for (const sign of SIGNS) removeEventListener(sign, notice, { capture: true });
      clearTimeout(timer);
      setStill(false);
    };
  }, [ready]);

  return still;
}
