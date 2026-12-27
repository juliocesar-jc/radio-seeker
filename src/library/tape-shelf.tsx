import { PencilSimple, Plus, ShareNetwork, Trash } from '@phosphor-icons/react';
import clsx from 'clsx';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { shareLink } from '@/lib/share-link';
import { isActive, usePlayer } from '@/player/store';
import { IconButton } from '@/ui/button';
import { showToast } from '@/ui/toast';
import { Cassette } from './cassette';
import { useLibrary } from './store';
import { TapeDialog } from './tape-dialog';
import { stationsOf, type Tape, tapeLink, useTapes } from './tapes';

/** The folders of the library, standing on a shelf. Picking one leaves only its stations below. */
export function TapeShelf({
  chosen,
  onChoose,
}: {
  chosen: Tape | null;
  onChoose: (id: string | null) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const { tapes, remove } = useTapes();
  const favorites = useLibrary((s) => s.favorites);
  const playing = usePlayer((s) => (isActive(s.status) ? s.station?.id : undefined));
  const [editing, setEditing] = useState<{ tape: Tape | null } | null>(null);

  return (
    <section aria-label={t('tape.title')} className="mt-12">
      <div className="mb-3 flex min-h-11 items-center gap-1">
        <h2 className="wide flex-1 text-lg">{t('tape.title')}</h2>
        {chosen && (
          <>
            <IconButton label={t('tape.edit')} onClick={() => setEditing({ tape: chosen })}>
              <PencilSimple />
            </IconButton>
            <IconButton
              label={t('tape.share')}
              disabled={stationsOf(chosen, favorites).length === 0}
              onClick={() => {
                const stations = stationsOf(chosen, favorites).map((s) => s.id);
                void shareLink(tapeLink({ name: chosen.name, stations }), chosen.name, t);
              }}
            >
              <ShareNetwork />
            </IconButton>
            <IconButton
              label={t('tape.remove')}
              onClick={() => {
                remove(chosen.id);
                onChoose(null);
                showToast(
                  t('tape.removed'),
                  [{ label: t('common.undo'), onClick: () => useTapes.setState({ tapes }) }],
                  { kind: 'gone' },
                );
              }}
            >
              <Trash />
            </IconButton>
          </>
        )}
      </div>
      <ul className="tape-shelf no-scrollbar -mx-5 flex gap-4 overflow-x-auto px-5 sm:-mx-8 sm:gap-5 sm:px-8">
        {tapes.map((tape) => {
          const stations = stationsOf(tape, favorites);
          const on = chosen?.id === tape.id;
          return (
            <li key={tape.id} className="w-44 shrink-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onChoose(on ? null : tape.id)}
                className={clsx('tape relative block w-full rounded-xl text-left', on && 'is-out')}
              >
                <Cassette
                  name={tape.name}
                  count={stations.length}
                  playing={stations.some((s) => s.id === playing)}
                />
                <span className="sr-only">{tape.name}</span>
                <span className="mt-2 block text-[13px] text-muted">
                  {i18n.count('stations', stations.length)}
                </span>
              </button>
            </li>
          );
        })}
        <li className="w-44 shrink-0">
          <button
            type="button"
            onClick={() => setEditing({ tape: null })}
            className="flex aspect-[8/5] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line-strong text-[15px] font-semibold text-muted transition-colors hover:border-text hover:text-text"
          >
            <Plus weight="bold" className="text-xl" />
            {t('tape.new')}
          </button>
        </li>
      </ul>
      {editing && (
        <TapeDialog
          tape={editing.tape}
          onClose={(saved) => {
            setEditing(null);
            if (saved) onChoose(saved);
          }}
        />
      )}
    </section>
  );
}
