import {
  ArrowSquareOut,
  CaretDown,
  CornersOut,
  GlobeHemisphereWest,
  Info,
  ShareNetwork,
} from '@phosphor-icons/react';
import { useNavigate } from '@tanstack/react-router';
import clsx from 'clsx';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { Dialog } from 'radix-ui';
import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { Station } from '@/catalog/format';
import { Dial } from '@/dial/dial';
import { enterRoom } from '@/focus/store';
import { flyTo } from '@/globe/focus';
import { useI18n } from '@/i18n';
import { SPRINGS } from '@/lib/motion';
import { titleSize } from '@/lib/title-size';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useEasedHeight } from '@/lib/use-eased-height';
import { useIsDesktop } from '@/lib/use-media';
import { openShare } from '@/share/store';
import { ArtSwitch } from '@/station/art-switch';
import { FavoriteButton, StationOrigin } from '@/station/station-bits';
import { IconButton } from '@/ui/button';
import { stationHue } from '@/ui/station-art';
import { tip } from '@/ui/tooltip';
import { Horizon } from './horizon';
import type { Track } from './now-playing';
import { SleepButton } from './sleep-button';
import { usePlayer } from './store';
import { Transport, Volume } from './transport';
import { TuningText } from './tuning-text';

const EXIT_MS = 750;

