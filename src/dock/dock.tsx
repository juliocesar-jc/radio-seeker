import {
  Books,
  CaretUp,
  DiceFive,
  GlobeHemisphereWest,
  type Icon,
  MagnifyingGlass,
  MoonStars,
  SquaresFour,
} from '@phosphor-icons/react';
import { Link, useLocation } from '@tanstack/react-router';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { type RefObject, Suspense, useLayoutEffect, useRef } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import type { MessageKey } from '@/i18n/pt';
import { feel } from '@/lib/haptics';
import { lazyPiece } from '@/lib/lazy-piece';
import { EASE_OUT_CSS, isCalm, SPRINGS } from '@/lib/motion';
import { useIsDesktop, useIsFlat } from '@/lib/use-media';
import { useFreshStamp } from '@/passport/fresh';
import { Countdown } from '@/player/countdown';
import type { Track } from '@/player/now-playing';
import { edgeAt, opens, RISE_PX, riseTop, useRise } from '@/player/rise';
import { usePlayer } from '@/player/store';
import { PlayButton, Transport } from '@/player/transport';
import { TuningText } from '@/player/tuning-text';
import { ArtSwitch } from '@/station/art-switch';
import { FavoriteButton, StationOrigin } from '@/station/station-bits';
import { useSurprise } from '@/station/use-surprise';
import { IconButton } from '@/ui/button';
import { Flag } from '@/ui/flag';
import { useToastAbout } from '@/ui/toast';
import { tip } from '@/ui/tooltip';

const TABS: { to: '/' | '/discover' | '/search' | '/library'; label: MessageKey; icon: Icon }[] = [
  { to: '/', label: 'nav.globe', icon: GlobeHemisphereWest },
  { to: '/discover', label: 'nav.discover', icon: SquaresFour },
  { to: '/search', label: 'nav.search', icon: MagnifyingGlass },
  { to: '/library', label: 'nav.library', icon: Books },
];

/**
 * Round corners inside round corners share a centre: each is its container's less the space between
 * them. The bar is 28 px. On a phone, 6 px in, there is the button of the station (22), and 4 px
 * further its cover (18). On a desktop the tabs are 8 px in (20), and the cover is in no corner.
 */
const BAR_RADIUS = 28;

const PlayerTools = lazyPiece(() => import('@/player/player-tools'));

/** Publishes the dock's height so pages and floating pieces can stay clear of it. */
function useDockHeight(ref: RefObject<HTMLElement | null>, onSide: boolean) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (onSide) return document.documentElement.style.setProperty('--dock-height', '0px');
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--dock-height', `${element.offsetHeight}px`);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, onSide]);
}

/** On a phone lying down height is precious: the dock stands on the left edge, icons only. */
function Rail({ ref }: { ref: RefObject<HTMLElement | null> }) {
  const { t } = useI18n();
  const station = usePlayer((s) => s.station);
  const setExpanded = usePlayer((s) => s.setExpanded);
  return (
    <section
      ref={ref}
      aria-label={t('player.region')}
      data-console
      data-tip-side="right"
      className="glass fixed inset-y-2 left-[calc(env(safe-area-inset-left)+0.5rem)] z-40 flex w-15 flex-col items-center justify-between rounded-3xl p-1.5"
    >
      <Tabs />
      {station && (
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label={`${t('player.expand')}: ${station.name}`}
          >
            <span data-now-art className="block">
              <ArtSwitch station={station} className="size-11 rounded-xl" />
            </span>
          </button>
          <PlayButton />
        </div>
      )}
    </section>
  );
}

