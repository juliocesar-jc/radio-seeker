import { type RefObject, useLayoutEffect, useRef } from 'react';
import { EASE_OUT_CSS, isCalm } from './motion';

/** When new text needs more lines, or fewer, what is below moves there instead of jumping. */
export function useEasedHeight(ref: RefObject<HTMLElement | null>, text: string) {
  const height = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new text is eased.
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const before = height.current;
    if (before && !isCalm()) {
      const now = element.offsetHeight;
      if (Math.abs(now - before) > 2)
        element.animate(
          { height: [`${before}px`, `${now}px`] },
          { duration: 320, easing: EASE_OUT_CSS },
        );
    }
    // Watched, because fonts and windows change it too. A size halfway through is only a start.
    const observer = new ResizeObserver(() => {
      height.current = element.offsetHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, text]);
}
