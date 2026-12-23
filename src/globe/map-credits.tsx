import { Info } from '@phosphor-icons/react';
import { Popover } from 'radix-ui';
import { useI18n } from '@/i18n';
import { IconButton } from '@/ui/button';

const CREDITS = [
  ['OpenFreeMap', 'https://openfreemap.org'],
  ['© OpenMapTiles', 'https://openmaptiles.org'],
  ['© OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
] as const;

function Links() {
  return CREDITS.map(([name, url]) => (
    <a key={url} href={url} target="_blank" rel="noreferrer" className="block hover:underline">
      {name}
    </a>
  ));
}

/** Always on screen where there is room beside the dock; one tap away where there is not. */
export function MapCredits({ inline = false }: { inline?: boolean }) {
  const { t } = useI18n();
  if (inline) {
    return (
      <div
        data-console
        className="glass fixed right-6 bottom-4 z-20 rounded-xl px-2.5 py-1.5 text-right text-[11px] leading-snug"
      >
        <Links />
      </div>
    );
  }
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <IconButton label={t('globe.credits')}>
          <Info />
        </IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="left"
          sideOffset={10}
          collisionPadding={12}
          className="z-70 space-y-1.5 rounded-2xl border border-line bg-surface px-4 py-3 text-sm"
        >
          <p className="font-semibold">{t('globe.credits')}</p>
          <Links />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
