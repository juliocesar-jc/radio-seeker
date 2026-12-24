import { IdentificationCard } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { usePage } from '@/app/use-page';
import type { GenreId } from '@/catalog/genres';
import { useCatalogInfo } from '@/catalog/use-catalog';
import { useI18n } from '@/i18n';
import { buttonStyles, Chip } from '@/ui/button';
import { Empty } from '@/ui/empty';
import { Flag } from '@/ui/flag';
import { usePassport, type Year } from './passport';
import { Stamp } from './stamp';
import { YearWheel } from './year-wheel';

const TOP = 5;

export function PassportPage() {
  const i18n = useI18n();
  const { t } = i18n;
  usePage({ title: t('passport.title'), path: '/passport', hidden: true });
  const { stamps, years } = usePassport();
  const places = useCatalogInfo().data?.places;
  const countries = places ? new Set(places.map((p) => p.country)).size : 0;
  const known = Object.keys(years).sort().reverse();
  const [chosen, setChosen] = useState<string>();
  const year = chosen ?? known[0];
  const heard = year ? years[year] : undefined;

  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-8 pb-dock sm:px-8">
      <h1 className="wide text-[clamp(2.2rem,7vw,4.2rem)] leading-none">{t('passport.title')}</h1>
      {stamps.length === 0 ? (
        <Empty
          icon={<IdentificationCard />}
          title={t('passport.empty')}
          hint={t('passport.emptyHint')}
        >
          <Link to="/" className={buttonStyles('solid')}>
            {t('passport.leaveHome')}
          </Link>
        </Empty>
      ) : (
        <>
          <p className="mt-4 text-lg text-muted">
            {countries
              ? t('passport.progress', {
                  n: i18n.number(stamps.length),
                  total: i18n.number(countries),
                })
              : i18n.count('countries', stamps.length)}
          </p>
          <ul className="stamps mt-6">
            {stamps.toReversed().map((stamp, i) => (
              <Stamp key={stamp.country} stamp={stamp} order={i} />
            ))}
          </ul>
        </>
      )}
      {year && heard && (
        <section className="mt-16">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="wide mr-auto text-3xl sm:text-4xl">{t('passport.year', { year })}</h2>
            {known.length > 1 &&
              known.map((y) => (
                <Chip key={y} active={y === year} onClick={() => setChosen(y)}>
                  {y}
                </Chip>
              ))}
          </div>
          <Summary year={heard} />
        </section>
      )}
      <p className="mt-14 text-sm text-pretty text-faint">{t('passport.local')}</p>
    </div>
  );
}

function Summary({ year }: { year: Year }) {
  const i18n = useI18n();
  const { t } = i18n;
  const stations = Object.entries(year.stations)
    .sort((a, b) => b[1].seconds - a[1].seconds)
    .slice(0, TOP);
  const top = (list: Record<string, number>) =>
    Object.entries(list)
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP);
  const hours = year.total / 3600;
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[22rem_1fr] lg:gap-16">
      <YearWheel hours={year.hours}>
        <p className="narrow text-6xl leading-none">
          {i18n.number(hours < 1 ? Math.round(year.total / 60) : Math.round(hours))}
        </p>
        <p className="mt-1 text-[13px] text-muted">
          {t(hours < 1 ? 'passport.minutes' : 'passport.hours')}
        </p>
      </YearWheel>
      <div className="grid content-start gap-x-10 gap-y-9 sm:grid-cols-3">
        <Ranking title={t('passport.stations')}>
          {stations.map(([id, { name, seconds }]) => (
            <Line key={id} share={seconds / (stations[0]?.[1].seconds || 1)}>
              <Link to="/station/$id" params={{ id }} className="truncate hover:underline">
                {name}
              </Link>
            </Line>
          ))}
        </Ranking>
        <Ranking title={t('passport.countries')}>
          {top(year.countries).map(([code, seconds], _, all) => (
            <Line key={code} share={seconds / (all[0]?.[1] || 1)}>
              <Flag code={code} className="size-5" />
              <Link to="/country/$code" params={{ code }} className="truncate hover:underline">
                {i18n.country(code)}
              </Link>
            </Line>
          ))}
        </Ranking>
        <Ranking title={t('passport.genres')}>
          {top(year.genres).map(([id, seconds], _, all) => (
            <Line key={id} share={seconds / (all[0]?.[1] || 1)}>
              <Link to="/genre/$id" params={{ id }} className="truncate hover:underline">
                {t(`genre.${id as GenreId}`)}
              </Link>
            </Line>
          ))}
        </Ranking>
      </div>
    </div>
  );
}

const Ranking = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="min-w-0">
    <h3 className="text-[13px] font-semibold text-muted">{title}</h3>
    <ol className="mt-2">{children}</ol>
  </div>
);

const Line = ({ share, children }: { share: number; children: ReactNode }) => (
  <li className="py-2">
    <div className="flex min-h-8 items-center gap-2 font-semibold">{children}</div>
    <div className="mt-1 h-1 rounded-full bg-line">
      <div className="h-full rounded-full bg-tuned" style={{ width: `${share * 100}%` }} />
    </div>
  </li>
);
