import { SkipForward, SunHorizon, X } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { IconButton } from '@/ui/button';
import { nextStop, STOP_MINUTES, stopTour, type useTour } from './tour';

/** Where the journey is, and how to move on or leave it. */
export function TourBar({
  tour,
}: {
  tour: NonNullable<ReturnType<typeof useTour.getState>['tour']>;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const now = useNow();
  // The clock of the page ticks by the minute, so it can be behind.
  const minutes = Math.ceil((tour.nextAt - now.getTime()) / 60_000);
  const left = Math.min(STOP_MINUTES, Math.max(1, minutes));
  return (
    <div className="rise glass mx-auto mb-2 flex w-fit max-w-[calc(100vw-1.25rem)] items-center gap-2.5 rounded-full py-0.5 pr-1 pl-4">
      <SunHorizon weight="fill" className="shrink-0 text-xl text-tuned" />
      <p className="min-w-0 truncate text-sm font-medium" aria-live="polite">
        {tour.place ? t('tour.at', { place: i18n.place(tour.place) }) : t('tour.looking')}
        {tour.place && (
          <span className="text-muted max-sm:hidden"> · {t('tour.left', { n: left })}</span>
        )}
      </p>
      <span className="flex shrink-0">
        <IconButton size="sm" label={t('tour.next')} onClick={() => void nextStop()}>
          <SkipForward weight="fill" />
        </IconButton>
        <IconButton size="sm" label={t('tour.stop')} onClick={stopTour}>
          <X weight="bold" />
        </IconButton>
      </span>
    </div>
  );
}
