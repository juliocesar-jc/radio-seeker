import { SignOut } from '@phosphor-icons/react';
import clsx from 'clsx';
import {
  type CSSProperties,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePage } from '@/app/use-page';
import type { Station } from '@/catalog/format';
import { useHomeCountry } from '@/catalog/use-home';
import { useMix } from '@/catalog/use-mix';
import { useI18n } from '@/i18n';
import { isCalm } from '@/lib/motion';
import { useAwake } from '@/lib/use-awake';
import { useNow } from '@/lib/use-now';
import { useWakeLock } from '@/lib/use-wake-lock';
import { useLibrary } from '@/library/store';
import { Horizon } from '@/player/horizon';
import { useNowPlaying } from '@/player/now-playing';
import { isActive, usePlayer } from '@/player/store';
import { StationOrigin } from '@/station/station-bits';
import { Equalizer } from '@/ui/equalizer';
import { Sky } from '@/ui/sky';
import { StationArt, stationHue } from '@/ui/station-art';
import { useLeave } from './use-leave';
import { useLocalSky } from './use-local-sky';

const HIDE_AFTER = 12_000;
/** Nobody walks through more than this with a remote. */
const LONG = 20;
const EXIT_ROW = -1;

const STEPS: Record<string, readonly [row: number, column: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Where the focus is, as row and column. */
function focused(): [row: number, column: number] {
  const at = (document.activeElement as HTMLElement | null)?.dataset.at ?? '0:0';
  const [r = 0, c = 0] = at.split(':').map(Number);
  return [r, c];
}

/** For the sofa: everything readable from across the room and within reach of four arrows. */
export function TvPage() {
  const i18n = useI18n();
  const { t } = i18n;
  usePage({ title: t('tv.title'), path: '/tv', hidden: true });
  useWakeLock();
  const awake = useAwake(HIDE_AFTER);
  const now = useNow();
  const leave = useLeave();
  const station = usePlayer((s) => s.station);
  const status = usePlayer((s) => s.status);
  const active = isActive(status);
  const track = useNowPlaying(station, active);
  const { favorites, recents } = useLibrary();
  const home = useHomeCountry();
  const local = useMix(home ? { country: [home] } : null, 60);
  const popular = useMix({ sort: 'popular' }, 2);
  const jazz = useMix({ genre: ['jazz'] }, 2);
  const electronic = useMix({ genre: ['electronic'] }, 2);
  const classical = useMix({ genre: ['classical'] }, 2);

  const rows = [
    { name: t('tv.favorites'), stations: favorites },
    { name: t('discover.recent'), stations: recents },
    { name: home ? i18n.country(home) : '', stations: local },
    { name: t('discover.popular'), stations: popular },
    { name: t('genre.jazz'), stations: jazz },
    { name: t('genre.electronic'), stations: electronic },
    { name: t('genre.classical'), stations: classical },
  ].flatMap(({ name, stations }) =>
    stations?.length ? [{ name, stations: stations.slice(0, LONG) }] : [],
  );

  const [row, setRow] = useState(0);
  const columns = useRef<number[]>([]);
  const screen = useRef<HTMLDivElement>(null);
  const tile = useCallback(
    (r: number, c: number) =>
      screen.current?.querySelector<HTMLElement>(`[data-at="${r}:${c}"]`) ?? null,
    [],
  );
  // Lists arrive one by one, and one may land above the one in focus.
  const moved = useRef(false);
  const known = rows.map(({ name }) => name).join();
  useEffect(() => {
    if (known && !moved.current) tile(0, 0)?.focus({ preventScroll: true });
    setRow(Math.max(0, focused()[0]));
  }, [known, tile]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    moved.current = true;
    const [r, c] = focused();
    if (r >= 0) columns.current[r] = c;
    // The way out is the row above the first.
    const next = Math.min(rows.length - 1, Math.max(EXIT_ROW, r + step[0]));
    if (next === EXIT_ROW) return tile(EXIT_ROW, 0)?.focus({ preventScroll: true });
    const last = (rows[next]?.stations.length ?? 1) - 1;
    const column = Math.min(last, Math.max(0, (columns.current[next] ?? 0) + step[1]));
    tile(next, column)?.focus({ preventScroll: true });
  };

  const place = station?.place;
  const { position, sunX } = useLocalSky(station, now);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the arrows move the focus between buttons.
    <div
      ref={screen}
      data-theme="dark"
      className={clsx('tv', !awake && active && 'is-away cursor-none')}
      style={{ '--hue': station ? stationHue(station) : 260 } as CSSProperties}
      onKeyDown={onKeyDown}
    >
      <Sky
        position={position}
        sunX={sunX}
        arc={[0.12, 0.6]}
        stars={260}
        discClassName="tv-sun size-[9vh]"
        quiet={[0, 0, 60, 52]}
        className="absolute inset-0"
      />
      <Horizon
        hue={station ? stationHue(station) : 260}
        className="tv-horizon pointer-events-none"
      />
      <div className="tv-land" />
      <header className="tv-head">
        <p className="narrow tv-clock">{i18n.time(now, place?.tz)}</p>
        {station ? (
          <div aria-live="polite">
            <h1 className="wide tv-name">{station.name}</h1>
            <StationOrigin station={station} className="tv-line" />
            {track && (
              <p className="tv-line truncate text-white/80">
                {[track.artist, track.title].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        ) : (
          <h1 className="wide tv-name">{t('tv.pick')}</h1>
        )}
      </header>
      <button type="button" data-at={`${EXIT_ROW}:0`} className="tv-leave" onClick={leave}>
        <SignOut weight="bold" />
        {t('tv.leave')}
        <kbd>Esc</kbd>
      </button>
      <div className="tv-rails">
        <div
          className="tv-column"
          style={{ transform: `translateY(calc(${-row} * var(--tv-row)))` }}
        >
          {rows.map(({ name, stations }, r) => (
            <section key={name} className={clsx('tv-row', r < row && 'opacity-0')}>
              <h2 className="tv-title">{name}</h2>
              <div className="tv-rail">
                {stations.map((s, c) => (
                  <Tile
                    key={s.id}
                    station={s}
                    at={`${r}:${c}`}
                    onAir={active && s.id === station?.id}
                    onFocus={(element) => {
                      setRow(r);
                      columns.current[r] = c;
                      element.parentElement?.scrollTo({
                        left: element.offsetLeft - element.offsetWidth * 0.4,
                        behavior: isCalm() ? 'instant' : 'smooth',
                      });
                    }}
                    onPick={() => {
                      if (active && s.id === station?.id) usePlayer.getState().toggle();
                      else usePlayer.getState().play(s, stations);
                    }}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function Tile({
  station,
  at,
  onAir,
  onFocus,
  onPick,
}: {
  station: Station;
  at: string;
  onAir: boolean;
  onFocus: (element: HTMLElement) => void;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      data-at={at}
      aria-pressed={onAir}
      className="tv-tile"
      onFocus={({ currentTarget }) => onFocus(currentTarget)}
      onClick={onPick}
    >
      <span className="tv-art">
        <StationArt station={station} className="size-full" />
        {onAir && (
          <span className="absolute inset-0 grid place-items-center bg-black/55 text-[4vh]">
            <Equalizer />
          </span>
        )}
      </span>
      <span className="tv-tile-name">{station.name}</span>
    </button>
  );
}