export function NowPlayingSheet({ track }: { track: Track | null }) {
  const { t } = useI18n();
  const station = usePlayer((s) => s.station);
  const expanded = usePlayer((s) => s.expanded);
  const setExpanded = usePlayer((s) => s.setExpanded);
  const open = expanded && station !== null;
  useBackToClose(open, () => setExpanded(false));
  const isDesktop = useIsDesktop();
  const drag = useDragControls();
  const opener = useRef<HTMLElement | null>(null);
  // The artwork flies back to the dock on close, and that flight can end without telling the
  // presence tracker. The screen must go away regardless.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setMounted(false), EXIT_MS);
    return () => clearTimeout(timer);
  }, [open]);
  if (!mounted) return null;

  return (
    <Dialog.Root open={open} onOpenChange={setExpanded}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onOpenAutoFocus={(event) => {
                const active = document.activeElement;
                opener.current = active instanceof HTMLElement ? active : null;
                // The screen itself, so that space pauses instead of pressing the first button.
                event.preventDefault();
                (event.currentTarget as HTMLElement).focus();
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                opener.current?.focus({ preventScroll: true });
              }}
            >
              <motion.div
                data-player
                tabIndex={-1}
                className="fixed inset-0 z-50 overflow-hidden bg-bg outline-none"
                drag={isDesktop ? false : 'y'}
                dragListener={false}
                dragControls={drag}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.9 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 120 || info.velocity.y > 600) setExpanded(false);
                }}
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={SPRINGS.sheet}
              >
                <Dialog.Title className="sr-only">{t('player.nowPlaying')}</Dialog.Title>
                <Screen station={station} track={track} onGrab={(event) => drag.start(event)} />
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function Screen({
  station,
  track,
  onGrab,
}: {
  station: Station;
  track: Track | null;
  /** Pulling the top or the artwork down puts the player away. */
  onGrab: (event: PointerEvent) => void;
}) {
  const { t } = useI18n();
  const { status, queue, play, setExpanded } = usePlayer();
  const navigate = useNavigate();
  const hue = stationHue(station);
  const pulse = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    queue.findIndex((s) => s.id === station.id),
  );
  const place = station.place;
  const name = useRef<HTMLHeadingElement>(null);
  useEasedHeight(name, station.name);

  const statusText =
    status === 'playing'
      ? t('player.live')
      : status === 'connecting'
        ? t('player.connecting')
        : status === 'reconnecting'
          ? t('player.reconnecting')
          : t('player.paused');

  // The new page takes the place of the player in the history.
  const leave = (go: () => Promise<unknown>) => void go().then(() => setExpanded(false));

  return (
    <div
      className="player-room relative flex h-dvh flex-col"
      style={{ '--hue': hue } as CSSProperties}
    >
      <header
        onPointerDown={onGrab}
        className="relative flex touch-none items-center gap-1 px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:px-6 sm:pt-5"
      >
        <IconButton label={t('player.collapse')} onClick={() => setExpanded(false)}>
          <CaretDown weight="bold" />
        </IconButton>
        {/* As wide as the two on the other side, so the status stays in the middle. */}
        <span className="size-11" />
        <p className="flex flex-1 items-center justify-center gap-2 text-sm font-semibold">
          <span
            className={
              status === 'playing' ? 'size-2 rounded-full bg-live' : 'size-2 rounded-full bg-faint'
            }
          />
          {statusText}
        </p>
        <IconButton label={t('room.enter')} shortcut="Z" onClick={enterRoom}>
          <CornersOut />
        </IconButton>
        <SleepButton />
      </header>

      <div className="relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col items-center justify-center gap-[clamp(1rem,3.5dvh,2.5rem)] px-6 pt-3 lg:flex-row lg:pt-0 lg:gap-16 lg:px-12 flat:flex-row flat:gap-12 flat:pt-0">
        {/* On phones the artwork takes whatever height the text and controls leave. */}
        <div className="grid min-h-0 w-full flex-1 place-items-center max-lg:[container-type:size] lg:w-auto lg:flex-none flat:w-auto flat:flex-none flat:pl-6 flat:[container-type:normal]">
          <div
            ref={pulse}
            onPointerDown={onGrab}
            className="relative aspect-square touch-none w-[min(72vw,100cqh)] lg:w-[min(34vw,50dvh)] flat:w-[52dvh]"
          >
            {[1, 2, 3].map((ring) => (
              <span
                key={ring}
                aria-hidden="true"
                className="player-ring absolute inset-0 rounded-4xl border-2"
                style={{ '--ring': ring } as CSSProperties}
              />
            ))}
            <motion.div
              layoutId="now-art"
              className="relative size-full overflow-hidden"
              // Different from the dock's, or it would not fly between the two.
              layoutDependency="player"
              style={{ borderRadius: ART_CORNER }}
            >
              <ArtSwitch station={station} className="size-full" large />
            </motion.div>
          </div>
        </div>

        <div className="flex w-full max-w-xl min-w-0 flex-col items-center max-lg:shrink-0 gap-[clamp(.75rem,2.4dvh,1.75rem)] text-center lg:items-start lg:text-left flat:w-auto flat:shrink! flat:items-start flat:text-left">
          <div className="w-full min-w-0">
            <h2
              ref={name}
              className={clsx(
                'wide line-clamp-3 leading-[1.04] text-balance [overflow-wrap:anywhere]',
                titleSize(station.name),
              )}
            >
              <TuningText tuning={status === 'connecting'}>{station.name}</TuningText>
            </h2>
            <StationOrigin
              key={place?.index ?? station.country}
              station={station}
              className="retuned mt-2.5 justify-center text-base text-muted lg:justify-start flat:justify-start!"
            />
            <div aria-live="polite">
              {track && (
                <p className="mt-4 text-lg leading-snug">
                  <span className="line-clamp-1 font-semibold">{track.title}</span>
                  <span className="line-clamp-1 text-muted">{track.artist}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center justify-center gap-x-6 gap-y-2 lg:-ml-3 lg:justify-start flat:-ml-3 flat:flex-nowrap flat:justify-start!">
            <Transport large />
            <div className="flex items-center gap-1 max-lg:w-full max-lg:justify-center flat:w-auto!">
              <FavoriteButton station={station} />
              <IconButton label={t('player.share')} onClick={() => openShare(station)}>
                <ShareNetwork />
              </IconButton>
              {place && (
                <IconButton
                  label={t('player.showOnGlobe')}
                  onClick={() =>
                    leave(() =>
                      navigate({ to: '/', search: {}, replace: true }).then(() => flyTo(station)),
                    )
                  }
                >
                  <GlobeHemisphereWest />
                </IconButton>
              )}
              <IconButton
                label={t('player.details')}
                onClick={() =>
                  leave(() =>
                    navigate({ to: '/station/$id', params: { id: station.id }, replace: true }),
                  )
                }
              >
                <Info />
              </IconButton>
              {station.homepage && (
                <a
                  href={station.homepage}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label={t('player.website')}
                  {...tip(t('player.website'))}
                  className="hidden size-11 place-items-center rounded-full text-xl text-muted transition-colors hover:bg-line hover:text-text sm:grid"
                >
                  <ArrowSquareOut />
                </a>
              )}
              <Volume className="ml-2 hidden w-36 lg:flex" />
            </div>
          </div>
        </div>
      </div>

      {/* The dial stands on the ground, and the sound rises from it. On phones it has a strip of its
          own, so it never runs through the controls. */}
      <div className="relative shrink-0 bg-(--land) pb-[calc(env(safe-area-inset-bottom)+0.75rem)] max-lg:mt-12 sm:pb-6 flat:mt-0 flat:hidden">
        <Horizon
          pulse={pulse}
          hue={hue}
          className="pointer-events-none absolute inset-x-0 bottom-full h-11 w-full lg:h-[26dvh]"
        />
        {queue.length > 1 && (
          <Dial
            stations={queue}
            index={index}
            onTune={(s) => play(s)}
            className="mx-auto max-w-5xl pt-2 [@media(max-height:640px)]:hidden"
          />
        )}
      </div>
    </div>
  );
}
