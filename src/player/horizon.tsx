import { type RefObject, useEffect, useRef } from 'react';
import { beatFinder, feelBeat } from '@/lib/haptics';
import { useCalm, useTheme } from '@/settings/theme';
import type { SoundListener } from './pulse-wave';
import { audio, usePlayer } from './store';

const BANDS = 56;
/** Frames without sound before the line is left at rest. */
const PATIENCE = 120;
/** From the middle of the screen to its edges. */
const BEAT_MS = 900;

/**
 * What is on air, drawn as the land under the sky of the player: bass in the middle, treble at the
 * edges. A station that does not share its sound gets a flat carrier line, never a made-up one.
 */
export function Horizon({
  pulse,
  hue,
  className,
}: {
  /** Hears the same sound on every frame. */
  pulse?: RefObject<SoundListener | null>;
  hue: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const playing = usePlayer((s) => s.status === 'playing');
  const seeking = usePlayer((s) => s.status === 'connecting' || s.status === 'reconnecting');
  const theme = useTheme();
  const calm = useCalm();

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
    const findBeat = beatFinder();
    // With less motion the land only breathes: the loud and the quiet parts, not each beat.
    const [rise, fall] = calm ? [0.025, 0.015] : [0.4, 0.1];
    let frame = 0;
    let bass = 0;
    let silent = 0;
    /** Beats still on their way from the middle to the edges. */
    let travelling: { at: number; strength: number }[] = [];
    let idle: ReturnType<typeof setTimeout> | undefined;

    /** While tuning, a single ripple runs along the carrier line, searching. */
    const ripple = (at: number) => {
      if (!seeking || calm) return 0;
      const position = ((performance.now() / 1500) % 1.3) - 0.15;
      const away = (at - position) / 0.05;
      return Math.exp(-away * away) * (0.5 + 0.5 * Math.sin(performance.now() / 45 + at * 90));
    };

    const surge = (at: number) => {
      const away = Math.abs(at - 0.5) * 2;
      let lift = 0;
      for (const { at: start, strength } of travelling) {
        const way = (performance.now() - start) / BEAT_MS;
        lift += Math.exp(-(((away - way) / 0.07) ** 2)) * (1 - way) * strength * 0.3;
      }
      return lift;
    };

    const draw = () => {
      const { width, height } = canvas;
      const base = height;
      const reach = height * 0.92;
      ctx.clearRect(0, 0, width, height);
      const ridgeline = new Path2D();
      ridgeline.moveTo(0, base);
      const points = BANDS * 2 - 1;
      let px = 0;
      let py = base;
      for (let i = 0; i < points; i++) {
        const band = Math.abs(i - (BANDS - 1));
        const x = (i / (points - 1)) * width;
        const sound = (levels[band] ?? 0) * Math.cos((band / BANDS) * (Math.PI / 2)) ** 0.5;
        // The far edges always rest on the ground.
        const y =
          base -
          Math.min(1, sound + ripple(i / (points - 1)) * 0.55 + surge(i / (points - 1))) * reach;
        ridgeline.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        px = x;
        py = y;
      }
      ridgeline.lineTo(width, base);
      ctx.fillStyle = land;
      ctx.fill(ridgeline);
      ctx.strokeStyle = ridge;
      ctx.lineWidth = 2 * ratio;
      ctx.stroke(ridgeline);
    };

    const tick = () => {
      const real = playing && audio().spectrum(data);
      silent = real ? 0 : silent + 1;
      let moving = 0;
      for (let i = 0; i < BANDS; i++) {
        // Pitch is logarithmic, and music has far more energy in the bass: spread one, tame the other.
        const position = 2 * 240 ** (i / (BANDS - 1));
        const bin = Math.floor(position);
        const mix = position - bin;
        const value = ((data[bin] ?? 0) * (1 - mix) + (data[bin + 1] ?? 0) * mix) / 255;
        const target = real ? Math.min(1, value ** 2.4 * (0.72 + (i / BANDS) * 0.9)) : 0;
        const level = levels[i] ?? 0;
        levels[i] = level + (target - level) * (target > level ? rise : fall);
        moving += levels[i] ?? 0;
      }
      bass += ((levels[2] ?? 0) - bass) * 0.35;
      pulse?.current?.(levels, bass);
      const beat = real && findBeat(bass, performance.now());
      if (beat) {
        feelBeat(beat);
        if (!calm) travelling.push({ at: performance.now(), strength: Math.min(1, 0.4 + bass) });
      }
      travelling = travelling.filter(({ at }) => performance.now() - at < BEAT_MS);
      draw();
      // Silence needs no animation. A station that keeps its sound private is only asked now and then.
      if ((seeking && !calm) || moving > 0.05 || (playing && silent < PATIENCE)) {
        frame = requestAnimationFrame(tick);
      } else if (playing) {
        idle = setTimeout(() => {
          frame = requestAnimationFrame(tick);
        }, 1000);
      }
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
      clearTimeout(idle);
      observer.disconnect();
    };
  }, [playing, seeking, hue, theme, pulse, calm]);

  return <canvas ref={ref} className={className} />;
}
