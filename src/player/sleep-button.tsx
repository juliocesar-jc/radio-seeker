import { MoonStars } from '@phosphor-icons/react';
import clsx from 'clsx';
import { DropdownMenu } from 'radix-ui';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { usePlayer } from '@/player/store';
import { IconButton } from '@/ui/button';

const MINUTES = [15, 30, 45, 60, 90];

const itemStyles =
  'flex h-10 cursor-pointer items-center rounded-xl px-3 text-[15px] outline-none data-[highlighted]:bg-line';

export function SleepButton() {
  const { t } = useI18n();
  const sleepAt = usePlayer((s) => s.sleepAt);
  const sleepIn = usePlayer((s) => s.sleepIn);
  const sleepFor = usePlayer((s) => s.sleepFor);
  const now = useNow();
  const left = sleepAt ? Math.max(1, Math.ceil((sleepAt - now.getTime()) / 60_000)) : null;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <IconButton
          label={left ? t('player.sleepLeft', { n: left }) : t('player.sleep')}
          className={clsx('relative', left && 'text-tuned')}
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
          <MoonStars weight={left ? 'fill' : 'regular'} />
          {left && (
            <span className="narrow absolute right-0 bottom-0.5 text-[11px] leading-none">
              {left}
            </span>
          )}
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="top"
          sideOffset={12}
          className="z-70 min-w-48 rounded-2xl border border-line bg-surface p-1.5"
        >
          <DropdownMenu.Label className="px-3 pt-2 pb-1 text-[13px] font-semibold text-muted">
            {left ? t('player.sleepLeft', { n: left }) : t('player.sleep')}
          </DropdownMenu.Label>
          {MINUTES.map((minutes) => (
            <DropdownMenu.Item
              key={minutes}
              className={itemStyles}
              onSelect={() => sleepIn(minutes)}
            >
              {t('player.sleepMinutes', { n: minutes })}
            </DropdownMenu.Item>
          ))}
          {left && (
            <DropdownMenu.Item
              className={clsx(itemStyles, 'text-needle')}
              onSelect={() => sleepIn(null)}
            >
              {t('player.sleepOff')}
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
