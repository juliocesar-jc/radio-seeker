import { Heart, Pause, Play } from '@phosphor-icons/react';
import clsx from 'clsx';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { useIsFavorite, useLibrary } from '@/library/store';
import { isActive, usePlayer } from '@/player/store';
import { IconButton } from '@/ui/button';
import { Flag } from '@/ui/flag';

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
  return (
    <IconButton
      label={t(favorite ? 'player.unfavorite' : 'player.favorite')}
      aria-pressed={favorite}
      size={size}
      tabIndex={tabIndex}
      className={clsx(favorite && 'text-needle hover:text-needle', className)}
      onClick={() => toggle(station)}
    >
      <Heart weight={favorite ? 'fill' : 'regular'} />
    </IconButton>
  );
}

export function PlayGlyph({ playing, className }: { playing: boolean; className?: string }) {
  const Icon = playing ? Pause : Play;
  return <Icon weight="fill" className={className} />;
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
