import { useMemo } from 'react';
import { seeded } from '@/lib/hash';
import { Twinkles } from '@/ui/sky';

/** Deep space at night, a blank page by day. */
export function Backdrop() {
  const stars = useMemo(() => {
    const random = seeded(11);
    return Array.from({ length: 170 }, (_, i) => ({
      id: i,
      cx: random() * 1600,
      cy: random() * 1000,
      r: 0.35 + random() ** 4 * 1.5,
      opacity: 0.25 + random() * 0.65,
    }));
  }, []);
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 bg-bg dark:bg-[radial-gradient(circle_at_50%_45%,#101a2b,#080c14_60%)]"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMidYMid slice"
        className="hidden size-full dark:block"
      >
        {stars.map((star) => (
          <circle
            key={star.id}
            cx={star.cx}
            cy={star.cy}
            r={star.r}
            fill="#dbe8ff"
            opacity={star.opacity}
          />
        ))}
      </svg>
      <div className="hidden dark:contents">
        <Twinkles count={12} seed={21} />
      </div>
    </div>
  );
}
