import clsx from 'clsx';
import { memo, useMemo, useState } from 'react';
import type { Station } from '@/catalog/format';
import { genreHue, primaryGenre } from '@/catalog/genres';
import { hash, seeded } from '@/lib/hash';

/** Stations sharing a genre share a colour family; the others get one of their own. */
export function stationHue(station: Pick<Station, 'id' | 'genres'>): number {
  const seed = hash(station.id);
  const base = genreHue(primaryGenre(station.genres));
  return base === null ? seed % 360 : (base + (seed % 24) - 12 + 360) % 360;
}

function monogram(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !/^(r[aá]dio|fm|am|the|la|el|a|o|de|web)$/i.test(w));
  const [first = name, second] = words;
  if (/^\d/.test(first)) return first.slice(0, 3);
  return ((first[0] ?? '') + (second?.[0] ?? first[1] ?? '')).toLocaleUpperCase();
}

/**
 * Artwork drawn from the station's identity, like a waveform only it has. Shown while the logo
 * loads and whenever there is no usable one, so a broken image is never seen.
 */
function GeneratedArt({ station }: { station: Pick<Station, 'id' | 'name' | 'genres'> }) {
  const art = useMemo(() => {
    const seed = hash(station.id);
    const random = seeded(seed);
    const hue = stationHue(station);
    const second = (hue + 28 + random() * 40) % 360;
    const cx = 12 + random() * 76;
    const cy = random() > 0.5 ? 88 + random() * 16 : -4 - random() * 12;
    const rings = Array.from({ length: 7 }, (_, i) => ({
      r: 16 + i * (12 + random() * 3),
      width: 1.2 + random() * 5.5,
      opacity: 0.16 + random() * 0.38,
    }));
    const bars = Array.from({ length: 13 }, (_, i) => ({
      x: 7 + i * 7.2,
      h: 8 + Math.abs(Math.sin(i * (0.4 + random() * 0.5) + seed)) * 52 * (0.5 + random() * 0.5),
      opacity: 0.2 + random() * 0.4,
    }));
    return { hue, second, cx, cy, rings, bars, kind: seed % 3, id: `art-${seed.toString(36)}` };
  }, [station]);

  const ink = `hsl(${art.second} 90% 82%)`;
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
      <defs>
        <linearGradient id={art.id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${art.hue} 62% 40%)`} />
          <stop offset="1" stopColor={`hsl(${art.second} 58% 20%)`} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${art.id})`} />
      {art.kind === 0 &&
        art.rings.map((ring) => (
          <circle
            key={ring.r}
            cx={art.cx}
            cy={art.cy}
            r={ring.r}
            fill="none"
            stroke={ink}
            strokeWidth={ring.width}
            opacity={ring.opacity}
          />
        ))}
      {art.kind === 1 &&
        art.bars.map((bar) => (
          <rect
            key={bar.x}
            x={bar.x - 2.2}
            y={50 - bar.h / 2}
            width="4.4"
            height={bar.h}
            rx="2.2"
            fill={ink}
            opacity={bar.opacity}
          />
        ))}
      {art.kind === 2 &&
        art.rings.map((ring, i) => (
          <path
            key={ring.r}
            d={`M-5 ${30 + i * 11} Q25 ${30 + i * 11 - ring.width * 4} 50 ${30 + i * 11} T105 ${30 + i * 11}`}
            fill="none"
            stroke={ink}
            strokeWidth={ring.width * 0.8}
            opacity={ring.opacity}
          />
        ))}
      <text
        x="50"
        y="51"
        fill="#fff"
        fontSize={monogram(station.name).length > 2 ? 27 : 34}
        fontWeight="760"
        textAnchor="middle"
        dominantBaseline="central"
        style={{ fontStretch: '125%', letterSpacing: '-0.04em' }}
      >
        {monogram(station.name)}
      </text>
    </svg>
  );
}

/** Favicons blown up to artwork size look worse than no logo. */
const MIN_LOGO_PX = 56;

export const StationArt = memo(function StationArt({
  station,
  className,
  eager = false,
}: {
  station: Station;
  className?: string;
  eager?: boolean;
}) {
  const [logo, setLogo] = useState<{ src: string; ok: boolean } | null>(null);
  const loaded = logo?.src === station.logo && logo.ok;
  const failed = logo?.src === station.logo && !logo.ok;

  return (
    <div className={clsx('relative isolate overflow-hidden bg-raised', className)}>
      <GeneratedArt station={station} />
      {station.logo && !failed && (
        <div
          className={clsx(
            'absolute inset-0 bg-white transition-opacity duration-500',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        >
          <img
            key={station.logo}
            src={station.logo}
            alt=""
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            className="size-full object-contain"
            onLoad={({ currentTarget: img }) =>
              setLogo({
                src: station.logo,
                ok: Math.min(img.naturalWidth, img.naturalHeight) >= MIN_LOGO_PX,
              })
            }
            onError={() => setLogo({ src: station.logo, ok: false })}
          />
        </div>
      )}
    </div>
  );
});
