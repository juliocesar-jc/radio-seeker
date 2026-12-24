import {
  ArrowRight,
  ArrowSquareOut,
  ArrowsClockwise,
  Car,
  CornersOut,
  DownloadSimple,
  Export,
  GearSix,
  GlobeHemisphereWest,
  Lamp,
  Monitor,
  Moon,
  SquaresFour,
  Sun,
  Television,
} from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import { Popover } from 'radix-ui';
import type { ReactNode } from 'react';
import { problemUrl } from '@/app/errors';
import { install, useInstall } from '@/app/install';
import { useUpdate } from '@/app/update';
import { useCatalogInfo } from '@/catalog/use-catalog';
import { enterRoom } from '@/focus/store';
import { changeLocale, LOCALES, useI18n } from '@/i18n';
import { canVibrate, feel } from '@/lib/haptics';
import { useMedia } from '@/lib/use-media';
import { goFull } from '@/modes/screens';
import { usePlayer } from '@/player/store';
import { enterStandby } from '@/standby/store';
import { Button, IconButton } from '@/ui/button';
import { Segmented } from '@/ui/segmented';
import { useSettings } from './store';
import { SwitchRow } from './switch-row';
import { changeTheme, useCalm } from './theme';

const SHORTCUTS = [
  ['play', ['Space']],
  ['tune', ['←', '→']],
  ['search', ['/']],
  ['favorite', ['F']],
  ['preset', ['1–9']],
  ['mute', ['M']],
  ['room', ['Z']],
  ['standby', ['B']],
  ['surprise', ['S']],
] as const;

const SOURCES = [
  ['Radio Browser', 'https://www.radio-browser.info'],
  ['laut.fm', 'https://laut.fm'],
  ['SomaFM', 'https://somafm.com'],
  ['RadioKing', 'https://www.radioking.com'],
  ['Icecast', 'https://dir.xiph.org'],
  ['Radio Paradise', 'https://radioparadise.com'],
  ['GeoNames', 'https://www.geonames.org'],
] as const;

const screenButton =
  'flex h-19 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line-strong text-sm font-semibold transition-[background-color,transform] hover:bg-line active:scale-96 disabled:pointer-events-none disabled:opacity-40 [&_svg]:text-xl';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-muted">{label}</p>
      {children}
    </div>
  );
}

export default function SettingsMenu({
  className,
  opened,
}: {
  className?: string;
  /** It was asked for before it was here. */
  opened: boolean;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const { theme, locale, start, tuningNoise, touch, update } = useSettings();
  const calm = useCalm();
  const info = useCatalogInfo().data;
  const way = useInstall((s) => s.way);
  const newer = useUpdate((s) => s.apply);
  const playing = usePlayer((s) => s.station !== null);
  const hasKeyboard = useMedia('(pointer: fine)');

  return (
    <Popover.Root defaultOpen={opened}>
      <Popover.Trigger asChild>
        <IconButton
          label={newer ? `${t('settings.title')}: ${t('update.ready')}` : t('settings.title')}
          className={clsx('relative', className)}
        >
          <GearSix />
          {newer && <span className="update-dot" />}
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
            <fieldset aria-label={t('settings.language')} className="grid grid-cols-3 gap-2">
              {LOCALES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  lang={id}
                  aria-pressed={id === locale}
                  onClick={() => void changeLocale(id)}
                  className="h-11 rounded-xl border border-line-strong text-sm font-semibold transition-[background-color,color,transform] hover:bg-line active:scale-96 aria-pressed:border-transparent aria-pressed:bg-text aria-pressed:text-bg"
                >
                  {label}
                </button>
              ))}
            </fieldset>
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
          <SwitchRow
            label={t('settings.calm')}
            checked={calm}
            onChange={(value) => update({ calm: value })}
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
          <Row label={t('settings.screens')}>
            <div className="grid grid-cols-2 gap-2">
              <Popover.Close asChild>
                <button
                  type="button"
                  disabled={!playing}
                  className={screenButton}
                  onClick={enterRoom}
                >
                  <CornersOut /> {t('settings.room')}
                </button>
              </Popover.Close>
              <Popover.Close asChild>
                <button
                  type="button"
                  disabled={!playing}
                  className={screenButton}
                  onClick={enterStandby}
                >
                  <Lamp /> {t('standby.title')}
                </button>
              </Popover.Close>
              <Popover.Close asChild>
                <Link to="/car" onClick={goFull} className={screenButton}>
                  <Car /> {t('settings.car')}
                </Link>
              </Popover.Close>
              <Popover.Close asChild>
                <Link to="/tv" onClick={goFull} className={screenButton}>
                  <Television /> {t('settings.tv')}
                </Link>
              </Popover.Close>
            </div>
          </Row>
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
          {way === 'ask' && (
            <Button className="w-full" onClick={() => void install()}>
              <DownloadSimple weight="bold" /> {t('install.do')}
            </Button>
          )}
          {way === 'apple' && (
            <p className="flex items-start gap-3 text-sm text-pretty text-muted">
              <Export className="mt-0.5 shrink-0 text-lg text-text" /> {t('install.apple')}
            </p>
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
          <a
            href={problemUrl()}
            target="_blank"
            rel="noreferrer noopener"
            className="flex items-center justify-between text-[15px] hover:underline"
          >
            {t('settings.problem')} <ArrowSquareOut className="text-muted" />
          </a>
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
