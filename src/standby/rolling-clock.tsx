import { AnimatePresence, motion } from 'motion/react';
import { EASE_OUT } from '@/lib/motion';

/** Each figure turns by itself, like the drums of an old clock radio. */
export function RollingClock({ children }: { children: string }) {
  const [time = '', half] = children.split(/\s+/);
  const figures = [...time];
  return (
    <p className="standby-clock narrow">
      <span className="sr-only">{children}</span>
      <span aria-hidden="true" className="flex">
        {figures.map((figure, i) => (
          <span
            // From the right, so "9:59" to "10:00" only adds one on the left.
            // biome-ignore lint/suspicious/noArrayIndexKey: a drum is its place, whatever it shows.
            key={figures.length - i}
            className="standby-figure"
            data-colon={figure === ':' || undefined}
          >
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={figure}
                className="block"
                initial={{ y: '70%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '-70%', opacity: 0 }}
                transition={{ duration: 0.9, ease: EASE_OUT }}
              >
                {figure}
              </motion.span>
            </AnimatePresence>
          </span>
        ))}
        {half && <small>{half}</small>}
      </span>
    </p>
  );
}
