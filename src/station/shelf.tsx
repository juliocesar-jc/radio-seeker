import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import { type ReactNode, type RefObject, useDeferredValue, useRef, useState } from 'react';
import type { Filters } from '@/catalog/filters';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { useBroken, withoutBroken } from '@/library/broken';
import { usePlayer } from '@/player/store';
import { IconButton } from '@/ui/button';
import { useSideScroll } from '@/ui/use-side-scroll';
import { StationCard, StationCardSkeleton } from './station-card';

/** Fills the widest screen. The rest of the row comes in right after, without holding the page. */
const IN_SIGHT = 8;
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
        <h2 className="wide text-xl leading-tight text-balance sm:text-2xl">{title}</h2>
        {hint && <p className="mt-1 text-[15px] text-muted">{hint}</p>}
      </div>
      {seeAll && (
        <Link
          to="/search"
          search={seeAll}
          className="shrink-0 py-1 text-sm pointer-coarse:py-3 pointer-coarse:-my-2 font-semibold text-muted hover:text-text hover:underline"
        >
          {t('common.seeAll')}
        </Link>
      )}
      {children}
    </header>
  );
}

/** For who has no finger on the screen. They fade at the end of the row. */
export function ShelfArrows({ row }: { row: RefObject<HTMLElement | null> }) {
  const { t } = useI18n();
  const { back, forward, move } = useSideScroll(row);
  if (!back && !forward) return null;
  return (
    <div className="hidden gap-1 pointer-fine:flex">
      <IconButton size="sm" label={t('shelf.previous')} disabled={!back} onClick={() => move(-1)}>
        <ArrowLeft />
      </IconButton>
      <IconButton size="sm" label={t('shelf.next')} disabled={!forward} onClick={() => move(1)}>
        <ArrowRight />
      </IconButton>
    </div>
  );
}

export function Shelf({
  title,
  hint,
  stations: all,
  seeAll,
  badge,
  swapKey,
  stale = false,
}: {
  title: string;
  hint?: string;
  /** null while loading. */
  stations: Station[] | null;
  seeAll?: Filters;
  badge?: (station: Station) => string | undefined;
  /** Changing it brings the new stations in one after the other. */
  swapKey?: string | number;
  /** Another list is on its way: these cards step back, but stay. */
  stale?: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const toggle = usePlayer((s) => s.toggle);
  const broken = useBroken((s) => s.ids);
  const stations = all && withoutBroken(all, broken);
  // Coming back to the page is not news: what was already here stays put.
  const [initial] = useState(stations ? swapKey : null);
  const entering = swapKey !== undefined && swapKey !== initial;
  const whole = useDeferredValue(true, false);
  if (stations?.length === 0) return null;

  return (
    <section>
      <ShelfHeader title={title} hint={hint} seeAll={seeAll}>
        <ShelfArrows row={scroller} />
      </ShelfHeader>
      <div
        ref={scroller}
        className={clsx(
          'no-scrollbar shelf-bleed flex snap-x gap-4 overflow-x-auto pt-1 pb-2 transition-opacity duration-150 sm:gap-5',
          stale && 'opacity-60',
        )}
      >
        {stations
          ? stations
              .slice(0, whole ? undefined : IN_SIGHT)
              .map((station, i) => (
                <StationCard
                  key={swapKey === undefined ? station.id : `${swapKey}-${station.id}`}
                  enterDelay={entering ? Math.min(i, 8) * 25 : undefined}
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
