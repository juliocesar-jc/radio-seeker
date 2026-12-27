import { Heart, Shuffle, SkipBack, SkipForward, X } from '@phosphor-icons/react';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import type { CSSProperties } from 'react';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import { useHomeCountry } from '@/catalog/use-home';
import { useMix } from '@/catalog/use-mix';
import { useI18n } from '@/i18n';
import { feel } from '@/lib/haptics';
import { SPRINGS } from '@/lib/motion';
import { useNow } from '@/lib/use-now';
import { useWakeLock } from '@/lib/use-wake-lock';
import { useBroken, withoutBroken } from '@/library/broken';
import { presetStations } from '@/library/presets';
import { useLibrary } from '@/library/store';
import { Horizon } from '@/player/horizon';
import { useNowPlaying } from '@/player/now-playing';
import { isActive, usePlayer } from '@/player/store';
import { PlayGlyph, StationOrigin } from '@/station/station-bits';
import { Equalizer } from '@/ui/equalizer';
import { Sky } from '@/ui/sky';
import { StationArt, stationHue } from '@/ui/station-art';
import { showToast } from '@/ui/toast';
import { TuningBand } from './tuning-band';
import { useLeave } from './use-leave';
import { useLocalSky } from './use-local-sky';

const BUTTONS = 6;
const DRAWN = 16;

/** For a phone on the dashboard: few things, all of them big, and nothing that needs reading. */
export function CarPage() {
  const { t, time } = useI18n();
  usePage({ title: t('car.title'), path: '/car', hidden: true });
  useWakeLock();
  const leave = useLeave();
  const now = useNow();
  const { favorites, presets, recents, toggleFavorite } = useLibrary();
  const home = useHomeCountry();
  const mine = [...presetStations(presets, favorites), ...recents];
  const local = useMix(mine.length < BUTTONS ? (home ? { country: [home] } : {}) : null, 60);
  const seen = new Set<string>();
  const buttons = [...mine, ...(local ?? [])]
    .filter(({ id }) => !seen.has(id) && seen.add(id))
    .slice(0, BUTTONS);

  const station = usePlayer((s) => s.station);
  const status = usePlayer((s) => s.status);
  const { play, toggle, skip } = usePlayer.getState();
  const active = isActive(status);
  const track = useNowPlaying(station, active);
  const loved = favorites.some((s) => s.id === station?.id);
  const sky = useLocalSky(station, now);
  const hue = station ? stationHue(station) : 260;

  const start = () => {
    feel('lock');
    if (station) toggle(station, usePlayer.getState().queue.length ? undefined : buttons);
    else if (buttons[0]) play(buttons[0], buttons);
  };
  const go = (step: 1 | -1) => {
    feel('lock');
    if (usePlayer.getState().queue.length) skip(step);
    else if (buttons[0]) play(buttons[0], buttons);
  };
  const surprise = async () => {
    feel('lock');
    const drawn = withoutBroken(
      await catalog.random({}, null, DRAWN).catch(() => []),
      useBroken.getState().ids,
    );
    if (drawn[0]) play(drawn[0], drawn);
    else showToast(t('catalog.errorHint'), [], { kind: 'error' });
  };

  return (
    <div data-theme="dark" className="car" style={{ '--hue': hue } as CSSProperties}>
      <Sky
        position={sky.position}
        sunX={sky.sunX}
        arc={[0.08, 0.4]}
        stars={200}
        // Its light is enough: the disc would pass right behind the words.
        discClassName="hidden"
        quiet={[0, 0, 100, 40]}
        className="absolute inset-0"
      />
      <Horizon hue={hue} className="car-horizon" />
      <div className="car-land" />
      <div className="car-stage">
        <header className="flex items-center gap-2">
          <p className="narrow mr-auto text-[clamp(3rem,15vmin,4.5rem)] leading-none">
            {time(now)}
          </p>
          <button
            type="button"
            aria-label={t('nav.surprise')}
            className="car-button"
            onClick={() => void surprise()}
          >
            <Shuffle weight="bold" />
          </button>
          <button
            type="button"
            aria-label={t(loved ? 'player.unfavorite' : 'player.favorite')}
            aria-pressed={loved}
            disabled={!station}
            className="car-button"
            onClick={() => {
              if (!station) return;
              feel('lock');
              toggleFavorite(station);
            }}
          >
            <Heart weight={loved ? 'fill' : 'bold'} />
          </button>
          <button type="button" aria-label={t('car.leave')} className="car-button" onClick={leave}>
            <X weight="bold" />
          </button>
        </header>
        <TuningBand>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={station?.id ?? ''}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={SPRINGS.move}
            >
              <p aria-live="polite" className="car-name wide">
                {station?.name ?? t('car.start')}
              </p>
              {station && (
                <p className="car-line">
                  {track ? (
                    <span className="truncate">
                      {[track.artist, track.title].filter(Boolean).join(' · ')}
                    </span>
                  ) : (
                    <StationOrigin station={station} />
                  )}
                </p>
              )}
            </motion.div>
          </AnimatePresence>
        </TuningBand>
        <div className="car-controls">
          <button
            type="button"
            aria-label={t('player.previous')}
            className="car-skip"
            onClick={() => go(-1)}
          >
            <SkipBack weight="fill" />
          </button>
          <button
            type="button"
            aria-label={t(active ? 'player.pause' : 'player.play')}
            data-status={status}
            onClick={start}
            className="car-play"
          >
            <PlayGlyph playing={active} />
          </button>
          <button
            type="button"
            aria-label={t('player.next')}
            className="car-skip"
            onClick={() => go(1)}
          >
            <SkipForward weight="fill" />
          </button>
        </div>
      </div>
      <ul className="car-memories">
        {buttons.map((s) => {
          const on = s.id === station?.id;
          return (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => {
                  feel('lock');
                  play(s, buttons);
                }}
                className={clsx('car-memory', on && 'is-on')}
              >
                <span className="car-art">
                  <StationArt station={s} className="size-full" />
                  {on && active && (
                    <span className="absolute inset-0 grid place-items-center bg-black/55 text-white">
                      <Equalizer className="h-6!" />
                    </span>
                  )}
                </span>
                <span className="line-clamp-3 min-w-0 leading-tight font-semibold">{s.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
