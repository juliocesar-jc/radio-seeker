import { useCallback } from 'react';
import { startTour } from '@/globe/tour';
import { useI18n } from '@/i18n';
import { showToast } from '@/ui/toast';
import type { RouteId } from './routes';

export function useStartJourney() {
  const { t } = useI18n();
  return useCallback(
    async (route: RouteId) => {
      if (await startTour(route)) return;
      if (!navigator.onLine) return showToast(t('error.disconnected'));
      showToast(t(route === 'dawn' ? 'tour.none' : 'tour.nowhere'));
    },
    [t],
  );
}
