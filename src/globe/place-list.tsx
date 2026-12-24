import { MagnifyingGlass, X } from '@phosphor-icons/react';
import { Dialog } from 'radix-ui';
import { useDeferredValue, useMemo, useState } from 'react';
import type { Place } from '@/catalog/format';
import { fold } from '@/catalog/text';
import { useI18n } from '@/i18n';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useNow } from '@/lib/use-now';
import { IconButton } from '@/ui/button';
import { Flag } from '@/ui/flag';

const SHOWN = 60;

/** The planet as a list: for a keyboard, for a screen reader, or for someone who knows the name. */
export default function PlaceList({
  places,
  counts,
  onPick,
  onClose,
}: {
  places: Place[];
  counts: Int32Array;
  onPick: (place: Place) => void;
  onClose: () => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const now = useNow();
  const [text, setText] = useState('');
  const wanted = useDeferredValue(fold(text));
  useBackToClose(true, onClose);
  const lit = useMemo(
    () =>
      places
        .filter((p) => counts[p.index])
        .sort((a, b) => (counts[b.index] ?? 0) - (counts[a.index] ?? 0))
        .map((place) => ({
          place,
          words: fold(
            [place.name, i18n.place(place), place.region, i18n.country(place.country)].join(' '),
          ),
        })),
    [places, counts, i18n],
  );
  const found = wanted ? lit.filter(({ words }) => words.includes(wanted)) : lit;

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil fixed inset-0 z-50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="rise fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[82dvh] max-w-xl flex-col rounded-t-4xl border border-line bg-surface outline-none sm:inset-y-[9dvh] sm:rounded-4xl"
        >
          <header className="flex items-center justify-between pt-4 pr-3 pl-6">
            <Dialog.Title className="wide text-xl">{t('globe.list')}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton label={t('common.close')}>
                <X weight="bold" />
              </IconButton>
            </Dialog.Close>
          </header>
          <label className="mx-5 mt-3 flex h-12 shrink-0 cursor-text items-center gap-3 rounded-full border border-line-strong px-4 focus-within:border-glow">
            <MagnifyingGlass weight="bold" className="shrink-0 text-muted" />
            <input
              type="text"
              value={text}
              autoComplete="off"
              spellCheck={false}
              aria-label={t('globe.listSearch')}
              placeholder={t('globe.listSearch')}
              onChange={(event) => setText(event.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint"
            />
          </label>
          <p className="px-6 pt-3 text-sm text-muted" aria-live="polite">
            {i18n.count('places', found.length)}
          </p>
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            {found.slice(0, SHOWN).map(({ place }) => (
              <li key={place.index}>
                <button
                  type="button"
                  onClick={() => onPick(place)}
                  className="flex min-h-14 w-full items-center gap-3.5 rounded-2xl px-3 text-left hover:bg-line"
                >
                  <Flag code={place.country} className="size-7" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{i18n.place(place)}</span>
                    <span className="block truncate text-[13px] text-muted">
                      {place.name && `${i18n.country(place.country)} · `}
                      {i18n.count('stations', counts[place.index] ?? 0)}
                    </span>
                  </span>
                  <span className="narrow shrink-0 text-lg text-tuned">
                    {i18n.time(now, place.tz)}
                  </span>
                </button>
              </li>
            ))}
            {found.length > SHOWN && (
              <li className="px-3 py-3 text-sm text-faint">{t('globe.listMore')}</li>
            )}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
