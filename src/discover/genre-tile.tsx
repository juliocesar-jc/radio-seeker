import { Link } from '@tanstack/react-router';
import { GENRES, type GenreId } from '@/catalog/genres';
import { useI18n } from '@/i18n';
import { perceptualHue } from '@/lib/hue';
import { waveform } from './waveform';

/** The stations that say nothing about themselves: a row of dials nobody has turned yet. */
export function UnstyledTile({ count }: { count: number }) {
  const i18n = useI18n();
  return (
    <Link
      to="/search"
      search={{ unstyled: true, sort: 'gems' }}
      className="unstyled-tile group relative col-span-full flex min-h-28 flex-wrap items-center justify-between gap-x-8 gap-y-3 overflow-hidden rounded-2xl p-5 text-white transition-transform duration-300 ease-out-soft active:scale-[0.99] sm:p-6"
    >
      <span className="relative">
        <span className="wide block text-xl sm:text-2xl">{i18n.t('discover.unstyled')}</span>
        <span className="mt-1 block max-w-md text-[15px] text-pretty text-white/80">
          {i18n.t('discover.unstyledHint')}
        </span>
      </span>
      <span className="narrow relative text-lg text-white/85">{i18n.count('stations', count)}</span>
    </Link>
  );
}

export const genreColor = (id: GenreId) =>
  `oklch(0.47 0.13 ${perceptualHue(GENRES.find((g) => g.id === id)?.hue ?? 0)})`;

export function Waveforms({ id, className }: { id: GenreId; className: string }) {
  const hue = perceptualHue(GENRES.find((g) => g.id === id)?.hue ?? 0);
  return (
    <svg viewBox="0 0 200 110" preserveAspectRatio="none" className={className} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={waveform(id, i)}
          fill="none"
          stroke={`oklch(0.86 0.11 ${hue})`}
          strokeWidth={2.6 - i * 0.7}
          strokeLinejoin="round"
          opacity={0.55 - i * 0.16}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

export function GenreTile({ id, count }: { id: GenreId; count: number }) {
  const i18n = useI18n();
  return (
    <Link
      to="/genre/$id"
      params={{ id }}
      className="group relative flex h-28 flex-col justify-between overflow-hidden rounded-2xl p-4 text-white transition-transform duration-300 ease-out-soft active:scale-[0.98] sm:h-32"
      style={{ background: genreColor(id) }}
    >
      <Waveforms
        id={id}
        className="absolute inset-0 size-full mask-l-from-30% mask-l-to-95% transition-transform duration-700 ease-out-soft group-hover:-translate-x-2 group-hover:scale-105"
      />
      <span className="wide relative text-lg leading-tight text-balance">
        {i18n.t(`genre.${id}`)}
      </span>
      <span className="narrow relative text-sm text-white/85">{i18n.count('stations', count)}</span>
    </Link>
  );
}
