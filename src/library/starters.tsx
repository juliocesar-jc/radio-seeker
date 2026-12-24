import { ArrowRight } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { catalog } from '@/catalog/client';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { useHomeCountry } from '@/catalog/use-home';
import { useI18n } from '@/i18n';
import { usePlayer } from '@/player/store';
import { StationCard, StationCardSkeleton } from '@/station/station-card';
import { buttonStyles } from '@/ui/button';

const SHOWN = 12;
const SKELETONS = Array.from({ length: SHOWN }, (_, i) => i);

/** Instead of an empty page: good radios from close by, and a heart on each of them. */
export function Starters({ title, hint }: { title: string; hint: string }) {
  const { t } = useI18n();
  const ready = useCatalogInfo().data !== null;
  const home = useHomeCountry();
  const toggle = usePlayer((s) => s.toggle);
  const { data } = useQuery(
    ready ? `starters:${home}` : null,
    async () => {
      const close = home ? await catalog.mix({ country: [home] }, SHOWN, SHOWN, null) : [];
      const world = await catalog.mix({ sort: 'popular' }, SHOWN * 2, 2, null);
      const seen = new Set(close.map((s) => s.id));
      return [...close, ...world.filter((s) => !seen.has(s.id))].slice(0, SHOWN);
    },
    { keep: true },
  );
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-xl">
          <h2 className="wide text-2xl text-balance sm:text-3xl">{title}</h2>
          <p className="mt-2 text-pretty text-muted">{hint}</p>
        </div>
        <Link to="/discover" className={buttonStyles()}>
          {t('library.explore')} <ArrowRight weight="bold" />
        </Link>
      </div>
      <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(145px,1fr))] gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(175px,1fr))] sm:gap-x-6">
        {data
          ? data.map((station) => (
              <StationCard
                key={station.id}
                station={station}
                heart
                className="w-full! sm:w-full!"
                onPlay={() => toggle(station, data)}
              />
            ))
          : SKELETONS.map((i) => <StationCardSkeleton key={i} />)}
      </div>
    </section>
  );
}
