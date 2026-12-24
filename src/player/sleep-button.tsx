import { Alarm, MoonStars } from '@phosphor-icons/react';
import clsx from 'clsx';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { usePlayer } from '@/player/store';
import { IconButton } from '@/ui/button';
import { menuItem, menuPanel } from '@/ui/menu';
import { tip } from '@/ui/tooltip';
import { AlarmDialog } from './alarm-dialog';
import { Countdown } from './countdown';

const MINUTES = [15, 30, 45, 60, 90];

export function SleepButton() {
  const i18n = useI18n();
  const { t } = i18n;
  const sleepAt = usePlayer((s) => s.sleepAt);
  const sleepIn = usePlayer((s) => s.sleepIn);
  const sleepFor = usePlayer((s) => s.sleepFor);
  const alarm = usePlayer((s) => s.alarm);
  const [setting, setSetting] = useState(false);
  // Draws it again every minute. That clock can be almost a minute late, so it is not the one read.
  useNow();
  const wakes = alarm && i18n.time(new Date(alarm.at));
  const left = sleepAt ? Math.max(1, Math.ceil((sleepAt - Date.now()) / 60_000)) : null;
  const label = [
    left ? t('player.sleepLeft', { n: left }) : t('player.sleep'),
    wakes && t('alarm.on', { time: wakes }),
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          {left || wakes ? (
            <button
              type="button"
              aria-label={label}
              {...tip(label)}
              className="relative inline-flex h-9 shrink-0 items-center gap-1.5 overflow-hidden rounded-full bg-tuned/15 px-3 text-sm font-semibold text-tuned transition-transform active:scale-96 pointer-coarse:h-11"
            >
              {left && sleepAt && (
                <>
                  {/* Empties as the time runs out. */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 origin-left bg-tuned/20 transition-transform duration-1000 ease-linear"
                    style={{ transform: `scaleX(${Math.min(1, left / Math.max(1, sleepFor))})` }}
                  />
                  <MoonStars weight="fill" className="relative text-lg" />
                  <span className="relative">
                    <Countdown until={sleepAt} />
                  </span>
                </>
              )}
              {wakes && <Alarm weight="fill" className="relative text-lg" />}
              {wakes && !left && <span className="tabular-nums">{wakes}</span>}
            </button>
          ) : (
            <IconButton label={label}>
              <MoonStars />
            </IconButton>
          )}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side="top"
            sideOffset={12}
            collisionPadding={12}
            className={menuPanel}
          >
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
