import {
  BookmarkSimple,
  CaretDown,
  Check,
  GlobeHemisphereWest,
  MagnifyingGlass,
  SlidersHorizontal,
  X,
} from '@phosphor-icons/react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Dialog, Select } from 'radix-ui';
import { useCallback, useEffect, useMemo } from 'react';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import { countFilters, type Filters, SORTS, type Sort } from '@/catalog/filters';
import type { Place } from '@/catalog/format';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { type I18n, useI18n } from '@/i18n';
import { useIsDesktop } from '@/lib/use-media';
import { usePosition } from '@/lib/use-position';
import { StationList } from '@/station/station-list';
import { StationRowSkeleton } from '@/station/station-row';
import { Button, buttonStyles, Chip, IconButton } from '@/ui/button';
import { CatalogError } from '@/ui/catalog-error';
import { CountUp } from '@/ui/count-up';
import { Empty } from '@/ui/empty';
import { Atlas } from './atlas';
import { FilterPanel, SOURCE_NAMES, toggled } from './filter-panel';
import { KeptSearches } from './kept-searches';
import { SearchBox } from './search-box';
import { isSearch, searchKey, useSearches } from './searches';

const NOWHERE: Place[] = [];
const STAYED = 2500;
const SKELETONS = Array.from({ length: 12 }, (_, i) => i);

interface ActiveChip {
  key: string;
  label: string;
  remove: Partial<Filters>;
}

/** What a kept search is called: the words and filters it is made of. */
function nameOf(filters: Filters, places: readonly Place[], slugs: string[], i18n: I18n): string {
  const place = filters.place && places[slugs.indexOf(filters.place)];
  const chips = activeChips(filters, place ? i18n.place(place) : undefined, i18n);
  return [filters.q && `“${filters.q}”`, ...chips.map((c) => c.label)].filter(Boolean).join(', ');
}

function activeChips(filters: Filters, placeName: string | undefined, i18n: I18n): ActiveChip[] {
  const { t } = i18n;
  const chips: ActiveChip[] = [];
  if (filters.place)
    chips.push({ key: 'place', label: placeName ?? filters.place, remove: { place: undefined } });
  for (const id of filters.genre ?? [])
    chips.push({ key: id, label: t(`genre.${id}`), remove: { genre: toggled(filters.genre, id) } });
  if (filters.unstyled)
    chips.push({ key: 'unstyled', label: t('filter.unstyled'), remove: { unstyled: undefined } });
  for (const code of filters.country ?? [])
    chips.push({
      key: code,
      label: i18n.country(code),
      remove: { country: toggled(filters.country, code) },
    });
  for (const code of filters.lang ?? [])
    chips.push({
      key: `l-${code}`,
      label: i18n.language(code),
      remove: { lang: toggled(filters.lang, code) },
    });
  if (filters.hour !== undefined)
    chips.push({
      key: 'hour',
      label: t('filter.hourValue', { time: i18n.hour(filters.hour) }),
      remove: { hour: undefined },
    });
  if (filters.near)
    chips.push({
      key: 'near',
      label: t('filter.nearValue', { n: filters.near }),
      remove: { near: undefined },
    });
  if (filters.bitrate)
    chips.push({
      key: 'bitrate',
      label: `${filters.bitrate}+ kbps`,
      remove: { bitrate: undefined },
    });
  for (const codec of filters.codec ?? [])
    chips.push({ key: codec, label: codec, remove: { codec: toggled(filters.codec, codec) } });
  for (const source of filters.source ?? [])
    chips.push({
      key: source,
      label: SOURCE_NAMES[source],
      remove: { source: toggled(filters.source, source) },
    });
  if (filters.exact)
    chips.push({ key: 'exact', label: t('filter.exact'), remove: { exact: undefined } });
  if (filters.insecure)
    chips.push({ key: 'insecure', label: t('filter.insecure'), remove: { insecure: undefined } });
  return chips;
}

