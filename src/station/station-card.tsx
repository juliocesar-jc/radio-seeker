import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import type { Station } from '@/catalog/format';
import { Equalizer } from '@/ui/equalizer';
import { StationArt } from '@/ui/station-art';
import { FavoriteButton, PlayGlyph, StationOrigin, usePlayLabel } from './station-bits';

export function StationCard({
  station,
  onPlay,
  badge,
  className,
}: {
  station: Station;
  onPlay: () => void;
  badge?: string;
  className?: string;
}) {
  const { active, status, label } = usePlayLabel(station);
  return (
    <article className={clsx('group relative w-40 shrink-0 snap-start sm:w-46', className)}>
      <button
        type="button"
        onClick={onPlay}
        aria-label={label}
        className="relative block aspect-square w-full overflow-hidden rounded-[22px] shadow-[0_10px_30px_-14px_rgb(0_0_0/.55)] transition-transform duration-300 ease-out-soft group-hover:-translate-y-1 active:scale-[0.97]"
      >
        <StationArt
          station={station}
          className="size-full transition-transform duration-700 ease-out-soft group-hover:scale-105"
        />
        <span className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-white/10 ring-inset" />
        <span
          className={clsx(
            'absolute right-2.5 bottom-2.5 grid size-12 place-items-center rounded-full bg-glow text-on-glow shadow-lg transition-[opacity,transform] duration-300 ease-out-soft',
            active
              ? 'opacity-100'
              : 'translate-y-2 opacity-0 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100',
          )}
        >
          {active ? (
            <Equalizer moving={status === 'playing'} />
          ) : (
            <PlayGlyph playing={false} className="text-xl" />
          )}
        </span>
        {badge && (
          <span className="narrow absolute top-2.5 left-2.5 rounded-full bg-black/60 px-2.5 py-1 text-sm leading-none text-white backdrop-blur-md">
            {badge}
          </span>
        )}
      </button>
      <FavoriteButton
        station={station}
        size="sm"
        className="absolute top-1.5 right-1.5 bg-black/45 text-white opacity-0 backdrop-blur-md group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-black/60 aria-pressed:opacity-100"
      />
      <Link
        to="/station/$id"
        params={{ id: station.id }}
        title={station.name}
        className={clsx(
          'mt-3 block truncate text-[15px] font-semibold hover:underline',
          active && 'text-glow',
        )}
      >
        {station.name}
      </Link>
      <StationOrigin station={station} className="mt-0.5 text-[13px] text-muted" />
    </article>
  );
}

export function StationCardSkeleton() {
  return (
    <div className="w-40 shrink-0 sm:w-46" aria-hidden="true">
      <div className="relative aspect-square overflow-hidden rounded-[22px] bg-raised">
        <div className="absolute inset-0 animate-[sweep_1.6s_infinite] bg-linear-to-r from-transparent via-line to-transparent" />
      </div>
      <div className="mt-3 h-4 w-3/4 rounded-full bg-raised" />
      <div className="mt-2 h-3 w-1/2 rounded-full bg-raised" />
    </div>
  );
}