/** Navigation and player in a single floating object, one thumb away on phones. */
export function Dock({ track }: { track: Track | null }) {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const isDesktop = useIsDesktop();
  const isFlat = useIsFlat();
  const station = usePlayer((s) => s.station);
  useDockHeight(ref, isFlat);

  if (isFlat) return <Rail ref={ref} />;

  return (
    // The page behind may be scrolled, and going to another one is not a move of the dock.
    <motion.div
      layoutRoot
      layoutScroll
      className="dock-shell pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2.5 pb-[calc(env(safe-area-inset-bottom)+0.625rem)] sm:px-4 sm:pb-[calc(env(safe-area-inset-bottom)+1rem)]"
    >
      <section
        ref={ref}
        aria-label={t('player.region')}
        data-console
        className={clsx(
          'pointer-events-auto relative',
          isDesktop ? 'flex items-center gap-2 p-2' : 'w-full max-w-md p-1.5',
          isDesktop && station && 'w-full max-w-[1120px]',
        )}
      >
        {/* Grows on its own layer: stretching the whole bar would squash what is on it. */}
        <motion.div
          aria-hidden="true"
          layout={isDesktop}
          transition={SPRINGS.move}
          style={{ borderRadius: BAR_RADIUS }}
          className="glass absolute inset-0"
        />
        {isDesktop ? (
          <>
            <motion.div layout="position" transition={SPRINGS.move} className="relative">
              <Tabs />
            </motion.div>
            <AnimatePresence initial={false}>
              {station && (
                <motion.div
                  key="player"
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ ...SPRINGS.move, delay: 0.12 }}
                  className="relative flex min-w-0 flex-1 items-center gap-1 border-l border-line pl-2"
                >
                  <NowBar station={station} track={track} />
                  <Transport />
                  <FavoriteButton station={station} />
                  {/* As wide as what is coming. */}
                  <Suspense fallback={<span className="w-68 shrink-0" />}>
                    <PlayerTools track={track} />
                  </Suspense>
                  <ExpandButton />
                </motion.div>
              )}
            </AnimatePresence>
          </>
        ) : (
          <>
            <AnimatePresence initial={false}>
              {station && (
                <motion.div
                  key="player"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={SPRINGS.move}
                  className="relative overflow-hidden"
                >
                  {/* As far from its corner as the cover is from the other. */}
                  <div className="flex items-center pr-1 pb-1">
                    <NowBar station={station} track={track} />
                    <FavoriteButton station={station} />
                    <PlayButton />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="relative">
              <Tabs />
            </div>
          </>
        )}
      </section>
    </motion.div>
  );
}

function Tabs() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const surprise = useSurprise();
  const isDesktop = useIsDesktop();
  const isFlat = useIsFlat();
  const bare = isDesktop || isFlat;

  const tab = ({ to, label, icon: TabIcon }: (typeof TABS)[number]) => {
    const active = pathname === to;
    return (
      <Link
        key={to}
        to={to}
        aria-label={t(label)}
        aria-current={active ? 'page' : undefined}
        {...tip(bare ? t(label) : undefined, { shortcut: to === '/search' ? '/' : undefined })}
        className={clsx(
          'relative flex flex-col items-center justify-center transition-colors',
          isFlat
            ? 'size-11 rounded-[18px]'
            : isDesktop
              ? 'size-13 rounded-[20px]'
              : 'h-14 min-w-0 gap-1 rounded-[22px]',
          active ? 'text-text' : 'text-muted hover:text-text',
        )}
      >
        {/* With a name under it, only the icon is lit: five boxes side by side leave no air. */}
        <span
          className={clsx(
            'grid place-items-center',
            bare ? 'absolute inset-0 rounded-[inherit]' : 'relative h-7.5 w-13 rounded-full',
          )}
        >
          {active && (
            <motion.span
              layoutId="tab"
              className="absolute inset-0 rounded-[inherit] bg-line"
              transition={SPRINGS.move}
            />
          )}
          <TabIcon
            // A filled magnifier reads as a lollipop.
            weight={active ? (to === '/search' ? 'bold' : 'fill') : 'regular'}
            className={clsx('relative', bare ? 'text-2xl' : 'text-[22px]')}
          />
          {to === '/library' && <FreshStamp />}
        </span>
        {!bare && (
          <span className="max-w-full truncate text-[11px] leading-3.5 font-medium tracking-[-0.01em]">
            {t(label)}
          </span>
        )}
      </Link>
    );
  };

  return (
    <nav
      aria-label={t('nav.main')}
      className={clsx(
        bare ? 'flex items-center gap-0.5 flat:flex-col' : 'grid grid-cols-5 items-center',
      )}
    >
      {TABS.slice(0, 2).map(tab)}
      <button
        type="button"
        onClick={(event) => {
          if (!isCalm())
            event.currentTarget.firstElementChild?.animate(
              { rotate: ['0deg', '360deg'], scale: [1, 1.2, 1] },
              { duration: 620, easing: EASE_OUT_CSS },
            );
          void surprise();
        }}
        aria-label={t('nav.surpriseHint')}
        {...tip(t('nav.surpriseHint'), { shortcut: 'S' })}
        className={clsx(
          isDesktop ? 'size-13' : 'size-12',
          'group mx-1 grid shrink-0 place-items-center justify-self-center flat:mx-0 flat:my-0.5 flat:size-11 rounded-full bg-glow text-2xl text-on-glow transition-transform hover:scale-105 active:scale-96',
        )}
      >
        <DiceFive
          weight="fill"
          className="text-2xl transition-transform duration-500 ease-out-soft group-hover:rotate-90"
        />
      </button>
      {TABS.slice(2).map(tab)}
    </nav>
  );
}

