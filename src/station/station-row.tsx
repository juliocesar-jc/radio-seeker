import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import type { Station } from '@/catalog/format';
import { genresOf } from '@/catalog/genres';
import { useI18n } from '@/i18n';
import { Equalizer } from '@/ui/equalizer';
import { StationArt } from '@/ui/station-art';
import { FavoriteButton, PlayGlyph, StationOrigin, usePlayLabel } from './station-bits';

export function StationRow({
  station,
  onPlay,
  hideOrigin = false,
}: {
  station: Station;
  onPlay: () => void;
  hideOrigin?: boolean;
}) {
  const { t } = useI18n();
  const { active, status, label } = usePlayLabel(station);
  const genres = genresOf(station.genres).slice(0, 2);
  return (
    <article
      className={clsx(
        'group relative flex h-[76px] items-center gap-3 rounded-[20px] px-2 transition-colors hover:bg-line',
        active && 'bg-line',
      )}
    >
      <button
        type="button"
        onClick={onPlay}
        aria-label={label}
        className="relative size-15 shrink-0 overflow-hidden rounded-2xl active:scale-95 after:absolute after:-inset-2"
      >
        <StationArt station={station} className="size-full" />
        <span
          className={clsx(
            'absolute inset-0 grid place-items-center bg-black/50 text-white transition-opacity',
            active
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
          )}
        >
          {active ? (
            <Equalizer moving={status === 'playing'} className="text-[#ffb65c]" />
          ) : (
            <PlayGlyph playing={false} className="text-xl" />
          )}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <Link
          to="/station/$id"
          params={{ id: station.id }}
          title={station.name}
          className={clsx(
            'block truncate text-[15px] font-semibold hover:underline',
            active && 'text-tuned',
          )}
        >
          {station.name}
        </Link>
        {!hideOrigin && <StationOrigin station={station} className="text-[13px] text-muted" />}
        <p className="flex gap-1.5 truncate text-xs text-faint">
          {genres.length > 0 && (
            <span className="truncate">{genres.map((g) => t(`genre.${g}`)).join(', ')}</span>
          )}
          {genres.length > 0 && station.bitrate > 0 && <span aria-hidden="true">·</span>}
          {station.bitrate > 0 && <span className="shrink-0">{station.bitrate} kbps</span>}
        </p>
      </div>
      <FavoriteButton
        station={station}
        size="sm"
        className="opacity-60 group-hover:opacity-100 aria-pressed:opacity-100"
      />
    </article>
  );
}

export function StationRowSkeleton() {
  return (
    <div className="flex h-[76px] items-center gap-3 px-2" aria-hidden="true">
      <div className="size-15 shrink-0 rounded-2xl bg-raised" />
      <div className="flex-1">
        <div className="h-3.5 w-1/2 rounded-full bg-raised" />
        <div className="mt-2 h-3 w-1/3 rounded-full bg-raised" />
      </div>
    </div>
  );
}
