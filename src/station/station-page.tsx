import {
  ArrowLeft,
  ArrowSquareOut,
  DownloadSimple,
  GlobeHemisphereWest,
  Question,
  ShareNetwork,
  WarningCircle,
} from '@phosphor-icons/react';
import { Link, useCanGoBack, useNavigate, useParams, useRouter } from '@tanstack/react-router';
import clsx from 'clsx';
import type { CSSProperties, ReactNode } from 'react';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import type { Place, Station } from '@/catalog/format';
import { genresOf } from '@/catalog/genres';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { flyTo } from '@/globe/focus';
import { useI18n } from '@/i18n';
import { titleSize } from '@/lib/title-size';
import { useIsDesktop } from '@/lib/use-media';
import { markBroken, reportUrl, useBroken, useIsBroken } from '@/library/broken';
import { downloadPlaylist } from '@/library/m3u';
import { useLibrary } from '@/library/store';
import { TapeButton } from '@/library/tape-button';
import { openOutside } from '@/player/open-outside';
import { usePlayer } from '@/player/store';
import { SOURCE_NAMES } from '@/search/filter-panel';
import { openShare } from '@/share/store';
import { Button, buttonStyles, IconButton } from '@/ui/button';
import { Empty } from '@/ui/empty';
import { StationArt, stationHue } from '@/ui/station-art';
import { CityWindow } from './city-window';
import { knownStation } from './flight';
import { Shelf } from './shelf';
import { FavoriteButton, PlayGlyph, StationOrigin, usePlayLabel } from './station-bits';

/** Stations already on this device open instantly and keep working if they leave the catalog. */
function findLocally(id: string): Station | null {
  const { favorites, recents } = useLibrary.getState();
  const { station, queue } = usePlayer.getState();
  return (
    [station, ...queue, ...favorites, ...recents].find((s) => s?.id === id) ?? knownStation(id)
  );
}

export function StationPage() {
  const { t } = useI18n();
  const { id } = useParams({ from: '/station/$id' });
  const { data, loading } = useQuery(id, async () => (await catalog.find(id)) ?? findLocally(id));
  const station = data?.id === id ? data : findLocally(id);

  if (station) return <Details key={station.id} station={station} />;
  if (loading) return <div className="h-dvh" role="status" aria-label={t('common.loading')} />;
  return (
    <Empty icon={<Question />} title={t('station.notFound')} hint={t('station.notFoundHint')}>
      <Link to="/search" className={buttonStyles('solid')}>
        {t('nav.search')}
      </Link>
    </Empty>
  );
}

