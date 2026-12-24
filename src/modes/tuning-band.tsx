import { animate, motion, useMotionTemplate, useMotionValue, useTransform } from 'motion/react';
import { type ReactNode, useEffect, useRef } from 'react';
import { feel } from '@/lib/haptics';
import { isCalm, SPRINGS } from '@/lib/motion';
import { usePlayer } from '@/player/store';

/** Between one station and the next, on the scale. */
const STEP = 120;
const PULL = 70;

/**
 * The scale of an old car radio, as wide as it can be. It goes with the finger, and letting go past
 * the next mark changes the station: nothing small to aim at.
 */
export function TuningBand({ children }: { children: ReactNode }) {
  const id = usePlayer((s) => s.station?.id);
  const status = usePlayer((s) => s.status);
  const heading = usePlayer((s) => s.heading);
  const pull = useMotionValue(0);
  /** How far the scale has gone, over all the stations heard here. */
  const travelled = useMotionValue(0);
  const last = useRef(id);
  const past = useRef(false);

  useEffect(() => {
    if (last.current === id) return;
    last.current = id;
    // Always onto a mark, wherever the finger left the scale.
    const to = (Math.round(travelled.get() / STEP) - (heading || 1)) * STEP;
    if (isCalm()) return travelled.set(to);
    const animation = animate(travelled, to, SPRINGS.move);
    return () => animation.stop();
  }, [id, heading, travelled]);

  const at = useTransform<number, number>([travelled, pull], ([far = 0, near = 0]) => far + near);
  // Long and short marks, both with one right under the needle.
  const long = useTransform(at, (x) => x + STEP / 2 - 1.5);
  const short = useTransform(at, (x) => x + 5);
  const marks = useMotionTemplate`calc(50% + ${long}px) 0, calc(50% + ${short}px) 0`;
  const name = useTransform(pull, (x) => x * 0.6);
  const fade = useTransform(pull, [-160, 0, 160], [0.25, 1, 0.25]);

  return (
    <motion.div
      className="car-band"
      data-status={status}
      onPanStart={() => {
        past.current = false;
      }}
      onPan={(_, { offset }) => {
        pull.set(offset.x);
        const far = Math.abs(offset.x) > PULL;
        if (far !== past.current) feel(far ? 'edge' : 'tick');
        past.current = far;
      }}
      onPanEnd={(_, { offset, velocity }) => {
        const reach = offset.x + velocity.x * 0.15;
        // The scale goes on from where the finger left it.
        travelled.set(travelled.get() + pull.get());
        pull.set(0);
        if (Math.abs(reach) > PULL) usePlayer.getState().skip(reach < 0 ? 1 : -1);
        else animate(travelled, Math.round(travelled.get() / STEP) * STEP, SPRINGS.move);
      }}
    >
      <motion.div className="car-words" style={{ x: name, opacity: fade }}>
        {children}
      </motion.div>
      <div className="car-scale" aria-hidden="true">
        <motion.span className="car-marks" style={{ backgroundPosition: marks }} />
        <span className="car-needle" />
      </div>
    </motion.div>
  );
}
