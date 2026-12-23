import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';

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

  useEffect(() => {
    const locked = waited.current && !tuning;
    waited.current = tuning;
    if (!locked) return;
    setTorn(true);
    const timer = setTimeout(() => setTorn(false), TEAR_MS);
    return () => clearTimeout(timer);
  }, [tuning]);

  return (
    <span className={clsx('tuning', className)}>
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
