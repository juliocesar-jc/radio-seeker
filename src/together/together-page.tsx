import { UsersThree } from '@phosphor-icons/react';
import { Link, useLocation } from '@tanstack/react-router';
import { usePage } from '@/app/use-page';
import { useI18n } from '@/i18n';
import { prepareAudio } from '@/player/store';
import { Button, buttonStyles } from '@/ui/button';
import { Empty } from '@/ui/empty';
import { readRoom } from './protocol';
import { RoomView } from './room-view';
import { useTogether } from './store';
import { AddressNote } from './together-panel';

/** Where an invitation leads. Nothing connects before the guest says yes. */
export function TogetherPage() {
  const { t } = useI18n();
  const invited = readRoom(useLocation({ select: (l) => l.hash }));
  const { room, enter } = useTogether();
  usePage({ title: t('together.title'), path: '/together', hidden: true });

  if (!invited) {
    return (
      <Empty icon={<UsersThree />} title={t('together.badLink')} hint={t('together.badLinkHint')}>
        <Link to="/discover" className={buttonStyles('solid')}>
          {t('library.explore')}
        </Link>
      </Empty>
    );
  }
  return (
    <div className="mx-auto max-w-sm px-5 pt-8 pb-dock">
      {room === invited ? (
        <>
          <h1 className="sr-only">{t('together.title')}</h1>
          <RoomView />
        </>
      ) : (
        <div className="pt-[8dvh] text-center">
          <UsersThree className="mx-auto text-6xl text-tuned" />
          <h1 className="wide mt-5 text-4xl leading-tight text-balance">{t('together.invited')}</h1>
          <p className="mt-4 text-pretty text-muted">{t('together.invitedHint')}</p>
          <Button
            kind="solid"
            className="mt-8 h-14 w-full text-base"
            onClick={() => {
              // Inside the gesture: the station only comes later, from the others.
              prepareAudio();
              void enter(invited);
            }}
          >
            {t('together.enter')}
          </Button>
          <AddressNote />
        </div>
      )}
    </div>
  );
}
