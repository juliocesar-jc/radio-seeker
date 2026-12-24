import { SkipForward, Timer, X } from '@phosphor-icons/react';
import clsx from 'clsx';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { Dialog } from 'radix-ui';
import { type CSSProperties, useEffect, useState } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { EASE_OUT, isCalm } from '@/lib/motion';
import { hourAt, isDaylight, wrapHour } from '@/lib/sky';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useNow } from '@/lib/use-now';
import { Horizon } from '@/player/horizon';
import type { Track } from '@/player/now-playing';
import { isActive, usePlayer } from '@/player/store';
import { TuningText } from '@/player/tuning-text';
import { PlayGlyph } from '@/station/station-bits';
import { IconButton } from '@/ui/button';
import { Sky } from '@/ui/sky';
import { stationHue } from '@/ui/station-art';
import { seasonOf, useWeather } from '@/weather/weather';
import { WeatherLayer } from '@/weather/weather-layer';
import { WeatherText } from '@/weather/weather-text';
import { leaveRoom, useRoom } from './store';

const HIDE_AFTER = 4000;
const DIM_AFTER = 30 * 60_000;
const SESSIONS = [25, 50] as const;
/** A few pixels each minute: nothing stays burnt into the screen. */
const DRIFT = [
  [0, 0],
  [4, 2],
  [6, -2],
  [2, -4],
  [-4, -2],
  [-6, 2],
] as const;

export default function Room({ track }: { track: Track | null }) {
  const open = useRoom((s) => s.open);
  const station = usePlayer((s) => s.station);
  const shown = open && station !== null;
  useBackToClose(shown, leaveRoom);

  // Esc in full screen only tells the page that full screen is over.
  useEffect(() => {
    if (!open) return;
    const onChange = () => {
      if (!document.fullscreenElement) leaveRoom();
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [open]);

  return (
    <Dialog.Root open={shown} onOpenChange={(next) => !next && leaveRoom()}>
      <AnimatePresence>
        {shown && (
          <Dialog.Portal forceMount>
            <Dialog.Content
              asChild
              forceMount
              aria-describedby={undefined}
              // The room itself takes the focus: a ring on the first button would spoil the view.
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                (event.currentTarget as HTMLElement).focus();
              }}
            >
              <motion.div
                data-player
                tabIndex={-1}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6 }}
                className="fixed inset-0 z-60 outline-none"
              >
                <Screen station={station} track={track} />
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

/** The screen stays on while the room is open. Browsers drop the lock when the tab is hidden. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let left = false;
    const hold = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock?.request('screen');
        if (left) void lock?.release();
      } catch {
        // Low battery, or not allowed: the room works the same.
      }
    };
    void hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      left = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}

/** True while someone is there, and for a few seconds after. */
function useAwake() {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const stir = () => {
      setAwake(true);
      clearTimeout(timer);
      timer = setTimeout(() => setAwake(false), HIDE_AFTER);
    };
    stir();
    const events = ['pointermove', 'pointerdown', 'keydown', 'focusin'] as const;
    for (const type of events) window.addEventListener(type, stir);
    return () => {
      clearTimeout(timer);
      for (const type of events) window.removeEventListener(type, stir);
    };
  }, []);
  return awake;
}

