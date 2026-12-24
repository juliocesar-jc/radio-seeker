import { GearSix } from '@phosphor-icons/react';
import { Suspense, useRef } from 'react';
import { useI18n } from '@/i18n';
import { lazyPiece } from '@/lib/lazy-piece';
import { IconButton } from '@/ui/button';

const SettingsMenu = lazyPiece(() => import('./settings-menu'));

/** The button is there from the start; its menu comes right after the first paint. */
export function SettingsButton({ className }: { className?: string }) {
  const { t } = useI18n();
  const asked = useRef(false);
  const waiting = (
    <IconButton
      label={t('settings.title')}
      className={className}
      onClick={() => {
        asked.current = true;
      }}
    >
      <GearSix />
    </IconButton>
  );
  return (
    <Suspense fallback={waiting}>
      <SettingsMenu className={className} opened={asked.current} />
    </Suspense>
  );
}
