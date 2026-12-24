import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { seeded } from '@/lib/hash';
import { isCalm } from '@/lib/motion';
import type { Season, Sort } from './weather';

interface Drop {
  x: number;
  y: number;
  /** 0 far, 1 close: closer is bigger and faster. */
  z: number;
  phase: number;
}

const CLOUDS: Partial<Record<Sort, number>> = { clouds: 6, rain: 7, storm: 8, snow: 6, fog: 4 };
const DROPS: Partial<Record<Sort, number>> = { rain: 110, storm: 150, snow: 90 };
const SEASON_DROPS: Record<Season, number> = { spring: 16, summer: 0, autumn: 20, winter: 0 };
const LEAVES = ['#d9772b', '#c44a2a', '#e0a83a'];
const PETALS = ['#ffd3e0', '#ffe6ee', '#f7b6cb'];
const FIREFLIES = 14;

/** One cloud, made of a few flat rounds. */
function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, seed: number) {
  const random = seeded(seed);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const at = (i - 2) / 2;
    const r = size * (0.34 - Math.abs(at) * 0.13 + random() * 0.08);
    ctx.moveTo(x + at * size * 0.62 + r, y - r * 0.5);
    ctx.arc(x + at * size * 0.62, y - r * 0.5, r, 0, Math.PI * 2);
  }
  ctx.roundRect(x - size * 0.8, y - size * 0.16, size * 1.6, size * 0.2, size * 0.1);
  ctx.fill();
}

/**
 * What falls from the sky, or only floats in it: rain, snow, clouds, and in good weather the leaves,
 * petals and fireflies of the season. It rests while nobody can see it.
 */
