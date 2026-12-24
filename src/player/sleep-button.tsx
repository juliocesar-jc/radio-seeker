import { MoonStars } from '@phosphor-icons/react';
import clsx from 'clsx';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { usePlayer } from '@/player/store';
import { IconButton } from '@/ui/button';
import { menuItem, menuPanel } from '@/ui/menu';
import { AlarmDialog } from './alarm-dialog';

const MINUTES = [15, 30, 45, 60, 90];

export function SleepButton() {
  const i18n = useI18n();
  const { t } = i18n;
  const sleepAt = usePlayer((s) => s.sleepAt);
  const sleepIn = usePlayer((s) => s.sleepIn);
  const sleepFor = usePlayer((s) => s.sleepFor);
  const alarm = usePlayer((s) => s.alarm);
  const [setting, setSetting] = useState(false);
  const now = useNow();
  const wakes = alarm && i18n.time(new Date(alarm.at));
  const left = sleepAt ? Math.max(1, Math.ceil((sleepAt - now.getTime()) / 60_000)) : null;
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <IconButton
            label={[
              left ? t('player.sleepLeft', { n: left }) : t('player.sleep'),
              wakes && t('alarm.on', { time: wakes }),
            ]
              .filter(Boolean)
              .join('. ')}
            className={clsx('relative', (left || wakes) && 'text-tuned!')}
          >
            {left && (
              // Empties as the time runs out.
              <svg viewBox="0 0 44 44" aria-hidden="true" className="absolute inset-0 -rotate-90">
                <circle
                  cx="22"
                  cy="22"
                  r="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  pathLength="1"
                  strokeDasharray={`${Math.min(1, left / Math.max(1, sleepFor))} 1`}
                  className="transition-[stroke-dasharray] duration-1000"
                />
              </svg>
            )}
            <MoonStars
              weight={left ? 'fill' : 'regular'}
              className={clsx(wakes && !left && '-translate-y-1.5')}
            />
            {wakes && !left && (
              <span className="narrow absolute inset-x-0 bottom-1.5 text-center text-xs leading-none whitespace-nowrap">
                {wakes}
              </span>
            )}
            {left && (
              <span className="narrow absolute right-0 bottom-0.5 text-xs leading-none">
                {left}
              </span>
            )}
          </IconButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content side="top" sideOffset={12} className={menuPanel}>
            <DropdownMenu.Label className="px-3 pt-2 pb-1 text-[13px] font-semibold text-muted">
              {left ? t('player.sleepLeft', { n: left }) : t('player.sleep')}
            </DropdownMenu.Label>
            {MINUTES.map((minutes) => (
              <DropdownMenu.Item
                key={minutes}
                className={menuItem}
                onSelect={() => sleepIn(minutes)}
              >
                {t('player.sleepMinutes', { n: minutes })}
              </DropdownMenu.Item>
            ))}
            {left && (
              <DropdownMenu.Item
                className={clsx(menuItem, 'text-needle')}
                onSelect={() => sleepIn(null)}
              >
                {t('player.sleepOff')}
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Separator className="mx-3 my-1.5 h-px bg-line" />
            <DropdownMenu.Item className={menuItem} onSelect={() => setSetting(true)}>
              {wakes ? t('alarm.on', { time: wakes }) : t('alarm.open')}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <AlarmDialog open={setting} onClose={() => setSetting(false)} />
    </>
  );
}
