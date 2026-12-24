import { create } from 'zustand';
import { catalog, openCatalog } from '@/catalog/client';
import type { Place } from '@/catalog/format';
import { nextPlaces, ROUTE_FILTERS, type RouteId } from '@/journeys/routes';
import { isActive, usePlayer } from '@/player/store';
import { flyTo } from './focus';
import { sunrisePlaces } from './sunrise';

export const STOP_MINUTES = 5;
const STOP_MS = STOP_MINUTES * 60_000;
/** Far enough to see the line between night and day. */
const DAWN_ZOOM = 2.6;
/** Close enough for the tower of the city to stand out. */
const CITY_ZOOM = 4.4;
const CHOICES = 8;
/** Not always the same first city, but always one with something to hear. */
const TOP = 6;

interface Tour {
  route: RouteId;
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

/** Leaves whatever journey was on. False when there was nowhere to go. */
export function startTour(route: RouteId): Promise<boolean> {
  stopTour();
  useTour.setState({ tour: { route, place: null, nextAt: Date.now() + STOP_MS, ids: new Set() } });
  return nextStop();
}

/** On to another city of the route. False when there are no more, and then the journey is over. */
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
  const { tour } = useTour.getState();
  if (!tour) return false;
  const { route, place: from } = tour;
  const filters = ROUTE_FILTERS[route];
  const { places, placeTotals, slugs } = await openCatalog();
  const { counts } = await catalog.placeCounts(filters, null);
  if (current !== run) return true;
  const now = new Date();
  const ahead =
    route === 'dawn'
      ? sunrisePlaces(places, placeTotals, now, visited)
      : nextPlaces(places, counts, route, now, visited, from);
  const place = ahead[Math.floor(Math.random() * Math.min(TOP, ahead.length))];
  const rows =
    place && (await catalog.search({ ...filters, place: slugs[place.index] ?? '' }, null)).rows;
  const stations = rows ? await catalog.hydrate([...rows.slice(0, CHOICES)]) : [];
  if (current !== run) return true;
  const [station] = stations;
  if (!place || !station) return false;
  visited.add(place.index);
  useTour.setState({
    tour: { route, place, nextAt: Date.now() + STOP_MS, ids: new Set(stations.map((s) => s.id)) },
  });
  usePlayer.getState().play(station, stations);
  usePlayer.setState({ detours: Math.min(3, stations.length - 1) });
  flyTo(station, { zoom: route === 'dawn' ? DAWN_ZOOM : CITY_ZOOM });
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
