import { Path, X } from '@phosphor-icons/react';
import { DropdownMenu } from 'radix-ui';
import { stopTour, useTour } from '@/globe/tour';
import { useI18n } from '@/i18n';
import { IconButton } from '@/ui/button';
import { menuItem, menuPanel } from '@/ui/menu';
import { RouteArt } from './route-art';
import { ROUTES } from './routes';
import { useStartJourney } from './use-start-journey';

export function JourneysMenu({ onStart }: { onStart: () => void }) {
  const { t } = useI18n();
  const route = useTour((s) => s.tour?.route);
  const start = useStartJourney();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <IconButton
          label={t('tour.title')}
          aria-pressed={route !== undefined}
          className="aria-pressed:text-tuned!"
        >
          <Path weight={route ? 'fill' : 'regular'} />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="left"
          sideOffset={12}
          collisionPadding={12}
          className={`${menuPanel} max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto`}
        >
          {ROUTES.map((id) => (
            <DropdownMenu.Item
              key={id}
              className={`${menuItem} h-13! gap-3 ${id === route ? 'font-bold text-tuned' : ''}`}
              onSelect={() => {
                onStart();
                void start(id);
              }}
            >
              <RouteArt id={id} className="h-10 w-7.5 shrink-0 rounded-md" />
              {t(`tour.${id}`)}
            </DropdownMenu.Item>
          ))}
          {route && (
            <DropdownMenu.Item className={`${menuItem} gap-3 text-needle`} onSelect={stopTour}>
              <X weight="bold" className="w-7.5" /> {t('tour.stop')}
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
