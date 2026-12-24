import { GlobeHemisphereWest, MapPin, ShareNetwork } from '@phosphor-icons/react';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { animate, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useMemo } from 'react';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import type { Place } from '@/catalog/format';
import type { CatalogInfo } from '@/catalog/protocol';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { flyToPlace } from '@/globe/focus';
import { useI18n } from '@/i18n';
import { EASE_OUT, isCalm } from '@/lib/motion';
import { shareLink } from '@/lib/share-link';
import { hourAt, isDaylight, wrapHour } from '@/lib/sky';
import { useNow } from '@/lib/use-now';
import { buttonStyles } from '@/ui/button';
import { CatalogError } from '@/ui/catalog-error';
import { Clock } from '@/ui/clock';
import { Empty } from '@/ui/empty';
import { Flag } from '@/ui/flag';
import { Sky } from '@/ui/sky';
import { seasonOf, useWeather } from '@/weather/weather';
import { WeatherLayer } from '@/weather/weather-layer';
import { WeatherText } from '@/weather/weather-text';
import { neighbours } from './places';
import { Skyline } from './skyline';
import { Cities, heroButton, PlayAll, Section, Stations, Styles } from './topic';

export function CityPage() {
  const { t } = useI18n();
  const { slug } = useParams({ from: '/city/$slug' });
  const info = useCatalogInfo();
  if (info.error) return <CatalogError />;
  if (!info.data) return <div className="h-dvh" role="status" aria-label={t('common.loading')} />;
  const place = info.data.places[info.data.slugs.indexOf(slug)];
  if (!place)
    return (
      <Empty icon={<MapPin />} title={t('place.notFound')} hint={t('place.notFoundHint')}>
        <Link to="/search" className={buttonStyles('solid')}>
          {t('nav.search')}
        </Link>
      </Empty>
    );
  return <City key={slug} place={place} slug={slug} info={info.data} />;
}

function City({ place, slug, info }: { place: Place; slug: string; info: CatalogInfo }) {
  const i18n = useI18n();
  const { t } = i18n;
  const navigate = useNavigate();
  const now = useNow();
  const weather = useWeather(place);
  const filters = useMemo(() => ({ place: slug }), [slug]);
  const { data } = useQuery(`city:${slug}`, () => catalog.search(filters, null), { keep: true });
  const total = info.placeTotals[place.index] ?? 0;
  const name = i18n.place(place);
  const country = i18n.country(place.country);
  usePage({
    title: t('place.title', { place: place.name ? `${name}, ${country}` : country }),
    description: t('place.description', { place: name, n: i18n.number(total) }),
    path: `/city/${slug}`,
  });

  const hour = hourAt(now, place.tz);
  const night = hour < 6.5 || hour > 17.5;
  const season = seasonOf(place.lat, now.getMonth());
  const position = useMotionValue(isCalm() ? hour : hour - 5);
  const sunX = useTransform(position, (at) => {
    const h = wrapHour(at);
    // On the side the words leave free.
    return 0.68 + (isDaylight(h) ? (h - 6) / 12 : wrapHour(h - 18) / 12) * 0.26;
  });
  useEffect(() => {
    if (isCalm()) return position.set(hour);
    const animation = animate(position, hour, { duration: 2, ease: EASE_OUT });
    return () => animation.stop();
  }, [hour, position]);

  const near = useMemo(
    () => neighbours(place, info.places, info.placeTotals),
    [place, info.places, info.placeTotals],
  );

  return (
    <div className="pb-dock">
      {/* Behind the page's header, like the sky it is. */}
      <header className="city-hero relative isolate -mt-24 flex min-h-[min(78dvh,680px)] flex-col overflow-hidden pt-28 text-white">
        <Sky
          position={position}
          sunX={sunX}
          arc={[0.34, 0.8]}
          stars={220}
          quiet={[0, 0, 46, 72]}
          discClassName="size-14 sm:size-20"
          className="absolute inset-0"
        />
        <Skyline
          name={slug}
          stations={total}
          night={night}
          season={season}
          snow={weather?.sort === 'snow'}
          className="absolute inset-x-0 bottom-0 h-[42%] w-full"
        />
        {weather && (
          <WeatherLayer
            sort={weather.sort}
            wind={weather.wind}
            season={season}
            dark={night}
            className="quiet-side absolute inset-0"
          />
        )}
        <div className="relative mx-auto w-full max-w-[1400px] px-5 sm:px-8">
          <p className="narrow rise text-[clamp(4.5rem,15vw,11rem)] leading-[0.8]">
            <Clock>{i18n.time(now, place.tz)}</Clock>
          </p>
          <h1 className="wide rise mt-5 max-w-4xl text-[clamp(2rem,6vw,4.4rem)] leading-[1.02] text-balance [overflow-wrap:anywhere]">
            {name}
          </h1>
          <p className="rise mt-3 flex min-h-7 flex-wrap items-center gap-x-5 gap-y-1 text-lg font-medium">
            <Link
              to="/country/$code"
              params={{ code: place.country }}
              className="inline-flex items-center gap-2 py-1 hover:underline"
            >
              <Flag code={place.country} className="size-5 ring-white/40" />
              {[place.region, country].filter(Boolean).join(', ')}
            </Link>
            {weather && <WeatherText weather={weather} night={night} />}
          </p>
          <div className="rise mt-6 flex flex-wrap gap-2.5">
            <PlayAll rows={data?.rows} label={t('globe.playCity')} />
            <button
              type="button"
              className={heroButton}
              onClick={() => {
                void navigate({ to: '/', search: {} }).then(() => flyToPlace(place));
              }}
            >
              <GlobeHemisphereWest className="text-xl" />
              {t('player.showOnGlobe')}
            </button>
            <button
              type="button"
              className={heroButton}
              onClick={() => void shareLink(`/city/${slug}`, name, t)}
            >
              <ShareNetwork className="text-xl" />
              <span className="max-sm:sr-only">{t('player.share')}</span>
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1400px] space-y-14 px-5 pt-10 sm:px-8">
        <Styles data={data} filters={filters} />
        <Stations data={data} total={total} filters={filters} />
        {near.length > 0 && (
          <Section title={t('place.near')}>
            <Cities places={near} slugs={info.slugs} totals={info.placeTotals} />
          </Section>
        )}
        <p className="text-[13px] text-faint">
          {t('weather.credit')}{' '}
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noreferrer noopener"
            className="underline hover:text-text"
          >
            Open-Meteo
          </a>
        </p>
      </div>
    </div>
  );
}
