import {
  Books,
  CaretUp,
  DiceFive,
  GlobeHemisphereWest,
  type Icon,
  MagnifyingGlass,
  SkipBack,
  SkipForward,
  SpeakerHigh,
  SpeakerLow,
  SpeakerX,
  SquaresFour,
} from '@phosphor-icons/react';
import { Link, useLocation } from '@tanstack/react-router';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { Slider } from 'radix-ui';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import type { MessageKey } from '@/i18n/pt';
import { EASE_OUT_CSS, isCalm, SPRINGS } from '@/lib/motion';
import { useIsDesktop, useIsFlat } from '@/lib/use-media';
import type { Track } from '@/player/now-playing';
import { SleepButton } from '@/player/sleep-button';
import { isActive, usePlayer } from '@/player/store';
import { TuningText } from '@/player/tuning-text';
import { ArtSwitch } from '@/station/art-switch';
import { FavoriteButton, PlayGlyph, StationOrigin } from '@/station/station-bits';
import { useSurprise } from '@/station/use-surprise';
import { IconButton } from '@/ui/button';

const TABS: { to: '/' | '/discover' | '/search' | '/library'; label: MessageKey; icon: Icon }[] = [
  { to: '/', label: 'nav.globe', icon: GlobeHemisphereWest },
  { to: '/discover', label: 'nav.discover', icon: SquaresFour },
  { to: '/search', label: 'nav.search', icon: MagnifyingGlass },
  { to: '/library', label: 'nav.library', icon: Books },
];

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
    <div className="dock-shell pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2.5 pb-[calc(env(safe-area-inset-bottom)+0.625rem)] sm:px-4 sm:pb-[calc(env(safe-area-inset-bottom)+1rem)]">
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
          style={{ borderRadius: 28 }}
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
                  <SleepButton />
                  <Volume />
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
                  <div className="flex items-center gap-1 border-b border-line pb-1.5">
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
    </div>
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
        title={bare ? t(label) : undefined}
        className={clsx(
          'relative flex flex-col items-center justify-center rounded-2xl transition-colors',
          isFlat ? 'size-11' : isDesktop ? 'size-13' : 'h-14 flex-1 gap-0.5',
          active ? 'text-text' : 'text-muted hover:text-text',
        )}
      >
        {active && (
          <motion.span
            layoutId="tab"
            className="absolute inset-0 rounded-2xl bg-line"
            transition={SPRINGS.move}
          />
        )}
        <TabIcon
          // A filled magnifier reads as a lollipop.
          weight={active ? (to === '/search' ? 'bold' : 'fill') : 'regular'}
          className="relative text-[23px]"
        />
        {!bare && (
          <span className="relative max-w-full truncate px-0.5 text-[11px] font-medium">
            {t(label)}
          </span>
        )}
      </Link>
    );
  };

  return (
    <nav aria-label={t('nav.main')} className="flex items-center gap-0.5 flat:flex-col">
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
        title={t('nav.surpriseHint')}
        className="group mx-1 grid size-13 shrink-0 flat:mx-0 flat:my-0.5 flat:size-11 place-items-center rounded-full bg-glow text-[23px] text-on-glow transition-transform hover:scale-105 active:scale-96"
      >
        <DiceFive
          weight="fill"
          className="text-[27px] transition-transform duration-500 ease-out-soft group-hover:rotate-90"
        />
      </button>
      {TABS.slice(2).map(tab)}
    </nav>
  );
}

function useStatusText(track: Track | null): string | null {
  const { t } = useI18n();
  const status = usePlayer((s) => s.status);
  if (status === 'connecting') return t('player.connecting');
  if (status === 'reconnecting') return t('player.reconnecting');
  if (track) return [track.artist, track.title].filter(Boolean).join(' · ');
  return null;
}