/** To the page of the city, when the city is known. */
function PlaceLink({ place }: { place: Place }) {
  const i18n = useI18n();
  const info = useCatalogInfo().data;
  const words = [i18n.place(place), place.region].filter(Boolean).join(', ');
  // A saved station can carry the number of an older catalog: the names are what counts.
  const { name, region, country } = place;
  const at = info?.places.findIndex(
    (p) => p.name === name && p.country === country && p.region === region,
  );
  const slug = info?.slugs[at ?? -1];
  if (!slug || place.isCountryHub)
    return (
      <Link to="/country/$code" params={{ code: country }} className="hover:underline">
        {words}
      </Link>
    );
  return (
    <Link to="/city/$slug" params={{ slug }} className="hover:underline">
      {words}
    </Link>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-0.5 font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** For streams the browser refuses to play inside a secure page. */
function Outside({ station }: { station: Station }) {
  const { t } = useI18n();
  return (
    <div className="mt-5 max-w-xl text-[15px]">
      <p className="text-pretty text-muted">{t('station.outsideHint')}</p>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <Button onClick={() => openOutside(station)}>
          <ArrowSquareOut className="text-xl" /> {t('station.outside')}
        </Button>
        <Button onClick={() => downloadPlaylist([station])}>
          <DownloadSimple className="text-xl" /> {t('station.playlist')}
        </Button>
      </div>
    </div>
  );
}

function Broken({ station }: { station: Station }) {
  const { t } = useI18n();
  const broken = useIsBroken(station.id);
  const style =
    'inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-text hover:underline';
  if (!broken) {
    return (
      <button type="button" className={`${style} mt-5`} onClick={() => markBroken(station, t)}>
        <WarningCircle className="text-lg" /> {t('station.broken')}
      </button>
    );
  }
  return (
    <p className="mt-5 flex flex-wrap items-center gap-x-5 text-sm">
      <span className="text-needle">{t('station.brokenMark')}</span>
      <button
        type="button"
        className={style}
        onClick={() => useBroken.getState().restore(station.id)}
      >
        {t('station.restore')}
      </button>
      <a href={reportUrl(station)} target="_blank" rel="noreferrer noopener" className={style}>
        {t('station.tell')} <ArrowSquareOut />
      </a>
    </p>
  );
}

function Details({ station }: { station: Station }) {
  const i18n = useI18n();
  const { t } = i18n;
  usePage({
    title: station.name,
    description: t('station.description', {
      name: station.name,
      place: station.place ? i18n.place(station.place) : i18n.country(station.country) || '–',
    }),
    path: `/station/${station.id}`,
  });
  const isDesktop = useIsDesktop();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const navigate = useNavigate();
  const toggle = usePlayer((s) => s.toggle);
  const { active, label } = usePlayLabel(station);
  const similar = useQuery(station.id, () => catalog.similar(station)).data;
  const genres = genresOf(station.genres);
  const place = station.place;

  return (
    <div className="pb-dock">
      {/* Reaches up behind the page's header, and grows with the name of the station. */}
      <div
        className="station-field -mt-24 pt-24"
        style={{ '--hue': stationHue(station) } as CSSProperties}
      >
        <div className="mx-auto max-w-[1400px] px-5 pt-4 pb-9 sm:px-8 sm:pt-6 sm:pb-10">
          <IconButton
            label={t('common.back')}
            className="mb-4 -ml-2.5 text-text!"
            onClick={() => (canGoBack ? router.history.back() : void navigate({ to: '/discover' }))}
          >
            <ArrowLeft weight="bold" />
          </IconButton>
          <div className="flex flex-col gap-[min(2rem,3.4dvh)] sm:flex-row sm:items-end sm:gap-12">
            <StationArt
              station={station}
              large
              className="[view-transition-name:station-art] aspect-square w-[min(13rem,24dvh)] shrink-0 rounded-4xl sm:-mb-24 sm:w-[min(32vw,320px)]"
            />
            <div className="min-w-0 flex-1">
              <h1
                className={clsx(
                  'rise wide leading-[1.02] text-balance [overflow-wrap:anywhere]',
                  titleSize(station.name, true),
                )}
              >
                {station.name}
              </h1>
              <div className="rise" style={{ '--step': 1 } as CSSProperties}>
                {station.note && <p className="mt-2 text-pretty text-muted">{station.note}</p>}
                <StationOrigin station={station} className="mt-4 text-lg text-muted" />
              </div>
              <div
                className="rise mt-[min(1.5rem,2.6dvh)] flex flex-wrap items-center gap-2.5 max-[360px]:gap-1.5"
                style={{ '--step': 2 } as CSSProperties}
              >
                <Button
                  kind="solid"
                  className="h-13 px-7 text-base max-[360px]:px-3.5 max-[360px]:text-sm"
                  aria-label={label}
                  onClick={() => toggle(station, [station, ...(similar ?? [])])}
                >
                  <PlayGlyph playing={active} className="text-xl" />
                  {t(active ? 'player.pause' : 'player.play')}
                </Button>
                <FavoriteButton
                  station={station}
                  size="lg"
                  className="border border-line-strong max-[360px]:size-11!"
                />
                <TapeButton
                  station={station}
                  size="lg"
                  className="border border-line-strong text-text! max-[360px]:size-11!"
                />
                <Button
                  className="h-13 max-sm:w-13 max-sm:px-0 max-[360px]:size-11!"
                  aria-label={t('player.share')}
                  onClick={() => openShare(station)}
                >
                  <ShareNetwork className="text-xl" />
                  <span className="max-sm:hidden">{t('player.share')}</span>
                </Button>
                {place && (
                  <Button
                    className="h-13 max-sm:w-13 max-sm:px-0 max-[360px]:size-11!"
                    aria-label={t('player.showOnGlobe')}
                    onClick={() =>
                      void navigate({ to: '/', search: {} }).then(() => flyTo(station))
                    }
                  >
                    <GlobeHemisphereWest className="text-xl" />
                    <span className="max-sm:hidden">{t('player.showOnGlobe')}</span>
                  </Button>
                )}
              </div>
              {!station.secure && <Outside station={station} />}
            </div>
            {place && isDesktop && (
              <CityWindow place={place} className="rise h-64 w-72 shrink-0 max-xl:hidden" />
            )}
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-[1400px] space-y-16 px-5 pt-9 sm:px-8 sm:pt-28">
        <div>
          {place && <CityWindow place={place} className="mb-9 h-44 sm:mt-4 xl:hidden" />}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 lg:grid-cols-6">
            {place && (
              <Fact label={t('station.location')}>
                <PlaceLink place={place} />
                {station.approxPlace && (
                  <span className="block text-[13px] font-normal text-faint">
                    {t('player.approx')}
                  </span>
                )}
              </Fact>
            )}
            <Fact label={t('filter.genre')}>
              {!genres.length && <span className="text-muted">{t('station.unstyled')}</span>}
              {genres.map((g, i) => (
                <span key={g}>
                  {i > 0 && ', '}
                  <Link
                    to="/genre/$id"
                    params={{ id: g }}
                    className="-my-1 inline-block py-1 hover:underline"
                  >
                    {t(`genre.${g}`)}
                  </Link>
                </span>
              ))}
            </Fact>
            {station.languages.length > 0 && (
              <Fact label={t('station.languages')}>
                {station.languages.map(i18n.language).join(', ')}
              </Fact>
            )}
            <Fact label={t('station.quality')}>
              {[
                station.codec !== 'OTHER' && station.codec,
                station.bitrate > 0 && `${station.bitrate} kbps`,
              ]
                .filter(Boolean)
                .join(', ') || '–'}
            </Fact>
            <Fact label={t('station.source')}>
              {SOURCE_NAMES[station.source]}
              {station.votes > 0 && (
                <span className="block text-[13px] font-normal text-faint">
                  {i18n.count('votes', station.votes)}
                </span>
              )}
            </Fact>
            {station.homepage && (
              <Fact label={t('player.website')}>
                <a
                  href={station.homepage}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  {new URL(station.homepage).hostname.replace(/^www\./, '')} <ArrowSquareOut />
                </a>
              </Fact>
            )}
          </dl>
          <Broken station={station} />
          {station.tags.length > 0 && (
            <ul className="mt-7 flex flex-wrap gap-2">
              {station.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    to="/search"
                    search={{ q: tag }}
                    className="block rounded-full border border-line px-3.5 py-1.5 text-sm text-muted transition-colors hover:border-line-strong hover:text-text"
                  >
                    {tag}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Shelf title={t('player.similar')} stations={similar} />
      </div>
    </div>
  );
}
