import {
  ArrowSquareOut,
  CaretDown,
  GlobeHemisphereWest,
  Info,
  ShareNetwork,
} from '@phosphor-icons/react';
import { useNavigate } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import type { Station } from '@/catalog/format';
import { Dial } from '@/dial/dial';
import { Transport, Volume } from '@/dock/dock';
import { flyTo } from '@/globe/focus';
import { useI18n } from '@/i18n';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useNow } from '@/lib/use-now';
import { FavoriteButton, StationOrigin } from '@/station/station-bits';
import { IconButton } from '@/ui/button';
import { StationArt, stationHue } from '@/ui/station-art';
import type { Track } from './now-playing';
import { SleepButton } from './sleep-button';
import { Spectrum } from './spectrum';
import { usePlayer } from './store';
import { useShare } from './use-share';

const EXIT_MS = 750;

export function NowPlayingSheet({ track }: { track: Track | null }) {
  const { t } = useI18n();
  const station = usePlayer((s) => s.station);
  const expanded = usePlayer((s) => s.expanded);
  const setExpanded = usePlayer((s) => s.setExpanded);
  const open = expanded && station !== null;
  useBackToClose(open, () => setExpanded(false));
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
              onOpenAutoFocus={() => {
                const active = document.activeElement;
                opener.current = active instanceof HTMLElement ? active : null;
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                opener.current?.focus({ preventScroll: true });
              }}
            >
              <motion.div
                className="fixed inset-0 z-50 overflow-hidden bg-bg outline-none"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', bounce: 0, duration: 0.5 }}
              >
                <Dialog.Title className="sr-only">{t('player.nowPlaying')}</Dialog.Title>
                <Screen station={station} track={track} />
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function Screen({ station, track }: { station: Station; track: Track | null }) {
  const { t, time } = useI18n();
  const { status, queue, play, setExpanded } = usePlayer();
  const navigate = useNavigate();
  const share = useShare();
  const now = useNow();
  const hue = stationHue(station);
  const index = Math.max(
    0,
    queue.findIndex((s) => s.id === station.id),
  );
  const place = station.place;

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
    <div className="relative flex h-dvh flex-col">
      {/* The room takes the colour of the station. */}
      <motion.div
        key={station.id}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.9 }}
        style={{
          background: `radial-gradient(120% 75% at 50% -12%, hsl(${hue} 70% 46% / .62), transparent 70%), radial-gradient(90% 60% at 100% 105%, hsl(${(hue + 45) % 360} 75% 45% / .28), transparent 70%)`,
        }}
      />

      <header className="relative flex items-center gap-1 px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:px-6 sm:pt-5">
        <IconButton label={t('player.collapse')} onClick={() => setExpanded(false)}>
          <CaretDown weight="bold" />
        </IconButton>
        <p className="flex flex-1 items-center justify-center gap-2 text-sm font-semibold">
          <span
            className={
              status === 'playing' ? 'size-2 rounded-full bg-live' : 'size-2 rounded-full bg-faint'
            }
          />
          {statusText}
        </p>
        <SleepButton />
      </header>

      <div className="relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col items-center justify-center gap-[clamp(1rem,3.5dvh,2.5rem)] px-6 pt-3 lg:flex-row lg:pt-0 lg:gap-16 lg:px-12">
        {/* On phones the artwork takes whatever height the text and controls leave. */}
        <div className="grid min-h-0 w-full flex-1 place-items-center max-lg:[container-type:size] lg:w-auto lg:flex-none">
          <motion.div
            layoutId="now-art"
            className="aspect-square w-[min(72vw,100cqh)] overflow-hidden lg:w-[min(36vw,54dvh)]"
            style={{ borderRadius: 40 }}
          >
            <StationArt station={station} className="size-full" large />
          </motion.div>
        </div>

        <div className="flex w-full max-w-xl min-w-0 flex-col items-center max-lg:shrink-0 gap-[clamp(.75rem,2.4dvh,1.75rem)] text-center lg:items-start lg:text-left">
          <div className="w-full min-w-0">
            {place && <p className="narrow text-[22px] text-tuned">{time(now, place.tz)}</p>}
            <h2 className="wide mt-1 line-clamp-2 text-[clamp(1.6rem,5.2vw,3.4rem)] leading-[1.04] text-balance [overflow-wrap:anywhere]">
              {station.name}
            </h2>
            <StationOrigin
              station={station}
              className="mt-2.5 justify-center text-base text-muted lg:justify-start"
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

          <Spectrum hue={hue} className="h-[clamp(2.5rem,9dvh,5.5rem)] w-full" />

          <div className="flex w-full flex-wrap items-center justify-center gap-x-6 gap-y-2 lg:-ml-3 lg:justify-start">
            <Transport large />
            <div className="flex items-center gap-1 max-lg:w-full max-lg:justify-center">
              <FavoriteButton station={station} />
              <IconButton label={t('player.share')} onClick={() => void share(station)}>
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
                  title={t('player.website')}
                  className="hidden size-11 place-items-center rounded-full text-[21px] text-muted transition-colors hover:bg-line hover:text-text sm:grid"
                >
                  <ArrowSquareOut />
                </a>
              )}
              <Volume className="ml-2 hidden w-36 lg:flex" />
            </div>
          </div>
        </div>
      </div>

      <div className="relative pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:pb-6">
        {queue.length > 1 && (
          <Dial
            stations={queue}
            index={index}
            onTune={(s) => play(s)}
            className="mx-auto max-w-5xl"
          />
        )}
      </div>
    </div>
  );
}
