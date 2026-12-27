import { useEffect } from 'react';
import { flyTo } from '@/globe/focus';
import { useI18n } from '@/i18n';
import { pageUnder } from '@/lib/use-back-to-close';
import { markBroken } from '@/library/broken';
import { hideToast, showToast } from '@/ui/toast';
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
      showToast(t('error.detour'));
      return;
    }
    const actions = [];
    if (failure === 'insecure') {
      actions.push({
        label: t('error.openStream'),
        onClick: () => openOutside(station),
      });
    } else actions.push({ label: t('common.retry'), onClick: () => play(station) });
    if (queue.length > 1) actions.push({ label: t('error.next'), onClick: () => skip(1) });
    if (failure !== 'insecure' && navigator.onLine)
      actions.push({ label: t('error.hide'), onClick: () => markBroken(station, t) });
    const name =
      station.name.length > 42 ? `${station.name.slice(0, 40).trimEnd()}…` : station.name;
    const message = navigator.onLine ? t(`error.${failure}`, { name }) : t('error.disconnected');
    const toast = showToast(message, actions);
    // Old news as soon as something else is tuned.
    return () => hideToast(toast);
  }, [status, failure, station, t]);
}
