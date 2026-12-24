import clsx from 'clsx';
import { type MotionValue, motion, useMotionValueEvent, useTransform } from 'motion/react';
import { useEffect, useMemo, useRef } from 'react';
import { seeded } from '@/lib/hash';
import { elevation, isDaylight, skyGradient, skyLayers, starlight } from '@/lib/sky';

/**
 * The sky at any moment of the day. Turning the hours only changes opacities and transforms, so a
 * sunrise can follow a finger without repainting a single gradient.
 */
export function Sky({
  position,
  /** Across the picture, 0 to 1. */
  sunX,
  /** Down the picture, from the top of the arc to the horizon, 0 to 1. */
  arc = [0.55, 0.77],
  discClassName = 'size-10 sm:size-14',
  stars = 190,
  starsClear = false,
  quiet,
  className,
}: {
  position: MotionValue<number>;
  sunX: MotionValue<number>;
  arc?: readonly [top: number, horizon: number];
  discClassName?: string;
  stars?: number;
  /** Leaves out the stars behind the words at the top. */
  starsClear?: boolean;
  /** Box without stars, for the words over it: left, top, right and bottom in percent. */
  quiet?: Quiet;
  className?: string;
}) {
  const even = useRef<HTMLDivElement>(null);
  const odd = useRef<HTMLDivElement>(null);
  const shown = useRef({ even: -1, odd: -1 });

  const paint = (at: number) => {
    const next = skyLayers(at);
    if (even.current && shown.current.even !== next.even)
      even.current.style.background = skyGradient(next.even);
    if (odd.current && shown.current.odd !== next.odd)
      odd.current.style.background = skyGradient(next.odd);
    shown.current = next;
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: later changes come from the motion value.
  useEffect(() => paint(position.get()), []);
  useMotionValueEvent(position, 'change', paint);

  const oddness = useTransform(position, (at) => skyLayers(at).oddness);
  const day = useTransform(position, (at) => (isDaylight(at) ? 1 : 0));
  const night = useTransform(day, (d) => 1 - d);
  const nightSky = useTransform(position, starlight);
  const [top, horizon] = arc;
  const transform = useTransform(
    [sunX, position],
    ([x = 0, at = 0]: number[]) =>
      `translate(${x * 100}%, ${(horizon - elevation(at) * (horizon - top)) * 100}%)`,
  );

  return (
    <div aria-hidden="true" className={clsx('pointer-events-none overflow-hidden', className)}>
      <div ref={even} className="absolute inset-0" />
      <motion.div ref={odd} className="absolute inset-0" style={{ opacity: oddness }} />
      <motion.div className="absolute inset-0" style={{ opacity: nightSky }}>
        <Stars count={stars} clear={starsClear} quiet={quiet} />
      </motion.div>
      {/* As big as the picture, so its own percentages move the sun across it. */}
      <motion.div className="absolute inset-0" style={{ transform }}>
        <motion.span style={{ opacity: day }} className="halo halo-day" />
        <motion.span style={{ opacity: night }} className="halo halo-night" />
        <motion.span
          style={{ opacity: day }}
          className={clsx('sun-disc bg-[#fff3cf]', discClassName)}
        />
        <motion.span
          style={{ opacity: night }}
          className={clsx('sun-disc bg-[#e6ecff]', discClassName)}
        />
      </motion.div>
    </div>
  );
}

type Quiet = readonly [left: number, top: number, right: number, bottom: number];

const isQuiet = (x: number, y: number, box: Quiet | undefined) =>
  box !== undefined && x > box[0] && y > box[1] && x < box[2] && y < box[3];

function Stars({ count, clear, quiet }: { count: number; clear: boolean; quiet?: Quiet }) {
  const stars = useMemo(() => {
    const random = seeded(3);
    const all = Array.from({ length: count }, (_, id) => ({
      id,
      x: random() * 100,
      y: random() ** 1.3 * 66,
      r: 0.6 + random() * 1.3,
    }));
    return clear ? all.filter((star) => star.y > 40 || star.x < 14 || star.x > 86) : all;
  }, [count, clear]);
  return (
    <>
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        {stars.map((star) => (
          <circle
            key={star.id}
            // On phones the words reach further down.
            visibility={isQuiet(star.x, star.y, quiet) ? 'hidden' : undefined}
            className={
              clear && star.y < 66 && star.x > 14 && star.x < 86 ? 'max-sm:hidden' : undefined
            }
            cx={`${star.x}%`}
            cy={`${star.y}%`}
            r={star.r}
            fill="#fff"
            opacity="0.75"
          />
        ))}
      </svg>
      <Twinkles quiet={quiet} />
      <span className="shooting-star" style={{ left: '12%', top: '16%' }} />
      <span
        className="shooting-star"
        style={{ left: '58%', top: '34%', animationDelay: '9.5s', animationDuration: '17s' }}
      />
    </>
  );
}

/** A few stars that breathe. Only opacity moves, so they cost next to nothing. */
export function Twinkles({
  count = 9,
  seed = 5,
  quiet,
}: {
  count?: number;
  seed?: number;
  quiet?: Quiet;
}) {
  const stars = useMemo(() => {
    const random = seeded(seed);
    return Array.from({ length: count }, (_, id) => ({
      id,
      left: `${6 + random() * 88}%`,
      top: `${4 + random() * 50}%`,
      animationDelay: `${-random() * 7}s`,
      animationDuration: `${3.5 + random() * 4}s`,
    }));
  }, [count, seed]);
  return stars
    .filter(({ left, top }) => !isQuiet(Number.parseFloat(left), Number.parseFloat(top), quiet))
    .map(({ id, ...style }) => <span key={id} className="twinkle" style={style} />);
}
