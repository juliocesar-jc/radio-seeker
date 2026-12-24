import { useMemo, useRef } from 'react';
import type { Place, Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { isActive, usePlayer } from '@/player/store';
import { CityWindow } from '@/station/city-window';
import { ShelfArrows } from '@/station/shelf';
import { PlayGlyph } from '@/station/station-bits';
import { useLibrary } from './store';

const MAX = 8;

/** One window per city of the favorites, with the sky each of them has at this minute. */
export function CitiesNow() {
  const { t } = useI18n();
  const row = useRef<HTMLDivElement>(null);
  const favorites = useLibrary((s) => s.favorites);
  const onAir = usePlayer((s) => (isActive(s.status) ? s.station?.id : undefined));
  const toggle = usePlayer((s) => s.toggle);
  const cities = useMemo(() => {
    const seen = new Map<string, { place: Place; stations: Station[] }>();
    for (const station of favorites) {
      const { place } = station;
      if (!place?.name) continue;
      const key = `${place.country}${place.region}${place.name}`;
      const city = seen.get(key) ?? { place, stations: [] };
      city.stations.push(station);
      seen.set(key, city);
    }
    return [...seen.entries()].slice(0, MAX);
  }, [favorites]);
  if (!cities.length) return null;

  return (
    <section aria-label={t('library.citiesNow')} className="mt-10">
      <div className="mb-3 flex min-h-10 items-center justify-between">
        <h2 className="wide text-lg">{t('library.citiesNow')}</h2>
        <ShelfArrows row={row} />
      </div>
      <div
        ref={row}
        className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 sm:-mx-8 sm:scroll-px-8 sm:gap-4 sm:px-8"
      >
        {cities.map(([key, { place, stations }]) => {
          const [first] = stations;
          const station = stations.find((s) => s.id === onAir) ?? first;
          if (!station) return null;
          const playing = station.id === onAir;
          return (
            <div key={key} className="group relative w-64 shrink-0 snap-start sm:w-72">
              <CityWindow place={place} className="h-44" />
              <button
                type="button"
                aria-pressed={playing}
                aria-label={t(playing ? 'player.pause' : 'player.playStation', {
                  name: station.name,
                })}
                onClick={() => toggle(station, stations.length > 1 ? stations : favorites)}
                className="absolute inset-0 rounded-3xl"
              >
                <span className="absolute right-3.5 bottom-3.5 grid size-12 place-items-center rounded-full bg-white text-xl text-[#0a1024] transition-transform group-hover:scale-105 group-active:scale-96">
                  <PlayGlyph playing={playing} />
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
