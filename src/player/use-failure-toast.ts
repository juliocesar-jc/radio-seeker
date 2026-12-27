import { ArrowClockwise, Prohibit, SkipForward } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { flyTo } from '@/globe/focus';
import { useI18n } from '@/i18n';
import { pageUnder } from '@/lib/use-back-to-close';
import { markBroken } from '@/library/broken';
import { hideToast, showToast, type ToastAction } from '@/ui/toast';
import { openOutside } from './open-outside';
import { usePlayer } from './store';

/** Says what went wrong with a station and offers the way out. */
export function useFailureToast() {
  const { t } = useI18n();
  const status = usePlayer((s) => s.status);
  const failure = usePlayer((s) => s.failure);
  const station = usePlayer((s) => s.station);

  useEffect(() => {
    if (status !== 'failed' || !failure || !station) return;
    const { queue, skip, play, detours } = usePlayer.getState();
    if (detours > 0 && navigator.onLine && queue.length > 1) {
      skip(1);
      usePlayer.setState({ detours: detours - 1 });
      const next = usePlayer.getState().station;
      if (next && /^\/(\?|#|$)/.test(pageUnder())) flyTo(next);
      showToast(t('error.detour'), [], { kind: 'error', about: 'station' });
      return;
    }
    const actions: ToastAction[] = [];
    const many = queue.length > 1;
    // One way out in words, the one most likely wanted. The others are drawings beside it.
    if (failure === 'insecure')
      actions.push({ label: t('error.openStream'), onClick: () => openOutside(station) });
    if (many)
      actions.push({
        label: t('error.next'),
        onClick: () => skip(1),
        icon: failure === 'insecure' ? SkipForward : undefined,
      });
    if (failure !== 'insecure') {
      actions.push({
        label: t('common.retry'),
        onClick: () => play(station),
        icon: many ? ArrowClockwise : undefined,
        // The play button does it too.
        spare: many,
      });
      if (navigator.onLine)
        actions.push({
          label: t('error.hide'),
          onClick: () => markBroken(station, t),
          icon: Prohibit,
          // And this is on the page of the station.
          spare: true,
        });
    }
    const message = navigator.onLine ? t(`error.${failure}`) : t('error.disconnected');
    const toast = showToast(message, actions, { kind: 'error', about: 'station', stays: true });
    // Old news as soon as something else is tuned.
    return () => hideToast(toast);
  }, [status, failure, station, t]);
}
