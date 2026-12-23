import { useEffect, useRef } from 'react';
import { audio, usePlayer } from './store';

const BANDS = 48;

/**
 * Real frequencies of what is playing. Stations that forbid reading their audio get a slow breathing
 * line instead: a sign of life that does not pretend to be a measurement.
 */
export function Spectrum({ className, hue }: { className?: string; hue: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playing = usePlayer((s) => s.status === 'playing');

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const data = new Uint8Array(256);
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
        // Log scale: bass would otherwise take the whole width.
        const bin = Math.floor(2 * (180 / 2) ** (i / BANDS));
        const target = real
          ? ((data[bin] ?? 0) / 255) ** 1.4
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
        ctx.fillStyle = `hsl(${hue + i * 0.9} 88% ${62 + (levels[i] ?? 0) * 18}%)`;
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
  }, [playing, hue]);

  return <canvas ref={canvasRef} className={className} />;
}
