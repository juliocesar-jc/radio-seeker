import { create } from 'zustand';
import { catalog, openCatalog } from '@/catalog/client';
import type { Place } from '@/catalog/format';
import { isActive, usePlayer } from '@/player/store';
import { flyTo } from './focus';
import { sunrisePlaces } from './sunrise';

export const STOP_MINUTES = 5;
const STOP_MS = STOP_MINUTES * 60_000;
/** Far enough to see the line between night and day. */
const DAWN_ZOOM = 2.6;
const CHOICES = 8;
/** Not always the same first city, but always one with something to hear. */
const TOP = 6;

interface Tour {
  /** City being visited; null while the first one is being chosen. */
  place: Place | null;
  nextAt: number;
  /** Stations of this stop. Any other station playing means the listener went elsewhere. */
  ids: Set<string>;
}

export const useTour = create<{ tour: Tour | null }>(() => ({ tour: null }));

const visited = new Set<number>();
let timer: ReturnType<typeof setTimeout> | undefined;
let run = 0;

export function stopTour() {
  run++;
  clearTimeout(timer);
  visited.clear();
  useTour.setState({ tour: null });
}

/**
 * Follows the sunrise around the planet: a city where the day is starting, then another. False when
 * there was nowhere to go, and then the journey is over.
 */
export async function nextStop(): Promise<boolean> {
  const current = ++run;
  const found = await travel(current).catch(() => false);
  // Another stop was asked for in the meantime: that one answers.
  if (found || current !== run) return true;
  stopTour();
  return false;
}

async function travel(current: number): Promise<boolean> {
  clearTimeout(timer);
  useTour.setState(({ tour }) => ({
    tour: tour ?? { place: null, nextAt: Date.now() + STOP_MS, ids: new Set() },
  }));
  const { places, placeTotals, slugs } = await openCatalog();
  const dawn = sunrisePlaces(places, placeTotals, new Date(), visited);
  const place = dawn[Math.floor(Math.random() * Math.min(TOP, dawn.length))];
  const rows = place && (await catalog.search({ place: slugs[place.index] ?? '' }, null)).rows;
  const stations = rows ? await catalog.hydrate([...rows.slice(0, CHOICES)]) : [];
  if (current !== run) return true;
  const [station] = stations;
  if (!place || !station) return false;
  visited.add(place.index);
  useTour.setState({
    tour: { place, nextAt: Date.now() + STOP_MS, ids: new Set(stations.map((s) => s.id)) },
  });
  usePlayer.getState().play(station, stations);
  usePlayer.setState({ detours: Math.min(3, stations.length - 1) });
  flyTo(station, { zoom: DAWN_ZOOM });
  timer = setTimeout(() => {
    // Whoever paused is not travelling any more.
    if (isActive(usePlayer.getState().status)) void nextStop();
    else stopTour();
  }, STOP_MS);
  return true;
}

usePlayer.subscribe(({ station }) => {
  const { tour } = useTour.getState();
  if (tour?.place && station && !tour.ids.has(station.id)) stopTour();
});