/** The flag of a country heard for the first time, left on the library until someone looks. */
function FreshStamp() {
  const country = useFreshStamp((s) => s.country);
  // It is what the notice turns into.
  const announced = useToastAbout('library');
  return (
    <AnimatePresence>
      {country && !announced && (
        <motion.span
          data-fresh-stamp
          className="fresh-stamp"
          initial={{ y: -26, scale: 1.3, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{ type: 'spring', bounce: 0.45, duration: 0.55 }}
        >
          <Flag code={country} className="size-4.5!" />
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function useStatusText(track: Track | null): string | null {
  const { t } = useI18n();
  const status = usePlayer((s) => s.status);
  const failure = usePlayer((s) => s.failure);
  // Said once: first by the notice over it, and here when that is gone.
  const said = useToastAbout('station');
  if (status === 'failed' && failure && !said) return t(`error.${failure}`);
  if (status === 'connecting') return t('player.connecting');
  if (status === 'reconnecting') return t('player.reconnecting');
  if (track) return [track.artist, track.title].filter(Boolean).join(' · ');
  return null;
}

/** Pulled this far, letting go changes the station. */
const SWIPE_PX = 70;

function NowBar({ station, track }: { station: Station; track: Track | null }) {
  const { t } = useI18n();
  const setExpanded = usePlayer((s) => s.setExpanded);
  const expanded = usePlayer((s) => s.expanded);
  const status = usePlayer((s) => s.status);
  const sleepAt = usePlayer((s) => s.sleepAt);
  const isDesktop = useIsDesktop();
  const text = useStatusText(track);
  const said = useToastAbout('station');
  const skip = usePlayer((s) => s.skip);
  const single = usePlayer((s) => s.queue.length < 2);
  const swiped = useRef(false);
  const from = useRef({ x: 0, y: 0 });
  const ready = useRef(false);
  const rising = useRise((s) => s.rising);
  /** Where a pull up began. It is one or the other: sideways changes the station. */
  const lifted = useRef<number | null>(null);
  const settle = () => {
    lifted.current = null;
    ready.current = false;
    useRise.setState({ rising: false });
  };
  return (
    <motion.button
      type="button"
      // On a phone the skip buttons are out of sight: a swipe does their job.
      drag={!single && matchMedia('(pointer: coarse)').matches ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.35}
      dragDirectionLock
      onPanStart={(_, { offset }) => {
        if (offset.y >= 0 || Math.abs(offset.y) < Math.abs(offset.x)) return;
        swiped.current = true;
        lifted.current = from.current.y;
        riseTop.jump(edgeAt(-offset.y, lifted.current, innerHeight));
        useRise.setState({ rising: true });
      }}
      onPan={(_, { offset }) => {
        if (lifted.current === null) return;
        riseTop.set(edgeAt(-offset.y, lifted.current, innerHeight));
        const past = -offset.y > RISE_PX;
        if (past !== ready.current) feel(past ? 'edge' : 'tick');
        ready.current = past;
      }}
      onPanEnd={(_, { offset, velocity }) => {
        if (lifted.current === null) return;
        if (opens(-offset.y, velocity.y)) setExpanded(true);
        settle();
      }}
      onPointerCancel={() => lifted.current !== null && settle()}
      onPointerDown={({ clientX, clientY }) => {
        swiped.current = false;
        from.current = { x: clientX, y: clientY };
      }}
      // On a slow phone a quick flick may be over before a single frame saw it as a drag.
      onPointerUp={({ clientX, pointerType }) => {
        const moved = clientX - from.current.x;
        if (swiped.current || single || Math.abs(moved) <= SWIPE_PX) return;
        if (pointerType === 'mouse' && !matchMedia('(pointer: coarse)').matches) return;
        swiped.current = true;
        skip(moved < 0 ? 1 : -1);
      }}
      onDragStart={() => {
        swiped.current = true;
      }}
      onDrag={(_, { offset }) => {
        const past = Math.abs(offset.x) > SWIPE_PX;
        if (past && !ready.current) feel('edge');
        ready.current = past;
      }}
      onDragEnd={(_, { offset, velocity }) => {
        const pull = offset.x + velocity.x * 0.15;
        if (Math.abs(pull) > SWIPE_PX) skip(pull < 0 ? 1 : -1);
      }}
      onClick={() => {
        if (!swiped.current) setExpanded(true);
      }}
      aria-label={`${t('player.expand')}: ${station.name}`}
      {...tip([station.name, text].filter(Boolean).join(' · '), { onlyIfCut: true })}
      // Motion would leave the vertical moves to the browser, and they open the player.
      className={clsx(
        'flex h-14 min-w-0 flex-1 touch-none! items-center gap-3 px-1 text-left transition-colors hover:bg-line',
        isDesktop ? 'rounded-2xl' : 'rounded-[22px]',
      )}
    >
      <motion.span
        layoutId="now-art"
        // Only flies when the player opens or closes. Measured at any other time, it would leave the
        // open player and jump back to the dock.
        layoutDependency={expanded || rising}
        data-now-art
        className="relative size-12 shrink-0 overflow-hidden"
        style={{ borderRadius: isDesktop ? 12 : 18 }}
      >
        <ArtSwitch station={station} className="size-full" />
        {(status === 'connecting' || status === 'reconnecting') && (
          <span className="absolute inset-0 overflow-hidden bg-black/30">
            <span className="absolute inset-0 animate-[sweep_1.1s_infinite] bg-linear-to-r from-transparent via-white/60 to-transparent" />
          </span>
        )}
      </motion.span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <TuningText
          tuning={status === 'connecting'}
          className="truncate text-[15px] leading-5 font-semibold"
        >
          {station.name}
        </TuningText>
        <span
          className={clsx(
            'flex items-center gap-2 text-[13px] leading-4.5',
            status === 'failed' && !said ? 'font-semibold text-needle' : 'text-muted',
          )}
        >
          {/* On phones the timer lives in the player: this is what tells it is running. */}
          {sleepAt && !isDesktop && (
            <span className="flex shrink-0 items-center gap-1 font-semibold text-tuned">
              <MoonStars weight="fill" />
              <Countdown until={sleepAt} />
            </span>
          )}
          {text ? (
            <span className="block truncate">{text}</span>
          ) : (
            <StationOrigin station={station} className="min-w-0" />
          )}
        </span>
      </span>
    </motion.button>
  );
}

function ExpandButton() {
  const { t } = useI18n();
  const setExpanded = usePlayer((s) => s.setExpanded);
  return (
    <IconButton label={t('player.expand')} onClick={() => setExpanded(true)}>
      <CaretUp weight="bold" />
    </IconButton>
  );
}
