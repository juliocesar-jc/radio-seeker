import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { EASE_OUT_CSS, isCalm } from '@/lib/motion';

const TEAR_MS = 200;

/** A name that jumps once, like a picture catching its signal, when the sound of the station comes in. */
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
      {children}
      {torn && (
        <>
          <span aria-hidden="true">{children}</span>
          <span aria-hidden="true">{children}</span>
        </>
      )}
    </span>
  );
}
