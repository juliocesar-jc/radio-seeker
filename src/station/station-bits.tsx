import { Heart } from '@phosphor-icons/react';
import clsx from 'clsx';
import { type CSSProperties, useState } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { useIsFavorite, useLibrary } from '@/library/store';
import { isActive, usePlayer } from '@/player/store';
import { IconButton } from '@/ui/button';
import { Flag } from '@/ui/flag';
import { showToast } from '@/ui/toast';

export const useStationStatus = (id: string) =>
  usePlayer((s) => (s.station?.id === id ? s.status : null));

export function StationOrigin({ station, className }: { station: Station; className?: string }) {
  const { country, place } = useI18n();
  const parts = [station.place?.name && place(station.place), country(station.country)].filter(
    Boolean,
  );
  if (!parts.length) return null;
  return (
    <span className={clsx('flex min-w-0 items-center gap-1.5', className)}>
      {station.country && <Flag code={station.country} className="size-3.5" />}
      <span className="truncate">{parts.join(', ')}</span>
    </span>
  );
}

export function FavoriteButton({
  station,
  size,
  className,
  tabIndex,
}: {
  station: Station;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  tabIndex?: number;
}) {
  const { t } = useI18n();
  const favorite = useIsFavorite(station.id);
  const toggle = useLibrary((s) => s.toggleFavorite);
  // Only when pressed: a page full of favorites must not go off at once.
  const [beat, setBeat] = useState(false);
  return (
    <IconButton
      label={t(favorite ? 'player.unfavorite' : 'player.favorite')}
      aria-pressed={favorite}
      size={size}
      tabIndex={tabIndex}
      className={clsx('aria-pressed:text-needle!', className)}
      onClick={() => {
        setBeat(!favorite);
        const { favorites, presets, bringBack } = useLibrary.getState();
        toggle(station);
        if (!favorite) return;
        const at = favorites.findIndex((s) => s.id === station.id);
        const slot = presets.indexOf(station.id);
        showToast(
          t('library.removed'),
          [{ label: t('common.undo'), onClick: () => bringBack(station, at, slot) }],
          { kind: 'gone' },
        );
      }}
    >
      {/* The ring hangs from this span, so whoever uses the button may place it anywhere. */}
      <span className="relative grid place-items-center">
        {beat && favorite && <span aria-hidden="true" className="heart-ring" />}
        <Heart
          weight={favorite ? 'fill' : 'regular'}
          className={clsx(beat && favorite && 'heart-beat')}
        />
      </span>
    </IconButton>
  );
}

/** Same points in the same order, so the triangle opens into the two bars. */
const PLAY = ['M7 4.5L13.2 8.3L13.2 15.7L7 19.5Z', 'M13.2 8.3L19.2 12L19.2 12L13.2 15.7Z'] as const;
const PAUSE = ['M6.5 5L9.5 5L9.5 19L6.5 19Z', 'M14.5 5L17.5 5L17.5 19L14.5 19Z'] as const;

export function PlayGlyph({ playing, className }: { playing: boolean; className?: string }) {
  const [left, right] = playing ? PAUSE : PLAY;
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      aria-hidden="true"
      className={clsx('play-glyph', className)}
    >
      {/* `d` in the style is what animates; browsers without it draw the attribute at once. */}
      <path d={left} style={{ d: `path("${left}")` } as CSSProperties} />
      <path d={right} style={{ d: `path("${right}")` } as CSSProperties} />
    </svg>
  );
}

export function usePlayLabel(station: Station) {
  const { t } = useI18n();
  const status = useStationStatus(station.id);
  const active = status !== null && isActive(status);
  return {
    active,
    status,
    label: t(active ? 'player.pauseStation' : 'player.playStation', { name: station.name }),
  };
}
