import { LinkSimple, SignOut } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { shareLink } from '@/lib/share-link';
import { usePlayer } from '@/player/store';
import { Button } from '@/ui/button';
import { Orbit } from './orbit';
import { roomPath } from './protocol';
import { ReactionBar } from './reactions';
import { useTogether } from './store';

/** The room from inside: who is here, what is on, and how to call more people. */
export function RoomView({ onLeave }: { onLeave?: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { room, reached, others, me, leave } = useTogether();
  const station = usePlayer((s) => s.station);
  if (!room) return null;
  return (
    <div className="flex flex-col items-center text-center">
      <Orbit />
      <p className="mt-5 line-clamp-2 text-lg font-semibold text-balance">
        {station?.name ?? t('together.waiting')}
      </p>
      <p className="mt-1 text-[15px] text-pretty text-muted" aria-live="polite">
        {others.length
          ? i18n.count('together.people', others.length + 1)
          : t(reached ? 'together.alone' : 'together.calling')}
      </p>
      <div className="mt-4">
        <ReactionBar />
      </div>
      <div className="mt-5 flex w-full gap-2.5">
        <Button
          kind="solid"
          className="h-13 flex-1"
          onClick={() => void shareLink(roomPath(room), t('together.title'), t)}
        >
          <LinkSimple weight="bold" /> {t('together.invite')}
        </Button>
        <Button
          className="h-13"
          onClick={() => {
            leave();
            onLeave?.();
          }}
        >
          <SignOut weight="bold" /> {t('together.leave')}
        </Button>
      </div>
      <p className="mt-4 text-[13px] text-pretty text-faint">{t('together.you', { name: me })}</p>
    </div>
  );
}
