import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import type { Station } from '@/catalog/format';
import { SPRINGS } from '@/lib/motion';
import { usePlayer } from '@/player/store';
import { StationArt } from '@/ui/station-art';

const VARIANTS = {
  enter: (heading: number) =>
    heading ? { x: `${heading * 100}%`, opacity: 1 } : { x: 0, opacity: 0 },
  rest: { x: 0, opacity: 1 },
  leave: (heading: number) => ({ x: `${heading * -36}%`, opacity: 0 }),
};

/** The window where stations pass by: the next one comes from the side the dial turns to. */
export function ArtSwitch({
  station,
  large,
  className,
}: {
  station: Station;
  large?: boolean;
  className?: string;
}) {
  const heading = usePlayer((s) => s.heading);
  return (
    <span className={clsx('relative block overflow-hidden', className)}>
      <AnimatePresence initial={false} custom={heading}>
        <motion.span
          key={station.id}
          custom={heading}
          variants={VARIANTS}
          initial="enter"
          animate="rest"
          exit="leave"
          transition={SPRINGS.move}
          className="absolute inset-0 block"
        >
          <StationArt station={station} large={large} className="size-full" />
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
