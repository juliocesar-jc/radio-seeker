import { CassetteTape, Check, Plus } from '@phosphor-icons/react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { IconButton } from '@/ui/button';
import { menuItem, menuPanel } from '@/ui/menu';
import { useLibrary } from './store';
import { TapeDialog } from './tape-dialog';
import { useTapes } from './tapes';

/** Puts a station on a tape from wherever it is. Being on one makes it a favourite too. */
export function TapeButton({
  station,
  ...button
}: {
  station: Station;
  size?: 'md' | 'lg';
  className?: string;
}) {
  const { t } = useI18n();
  const { tapes, save } = useTapes();
  const favorite = useLibrary((s) => s.favorites.some((f) => f.id === station.id));
  const [naming, setNaming] = useState(false);
  const keep = () => {
    if (!favorite) useLibrary.getState().toggleFavorite(station);
  };
  const on = favorite && tapes.some((tape) => tape.stations.includes(station.id));
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <IconButton label={t('tape.keep')} {...button}>
            <CassetteTape weight={on ? 'fill' : 'regular'} />
          </IconButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            sideOffset={10}
            collisionPadding={12}
            className={`${menuPanel} max-h-(--radix-dropdown-menu-content-available-height) max-w-72 overflow-y-auto`}
          >
            {tapes.map((tape) => {
              const here = favorite && tape.stations.includes(station.id);
              return (
                <DropdownMenu.CheckboxItem
                  key={tape.id}
                  checked={here}
                  className={`${menuItem} justify-between gap-4`}
                  // Stays open: it may go on more than one.
                  onSelect={(event) => event.preventDefault()}
                  onCheckedChange={() => {
                    keep();
                    const others = tape.stations.filter((id) => id !== station.id);
                    save({ ...tape, stations: here ? others : [...others, station.id] });
                  }}
                >
                  <span className="truncate">{tape.name}</span>
                  {here && <Check weight="bold" className="shrink-0 text-tuned" />}
                </DropdownMenu.CheckboxItem>
              );
            })}
            <DropdownMenu.Item
              className={`${menuItem} gap-2 font-semibold`}
              onSelect={() => {
                keep();
                setNaming(true);
              }}
            >
              <Plus weight="bold" /> {t('tape.new')}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {naming && <TapeDialog tape={null} first={station} onClose={() => setNaming(false)} />}
    </>
  );
}
