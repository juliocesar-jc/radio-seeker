import clsx from 'clsx';
import { type KeyboardEvent, type PointerEvent, useMemo, useRef } from 'react';
import type { Place } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { seeded } from '@/lib/hash';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const W = 1200;
const H = 360;
const SLOT = W / 24;

/** Sky from midnight to midnight, left to right. */
const SKY = [
  ['0', '#060a1c'],
  ['0.16', '#121a45'],
  ['0.27', '#3f5f9e'],
  ['0.36', '#5fa3d8'],
  ['0.5', '#3f97dc'],
  ['0.64', '#5b9fd4'],
  ['0.74', '#465c99'],
  ['0.85', '#161d4c'],
  ['1', '#060a1c'],
] as const;

/** Dawn and dusk burn at the horizon, not across the whole sky. */
const GLOWS = [
  { id: 'dawn', hour: 6.2, inner: '#ffd9a0', outer: '#f0705f' },
  { id: 'dusk', hour: 17.9, inner: '#ffc169', outer: '#e2515c' },
] as const;

const wrap = (hour: number) => (hour + 24) % 24;

/** Height of the sun or moon over the horizon across the day. */
const arcY = (x: number) => {
  const hour = x / SLOT - 0.5;
  const phase = hour >= 6 && hour <= 18 ? (hour - 6) / 12 : wrap(hour - 18) / 12;
  return 176 - Math.sin(phase * Math.PI) * 118;
};

/** How many stations live in each local hour at this very moment. */
export function stationsPerHour(
  places: Place[],
  totals: Int32Array,
  hourOf: (tz: string) => number,
): number[] {
  const hours = new Map<string, number>();
  const counts = HOURS.map(() => 0);
  for (const place of places) {
    let hour = hours.get(place.tz);
    if (hour === undefined) {
      hour = hourOf(place.tz);
      hours.set(place.tz, hour);
    }
    counts[hour] = (counts[hour] ?? 0) + (totals[place.index] ?? 0);
  }
  return counts;
}

/**
 * The whole day happening at once. The skyline is real: each hour is as tall as the number of
 * stations living it now. Moving the sun chooses the hour to listen to.
 */
