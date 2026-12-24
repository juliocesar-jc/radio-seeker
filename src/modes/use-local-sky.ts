import { animate, useMotionValue, useTransform } from 'motion/react';
import { useEffect } from 'react';
import type { Station } from '@/catalog/format';
import { EASE_OUT, isCalm } from '@/lib/motion';
import { hourAt, isDaylight, wrapHour } from '@/lib/sky';

/** The sky over the station, or over whoever is listening. It travels when the station changes. */
export function useLocalSky(station: Station | null, now: Date) {
  const place = station?.place;
  const hour = place ? hourAt(now, place.tz) : now.getHours() + now.getMinutes() / 60;
  const position = useMotionValue(hour);
  const sunX = useTransform(position, (at) => {
    const h = wrapHour(at);
    return 0.1 + (isDaylight(h) ? (h - 6) / 12 : wrapHour(h - 18) / 12) * 0.8;
  });
  useEffect(() => {
    if (isCalm()) return position.set(hour);
    const animation = animate(position, hour, { duration: 1.8, ease: EASE_OUT });
    return () => animation.stop();
  }, [hour, position]);
  return { position, sunX };
}
