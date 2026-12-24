import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import clsx from 'clsx';
import { type ReactNode, useEffect, useRef } from 'react';
import { useI18n } from '@/i18n';
import { tip } from './tooltip';
import { useSideScroll } from './use-side-scroll';

/**
 * One line of choices that goes on past the edges. A finger just pushes it; with a mouse, buttons
 * say that there is more, and the wheel turns it.
 */
export function ChipRow({ children, className }: { children: ReactNode; className?: string }) {
  const { t } = useI18n();
  const row = useRef<HTMLDivElement>(null);
  const { back, forward, move } = useSideScroll(row);

  useEffect(() => {
    const element = row.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.ctrlKey) return;
      event.preventDefault();
      element.scrollLeft += event.deltaY;
    };
    // React listens passively, and the page or the globe behind would move too.
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  const arrow = (direction: 1 | -1, shown: boolean) => {
    const label = t(direction < 0 ? 'shelf.previous' : 'shelf.next');
    return (
      <button
        type="button"
        aria-label={label}
        {...tip(label)}
        disabled={!shown}
        onClick={() => move(direction)}
        className="hidden size-10 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-text transition-[opacity,scale] duration-200 active:scale-92 disabled:pointer-events-none disabled:opacity-0 pointer-fine:grid"
      >
        {direction < 0 ? <CaretLeft weight="bold" /> : <CaretRight weight="bold" />}
      </button>
    );
  };

  return (
    <div className={clsx('flex items-center gap-1', className)}>
      {arrow(-1, back)}
      <div
        ref={row}
        className="no-scrollbar fade-x flex min-w-0 flex-1 gap-2 overflow-x-auto px-6 py-1 pointer-fine:px-3"
        data-back={back || undefined}
        data-forward={forward || undefined}
      >
        {children}
      </div>
      {arrow(1, forward)}
    </div>
  );
}
