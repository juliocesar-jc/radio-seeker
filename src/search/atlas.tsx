import { useEffect, useMemo, useRef, useState } from 'react';
import type { Place } from '@/catalog/format';
import { isCalm } from '@/lib/motion';
import { isActive, usePlayer } from '@/player/store';
import { useTheme } from '@/settings/theme';
import { ATLAS_RATIO, atlasGrid, atlasPoint, constellation, glowOf } from './atlas-grid';

const WAVE_MS = 420;
const LIGHT_MS = 380;
/** All lines, and each one. */
const LINES_MS = 700;
const LINE_MS = 320;

/**
 * Where in the world the results are. Lights go on and off while typing, in a wave from the middle.
 * It repeats what the country filter says, so it is hidden from screen readers.
 */
export function Atlas({
  places,
  counts,
  tied,
  onCountry,
  className,
}: {
  places: readonly Place[];
  counts: Int32Array | null;
  /** Draws the results as a constellation. For everything at once it would say nothing. */
  tied: boolean;
  onCountry: (code: string) => void;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const theme = useTheme();
  const playing = usePlayer((s) => (isActive(s.status) ? s.station?.place : null));
  const grid = useMemo(() => atlasGrid(places, width < 480 ? 92 : 132), [places, width]);
  /** What each dot shows right now, so an interrupted change goes on from there. */
  const lit = useRef<{ grid: typeof grid; levels: Float32Array } | null>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the theme changes the colours read here.
  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext('2d');
    if (!element || !ctx || !width) return;
    const scale = Math.min(2, devicePixelRatio);
    element.width = Math.round(width * scale);
    element.height = Math.round((width / ATLAS_RATIO) * scale);
    const styles = getComputedStyle(element);
    const land = styles.getPropertyValue('--color-line-strong');
    const light = styles.getPropertyValue('--color-tuned');
    const step = element.width / grid.columns;
    const { cells } = grid;
    const from =
      lit.current?.grid === grid ? lit.current.levels.slice() : new Float32Array(cells.length);
    const levels = new Float32Array(cells.length);
    lit.current = { grid, levels };
    const weights = cells.map((cell) =>
      counts ? cell.places.reduce((sum, i) => sum + (counts[i] ?? 0), 0) : 0,
    );
    const goal = weights.map(glowOf);
    const lines = tied ? constellation(grid, weights) : [];
    const delay = cells.map(
      ({ x, y }) =>
        Math.min(1, Math.hypot(x / grid.columns - 0.5, (y / grid.rows - 0.5) * 0.5) * 1.8) *
        WAVE_MS,
    );

    const dot = (x: number, y: number, radius: number) => {
      ctx.moveTo((x + 0.5) * step + radius, (y + 0.5) * step);
      ctx.arc((x + 0.5) * step, (y + 0.5) * step, radius, 0, Math.PI * 2);
    };
    const paint = (elapsed: number) => {
      ctx.clearRect(0, 0, element.width, element.height);
      ctx.fillStyle = land;
      ctx.beginPath();
      for (const { x, y } of cells) dot(x, y, step * 0.24);
      ctx.fill();
      ctx.strokeStyle = light;
      ctx.lineWidth = Math.max(1, step * 0.13);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      lines.forEach(({ from: a, to: b }, i) => {
        const [p, q] = [cells[a], cells[b]];
        const start = WAVE_MS + (i / lines.length) * LINES_MS;
        const t = Math.min(1, Math.max(0, (elapsed - start) / LINE_MS));
        if (!p || !q || !t) return;
        const way = 1 - (1 - t) ** 3;
        ctx.moveTo((p.x + 0.5) * step, (p.y + 0.5) * step);
        ctx.lineTo((p.x + (q.x - p.x) * way + 0.5) * step, (p.y + (q.y - p.y) * way + 0.5) * step);
      });
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = light;
      cells.forEach(({ x, y }, i) => {
        const t = Math.min(1, Math.max(0, (elapsed - (delay[i] ?? 0)) / LIGHT_MS));
        const [was = 0, will = 0] = [from[i], goal[i]];
        // A dot being lit swells a little past its size, then rests.
        const swell = will > was ? Math.sin(t * Math.PI) * 0.35 : 0;
        const level = was + (will - was) * (1 - (1 - t) ** 3);
        levels[i] = level;
        if (level < 0.02) return;
        ctx.globalAlpha = Math.min(1, 0.35 + level * 0.65);
        ctx.beginPath();
        dot(x, y, step * (0.16 + level * 0.36 + swell * 0.4));
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    };

    const whole = WAVE_MS + Math.max(LIGHT_MS, lines.length ? LINES_MS + LINE_MS : 0);
    if (isCalm()) return paint(whole);
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      paint(now - start);
      if (now - start < whole) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [grid, counts, tied, width, theme]);

  const pick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    let best: Place | null = null;
    let nearest = 0.03;
    places.forEach((place, i) => {
      if (!counts?.[i]) return;
      const at = atlasPoint(place);
      const distance = Math.hypot(at.x - x, (at.y - y) / ATLAS_RATIO);
      if (distance < nearest) {
        nearest = distance;
        best = place;
      }
    });
    if (best) onCountry((best as Place).country);
  };

  const here = playing && atlasPoint(playing);
  return (
    <div aria-hidden="true" className={className}>
      <div className="relative" style={{ aspectRatio: ATLAS_RATIO }}>
        <canvas ref={canvas} onClick={pick} className="size-full cursor-pointer" />
        {here && (
          <span
            className="broadcast pointer-events-none absolute size-2.5 -translate-1/2 rounded-full bg-needle"
            style={{ left: `${here.x * 100}%`, top: `${here.y * 100}%` }}
          />
        )}
      </div>
    </div>
  );
}
