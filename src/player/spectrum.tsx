import { useEffect, useRef } from 'react';
import { useTheme } from '@/settings/theme';
import { audio, usePlayer } from './store';

const BANDS = 48;

/**
 * Real frequencies of what is playing. Stations that forbid reading their audio get a slow breathing
 * line instead: a sign of life that does not pretend to be a measurement.
 */
export function Spectrum({ className, hue }: { className?: string; hue: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playing = usePlayer((s) => s.status === 'playing');
  const lightness = useTheme() === 'dark' ? 62 : 40;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const data = new Uint8Array(1024);
    const levels = new Float32Array(BANDS);
    let frame = 0;

    const resize = () => {
      const ratio = Math.min(devicePixelRatio, 2);
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      const { width, height } = canvas;
      const real = playing && audio().spectrum(data);
      let energy = 0;
      for (let i = 0; i < BANDS; i++) {
        // Pitch is logarithmic, and music has far more energy in the bass: spread one, tame the other.
        const position = 3 * 190 ** (i / (BANDS - 1));
        const bin = Math.floor(position);
        const mix = position - bin;
        const value = ((data[bin] ?? 0) * (1 - mix) + (data[bin + 1] ?? 0) * mix) / 255;
        const target = real
          ? Math.min(1, value ** 2.2 * (0.78 + (i / BANDS) * 0.95))
          : playing
            ? 0.1 + 0.07 * Math.sin(time / 900 + i * 0.28)
            : 0.03;
        const level = levels[i] ?? 0;
        levels[i] = level + (target - level) * (target > level ? 0.45 : 0.12);
        energy += levels[i] ?? 0;
      }
      ctx.clearRect(0, 0, width, height);
      const slot = width / BANDS;
      const bar = slot * 0.56;
      for (let i = 0; i < BANDS; i++) {
        const h = Math.max(bar, (levels[i] ?? 0) * height * 0.94);
        ctx.fillStyle = `hsl(${hue + i * 0.9} 88% ${lightness + (levels[i] ?? 0) * 16}%)`;
        ctx.beginPath();
        ctx.roundRect(i * slot + (slot - bar) / 2, height - h, bar, h, bar / 2);
        ctx.fill();
      }
      // Nothing left to animate once the bars have settled.
      if (!playing && energy < BANDS * 0.035) cancelAnimationFrame(frame);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [playing, hue, lightness]);

  return <canvas ref={canvasRef} className={className} />;
}
