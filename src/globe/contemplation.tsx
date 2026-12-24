import { type RefObject, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { useStill } from '@/lib/use-still';
import type { GlobeHandle } from './globe-map';

/**
 * Left playing alone, the app becomes a picture on the wall: the controls fade out, the camera goes
 * around the tower and only the station, its city and its time are left. Any touch brings it back.
 */
export function Contemplation({
  globe,
  station,
  ready,
}: {
  globe: RefObject<GlobeHandle | null>;
  station: Station | null;
  /** Playing, with nothing open over the planet. */
  ready: boolean;
}) {
  const on = useStill(ready, () => document.querySelector('[role=dialog],[role=menu]') !== null);

  const place = station?.place;
  useEffect(() => {
    if (!on) return;
    document.documentElement.dataset.contemplating = '';
    const stop = place && globe.current?.orbit(place);
    return () => {
      delete document.documentElement.dataset.contemplating;
      stop?.();
    };
  }, [on, place, globe]);

  // Out of the page, which is drawn under the dock.
  return on && station ? createPortal(<Caption station={station} />, document.body) : null;
}

/** Also catches the touch that wakes the app, so it does not press whatever was under it. */
function Caption({ station }: { station: Station }) {
  const i18n = useI18n();
  const now = useNow();
  const place = station.place;
  return (
    <div
      aria-hidden="true"
      data-contemplation
      className="contemplation fixed inset-0 z-60 flex cursor-none flex-col items-center justify-end px-8 pb-[calc(env(safe-area-inset-bottom)+7dvh)] text-center"
    >
      {place && (
        <p className="narrow text-[clamp(3.5rem,13vmin,8rem)] leading-none text-tuned">
          {i18n.time(now, place.tz)}
        </p>
      )}
      <p className="wide mt-3 line-clamp-2 max-w-3xl text-[clamp(1.5rem,4.6vmin,3rem)] leading-tight text-balance">
        {station.name}
      </p>
      <p className="mt-2 text-lg text-muted">
        {place ? i18n.place(place) : i18n.country(station.country)}
      </p>
    </div>
  );
}
