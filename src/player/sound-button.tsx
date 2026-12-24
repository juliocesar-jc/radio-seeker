import { SlidersHorizontal } from '@phosphor-icons/react';
import { Suspense, useState } from 'react';
import { useI18n } from '@/i18n';
import { lazyPiece } from '@/lib/lazy-piece';
import { IconButton } from '@/ui/button';

const SoundPanel = lazyPiece(() => import('./sound-panel'));

export function SoundButton() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label={t('sound.title')} onClick={() => setOpen(true)}>
        <SlidersHorizontal />
      </IconButton>
      <Suspense>{open && <SoundPanel onClose={() => setOpen(false)} />}</Suspense>
    </>
  );
}
