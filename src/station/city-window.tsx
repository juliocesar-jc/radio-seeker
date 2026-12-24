import clsx from 'clsx';
import { animate, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useMemo } from 'react';
import type { Place } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { hash, seeded } from '@/lib/hash';
import { EASE_OUT, isCalm } from '@/lib/motion';
import { hourAt, isDaylight, wrapHour } from '@/lib/sky';
import { useNow } from '@/lib/use-now';
import { Clock } from '@/ui/clock';
import { Sky } from '@/ui/sky';
import { seasonOf, useWeather } from '@/weather/weather';
import { WeatherLayer } from '@/weather/weather-layer';
import { WeatherText } from '@/weather/weather-text';

/** A window over the city of the station: its clock, and its sky at this very minute. */
export function CityWindow({ place, className }: { place: Place; className?: string }) {
  const i18n = useI18n();
  const now = useNow();
  const hour = hourAt(now, place.tz);
  const position = useMotionValue(isCalm() ? hour : hour - 5);
  // From one side to the other between six and six, once for the sun and once for the moon.
  const sunX = useTransform(position, (at) => {
    const h = wrapHour(at);
    // The left side belongs to the words.
    return 0.73 + (isDaylight(h) ? (h - 6) / 12 : wrapHour(h - 18) / 12) * 0.19;
  });

  useEffect(() => {
    if (isCalm()) return position.set(hour);
    const animation = animate(position, hour, { duration: 1.6, ease: EASE_OUT });
    return () => animation.stop();
  }, [hour, position]);

  const buildings = useMemo(() => {
    const random = seeded(hash(`${place.name}${place.country}`));
    return Array.from({ length: 24 }, (_, i) => ({
      x: i * 12.6,
      height: 10 + random() ** 2 * 40,
      light: random(),
    }));
  }, [place.name, place.country]);
  const dark = hour < 6.5 || hour > 17.5;
  const weather = useWeather(place);

  return (
    <figure
      className={clsx('relative isolate m-0 overflow-hidden rounded-3xl text-white', className)}
    >
      <Sky
        position={position}
        sunX={sunX}
        arc={[0.42, 0.86]}
        stars={60}
        quiet={[0, 0, 62, 60]}
        discClassName="size-9"
        className="absolute inset-0"
      />
      {weather && (
        <WeatherLayer
          sort={weather.sort}
          wind={weather.wind}
          season={seasonOf(place.lat, now.getMonth())}
          dark={dark}
          className="quiet-side absolute inset-0"
        />
      )}
      <svg
        viewBox="0 0 300 60"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-14 w-full"
      >
        {buildings.map((b) => (
          <g key={b.x}>
            <rect x={b.x} y={60 - b.height} width="11" height={b.height} fill="#0a1024" />
            {dark && b.light > 0.45 && b.height > 14 && (
              <rect
                x={b.x + 2 + b.light * 4}
                y={66 - b.height}
                width="2.4"
                height="3.4"
                fill="#ffc97d"
              />
            )}
          </g>
        ))}
      </svg>
      <figcaption className="relative p-5">
        <span className="narrow block text-6xl leading-[0.85]">
          <Clock>{i18n.time(now, place.tz)}</Clock>
        </span>
        <span className="mt-2 block text-[15px] font-semibold">{i18n.place(place)}</span>
        {weather && <WeatherText weather={weather} night={dark} className="mt-0.5 text-sm" />}
      </figcaption>
    </figure>
  );
}
