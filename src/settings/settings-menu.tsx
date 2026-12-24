import {
  ArrowRight,
  ArrowsClockwise,
  GearSix,
  GlobeHemisphereWest,
  Monitor,
  Moon,
  SquaresFour,
  Sun,
} from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { Popover, Switch } from 'radix-ui';
import type { ReactNode } from 'react';
import { useUpdate } from '@/app/update';
import { useCatalogInfo } from '@/catalog/use-catalog';
import { changeLocale, LOCALES, useI18n } from '@/i18n';
import { canVibrate, feel } from '@/lib/haptics';
import { useMedia } from '@/lib/use-media';
import { Button, IconButton } from '@/ui/button';
import { Segmented } from '@/ui/segmented';
import { useSettings } from './store';
import { changeTheme } from './theme';

const SHORTCUTS = [
  ['play', ['Space']],
  ['tune', ['←', '→']],
  ['search', ['/']],
  ['favorite', ['F']],
  ['preset', ['1–9']],
  ['mute', ['M']],
  ['room', ['Z']],
  ['surprise', ['S']],
] as const;

const SOURCES = [
  ['Radio Browser', 'https://www.radio-browser.info'],
  ['laut.fm', 'https://laut.fm'],
  ['SomaFM', 'https://somafm.com'],
  ['RadioKing', 'https://www.radioking.com'],
  ['GeoNames', 'https://www.geonames.org'],
] as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-muted">{label}</p>
      {children}
    </div>
  );
}

export function SettingsMenu({ className }: { className?: string }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { theme, locale, start, tuningNoise, touch, update } = useSettings();
  const info = useCatalogInfo().data;
  const newer = useUpdate((s) => s.apply);
  const hasKeyboard = useMedia('(pointer: fine)');

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <IconButton label={t('settings.title')} className={className}>
          <GearSix />
        </IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="z-70 max-h-(--radix-popover-content-available-height) w-[min(360px,calc(100vw-24px))] space-y-5 overflow-y-auto rounded-3xl border border-line bg-surface p-5"
        >
          <h2 className="wide text-lg">{t('settings.title')}</h2>
          {newer && (
            <Button kind="solid" className="w-full" onClick={newer}>
              <ArrowsClockwise weight="bold" /> {t('update.apply')}
            </Button>
          )}
          <Row label={t('settings.theme')}>
            <Segmented
              label={t('settings.theme')}
              value={theme}
              onChange={(value, event) =>
                changeTheme(value, { x: event.clientX, y: event.clientY })
              }
              options={[
                { value: 'light', label: t('settings.theme.light'), icon: <Sun weight="fill" /> },
                { value: 'dark', label: t('settings.theme.dark'), icon: <Moon weight="fill" /> },
                {
                  value: 'system',
                  label: t('settings.theme.system'),
                  icon: <Monitor weight="fill" />,
                },
              ]}
            />
          </Row>
          <Row label={t('settings.language')}>
            <Segmented
              label={t('settings.language')}
              value={locale}
              onChange={(value) => void changeLocale(value)}
              options={LOCALES.map((l) => ({ value: l.id, label: l.label }))}
            />
          </Row>
          <Row label={t('settings.start')}>
            <Segmented
              label={t('settings.start')}
              value={start}
              onChange={(value) => update({ start: value })}
              options={[
                {
                  value: 'globe',
                  label: t('nav.globe'),
                  icon: <GlobeHemisphereWest weight="fill" />,
                },
                {
                  value: 'discover',
                  label: t('nav.discover'),
                  icon: <SquaresFour weight="fill" />,
                },
              ]}
            />
          </Row>
          <SwitchRow
            label={t('settings.static')}
            checked={tuningNoise}
            onChange={(value) => update({ tuningNoise: value })}
          />
          {canVibrate() && (
            <Row label={t('settings.touch')}>
              <Segmented
                label={t('settings.touch')}
                value={touch}
                onChange={(value) => {
                  update({ touch: value });
                  feel('lock');
                }}
                options={[
                  { value: 'off', label: t('settings.touch.off') },
                  { value: 'touch', label: t('settings.touch.touch') },
                  { value: 'beat', label: t('settings.touch.beat') },
                ]}
              />
            </Row>
          )}
          {hasKeyboard && (
            <Row label={t('settings.shortcuts')}>
              <dl className="space-y-1.5 text-sm">
                {SHORTCUTS.map(([action, keys]) => (
                  <div key={action} className="flex items-center justify-between">
                    <dt>{t(`settings.shortcut.${action}`)}</dt>
                    <dd className="flex gap-1">
                      {keys.map((key) => (
                        <kbd
                          key={key}
                          className="grid h-6 min-w-6 place-items-center rounded-md border border-line-strong px-1.5 font-sans text-xs text-muted"
                        >
                          {key}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </Row>
          )}
          <Popover.Close asChild>
            <Link
              to="/evolution"
              className="flex items-center justify-between text-[15px] hover:underline"
            >
              {t('settings.evolution')} <ArrowRight className="text-muted" />
            </Link>
          </Popover.Close>
          <Popover.Close asChild>
            <Link
              to="/privacy"
              className="flex items-center justify-between text-[15px] hover:underline"
            >
              {t('settings.privacy')} <ArrowRight className="text-muted" />
            </Link>
          </Popover.Close>
          {info && (
            <p className="border-t border-line pt-4 text-xs leading-relaxed text-pretty text-faint">
              {i18n.count('stations', info.manifest.total)},{' '}
              {i18n.count('countries', info.manifest.countries)}.{' '}
              {t('settings.catalog', { date: i18n.date(new Date(info.manifest.generatedAt)) })}{' '}
              {SOURCES.map(([name, url], i) => (
                <span key={name}>
                  {i > 0 && ', '}
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-text"
                  >
                    {name}
                  </a>
                </span>
              ))}
              .
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function SwitchRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the Radix switch renders a real button inside.
    <label className="flex items-center justify-between gap-4 text-[15px]">
      {label}
      <Switch.Root
        checked={checked}
        onCheckedChange={onChange}
        className="relative h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors data-[state=checked]:bg-glow"
      >
        <Switch.Thumb className="block size-5 translate-x-1 rounded-full bg-white transition-transform duration-200 ease-out-soft data-[state=checked]:translate-x-6" />
      </Switch.Root>
    </label>
  );
}
