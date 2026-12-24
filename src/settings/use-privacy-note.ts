import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useI18n } from '@/i18n';
import { showToast } from '@/ui/toast';
import { useSettings } from './store';

/** After the page has settled, and before anyone had the time to pick a station. */
const AFTER = 1800;

/** Said once, in one line, over nothing: there are no cookies to agree to. */
export function usePrivacyNote() {
  const { t } = useI18n();
  const navigate = useNavigate();
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per visit.
  useEffect(() => {
    if (useSettings.getState().informed) return;
    const timer = setTimeout(() => {
      if (location.pathname === '/privacy') return;
      showToast(t('privacy.note'), [
        { label: t('privacy.ok'), onClick: () => {} },
        { label: t('privacy.more'), onClick: () => void navigate({ to: '/privacy' }) },
      ]);
      useSettings.getState().update({ informed: true });
    }, AFTER);
    return () => clearTimeout(timer);
  }, []);
}
