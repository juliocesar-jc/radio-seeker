import { type RefObject, useCallback, useEffect, useState } from 'react';
import { isCalm } from '@/lib/motion';

/** Which way a row still has something to show, and how to get there without a touch screen. */
export function useSideScroll(ref: RefObject<HTMLElement | null>) {
  const [ends, setEnds] = useState({ back: false, forward: false });

  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const look = () => {
      const left = row.scrollWidth - row.clientWidth - row.scrollLeft;
      const next = { back: row.scrollLeft > 4, forward: left > 4 };
      setEnds((now) => (now.back === next.back && now.forward === next.forward ? now : next));
    };
    look();
    row.addEventListener('scroll', look, { passive: true });
    const sizes = new ResizeObserver(look);
    sizes.observe(row);
    const items = new MutationObserver(look);
    items.observe(row, { childList: true });
    return () => {
      row.removeEventListener('scroll', look);
      sizes.disconnect();
      items.disconnect();
    };
  }, [ref]);

  const move = useCallback(
    (direction: 1 | -1) =>
      ref.current?.scrollBy({
        left: direction * ref.current.clientWidth * 0.8,
        behavior: isCalm() ? 'instant' : 'smooth',
      }),
    [ref],
  );
  return { ...ends, move };
}
