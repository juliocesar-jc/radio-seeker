import {
  Crosshair,
  GlobeHemisphereWest,
  ListBullets,
  MagnifyingGlass,
  Minus,
  Plus,
  SunHorizon,
  X,
} from '@phosphor-icons/react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { AnimatePresence } from 'motion/react';
import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import { countFilters, type Filters } from '@/catalog/filters';
import type { Place, Station } from '@/catalog/format';
import { GENRE_IDS } from '@/catalog/genres';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { Dial } from '@/dial/dial';
import { useRoom } from '@/focus/store';
import { useI18n } from '@/i18n';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useIsDesktop, useIsFlat, useMedia } from '@/lib/use-media';
import { useNow } from '@/lib/use-now';
import { usePosition } from '@/lib/use-position';
import { audio, isActive, usePlayer } from '@/player/store';
import { buttonStyles, Chip, IconButton } from '@/ui/button';
import { CatalogError } from '@/ui/catalog-error';
import { CountUp } from '@/ui/count-up';
import { Empty } from '@/ui/empty';
import { showToast } from '@/ui/toast';
import { Contemplation } from './contemplation';
import { flyTo, useFocus } from './focus';
import { type GlobeHandle, GlobeMap, UntunedPlanet } from './globe-map';
import { Guide, learn, useGuiding } from './guide';
import { HoverLabel, setHover } from './hover';
import { MapCredits } from './map-credits';
import { PANEL_WIDTH, PlacePanel } from './place-panel';
import { resultsView } from './results-view';
import { Backdrop } from './starfield';
import { nextStop, stopTour, useTour } from './tour';
import { TourBar } from './tour-bar';

const PlaceList = lazy(() => import('./place-list'));

/** Best guess of where the listener is without asking: the busiest place in their time zone. */
function homeOf(places: Place[], totals: Int32Array): { lat: number; lon: number } {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  let best: Place | null = null;
  for (const place of places) {
    if (place.tz !== timeZone || place.isCountryHub) continue;
    if (!best || (totals[place.index] ?? 0) > (totals[best.index] ?? 0)) best = place;
  }
  return best ?? { lat: 15, lon: (-new Date().getTimezoneOffset() / 60) * 15 };
}

const NEARBY_DEGREES = 12;

/** Keeps what is playing on the band even when busier stations around it filled every notch. */
function withTuned(
  band: Station[],
  tuned: Station | null,
  centre: { lat: number; lon: number } | null,
): Station[] {
  const place = tuned?.place;
  if (!place || !centre || band.some((s) => s.id === tuned.id)) return band;
  const far = Math.hypot(place.lat - centre.lat, place.lon - centre.lon) > NEARBY_DEGREES;
  if (far || !band.length) return band;
  const at = band.findIndex((s) => (s.place?.lon ?? 0) >= place.lon);
  return at < 0 ? [...band, tuned] : band.toSpliced(at, 0, tuned);
}

/** Room the dock takes on the left of a phone lying down. */
const RAIL_WIDTH = 76;

