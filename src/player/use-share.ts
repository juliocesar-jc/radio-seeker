import { useCallback } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { showToast } from '@/ui/toast';

export function useShare() {
  const { t } = useI18n();
  return useCallback(
    async (station: Station) => {
      const url = new URL(`/station/${station.id}`, location.origin).href;
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) {
          await navigator.share({ title: station.name, url });
          return;
        }
        await navigator.clipboard.writeText(url);
        showToast(t('player.linkCopied'));
      } catch {
        // Dismissing the share sheet is not an error.
      }
    },
    [t],
  );
}
