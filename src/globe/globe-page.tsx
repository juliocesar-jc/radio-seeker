import {
  Crosshair,
  GlobeHemisphereWest,
  MagnifyingGlass,
  Minus,
  Plus,
  X,
} from '@phosphor-icons/react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { catalog } from '@/catalog/client';
import { countFilters, type Filters } from '@/catalog/filters';
import type { Place, Station } from '@/catalog/format';
import { GENRE_IDS } from '@/catalog/genres';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { Dial } from '@/dial/dial';
import { useI18n } from '@/i18n';
import { useIsDesktop } from '@/lib/use-media';
import { usePosition } from '@/lib/use-position';
import { usePlayer } from '@/player/store';
import { buttonStyles, Chip, IconButton } from '@/ui/button';
import { CatalogError } from '@/ui/catalog-error';
import { Empty } from '@/ui/empty';
import { showToast } from '@/ui/toast';
import { useFocus } from './focus';
import { type GlobeHandle, type GlobeHover, GlobeMap } from './globe-map';
import { PANEL_WIDTH, PlacePanel } from './place-panel';
import { Backdrop } from './starfield';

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

export function GlobePage() {
  const i18n = useI18n();
  const { t } = i18n;
  const filters = useSearch({ from: '/' });
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const globe = useRef<GlobeHandle>(null);
  const info = useCatalogInfo();
  const { position, request } = usePosition();
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState<Place | null>(null);
  const [passing, setPassing] = useState<Station | null>(null);
  const [hover, setHover] = useState<GlobeHover | null>(null);
  const station = usePlayer((s) => s.station);
  const status = usePlayer((s) => s.status);
  const play = usePlayer((s) => s.play);

  const filterKey = JSON.stringify([filters, position]);
  const view = useQuery(filterKey, () => catalog.placeCounts(filters, position));

  const places = info.data?.places;
  const home = useMemo(
    () => (info.data ? homeOf(info.data.places, info.data.placeTotals) : null),
    [info.data],
  );
  const [settled, setSettled] = useState<{ lat: number; lon: number } | null>(null);
  const centre = useDeferredValue(settled ?? home);

  const band = useQuery(
    centre && `${centre.lat.toFixed(2)},${centre.lon.toFixed(2)},${filterKey}`,
    () => catalog.around(centre ?? { lat: 0, lon: 0 }, filters, position),
  );
  const stations = band.data ?? [];
  const tuned = stations.findIndex((s) => s.id === station?.id);

  const target = useFocus((s) => s.target);
  useEffect(() => {
    if (!target?.station.place || !places) return;
    // Wait for the map to exist when arriving from another page.
    const timer = setTimeout(() => {
      if (target.station.place) globe.current?.flyTo(target.station.place, 5);
      useFocus.setState({ target: null });
    }, 60);
    return () => clearTimeout(timer);
  }, [target, places]);

  const setFilters = (next: Filters) => void navigate({ to: '/', search: next, replace: true });

  const select = useCallback((place: Place) => {
    setOpen(place);
    setHover(null);
    globe.current?.flyTo(place);
  }, []);

  const locate = async () => {
    const found = position ?? (await request());
    if (found) globe.current?.flyTo(found, 6);
    else showToast(t('filter.nearDenied'));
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

  const genre = filters.genre?.[0];
  const refined = Boolean(filters.q) || countFilters(filters) > (genre ? 1 : 0);

  return (
    <div className="fixed inset-0 overflow-hidden">
      <h1 className="sr-only">{t('app.tagline')}</h1>
      <Backdrop />
      {places && home && view.data && (
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <GlobeMap
            ref={globe}
            places={places}
            counts={view.data.counts}
            start={home}
            playing={status === 'idle' ? null : (station?.place ?? null)}
            highlighted={passing?.place ?? open}
            offsetX={open && isDesktop ? PANEL_WIDTH + 24 : 0}
            onSelect={select}
            onHover={setHover}
            onSettle={setSettled}
            onError={() => setBroken(true)}
          />
        </motion.div>
      )}

      {hover && (
        <div
          className="glass pointer-events-none absolute z-20 -translate-x-1/2 rounded-2xl px-3.5 py-2 text-center whitespace-nowrap shadow-float"
          style={{ left: hover.x, top: hover.y - 64 }}
        >
          <p className="text-[15px] leading-tight font-semibold">
            {hover.place.name || i18n.country(hover.place.country)}
          </p>
          <p className="text-[13px] leading-tight text-muted">
            {i18n.count('stations', hover.count)}
          </p>
        </div>
      )}

      <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-20 flex flex-col items-center gap-3 px-16 sm:top-5">
        <Link
          to="/search"
          search={filters}
          className="glass pointer-events-auto flex h-11 w-full max-w-md items-center gap-3 rounded-full px-4 text-[15px] text-muted shadow-float transition-colors hover:text-text"
        >
          <MagnifyingGlass className="shrink-0 text-lg" weight="bold" />
          <span className="truncate">{filters.q || t('globe.searchHint')}</span>
        </Link>
      </div>
      <div className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-20 mx-auto max-w-3xl sm:top-18">
        <div className="no-scrollbar fade-x flex gap-2 overflow-x-auto px-6 py-1">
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

      <div className="glass fixed top-1/2 right-3 z-20 flex -translate-y-1/2 flex-col rounded-full shadow-float sm:right-6">
        <IconButton label={t('globe.zoomIn')} onClick={() => globe.current?.zoomBy(1)}>
          <Plus weight="bold" />
        </IconButton>
        <IconButton label={t('globe.zoomOut')} onClick={() => globe.current?.zoomBy(-1)}>
          <Minus weight="bold" />
        </IconButton>
        <IconButton label={t('globe.north')} onClick={() => globe.current?.reset()}>
          <GlobeHemisphereWest />
        </IconButton>
        <IconButton label={t('globe.locate')} onClick={() => void locate()}>
          <Crosshair />
        </IconButton>
      </div>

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
          className="fixed inset-x-0 z-10"
          style={{
            bottom: 'calc(var(--dock-height, 5rem) + env(safe-area-inset-bottom) + 1.1rem)',
            paddingLeft: open && isDesktop ? PANEL_WIDTH + 24 : 0,
          }}
        >
          {view.data && (
            <p className="mb-1 text-center text-[13px] font-medium text-muted" aria-live="polite">
              {t('globe.live', { n: i18n.number(view.data.total) })}
            </p>
          )}
          {stations.length > 0 ? (
            <Dial
              stations={stations}
              index={tuned >= 0 ? tuned : Math.floor(stations.length / 2)}
              className="mx-auto max-w-4xl"
              onPass={setPassing}
              onTune={(next) => {
                setPassing(null);
                play(next, stations);
                if (next.place) globe.current?.flyTo(next.place);
              }}
            />
          ) : (
            band.data && <p className="pb-6 text-center text-sm text-muted">{t('dial.empty')}</p>
          )}
        </div>
      )}
    </div>
  );
}
