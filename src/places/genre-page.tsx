import { ShareNetwork } from '@phosphor-icons/react';
import { Link, useParams } from '@tanstack/react-router';
import { useMemo } from 'react';
import { NotFound } from '@/app/problems';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import { GENRE_IDS, type GenreId } from '@/catalog/genres';
import { useQuery } from '@/catalog/use-catalog';
import { genreColor, Waveforms } from '@/discover/genre-tile';
import { useI18n } from '@/i18n';
import { shareLink } from '@/lib/share-link';
import { CatalogError } from '@/ui/catalog-error';
import { Flag } from '@/ui/flag';
import { heroButton, PlayAll, Section, Stations } from './topic';

export function GenrePage() {
  const { id } = useParams({ from: '/genre/$id' });
  const genre = GENRE_IDS.find((g) => g === id);
  return genre ? <Genre key={genre} id={genre} /> : <NotFound />;
}

function Genre({ id }: { id: GenreId }) {
  const i18n = useI18n();
  const { t } = i18n;
  const filters = useMemo(() => ({ genre: [id] }), [id]);
  const { data, error } = useQuery(`genre:${id}`, () => catalog.search(filters, null), {
    keep: true,
  });
  const name = t(`genre.${id}`);
  const total = data?.rows.length ?? 0;
  usePage({
    title: t('place.genreTitle', { genre: name }),
    description: t('place.genreDescription', { genre: name, n: i18n.number(total) }),
    path: `/genre/${id}`,
  });
  if (error) return <CatalogError />;
  const countries = Object.entries(data?.facets.country ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
  return (
    <div className="pb-dock">
      <header
        className="relative isolate -mt-24 overflow-hidden pt-28 pb-10 text-white"
        style={{ background: genreColor(id) }}
      >
        <Waveforms id={id} className="genre-wave absolute inset-0 -z-1 size-full opacity-80" />
        <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
          <p className="rise text-lg font-medium text-white/90">{i18n.count('stations', total)}</p>
          <h1 className="wide rise mt-2 max-w-4xl text-[clamp(2.4rem,8vw,6rem)] leading-[0.98] text-balance [overflow-wrap:anywhere]">
            {name}
          </h1>
          <div className="rise mt-7 flex flex-wrap gap-2.5">
            <PlayAll rows={data?.rows} label={t('player.play')} />
            <button
              type="button"
              className={heroButton}
              onClick={() => void shareLink(`/genre/${id}`, name, t)}
            >
              <ShareNetwork className="text-xl" /> {t('player.share')}
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1400px] space-y-14 px-5 pt-10 sm:px-8">
        {countries.length > 0 && (
          <Section title={t('discover.countries')}>
            <ul className="flex flex-wrap gap-2">
              {countries.map(([code, n]) => (
                <li key={code}>
                  <Link
                    to="/search"
                    search={{ genre: [id], country: [code] }}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-[15px] font-medium transition-colors hover:border-line-strong"
                  >
                    <Flag code={code} className="size-5" />
                    {i18n.country(code)}
                    <span className="narrow text-sm text-muted">{i18n.number(n)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )}
        <Stations data={data} filters={filters} />
      </div>
    </div>
  );
}
