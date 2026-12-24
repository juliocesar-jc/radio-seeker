import { SkipBack, SkipForward, X } from '@phosphor-icons/react';
import { useNavigate } from '@tanstack/react-router';
import clsx from 'clsx';
import { usePage } from '@/app/use-page';
import { useHomeCountry } from '@/catalog/use-home';
import { useMix } from '@/catalog/use-mix';
import { useI18n } from '@/i18n';
import { feel } from '@/lib/haptics';
import { useNow } from '@/lib/use-now';
import { useWakeLock } from '@/lib/use-wake-lock';
import { presetStations } from '@/library/presets';
import { useLibrary } from '@/library/store';
import { isActive, usePlayer } from '@/player/store';
import { PlayGlyph } from '@/station/station-bits';
import { Gauge } from './gauge';
import { leaveFull } from './screens';

const BUTTONS = 6;

/** For a phone on the dashboard: few things, all of them big, and nothing that needs reading. */
export function CarPage() {
  const { t, time } = useI18n();
  usePage({ title: t('car.title'), path: '/car', hidden: true });
  useWakeLock();
  const now = useNow();
  const navigate = useNavigate();
  const { favorites, presets, recents } = useLibrary();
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
  const start = () => {
    feel('lock');
    if (station) toggle();
    else if (buttons[0]) play(buttons[0], buttons);
  };

  return (
    <div data-theme="dark" className="car">
      <div className="car-stage">
        <header className="flex items-center justify-between">
          <p className="narrow text-5xl leading-none">{time(now)}</p>
          <button
            type="button"
            aria-label={t('car.leave')}
            className="car-button size-16! text-2xl!"
            onClick={() => {
              leaveFull();
              void navigate({ to: '/' });
            }}
          >
            <X weight="bold" />
          </button>
        </header>
        <Gauge>
          <button
            type="button"
            aria-label={t(active ? 'player.pause' : 'player.play')}
            onClick={start}
            className="car-play"
          >
            <PlayGlyph playing={active} />
          </button>
        </Gauge>
        <p aria-live="polite" className="car-name wide">
          {station?.name ?? t('car.start')}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-label={t('player.previous')}
            className="car-button h-20"
            onClick={() => skip(-1)}
          >
            <SkipBack weight="fill" />
          </button>
          <button
            type="button"
            aria-label={t('player.next')}
            className="car-button h-20"
            onClick={() => skip(1)}
          >
            <SkipForward weight="fill" />
          </button>
        </div>
      </div>
      <ul className="car-memories">
        {buttons.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              aria-pressed={s.id === station?.id}
              onClick={() => {
                feel('lock');
                play(s, buttons);
              }}
              className={clsx('car-memory', s.id === station?.id && 'is-on')}
            >
              <span className="narrow text-3xl leading-none">{i + 1}</span>
              <span className="line-clamp-2 leading-tight font-semibold">{s.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
