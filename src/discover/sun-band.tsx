import clsx from 'clsx';
import { type KeyboardEvent, type PointerEvent, useMemo, useRef } from 'react';
import type { Place } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { seeded } from '@/lib/hash';
import { Sky } from './sky';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const W = 1200;
const H = 360;
const SLOT = W / 24;

const wrap = (hour: number) => (hour + 24) % 24;

/** Height of the sun or moon over the horizon across the day. */
const arcY = (x: number) => {
  const hour = x / SLOT - 0.5;
  const phase = hour >= 6 && hour <= 18 ? (hour - 6) / 12 : wrap(hour - 18) / 12;
  return 276 - Math.sin(phase * Math.PI) * 78;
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
 * The sky of the hour being listened to, over a skyline that is real: from midnight on the left to
 * midnight on the right, each hour is as tall as the number of stations living it now. Moving the
 * sun changes the hour.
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
    const all = Array.from({ length: 190 }, (_, id) => ({
      id,
      x: random() * 100,
      y: random() ** 1.3 * 66,
      r: 0.6 + random() * 1.3,
    }));
    // None behind the words.
    return all.filter((star) => star.y > 40 || star.x < 14 || star.x > 86);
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
  const starlight = hour < 5 || hour > 19 ? 1 : hour === 5 || hour === 19 ? 0.4 : 0;

  return (
    <section className="relative overflow-hidden rounded-[32px] text-white">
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
        className="relative h-[340px] cursor-ew-resize touch-pan-y select-none outline-offset-[-6px] sm:h-[400px] flat:h-[250px]"
      >
        <Sky
          hour={hour}
          sun={{ x: (x / W) * 100, y: (arcY(x) / H) * 100 }}
          className="absolute inset-0"
        />
        {/* Stars, sun and moon live outside the stretched skyline, so they stay round. */}
        <svg
          className="pointer-events-none absolute inset-0 size-full transition-opacity duration-700"
          style={{ opacity: starlight }}
          aria-hidden="true"
        >
          {stars.map((star) => (
            <circle
              key={star.id}
              // On phones the words reach further down.
              className={star.y < 66 && star.x > 14 && star.x < 86 ? 'max-sm:hidden' : undefined}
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
            'pointer-events-none absolute size-10 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left,top,background-color] duration-450 ease-out-soft sm:size-14',
            daylight ? 'bg-[#fff3cf]' : 'bg-[#e6ecff]',
          )}
          style={{ left: `${(x / W) * 100}%`, top: `${(arcY(x) / H) * 100}%` }}
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.42" />
            </linearGradient>
          </defs>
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
                      style={
                        b.hour === hour
                          ? { animation: `window-on .3s ${(b.x % SLOT) * 6 + i * 45}ms backwards` }
                          : undefined
                      }
                    />
                  ) : null,
                )}
            </g>
          ))}
        </svg>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-[#0a1024]">
          {HOURS.filter((h) => (h % 3 === 0 && Math.abs(h - hour) > 1) || h === here).map((h) => (
            <span
              key={h}
              className={clsx(
                'narrow absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[13px] whitespace-nowrap',
                h === here ? 'z-10 rounded-full bg-[#ffb65c] px-2 text-[#221200]' : 'text-white/70',
                Math.abs(h - here) < 3 && h !== here && 'max-sm:hidden',
              )}
              style={{ left: `clamp(1rem, ${((h + 0.5) / 24) * 100}%, calc(100% - 1rem))` }}
            >
              {h === here ? t('discover.now') : String(h).padStart(2, '0')}
            </span>
          ))}
          <span
            className="narrow absolute top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-3.5 py-1 text-[22px] leading-none whitespace-nowrap text-[#0a1024] transition-[left] duration-450 ease-out-soft"
            style={{ left: `clamp(2.8rem, ${(x / W) * 100}%, calc(100% - 2.8rem))` }}
          >
            {i18n.hour(hour)}
          </span>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 p-6 text-center sm:p-8 flat:p-5">
        <h1 className="wide text-[clamp(1.6rem,4.4vw,3.1rem)] leading-[1.05] text-balance">
          {title}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-[15px] text-balance sm:text-base">{hint}</p>
      </div>
    </section>
  );
}