function Screen({ station, track }: { station: Station; track: Track | null }) {
  const i18n = useI18n();
  const { t } = i18n;
  const now = useNow();
  const awake = useAwake();
  useWakeLock();
  const status = usePlayer((s) => s.status);
  const { toggle, skip, sleepIn } = usePlayer.getState();
  const single = usePlayer((s) => s.queue.length < 2);
  const sleepAt = usePlayer((s) => s.sleepAt);
  const active = isActive(status);
  const [entered] = useState(() => Date.now());
  const dim = now.getTime() - entered > DIM_AFTER && !awake;

  const place = station.place;
  const weather = useWeather(place);
  const clock = i18n.time(now, place?.tz);
  const hour = place ? hourAt(now, place.tz) : now.getHours() + now.getMinutes() / 60;
  const position = useMotionValue(isCalm() ? hour : hour - 4);
  const sunX = useTransform(position, (at) => {
    const h = wrapHour(at);
    return 0.1 + (isDaylight(h) ? (h - 6) / 12 : wrapHour(h - 18) / 12) * 0.8;
  });
  useEffect(() => {
    if (isCalm()) return position.set(hour);
    const animation = animate(position, hour, { duration: 2.4, ease: EASE_OUT });
    return () => animation.stop();
  }, [hour, position]);

  const [dx, dy] = DRIFT[now.getMinutes() % DRIFT.length] ?? [0, 0];
  const left = sleepAt ? Math.max(1, Math.ceil((sleepAt - now.getTime()) / 60_000)) : null;

  return (
    <div
      data-theme="dark"
      className={clsx(
        'room player-room relative h-dvh overflow-hidden text-white',
        !awake && 'cursor-none',
      )}
      style={{ '--hue': stationHue(station) } as CSSProperties}
    >
      <Dialog.Title className="sr-only">{t('room.title')}</Dialog.Title>
      <Sky
        position={position}
        sunX={sunX}
        // Under the clock, never behind it.
        arc={[0.5, 0.74]}
        stars={260}
        discClassName="size-16 sm:size-24 flat:size-12"
        quiet={[8, 6, 92, 50]}
        className="absolute inset-0"
      />
      {weather && place && (
        <WeatherLayer
          sort={weather.sort}
          wind={weather.wind}
          season={seasonOf(place.lat, now.getMonth())}
          dark={hour < 6.5 || hour > 17.5}
          className="absolute inset-0"
        />
      )}
      <div
        className="absolute inset-x-0 top-[13dvh] px-6 text-center transition-transform duration-[3s] flat:top-[7dvh]"
        style={{ transform: `translate(${dx}px, ${dy}px)` }}
      >
        <p
          className="narrow leading-[0.82] whitespace-nowrap"
          // As tall as the screen allows, and never wider than it: "9:26 PM" is a long hour.
          style={{ fontSize: `min(30dvh, 17rem, ${170 / clock.length}vw)` }}
        >
          {clock}
        </p>
        {place && (
          <p className="mt-4 text-lg font-semibold">
            {[i18n.place(place), place.name && i18n.country(place.country)]
              .filter(Boolean)
              .join(', ')}
            {weather && (
              <WeatherText
                weather={weather}
                night={hour < 6.5 || hour > 17.5}
                className="ml-4 text-white/85"
              />
            )}
          </p>
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[30dvh] bg-(--land)">
        <Horizon
          hue={stationHue(station)}
          className="pointer-events-none absolute inset-x-0 bottom-[calc(100%-1px)] h-[26dvh] w-full"
        />
        <div className="relative flex h-full flex-col items-center px-4 text-center sm:px-6 flat:flex-row flat:gap-6 flat:px-10 flat:text-left">
          <div className="flex min-w-0 flex-col items-center flat:flex-1 flat:items-start">
            <h2 className="wide mt-1 line-clamp-2 flat:line-clamp-1 max-w-4xl text-[clamp(1.4rem,3.4vw,2.6rem)] leading-tight text-balance">
              <TuningText tuning={status === 'connecting'}>{station.name}</TuningText>
            </h2>
            <p
              className="mt-1.5 line-clamp-1 min-h-7 text-lg text-white/75 flat:mt-0"
              aria-live="polite"
            >
              {track ? [track.artist, track.title].filter(Boolean).join(' · ') : ''}
            </p>
          </div>
          <div
            className={clsx(
              'mt-auto mb-[calc(env(safe-area-inset-bottom)+1.25rem)] flex shrink-0 items-center gap-2 transition-opacity duration-600 max-[360px]:gap-1.5 flat:my-auto',
              // Kept in reach of the keyboard and of screen readers, which bring it back.
              awake ? 'opacity-100' : 'opacity-0',
            )}
          >
            {SESSIONS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-pressed={left !== null && usePlayer.getState().sleepFor === minutes}
                onClick={() =>
                  sleepIn(
                    left !== null && usePlayer.getState().sleepFor === minutes ? null : minutes,
                  )
                }
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/40 px-3.5 text-[15px] font-semibold whitespace-nowrap max-[360px]:w-11 max-[360px]:justify-center max-[360px]:px-0 transition-[background-color,transform] active:scale-96 aria-pressed:bg-white aria-pressed:text-[#0a1024]"
              >
                <Timer className="max-sm:hidden" />
                {left !== null && usePlayer.getState().sleepFor === minutes ? left : minutes}
                <span className="max-[360px]:sr-only">min</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => toggle()}
              aria-label={t(active ? 'player.pause' : 'player.play')}
              className="mx-1 grid size-15 shrink-0 place-items-center rounded-full bg-white text-2xl text-[#0a1024] transition-transform hover:scale-105 active:scale-96"
            >
              <PlayGlyph playing={active} />
            </button>
            <IconButton
              label={t('player.next')}
              disabled={single}
              onClick={() => skip(1)}
              className="text-white!"
            >
              <SkipForward weight="fill" />
            </IconButton>
            <IconButton label={t('room.leave')} onClick={leaveRoom} className="text-white!">
              <X weight="bold" />
            </IconButton>
          </div>
        </div>
      </div>
      <div
        aria-hidden="true"
        className={clsx(
          'pointer-events-none absolute inset-0 bg-black transition-opacity duration-[2s]',
          dim ? 'opacity-45' : 'opacity-0',
        )}
      />
    </div>
  );
}
