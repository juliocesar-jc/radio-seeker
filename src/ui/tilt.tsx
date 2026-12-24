import clsx from 'clsx';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { isCalm } from '@/lib/motion';

const SPRING = { stiffness: 220, damping: 20, mass: 0.6 };

/**
 * Something to hold: it leans towards the pointer and a light runs over its surface. With a finger
 * it only leans while touched, and never takes the gesture from what is around it.
 */
export function Tilt({
  degrees = 9,
  corner,
  className,
  style,
  children,
}: {
  degrees?: number;
  corner: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const near = useSpring(0, SPRING);
  const leanX = useSpring(x, SPRING);
  const leanY = useSpring(y, SPRING);
  const rotateX = useTransform(leanY, (v) => -v * degrees);
  const rotateY = useTransform(leanX, (v) => v * degrees);
  const lightX = useTransform(leanX, (v) => 50 + v * 45);
  const lightY = useTransform(leanY, (v) => 50 + v * 45);
  const light = useMotionTemplate`radial-gradient(circle at ${lightX}% ${lightY}%, rgb(255 255 255 / .3), transparent 58%)`;

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (isCalm()) return;
    const box = event.currentTarget.getBoundingClientRect();
    x.set(Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1)));
    y.set(Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height) * 2 - 1)));
    near.set(1);
  };
  const rest = () => {
    x.set(0);
    y.set(0);
    near.set(0);
  };

  return (
    <div
      className={clsx('[perspective:900px]', className)}
      style={style}
      onPointerDown={follow}
      onPointerMove={follow}
      onPointerLeave={rest}
      onPointerCancel={rest}
    >
      <motion.div className="relative size-full" style={{ rotateX, rotateY }}>
        {children}
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: light, opacity: near, borderRadius: corner }}
        />
      </motion.div>
    </div>
  );
}