function NowBar({ station, track }: { station: Station; track: Track | null }) {
  const { t } = useI18n();
  const setExpanded = usePlayer((s) => s.setExpanded);
  const status = usePlayer((s) => s.status);
  const text = useStatusText(track);
  const skip = usePlayer((s) => s.skip);
  const single = usePlayer((s) => s.queue.length < 2);
  const swiped = useRef(false);
  return (
    <motion.button
      type="button"
      // On a phone the skip buttons are out of sight: a swipe does their job.
      drag={!single && matchMedia('(pointer: coarse)').matches ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.35}
      dragDirectionLock
      onPointerDown={() => {
        swiped.current = false;
      }}
      onDragStart={() => {
        swiped.current = true;
      }}
      onDragEnd={(_, { offset, velocity }) => {
        const pull = offset.x + velocity.x * 0.15;
        if (Math.abs(pull) > 70) skip(pull < 0 ? 1 : -1);
      }}
      onClick={() => {
        if (!swiped.current) setExpanded(true);
      }}
      aria-label={`${t('player.expand')}: ${station.name}`}
      className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl px-1 text-left transition-colors hover:bg-line"
    >
      <motion.span
        layoutId="now-art"
        data-now-art
        className="relative size-12 shrink-0 overflow-hidden"
        style={{ borderRadius: 12 }}
      >
        <ArtSwitch station={station} className="size-full" />
        {(status === 'connecting' || status === 'reconnecting') && (
          <span className="absolute inset-0 overflow-hidden bg-black/30">
            <span className="absolute inset-0 animate-[sweep_1.1s_infinite] bg-linear-to-r from-transparent via-white/60 to-transparent" />
          </span>
        )}
      </motion.span>
      <span className="min-w-0 flex-1">
        <TuningText
          tuning={status === 'connecting'}
          className="block truncate text-[15px] font-semibold"
        >
          {station.name}
        </TuningText>
        {text ? (
          <span className="block truncate text-[13px] text-muted">{text}</span>
        ) : (
          <StationOrigin station={station} className="text-[13px] text-muted" />
        )}
      </span>
    </motion.button>
  );
}

function PlayButton({ large = false }: { large?: boolean }) {
  const { t } = useI18n();
  const toggle = usePlayer((s) => s.toggle);
  const active = usePlayer((s) => isActive(s.status));
  return (
    <button
      type="button"
      onClick={() => toggle()}
      aria-label={t(active ? 'player.pause' : 'player.play')}
      className={clsx(
        'grid shrink-0 place-items-center rounded-full bg-text text-bg transition-transform hover:scale-105 active:scale-96',
        large ? 'size-19 text-[32px]' : 'size-12 text-[21px] flat:size-11',
      )}
    >
      <PlayGlyph playing={active} />
    </button>
  );
}

export function Transport({ large = false }: { large?: boolean }) {
  const { t } = useI18n();
  const skip = usePlayer((s) => s.skip);
  const single = usePlayer((s) => s.queue.length < 2);
  return (
    <div className="flex items-center gap-1 px-2">
      <IconButton
        size={large ? 'lg' : 'md'}
        label={t('player.previous')}
        disabled={single}
        onClick={() => skip(-1)}
      >
        <SkipBack weight="fill" />
      </IconButton>
      <PlayButton large={large} />
      <IconButton
        size={large ? 'lg' : 'md'}
        label={t('player.next')}
        disabled={single}
        onClick={() => skip(1)}
      >
        <SkipForward weight="fill" />
      </IconButton>
    </div>
  );
}

export function Volume({ className }: { className?: string }) {
  const { t } = useI18n();
  const { volume, muted, setVolume, toggleMute } = usePlayer();
  const silent = muted || volume === 0;
  const VolumeIcon = silent ? SpeakerX : volume < 0.5 ? SpeakerLow : SpeakerHigh;
  return (
    <div className={clsx('flex items-center', className)}>
      <IconButton label={t(silent ? 'player.unmute' : 'player.mute')} onClick={toggleMute}>
        <VolumeIcon />
      </IconButton>
      <Slider.Root
        value={[muted ? 0 : volume]}
        max={1}
        step={0.01}
        onValueChange={([value = 0]) => setVolume(value)}
        className="group relative flex h-11 w-24 flex-1 touch-none items-center"
      >
        <Slider.Track className="relative h-1 grow overflow-hidden rounded-full bg-line-strong transition-[height] group-hover:h-1.5">
          <Slider.Range className="absolute h-full bg-text group-hover:bg-glow" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={t('player.volume')}
          className="block size-3.5 rounded-full bg-text transition-transform group-hover:scale-115"
        />
      </Slider.Root>
    </div>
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
