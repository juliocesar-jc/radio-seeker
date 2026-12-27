import { ArrowRight, X } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import { animate, motion, useDragControls, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useRef } from 'react';
import { catalog } from '@/catalog/client';
import type { Filters } from '@/catalog/filters';
import type { Place } from '@/catalog/format';
import { useQuery } from '@/catalog/use-catalog';
import { useI18n } from '@/i18n';
import { EASE_OUT, isCalm, SPRINGS } from '@/lib/motion';
import { hourAt, isDaylight, wrapHour } from '@/lib/sky';
import { useIsDesktop, useIsFlat } from '@/lib/use-media';
import { useNow } from '@/lib/use-now';
import { playFromRows } from '@/station/play';
import { PlayGlyph } from '@/station/station-bits';
import { PanelStationList } from '@/station/station-list';
import { IconButton } from '@/ui/button';
import { Clock } from '@/ui/clock';
import { Flag } from '@/ui/flag';
import { Sky } from '@/ui/sky';
import { showToast } from '@/ui/toast';
import { tip } from '@/ui/tooltip';
import { seasonOf, useWeather } from '@/weather/weather';
import { WeatherLayer } from '@/weather/weather-layer';
import { WeatherText } from '@/weather/weather-text';

export const PANEL_WIDTH = 380;

export function PlacePanel({
  place,
  slug,
  filters,
  onClose,
}: {
  place: Place;
  slug: string;
  filters: Filters;
  onClose: () => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const now = useNow();
  const isFlat = useIsFlat();
  const isDesktop = useIsDesktop() || isFlat;
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  const query = { ...filters, place: slug };
  const { data } = useQuery(JSON.stringify(query), () => catalog.search(query, null));
  const title = i18n.place(place);
  const weather = useWeather(place);
  const hour = hourAt(now, place.tz);
  const night = hour < 6.5 || hour > 17.5;

  const playFirst = async () => {
    const [row] = data?.rows ?? [];
    if (!data || row === undefined) return;
    const [station] = await catalog.hydrate([row]).catch(() => []);
    if (!station) showToast(t('catalog.errorHint'), [], { kind: 'error' });
    else void playFromRows(data.rows, 0, station);
  };

  return (
    <motion.aside
      aria-label={title}
      drag={isDesktop ? false : 'y'}
      dragListener={false}
      dragControls={drag}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.8 }}
      onDragEnd={(_, info) => {
        if (info.offset.y > 90 || info.velocity.y > 500) onClose();
      }}
      initial={isDesktop ? { x: -40, opacity: 0 } : { y: '60%', opacity: 0 }}
      animate={{ x: 0, y: 0, opacity: 1 }}
      exit={isDesktop ? { x: -40, opacity: 0 } : { y: '60%', opacity: 0 }}
      transition={SPRINGS.move}
      className={clsx(
        'fixed z-30 flex flex-col overflow-hidden rounded-3xl border border-line bg-surface',
        isFlat
          ? 'inset-y-2 left-[calc(env(safe-area-inset-left)+4.75rem)]'
          : isDesktop
            ? 'top-22 left-6 bottom-[calc(var(--dock-height)+3rem)]'
            : 'inset-x-2.5 h-[46dvh]',
      )}
      style={
        isDesktop
          ? { width: isFlat ? PANEL_WIDTH - 60 : PANEL_WIDTH }
          : { bottom: 'calc(var(--dock-height) + env(safe-area-inset-bottom) + 1.25rem)' }
      }
    >
      <header
        onPointerDown={(event) => !isDesktop && drag.start(event)}
        className="relative shrink-0 touch-none overflow-hidden p-5 pb-4 text-white"
      >
        <PanelSky place={place} now={now} />
        {weather && (
          <WeatherLayer
            sort={weather.sort}
            wind={weather.wind}
            season={seasonOf(place.lat, now.getMonth())}
            dark={night}
            className="absolute inset-0"
          />
        )}
        <div className="relative mx-auto -mt-2 mb-2 h-1 w-10 rounded-full bg-white/50 min-[860px]:hidden flat:hidden" />
        <IconButton
          label={t('common.close')}
          size="sm"
          onClick={onClose}
          onPointerDown={(event) => event.stopPropagation()}
          className="absolute top-3 right-3 z-1 bg-black/20 text-white hover:bg-black/35 hover:text-white"
        >
          <X weight="bold" />
        </IconButton>
        <p className="narrow relative text-5xl leading-[0.9]">
          <Clock>{i18n.time(now, place.tz)}</Clock>
          {weather && (
            <WeatherText
              weather={weather}
              night={night}
              className="ml-3 align-middle font-sans text-[15px] font-semibold [font-stretch:100%]"
            />
          )}
        </p>
        <h2 className="wide relative mt-2 pr-8 text-2xl leading-tight text-balance [overflow-wrap:anywhere]">
          {title}
        </h2>
        <div className="relative mt-2 flex items-center gap-3">
          <div className="min-w-0 flex-1 text-sm">
            <p className="flex min-w-0 items-center gap-1.5">
              <Flag code={place.country} className="ring-white/40" />
              <span className="truncate">
                {place.isCountryHub
                  ? t('globe.countryHub')
                  : [place.region, i18n.country(place.country)].filter(Boolean).join(', ')}
              </span>
            </p>
            {/* Holds its line while loading, so the header never jumps. */}
            <p className="mt-0.5 min-h-5 font-semibold">
              {data && i18n.count('stations', data.rows.length)}
            </p>
            {!place.isCountryHub && (
              <Link
                to="/city/$slug"
                params={{ slug }}
                onPointerDown={(event) => event.stopPropagation()}
                className="-mb-2 inline-flex min-h-9 items-center gap-1 font-semibold underline decoration-white/50 underline-offset-4 pointer-coarse:min-h-11"
              >
                {t('place.open')} <ArrowRight weight="bold" />
              </Link>
            )}
          </div>
          <button
            type="button"
            aria-label={t(place.isCountryHub ? 'player.play' : 'globe.playCity')}
            {...tip(t(place.isCountryHub ? 'player.play' : 'globe.playCity'))}
            onClick={() => void playFirst()}
            onPointerDown={(event) => event.stopPropagation()}
            className="grid size-13 shrink-0 place-items-center rounded-full bg-white text-xl text-[#0a1024] transition-transform hover:scale-105 active:scale-96"
          >
            <PlayGlyph playing={false} />
          </button>
        </div>
      </header>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {place.isCountryHub && (
          <p className="px-3 py-2 text-sm text-pretty text-muted">{t('globe.countryHubHint')}</p>
        )}
        {data && <PanelStationList rows={data.rows} scroller={scroller} />}
      </div>
    </motion.aside>
  );
}

/** The sky the city has right now. Going to another city turns the hours in between. */
function PanelSky({ place, now }: { place: Place; now: Date }) {
  const hour = hourAt(now, place.tz);
  const position = useMotionValue(hour);
  const sunX = useTransform(position, (at) => {
    const h = wrapHour(at);
    return 0.5 + (isDaylight(h) ? (h - 6) / 12 : wrapHour(h - 18) / 12) * 0.32;
  });
  useEffect(() => {
    if (isCalm()) return position.set(hour);
    const animation = animate(position, hour, { duration: 1.1, ease: EASE_OUT });
    return () => animation.stop();
  }, [hour, position]);
  return (
    <Sky
      position={position}
      sunX={sunX}
      arc={[0.22, 0.6]}
      stars={50}
      quiet={[0, 0, 74, 100]}
      discClassName="size-8"
      className="absolute inset-0"
    />
  );
}
