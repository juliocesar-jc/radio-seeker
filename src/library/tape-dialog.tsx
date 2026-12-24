import { Check, X } from '@phosphor-icons/react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { useBackToClose } from '@/lib/use-back-to-close';
import { StationOrigin } from '@/station/station-bits';
import { Button, IconButton } from '@/ui/button';
import { StationArt } from '@/ui/station-art';
import { Cassette } from './cassette';
import { useLibrary } from './store';
import { MAX_NAME, stationsOf, type Tape, useTapes } from './tapes';

/** Names a tape and chooses what goes on it. The label is written while you type. */
export function TapeDialog({
  tape,
  first,
  onClose,
}: {
  /** null for a new one. */
  tape: Tape | null;
  /** Already on the new tape. */
  first?: Station;
  onClose: (saved?: string) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const favorites = useLibrary((s) => s.favorites);
  const save = useTapes((s) => s.save);
  const [name, setName] = useState(tape?.name ?? '');
  const [chosen, setChosen] = useState<string[]>(
    tape ? stationsOf(tape, favorites).map((s) => s.id) : first ? [first.id] : [],
  );
  useBackToClose(true, onClose);

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil fixed inset-0 z-70" />
        <Dialog.Content
          aria-describedby={undefined}
          className="rise fixed inset-x-3 top-1/2 z-70 mx-auto flex max-h-[min(44rem,92dvh)] max-w-md -translate-y-1/2 flex-col rounded-3xl border border-line bg-surface outline-none"
        >
          <div className="flex items-center justify-between py-3 pr-3 pl-6">
            <Dialog.Title className="wide text-xl">
              {t(tape ? 'tape.edit' : 'tape.new')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <IconButton label={t('common.close')}>
                <X weight="bold" />
              </IconButton>
            </Dialog.Close>
          </div>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim()) return;
              onClose(save({ id: tape?.id, name, stations: chosen }));
            }}
          >
            <div className="px-6">
              <Cassette
                name={name || t('tape.unnamed')}
                count={chosen.length}
                className="mx-auto max-w-56"
              />
              <input
                // biome-ignore lint/a11y/noAutofocus: naming it is what this was opened for.
                autoFocus
                value={name}
                maxLength={MAX_NAME}
                onChange={(event) => setName(event.target.value)}
                aria-label={t('tape.name')}
                placeholder={t('tape.example')}
                className="mt-5 h-13 w-full rounded-2xl border border-line-strong bg-bg px-4 text-lg font-semibold"
              />
            </div>
            {/* A fieldset cannot scroll by itself inside a flexible box. */}
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
              <fieldset>
                <legend className="sr-only">{t('library.favorites')}</legend>
                {favorites.length === 0 && (
                  <p className="px-2 text-[15px] text-pretty text-muted">{t('tape.noFavorites')}</p>
                )}
                {favorites.map((station) => {
                  const on = chosen.includes(station.id);
                  return (
                    <label
                      key={station.id}
                      className="flex min-h-15 cursor-pointer items-center gap-3 rounded-2xl px-2 has-focus-visible:outline-2 hover:bg-line"
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() =>
                          setChosen(
                            on ? chosen.filter((id) => id !== station.id) : [...chosen, station.id],
                          )
                        }
                      />
                      <StationArt station={station} className="size-11 shrink-0 rounded-xl" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{station.name}</span>
                        <StationOrigin station={station} className="text-[13px] text-muted" />
                      </span>
                      <span
                        aria-hidden="true"
                        className={
                          on
                            ? 'grid size-6 place-items-center rounded-full bg-glow text-sm text-on-glow'
                            : 'size-6 rounded-full border border-line-strong'
                        }
                      >
                        {on && <Check weight="bold" />}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            </div>
            <div className="p-4 sm:px-6">
              <Button type="submit" kind="solid" className="h-13 w-full" disabled={!name.trim()}>
                {t('tape.save')} · {i18n.count('stations', chosen.length)}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
