import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Place, Station } from '@/catalog/format';

const place = (index: number, country: string, lat: number, lon: number) =>
  ({ index, name: country, country, lat, lon, isCountryHub: false }) as Place;
const places = [place(0, 'EC', -0.2, -78.5), place(1, 'PE', -5, -79), place(2, 'KE', -1.3, 36.8)];
const station = (id: string) => ({ id, name: id, place: places[0] }) as Station;
const search = vi.fn(async ({ place }: { place: string }) => ({
  rows: place === 'empty' ? [] : [1, 2],
}));

vi.mock('@/catalog/client', () => ({
  openCatalog: async () => ({
    places,
    placeTotals: Int32Array.of(5, 4, 9),
    slugs: ['ec', 'pe', 'ke'],
  }),
  catalog: {
    search,
    placeCounts: async () => ({ counts: Int32Array.of(5, 4, 9), total: 18 }),
    hydrate: async (rows: number[]) =>
      rows.map((r) => station(`${search.mock.lastCall?.[0].place}-${r}`)),
  },
}));
vi.mock('@/player/audio', () => ({
  createAudio: () => ({
    play: () => {},
    stop: () => {},
    setVolume: () => {},
    cancelFade: () => {},
    ring: vi.fn(),
  }),
}));

const { nextStop, startTour, stopTour, useTour } = await import('./tour');
const { usePlayer } = await import('@/player/store');
const { useFocus } = await import('./focus');
const tour = () => useTour.getState().tour;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-03-20T11:35:00Z') });
});
afterEach(() => {
  stopTour();
  vi.useRealTimers();
});

it('visits a city at dawn, then another, and says when there are no more', async () => {
  expect(await startTour('dawn')).toBe(true);
  const first = tour()?.place;
  expect(['EC', 'PE']).toContain(first?.country);
  expect(usePlayer.getState().station?.id).toMatch(/^(ec|pe)-1$/);
  expect(useFocus.getState().target?.zoom).toBeLessThan(4);
  await nextStop();
  expect(tour()?.place?.country).not.toBe(first?.country);
  expect(await nextStop()).toBe(false);
  expect(tour()).toBeNull();
});

it('moves on by itself while listening, and ends when paused', async () => {
  await startTour('dawn');
  const first = tour()?.place;
  await vi.advanceTimersByTimeAsync(5 * 60_000 + 10);
  expect(tour()?.place).not.toBe(first);
  usePlayer.getState().pause();
  await vi.advanceTimersByTimeAsync(5 * 60_000 + 10);
  expect(tour()).toBeNull();
});

it('ends when the listener picks something else, not when the dial moves in the city', async () => {
  await startTour('dawn');
  usePlayer.getState().skip(1);
  expect(tour()).not.toBeNull();
  usePlayer.getState().play(station('elsewhere'));
  expect(tour()).toBeNull();
});

it('takes a theme from city to city, looking only for its music', async () => {
  expect(await startTour('jazz')).toBe(true);
  expect(search.mock.lastCall?.[0]).toMatchObject({ genre: ['jazz'] });
  const seen = [tour()?.place?.country];
  while (await nextStop()) seen.push(tour()?.place?.country);
  expect(seen.toSorted()).toEqual(['EC', 'KE', 'PE']);
});
