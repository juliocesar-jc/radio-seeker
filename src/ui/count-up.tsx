import { animate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useI18n } from '@/i18n';
import { EASE_OUT, isCalm } from '@/lib/motion';

/** A number that rolls to its value. Written straight to the page, without rendering per frame. */
export function CountUp({ value, seconds = 1.4 }: { value: number; seconds?: number }) {
  const { number } = useI18n();
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    const write = (n: number) => {
      shown.current = n;
      if (ref.current) ref.current.textContent = number(Math.round(n));
    };
    if (isCalm()) return write(value);
    const animation = animate(shown.current, value, {
      duration: seconds,
      ease: EASE_OUT,
      onUpdate: write,
    });
    return () => animation.stop();
  }, [value, seconds, number]);
  return (
    <>
      <span ref={ref} aria-hidden="true" className="tabular-nums" />
      <span className="sr-only">{number(value)}</span>
    </>
  );
}