export function WeatherLayer({
  sort,
  season,
  dark,
  wind = 8,
  className,
}: {
  sort: Sort;
  season: Season | null;
  dark: boolean;
  wind?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const calm = isCalm();
    const ratio = Math.min(devicePixelRatio, 1.5);
    const random = seeded(sort.length * 31 + (season?.length ?? 0));
    const drops = (n: number): Drop[] =>
      Array.from({ length: n }, () => ({
        x: random(),
        y: random(),
        z: random(),
        phase: random() * 6.28,
      }));
    const falling = drops(DROPS[sort] ?? 0);
    const floating = sort === 'clear' && season ? drops(SEASON_DROPS[season]) : [];
    const lights = sort === 'clear' && season === 'summer' && dark ? drops(FIREFLIES) : [];
    const clouds = drops(CLOUDS[sort] ?? 0);
    const slant = Math.min(0.5, wind / 70);
    const ink = dark ? '150 165 205' : '255 255 255';

    const paint = (time: number) => {
      const { width, height } = canvas;
      // Small windows get fewer and smaller things, not a crowd.
      const crowd = Math.min(1, (width / ratio) * (height / ratio) * 0.0000035 + 0.22);
      ctx.clearRect(0, 0, width, height);
      clouds.forEach((c, i) => {
        if (i >= 3 + crowd * 6) return;
        const size = (70 + c.z * 90) * ratio * (0.6 + crowd * 0.6);
        const way = (time * (0.003 + c.z * 0.004) * (1 + wind / 30)) / 3;
        const x = (((c.x + way) % 1.3) - 0.15) * width;
        ctx.fillStyle = `rgb(${ink} / ${(dark ? 0.1 : 0.2) + c.z * (dark ? 0.1 : 0.24)})`;
        cloud(ctx, x, height * (0.12 + c.y * 0.3), size, i + 5);
      });
      if (sort === 'fog') {
        for (let i = 0; i < 4; i++) {
          const x = Math.sin(time * 0.06 + i * 2) * width * 0.08;
          const y = height * (0.5 + i * 0.12);
          const fade = ctx.createLinearGradient(0, y - height * 0.1, 0, y + height * 0.1);
          fade.addColorStop(0, `rgb(${ink} / 0)`);
          fade.addColorStop(0.5, `rgb(${ink} / ${dark ? 0.16 : 0.34})`);
          fade.addColorStop(1, `rgb(${ink} / 0)`);
          ctx.fillStyle = fade;
          ctx.fillRect(x - width * 0.1, y - height * 0.1, width * 1.2, height * 0.2);
        }
      }
      const shown = falling.length * crowd;
      if (sort === 'snow') {
        ctx.fillStyle = 'rgb(255 255 255 / 0.85)';
        ctx.beginPath();
        for (let i = 0; i < shown; i++) {
          const { x, y, z, phase } = falling[i] as Drop;
          const way = (y + time * (0.05 + z * 0.07)) % 1.05;
          const side = Math.sin(time * 0.7 + phase) * 0.012 + slant * way * 0.4;
          const r = (0.8 + z * 1.9) * ratio;
          const at = ((x + side) % 1) * width;
          ctx.moveTo(at + r, way * height);
          ctx.arc(at, way * height, r, 0, 6.29);
        }
        ctx.fill();
      } else if (shown) {
        for (const near of [false, true]) {
          ctx.strokeStyle = `rgb(215 228 255 / ${near ? 0.6 : 0.3})`;
          ctx.lineWidth = (near ? 1.4 : 0.9) * ratio;
          ctx.beginPath();
          for (let i = 0; i < shown; i++) {
            const { x, y, z } = falling[i] as Drop;
            if (z > 0.5 !== near) continue;
            const way = (y + time * (0.8 + z * 0.9)) % 1.1;
            const long = (9 + z * 13) * ratio;
            const at = ((x + slant * way * 0.35) % 1) * width;
            ctx.moveTo(at, way * height);
            ctx.lineTo(at + long * slant, way * height + long);
          }
          ctx.stroke();
        }
      }
      // Rare, short and never a full white screen.
      if (sort === 'storm' && !calm) {
        const beat = time % 9;
        if (beat < 0.22 && beat > 0.05) {
          ctx.fillStyle = 'rgb(214 224 255 / 0.2)';
          ctx.fillRect(0, 0, width, height);
        }
      }
      const colors = season === 'autumn' ? LEAVES : PETALS;
      floating.forEach(({ x, y, z, phase }, i) => {
        const way = (y + time * (0.018 + z * 0.02)) % 1.1;
        const at = (x + way * 0.18 + Math.sin(time * 0.8 + phase) * 0.02) % 1;
        const size = (2.4 + z * 3.4) * ratio * (0.7 + crowd * 0.5);
        ctx.save();
        ctx.translate(at * width, way * height);
        ctx.rotate(time * (0.5 + z) + phase);
        ctx.scale(1, 0.35 + Math.abs(Math.sin(time * 1.4 + phase)) * 0.65);
        ctx.fillStyle = colors[i % colors.length] as string;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, size, size * 0.55, 0, 0, 6.29);
        ctx.fill();
        ctx.restore();
      });
      lights.forEach(({ x, y, z, phase }) => {
        const glow = Math.max(0, Math.sin(time * (0.6 + z * 0.5) + phase)) ** 3;
        if (glow < 0.02) return;
        ctx.fillStyle = `rgb(255 226 120 / ${glow * 0.95})`;
        ctx.beginPath();
        const at = x + Math.sin(time * 0.2 + phase) * 0.03;
        const up = 0.62 + y * 0.3 + Math.cos(time * 0.27 + phase) * 0.03;
        ctx.arc(at * width, up * height, (1.2 + z) * ratio, 0, 6.29);
        ctx.fill();
      });
    };

    let frame = 0;
    let seen = true;
    const still = calm || !(falling.length + floating.length + lights.length + clouds.length);
    const run = (now: number) => {
      frame = requestAnimationFrame(run);
      if (!document.hidden) paint(now / 1000);
    };
    const go = () => {
      cancelAnimationFrame(frame);
      if (seen && !still) frame = requestAnimationFrame(run);
    };
    const resize = new ResizeObserver(() => {
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      paint(40);
    });
    resize.observe(canvas);
    const sight = new IntersectionObserver(([entry]) => {
      seen = entry?.isIntersecting ?? true;
      go();
    });
    sight.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      sight.disconnect();
    };
  }, [sort, season, dark, wind]);

  return (
    <canvas
      ref={ref}
      data-weather={sort}
      className={clsx('weather pointer-events-none size-full', className)}
    />
  );
}
