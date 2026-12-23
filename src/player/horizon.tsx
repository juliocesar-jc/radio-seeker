import { type RefObject, useEffect, useRef } from 'react';
import { useTheme } from '@/settings/theme';
import { audio, usePlayer } from './store';

const BANDS = 56;

/**
 * What is on air, drawn as the land under the sky of the player: bass in the middle, treble at the
 * edges. A station that does not share its sound gets a flat carrier line, never a made-up one.
 */
export function Horizon({
  pulse,
  hue,
  className,
}: {
  /** Receives `--level`. Kept to one element: a variable on the whole room restyles all of it. */
  pulse: RefObject<HTMLElement | null>;
  hue: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const playing = usePlayer((s) => s.status === 'playing');
  const theme = useTheme();

  // biome-ignore lint/correctness/useExhaustiveDependencies: colours follow the station and theme.
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const styles = getComputedStyle(canvas);
    const land = styles.getPropertyValue('--land');
    const ridge = styles.getPropertyValue('--ridge');
    const data = new Uint8Array(1024);
    const levels = new Float32Array(BANDS);
    const ratio = Math.min(devicePixelRatio, 1.5);
    let frame = 0;
    let bass = 0;

    const draw = () => {
      const { width, height } = canvas;
      const base = height - 1;
      const reach = height * 0.92;
      ctx.clearRect(0, 0, width, height);
      ctx.beginPath();
      ctx.moveTo(0, base);
      const points = BANDS * 2 - 1;
      let px = 0;
      let py = base;
      for (let i = 0; i < points; i++) {
        const band = Math.abs(i - (BANDS - 1));
        const x = (i / (points - 1)) * width;
        // The far edges always rest on the ground.
        const y =
          base - (levels[band] ?? 0) * reach * Math.cos((band / BANDS) * (Math.PI / 2)) ** 0.5;
        ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        px = x;
        py = y;
      }
      ctx.lineTo(width, base);
      ctx.fillStyle = land;
      ctx.fill();
      ctx.strokeStyle = ridge;
      ctx.lineWidth = 2 * ratio;
      ctx.stroke();
    };

    const tick = () => {
      const real = playing && audio().spectrum(data);
      let moving = 0;
      for (let i = 0; i < BANDS; i++) {
        // Pitch is logarithmic, and music has far more energy in the bass: spread one, tame the other.
        const position = 2 * 240 ** (i / (BANDS - 1));
        const bin = Math.floor(position);
        const mix = position - bin;
        const value = ((data[bin] ?? 0) * (1 - mix) + (data[bin + 1] ?? 0) * mix) / 255;
        const target = real ? Math.min(1, value ** 2.4 * (0.72 + (i / BANDS) * 0.9)) : 0;
        const level = levels[i] ?? 0;
        levels[i] = level + (target - level) * (target > level ? 0.4 : 0.1);
        moving += levels[i] ?? 0;
      }
      bass += ((levels[2] ?? 0) - bass) * 0.35;
      pulse.current?.style.setProperty('--level', bass.toFixed(3));
      draw();
      // Silence needs no animation, and neither does a station that keeps its sound private.
      if (playing || moving > 0.05) frame = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(() => {
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      draw();
    });
    observer.observe(canvas);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [playing, hue, theme, pulse]);

  return <canvas ref={ref} className={className} />;
}
