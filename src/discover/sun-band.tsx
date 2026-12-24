import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import {
  type KeyboardEvent,
  memo,
  type PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Place } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { feel } from '@/lib/haptics';
import { seeded } from '@/lib/hash';
import { isCalm, SPRINGS } from '@/lib/motion';
import { Sky } from '@/ui/sky';
import { seasonOf, useWeather } from '@/weather/weather';
import { WeatherLayer } from '@/weather/weather-layer';
import { WeatherText } from '@/weather/weather-text';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const W = 1200;
const H = 360;
const SLOT = W / 24;

/** What stands behind the city of the hours, wider than the picture because it moves. */
const FAR_HILLS = `M-60 ${H}${Array.from({ length: 67 }, (_, i) => {
  const x = -60 + i * 20;
  const y = H - 96 - Math.sin(x / 130) * 26 - Math.sin(x / 57 + 2) * 13 - Math.sin(x / 23) * 4;
  return `L${x} ${y.toFixed(1)}`;
}).join('')}L${W + 60} ${H}Z`;
const FAR_CITY = (() => {
  const random = seeded(29);
  let path = `M-60 ${H}`;
  for (let x = -60; x < W + 60; ) {
    const width = 12 + random() * 22;
    const top = H - 44 - random() ** 2.2 * 74;
    path += `V${top.toFixed(1)}H${(x + width).toFixed(1)}`;
    // Some have an antenna of their own.
    if (random() > 0.82) {
      const mast = x + width / 2;
      path += `H${(mast + 0.8).toFixed(1)}V${(top - 20).toFixed(1)}H${(mast - 0.8).toFixed(1)}V${top.toFixed(1)}H${(x + width).toFixed(1)}`;
    }
    x += width;
  }
  return `${path}V${H}Z`;
})();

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
  scene,
}: {
  hour: number;
  /** The listener's own hour. */
  here: number;
  counts: number[];
  onChange: (hour: number) => void;
  title: string;
  hint: string;
  /** The biggest city living that hour: the weather over the band is the one there. */
  scene: { place: Place; slug: string } | null;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const ref = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...counts);
  const weather = useWeather(scene?.place);
  const dark = hour < 6 || hour >= 18;

  const skyline = useMemo(() => {
    const random = seeded(7);
    return HOURS.map((h) => {
      // Square root: Europe's evening would flatten everyone else.
      const height = 14 + Math.sqrt((counts[h] ?? 0) / max) * 116;
      return [0, 1, 2, 3].map((i) => ({
        key: `${h}-${i}`,
        x: h * SLOT + 3 + i * 11.6,
        width: 9.4,
        height: height * (0.62 + random() * 0.38),
        lights: Array.from({ length: 5 }, () => random()),
      }));
    });
  }, [counts, max]);

  // The sun follows the hand; the hour is where the sun stands.
  const position = useMotionValue(hour + 0.5);
  const sunX = useTransform(position, (at) => at / 24);
  const pillX = useTransform(position, (at) => `clamp(3.3rem, ${(at / 24) * 100}%, 100% - 3.3rem)`);
  const farX = useTransform(position, (at) => (at / 24 - 0.5) * -26);
  const midX = useTransform(position, (at) => (at / 24 - 0.5) * -70);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    if (isCalm()) return position.set(hour + 0.5);
    const animation = animate(position, hour + 0.5, SPRINGS.follow);
    return () => animation.stop();
  }, [hour, held, position]);

  const pressed = useRef<number | null>(null);
  const release = () => {
    pressed.current = null;
    setHeld(false);
  };
  const pick = (event: PointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const at = Math.min(23.99, Math.max(0, ((event.clientX - box.left) / box.width) * 24));
    // A tap lets the sun travel there on its own.
    if (held) position.set(at);
    const next = Math.floor(at);
    if (next !== hour) {
      if (held) feel(next === 6 || next === 18 ? 'notch' : 'tick');
      onChange(next);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = {
      ArrowLeft: -1,
      ArrowDown: -1,
      ArrowRight: 1,
      ArrowUp: 1,
      PageDown: -6,
      PageUp: 6,
    }[event.key];
    const next =
      event.key === 'Home' ? 0 : event.key === 'End' ? 23 : step && (hour + step + 24) % 24;
    if (next === undefined) return;
    event.preventDefault();
    onChange(next);
  };

  return (
    <section className="relative overflow-hidden rounded-3xl text-white">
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
          pressed.current = event.clientX;
          pick(event);
        }}
        onPointerMove={(event) => {
          if (pressed.current === null) return;
          if (!held && Math.abs(event.clientX - pressed.current) < 4) return;
          if (!held) setHeld(true);
          pick(event);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        className="relative h-[340px] cursor-ew-resize touch-pan-y select-none outline-offset-[-6px] sm:h-[400px] flat:h-[250px]"
      >
        <Sky
          position={position}
          sunX={sunX}
          starsClear
          quiet={[8, 0, 92, 52]}
          className="absolute inset-0"
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          aria-hidden="true"
        >
          {/* Further away, so it moves less than the sun does. */}
          <motion.g style={{ x: farX }}>
            <path d={FAR_HILLS} fill="#0a1024" fillOpacity="0.16" />
          </motion.g>
          <motion.g style={{ x: midX }}>
            <path d={FAR_CITY} fill="#0a1024" fillOpacity="0.26" />
          </motion.g>
          <g key={max > 1 ? 'city' : 'waiting'} className={max > 1 ? 'skyline' : undefined}>
            {HOURS.map((h) => (
              <Block key={h} hour={h} buildings={skyline[h] ?? []} lit={h === hour} />
            ))}
          </g>
        </svg>

        {weather && scene && (
          <WeatherLayer
            sort={weather.sort}
            wind={weather.wind}
            season={seasonOf(scene.place.lat, new Date().getMonth())}
            dark={dark}
            className="appear quiet-title absolute inset-0"
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-[#0a1024]">
          {HOURS.filter((h) => (h % 3 === 0 || h === here) && Math.abs(h - hour) > 1).map((h) => (
            <span
              key={h}
              className={clsx(
                'narrow absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[13px] whitespace-nowrap',
                h === here ? 'z-10 rounded-full bg-[#ffb65c] px-2 text-[#221200]' : 'text-white/70',
                (h === here
                  ? Math.abs(h - hour) < 5
                  : h % 6 !== 0 || Math.abs(h - here) < 3 || Math.abs(h - hour) < 4) &&
                  'max-sm:hidden',
              )}
              style={{ left: `clamp(1rem, ${((h + 0.5) / 24) * 100}%, calc(100% - 1rem))` }}
            >
              {h === here ? t('discover.now') : i18n.shortHour(h)}
            </span>
          ))}
          <motion.span className="absolute top-1/2 z-20" style={{ left: pillX }}>
            <span
              className={clsx(
                'narrow absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-3.5 py-1 text-xl leading-none whitespace-nowrap transition-colors',
                // The colour of "here", which it covers.
                hour === here ? 'bg-[#ffb65c] text-[#221200]' : 'bg-white text-[#0a1024]',
              )}
            >
              {i18n.hour(hour)}
            </span>
          </motion.span>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 p-6 text-center sm:p-8 flat:p-5">
        <h1 className="wide text-[clamp(1.6rem,4.4vw,3.1rem)] leading-[1.05] text-balance">
          {title}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-[15px] text-balance sm:text-base">{hint}</p>
        {scene && (
          <Link
            to="/city/$slug"
            params={{ slug: scene.slug }}
            className="appear pointer-events-auto mt-2 inline-flex min-h-11 flex-wrap items-center justify-center gap-x-3 text-[15px] font-semibold hover:underline"
            key={scene.slug}
          >
            {i18n.place(scene.place)}, {i18n.country(scene.place.country)}
            {weather && <WeatherText weather={weather} night={dark} />}
          </Link>
        )}
      </div>
    </section>
  );
}

interface Building {
  key: string;
  x: number;
  width: number;
  height: number;
  lights: number[];
}

/** The buildings of one hour. Under the sun they rise a little, and at night their lights are on. */
const Block = memo(function Block({
  hour,
  buildings,
  lit,
}: {
  hour: number;
  buildings: Building[];
  lit: boolean;
}) {
  return (
    <g className={clsx('block-of-hour', lit && 'is-lit')}>
      {buildings.map((b) => (
        <g key={b.key}>
          <rect x={b.x} y={H - b.height} width={b.width} height={b.height} fill="#0a1024" />
          {(lit || hour < 6 || hour > 18) &&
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
                    lit
                      ? { animation: `window-on .3s ${(b.x % SLOT) * 6 + i * 45}ms backwards` }
                      : undefined
                  }
                />
              ) : null,
            )}
        </g>
      ))}
    </g>
  );
});
