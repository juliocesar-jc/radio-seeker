import clsx from 'clsx';
import type { KeyboardEvent } from 'react';
import type { Station } from '@/catalog/format';
import { Equalizer } from '@/ui/equalizer';
import { StationArt } from '@/ui/station-art';
import { FavoriteButton, PlayGlyph, StationOrigin, usePlayLabel } from './station-bits';
import { StationLink } from './station-link';

/**
 * One Tab stop per card. Up and down reach its other controls; left and right go to the same control
 * of the next card.
 */
function moveBetweenCards(event: KeyboardEvent<HTMLElement>) {
  const card = event.currentTarget;
  const controls = [...card.querySelectorAll<HTMLElement>('button, a')];
  const at = controls.indexOf(event.target as HTMLElement);
  if (at < 0) return;
  let next: HTMLElement | undefined;
  if (event.key === 'ArrowDown') next = controls[at + 1];
  else if (event.key === 'ArrowUp') next = controls[at - 1];
  else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const sibling =
      event.key === 'ArrowRight' ? card.nextElementSibling : card.previousElementSibling;
    next = sibling?.querySelectorAll<HTMLElement>('button, a')[at];
  } else return;
  event.preventDefault();
  next?.focus();
}

export function StationCard({
  station,
  onPlay,
  badge,
  className,
  enterDelay,
}: {
  station: Station;
  onPlay: () => void;
  badge?: string;
  className?: string;
  /** Milliseconds before sliding in. Without it the card is simply there. */
  enterDelay?: number;
}) {
  const { active, status, label } = usePlayLabel(station);
  return (
    <article
      onKeyDown={moveBetweenCards}
      className={clsx(
        'group relative w-40 shrink-0 snap-start sm:w-46',
        enterDelay !== undefined && 'animate-[arrive_.45s_var(--ease-out-soft)_backwards]',
        className,
      )}
      style={enterDelay === undefined ? undefined : { animationDelay: `${enterDelay}ms` }}
    >
      <button
        type="button"
        onClick={onPlay}
        aria-label={label}
        className="relative block aspect-square w-full overflow-hidden rounded-[22px] transition-transform duration-300 ease-out-soft active:scale-[0.97]"
      >
        <StationArt
          station={station}
          className="size-full transition-transform duration-700 ease-out-soft group-hover:scale-105"
        />
        <span className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-black/10 ring-inset dark:ring-white/10" />
        <span
          className={clsx(
            'absolute right-2.5 bottom-2.5 grid size-12 place-items-center rounded-full bg-glow text-on-glow transition-[opacity,transform] duration-300 ease-out-soft',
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
          <span className="narrow absolute top-2.5 left-2.5 rounded-full bg-black/60 px-2.5 py-1 text-sm leading-none text-white">
            {badge}
          </span>
        )}
      </button>
      <FavoriteButton
        tabIndex={-1}
        station={station}
        size="sm"
        className="absolute top-1.5 right-1.5 bg-black/45 text-white opacity-0 pointer-coarse:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-black/60 aria-pressed:opacity-100"
      />
      <StationLink
        tabIndex={-1}
        station={station}
        className={clsx(
          'mt-2 block truncate py-1 text-[15px] font-semibold hover:underline',
          active && 'text-tuned',
        )}
      >
        {station.name}
      </StationLink>
      <StationOrigin station={station} className="text-[13px] text-muted" />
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
