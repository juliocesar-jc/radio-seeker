import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import type { Filters } from '@/catalog/filters';
import type { Place, Station } from '@/catalog/format';
import { GENRE_IDS } from '@/catalog/genres';
import { localHour } from '@/catalog/local-hour';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { useHomeCountry } from '@/catalog/use-home';
import { useI18n } from '@/i18n';
import { JourneysShelf } from '@/journeys/journeys-shelf';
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
  usePage({
    title: t('nav.discover'),
    description: t('discover.description'),
    path: '/discover',
  });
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

  const scene = useMemo(() => {
    if (!info.data) return null;
    const { places, placeTotals, slugs } = info.data;
    let best: Place | null = null;
    for (const place of places) {
      if (place.isCountryHub || localHour(place.tz, now) !== deferredHour) continue;
      if (!best || (placeTotals[place.index] ?? 0) > (placeTotals[best.index] ?? 0)) best = place;
    }
    return best && { place: best, slug: slugs[best.index] ?? '' };
  }, [info.data, now, deferredHour]);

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
          scene={scene}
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
      <JourneysShelf />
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
                to="/country/$code"
                params={{ code }}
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