export function SunBand({
  hour,
  here,
  counts,
  onChange,
  title,
  hint,
}: {
  hour: number;
  /** The listener's own hour. */
  here: number;
  counts: number[];
  onChange: (hour: number) => void;
  title: string;
  hint: string;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const ref = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...counts);

  const skyline = useMemo(() => {
    const random = seeded(7);
    return HOURS.flatMap((h) => {
      // Square root: Europe's evening would flatten everyone else.
      const height = 14 + Math.sqrt((counts[h] ?? 0) / max) * 116;
      return [0, 1, 2, 3].map((i) => ({
        key: `${h}-${i}`,
        hour: h,
        x: h * SLOT + 3 + i * 11.6,
        width: 9.4,
        height: height * (0.62 + random() * 0.38),
        lights: Array.from({ length: 5 }, () => random()),
      }));
    });
  }, [counts, max]);

  const stars = useMemo(() => {
    const random = seeded(3);
    return Array.from({ length: 70 }, (_, id) => {
      const side = random() > 0.5;
      return {
        id,
        x: side ? random() * 23 : 100 - random() * 20,
        y: random() * 47,
        r: 0.6 + random() * 1.3,
      };
    });
  }, []);

  const pick = (event: PointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const next = Math.floor(((event.clientX - box.left) / box.width) * 24);
    onChange(Math.min(23, Math.max(0, next)));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    onChange(wrap(hour + step));
  };

  const x = (hour + 0.5) * SLOT;
  const daylight = hour >= 6 && hour < 18;

  return (
    <section className="relative overflow-hidden rounded-[32px] text-white shadow-float">
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={23}
        aria-valuenow={hour}
        aria-valuetext={`${i18n.hour(hour)}, ${i18n.count('stations', counts[hour] ?? 0)}`}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pick(event);
        }}
        onPointerMove={(event) => event.buttons === 1 && pick(event)}
        className="relative h-[380px] cursor-ew-resize touch-pan-y select-none outline-offset-[-6px] sm:h-[400px]"
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="sky">
              {SKY.map(([offset, color]) => (
                <stop key={offset} offset={offset} stopColor={color} />
              ))}
            </linearGradient>
            {GLOWS.map((glow) => (
              <radialGradient
                key={glow.id}
                id={glow.id}
                cx="0.5"
                cy="1"
                r="1"
                gradientTransform="translate(0.25 0) scale(0.5 1)"
              >
                <stop offset="0" stopColor={glow.inner} stopOpacity="0.98" />
                <stop offset="0.38" stopColor={glow.outer} stopOpacity="0.72" />
                <stop offset="1" stopColor={glow.outer} stopOpacity="0" />
              </radialGradient>
            ))}
            <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.95" stopColor="#ffe9cf" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.42" />
            </linearGradient>
          </defs>
          <rect width={W} height={H} fill="url(#sky)" />
          {GLOWS.map((glow) => (
            <rect
              key={glow.id}
              x={glow.hour * SLOT - 330}
              y={H - 330}
              width={660}
              height={330}
              fill={`url(#${glow.id})`}
            />
          ))}
          <rect width={W} height={H} fill="url(#haze)" />
          <rect
            x={hour * SLOT}
            y={arcY(x)}
            width={SLOT}
            height={H - arcY(x)}
            fill="url(#beam)"
            style={{ transition: 'x .35s cubic-bezier(.22,1,.36,1), y .35s, height .35s' }}
          />
          {skyline.map((b) => (
            <g
              key={b.key}
              opacity={b.hour === hour ? 1 : 0.62}
              style={{ transition: 'opacity .3s' }}
            >
              <rect x={b.x} y={H - b.height} width={b.width} height={b.height} fill="#0a1024" />
              {/* Lights on where it is night. */}
              {(b.hour === hour || b.hour < 6 || b.hour > 18) &&
                b.lights.map((light, i) =>
                  light > 0.45 && b.height > 26 + i * 13 ? (
                    <rect
                      key={light}
                      x={b.x + (light > 0.72 ? 5.4 : 1.8)}
                      y={H - b.height + 7 + i * 13}
                      width="2.4"
                      height="3.6"
                      fill="#ffc97d"
                    />
                  ) : null,
                )}
            </g>
          ))}
        </svg>

        {/* Stars, sun and moon live outside the stretched SVG, so they stay round. */}
        <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
          {stars.map((star) => (
            <circle
              key={star.id}
              cx={`${star.x}%`}
              cy={`${star.y}%`}
              r={star.r}
              fill="#fff"
              opacity="0.75"
            />
          ))}
        </svg>
        <div
          aria-hidden="true"
          className={clsx(
            'pointer-events-none absolute size-13 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left,top,background-color,box-shadow] duration-350 ease-out-soft',
            daylight
              ? 'bg-[#fff3cf] shadow-[0_0_60px_18px_rgb(255_226_150/.75)]'
              : 'bg-[#e6ecff] shadow-[0_0_44px_8px_rgb(190_208_255/.45),inset_-9px_-5px_0_0_#aab7dd]',
          )}
          style={{ left: `${(x / W) * 100}%`, top: `${(arcY(x) / H) * 100}%` }}
        />
        <div
          className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center transition-[left] duration-350 ease-out-soft"
          style={{
            left: `clamp(3.6rem, ${(x / W) * 100}%, calc(100% - 3.6rem))`,
            bottom: '9.6rem',
          }}
        >
          <span className="narrow rounded-full bg-black/45 px-3.5 py-1.5 text-[22px] leading-none backdrop-blur-md">
            {i18n.hour(hour)}
          </span>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-[#0a1024]">
          {HOURS.filter((h) => h % 3 === 0 || h === here).map((h) => (
            <span
              key={h}
              className={clsx(
                'narrow absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[13px] whitespace-nowrap',
                h === here ? 'z-10 rounded-full bg-[#ffb65c] px-2 text-[#221200]' : 'text-white/70',
                Math.abs(h - here) < 2 && h !== here && 'max-sm:hidden',
              )}
              style={{ left: `clamp(1rem, ${((h + 0.5) / 24) * 100}%, calc(100% - 1rem))` }}
            >
              {h === here ? t('discover.now') : String(h).padStart(2, '0')}
            </span>
          ))}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 p-6 text-center [text-shadow:0_1px_18px_rgb(0_10_40/.45)] sm:p-8">
        <h1 className="wide text-[clamp(1.6rem,4.4vw,3.1rem)] leading-[1.05] text-balance">
          {title}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-[15px] text-balance sm:text-base">{hint}</p>
      </div>
    </section>
  );
}
