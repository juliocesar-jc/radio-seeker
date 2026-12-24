import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isCalm } from '@/lib/motion';

/**
 * What an element says when the pointer rests on it or the keyboard gets there. Spread on anything:
 * a single bubble follows all of them, so a page with hundreds costs nothing.
 */
export const tip = (
  text: string | undefined,
  { shortcut, onlyIfCut = false }: { shortcut?: string; onlyIfCut?: boolean } = {},
) =>
  text
    ? {
        'data-tip': text,
        'data-tip-key': shortcut,
        'data-tip-cut': onlyIfCut || undefined,
      }
    : {};

const DELAY_MS = 380;
/** Going from one to the next, the second does not make anyone wait again. */
const WARM_MS = 400;
const GAP = 10;
const MARGIN = 8;

interface Shown {
  text: string;
  shortcut?: string;
  box: DOMRect;
  /** Comes in moving, unless another was just there. */
  fresh: boolean;
}

/** Whether any text inside does not fit. */
const isCut = (element: Element) =>
  [element, ...element.querySelectorAll('*')].some(
    ({ scrollWidth, clientWidth, scrollHeight, clientHeight }) =>
      clientWidth > 0 && (scrollWidth > clientWidth + 1 || scrollHeight > clientHeight + 4),
  );

export function Tooltips() {
  const [shown, setShown] = useState<Shown | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});

  useEffect(() => {
    let current: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left = Number.NEGATIVE_INFINITY;
    let visible = false;
    let byKeyboard = false;

    const hide = () => {
      clearTimeout(timer);
      if (visible) left = performance.now();
      visible = false;
      current = null;
      setShown(null);
    };
    const show = (element: HTMLElement, wait: number) => {
      clearTimeout(timer);
      current = element;
      byKeyboard = wait === 0;
      const fresh = performance.now() - left > WARM_MS;
      timer = setTimeout(
        () => {
          const { tip: text, tipKey: shortcut, tipCut } = element.dataset;
          if (!text || !element.isConnected || (tipCut && !isCut(element))) return;
          visible = true;
          setShown({ text, shortcut, box: element.getBoundingClientRect(), fresh });
        },
        fresh ? wait : 0,
      );
    };
    const find = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null;

    const onOver = (event: PointerEvent) => {
      // A finger has already pressed by the time it is over something.
      if (event.pointerType === 'touch') return;
      const element = find(event.target);
      if (element === current) return;
      // The page moved under a pointer that is resting. Whoever uses the keyboard is still there.
      if (!element && byKeyboard && current) return;
      if (current) hide();
      // With its menu open, a button has nothing left to explain.
      if (element && element.dataset.state !== 'open') show(element, DELAY_MS);
    };
    const onFocus = (event: FocusEvent) => {
      const element = find(event.target);
      if (element?.matches(':focus-visible') && element.dataset.state !== 'open') show(element, 0);
    };
    const onScroll = ({ target }: Event) => {
      if (current && target instanceof Node && target.contains(current)) hide();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') hide();
    };

    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerleave', hide);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', hide);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerleave', hide);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, []);

  // Measured before it is seen: above when it fits, and never off the screen.
  useLayoutEffect(() => {
    const element = bubble.current;
    if (!shown || !element) return;
    const { box } = shown;
    const { offsetWidth: width, offsetHeight: height } = element;
    const above = box.top - height - GAP >= MARGIN;
    const middle = box.left + box.width / 2;
    const left = Math.max(MARGIN, Math.min(innerWidth - width - MARGIN, middle - width / 2));
    setStyle({
      left,
      top: above ? box.top - height - GAP : box.bottom + GAP,
      '--point': `${Math.max(14, Math.min(width - 14, middle - left))}px`,
    } as CSSProperties);
    if (shown.fresh && !isCalm())
      element.animate(
        { opacity: [0, 1], transform: [`translateY(${above ? 5 : -5}px) scale(.96)`, 'none'] },
        { duration: 170, easing: 'cubic-bezier(.22,1,.36,1)' },
      );
    element.dataset.side = above ? 'top' : 'bottom';
  }, [shown]);

  if (!shown) return null;
  return (
    // The element it belongs to already says the same to a screen reader.
    <div ref={bubble} aria-hidden="true" className="tooltip" style={style}>
      {shown.text}
      {shown.shortcut && <kbd>{shown.shortcut}</kbd>}
    </div>
  );
}
