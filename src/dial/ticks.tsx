import { type MotionValue, useMotionValueEvent } from 'motion/react';
import { useCallback, useEffect, useRef } from 'react';
import { useTheme } from '@/settings/theme';

const HEIGHT = 34;
const LENS = 120;
const LOCK_MS = 520;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The scale under the stations. Marks grow as they get close to the needle, and when a station
 * locks in, a wave runs through them from the needle outwards.
 */
export function Ticks({
  x,
  step,
  locked,
  lockKey,
}: {
  x: MotionValue<number>;
  step: number;
  /** Sound is coming out. */
  locked: boolean;
  lockKey: string | undefined;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const lockedAt = useRef(Number.NEGATIVE_INFINITY);
  const theme = useTheme();
  const colors = useRef(['', '']);

  const draw = useCallback(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const ratio = Math.min(devicePixelRatio, 2);
    const width = canvas.clientWidth;
    if (canvas.width !== width * ratio) {
      canvas.width = width * ratio;
      canvas.height = HEIGHT * ratio;
    }
    const [quiet, bright] = colors.current;
    const progress = (performance.now() - lockedAt.current) / LOCK_MS;
    const wave = progress < 1 ? (1 - (1 - progress) ** 2) * width * 0.5 : -1;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, HEIGHT);
    const gap = step / 8;
    const centre = width / 2;
    const offset = centre + x.get();
    const first = Math.ceil(-offset / gap);
    for (let i = first; offset + i * gap < width; i++) {
      const at = offset + i * gap;
      const away = Math.abs(at - centre);
      const lens = Math.max(0, 1 - away / LENS) ** 2;
      const hit = wave < 0 ? 0 : Math.max(0, 1 - Math.abs(away - wave) / 46) * (1 - progress);
      const major = i % 8 === 0;
      const height = (major ? 15 : 7) * (1 + lens * 0.9 + hit * 0.8);
      ctx.globalAlpha = Math.min(1, (major ? 0.75 : 0.4) + lens * 0.35 + hit);
      ctx.fillStyle = (hit > 0.12 ? bright : quiet) ?? '';
      ctx.fillRect(at - 0.5, HEIGHT - height, major || hit > 0.12 ? 1.5 : 1, height);
    }
    ctx.globalAlpha = 1;
  }, [step, x]);

  useMotionValueEvent(x, 'change', draw);

  // biome-ignore lint/correctness/useExhaustiveDependencies: colours come from the theme.
  useEffect(() => {
    if (ref.current) {
      const styles = getComputedStyle(ref.current);
      colors.current = ['--muted', '--tuned'].map((name) => styles.getPropertyValue(name));
    }
    draw();
    const observer = new ResizeObserver(draw);
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [draw, theme]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new station locks again.
  useEffect(() => {
    if (!locked || calm()) return;
    lockedAt.current = performance.now();
    let frame = 0;
    const step = () => {
      draw();
      if (performance.now() - lockedAt.current < LOCK_MS + 40) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [locked, lockKey, draw]);

  return (
    <canvas
      ref={ref}
      className="pointer-events-none absolute inset-x-0 bottom-0 w-full"
      style={{ height: HEIGHT }}
    />
  );
}
