import { X } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { Dialog } from 'radix-ui';
import { useI18n } from '@/i18n';
import { useBackToClose } from '@/lib/use-back-to-close';
import { Button, IconButton } from '@/ui/button';
import { Air } from './reactions';
import { RoomView } from './room-view';
import { openRoom, useTogether } from './store';

export default function TogetherPanel() {
  const { t } = useI18n();
  const { panel, close, room } = useTogether();
  useBackToClose(panel, close);
  return (
    <>
      <Dialog.Root open={panel} onOpenChange={(open) => !open && close()}>
        <Dialog.Portal>
          <Dialog.Overlay className="veil fixed inset-0 z-70" />
          <Dialog.Content
            aria-describedby={undefined}
            className="rise fixed inset-x-3 top-1/2 z-70 mx-auto max-h-[94dvh] max-w-sm -translate-y-1/2 overflow-y-auto rounded-3xl border border-line bg-surface p-6 outline-none"
          >
            <Dialog.Close asChild>
              <IconButton label={t('common.close')} className="absolute top-3 right-3">
                <X weight="bold" />
              </IconButton>
            </Dialog.Close>
            <Dialog.Title className="wide pr-10 text-xl leading-tight">
              {t('together.title')}
            </Dialog.Title>
            {room ? (
              <div className="mt-5">
                <RoomView onLeave={close} />
              </div>
            ) : (
              <>
                <p className="mt-3 text-[15px] text-pretty text-muted">{t('together.hint')}</p>
                <Button kind="solid" className="mt-5 h-13 w-full" onClick={() => void openRoom()}>
                  {t('together.start')}
                </Button>
                <AddressNote onFollow={close} />
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {room && <Air />}
    </>
  );
}

/** Said before anyone is connected to anyone. */
export function AddressNote({ onFollow }: { onFollow?: () => void }) {
  const { t } = useI18n();
  return (
    <p className="mt-4 text-[13px] text-pretty text-faint">
      {t('together.address')}{' '}
      <Link to="/privacy" className="underline" onClick={onFollow}>
        {t('privacy.more')}
      </Link>
    </p>
  );
}
