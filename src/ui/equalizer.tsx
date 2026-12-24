import clsx from 'clsx';

const BARS = [
  { duration: '0.9s', delay: '-0.2s' },
  { duration: '0.7s', delay: '-0.5s' },
  { duration: '1.1s', delay: '-0.1s' },
  { duration: '0.8s', delay: '-0.7s' },
];

/** "This one is on": a status icon, not a measurement. */
export function Equalizer({ moving = true, className }: { moving?: boolean; className?: string }) {
  return (
    <span className={clsx('inline-flex h-3.5 items-end gap-[2.5px]', className)} aria-hidden="true">
      {BARS.map((bar) => (
        <span
          key={bar.delay}
          className="h-full w-[2.5px] origin-bottom rounded-full bg-current"
          style={
            moving
              ? { animation: `equalize ${bar.duration} ${bar.delay} ease-in-out infinite` }
              : { transform: 'scaleY(.3)' }
          }
        />
      ))}
    </span>
  );
}
