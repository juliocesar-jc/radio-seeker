import { GearSix } from '@phosphor-icons/react';
import { Suspense, useState } from 'react';
import { useI18n } from '@/i18n';
import { lazyPiece } from '@/lib/lazy-piece';
import { IconButton } from '@/ui/button';

const SettingsMenu = lazyPiece(() => import('./settings-menu'));

/** The button is there from the start; its menu comes right after the first paint. */
export function SettingsButton({ className }: { className?: string }) {
  const { t } = useI18n();
  // State, not a ref: a menu that is still loading only hears of it through a new render.
  const [asked, setAsked] = useState(false);
  const waiting = (
    <IconButton label={t('settings.title')} className={className} onClick={() => setAsked(true)}>
      <GearSix />
    </IconButton>
  );
  return (
    <Suspense fallback={waiting}>
      <SettingsMenu className={className} opened={asked} />
    </Suspense>
  );
}
