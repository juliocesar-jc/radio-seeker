import { CornersOut, Lamp } from '@phosphor-icons/react';
import clsx from 'clsx';
import { DropdownMenu } from 'radix-ui';
import type { ReactNode } from 'react';
import { enterRoom } from '@/focus/store';
import { useI18n } from '@/i18n';
import { useSettings } from '@/settings/store';
import { useCalm } from '@/settings/theme';
import { enterStandby } from '@/standby/store';
import { IconButton } from '@/ui/button';
import { menuItem, menuPanel } from '@/ui/menu';

/** Other ways to look at what is playing, and how much of it moves. */
export function ScreenMenu() {
  const { t } = useI18n();
  const update = useSettings((s) => s.update);
  const standby = useSettings((s) => s.standby);
  const calm = useCalm();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <IconButton label={t('player.screens')}>
          <CornersOut />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className={clsx(menuPanel, 'w-72')}
          // The focus goes to the screen that opened, not back to this button.
          onCloseAutoFocus={(event) => {
            if (document.querySelectorAll('[role=dialog]').length > 1) event.preventDefault();
          }}
        >
          <Screen icon={<CornersOut />} hint="Z" onSelect={enterRoom}>
            {t('room.title')}
          </Screen>
          <Screen icon={<Lamp />} hint="B" onSelect={enterStandby}>
            {t('standby.title')}
          </Screen>
          <DropdownMenu.Separator className="mx-3 my-1.5 h-px bg-line" />
          <Choice checked={standby} onChange={(value) => update({ standby: value })}>
            {t('standby.auto')}
          </Choice>
          <Choice checked={calm} onChange={(value) => update({ calm: value })}>
            {t('settings.calm')}
          </Choice>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function Screen({
  icon,
  hint,
  onSelect,
  children,
}: {
  icon: ReactNode;
  hint: string;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <DropdownMenu.Item className={clsx(menuItem, 'gap-3')} onSelect={onSelect}>
      <span className="text-xl text-muted">{icon}</span>
      <span className="flex-1">{children}</span>
      <kbd className="font-sans text-xs text-faint pointer-coarse:hidden">{hint}</kbd>
    </DropdownMenu.Item>
  );
}

function Choice({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
}) {
  return (
    <DropdownMenu.CheckboxItem
      checked={checked}
      onCheckedChange={onChange}
      // Stays open: the change is seen right behind it.
      onSelect={(event) => event.preventDefault()}
      className={clsx(menuItem, 'group justify-between gap-4')}
    >
      {children}
      <span className="h-6 w-10 shrink-0 rounded-full bg-line-strong transition-colors group-data-[state=checked]:bg-glow">
        <span className="mt-1 block size-4 translate-x-1 rounded-full bg-white transition-transform duration-200 ease-out-soft group-data-[state=checked]:translate-x-5" />
      </span>
    </DropdownMenu.CheckboxItem>
  );
}
