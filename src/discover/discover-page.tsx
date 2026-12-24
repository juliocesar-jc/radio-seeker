import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { catalog } from '@/catalog/client';
import type { Filters } from '@/catalog/filters';
import type { Station } from '@/catalog/format';
import { GENRE_IDS } from '@/catalog/genres';
import { localHour } from '@/catalog/local-hour';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { useSettled } from '@/lib/use-settled';
import { useLibrary } from '@/library/store';
import { Shelf, ShelfHeader } from '@/station/shelf';
import { CatalogError } from '@/ui/catalog-error';
import { Flag } from '@/ui/flag';
import { GenreTile, UnstyledTile } from './genre-tile';
import { SunBand, stationsPerHour } from './sun-band';

const SHELF = 18;
/** Enough to fill a shelf after leaving out what is already above it. */
const FETCHED = 60;

/** Country of the device's time zone; no permission or network needed. */
function useHomeCountry(): string | null {
  const info = useCatalogInfo().data;
  return useMemo(() => {
    if (!info) return null;
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const counts = new Map<string, number>();
    for (const place of info.places) {
      if (place.tz !== timeZone) continue;
      counts.set(
        place.country,
        (counts.get(place.country) ?? 0) + (info.placeTotals[place.index] ?? 0),
      );
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }, [info]);
}

function useMix(filters: Filters | null, perCountry: number, limit = SHELF) {
  const key = filters && `mix:${JSON.stringify([filters, perCountry, limit])}`;
  return useQuery(key, () => catalog.mix(filters ?? {}, limit, perCountry, null), { keep: true })
    .data;
}

/** A station shows up once per page. Each shelf waits for the ones above it. */
function withoutRepeats(
  first: Station[] | null,
  shelves: (Station[] | null)[],
): (Station[] | null)[] {
  const seen = new Set(first?.map((s) => s.id));
  let waiting = first === null;
  return shelves.map((stations) => {
    waiting ||= stations === null;
    if (waiting || !stations) return null;
    const fresh = stations.filter((s) => !seen.has(s.id)).slice(0, SHELF);
    for (const { id } of fresh) seen.add(id);
    return fresh;
  });
}

export function DiscoverPage() {
  const i18n = useI18n();
  const { t } = i18n;
  const info = useCatalogInfo();
  const now = useNow();
  const here = now.getHours();
  const [picked, setPicked] = useState<number | null>(null);
  const hour = picked ?? here;
  // The shelf waits for the sun to rest: passing over ten hours must not load ten lists.
  const deferredHour = useSettled(hour, 140);
  const homeCountry = useHomeCountry();
  const recents = useLibrary((s) => s.recents);

  const counts = useMemo(
    () =>
      info.data
        ? stationsPerHour(info.data.places, info.data.placeTotals, (tz) => localHour(tz, now))
        : Array.from({ length: 24 }, () => 0),
    [info.data, now],
  );

  const atHour = useMix({ hour: deferredHour }, 3);
  // The cards change together with their list, not with the sun.
  const [shown, setShown] = useState({ list: atHour, hour: deferredHour });
  if (atHour && shown.list !== atHour) setShown({ list: atHour, hour: deferredHour });
  const shownHour = shown.hour;
  const local = useMix(homeCountry ? { country: [homeCountry] } : null, FETCHED, FETCHED);
  const trending = useMix({ sort: 'trending' }, 2, FETCHED);
  const popular = useMix({ sort: 'popular' }, 2, FETCHED);
  const gems = useMix({ sort: 'gems' }, 2, FETCHED);
  // Only the first hour counts: moving the sun must not reshuffle the rest of the page.
  const [opening, setOpening] = useState(atHour);
  if (atHour && !opening) setOpening(atHour);
  const shelves = useMemo(
    () => withoutRepeats(opening, [homeCountry ? local : [], trending, popular, gems]),
    [opening, homeCountry, local, trending, popular, gems],
  );
  const totals = useQuery('totals', () => catalog.search({}, null), { keep: true }).data?.facets;

  if (info.error) return <CatalogError />;
  const time = i18n.hour(hour);
  const countries = Object.entries(totals?.country ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24);

  return (
    <div className="mx-auto max-w-[1400px] space-y-14 px-5 pt-5 pb-dock sm:space-y-16 sm:px-8">
      <div className="space-y-9">
        <SunBand
          hour={hour}
          here={here}
          counts={counts}
          onChange={setPicked}
          title={t('discover.heroTitle')}
          hint={t('discover.heroHint')}
        />
        <Shelf
          title={t('discover.hourTitle', { time })}
          stations={atHour}
          seeAll={{ hour: deferredHour }}
          swapKey={shownHour}
          stale={shownHour !== hour}
          badge={(s) => (s.place ? i18n.time(now, s.place.tz) : undefined)}
        />
      </div>
      {recents.length > 0 && (
        <Shelf title={t('discover.recent')} stations={recents.slice(0, SHELF)} />
      )}
      {homeCountry && (
        <Shelf
          title={t('discover.country')}
          hint={i18n.country(homeCountry)}
          stations={shelves[0] ?? null}
          seeAll={{ country: [homeCountry] }}
        />
      )}
      <Shelf
        title={t('discover.trending')}
        hint={t('discover.trendingHint')}
        stations={shelves[1] ?? null}
        seeAll={{ sort: 'trending' }}
      />
      <section>
        <ShelfHeader title={t('discover.genres')} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {GENRE_IDS.map((id) => (
            <GenreTile key={id} id={id} count={totals?.genre[id] ?? 0} />
          ))}
          <UnstyledTile count={totals?.unstyled ?? 0} />
        </div>
      </section>
      <Shelf
        title={t('discover.popular')}
        stations={shelves[2] ?? null}
        seeAll={{ sort: 'popular' }}
      />
      <Shelf
        title={t('discover.gems')}
        hint={t('discover.gemsHint')}
        stations={shelves[3] ?? null}
        seeAll={{ sort: 'gems' }}
      />
      <section>
        <ShelfHeader title={t('discover.countries')} />
        <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
          {countries.map(([code, count]) => (
            <li key={code}>
              <Link
                to="/search"
                search={{ country: [code] }}
                className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-line"
              >
                <Flag code={code} className="size-7" />
                <span className="min-w-0 flex-1 truncate font-medium">{i18n.country(code)}</span>
                <span className="narrow text-sm text-faint">{i18n.number(count)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
