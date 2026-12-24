import { MapPin, ShareNetwork } from '@phosphor-icons/react';
import { Link, useParams } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import { useCatalogInfo, useQuery } from '@/catalog/use-catalog';
import { useI18n } from '@/i18n';
import { shareLink } from '@/lib/share-link';
import { Button, buttonStyles } from '@/ui/button';
import { CatalogError } from '@/ui/catalog-error';
import { Empty } from '@/ui/empty';
import { Flag } from '@/ui/flag';
import { citiesOf } from './places';
import { Cities, heroButton, PlayAll, Section, Stations, Styles } from './topic';

const FIRST = 12;

export function CountryPage() {
  const i18n = useI18n();
  const { t } = i18n;
  const code = useParams({ from: '/country/$code' }).code.toUpperCase();
  const info = useCatalogInfo();
  const [all, setAll] = useState(false);
  const filters = useMemo(() => ({ country: [code] }), [code]);
  const { data } = useQuery(`country:${code}`, () => catalog.search(filters, null), { keep: true });
  const cities = useMemo(
    () => (info.data ? citiesOf(code, info.data.places, info.data.placeTotals) : []),
    [code, info.data],
  );
  const name = i18n.country(code);
  const total = data?.rows.length ?? 0;
  usePage({
    title: t('place.title', { place: name }),
    description: t('place.description', { place: name, n: i18n.number(total) }),
    path: `/country/${code}`,
  });

  if (info.error) return <CatalogError />;
  if (info.data && !info.data.places.some((p) => p.country === code))
    return (
      <Empty icon={<MapPin />} title={t('place.notFound')} hint={t('place.notFoundHint')}>
        <Link to="/search" className={buttonStyles('solid')}>
          {t('nav.search')}
        </Link>
      </Empty>
    );
  return (
    <div className="pb-dock">
      <header className="relative isolate -mt-24 overflow-hidden bg-[#0a1024] pt-28 pb-10 text-white">
        {/* The flag itself is the light in the room. */}
        <Flag
          code={code}
          className="absolute! -top-1/4 -right-[12%] -z-1 size-[min(64rem,120vw)]! opacity-90 ring-0! max-sm:opacity-60 mask-l-from-10% mask-l-to-90%"
        />
        <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
          <p className="rise text-lg font-medium text-white/85">
            {[
              i18n.count('stations', total),
              cities.length > 0 && i18n.count('cities', cities.length),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <h1 className="wide rise mt-2 max-w-4xl text-[clamp(2.4rem,8vw,6rem)] leading-[0.98] text-balance [overflow-wrap:anywhere]">
            {name}
          </h1>
          <div className="rise mt-7 flex flex-wrap gap-2.5">
            <PlayAll rows={data?.rows} label={t('player.play')} />
            <button
              type="button"
              className={heroButton}
              onClick={() => void shareLink(`/country/${code}`, name, t)}
            >
              <ShareNetwork className="text-xl" /> {t('player.share')}
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1400px] space-y-14 px-5 pt-10 sm:px-8">
        <Styles data={data} filters={filters} />
        {cities.length > 0 && info.data && (
          <Section title={t('place.cities')}>
            <Cities
              places={all ? cities : cities.slice(0, FIRST)}
              slugs={info.data.slugs}
              totals={info.data.placeTotals}
            />
            {cities.length > FIRST && (
              <Button className="mt-5" onClick={() => setAll(!all)}>
                {t(all ? 'filter.showLess' : 'filter.showMore')}
              </Button>
            )}
          </Section>
        )}
        <Stations data={data} filters={filters} />
      </div>
    </div>
  );
}
