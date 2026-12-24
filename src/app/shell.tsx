import { Link, Outlet, useLocation, useRouterState } from '@tanstack/react-router';
import clsx from 'clsx';
import { MotionConfig } from 'motion/react';
import {
  type ComponentType,
  lazy,
  type RefObject,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import { Dock } from '@/dock/dock';
import { leaveRoom, useRoom } from '@/focus/store';
import { useI18n } from '@/i18n';
import { lazyPiece } from '@/lib/lazy-piece';
import { EASE_OUT_CSS, isCalm } from '@/lib/motion';
import { useDiary } from '@/library/diary';
import { isBare } from '@/modes/screens';
import { useStamping } from '@/passport/use-stamping';
import { type Track, useNowPlaying } from '@/player/now-playing';
import { isActive, usePlayer } from '@/player/store';
import { useFailureToast } from '@/player/use-failure-toast';
import { useKeptAlarm } from '@/player/use-kept-alarm';
import { useMediaSession } from '@/player/use-media-session';
import { useTouch } from '@/player/use-touch';
import { SettingsButton } from '@/settings/settings-button';
import { useCalm, useDocumentPreferences } from '@/settings/theme';
import { usePrivacyNote } from '@/settings/use-privacy-note';
import { closeShare, useSharing } from '@/share/store';
import { useTogether } from '@/together/store';
import { showToast, Toaster } from '@/ui/toast';
import { Tooltips } from '@/ui/tooltip';
import { Logo } from './logo';
import { startOver } from './update';
import { UpdateCard } from './update-card';
import { useBootOver } from './use-boot';
import { useTabTitle } from './use-page';
import { useShortcuts } from './use-shortcuts';

/** Without a network, or after a new version went live, the piece may be gone. The radio plays on. */
const missing = () => {
  closeShare();
  leaveRoom();
  return { default: Missing };
};
const ShareSheet = lazy<ComponentType>(() => import('@/share/share-sheet').catch(missing));
const Room = lazy<ComponentType<{ track: Track | null }>>(() =>
  import('@/focus/room').catch(missing),
);

const TogetherPanel = lazyPiece(() => import('@/together/together-panel'));
const Standby = lazyPiece(() => import('@/standby/standby'));
const NowPlayingSheet = lazyPiece(() => import('@/player/now-playing-sheet'));

function Missing() {
  const { t } = useI18n();
  useEffect(() => {
    showToast(t('catalog.errorHint'), [
      { label: t('app.restart'), onClick: () => void startOver() },
    ]);
  }, [t]);
  return null;
}

/** Loaded the first time it is needed, and then kept so it can also leave gracefully. */
function useOnce(needed: boolean) {
  const was = useRef(needed);
  was.current ||= needed;
  return was.current;
}

/** In the order they stand in the dock. */
const PAGES = ['/', '/discover', '/search', '/library'];

/** A tab brings its page in from the side it is on. Flights to a station move by themselves. */
function usePageArrival(ref: RefObject<HTMLElement | null>) {
  // The page on screen, not the address: that one changes before the page is ready.
  const page = useRouterState({ select: (s) => s.matches.at(-1)?.routeId as string | undefined });
  const last = useRef(page);
  useLayoutEffect(() => {
    const from = PAGES.indexOf(last.current ?? '');
    const to = PAGES.indexOf(page ?? '');
    last.current = page;
    // The globe makes an entrance of its own.
    if (from < 0 || to < 1 || from === to) return;
    const shift = isCalm() ? 0 : Math.sign(to - from) * 24;
    ref.current?.animate(
      { opacity: [0, 1], transform: [`translateX(${shift}px)`, 'none'] },
      { duration: isCalm() ? 120 : 260, easing: EASE_OUT_CSS },
    );
  }, [page, ref]);
}

export function Shell() {
  useDocumentPreferences();
  useShortcuts();
  useFailureToast();
  useTouch();
  useKeptAlarm();
  usePrivacyNote();
  useStamping();
  const { t } = useI18n();
  const { pathname } = useLocation();
  const station = usePlayer((s) => s.station);
  const active = usePlayer((s) => isActive(s.status));
  const track = useNowPlaying(station, active);
  useMediaSession(track);
  useTabTitle(track);
  useEffect(() => {
    if (station && track) useDiary.getState().hear(track, station);
  }, [station, track]);
  const sharing = useOnce(useSharing((s) => s.station !== null));
  const inRoom = useOnce(useRoom((s) => s.open));
  const inPlayer = useOnce(station !== null);
  const together = useOnce(useTogether((s) => s.panel || s.room !== null));
  const onGlobe = pathname === '/';
  const bare = isBare(pathname);
  // These pages open with a picture that goes up behind the header.
  const overPicture = /^\/(city|country|genre)\//.test(pathname);
  const main = useRef<HTMLElement>(null);
  usePageArrival(main);
  useBootOver(true);

  return (
    <MotionConfig reducedMotion={useCalm() ? 'always' : 'never'}>
      <a
        href="#main"
        className="fixed top-3 left-3 z-80 -translate-y-20 rounded-full bg-text px-5 py-3 font-semibold text-bg focus:translate-y-0"
      >
        {t('nav.skip')}
      </a>
      {!bare && (
        <header
          data-theme={overPicture ? 'dark' : undefined}
          className={clsx(
            'text-text',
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
              'inline-flex min-h-11 min-w-11 items-center rounded-full',
              onGlobe && 'glass p-0.5 min-[1000px]:pr-4 flat:invisible',
            )}
          >
            <Logo compact={onGlobe} />
          </Link>
          <SettingsButton className={onGlobe ? 'glass' : undefined} />
        </header>
      )}
      <main
        ref={main}
        id="main"
        tabIndex={-1}
        className={clsx('outline-none', !onGlobe && !bare && 'rail-clear')}
      >
        <Outlet />
      </main>
      {!onGlobe && !bare && <div aria-hidden="true" className="dock-fade" />}
      {!bare && <Dock track={track} />}
      <Suspense>{inPlayer && <NowPlayingSheet track={track} />}</Suspense>
      <Suspense>
        {sharing && <ShareSheet />}
        {inRoom && <Room track={track} />}
        {inPlayer && <Standby track={track} />}
        {together && <TogetherPanel />}
      </Suspense>
      {!bare && <UpdateCard />}
      <Toaster />
      <Tooltips />
    </MotionConfig>
  );
}
