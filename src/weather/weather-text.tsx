import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  type Icon,
  MoonStars,
  Snowflake,
  Sun,
} from '@phosphor-icons/react';
import clsx from 'clsx';
import { useI18n } from '@/i18n';
import type { Sort, Weather } from './weather';

const ICONS: Record<Sort, Icon> = {
  clear: Sun,
  clouds: Cloud,
  fog: CloudFog,
  rain: CloudRain,
  snow: Snowflake,
  storm: CloudLightning,
};

export function WeatherText({
  weather,
  night,
  className,
}: {
  weather: Weather;
  night: boolean;
  className?: string;
}) {
  const { t, degrees } = useI18n();
  const Shape = weather.sort === 'clear' && night ? MoonStars : ICONS[weather.sort];
  return (
    <span className={clsx('inline-flex items-center gap-1.5', className)}>
      <Shape weight="fill" className="shrink-0" />
      {t(`weather.${weather.sort}`)}, {degrees(weather.degrees)}
    </span>
  );
}