export function GlobePage() {
  const i18n = useI18n();
  const { t } = i18n;
  usePage({ title: t('app.tagline'), path: '/' });
  const now = useNow();
  const filters = useSearch({ from: '/' });
  const navigate = useNavigate();
  const isFlat = useIsFlat();
  // A city opens beside the map where there is width for it, and over it on upright phones.
  const isDesktop = useIsDesktop() || isFlat;
  // Wide enough for the map credits beside the dock.
  const roomy = useMedia('(min-width: 1440px)');
  const globe = useRef<GlobeHandle>(null);
  const info = useCatalogInfo();
  const { position, request } = usePosition();
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState<Place | null>(null);
  const [listing, setListing] = useState(false);
  const guiding = useGuiding();
  const held = useRef<{ x: number; y: number } | null>(null);
  const [passing, setPassing] = useState<Station | null>(null);
  useBackToClose(open !== null, () => setOpen(null));
  const station = usePlayer((s) => s.station);
  const status = usePlayer((s) => s.status);
  const play = usePlayer((s) => s.play);
  const expanded = usePlayer((s) => s.expanded);
  const tour = useTour((s) => s.tour);
  const inRoom = useRoom((s) => s.open);

  const filterKey = JSON.stringify([filters, position]);
  const view = useQuery(filterKey, () => catalog.placeCounts(filters, position));

  const places = info.data?.places;
  const home = useMemo(
    () => (info.data ? homeOf(info.data.places, info.data.placeTotals) : null),
    [info.data],
  );
  // Coming back from another page, the planet opens where the station on air is.
  const [arrival] = useState(() =>
    status !== 'idle' && station?.place && !Object.keys(filters).length ? station : null,
  );
  const start = arrival?.place ?? home;
  const [settled, setSettled] = useState<{ lat: number; lon: number } | null>(null);
  const centre = useDeferredValue(settled ?? start);

  const band = useQuery(
    centre && `${centre.lat.toFixed(2)},${centre.lon.toFixed(2)},${filterKey}`,
    () => catalog.around(centre ?? { lat: 0, lon: 0 }, filters, position),
  );
  const stations = useMemo(
    () => withTuned(band.data ?? [], station, centre),
    [band.data, station, centre],
  );
  const tuned = stations.findIndex((s) => s.id === station?.id);

  const counts = view.data?.counts;
  const target = useFocus((s) => s.target);
  // Arriving from another page, nobody would see a trip that started before the planet was drawn.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!target || !ready) return;
    setOpen(null);
    globe.current?.flyTo(target.place, target.zoom, target.whirl);
    useFocus.setState({ target: null });
  }, [target, ready]);
  useEffect(() => {
    if (ready && arrival && !useFocus.getState().target) flyTo(arrival);
  }, [ready, arrival]);

  // All the results in one city: a single light would be easy to miss.
  const only = useMemo(() => {
    if (!places || !counts) return null;
    const lit = places.filter((place) => counts[place.index]);
    return lit.length === 1 ? (lit[0] ?? null) : null;
  }, [places, counts]);

  // Someone who brings a search here wants to see its results, not whatever is in front. Later
  // changes leave the camera alone: by then the listener is looking at some place.
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || !ready || !places || !counts) return;
    arrived.current = true;
    if (!Object.keys(filters).length || useFocus.getState().target) return;
    const at = resultsView(places, counts);
    if (!at) return;
    if (at.zoom) globe.current?.flyTo(at, at.zoom);
    else globe.current?.turnTo(at);
  }, [ready, places, counts, filters]);

  const setFilters = (next: Filters) => void navigate({ to: '/', search: next, replace: true });

  const select = useCallback((place: Place) => {
    setOpen(place);
    setHover(null);
    learn(0);
    learn(1);
  }, []);
  // After the panel is there, so the camera aims at what it leaves visible.
  useEffect(() => {
    if (open) globe.current?.flyTo(open);
  }, [open]);

  const [locating, setLocating] = useState(false);
  const locate = async () => {
    setLocating(true);
    const found = position ?? (await request());
    setLocating(false);
    if (typeof found === 'object') globe.current?.flyTo(found, 6);
    else if (found === 'denied') showToast(t('filter.nearDenied'));
    else if (home) {
      // The time zone knows less, but it is better than staying put.
      globe.current?.flyTo(home, 5);
      showToast(t('globe.locateGuess'));
    }
  };

  if (info.error) return <CatalogError />;
  if (broken) {
    return (
      <div className="pt-32">
        <Empty
          icon={<GlobeHemisphereWest />}
          title={t('globe.noWebgl')}
          hint={t('globe.noWebglHint')}
        >
          <Link to="/discover" className={buttonStyles('solid')}>
            {t('globe.openSimple')}
          </Link>
        </Empty>
      </div>
    );
  }

  const covered = open && isDesktop ? PANEL_WIDTH + 24 : 0;
  const railed = isFlat ? RAIL_WIDTH : 0;
  const genre = filters.genre?.[0];
  const refined = Boolean(filters.q) || countFilters(filters) > (genre ? 1 : 0);

  return (
    <div className="fixed inset-0 overflow-hidden">
      <h1 className="sr-only">{t('app.tagline')}</h1>
      <Backdrop />
      {places && start && view.data ? (
        // Only watches: the planet itself answers to the hand, and the list is there for the keyboard.
        <section
          aria-label={t('globe.map')}
          className="absolute inset-0"
          onPointerDown={({ clientX, clientY }) => {
            held.current = { x: clientX, y: clientY };
          }}
          onPointerMove={({ clientX, clientY, buttons }) => {
            const from = held.current;
            if (from && buttons && Math.hypot(clientX - from.x, clientY - from.y) > 60) learn(0);
          }}
        >
          <GlobeMap
            ref={globe}
            places={places}
            counts={view.data.counts}
            start={start}
            settled={arrival !== null}
            playing={status === 'idle' ? null : (station?.place ?? null)}
            signal={status === 'playing' ? 'on' : isActive(status) ? 'seeking' : 'off'}
            still={open !== null}
            covered={expanded || inRoom}
            highlighted={passing?.place ?? open ?? only}
            highlightedName={
              only && !passing && !open ? `${i18n.place(only)} · ${i18n.time(now, only.tz)}` : ''
            }
            offsetX={covered}
            sheet={open !== null && !isDesktop}
            spectrum={(data) => audio().spectrum(data)}
            onSelect={select}
            onHover={setHover}
            onSettle={setSettled}
            onError={() => setBroken(true)}
            onDrawn={() => setReady(true)}
          />
        </section>
      ) : (
        <UntunedPlanet />
      )}

      <HoverLabel />
      <Contemplation
        globe={globe}
        station={station}
        ready={ready && status === 'playing' && !open && !expanded && !inRoom}
      />

      <div
        style={isFlat ? { paddingLeft: covered + railed + 16 } : undefined}
        className="globe-tools pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-20 flex justify-center px-16 sm:top-5 flat:pr-20"
      >
        <Link
          to="/search"
          search={filters}
          className="glass pointer-events-auto flex h-11 w-full max-w-md items-center gap-3 rounded-full px-4 text-[15px] text-muted transition-colors hover:text-text"
        >
          <MagnifyingGlass className="shrink-0 text-lg" weight="bold" />
          <span className="truncate">{filters.q || t('globe.searchHint')}</span>
        </Link>
      </div>
      <div
        className="globe-tools fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-20 duration-500 ease-out-soft sm:top-18 flat:hidden"
        style={{ paddingLeft: covered }}
      >
        <div className="no-scrollbar mx-auto max-w-3xl fade-x flex gap-2 overflow-x-auto px-6 py-1">
          {refined && (
            <Chip active onClick={() => setFilters({})}>
              {t('globe.filtered')} <X weight="bold" />
            </Chip>
          )}
          {GENRE_IDS.map((id) => (
            <Chip
              key={id}
              active={genre === id}
              className={genre === id ? '' : 'glass'}
              onClick={() => setFilters({ ...filters, genre: genre === id ? undefined : [id] })}
            >
              {t(`genre.${id}`)}
            </Chip>
          ))}
        </div>
      </div>

      {(isDesktop || !open) && (
        <div
          data-tip-side="left"
          className="globe-tools glass fixed top-[46%] right-3 z-20 flex -translate-y-1/2 flex-col rounded-full sm:right-6"
        >
          <IconButton
            label={t('globe.zoomIn')}
            className="pointer-coarse:hidden"
            onClick={() => globe.current?.zoomBy(1)}
          >
            <Plus />
          </IconButton>
          <IconButton
            label={t('globe.zoomOut')}
            className="pointer-coarse:hidden"
            onClick={() => globe.current?.zoomBy(-1)}
          >
            <Minus />
          </IconButton>
          <IconButton label={t('globe.list')} onClick={() => setListing(true)}>
            <ListBullets />
          </IconButton>
          <IconButton label={t('globe.north')} onClick={() => globe.current?.reset()}>
            <GlobeHemisphereWest />
          </IconButton>
          <IconButton
            label={t(locating ? 'globe.locating' : 'globe.locate')}
            aria-busy={locating}
            onClick={() => locating || void locate()}
          >
            <Crosshair className={locating ? 'animate-spin text-tuned' : undefined} />
          </IconButton>
          <IconButton
            label={t(tour ? 'tour.stop' : 'tour.start')}
            aria-pressed={tour !== null}
            className="aria-pressed:text-tuned!"
            onClick={() => {
              if (tour) return stopTour();
              setOpen(null);
              void nextStop().then(
                (found) =>
                  found || showToast(t(navigator.onLine ? 'tour.none' : 'error.disconnected')),
              );
            }}
          >
            <SunHorizon weight={tour ? 'fill' : 'regular'} />
          </IconButton>
          {!roomy && <MapCredits />}
        </div>
      )}

      {roomy && <MapCredits inline />}

      <Suspense>
        {listing && places && view.data && (
          <PlaceList
            places={places}
            counts={view.data.counts}
            onClose={() => setListing(false)}
            onPick={(place) => {
              setListing(false);
              select(place);
            }}
          />
        )}
      </Suspense>

      <AnimatePresence>
        {open && info.data && (
          <PlacePanel
            key={open.index}
            place={open}
            slug={info.data.slugs[open.index] ?? ''}
            filters={filters}
            onClose={() => setOpen(null)}
          />
        )}
      </AnimatePresence>

      {(isDesktop || !open) && (
        <div
          className="globe-tools fixed inset-x-0 z-10"
          style={{
            bottom: `calc(var(--dock-height, 5rem) + env(safe-area-inset-bottom) + ${isFlat ? 0.5 : 1.25}rem)`,
            paddingLeft: covered + railed,
          }}
        >
          {tour ? (
            <TourBar tour={tour} />
          ) : guiding && ready ? (
            <Guide />
          ) : (
            view.data &&
            ready && (
              <p className="mb-2 text-center flat:hidden" aria-live="polite">
                <span className="glass inline-block rounded-full px-3 py-1 text-[13px] font-medium text-muted">
                  <CountUp value={view.data.total} /> {t('globe.live')}
                </span>
              </p>
            )
          )}
          {stations.length > 0 ? (
            // The front plate of the radio: solid, so names never fight with the map behind.
            <div className="dial-plate glass mx-2.5 flat:mx-2.5! overflow-hidden rounded-3xl sm:mx-auto sm:max-w-4xl">
              <Dial
                stations={stations}
                index={tuned >= 0 ? tuned : Math.floor(stations.length / 2)}
                offAir={station !== null && tuned < 0}
                onPass={setPassing}
                onTune={(next) => {
                  setPassing(null);
                  learn(2);
                  play(next, stations);
                  if (!next.place) return;
                  // An open city panel follows the dial, and the camera follows the panel.
                  if (open && open.index !== next.place.index) setOpen(next.place);
                  else globe.current?.flyTo(next.place);
                }}
              />
            </div>
          ) : (
            band.data && (
              <p className="glass mx-auto w-fit rounded-full px-4 py-2 text-sm text-muted">
                {t('dial.empty')}
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}
