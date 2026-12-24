import { useEffect, useState } from 'react';

const text = (until: number) => {
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
};

/** Minutes and seconds left, ticking: a clock that moves is a clock that is running. */
export function Countdown({ until }: { until: number }) {
  const [left, setLeft] = useState(() => text(until));
  useEffect(() => {
    setLeft(text(until));
    const timer = setInterval(() => setLeft(text(until)), 1000);
    return () => clearInterval(timer);
  }, [until]);
  // Read out loud every second it would be unbearable. Whoever shows it has a label.
  return (
    <span aria-hidden="true" className="tabular-nums">
      {left}
    </span>
  );
}
