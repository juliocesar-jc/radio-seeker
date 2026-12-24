import type { Station } from '@/catalog/format';
import { isCalm } from '@/lib/motion';

const NAME = 'station-art';
const KNOWN = 60;
const FLIGHT_MS = 900;

/** Stations whose page was opened from a card: the page can draw them before asking the catalog. */
const known = new Map<string, Station>();
export const knownStation = (id: string) => known.get(id) ?? null;

/** Station whose page was just left: its card takes the artwork back. */
let returning: string | null = null;

/** The first card of that station to appear, and only that one, since the name must be unique. */
export function claimReturn(id: string): boolean {
  if (returning !== id) return false;
  returning = null;
  return true;
}

/** Hands the artwork of a card or row over to the page about to open. */
export function takeOff(station: Station, card: Element | null) {
  known.delete(station.id);
  known.set(station.id, station);
  const [oldest] = known.keys();
  if (known.size > KNOWN && oldest !== undefined) known.delete(oldest);

  const art = card?.querySelector<HTMLElement>('[data-art]');
  if (!art || isCalm()) return;
  // From one station's page to another: the page's own artwork gives the name up.
  const others = document.querySelectorAll<HTMLElement>('main [data-art]');
  for (const other of others) other.style.setProperty('view-transition-name', 'none');
  art.style.setProperty('view-transition-name', NAME);
  setTimeout(() => {
    for (const other of others) other.style.removeProperty('view-transition-name');
  }, FLIGHT_MS);
}

const stationOf = (path: string | undefined) => /^\/station\/([^/]+)/.exec(path ?? '')?.[1];

/** A swipe back on a phone already animates the page: once is enough. */
let swiped = false;
globalThis.addEventListener?.(
  'popstate',
  (event) => {
    swiped =
      (event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true;
    setTimeout(() => {
      swiped = false;
    }, 100);
  },
  { capture: true },
);

/** Which visits are view transitions: only those where an artwork has somewhere to fly. */
export function flightTypes({
  fromLocation,
  toLocation,
}: {
  fromLocation?: { pathname: string };
  toLocation: { pathname: string };
}): string[] | false {
  if (isCalm() || swiped) return false;
  if (stationOf(toLocation.pathname)) return ['station'];
  const left = stationOf(fromLocation?.pathname);
  if (!left || toLocation.pathname === '/') return false;
  returning = decodeURIComponent(left);
  setTimeout(() => {
    returning = null;
  }, FLIGHT_MS);
  return ['station-back'];
}
