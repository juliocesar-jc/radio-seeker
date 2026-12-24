import { useEffect } from 'react';
import { useI18n } from '@/i18n';
import { showToast } from '@/ui/toast';
import { useUpdate } from './update';

/** Says it once. After that, the settings menu keeps the offer. */
export function useUpdateNote() {
  const { t } = useI18n();
  const apply = useUpdate((s) => s.apply);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each version.
  useEffect(() => {
    if (!apply) return;
    showToast(t('update.ready'), [
      { label: t('update.apply'), onClick: apply },
      { label: t('update.later'), onClick: () => {} },
    ]);
  }, [apply]);
}
