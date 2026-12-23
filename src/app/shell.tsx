import { Link, Outlet, useLocation } from '@tanstack/react-router';
import clsx from 'clsx';
import { MotionConfig } from 'motion/react';
import { Dock } from '@/dock/dock';
import { useI18n } from '@/i18n';
import { useNowPlaying } from '@/player/now-playing';
import { NowPlayingSheet } from '@/player/now-playing-sheet';
import { isActive, usePlayer } from '@/player/store';
import { useFailureToast } from '@/player/use-failure-toast';
import { useMediaSession } from '@/player/use-media-session';
import { SettingsMenu } from '@/settings/settings-menu';
import { useDocumentPreferences } from '@/settings/theme';
import { Toaster } from '@/ui/toast';
import { Logo } from './logo';
import { useShortcuts } from './use-shortcuts';

export function Shell() {
  useDocumentPreferences();
  useShortcuts();
  useFailureToast();
  const { t } = useI18n();
  const { pathname } = useLocation();
  const station = usePlayer((s) => s.station);
  const active = usePlayer((s) => isActive(s.status));
  const track = useNowPlaying(station, active);
  useMediaSession(track);
  const onGlobe = pathname === '/';

  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#main"
        className="fixed top-3 left-3 z-80 -translate-y-20 rounded-full bg-text px-5 py-3 font-semibold text-bg focus:translate-y-0"
      >
        {t('nav.skip')}
      </a>
      <header
        className={clsx(
          // Lined up with the content, past the dock when it stands on the left.
          'flat:pl-[calc(env(safe-area-inset-left)+6.75rem)]!',
          onGlobe
            ? 'pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] *:pointer-events-auto sm:px-6 sm:pt-5'
            : 'relative z-10 mx-auto flex max-w-[1400px] items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:px-8 sm:pt-5',
        )}
      >
        <Link
          to="/"
          aria-label="Radio Seeker"
          className={clsx(
            'rounded-full',
            onGlobe && 'glass p-0.5 min-[1000px]:pr-4 flat:invisible',
          )}
        >
          <Logo compact={onGlobe} />
        </Link>
        <SettingsMenu className={onGlobe ? 'glass' : undefined} />
      </header>
      <main id="main" tabIndex={-1} className={clsx('outline-none', !onGlobe && 'rail-clear')}>
        <Outlet />
      </main>
      <Dock track={track} />
      <NowPlayingSheet track={track} />
      <Toaster />
    </MotionConfig>
  );
}
