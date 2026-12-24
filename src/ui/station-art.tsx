import clsx from 'clsx';
import { memo, useMemo, useState } from 'react';
import type { Station } from '@/catalog/format';
import { genreHue, primaryGenre } from '@/catalog/genres';
import { hash, seeded } from '@/lib/hash';
import { perceptualHue } from '@/lib/hue';

/** OKLCH hue. Stations sharing a genre share a colour family; the others get one of their own. */
export function stationHue(station: Pick<Station, 'id' | 'genres'>): number {
  const seed = hash(station.id);
  const base = genreHue(primaryGenre(station.genres));
  return perceptualHue(base === null ? seed : base + (seed % 24) - 12);
}

export function monogram(name: string): string {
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
export function GeneratedArt({
  station,
  plain,
}: {
  station: Pick<Station, 'id' | 'name' | 'genres'>;
  /** Leaves out the initials, to serve as a background. */
  plain: boolean;
}) {
  const art = useMemo(() => {
    const seed = hash(station.id);
    const random = seeded(seed);
    const hue = stationHue(station);
    const second = (hue + 8 + random() * 26) % 360;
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
    return { hue, second, cx, cy, rings, bars, kind: seed % 6, id: `art-${seed.toString(36)}` };
  }, [station]);

  const ink = `oklch(0.88 0.1 ${art.second})`;
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
      <defs>
        <linearGradient id={art.id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`oklch(0.5 0.13 ${art.hue})`} />
          <stop offset="1" stopColor={`oklch(0.3 0.09 ${art.second})`} />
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
      {/* A dial seen from the front. */}
      {art.kind === 3 &&
        Array.from({ length: 40 }, (_, i) => (
          <line
            // biome-ignore lint/suspicious/noArrayIndexKey: the marks never move.
            key={i}
            x1="50"
            y1={i % 5 ? 8 : 4}
            x2="50"
            y2="16"
            stroke={ink}
            strokeWidth={i % 5 ? 1 : 2}
            opacity={i % 5 ? 0.35 : 0.7}
            transform={`rotate(${i * 9} 50 50)`}
          />
        ))}
      {/* Waves leaving a mast. */}
      {art.kind === 4 &&
        art.rings.map((ring, i) => (
          <path
            key={ring.r}
            d={`M${50 - i * 9} ${96 - i * 13} A ${10 + i * 10} ${10 + i * 10} 0 0 1 ${50 + i * 9} ${96 - i * 13}`}
            fill="none"
            stroke={ink}
            strokeWidth={ring.width * 0.7}
            strokeLinecap="round"
            opacity={0.6 - i * 0.06}
          />
        ))}
      {/* The holes of a loudspeaker. */}
      {art.kind === 5 &&
        Array.from({ length: 81 }, (_, i) => {
          const [x, y] = [10 + (i % 9) * 10, 10 + Math.floor(i / 9) * 10];
          const near = Math.max(0, 1 - Math.hypot(x - art.cx, y - art.cy) / 110);
          return (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: the holes never move.
              key={i}
              cx={x}
              cy={y}
              r={0.8 + near * 3.2}
              fill={ink}
              opacity={0.18 + near * 0.4}
            />
          );
        })}
      {!plain && (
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
      )}
    </svg>
  );
}

/** Favicons blown up to artwork size look worse than no logo. */
const MIN_LOGO_PX = 56;
/** Below this, a logo filling the big artwork would be a blur: it becomes a badge instead. */
const MIN_LARGE_LOGO_PX = 220;

/** Logos seen in this visit: shown at once from then on, instead of fading in again. */
const seen = new Map<string, number>();

export const StationArt = memo(function StationArt({
  station,
  className,
  large = false,
}: {
  station: Station;
  className?: string;
  /** Shown alone at full size: loads first and needs a sharper logo. */
  large?: boolean;
}) {
  const [ready, setReady] = useState('');
  const [instant] = useState(() => seen.has(station.logo));
  const size = seen.get(station.logo) ?? null;
  const settle = (value: number) => {
    seen.set(station.logo, value);
    setReady(station.logo);
  };
  const loaded = size !== null && size >= MIN_LOGO_PX;
  // Known is not the same as here: some servers make the browser fetch their logo every time.
  const visible = loaded && ready === station.logo;
  const failed = size !== null && !loaded;
  const badge = large && loaded && size < MIN_LARGE_LOGO_PX;

  return (
    <div data-art className={clsx('relative isolate overflow-hidden bg-raised', className)}>
      <GeneratedArt station={station} plain={badge} />
      {station.logo && !failed && (
        <div
          className={clsx(
            'absolute overflow-hidden bg-white',
            'transition-opacity',
            instant ? 'duration-150' : 'duration-500',
            badge ? 'inset-[29%] rounded-[22%]' : 'inset-0',
            visible ? 'opacity-100' : 'opacity-0',
          )}
        >
          <img
            key={station.logo}
            // Nothing to wait for when it comes from the cache.
            ref={(img) => {
              if (img?.complete && img.naturalWidth) setReady(station.logo);
            }}
            src={station.logo}
            alt=""
            loading={large ? 'eager' : 'lazy'}
            // One already seen must be there from the first frame, or a flying cover starts out blank.
            decoding={instant ? 'sync' : 'async'}
            referrerPolicy="no-referrer"
            draggable={false}
            className="size-full object-contain"
            onLoad={({ currentTarget: img }) =>
              settle(Math.min(img.naturalWidth, img.naturalHeight))
            }
            onError={() => settle(0)}
          />
        </div>
      )}
    </div>
  );
});
