import clsx from 'clsx';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EASE_OUT_CSS, isCalm } from '@/lib/motion';
import { usePlayer } from './store';

const TEAR_MS = 200;
const LEAVE_MS = 140;

/**
 * The name of the station on air. Changing station, the old name leaves to one side of the dial and
 * the new one comes from the other. When the sound arrives it jumps once, like a picture catching
 * its signal.
 */
export function TuningText({
  children,
  tuning,
  className,
}: {
  children: string;
  tuning: boolean;
  className?: string;
}) {
  const [torn, setTorn] = useState(false);
  const waited = useRef(tuning);
  const ref = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);

  const shown = useRef(children);
  // How the old name was set: the new one may be smaller, or break in other places.
  const size = useRef<CSSProperties>({});
  const [leaving, setLeaving] = useState<string | null>(null);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = children;
    if (before === children || isCalm()) return;
    const side = usePlayer.getState().heading;
    setLeaving(before);
    text.current?.animate(
      [
        { transform: `translateX(${side * 28}px) scaleX(.8)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 320, delay: LEAVE_MS / 2, easing: EASE_OUT_CSS, fill: 'backwards' },
    );
    const timer = setTimeout(() => setLeaving(null), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [children]);

  useEffect(() => {
    const element = text.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const { fontSize } = getComputedStyle(element);
      const width = `${element.offsetWidth + 1}px`;
      size.current = { width, fontSize, '--old': width } as CSSProperties;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const locked = waited.current && !tuning;
    waited.current = tuning;
    if (!locked) return;
    setTorn(true);
    // The name was narrow, off the station, and comes into tune.
    if (!isCalm())
      ref.current?.animate(
        { transform: ['scaleX(.78)', 'none'], opacity: [0.55, 1] },
        { duration: 380, easing: EASE_OUT_CSS },
      );
    const timer = setTimeout(() => setTorn(false), TEAR_MS);
    return () => clearTimeout(timer);
  }, [tuning]);

  return (
    <span ref={ref} className={clsx('tuning', className)}>
      <span ref={text} className="tuning-name">
        {children}
      </span>
      {leaving !== null && (
        <Leaving key={leaving} size={size.current}>
          {leaving}
        </Leaving>
      )}
      {torn && (
        <>
          <span aria-hidden="true" className="tear">
            {children}
          </span>
          <span aria-hidden="true" className="tear">
            {children}
          </span>
        </>
      )}
    </span>
  );
}

function Leaving({ children, size }: { children: string; size: CSSProperties }) {
  const [frozen] = useState(size);
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const side = usePlayer.getState().heading;
    ref.current?.animate(
      { transform: ['none', `translateX(${side * -24}px)`], opacity: [1, 0] },
      { duration: LEAVE_MS, easing: 'ease-in', fill: 'forwards' },
    );
  }, []);
  return (
    <span ref={ref} aria-hidden="true" className="tuning-old" style={frozen}>
      {children}
    </span>
  );
}
