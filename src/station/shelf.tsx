import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useRef } from 'react';
import type { Filters } from '@/catalog/filters';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { usePlayer } from '@/player/store';
import { IconButton } from '@/ui/button';
import { StationCard, StationCardSkeleton } from './station-card';

const SKELETONS = Array.from({ length: 8 }, (_, i) => i);

export function ShelfHeader({
  title,
  hint,
  seeAll,
  children,
}: {
  title: string;
  hint?: string;
  seeAll?: Filters;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <header className="mb-5 flex items-end gap-4">
      <div className="min-w-0 flex-1">
        <h2 className="wide text-[22px] leading-tight text-balance sm:text-[27px]">{title}</h2>
        {hint && <p className="mt-1 text-[15px] text-muted">{hint}</p>}
      </div>
      {seeAll && (
        <Link
          to="/search"
          search={seeAll}
          className="shrink-0 py-1 text-sm font-semibold text-muted hover:text-text hover:underline"
        >
          {t('common.seeAll')}
        </Link>
      )}
      {children}
    </header>
  );
}

export function Shelf({
  title,
  hint,
  stations,
  seeAll,
  badge,
}: {
  title: string;
  hint?: string;
  /** null while loading. */
  stations: Station[] | null;
  seeAll?: Filters;
  badge?: (station: Station) => string | undefined;
}) {
  const { t } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const toggle = usePlayer((s) => s.toggle);
  if (stations?.length === 0) return null;

  const scroll = (direction: 1 | -1) => {
    const element = scroller.current;
    element?.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: 'smooth' });
  };
  return (
    <section>
      <ShelfHeader title={title} hint={hint} seeAll={seeAll}>
        <div className="hidden gap-1 pointer-fine:flex">
          <IconButton size="sm" label={t('shelf.previous')} onClick={() => scroll(-1)}>
            <ArrowLeft />
          </IconButton>
          <IconButton size="sm" label={t('shelf.next')} onClick={() => scroll(1)}>
            <ArrowRight />
          </IconButton>
        </div>
      </ShelfHeader>
      <div
        ref={scroller}
        className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pt-1 pb-2 sm:-mx-8 sm:scroll-px-8 sm:gap-5 sm:px-8"
      >
        {stations
          ? stations.map((station) => (
              <StationCard
                key={station.id}
                station={station}
                badge={badge?.(station)}
                onPlay={() => toggle(station, stations)}
              />
            ))
          : SKELETONS.map((i) => <StationCardSkeleton key={i} />)}
      </div>
    </section>
  );
}
