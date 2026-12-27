import { ArrowRight } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { catalog } from '@/catalog/client';
import type { SearchResult } from '@/catalog/engine';
import type { Filters } from '@/catalog/filters';
import type { Place } from '@/catalog/format';
import { GENRE_IDS } from '@/catalog/genres';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { playFromRows } from '@/station/play';
import { PlayGlyph } from '@/station/station-bits';
import { StationList } from '@/station/station-list';
import { StationRowSkeleton } from '@/station/station-row';
import { Button, buttonStyles } from '@/ui/button';
import { showToast } from '@/ui/toast';

const SKELETONS = Array.from({ length: 6 }, (_, i) => i);

/** Starts the first station of a list, with the others up next. */
export function PlayAll({ rows, label }: { rows: Int32Array | undefined; label: string }) {
  const { t } = useI18n();
  const start = async () => {
    const row = rows?.[0];
    if (!rows || row === undefined) return;
    const [station] = await catalog.hydrate([row]).catch(() => []);
    if (station) void playFromRows(rows, 0, station);
    else showToast(t('catalog.errorHint'), [], { kind: 'error' });
  };
  return (
    <Button
      onClick={() => void start()}
      disabled={!rows?.length}
      className="h-13 border-transparent! bg-white px-7 text-base text-[#0a1024] hover:bg-white/90! disabled:opacity-60"
    >
      <PlayGlyph playing={false} className="text-xl" /> {label}
    </Button>
  );
}

export const heroButton = `${buttonStyles()} h-13 border-white/45! text-white hover:bg-white/15!`;

export function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <header className="mb-4 flex items-end gap-4">
        <h2 className="wide flex-1 text-xl text-balance sm:text-2xl">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** What plays there, with how much of each. Each style narrows the search to this place. */
export function Styles({ data, filters }: { data: SearchResult | null; filters: Filters }) {
  const { t, number } = useI18n();
  const styles = GENRE_IDS.map((id) => ({ id, n: data?.facets.genre[id] ?? 0 }))
    .filter(({ n }) => n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 12);
  if (styles.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {styles.map(({ id, n }) => (
        <li key={id}>
          <Link
            to="/search"
            search={{ ...filters, genre: [id] }}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-[15px] font-medium transition-colors hover:border-line-strong"
          >
            {t(`genre.${id}`)} <span className="narrow text-sm text-muted">{number(n)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The stations of the page. The search takes it from here when there are too many. */
export function Stations({
  data,
  total = 0,
  filters,
}: {
  data: SearchResult | null;
  /** Known before the whole catalogue is here. */
  total?: number;
  filters: Filters;
}) {
  const { t, count } = useI18n();
  return (
    <Section
      title={data ? count('stations', Math.max(total, data.rows.length)) : t('common.loading')}
      aside={
        <Link
          to="/search"
          search={filters}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-text hover:underline"
        >
          {t('place.refine')} <ArrowRight weight="bold" />
        </Link>
      }
    >
      <div className="-mx-2">
        {data ? (
          <StationList rows={data.rows} />
        ) : (
          SKELETONS.map((i) => <StationRowSkeleton key={i} />)
        )}
      </div>
    </Section>
  );
}

/** Cities as places in time: the hour comes first. */
export function Cities({
  places,
  slugs,
  totals,
}: {
  places: Place[];
  slugs: string[];
  totals: Int32Array;
}) {
  const i18n = useI18n();
  const now = useNow();
  return (
    <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-4">
      {places.map((place) => (
        <li key={place.index} className="min-w-0 border-b border-line">
          <Link
            to="/city/$slug"
            params={{ slug: slugs[place.index] ?? '' }}
            className="group flex min-h-16 items-center gap-3.5 py-2"
          >
            <span className="narrow w-14 shrink-0 text-xl text-tuned">
              {i18n.time(now, place.tz)}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold group-hover:underline">
                {i18n.place(place)}
              </span>
              <span className="block text-[13px] text-muted">
                {i18n.count('stations', totals[place.index] ?? 0)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