export function SearchPage() {
  const i18n = useI18n();
  const { t } = i18n;
  const filters = useSearch({ from: '/search' });
  usePage({ title: filters.q ? `“${filters.q}”` : t('search.label'), path: '/search' });
  const navigate = useNavigate({ from: '/search' });
  const isDesktop = useIsDesktop();
  const { position, request } = usePosition();
  const info = useCatalogInfo();
  const result = useQuery(JSON.stringify([filters, position]), () =>
    catalog.search(filters, position),
  );
  const { data } = result;
  const world = useQuery(`world ${JSON.stringify([filters, position])}`, () =>
    catalog.placeCounts(filters, position),
  );

  const change = useCallback(
    (patch: Partial<Filters>) =>
      void navigate({ search: (old) => ({ ...old, ...patch }), replace: true, resetScroll: false }),
    [navigate],
  );

  // A shared link can say "near me" but never where "me" is.
  useEffect(() => {
    if (filters.near && !position)
      void request().then((found) => found || change({ near: undefined }));
  }, [filters.near, position, request, change]);

  const placeName = useMemo(() => {
    if (!filters.place || !info.data) return undefined;
    const place = info.data.places[info.data.slugs.indexOf(filters.place)];
    return place ? i18n.place(place) : '';
  }, [filters.place, info.data, i18n]);

  const searching = isSearch(filters);
  const found = Boolean(data?.rows.length);
  // Kept once the listener stays with it, not for every letter.
  useEffect(() => {
    if (!searching || !found) return;
    const timer = setTimeout(() => useSearches.getState().note(filters), STAYED);
    return () => clearTimeout(timer);
  }, [filters, searching, found]);
  const saved = useSearches((s) => s.saved.some((f) => searchKey(f) === searchKey(filters)));

  if (info.error || result.error) return <CatalogError />;

  const chips = activeChips(filters, placeName, i18n);
  const clear = () => void navigate({ search: { q: filters.q, sort: filters.sort } });
  const panel = <FilterPanel filters={filters} facets={data?.facets ?? null} onChange={change} />;

  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-5 pb-dock sm:px-8">
      <h1 className="sr-only">{t('search.label')}</h1>
      <div className="mx-auto max-w-3xl">
        <SearchBox
          value={filters.q ?? ''}
          onText={(q) => change({ q: q || undefined })}
          onPick={(patch) => change({ ...patch, q: undefined })}
        />
      </div>
      {!searching && (
        <KeptSearches
          name={(f) => nameOf(f, info.data?.places ?? NOWHERE, info.data?.slugs ?? [], i18n)}
          onPick={(f) => void navigate({ search: f })}
        />
      )}

      <div className="mt-6 flex gap-10 lg:mt-9">
        {isDesktop && !(data?.rows.length === 0 && chips.length === 0) && (
          <aside
            aria-label={t('search.filters')}
            className="sticky top-6 h-[calc(100dvh-var(--dock-height,5rem)-4.5rem)] w-68 shrink-0 self-start overflow-y-auto overscroll-contain pr-3"
          >
            {panel}
          </aside>
        )}
        <section className="min-w-0 flex-1">
          <div className="mb-5 flex items-end gap-6 max-sm:items-center max-sm:gap-4">
            <p className="sm:flex-1" aria-live="polite">
              <span className="sr-only">
                {data ? i18n.count('stations', data.rows.length) : t('common.loading')}
              </span>
              <span aria-hidden="true">
                <span className="wide block text-[clamp(1.8rem,6vw,4.6rem)] leading-none">
                  {data ? <CountUp value={data.rows.length} /> : '…'}
                </span>
                <span className="mt-1.5 block text-muted max-sm:text-sm">{t('search.found')}</span>
              </span>
            </p>
            <Atlas
              places={info.data?.places ?? NOWHERE}
              counts={world.data?.counts ?? null}
              tied={Boolean(filters.q) || chips.length > 0}
              onCountry={(code) => change({ country: [code] })}
              className="min-w-0 flex-1 sm:max-w-[540px] sm:grow-0 sm:basis-[58%]"
            />
          </div>
          <div className="flex items-center gap-2 sm:justify-end">
            {!isDesktop && (
              <FilterSheet
                count={countFilters(filters)}
                total={data?.rows.length ?? 0}
                onClear={clear}
              >
                {panel}
              </FilterSheet>
            )}
            {searching && (
              <IconButton
                label={t(saved ? 'search.unsave' : 'search.save')}
                aria-pressed={saved}
                className="border border-line-strong aria-pressed:text-tuned"
                onClick={() => useSearches.getState().toggle(filters)}
              >
                <BookmarkSimple weight={saved ? 'fill' : 'regular'} />
              </IconButton>
            )}
            <SortSelect value={filters.sort ?? 'best'} onChange={(sort) => change({ sort })} />
            <Link
              to="/"
              search={filters}
              className={buttonStyles()}
              aria-label={t('search.onGlobe')}
            >
              <GlobeHemisphereWest className="text-xl" />
              <span className="max-sm:hidden">{t('search.onGlobe')}</span>
            </Link>
          </div>

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <Chip
                  key={chip.key}
                  active
                  aria-label={t('search.remove', { name: chip.label })}
                  onClick={() => change(chip.remove)}
                >
                  <span className="max-w-52 truncate">{chip.label}</span> <X weight="bold" />
                </Chip>
              ))}
              {chips.length > 1 && (
                <button
                  type="button"
                  onClick={clear}
                  className="min-h-10 px-2 text-sm font-semibold text-muted hover:text-text hover:underline pointer-coarse:min-h-11"
                >
                  {t('search.clearFilters')}
                </button>
              )}
            </div>
          )}

          {data?.corrected && (
            <p className="mt-4 text-muted">{t('search.corrected', { q: data.corrected })}</p>
          )}

          {data && filters.genre && !filters.unstyled && data.facets.unstyled > 0 && (
            <p className="mt-4 text-sm text-pretty text-muted">
              {i18n.count('search.unstyled', data.facets.unstyled)}{' '}
              <button
                type="button"
                onClick={() => change({ unstyled: true })}
                className="py-1 font-semibold underline hover:text-text"
              >
                {t('search.includeUnstyled')}
              </button>
            </p>
          )}

          <div className="mt-4 -mx-2">
            {!data && SKELETONS.map((i) => <StationRowSkeleton key={i} />)}
            {data && data.rows.length > 0 && <StationList rows={data.rows} />}
            {data && data.rows.length === 0 && (
              <Empty
                icon={<MagnifyingGlass />}
                title={t('search.empty')}
                hint={t('search.emptyHint')}
              >
                {chips.length > 0 ? (
                  <Button kind="solid" onClick={clear}>
                    {t('search.clearFilters')}
                  </Button>
                ) : (
                  <>
                    <p className="w-full text-sm text-muted">{t('search.tryGenre')}</p>
                    {(['pop', 'news', 'jazz', 'rock', 'classical', 'electronic'] as const).map(
                      (id) => (
                        <Chip key={id} onClick={() => change({ q: undefined, genre: [id] })}>
                          {t(`genre.${id}`)}
                        </Chip>
                      ),
                    )}
                  </>
                )}
              </Empty>
            )}
          </div>
          {data && data.hiddenInsecure > 0 && (
            <p className="mt-6 text-center text-sm text-pretty text-faint">
              {i18n.count('search.hidden', data.hiddenInsecure)}{' '}
              <button
                type="button"
                onClick={() => change({ insecure: true })}
                className="font-semibold text-muted underline hover:text-text"
              >
                {t('search.showHidden')}
              </button>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function SortSelect({
  value,
  onChange,
}: {
  value: Sort;
  onChange: (sort: Sort | undefined) => void;
}) {
  const { t } = useI18n();
  return (
    <Select.Root
      value={value}
      onValueChange={(sort) => onChange(sort === 'best' ? undefined : (sort as Sort))}
    >
      <Select.Trigger
        aria-label={`${t('sort.label')}: ${t(`sort.${value}`)}`}
        className={`${buttonStyles()} max-sm:min-w-0 max-sm:flex-1 max-sm:px-4`}
      >
        <span className="truncate">
          <Select.Value>{t(`sort.${value}`)}</Select.Value>
        </span>
        <Select.Icon>
          <CaretDown weight="bold" className="text-sm text-muted" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={8}
          align="end"
          className="z-70 min-w-56 rounded-2xl border border-line bg-surface p-1.5"
        >
          <Select.Viewport>
            {SORTS.map((sort) => (
              <Select.Item
                key={sort}
                value={sort}
                className="flex h-10 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 text-[15px] outline-none data-[highlighted]:bg-line"
              >
                <Select.ItemText>{t(`sort.${sort}`)}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check weight="bold" className="text-tuned" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

function FilterSheet({
  count,
  total,
  onClear,
  children,
}: {
  count: number;
  total: number;
  onClear: () => void;
  children: React.ReactNode;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  return (
    <Dialog.Root>
      <Dialog.Trigger className={buttonStyles()}>
        <SlidersHorizontal className="text-xl" />
        <span className="max-[420px]:sr-only">{t('search.filters')}</span>
        {count > 0 && (
          <span className="grid size-5.5 place-items-center rounded-full bg-glow text-xs font-bold text-on-glow">
            {count}
          </span>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-4xl border-t border-line bg-surface outline-none"
        >
          <header className="flex items-center justify-between px-5 pt-4 pb-1">
            <Dialog.Title className="wide text-xl">{t('search.filters')}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton label={t('common.close')}>
                <X weight="bold" />
              </IconButton>
            </Dialog.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">{children}</div>
          <footer className="flex gap-3 border-t border-line px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <Button onClick={onClear} disabled={!count} className="disabled:opacity-40">
              {t('common.clear')}
            </Button>
            <Dialog.Close className={`${buttonStyles('solid')} flex-1`}>
              {t('search.showResults', { n: i18n.count('stations', total) })}
            </Dialog.Close>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
