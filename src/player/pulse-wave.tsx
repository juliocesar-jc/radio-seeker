import { type RefObject, useEffect, useRef } from 'react';
import { useTheme } from '@/settings/theme';

/** Receives the bands of what is on air, from bass to treble, and how strong the bass is. */
export type SoundListener = (levels: Float32Array, bass: number) => void;

/** How much of the artwork's size the canvas goes past it on each side. */
const MARGIN = 0.24;
const SIDE_POINTS = 22;
const CORNER_POINTS = 14;
const TURN = Math.PI * 2;

/** From the closest to the furthest. The further, the later it answers: the beat travels outwards. */
const LAYERS = [
  { reach: 0.34, alpha: 0.5, answer: 0.5, turn: 0.55 },
  { reach: 0.66, alpha: 0.28, answer: 0.24, turn: -0.4 },
  { reach: 1, alpha: 0.15, answer: 0.13, turn: 0.28 },
];

/** Points around a square with round corners, each with the direction that leaves it. */
function outline(half: number, corner: number) {
  const inner = half - corner;
  // The top side, from left to right, and the corner after it. The other three are this one turned.
  const side = [
    ...Array.from({ length: SIDE_POINTS }, (_, i) => ({
      x: inner * ((2 * i) / SIDE_POINTS - 1),
      y: -half,
      nx: 0,
      ny: -1,
    })),
    ...Array.from({ length: CORNER_POINTS }, (_, i) => {
      const angle = (i / CORNER_POINTS) * (Math.PI / 2);
      const [nx, ny] = [Math.sin(angle), -Math.cos(angle)];
      return { x: inner + nx * corner, y: -inner + ny * corner, nx, ny };
    }),
  ];
  return [0, 1, 2, 3].flatMap((quarter) => {
    const [cos, sin] = [Math.cos((quarter * Math.PI) / 2), Math.sin((quarter * Math.PI) / 2)];
    return side.map((point) => {
      const x = point.x * cos - point.y * sin;
      const y = point.x * sin + point.y * cos;
      return {
        x,
        y,
        nx: point.nx * cos - point.ny * sin,
        ny: point.nx * sin + point.ny * cos,
        angle: Math.atan2(y, x),
      };
    });
  });
}

/** The sound leaving the artwork: soft waves of the station's colour that swell with each beat. */
export function PulseWave({
  listener,
  hue,
  corner,
}: {
  /** Filled with what draws the next frame. */
  listener: RefObject<SoundListener | null>;
  hue: number;
  /** Radius of the artwork's corners, in pixels. */
  corner: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();

  // biome-ignore lint/correctness/useExhaustiveDependencies: the colour follows the station and theme.
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ratio = Math.min(devicePixelRatio, 2);
    ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--ridge');
    const color = ctx.fillStyle;
    const swell = LAYERS.map(() => 0);
    let points: ReturnType<typeof outline> = [];
    let room = 0;

    listener.current = (levels, bass) => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      const time = performance.now() / 1000;
      const mean = (from: number, to: number) => {
        let sum = 0;
        for (let i = from; i < to; i++) sum += levels[i] ?? 0;
        return sum / (to - from);
      };
      const body = mean(8, 28);
      const air = mean(28, 56);
      const energy = Math.min(1, bass * 0.75 + body * 0.6);
      ctx.fillStyle = color;
      // The furthest first, so the closer ones add to it.
      for (let i = LAYERS.length - 1; i >= 0; i--) {
        const layer = LAYERS[i];
        if (!layer) continue;
        const level = (swell[i] ?? 0) + (energy - (swell[i] ?? 0)) * layer.answer;
        swell[i] = level;
        if (level < 0.012) continue;
        const spin = time * layer.turn * TURN * 0.35 + i * 1.7;
        ctx.globalAlpha = layer.alpha * Math.min(1, level * 5);
        const edge = points.map(({ x, y, nx, ny, angle }) => {
          const wave =
            0.5 * Math.sin(3 * angle + spin) +
            (0.14 + body * 0.5) * Math.sin(5 * angle - spin * 1.6 + 1) +
            air * 0.5 * Math.sin(8 * angle + spin * 2.3);
          // Never down to nothing, which would leave a sharp point.
          const away = room * layer.reach * level * 0.6 * Math.exp(wave * 0.62);
          return [width / 2 + x + nx * away, height / 2 + y + ny * away] as const;
        });
        ctx.beginPath();
        // Curves through the middle of each step: no corner is left at any size.
        edge.forEach(([x, y], at) => {
          const [nextX, nextY] = edge[(at + 1) % edge.length] ?? [x, y];
          if (at === 0) {
            const [lastX, lastY] = edge.at(-1) ?? [x, y];
            ctx.moveTo((lastX + x) / 2, (lastY + y) / 2);
          }
          ctx.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
        });
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const observer = new ResizeObserver(() => {
      const size = canvas.clientWidth * ratio;
      canvas.width = size;
      canvas.height = size;
      const art = size / (1 + MARGIN * 2);
      // A little inside, so no gap shows between the artwork and the first wave.
      points = outline(art / 2 - ratio, corner * ratio);
      room = art * MARGIN * 0.96;
    });
    observer.observe(canvas);
    return () => {
      listener.current = null;
      observer.disconnect();
    };
  }, [hue, theme, corner, listener]);

  return (
    <canvas
      ref={ref}
      className="pulse-wave pointer-events-none absolute"
      style={{ inset: `${-MARGIN * 100}%`, width: `${100 + MARGIN * 200}%`, aspectRatio: 1 }}
    />
  );
}
