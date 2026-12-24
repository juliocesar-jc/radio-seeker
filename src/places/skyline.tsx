import clsx from 'clsx';
import { memo, useMemo } from 'react';
import { hash, seeded } from '@/lib/hash';
import type { Season } from '@/weather/weather';

const W = 1200;
const H = 260;
const INK = '#0a1024';

interface Building {
  x: number;
  width: number;
  height: number;
  roof: 'flat' | 'point' | 'step' | 'dome' | 'mast';
  windows: { x: number; y: number; delay: number }[];
}

function build(seed: number, size: number): Building[] {
  const random = seeded(seed);
  const roofs = ['flat', 'flat', 'flat', 'point', 'step', 'dome', 'mast'] as const;
  const result: Building[] = [];
  // Every city has a centre of its own, higher than the rest.
  const centre = 0.3 + random() * 0.4;
  for (let x = -8; x < W + 8; ) {
    const width = 24 + random() * 42;
    const near = Math.exp(-(((x / W - centre) / 0.2) ** 2));
    const height = 26 + random() * 38 + (near * 0.8 + 0.2) * random() ** 1.4 * 170 * size;
    const roof = height < 60 ? 'flat' : (roofs[Math.floor(random() * roofs.length)] ?? 'flat');
    const windows: Building['windows'] = [];
    for (let y = 14; y < height - 12; y += 15)
      for (let at = 7; at < width - 8; at += 11)
        if (random() > 0.7) windows.push({ x: at, y, delay: random() });
    result.push({ x, width, height, roof, windows });
    x += width + (random() > 0.85 ? 10 : 1.5);
  }
  return result;
}

function outline({ x, width, height, roof }: Building): string {
  const top = H - height;
  const middle = x + width / 2;
  const right = x + width;
  const start = `M${x} ${H}V${top}`;
  if (roof === 'point') return `${start}L${middle} ${top - width * 0.45}L${right} ${top}V${H}Z`;
  if (roof === 'step')
    return `${start}H${x + width * 0.22}V${top - 13}H${right - width * 0.22}V${top}H${right}V${H}Z`;
  if (roof === 'dome')
    return `${start}Q${x} ${top - width * 0.5} ${middle} ${top - width * 0.5}T${right} ${top}V${H}Z`;
  if (roof === 'mast')
    return `${start}H${middle - 1.2}V${top - 34}H${middle + 1.2}V${top}H${right}V${H}Z`;
  return `${start}H${right}V${H}Z`;
}

const CROWNS: Record<Season | 'always', string> = {
  spring: '#5a4a6e',
  summer: '#16332f',
  autumn: '#6a3520',
  winter: '#2a3152',
  always: '#16332f',
};

/** A city nobody drew: grown from its name, taller the more radios it has. */
export const Skyline = memo(function Skyline({
  name,
  stations,
  night,
  season,
  snow = false,
  className,
}: {
  name: string;
  stations: number;
  night: boolean;
  season: Season | null;
  /** White roofs. */
  snow?: boolean;
  className?: string;
}) {
  const { near, far, trees } = useMemo(() => {
    const seed = hash(name);
    const size = Math.min(1, 0.22 + Math.log10(stations + 1) / 2.6);
    const random = seeded(seed + 9);
    return {
      near: build(seed, size),
      far: build(seed + 1, size * 0.95),
      trees: Array.from({ length: 26 }, () => ({ x: random() * W, r: 6 + random() * 8 })),
    };
  }, [name, stations]);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className={clsx('city-skyline', className)}
    >
      <g transform={`translate(-30 -26) scale(1.05 1)`} opacity="0.34">
        <path d={far.map(outline).join('')} fill={INK} />
        <rect x="0" y={H - 1} width={W} height="40" fill={INK} />
      </g>
      <path d={near.map(outline).join('')} fill={INK} />
      {snow &&
        near
          .filter((b) => b.roof === 'flat')
          .map((b) => (
            <rect
              key={b.x}
              x={b.x}
              y={H - b.height - 2}
              width={b.width}
              height="5"
              rx="2"
              fill="#eef3ff"
            />
          ))}
      {night &&
        near.map((b) => (
          <g key={b.x} fill="#ffc97d">
            {b.windows.map((w) => (
              <rect
                key={`${w.x}-${w.y}`}
                className="city-window"
                x={b.x + w.x}
                y={H - b.height + w.y}
                width="3.4"
                height="5"
                style={{ animationDelay: `${(w.delay * 1.6).toFixed(2)}s` }}
              />
            ))}
          </g>
        ))}
      <g fill={CROWNS[season ?? 'always']}>
        {trees.map((tree) => (
          <circle key={tree.x} cx={tree.x} cy={H - tree.r * 0.8} r={tree.r} />
        ))}
      </g>
    </svg>
  );
});
